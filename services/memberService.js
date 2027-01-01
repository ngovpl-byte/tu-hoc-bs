'use strict';

const crypto = require('crypto');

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
  const set = new Set([...(rows || []), ...(paid || [])].map((r) => String(r.app_slug)));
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
  return db.prepare('SELECT id, username, email, display_name, created_at FROM members WHERE id = ?').get(id);
}

async function getLatestRequest(db, memberId, appSlug) {
  return db.prepare(
    'SELECT * FROM unlock_requests WHERE member_id = ? AND app_slug = ? ORDER BY id DESC LIMIT 1'
  ).get(memberId, appSlug);
}

// Tạo yêu cầu xin mở khóa (chỉ cho tài khoản đã đăng ký). Trả {error,status} hoặc {request, existing}
async function createUnlockRequest(db, member, appSlug, note = '') {
  if (!member || !member.id) return { error: 'Bạn cần đăng nhập tài khoản để xin mở khóa.', status: 401, needLogin: true };
  const slug = String(appSlug || '').trim();
  const isCombo = slug === '*' || slug === 'all';
  if (!slug) {
    return { error: 'Thiếu học liệu cần xin mở khóa.', status: 400 };
  }
  let app;
  if (isCombo) {
    const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
    app = { slug: '*', title: `Combo toàn bộ ${Number((cnt && cnt.cnt) || 0)} học liệu`, is_paid: 1 };
  } else {
    app = await db.prepare('SELECT id, slug, title, is_paid FROM apps WHERE slug = ? AND is_published = 1').get(slug);
    if (!app) return { error: 'Không tìm thấy học liệu.', status: 404 };
    if (Number(app.is_paid) !== 1) return { error: 'Học liệu này đang miễn phí, không cần xin mở khóa.', status: 400 };
  }
  const targetSlug = app.slug;

  const unlocks = await loadMemberUnlocks(db, member.id);
  if (unlocks.has(targetSlug) || unlocks.has('*')) {
    return { error: 'Tài khoản của bạn đã được mở khóa học liệu này.', status: 400, alreadyUnlocked: true };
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
async function approveUnlockRequest(db, requestCode) {
  const code = String(requestCode || '').trim().toUpperCase();
  const reqRow = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
  if (!reqRow) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  if (reqRow.status === 'approved') return { ok: true, already: true, request: reqRow };
  await db.prepare(
    "UPDATE unlock_requests SET status = 'approved', decided_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(reqRow.id);
  await db.prepare(
    "INSERT OR IGNORE INTO member_unlocks (member_id, app_slug, source) VALUES (?, ?, 'request')"
  ).run(reqRow.member_id, reqRow.app_slug);
  await db.flush();
  invalidateMemberUnlocks(reqRow.member_id);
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

module.exports = {
  generateRequestCode,
  invalidateMemberUnlocks,
  loadMemberUnlocks,
  createMemberAccessMiddleware,
  getMemberById,
  getLatestRequest,
  createPasswordReset,
  findPasswordReset,
  consumePasswordReset,
  createUnlockRequest,
  approveUnlockRequest,
  rejectUnlockRequest,
  revokeUnlockRequest
};
