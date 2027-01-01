'use strict';

const express = require('express');
const crypto = require('crypto');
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
  notifyAdminUnlockRequest,
  notifyAdminNewFeedback,
  notifyAdminBookRequest,
  handleTelegramUpdate
} = require('../services/telegramBot');
const {
  createUnlockRequest,
  getLatestRequest,
  getMemberById,
  loadMemberUnlocks,
  invalidateMemberUnlocks,
  getMemberMembershipStatus,
  activateMemberSubscription,
  claimMonthlyGiftBook,
  claimOrderKeyForMember,
  createBookRequest,
  getMemberBookRequests,
  getMemberAppProgress,
  getMemberProgressList,
  saveMemberAppProgress
} = require('../services/memberService');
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

  const requestLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 15,
    message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.'
  });
  const eventLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    message: 'Quá nhiều sự kiện thống kê.'
  });
  const progressLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    message: 'Quá nhiều yêu cầu đồng bộ tiến độ.'
  });
  const feedbackLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Bạn đã gửi góp ý quá nhiều lần. Vui lòng thử lại sau ít phút.'
  });
  const bookRequestLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 12,
    message: 'Bạn đã gửi quá nhiều yêu cầu sách. Vui lòng thử lại sau.'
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
    const member = req.session && req.session.member
      ? { username: req.session.member.username, display_name: req.session.member.display_name }
      : null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ isAdmin, member, unlockedSlugs });
  });

  // === XIN MỞ KHÓA MIỄN PHÍ: cần tài khoản đã đăng ký + Admin duyệt ===
  async function requireMemberJson(req, res) {
    const sessionMember = req.session && req.session.member;
    if (!sessionMember) {
      res.status(401).json({
        error: 'Bạn cần đăng ký / đăng nhập tài khoản để xin mở khóa.',
        needLogin: true
      });
      return null;
    }
    const member = await getMemberById(db, sessionMember.id);
    if (!member) {
      res.status(401).json({ error: 'Tài khoản không còn tồn tại. Vui lòng đăng nhập lại.', needLogin: true });
      return null;
    }
    return member;
  }

  router.post('/paywall/requests', requestLimiter, async (req, res, next) => {
    try {
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const slug = String((req.body && req.body.app_slug) || '').trim();
      const note = String((req.body && req.body.note) || '').trim().slice(0, 300);
      const cfg = await getPaymentConfig(db);
      const created = await createUnlockRequest(db, member, slug, note, cfg);
      if (created.error) {
        return res.status(created.status || 400).json({
          error: created.error,
          alreadyUnlocked: Boolean(created.alreadyUnlocked)
        });
      }
      if (!created.existing) {
        notifyAdminUnlockRequest(db, cfg, created.request, member).catch(() => {});
      }
      const settings = typeof db.getCachedSettings === 'function' ? (await db.getCachedSettings()) || {} : {};
      res.status(created.existing ? 200 : 201).json({
        requestCode: created.request.request_code,
        status: created.request.status,
        existing: created.existing,
        appTitle: created.request.app_title,
        botUrl: cfg.telegramBotUsername
          ? `https://t.me/${encodeURIComponent(cfg.telegramBotUsername)}?start=xin_${encodeURIComponent(created.request.request_code)}`
          : '',
        telegramUrl: String(settings.telegram_url || '').trim()
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/paywall/requests', pollOrderLimiter, async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const sessionMember = req.session && req.session.member;
      if (!sessionMember) return res.json({ loggedIn: false, status: 'none', unlocked: false });
      const slug = String((req.query && req.query.app_slug) || '').trim();
      if (!slug) return res.status(400).json({ error: 'Thiếu app_slug.' });
      const unlocks = await loadMemberUnlocks(db, sessionMember.id);
      const unlocked = unlocks.has(slug) || unlocks.has('*');
      const latestOwn = await getLatestRequest(db, sessionMember.id, slug);
      const latestCombo = await getLatestRequest(db, sessionMember.id, '*');
      const candidates = [latestOwn, latestCombo].filter(Boolean);
      const latest = candidates.find((r) => r.status === 'pending')
        || candidates.sort((a, b) => Number(b.id) - Number(a.id))[0]
        || null;
      const cfg = await getPaymentConfig(db);
      res.json({
        loggedIn: true,
        unlocked,
        status: unlocked ? 'approved' : (latest ? latest.status : 'none'),
        requestCode: latest ? latest.request_code : '',
        botUrl: latest && latest.status === 'pending' && cfg.telegramBotUsername
          ? `https://t.me/${encodeURIComponent(cfg.telegramBotUsername)}?start=xin_${encodeURIComponent(latest.request_code)}`
          : ''
      });
    } catch (err) {
      next(err);
    }
  });

  // === THỐNG KÊ PHỄU 30% ("khách dừng ở đâu") ===
  const ALLOWED_PAYWALL_EVENTS = new Set(['lock_hit', 'tab_buy', 'tab_req', 'tab_key', 'qr_created']);
  router.post('/paywall/event', eventLimiter, async (req, res, next) => {
    try {
      const appSlug = String((req.body && req.body.app_slug) || '').trim();
      const eventType = String((req.body && req.body.event_type) || '').trim();
      if (!appSlug || appSlug.length > 100 || !/^[a-z0-9-]+$/i.test(appSlug)) {
        return res.status(400).json({ error: 'app_slug không hợp lệ.' });
      }
      if (!ALLOWED_PAYWALL_EVENTS.has(eventType)) {
        return res.status(400).json({ error: 'event_type không hợp lệ.' });
      }
      const memberId = (req.session && req.session.member && Number(req.session.member.id)) || 0;
      await db.prepare(
        'INSERT INTO paywall_events (app_slug, event_type, member_id) VALUES (?, ?, ?)'
      ).run(appSlug, eventType, memberId);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // === GÓP Ý & BÁO LỖI GỬI CHO ADMIN (widget bên tay phải, không tạo session cho khách ẩn danh) ===
  const ALLOWED_FEEDBACK_TYPES = new Set(['sai-sot', 'giao-dien-loi', 'cai-thien', 'de-xuat-sach']);
  router.post('/feedback', feedbackLimiter, async (req, res, next) => {
    try {
      const body = req.body || {};
      // Honeypot chống bot spam tự động
      if (body.website_hp && String(body.website_hp).trim() !== '') {
        return res.status(200).json({ ok: true });
      }

      const rawType = String(body.feedback_type || '').trim();
      const feedbackType = ALLOWED_FEEDBACK_TYPES.has(rawType) ? rawType : 'cai-thien';
      const message = String(body.message || '').trim();
      if (message.length < 5) {
        return res.status(400).json({ error: 'Vui lòng nhập nội dung góp ý hoặc mô tả sai sót (ít nhất 5 ký tự).' });
      }
      if (message.length > 3000) {
        return res.status(400).json({ error: 'Nội dung góp ý tối đa 3.000 ký tự.' });
      }

      const sessionMember = req.session && req.session.member;
      const memberId = sessionMember && sessionMember.id ? Number(sessionMember.id) : 0;
      const senderName = String(
        body.sender_name || (sessionMember && (sessionMember.display_name || sessionMember.username)) || ''
      ).trim().slice(0, 100);
      const senderContact = String(body.sender_contact || '').trim().slice(0, 150);

      const rawSlug = String(body.app_slug || '').trim();
      let appSlug = '';
      let appTitle = '';
      if (rawSlug && /^[a-z0-9-]+$/i.test(rawSlug) && rawSlug.length <= 120) {
        const appRow = typeof db.getCachedAppBySlug === 'function'
          ? await db.getCachedAppBySlug(rawSlug)
          : await db.prepare('SELECT slug, title FROM apps WHERE slug = ?').get(rawSlug);
        if (appRow) {
          appSlug = appRow.slug;
          appTitle = appRow.title;
        } else {
          appSlug = rawSlug;
        }
      }

      const rawPage = String(body.page_url || '').trim();
      const pageUrl = (rawPage.startsWith('/') && !rawPage.startsWith('//'))
        ? rawPage.slice(0, 240)
        : '';

      const ipHash = crypto
        .createHash('sha256')
        .update(`${getClientIp(req)}:thbs-fb`)
        .digest('hex')
        .slice(0, 16);

      await db.prepare(`
        INSERT INTO feedbacks (
          feedback_type, app_slug, app_title, page_url, sender_name, sender_contact, member_id, message, status, ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
      `).run(feedbackType, appSlug, appTitle, pageUrl, senderName, senderContact, memberId, message, ipHash);
      await db.flush();

      notifyAdminNewFeedback(db, {
        feedback_type: feedbackType,
        app_slug: appSlug,
        app_title: appTitle,
        page_url: pageUrl,
        sender_name: senderName,
        sender_contact: senderContact,
        message
      }, getBaseUrl(req)).catch(() => {});

      res.status(201).json({
        ok: true,
        message: 'Cảm ơn bạn đã gửi góp ý! Quản trị viên đã nhận được và sẽ kiểm tra, cải thiện sớm nhất.'
      });
    } catch (err) {
      next(err);
    }
  });

  // === THÀNH VIÊN NHẬN 3 SÁCH TẶNG HẰNG THÁNG & YÊU CẦU SÁCH MỚI ===
  router.get('/member/membership-status', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const cfg = await getPaymentConfig(db);
      const status = await getMemberMembershipStatus(db, member.id, cfg);
      res.json({ ok: true, ...status });
    } catch (err) {
      next(err);
    }
  });

  router.post('/member/claim-monthly-book', requestLimiter, async (req, res, next) => {
    try {
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const appSlug = String((req.body && req.body.app_slug) || '').trim();
      const cfg = await getPaymentConfig(db);
      const claimed = await claimMonthlyGiftBook(db, member.id, appSlug, cfg);
      if (claimed.error) {
        return res.status(claimed.status || 400).json({
          error: claimed.error,
          needMembership: Boolean(claimed.needMembership),
          alreadyUnlocked: Boolean(claimed.alreadyUnlocked),
          quotaExhausted: Boolean(claimed.quotaExhausted),
          notEligiblePrice: Boolean(claimed.notEligiblePrice)
        });
      }
      appendUnlockCookie(req, res, claimed.app.slug);
      const driveUrl = await resolveBonusDriveUrl(db, claimed.app.slug, cfg);
      res.status(201).json({
        ok: true,
        appSlug: claimed.app.slug,
        appTitle: claimed.app.title,
        driveUrl,
        monthKey: claimed.monthKey,
        monthlyLimit: claimed.monthlyLimit,
        usedThisMonth: claimed.usedThisMonth,
        remainingThisMonth: claimed.remainingThisMonth
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/member/book-requests', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const items = await getMemberBookRequests(db, member.id, 30);
      res.json({ ok: true, items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/member/book-requests', bookRequestLimiter, async (req, res, next) => {
    try {
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const cfg = await getPaymentConfig(db);
      const result = await createBookRequest(db, member.id, req.body || {}, cfg);
      if (result.error) {
        return res.status(result.status || 400).json({
          error: result.error,
          needMembership: Boolean(result.needMembership)
        });
      }
      notifyAdminBookRequest(db, result.bookRequest, member, getBaseUrl(req)).catch(() => {});
      res.status(201).json({ ok: true, bookRequest: result.bookRequest });
    } catch (err) {
      next(err);
    }
  });

  // === ĐỒNG BỘ TIẾN ĐỘ HỌC THEO TÀI KHOẢN THÀNH VIÊN ===
  router.get('/member/progress', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const appSlug = String((req.query && req.query.app_slug) || '').trim();
      if (appSlug) {
        if (appSlug.length > 100 || !/^[a-z0-9-]+$/i.test(appSlug)) {
          return res.status(400).json({ error: 'app_slug không hợp lệ.' });
        }
        const progress = await getMemberAppProgress(db, member.id, appSlug);
        return res.json({
          ok: true,
          appSlug,
          ...(progress || { storage: {}, summary: {}, updatedAt: null })
        });
      }
      const items = await getMemberProgressList(db, member.id, 30);
      res.json({ ok: true, items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/member/progress', progressLimiter, async (req, res, next) => {
    try {
      const member = await requireMemberJson(req, res);
      if (!member) return;
      const appSlug = String((req.body && req.body.app_slug) || '').trim();
      if (!appSlug || appSlug.length > 100 || !/^[a-z0-9-]+$/i.test(appSlug)) {
        return res.status(400).json({ error: 'app_slug không hợp lệ.' });
      }
      const saved = await saveMemberAppProgress(
        db,
        member.id,
        appSlug,
        req.body && req.body.storage,
        req.body && req.body.summary
      );
      if (saved.error) {
        return res.status(saved.status || 400).json({ error: saved.error });
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/paywall/orders', createOrderLimiter, async (req, res, next) => {
    try {
      const rawSlug = String((req.body && req.body.app_slug) || '').trim();
      const customerContact = String((req.body && req.body.customer_contact) || '').trim().slice(0, 150);
      const created = await createOrderRecord(db, {
        appSlug: rawSlug,
        customerContact,
        member: (req.session && req.session.member) || null
      });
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
        originalAmountFormatted: created.originalAmountFormatted,
        discountPercent: created.discountPercent,
        botPayUrl: created.botPayUrl,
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
      if (req.session && req.session.member && req.session.member.id) {
        const cfg = await getPaymentConfig(db);
        await claimOrderKeyForMember(db, req.session.member.id, order.unlock_key, cfg).catch(() => {});
      }
      if (order.app_slug === '@membership') {
        return res.redirect(302, '/thanh-vien');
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
        const cfg = await getPaymentConfig(db);
        const targetMemberId = Number(order.member_id) || (req.session && req.session.member && Number(req.session.member.id)) || 0;
        if (order.app_slug === '@membership') {
          if (targetMemberId > 0) {
            await activateMemberSubscription(db, targetMemberId, cfg.membershipDurationDays || 30, order.order_code);
          }
          return res.json({
            orderCode: order.order_code,
            status: 'paid',
            unlocked: true,
            isMembership: true,
            unlockKey: order.unlock_key,
            appSlug: order.app_slug
          });
        }
        if (targetMemberId > 0) {
          await claimOrderKeyForMember(db, targetMemberId, order.unlock_key, cfg).catch(() => {});
        }
        appendUnlockCookie(req, res, order.app_slug);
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
      if (req.session && req.session.member && req.session.member.id) {
        const cfg = await getPaymentConfig(db);
        const claimed = await claimOrderKeyForMember(db, req.session.member.id, order.unlock_key, cfg);
        if (claimed.error) {
          return res.status(claimed.status || 400).json({ error: claimed.error });
        }
      } else if (order.app_slug === '@membership') {
        return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản trước để kích hoạt mã Thành viên.', needLogin: true });
      }
      if (order.app_slug !== '@membership') {
        appendUnlockCookie(req, res, order.app_slug);
      }
      res.json({
        ok: true,
        isMembership: order.app_slug === '@membership',
        appSlug: order.app_slug,
        appTitle: order.app_title
      });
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
        if (result.order.app_slug === '@membership' && Number(result.order.member_id) > 0) {
          await activateMemberSubscription(db, result.order.member_id, cfg.membershipDurationDays || 30, result.order.order_code);
        } else if (Number(result.order.member_id) > 0) {
          invalidateMemberUnlocks(result.order.member_id);
        }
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
