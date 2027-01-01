'use strict';

const crypto = require('crypto');
const { getEffectiveAppPrice } = require('./paymentService');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const UNLOCK_CACHE_TTL_MS = 15 * 1000;
const STATIC_EXT_RE = /\.(?:jpe?g|png|webp|gif|svg|ico|css|woff2?|ttf|otf|eot|mp3|m4a|wav|ogg|mp4|webm|map)$/i;

const unlockCache = new Map();

function generateRequestCode() {
  let out = 'XM';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

function invalidateMemberUnlocks(memberId) {
  if (memberId === undefined || memberId === null) {
    unlockCache.clear();
    return;
  }
  unlockCache.delete(Number(memberId));
}

async function loadMemberUnlocks(db, memberId) {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) return new Set();
  const cached = unlockCache.get(id);
  if (cached && cached.expires > Date.now()) return cached.set;
  const rows = await db.prepare('SELECT app_slug FROM member_unlocks WHERE member_id = ?').all(id);
  // Mã đã mua bằng tài khoản cũng gắn vào tài khoản (học được trên mọi thiết bị)
  const paid = await db.prepare("SELECT DISTINCT app_slug FROM app_orders WHERE member_id = ? AND status = 'paid'").all(id);
  const set = new Set(
    [...(rows || []), ...(paid || [])]
      .map((r) => String(r.app_slug || ''))
      .filter((s) => s && !s.startsWith('@'))
  );
  if (unlockCache.size > 2000) unlockCache.clear();
  unlockCache.set(id, { set, expires: Date.now() + UNLOCK_CACHE_TTL_MS });
  return set;
}

// Gắn danh sách app đã được Admin duyệt cho tài khoản đang đăng nhập vào req.memberUnlocks
function createMemberAccessMiddleware(db) {
  return async function memberAccess(req, res, next) {
    try {
      const member = req.session && req.session.member;
      if (member && member.id && !STATIC_EXT_RE.test(req.path || '')) {
        req.memberUnlocks = await loadMemberUnlocks(db, member.id);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

async function getMemberById(db, id) {
  return db.prepare(
    'SELECT id, username, email, display_name, membership_tier, membership_expires_at, monthly_gift_quota, created_at FROM members WHERE id = ?'
  ).get(id);
}

function getCurrentMonthKeyVn() {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  return vnNow.toISOString().slice(0, 7);
}

function parseSqliteUtcMs(raw) {
  if (!raw) return 0;
  const s = String(raw).trim();
  if (!s) return 0;
  const iso = s.includes('T') ? s : s.replace(' ', 'T') + (s.endsWith('Z') ? '' : 'Z');
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function isMemberSubscriptionActive(memberRow, payCfg) {
  if (payCfg && payCfg.membershipFreeForAll) return true;
  if (!memberRow || memberRow.membership_tier !== 'member') return false;
  if (!memberRow.membership_expires_at) return true;
  const expMs = parseSqliteUtcMs(memberRow.membership_expires_at);
  return expMs > Date.now();
}

async function getMemberMembershipStatus(db, memberId, payCfg = {}) {
  const id = Number(memberId);
  const monthKey = getCurrentMonthKeyVn();
  const defaultLimit = Number.isFinite(Number(payCfg.membershipMonthlyGiftLimit))
    ? Math.max(0, Number(payCfg.membershipMonthlyGiftLimit))
    : 1;

  if (!Number.isFinite(id) || id <= 0) {
    return {
      isActive: false,
      tier: 'free',
      expiresAt: null,
      monthKey,
      monthlyLimit: defaultLimit,
      usedThisMonth: 0,
      remainingThisMonth: 0,
      giftsThisMonth: []
    };
  }

  const member = await getMemberById(db, id);
  const isActive = isMemberSubscriptionActive(member, payCfg);
  const customQuota = member && Number(member.monthly_gift_quota) > 0 ? Number(member.monthly_gift_quota) : 0;
  const monthlyLimit = customQuota > 0 ? customQuota : defaultLimit;
  const giftsThisMonth = await db.prepare(
    'SELECT app_slug, app_title, claimed_at FROM member_monthly_gifts WHERE member_id = ? AND month_key = ? ORDER BY id DESC'
  ).all(id, monthKey);
  const usedThisMonth = (giftsThisMonth || []).length;
  const remainingThisMonth = isActive ? Math.max(0, monthlyLimit - usedThisMonth) : 0;

  return {
    isActive,
    tier: isActive ? 'member' : 'free',
    expiresAt: (member && member.membership_expires_at) || null,
    monthKey,
    monthlyLimit,
    usedThisMonth,
    remainingThisMonth,
    giftsThisMonth: giftsThisMonth || []
  };
}

async function activateMemberSubscription(db, memberId, durationDays = 30, idempotencyTag = '') {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) return { ok: false, error: 'Thiếu member_id.' };
  const member = await getMemberById(db, id);
  if (!member) return { ok: false, error: 'Không tìm thấy thành viên.' };

  if (idempotencyTag) {
    const marker = `@mem_${String(idempotencyTag).trim().toUpperCase()}`;
    const existed = await db.prepare(
      'SELECT app_slug FROM member_unlocks WHERE member_id = ? AND app_slug = ?'
    ).get(id, marker);
    if (existed) {
      return { ok: true, alreadyApplied: true, expiresAt: member.membership_expires_at };
    }
    await db.prepare(
      "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'membership_order')"
    ).run(id, marker);
  }

  const days = Math.max(1, Math.min(3650, Math.floor(Number(durationDays) || 30)));
  const currentExpMs = member.membership_tier === 'member' ? parseSqliteUtcMs(member.membership_expires_at) : 0;
  const baseMs = currentExpMs > Date.now() ? currentExpMs : Date.now();
  const nextExpires = new Date(baseMs + days * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  await db.prepare(
    "UPDATE members SET membership_tier = 'member', membership_expires_at = ? WHERE id = ?"
  ).run(nextExpires, id);
  await db.flush();
  invalidateMemberUnlocks(id);
  return { ok: true, expiresAt: nextExpires, durationDays: days };
}

async function revokeMemberSubscription(db, memberId) {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) return { ok: false, error: 'Thiếu member_id.' };
  await db.prepare(
    "UPDATE members SET membership_tier = 'free', membership_expires_at = NULL WHERE id = ?"
  ).run(id);
  await db.flush();
  invalidateMemberUnlocks(id);
  return { ok: true };
}

async function claimMonthlyGiftBook(db, memberId, appSlug, payCfg = {}) {
  const id = Number(memberId);
  const slug = String(appSlug || '').trim();
  if (!Number.isFinite(id) || id <= 0) {
    return { error: 'Vui lòng đăng nhập tài khoản trước.', status: 401, needLogin: true };
  }
  if (!slug || slug === '*' || slug === 'all' || slug.startsWith('@')) {
    return { error: 'Vui lòng chọn một đầu sách cụ thể để nhận quà tặng tháng.', status: 400 };
  }

  const status = await getMemberMembershipStatus(db, id, payCfg);
  if (!status.isActive) {
    return {
      error: 'Chỉ Thành viên đang hoạt động mới được nhận 1 sách giá 10.000đ miễn phí hằng tháng (không cộng dồn). Hãy đăng ký Thành viên trước!',
      status: 403,
      needMembership: true
    };
  }

  const app = await db.prepare(
    'SELECT id, slug, title, short_title, is_paid, price_vnd, book_drive_url FROM apps WHERE slug = ? AND is_published = 1'
  ).get(slug);
  if (!app) {
    return { error: 'Không tìm thấy đầu sách/học liệu này.', status: 404 };
  }

  const basePrice = getEffectiveAppPrice(app, payCfg);
  if (Number(app.is_paid) !== 1 || basePrice !== 10000) {
    return {
      error: 'Chương trình tặng sách hằng tháng chỉ áp dụng cho các đầu sách giá 10.000đ.',
      status: 400,
      notEligiblePrice: true
    };
  }

  const unlocks = await loadMemberUnlocks(db, id);
  if (unlocks.has(app.slug) || unlocks.has('*')) {
    return {
      error: 'Đầu sách này đã được mở khóa sẵn trong Tủ sách của bạn (không trừ suất tặng tháng này).',
      status: 400,
      alreadyUnlocked: true
    };
  }

  if (status.remainingThisMonth <= 0) {
    return {
      error: `Bạn đã nhận đủ ${status.monthlyLimit}/${status.monthlyLimit} sách tặng trong tháng ${status.monthKey}. Suất tháng này không cộng dồn; suất mới sẽ mở vào đầu tháng tiếp theo!`,
      status: 400,
      quotaExhausted: true
    };
  }

  await db.prepare(
    'INSERT OR IGNORE INTO member_monthly_gifts (member_id, month_key, app_slug, app_title) VALUES (?, ?, ?, ?)'
  ).run(id, status.monthKey, app.slug, app.title);
  await db.prepare(
    "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'monthly_gift')"
  ).run(id, app.slug);
  await db.flush();
  invalidateMemberUnlocks(id);

  const nextUsed = status.usedThisMonth + 1;
  return {
    ok: true,
    app,
    monthKey: status.monthKey,
    monthlyLimit: status.monthlyLimit,
    usedThisMonth: nextUsed,
    remainingThisMonth: Math.max(0, status.monthlyLimit - nextUsed)
  };
}

async function claimOrderKeyForMember(db, memberId, rawUnlockKey, payCfg = {}) {
  const id = Number(memberId);
  const key = String(rawUnlockKey || '').trim().toUpperCase();
  if (!Number.isFinite(id) || id <= 0) {
    return { error: 'Vui lòng đăng nhập tài khoản.', status: 401 };
  }
  if (!key) {
    return { error: 'Vui lòng nhập mã mở khóa sách đã mua (VD: UK...).', status: 400 };
  }
  const order = await db.prepare(
    "SELECT * FROM app_orders WHERE UPPER(unlock_key) = ? AND status = 'paid'"
  ).get(key);
  if (!order) {
    return { error: 'Mã mở khóa không đúng hoặc đơn hàng chưa được xác nhận thanh toán.', status: 404 };
  }
  if (Number(order.member_id) > 0 && Number(order.member_id) !== id) {
    return { error: 'Mã mở khóa này đã được liên kết với một tài khoản khác.', status: 409 };
  }
  if (!Number(order.member_id)) {
    await db.prepare('UPDATE app_orders SET member_id = ? WHERE id = ?').run(id, order.id);
  }
  if (order.app_slug === '@membership') {
    const act = await activateMemberSubscription(
      db,
      id,
      payCfg.membershipDurationDays || 30,
      order.order_code
    );
    return { ok: true, isMembership: true, order, expiresAt: act.expiresAt };
  }
  await db.prepare(
    "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'purchase')"
  ).run(id, order.app_slug);
  await db.flush();
  invalidateMemberUnlocks(id);
  return { ok: true, isMembership: false, order };
}

async function getMemberLibraryData(db, memberId, payCfg = {}) {
  const id = Number(memberId);
  const globalDrive = (payCfg && payCfg.bonusDriveUrl && /^https?:\/\//i.test(payCfg.bonusDriveUrl))
    ? String(payCfg.bonusDriveUrl).trim()
    : '';

  const paidOrders = await db.prepare(
    "SELECT order_code, unlock_key, app_slug, app_title, amount_vnd, paid_at, created_at FROM app_orders WHERE member_id = ? AND status = 'paid' ORDER BY id DESC"
  ).all(id);

  const memberUnlockRows = await db.prepare(
    "SELECT app_slug, source, granted_at FROM member_unlocks WHERE member_id = ? AND app_slug NOT LIKE '@%' ORDER BY granted_at DESC"
  ).all(id);

  const monthlyGifts = await db.prepare(
    'SELECT month_key, app_slug, app_title, claimed_at FROM member_monthly_gifts WHERE member_id = ? ORDER BY id DESC'
  ).all(id);

  const giftBySlug = new Map();
  for (const g of monthlyGifts || []) {
    if (!giftBySlug.has(g.app_slug)) giftBySlug.set(g.app_slug, g);
  }

  const orderBySlug = new Map();
  let hasComboOrder = false;
  for (const o of paidOrders || []) {
    if (o.app_slug === '*') hasComboOrder = true;
    if (!orderBySlug.has(o.app_slug)) orderBySlug.set(o.app_slug, o);
  }

  const unlockSourceMap = new Map();
  let hasComboUnlock = hasComboOrder;
  for (const u of memberUnlockRows || []) {
    if (u.app_slug === '*') hasComboUnlock = true;
    if (!unlockSourceMap.has(u.app_slug)) unlockSourceMap.set(u.app_slug, u);
  }

  const slugSet = new Set([
    ...Array.from(orderBySlug.keys()).filter((s) => s !== '*' && !s.startsWith('@')),
    ...Array.from(unlockSourceMap.keys()).filter((s) => s !== '*' && !s.startsWith('@'))
  ]);

  let books = [];
  if (slugSet.size > 0) {
    const allApps = await db.prepare(
      'SELECT a.slug, a.title, a.short_title, a.book_drive_url, c.name AS category_name FROM apps a LEFT JOIN categories c ON a.category_id = c.id'
    ).all();
    const appMap = new Map((allApps || []).map((a) => [a.slug, a]));
    for (const slug of slugSet) {
      const app = appMap.get(slug);
      if (!app) continue;
      const ord = orderBySlug.get(slug);
      const gift = giftBySlug.get(slug);
      const unl = unlockSourceMap.get(slug);
      const source = ord
        ? 'purchase'
        : (gift || (unl && unl.source === 'monthly_gift') ? 'monthly_gift' : 'request');
      const driveUrl = (app.book_drive_url && /^https?:\/\//i.test(app.book_drive_url))
        ? String(app.book_drive_url).trim()
        : ((source === 'purchase' || source === 'monthly_gift' || hasComboOrder) ? globalDrive : '');
      books.push({
        slug: app.slug,
        title: app.title,
        short_title: app.short_title || app.title,
        category_name: app.category_name || '',
        source,
        month_key: gift ? gift.month_key : '',
        order_code: ord ? ord.order_code : '',
        unlock_key: ord ? ord.unlock_key : '',
        amount_vnd: ord ? ord.amount_vnd : 0,
        drive_url: driveUrl,
        granted_at: (ord && (ord.paid_at || ord.created_at)) || (gift && gift.claimed_at) || (unl && unl.granted_at) || ''
      });
    }
    books.sort((a, b) => {
      const rank = { purchase: 0, monthly_gift: 1, request: 2 };
      if (rank[a.source] !== rank[b.source]) return rank[a.source] - rank[b.source];
      return String(a.title).localeCompare(String(b.title), 'vi');
    });
  }

  return {
    hasCombo: hasComboUnlock,
    comboOrder: orderBySlug.get('*') || null,
    comboDriveUrl: hasComboOrder ? globalDrive : '',
    paidOrders: paidOrders || [],
    monthlyGifts: monthlyGifts || [],
    books
  };
}

async function createBookRequest(db, memberId, payload = {}, payCfg = {}) {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) {
    return { error: 'Vui lòng đăng nhập tài khoản trước.', status: 401, needLogin: true };
  }
  const memStatus = await getMemberMembershipStatus(db, id, payCfg);
  if (!memStatus.isActive) {
    return {
      error: 'Chức năng Yêu cầu sách dành cho Thành viên. Hãy đăng ký Thành viên để gửi yêu cầu biên soạn sách & nhận 1 sách 10.000đ mỗi tháng!',
      status: 403,
      needMembership: true
    };
  }
  const bookTitle = String(payload.book_title || '').trim().slice(0, 200);
  const bookAuthor = String(payload.book_author || '').trim().slice(0, 160);
  const specialty = String(payload.specialty || '').trim().slice(0, 100);
  const note = String(payload.note || '').trim().slice(0, 600);

  if (bookTitle.length < 3) {
    return { error: 'Vui lòng nhập tên sách hoặc giáo trình cần yêu cầu (ít nhất 3 ký tự).', status: 400 };
  }

  const pendingRow = await db.prepare(
    "SELECT COUNT(*) AS cnt FROM book_requests WHERE member_id = ? AND status = 'pending'"
  ).get(id);
  if (Number((pendingRow && pendingRow.cnt) || 0) >= 10) {
    return { error: 'Bạn đang có 10 yêu cầu sách chờ xử lý. Vui lòng đợi quản trị viên phản hồi trước khi gửi thêm.', status: 429 };
  }

  await db.prepare(`
    INSERT INTO book_requests (member_id, book_title, book_author, specialty, note, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(id, bookTitle, bookAuthor, specialty, note);
  await db.flush();

  const created = await db.prepare(
    'SELECT * FROM book_requests WHERE member_id = ? ORDER BY id DESC LIMIT 1'
  ).get(id);
  return { ok: true, bookRequest: created };
}

async function getMemberBookRequests(db, memberId, limit = 30) {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) return [];
  const lim = Math.max(1, Math.min(100, Number(limit) || 30));
  return db.prepare(`
    SELECT br.*, a.title AS fulfilled_app_title
    FROM book_requests br
    LEFT JOIN apps a ON a.slug = br.fulfilled_app_slug
    WHERE br.member_id = ?
    ORDER BY br.id DESC
    LIMIT ?
  `).all(id, lim);
}

async function getLatestRequest(db, memberId, appSlug) {
  return db.prepare(
    'SELECT * FROM unlock_requests WHERE member_id = ? AND app_slug = ? ORDER BY id DESC LIMIT 1'
  ).get(memberId, appSlug);
}

// Tạo yêu cầu xin mở khóa (chỉ cho tài khoản đã đăng ký). Trả {error,status} hoặc {request, existing}
async function createUnlockRequest(db, member, appSlug, note = '', payCfg = {}) {
  if (!member || !member.id) return { error: 'Bạn cần đăng nhập tài khoản để xin mở khóa.', status: 401, needLogin: true };
  const slug = String(appSlug || '').trim();
  const isCombo = slug === '*' || slug === 'all';
  const isMembership = slug === '@membership';
  if (!slug) {
    return { error: 'Thiếu học liệu cần xin mở khóa.', status: 400 };
  }
  let app;
  if (isMembership) {
    const memSt = await getMemberMembershipStatus(db, member.id, payCfg);
    if (memSt.isActive) {
      return { error: 'Tài khoản của bạn đã là Thành viên đang hoạt động.', status: 400, alreadyUnlocked: true };
    }
    const days = Number(payCfg.membershipDurationDays) || 30;
    const giftLim = Number.isFinite(Number(payCfg.membershipMonthlyGiftLimit)) ? Number(payCfg.membershipMonthlyGiftLimit) : 1;
    app = { slug: '@membership', title: `Đăng ký Thành viên (${days} ngày · Tặng ${giftLim} sách/tháng)`, is_paid: 1 };
  } else if (isCombo) {
    const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
    app = { slug: '*', title: `Combo toàn bộ ${Number((cnt && cnt.cnt) || 0)} học liệu`, is_paid: 1 };
  } else {
    app = await db.prepare('SELECT id, slug, title, is_paid FROM apps WHERE slug = ? AND is_published = 1').get(slug);
    if (!app) return { error: 'Không tìm thấy học liệu.', status: 404 };
    if (Number(app.is_paid) !== 1) return { error: 'Học liệu này đang miễn phí, không cần xin mở khóa.', status: 400 };
  }
  const targetSlug = app.slug;

  if (!isMembership) {
    const unlocks = await loadMemberUnlocks(db, member.id);
    if (unlocks.has(targetSlug) || unlocks.has('*')) {
      return { error: 'Tài khoản của bạn đã được mở khóa học liệu này.', status: 400, alreadyUnlocked: true };
    }
  }

  const latest = await getLatestRequest(db, member.id, targetSlug);
  if (latest && latest.status === 'pending') {
    return { request: latest, existing: true, app };
  }
  // Đang có yêu cầu combo chờ duyệt thì không cần xin từng học liệu
  const pendingCombo = targetSlug !== '*' ? await getLatestRequest(db, member.id, '*') : null;
  if (pendingCombo && pendingCombo.status === 'pending') {
    return { request: pendingCombo, existing: true, app };
  }

  let code = generateRequestCode();
  for (let i = 0; i < 6; i++) {
    const exists = await db.prepare('SELECT id FROM unlock_requests WHERE request_code = ?').get(code);
    if (!exists) break;
    code = generateRequestCode();
  }
  await db.prepare(`
    INSERT INTO unlock_requests (request_code, member_id, app_slug, app_title, note, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(code, member.id, targetSlug, app.title, String(note || '').trim().slice(0, 300));
  await db.flush();
  const request = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
  return { request, existing: false, app };
}

// Quên mật khẩu: tạo token dùng 1 lần (lưu dạng hash), hiệu lực 60 phút
const RESET_TTL_MS = 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

async function createPasswordReset(db, email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  const member = await db.prepare('SELECT id, username, email FROM members WHERE email = ?').get(clean);
  if (!member) return null;
  const token = crypto.randomBytes(24).toString('hex');
  await db.prepare('DELETE FROM password_resets WHERE member_id = ? OR expires_at < ?').run(member.id, Date.now());
  await db.prepare('INSERT INTO password_resets (token_hash, member_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), member.id, Date.now() + RESET_TTL_MS);
  await db.flush();
  return { token, member };
}

async function findPasswordReset(db, token) {
  if (!token || !/^[a-f0-9]{48}$/.test(String(token))) return null;
  const row = await db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(hashToken(token));
  if (!row || Number(row.expires_at) < Date.now()) return null;
  return row;
}

async function consumePasswordReset(db, token, passwordHash) {
  const row = await findPasswordReset(db, token);
  if (!row) return false;
  await db.prepare('UPDATE members SET password_hash = ? WHERE id = ?').run(passwordHash, row.member_id);
  await db.prepare('DELETE FROM password_resets WHERE member_id = ?').run(row.member_id);
  await db.flush();
  return true;
}

// Admin duyệt: cấp quyền mở khóa gắn với tài khoản (không phụ thuộc cookie/thiết bị)
async function approveUnlockRequest(db, requestCode, durationDays = 30) {
  const code = String(requestCode || '').trim().toUpperCase();
  const reqRow = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
  if (!reqRow) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  if (reqRow.status === 'approved') return { ok: true, already: true, request: reqRow };
  await db.prepare(
    "UPDATE unlock_requests SET status = 'approved', decided_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(reqRow.id);
  if (reqRow.app_slug === '@membership') {
    await activateMemberSubscription(db, reqRow.member_id, durationDays, `REQ_${reqRow.request_code}`);
  } else {
    await db.prepare(
      "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'request')"
    ).run(reqRow.member_id, reqRow.app_slug);
    await db.flush();
    invalidateMemberUnlocks(reqRow.member_id);
  }
  return { ok: true, request: { ...reqRow, status: 'approved' } };
}

async function rejectUnlockRequest(db, requestCode) {
  const code = String(requestCode || '').trim().toUpperCase();
  const reqRow = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
  if (!reqRow) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  if (reqRow.status === 'approved') return { ok: false, error: 'Yêu cầu đã được duyệt trước đó.' };
  await db.prepare(
    "UPDATE unlock_requests SET status = 'rejected', decided_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(reqRow.id);
  await db.flush();
  return { ok: true, request: { ...reqRow, status: 'rejected' } };
}

// Thu hồi quyền đã duyệt (Admin)
async function revokeUnlockRequest(db, requestCode) {
  const code = String(requestCode || '').trim().toUpperCase();
  const reqRow = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
  if (!reqRow) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  await db.prepare("UPDATE unlock_requests SET status = 'rejected', decided_at = CURRENT_TIMESTAMP WHERE id = ?").run(reqRow.id);
  await db.prepare('DELETE FROM member_unlocks WHERE member_id = ? AND app_slug = ?').run(reqRow.member_id, reqRow.app_slug);
  await db.flush();
  invalidateMemberUnlocks(reqRow.member_id);
  return { ok: true, request: { ...reqRow, status: 'rejected' } };
}

const IGNORED_STORAGE_PREFIXES = ['thbs_music_', 'thbs_tts_', 'thbs_progress_', 'thbs_sync_'];

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

async function getMemberAppProgress(db, memberId, appSlug) {
  const id = Number(memberId);
  const slug = String(appSlug || '').trim();
  if (!Number.isFinite(id) || id <= 0 || !slug) return null;
  const row = await db.prepare(
    'SELECT storage_json, summary_json, updated_at FROM member_progress WHERE member_id = ? AND app_slug = ?'
  ).get(id, slug);
  if (!row) return null;
  return {
    storage: safeJsonParse(row.storage_json, {}),
    summary: safeJsonParse(row.summary_json, {}),
    updatedAt: row.updated_at || null
  };
}

async function getMemberProgressList(db, memberId, limit = 20) {
  const id = Number(memberId);
  if (!Number.isFinite(id) || id <= 0) return [];
  const lim = Math.max(1, Math.min(50, Math.floor(Number(limit) || 20)));
  const rows = await db.prepare(`
    SELECT p.app_slug, COALESCE(a.title, p.app_slug) AS title, p.summary_json, p.updated_at
    FROM member_progress p
    LEFT JOIN apps a ON a.slug = p.app_slug
    WHERE p.member_id = ?
    ORDER BY p.updated_at DESC
    LIMIT ?
  `).all(id, lim);
  return (rows || []).map((r) => ({
    app_slug: r.app_slug,
    title: r.title,
    summary: safeJsonParse(r.summary_json, {}),
    updated_at: r.updated_at
  }));
}

async function saveMemberAppProgress(db, memberId, appSlug, storageObj, summaryObj) {
  const id = Number(memberId);
  const slug = String(appSlug || '').trim();
  if (!Number.isFinite(id) || id <= 0 || !slug) {
    return { error: 'Thiếu thông tin tài khoản hoặc học liệu.', status: 400 };
  }
  const cleanStorage = {};
  if (storageObj && typeof storageObj === 'object' && !Array.isArray(storageObj)) {
    for (const [k, v] of Object.entries(storageObj)) {
      if (typeof k !== 'string' || typeof v !== 'string') continue;
      if (IGNORED_STORAGE_PREFIXES.some((p) => k.startsWith(p))) continue;
      cleanStorage[k] = v;
    }
  }
  const storageJson = JSON.stringify(cleanStorage);
  if (Buffer.byteLength(storageJson, 'utf8') > 262144) {
    return { error: 'Dữ liệu tiến độ quá lớn.', status: 413 };
  }

  let cleanSummary = {};
  if (summaryObj && typeof summaryObj === 'object' && !Array.isArray(summaryObj)) {
    cleanSummary = summaryObj;
  }
  let summaryJson = JSON.stringify(cleanSummary);
  if (Buffer.byteLength(summaryJson, 'utf8') > 2048) {
    summaryJson = '{}';
  }

  await db.prepare(`
    INSERT OR REPLACE INTO member_progress (member_id, app_slug, storage_json, summary_json, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).run(id, slug, storageJson, summaryJson);
  await db.flush();
  return { ok: true };
}

async function getPendingRequestsSummary(db, minAgeHours = 0) {
  const hours = Math.max(0, Math.floor(Number(minAgeHours) || 0));
  if (hours > 0) {
    return db.prepare(`
      SELECT r.*, m.username AS member_username, m.email AS member_email
      FROM unlock_requests r
      LEFT JOIN members m ON m.id = r.member_id
      WHERE r.status = 'pending' AND r.created_at <= datetime('now', '-' || ? || ' hours')
      ORDER BY r.created_at ASC
    `).all(hours);
  }
  return db.prepare(`
    SELECT r.*, m.username AS member_username, m.email AS member_email
    FROM unlock_requests r
    LEFT JOIN members m ON m.id = r.member_id
    WHERE r.status = 'pending'
    ORDER BY r.created_at ASC
  `).all();
}

async function approveAllPendingRequests(db) {
  const pending = await db.prepare("SELECT * FROM unlock_requests WHERE status = 'pending' ORDER BY id ASC").all();
  if (!pending || !pending.length) {
    return { ok: true, count: 0, approvedRequests: [] };
  }
  const approvedRequests = [];
  for (const reqRow of pending) {
    await db.prepare(
      "UPDATE unlock_requests SET status = 'approved', decided_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'"
    ).run(reqRow.id);
    if (reqRow.app_slug === '@membership') {
      await activateMemberSubscription(db, reqRow.member_id, 30, `REQ_${reqRow.request_code}`);
    } else {
      await db.prepare(
        "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'request')"
      ).run(reqRow.member_id, reqRow.app_slug);
    }
    invalidateMemberUnlocks(reqRow.member_id);
    approvedRequests.push({ ...reqRow, status: 'approved' });
  }
  await db.flush();
  return { ok: true, count: approvedRequests.length, approvedRequests };
}

module.exports = {
  generateRequestCode,
  invalidateMemberUnlocks,
  loadMemberUnlocks,
  createMemberAccessMiddleware,
  getMemberById,
  getCurrentMonthKeyVn,
  isMemberSubscriptionActive,
  getMemberMembershipStatus,
  activateMemberSubscription,
  revokeMemberSubscription,
  claimMonthlyGiftBook,
  claimOrderKeyForMember,
  getMemberLibraryData,
  createBookRequest,
  getMemberBookRequests,
  getLatestRequest,
  createPasswordReset,
  findPasswordReset,
  consumePasswordReset,
  createUnlockRequest,
  approveUnlockRequest,
  rejectUnlockRequest,
  revokeUnlockRequest,
  getMemberAppProgress,
  getMemberProgressList,
  saveMemberAppProgress,
  getPendingRequestsSummary,
  approveAllPendingRequests
};
