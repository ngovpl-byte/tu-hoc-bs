'use strict';

const express = require('express');
const {
  getVoicesStatus,
  triggerDownload,
  synthesizeSpeech,
} = require('../services/ttsService');

const SYNTH_RATE_WINDOW_MS = 60 * 1000;
const SYNTH_RATE_MAX = 45;
const SYNTH_RATE_MAX_IPS = 5000;

function isAllowedCorsOrigin(req, origin) {
  if (!origin) return false;
  if (origin === 'null') return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;

  const host = req.get('host');
  if (host && (origin === `http://${host}` || origin === `https://${host}`)) {
    return true;
  }

  const pubBase = String(process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (pubBase) {
    try {
      if (origin === new URL(pubBase).origin) return true;
    } catch (e) { /* ignore invalid PUBLIC_BASE_URL */ }
  }
  return false;
}

function isLocalLoopback(req) {
  if (req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip'] || req.headers['cf-ray']) {
    return false;
  }
  const addr = String((req.socket && req.socket.remoteAddress) || req.ip || '').trim();
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function createTtsRouter(db = null) {
  const router = express.Router();
  const synthRateMap = new Map();

  function checkSynthRateLimit(req, res, next) {
    const ip = String(req.ip || (req.socket && req.socket.remoteAddress) || 'unknown');
    const now = Date.now();
    let entry = synthRateMap.get(ip);

    if (!entry || now >= entry.resetAt) {
      if (!entry && synthRateMap.size >= SYNTH_RATE_MAX_IPS) {
        for (const [k, v] of synthRateMap) {
          if (now >= v.resetAt) synthRateMap.delete(k);
          if (synthRateMap.size < SYNTH_RATE_MAX_IPS) break;
        }
        if (synthRateMap.size >= SYNTH_RATE_MAX_IPS) {
          const oldest = synthRateMap.keys().next().value;
          if (oldest !== undefined) synthRateMap.delete(oldest);
        }
      }
      entry = { count: 1, resetAt: now + SYNTH_RATE_WINDOW_MS };
      synthRateMap.set(ip, entry);
      return next();
    }

    if (entry.count >= SYNTH_RATE_MAX) {
      return res.status(429).json({
        ok: false,
        error: 'Quá nhiều yêu cầu đọc văn bản. Vui lòng thử lại sau 1 phút.'
      });
    }
    entry.count += 1;
    return next();
  }

  router.use((req, res, next) => {
    const origin = req.headers.origin;
    if (isAllowedCorsOrigin(req, origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'X-TTS-Engine, X-TTS-RTF, X-TTS-Fallback');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  router.get('/voices', async (req, res) => {
    try {
      const autostart = req.query.probe === '1';
      const status = await getVoicesStatus({ db, autostart });
      return res.json(status);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || 'Lỗi tải danh sách giọng.' });
    }
  });

  router.post('/download', async (req, res) => {
    const isAdmin = Boolean(req.session && req.session.user);
    if (!isAdmin && !isLocalLoopback(req)) {
      return res.status(403).json({
        ok: false,
        error: 'Chỉ quản trị viên mới được phép tải model trên máy chủ.'
      });
    }
    try {
      const status = await triggerDownload();
      return res.json(status);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || 'Lỗi tải model VieNeu Nano.' });
    }
  });

  router.post('/synthesize', checkSynthRateLimit, async (req, res) => {
    try {
      const body = req.body || {};
      const text = String(body.text || '').trim();
      if (!text) {
        return res.status(400).json({ error: 'Thiếu văn bản cần đọc.' });
      }
      if (text.length > 1200) {
        return res.status(400).json({ error: 'Đoạn văn bản vượt quá giới hạn 1.200 ký tự mỗi lượt.' });
      }

      const voice = String(body.voice || 'nano:Minh Quân');
      const quality = body.quality === 'high' ? 'high' : 'fast';
      const rawSpeed = Number(body.modelSpeed || 1.0);
      const modelSpeed = Number.isFinite(rawSpeed) ? Math.max(0.6, Math.min(1.8, rawSpeed)) : 1.0;

      const result = await synthesizeSpeech({ db, text, voice, quality, modelSpeed });
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-TTS-Engine', result.engine);
      res.setHeader('X-TTS-RTF', result.rtf || '0');
      if (result.fallback) {
        res.setHeader('X-TTS-Fallback', '1');
      }
      return res.send(result.buffer);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Không tạo được giọng đọc.' });
    }
  });

  return router;
}

module.exports = { createTtsRouter };
