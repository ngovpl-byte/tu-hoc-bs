'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../db/database');
const { remoteTracks } = require('../services/assetProxy');
const {
  safeEqual,
  generateOrderCode,
  formatVnd,
  getPaymentConfig,
  buildVietQrUrl,
  getUnlockedSlugsFromReq,
  appendUnlockCookie,
  getEffectiveAppPrice,
  processIncomingTransfer
} = require('../services/paymentService');

function createPaymentsRouter() {
  const router = express.Router();
  const db = getDb();

  router.get('/paywall/status', (req, res) => {
    const isAdmin = Boolean(req.session && req.session.user);
    const unlockedSlugs = [...getUnlockedSlugsFromReq(req)];
    res.setHeader('Cache-Control', 'no-store');
    res.json({ isAdmin, unlockedSlugs });
  });

  router.post('/paywall/orders', async (req, res, next) => {
    try {
      const rawSlug = String((req.body && req.body.app_slug) || '').trim();
      const customerContact = String((req.body && req.body.customer_contact) || '').trim().slice(0, 150);
      const app = await db.prepare('SELECT * FROM apps WHERE slug = ? AND is_published = 1').get(rawSlug);
      if (!app) {
        return res.status(404).json({ error: 'Không tìm thấy ứng dụng.' });
      }
      if (Number(app.is_paid) !== 1) {
        return res.status(400).json({ error: 'Ứng dụng này đang miễn phí.' });
      }

      const cfg = await getPaymentConfig(db);
      const amountVnd = getEffectiveAppPrice(app, cfg);

      let orderCode = generateOrderCode('TH');
      for (let i = 0; i < 6; i++) {
        const exists = await db.prepare('SELECT id FROM app_orders WHERE order_code = ? OR unlock_key = ?').get(orderCode, orderCode);
        if (!exists) break;
        orderCode = generateOrderCode('TH');
      }

      await db.prepare(`
        INSERT INTO app_orders (order_code, unlock_key, app_slug, app_title, amount_vnd, customer_contact, status)
        VALUES (?, ?, ?, ?, ?, ?, 'pending_payment')
      `).run(orderCode, orderCode, app.slug, app.title, amountVnd, customerContact);
      await db.flush();

      const qrUrl = buildVietQrUrl({
        bankCode: cfg.bankCode,
        accountNo: cfg.accountNo,
        accountName: cfg.accountName,
        amountVnd,
        transferCode: orderCode
      });

      res.status(201).json({
        orderCode,
        unlockKey: orderCode,
        appSlug: app.slug,
        appTitle: app.title,
        amountVnd,
        amountFormatted: formatVnd(amountVnd),
        qrUrl,
        bankInfo: {
          bankCode: cfg.bankCode,
          accountNo: cfg.accountNo,
          accountName: cfg.accountName
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/paywall/orders/:code', async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase();
      const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
      if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      res.setHeader('Cache-Control', 'no-store');
      if (order.status === 'paid') {
        appendUnlockCookie(req, res, order.app_slug);
        return res.json({
          orderCode: order.order_code,
          status: 'paid',
          unlocked: true,
          unlockKey: order.unlock_key,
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

  router.post('/paywall/redeem', async (req, res, next) => {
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
      const amount = body.transferAmount ?? body.amount ?? body.value ?? 0;
      const content = body.content ?? body.description ?? body.transferContent ?? '';
      const reference = body.referenceCode ?? body.id ?? body.transactionId ?? '';

      const result = await processIncomingTransfer(db, { amount, content, reference });
      res.json({ ok: true, ...result });
    } catch (err) {
      next(err);
    }
  });

  function formatTrackTitle(filename) {
    const base = String(filename || '').replace(/\.(mp3|ogg|wav)$/i, '');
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

  router.get('/music', async (req, res) => {
    const musicDir = path.join(__dirname, '..', 'public', 'music');
    const seen = new Set();
    const tracks = [];

    if (fs.existsSync(musicDir)) {
      for (const f of fs.readdirSync(musicDir).filter((n) => /\.(mp3|ogg|wav)$/i.test(n)).sort()) {
        seen.add(f);
        tracks.push({
          title: formatTrackTitle(f),
          file: `/music/${encodeURIComponent(f)}`,
          type: 'audio'
        });
      }
    }

    const remote = await remoteTracks();
    for (const item of remote) {
      const f = typeof item === 'string' ? item : item && item.file;
      if (!f || seen.has(f)) continue;
      seen.add(f);
      tracks.push({
        title: formatTrackTitle(f),
        file: `/music/${encodeURIComponent(f)}`,
        type: 'audio'
      });
    }

    res.json({ tracks });
  });

  return router;
}

module.exports = { createPaymentsRouter };
