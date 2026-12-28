'use strict';

const express = require('express');
const {
  getVoicesStatus,
  triggerDownload,
  synthesizeSpeech,
} = require('../services/ttsService');

function createTtsRouter(db = null) {
  const router = express.Router();

  router.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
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
    try {
      const status = await triggerDownload();
      return res.json(status);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || 'Lỗi tải model VieNeu Nano.' });
    }
  });

  router.post('/synthesize', async (req, res) => {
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
