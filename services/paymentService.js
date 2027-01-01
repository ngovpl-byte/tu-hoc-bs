'use strict';

const crypto = require('crypto');
const { getAppSecret } = require('../middleware/security');

const ORDER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const UNLOCK_COOKIE_NAME = 'thbs_app_unlocks';
const UNLOCK_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;
const MAX_UNLOCK_SLUGS = 50;
const ORDER_WATCH_COOKIE_NAME = 'thbs_order_watch';
const ORDER_WATCH_COOKIE_MAX_AGE = 24 * 60 * 60;
const MAX_ORDER_WATCH = 20;

function getCookieSecret() {
  return getAppSecret();
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length === 0 || ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function generateOrderCode(prefix = 'TH') {
  const p = String(prefix || 'TH').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'TH';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    out += ORDER_ALPHABET[bytes[i] % ORDER_ALPHABET.length];
  }
  return p + out;
}

function generateUnlockKey() {
  let out = 'UK';
  const bytes = crypto.randomBytes(12);
  for (let i = 0; i < 12; i++) {
    out += ORDER_ALPHABET[bytes[i] % ORDER_ALPHABET.length];
  }
  return out;
}

function formatVnd(amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  return n.toLocaleString('vi-VN') + 'đ';
}

async function getPaymentConfig(db) {
  let map = {};
  if (db) {
    try {
      if (typeof db.getCachedSettings === 'function') {
        map = (await db.getCachedSettings()) || {};
      } else {
        const rows = await db.prepare(
          "SELECT key, value FROM settings WHERE key IN ('payment_bank_code','payment_account_no','payment_account_name','payment_webhook_token','paywall_enabled','app_price_default','free_preview_percent','combo_price_vnd','member_discount_percent','membership_price_vnd','membership_duration_days','membership_monthly_gift_limit','membership_free_for_all','telegram_bot_token','telegram_bot_username','telegram_bot_secret','telegram_admin_chat_id','bonus_drive_url','smtp_host','smtp_port','smtp_user','smtp_pass','smtp_from','email_thank_you_subject','email_thank_you_note')"
        ).all();
        for (const r of rows || []) map[r.key] = r.value;
      }
    } catch (e) { /* ignore */ }
  }

  const parsedDefault = parseInt(map.app_price_default, 10);
  const parsedPreview = parseInt(map.free_preview_percent, 10);
  const freePreviewPercent = Number.isFinite(parsedPreview)
    ? Math.max(0, Math.min(100, parsedPreview))
    : 30;
  const parsedDiscount = parseInt(map.member_discount_percent, 10);
  const memberDiscountPercent = Number.isFinite(parsedDiscount) ? Math.max(0, Math.min(90, parsedDiscount)) : 30;
  const parsedCombo = parseInt(map.combo_price_vnd, 10);
  const comboPriceVnd = Number.isFinite(parsedCombo) && parsedCombo >= 1000 ? parsedCombo : 199000;
  const parsedMembershipPrice = parseInt(map.membership_price_vnd, 10);
  const membershipPriceVnd = Number.isFinite(parsedMembershipPrice) && parsedMembershipPrice >= 1000 ? parsedMembershipPrice : 49000;
  const parsedMembershipDays = parseInt(map.membership_duration_days, 10);
  const membershipDurationDays = Number.isFinite(parsedMembershipDays) && parsedMembershipDays >= 1 ? Math.min(3650, parsedMembershipDays) : 30;
  const parsedMonthlyGifts = parseInt(map.membership_monthly_gift_limit, 10);
  const membershipMonthlyGiftLimit = Number.isFinite(parsedMonthlyGifts) && parsedMonthlyGifts >= 0 ? Math.min(50, parsedMonthlyGifts) : 1;
  const membershipFreeForAll = map.membership_free_for_all === '1';
  const parsedSmtpPort = parseInt(map.smtp_port || process.env.SMTP_PORT, 10);

  return {
    bankCode: String(map.payment_bank_code || process.env.PAYMENT_BANK_CODE || '').trim().toUpperCase(),
    accountNo: String(map.payment_account_no || process.env.PAYMENT_ACCOUNT_NO || '').trim(),
    accountName: String(map.payment_account_name || process.env.PAYMENT_ACCOUNT_NAME || '').trim(),
    webhookToken: String(map.payment_webhook_token || process.env.SEPAY_WEBHOOK_TOKEN || '').trim(),
    paywallEnabled: map.paywall_enabled === '1',
    appPriceDefault: Number.isFinite(parsedDefault) && parsedDefault >= 1000 ? parsedDefault : 10000,
    freePreviewPercent,
    comboPriceVnd,
    memberDiscountPercent,
    membershipPriceVnd,
    membershipDurationDays,
    membershipMonthlyGiftLimit,
    membershipFreeForAll,
    telegramBotToken: String(map.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    telegramBotUsername: String(map.telegram_bot_username || process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@+/, '').trim(),
    telegramBotSecret: String(map.telegram_bot_secret || process.env.TELEGRAM_BOT_SECRET || '').trim(),
    telegramAdminChatId: String(map.telegram_admin_chat_id || process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim(),
    bonusDriveUrl: String(map.bonus_drive_url || process.env.BONUS_DRIVE_URL || '').trim(),
    smtpHost: String(map.smtp_host || process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
    smtpPort: Number.isFinite(parsedSmtpPort) && parsedSmtpPort > 0 ? parsedSmtpPort : 465,
    smtpUser: String(map.smtp_user || process.env.SMTP_USER || '').trim(),
    smtpPass: String(map.smtp_pass || process.env.SMTP_PASS || '').trim(),
    smtpFrom: String(map.smtp_from || process.env.SMTP_FROM || '').trim(),
    emailThankYouSubject: String(map.email_thank_you_subject || '').trim()
      || '🎁 Cảm ơn bạn đã mở khóa {app_title} — Mã mở khóa & Quà tặng Sách dịch',
    emailThankYouNote: String(map.email_thank_you_note || '').trim()
      || 'Chân thành cảm ơn bạn đã tin tưởng và ủng hộ Tự học BS! Chúc bạn học tập thật hiệu quả và ứng dụng tốt trong thực hành lâm sàng.'
  };
}

// Giảm giá cho thành viên đã đăng ký (làm tròn 1.000đ, tối thiểu 1.000đ)
function applyMemberDiscount(amount, percent) {
  const base = Math.max(0, Math.round(Number(amount) || 0));
  const pct = Math.max(0, Math.min(90, Number(percent) || 0));
  if (!pct || !base) return base;
  return Math.max(1000, Math.round((base * (100 - pct)) / 100 / 1000) * 1000);
}

function buildVietQrUrl({ bankCode, accountNo, accountName, amountVnd, transferCode }) {
  const bank = String(bankCode || '').trim().toUpperCase();
  const acc = String(accountNo || '').trim().replace(/\s+/g, '');
  if (!bank || !acc) return '';
  const amount = Math.max(1000, Math.round(Number(amountVnd) || 0));
  const params = new URLSearchParams();
  params.set('amount', String(amount));
  params.set('addInfo', String(transferCode || '').trim());
  if (accountName) params.set('accountName', String(accountName).trim());
  return `https://img.vietqr.io/image/${encodeURIComponent(bank)}-${encodeURIComponent(acc)}-compact2.png?${params.toString()}`;
}

function parseCookies(req) {
  const header = (req && req.headers && req.headers.cookie) || '';
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try { out[key] = decodeURIComponent(val); } catch (e) { out[key] = val; }
  }
  return out;
}

function signListCookie(items, maxItems = MAX_UNLOCK_SLUGS, secret = getCookieSecret()) {
  const clean = [...new Set((items || []).map((s) => String(s || '').trim()).filter(Boolean))].slice(-maxItems);
  const payload = Buffer.from(JSON.stringify({ s: clean }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyListCookie(rawCookie, secret = getCookieSecret()) {
  if (!rawCookie || typeof rawCookie !== 'string') return [];
  const dot = rawCookie.indexOf('.');
  if (dot <= 0) return [];
  const payload = rawCookie.slice(0, dot);
  const sig = rawCookie.slice(dot + 1);
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return [];
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !Array.isArray(parsed.s)) return [];
    return parsed.s.map((s) => String(s || '').trim()).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function getUnlockedSlugsFromReq(req) {
  const cookies = parseCookies(req);
  const set = new Set(verifyListCookie(cookies[UNLOCK_COOKIE_NAME]));
  // Quyền mở khóa gắn với tài khoản (được Admin duyệt khi khách xin miễn phí)
  if (req && req.memberUnlocks) {
    for (const s of req.memberUnlocks) set.add(s);
  }
  return set;
}

function appendUnlockCookie(req, res, slug) {
  const set = new Set(verifyListCookie(parseCookies(req)[UNLOCK_COOKIE_NAME]));
  if (slug) set.add(String(slug).trim());
  const val = signListCookie([...set], MAX_UNLOCK_SLUGS);
  res.cookie(UNLOCK_COOKIE_NAME, val, {
    maxAge: UNLOCK_COOKIE_MAX_AGE * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0'
  });
}

function getOrderWatchFromReq(req) {
  const cookies = parseCookies(req);
  return new Set(verifyListCookie(cookies[ORDER_WATCH_COOKIE_NAME]).map((c) => c.toUpperCase()));
}

function appendOrderWatchCookie(req, res, orderCode) {
  const code = String(orderCode || '').trim().toUpperCase();
  if (!code) return;
  const set = getOrderWatchFromReq(req);
  set.add(code);
  const val = signListCookie([...set], MAX_ORDER_WATCH);
  res.cookie(ORDER_WATCH_COOKIE_NAME, val, {
    maxAge: ORDER_WATCH_COOKIE_MAX_AGE * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0'
  });
}

function hasOrderWatchCookie(req, orderCode) {
  const code = String(orderCode || '').trim().toUpperCase();
  if (!code) return false;
  return getOrderWatchFromReq(req).has(code);
}

function getEffectiveAppPrice(app, payCfg) {
  const p = Number(app && app.price_vnd ? app.price_vnd : 0);
  if (Number.isFinite(p) && p >= 1000) return p;
  return (payCfg && payCfg.appPriceDefault) || 10000;
}

function isAppLockedForRequest(app, payCfg, req) {
  if (!app || !payCfg || !payCfg.paywallEnabled) return false;
  if (Number(app.is_paid) !== 1) return false;
  const forcePreview = Boolean(req && req.query && req.query.preview === '1');
  if (!forcePreview && req && req.session && req.session.user) return false;
  const unlocked = getUnlockedSlugsFromReq(req);
  return !(unlocked.has(app.slug) || unlocked.has('*'));
}

function getAppAccessMode(app, payCfg, req) {
  if (!isAppLockedForRequest(app, payCfg, req)) return 'full';
  return (payCfg && payCfg.freePreviewPercent > 0) ? 'preview' : 'locked';
}

async function processIncomingTransfer(db, { amount, content, reference }) {
  const amt = Math.round(Number(amount) || 0);
  const text = String(content || '').toUpperCase();
  const m = text.match(/(?:^|[^A-Z0-9])(TH[A-Z0-9]{6})(?=$|[^A-Z0-9])/);
  if (!m) return { matched: false, reason: 'no_code' };
  const code = m[1];

  const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
  if (!order) return { matched: false, reason: 'not_found', orderCode: code };
  if (order.status === 'paid') return { matched: true, alreadyPaid: true, orderCode: code, appSlug: order.app_slug, order };
  if (amt < Number(order.amount_vnd || 0)) return { matched: false, reason: 'insufficient_amount', orderCode: code };

  const refStr = String(reference || '');
  const upd = await db.prepare(
    "UPDATE app_orders SET status = 'paid', payment_ref = ?, paid_at = CURRENT_TIMESTAMP WHERE id = ? AND status != 'paid'"
  ).run(refStr, order.id);
  if (!upd || Number(upd.changes || 0) === 0) {
    return { matched: true, alreadyPaid: true, orderCode: code, appSlug: order.app_slug, order };
  }
  await db.flush();

  return {
    matched: true,
    orderCode: code,
    appSlug: order.app_slug,
    order: { ...order, status: 'paid', payment_ref: refStr }
  };
}

module.exports = {
  UNLOCK_COOKIE_NAME,
  ORDER_WATCH_COOKIE_NAME,
  safeEqual,
  generateOrderCode,
  generateUnlockKey,
  formatVnd,
  getPaymentConfig,
  applyMemberDiscount,
  buildVietQrUrl,
  getUnlockedSlugsFromReq,
  appendUnlockCookie,
  appendOrderWatchCookie,
  hasOrderWatchCookie,
  getEffectiveAppPrice,
  isAppLockedForRequest,
  getAppAccessMode,
  processIncomingTransfer
};
