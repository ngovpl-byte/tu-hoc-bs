'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../db/database');
const { remoteTracks } = require('../services/assetProxy');
const { createRateLimiter, getClientIp } = require('../middleware/security');
const {
  safeEqual,
  getPaymentConfig,
  getUnlockedSlugsFromReq,
  appendUnlockCookie,
  appendOrderWatchCookie,
  hasOrderWatchCookie,
  processIncomingTransfer
} = require('../services/paymentService');
const {
  getBaseUrl,
  createOrderRecord,
  notifyTelegramOrderPaid,
  notifyAdminPendingOrder,
  handleTelegramUpdate
} = require('../services/telegramBot');
const {
  resolveBonusDriveUrl,
  sendOrderThankYouEmail
} = require('../services/emailService');

function createPaymentsRouter() {
  const router = express.Router();
  const db = getDb();

  const createOrderLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 25,
    message: 'Bạn đã tạo quá nhiều đơn hàng. Vui lòng thử lại sau ít phút.'
  });
  const pollOrderLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 120,
    message: 'Quá nhiều yêu cầu kiểm tra đơn hàng. Vui lòng thử lại sau.'
  });
  const redeemLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.'
  });

  const adminNotifyHits = new Map();
  function canNotifyAdminPending(req) {
    const ip = getClientIp(req);
    const now = Date.now();
    const windowMs = 10 * 60 * 1000;
    let entry = adminNotifyHits.get(ip);
    if (!entry || now > entry.resetAt) {
      if (adminNotifyHits.size >= 5000) {
        for (const [k, v] of adminNotifyHits.entries()) {
          if (now > v.resetAt) adminNotifyHits.delete(k);
        }
        if (adminNotifyHits.size >= 5000) {
          const oldest = adminNotifyHits.keys().next().value;
          if (oldest !== undefined) adminNotifyHits.delete(oldest);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      adminNotifyHits.set(ip, entry);
    }
    entry.count += 1;
    return entry.count <= 3;
  }

  router.get('/paywall/status', (req, res) => {
    const isAdmin = Boolean(req.session && req.session.user);
    const unlockedSlugs = [...getUnlockedSlugsFromReq(req)];
    res.setHeader('Cache-Control', 'no-store');
    res.json({ isAdmin, unlockedSlugs });
  });

  router.post('/paywall/orders', createOrderLimiter, async (req, res, next) => {
    try {
      const rawSlug = String((req.body && req.body.app_slug) || '').trim();
      const customerContact = String((req.body && req.body.customer_contact) || '').trim().slice(0, 150);
      const created = await createOrderRecord(db, { appSlug: rawSlug, customerContact });
      if (created.error) {
        return res.status(created.status || 400).json({ error: created.error });
      }
      appendOrderWatchCookie(req, res, created.orderCode);
      if (canNotifyAdminPending(req)) {
        const cfg = await getPaymentConfig(db);
        notifyAdminPendingOrder(db, cfg, created, '', customerContact || 'Khách Web', 'Website').catch(() => {});
      }
      res.status(201).json({
        orderCode: created.orderCode,
        appSlug: created.appSlug,
        appTitle: created.appTitle,
        amountVnd: created.amountVnd,
        amountFormatted: created.amountFormatted,
        qrUrl: created.qrUrl,
        bankInfo: created.bankInfo
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/paywall/magic/:key', redeemLimiter, async (req, res, next) => {
    try {
      const key = String(req.params.key || '').trim().toUpperCase();
      if (!key) {
        return res.status(400).send('Thiếu mã mở khóa.');
      }
      const order = await db.prepare(
        "SELECT * FROM app_orders WHERE UPPER(unlock_key) = ? AND status = 'paid'"
      ).get(key);
      if (!order) {
        return res.status(404).send('<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Mã chưa hợp lệ</title></head><body style="font-family:sans-serif;text-align:center;padding:48px 16px;"><h2>Mã mở khóa không đúng hoặc đơn chưa được xác nhận thanh toán</h2><p><a href="/">← Về trang chủ Tự học BS</a></p></body></html>');
      }
      appendUnlockCookie(req, res, order.app_slug);
      const target = order.app_slug === '*' ? '/' : `/hoc/${encodeURIComponent(order.app_slug)}`;
      res.redirect(302, target);
    } catch (err) {
      next(err);
    }
  });

  router.get('/paywall/orders/:code', pollOrderLimiter, async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase();
      const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
      if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      res.setHeader('Cache-Control', 'no-store');
      const canClaim = hasOrderWatchCookie(req, order.order_code) || Boolean(req.session && req.session.user);
      if (order.status === 'paid' && canClaim) {
        appendUnlockCookie(req, res, order.app_slug);
        const cfg = await getPaymentConfig(db);
        const driveUrl = await resolveBonusDriveUrl(db, order.app_slug, cfg);
        return res.json({
          orderCode: order.order_code,
          status: 'paid',
          unlocked: true,
          unlockKey: order.unlock_key,
          appSlug: order.app_slug,
          driveUrl
        });
      }
      if (order.status === 'paid' && !canClaim) {
        return res.json({
          orderCode: order.order_code,
          status: 'paid',
          unlocked: false,
          requiresKey: true,
          appSlug: order.app_slug
        });
      }
      res.json({
        orderCode: order.order_code,
        status: order.status,
        unlocked: false,
        appSlug: order.app_slug
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/paywall/redeem', redeemLimiter, async (req, res, next) => {
    try {
      const key = String((req.body && req.body.unlock_key) || '').trim().toUpperCase();
      if (!key) return res.status(400).json({ error: 'Vui lòng nhập mã mở khóa.' });
      const order = await db.prepare(
        "SELECT * FROM app_orders WHERE UPPER(unlock_key) = ? AND status = 'paid'"
      ).get(key);
      if (!order) {
        return res.status(404).json({ error: 'Mã mở khóa không đúng hoặc đơn chưa được xác nhận thanh toán.' });
      }
      appendUnlockCookie(req, res, order.app_slug);
      res.json({ ok: true, appSlug: order.app_slug, appTitle: order.app_title });
    } catch (err) {
      next(err);
    }
  });

  router.post('/payments/webhook', async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      const authHeader = String(req.headers.authorization || '');
      const bearerOrKey = authHeader.replace(/^(Apikey|Bearer)\s+/i, '').trim();
      const tokenHeader = String(req.headers['x-webhook-token'] || '').trim();
      const provided = bearerOrKey || tokenHeader;

      if (!cfg.webhookToken || !safeEqual(provided, cfg.webhookToken)) {
        return res.status(401).json({ error: 'Webhook token không hợp lệ.' });
      }

      const body = req.body || {};
      if (body.transferType && String(body.transferType).toLowerCase() !== 'in') {
        return res.json({ ok: true, matched: false, reason: 'not_incoming' });
      }
      const amount = body.transferAmount ?? body.amount ?? body.value ?? 0;
      const content = body.content ?? body.description ?? body.transferContent ?? '';
      const reference = body.referenceCode ?? body.id ?? body.transactionId ?? '';

      const result = await processIncomingTransfer(db, { amount, content, reference });
      if (result.matched && !result.alreadyPaid && result.order) {
        const base = getBaseUrl(req);
        notifyTelegramOrderPaid(db, result.order, base).catch(() => {});
        sendOrderThankYouEmail(db, result.order, base).catch(() => {});
      }
      res.json({ ok: true, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/telegram/webhook', async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      if (cfg.telegramBotSecret) {
        const hdr = String(req.headers['x-telegram-bot-api-secret-token'] || '').trim();
        if (!safeEqual(hdr, cfg.telegramBotSecret)) {
          return res.status(403).json({ error: 'Telegram secret token không hợp lệ.' });
        }
      }
      await handleTelegramUpdate(db, req.body, getBaseUrl(req));
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  function formatTrackTitle(filename) {
    const base = String(filename || '').replace(/\.(mp3|m4a|ogg|wav)$/i, '');
    if (/Buoi-Hoa-Am-Ghibli/i.test(base)) {
      const p = (base.match(/P(\d+)/i) || [])[1];
      return `🎶 Buổi hòa âm Ghibli${p ? ` (Phần ${p})` : ''}`;
    }
    if (/Calm-Piano-Rainy-Shibuya/i.test(base)) {
      const p = (base.match(/P(\d+)/i) || [])[1];
      return `🎹 Calm Piano · Rainy Shibuya${p ? ` (Phần ${p})` : ''}`;
    }
    if (/Cozy-Midnight-Lofi/i.test(base)) {
      const p = (base.match(/P(\d+)/i) || [])[1];
      return `🌙 Cozy Midnight Lofi · Quiet Study${p ? ` (Phần ${p})` : ''}`;
    }
    if (/Pomodoro-50-10-50/i.test(base)) {
      const p = (base.match(/P(\d+)/i) || [])[1];
      return `⏱ Focus Pomodoro 50/10${p ? ` (Phần ${p})` : ''}`;
    }
    return '🎵 ' + base.replace(/^\d+-/, '').replace(/[-_]+/g, ' ').trim();
  }

  function getLocalMusicFiles() {
    const musicDir = path.join(__dirname, '..', 'public', 'music');
    if (!fs.existsSync(musicDir)) return [];
    return fs.readdirSync(musicDir).filter((n) => /\.(mp3|m4a|ogg|wav)$/i.test(n)).sort();
  }

  function makeTrackObj(filename) {
    const fileUrl = `/music/${encodeURIComponent(filename)}`;
    return {
      title: formatTrackTitle(filename),
      file: fileUrl,
      url: fileUrl,
      type: 'audio'
    };
  }

  // Nhạc nền ngoài web (/hoc/<slug>): giữ nguyên 9 bản nhạc cũ trước, nối thêm Ghibli
  router.get('/music', async (req, res) => {
    const seen = new Set();
    const tracks = [];

    const remote = await remoteTracks();
    for (const item of remote) {
      const f = typeof item === 'string' ? item : item && item.file;
      if (!f || seen.has(f)) continue;
      seen.add(f);
      tracks.push(makeTrackObj(f));
    }

    for (const f of getLocalMusicFiles()) {
      if (seen.has(f)) continue;
      seen.add(f);
      tracks.push(makeTrackObj(f));
    }

    res.json({ tracks });
  });

  // Nhạc nền bên trong app tự học: ưu tiên Buổi hòa âm Ghibli (public/music)
  router.get('/focus-music', async (req, res) => {
    const seen = new Set();
    const tracks = [];

    for (const f of getLocalMusicFiles()) {
      seen.add(f);
      tracks.push(makeTrackObj(f));
    }

    if (tracks.length === 0) {
      const remote = await remoteTracks();
      for (const item of remote) {
        const f = typeof item === 'string' ? item : item && item.file;
        if (!f || seen.has(f)) continue;
        seen.add(f);
        tracks.push(makeTrackObj(f));
      }
    }

    res.json({ tracks });
  });

  return router;
}

module.exports = { createPaymentsRouter };
