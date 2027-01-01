'use strict';

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db/database');
const { getPaymentConfig, appendUnlockCookie, formatVnd } = require('../services/paymentService');
const { sendPasswordResetEmail } = require('../services/emailService');
const {
  createPasswordReset,
  findPasswordReset,
  consumePasswordReset,
  getMemberProgressList,
  getMemberMembershipStatus,
  getMemberLibraryData,
  getMemberBookRequests,
  claimOrderKeyForMember
} = require('../services/memberService');
const {
  verifyCsrf,
  createRateLimiter,
  getSafeBaseUrl,
  isLoginBlocked,
  recordFailedLogin,
  clearFailedLogin
} = require('../middleware/security');

function createAuthRouter() {
  const router = express.Router();
  const db = getDb();

  router.get('/login', (req, res) => {
    if (req.session && req.session.user) {
      return res.redirect('/admin');
    }
    res.render('auth/login', { error: null });
  });

  router.post('/login', verifyCsrf, async (req, res, next) => {
    try {
      if (isLoginBlocked(req)) {
        return res.status(429).render('auth/login', {
          error: 'Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút.'
        });
      }

      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '');

      const user = await db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        recordFailedLogin(req);
        return res.status(401).render('auth/login', {
          error: 'Tên đăng nhập hoặc mật khẩu không đúng.'
        });
      }

      clearFailedLogin(req);
      req.session.regenerate((regenErr) => {
        if (regenErr) return next(regenErr);
        req.session.user = {
          id: user.id,
          username: user.username,
          display_name: user.display_name
        };
        req.session.csrfToken = crypto.randomBytes(24).toString('hex');
        req.session.save((err) => {
          if (err) return next(err);
          res.redirect('/admin');
        });
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', verifyCsrf, (req, res) => {
    if (!req.session) return res.redirect('/');
    req.session.destroy(() => {
      res.redirect('/');
    });
  });

  // ===== TÀI KHOẢN THÀNH VIÊN (đăng ký để được xin mở khóa học liệu) =====
  const registerLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: 'Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau.'
  });

  function safeNext(raw) {
    const s = String(raw || '').trim();
    if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\') || s.length > 300) return '/';
    if (s.startsWith('/auth') || s.startsWith('/admin')) return '/';
    return s;
  }

  function renderMemberPage(res, view, status, extra = {}) {
    res.status(status).render(view, {
      title: view === 'auth/member-register' ? 'Đăng ký tài khoản' : 'Đăng nhập',
      error: null,
      form: {},
      next: '/',
      canonicalPath: view === 'auth/member-register' ? '/auth/dang-ky' : '/auth/dang-nhap',
      isStatic: false,
      staticPrefix: '/',
      ...extra
    });
  }

  function loginMember(req, res, next, member, target) {
    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);
      req.session.member = {
        id: member.id,
        username: member.username,
        display_name: member.display_name || member.username
      };
      req.session.csrfToken = crypto.randomBytes(24).toString('hex');
      req.session.save((err) => {
        if (err) return next(err);
        res.redirect(target);
      });
    });
  }

  router.get('/dang-ky', (req, res) => {
    const target = safeNext(req.query.next);
    if (req.session && req.session.member) return res.redirect(target);
    renderMemberPage(res, 'auth/member-register', 200, { next: target });
  });

  router.post('/dang-ky', registerLimiter, verifyCsrf, async (req, res, next) => {
    try {
      const target = safeNext(req.body.next);
      const username = String(req.body.username || '').trim().toLowerCase();
      const email = String(req.body.email || '').trim().toLowerCase();
      const displayName = String(req.body.display_name || '').trim().slice(0, 60);
      const password = String(req.body.password || '');
      const password2 = String(req.body.password2 || '');
      const form = { username, email, display_name: displayName };
      const fail = (msg) => renderMemberPage(res, 'auth/member-register', 400, { error: msg, form, next: target });

      if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
        return fail('Tên đăng nhập gồm 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
        return fail('Vui lòng nhập email hợp lệ.');
      }
      if (password.length < 6 || password.length > 100) {
        return fail('Mật khẩu cần từ 6 đến 100 ký tự.');
      }
      if (password !== password2) {
        return fail('Hai lần nhập mật khẩu không khớp.');
      }

      const dupUser = await db.prepare('SELECT id FROM members WHERE username = ?').get(username);
      if (dupUser) return fail('Tên đăng nhập này đã có người dùng.');
      const dupEmail = await db.prepare('SELECT id FROM members WHERE email = ?').get(email);
      if (dupEmail) return fail('Email này đã được đăng ký. Hãy đăng nhập.');

      const hash = await bcrypt.hash(password, 10);
      await db.prepare(
        'INSERT INTO members (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
      ).run(username, email, hash, displayName || username);
      await db.flush();
      const member = await db.prepare('SELECT * FROM members WHERE username = ?').get(username);
      loginMember(req, res, next, member, target);
    } catch (err) {
      next(err);
    }
  });

  router.get('/dang-nhap', (req, res) => {
    const target = safeNext(req.query.next);
    if (req.session && req.session.member) return res.redirect(target);
    renderMemberPage(res, 'auth/member-login', 200, { next: target });
  });

  router.post('/dang-nhap', verifyCsrf, async (req, res, next) => {
    try {
      const target = safeNext(req.body.next);
      if (isLoginBlocked(req)) {
        return renderMemberPage(res, 'auth/member-login', 429, {
          error: 'Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút.',
          next: target
        });
      }
      const login = String(req.body.username || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const member = await db.prepare('SELECT * FROM members WHERE username = ? OR email = ?').get(login, login);
      if (!member || !(await bcrypt.compare(password, member.password_hash))) {
        recordFailedLogin(req);
        return renderMemberPage(res, 'auth/member-login', 401, {
          error: 'Tên đăng nhập/email hoặc mật khẩu không đúng.',
          form: { username: login },
          next: target
        });
      }
      clearFailedLogin(req);
      loginMember(req, res, next, member, target);
    } catch (err) {
      next(err);
    }
  });

  // Trang tài khoản: tủ sách đã mua, gói thành viên (3 sách/tháng), yêu cầu sách mới, đồng bộ tiến độ & đổi mật khẩu
  async function renderAccount(req, res, extra = {}) {
    const memberId = req.session.member.id;
    const member = await db.prepare(
      'SELECT id, username, email, display_name, membership_tier, membership_expires_at, created_at FROM members WHERE id = ?'
    ).get(memberId);
    if (!member) {
      delete req.session.member;
      return res.redirect('/auth/dang-nhap');
    }
    const cfg = await getPaymentConfig(db);
    const membershipStatus = await getMemberMembershipStatus(db, memberId, cfg);
    const library = await getMemberLibraryData(db, memberId, cfg);
    const bookRequests = await getMemberBookRequests(db, memberId, 20);
    const unlocked = library.books || [];
    const hasCombo = Boolean(library.hasCombo);
    const requests = await db.prepare(
      'SELECT request_code, app_slug, app_title, status, created_at FROM unlock_requests WHERE member_id = ? ORDER BY id DESC LIMIT 30'
    ).all(memberId);
    const progressList = await getMemberProgressList(db, memberId, 20);
    res.render('auth/member-account', {
      title: 'Tủ sách & Tài khoản của tôi',
      accountMember: member,
      discountPercent: cfg.memberDiscountPercent,
      membershipStatus,
      membershipPriceFormatted: formatVnd(cfg.membershipPriceVnd || 49000),
      membershipDurationDays: cfg.membershipDurationDays || 30,
      library,
      bookRequests,
      unlocked,
      hasCombo,
      requests,
      progressList,
      formatVnd,
      claimMsg: null,
      claimErr: null,
      msg: null,
      err: null,
      canonicalPath: '/auth/tai-khoan',
      isStatic: false,
      staticPrefix: '/',
      ...extra
    });
  }

  const claimKeyLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Bạn đã thử gắn mã quá nhiều lần. Vui lòng thử lại sau 15 phút.'
  });

  router.post('/gan-ma-sach', claimKeyLimiter, verifyCsrf, async (req, res, next) => {
    try {
      if (!req.session || !req.session.member) return res.redirect('/auth/dang-nhap?next=%2Fauth%2Ftai-khoan');
      const cfg = await getPaymentConfig(db);
      const result = await claimOrderKeyForMember(db, req.session.member.id, req.body.unlock_key, cfg);
      if (result.error) {
        return renderAccount(req, res, { claimErr: result.error });
      }
      if (!result.isMembership && result.order && result.order.app_slug) {
        appendUnlockCookie(req, res, result.order.app_slug);
      }
      const successText = result.isMembership
        ? `🎉 Đã kích hoạt Gói Thành viên thành công (hiệu lực đến ${result.expiresAt || '30 ngày'})!`
        : `✅ Đã gắn sách "${result.order.app_title}" vào Tủ sách tài khoản của bạn!`;
      return renderAccount(req, res, { claimMsg: successText });
    } catch (err) {
      next(err);
    }
  });

  router.get('/tai-khoan', async (req, res, next) => {
    try {
      if (!req.session || !req.session.member) return res.redirect('/auth/dang-nhap?next=' + encodeURIComponent('/auth/tai-khoan'));
      await renderAccount(req, res);
    } catch (err) {
      next(err);
    }
  });

  router.post('/doi-mat-khau', verifyCsrf, async (req, res, next) => {
    try {
      if (!req.session || !req.session.member) return res.redirect('/auth/dang-nhap');
      const current = String(req.body.current_password || '');
      const pw = String(req.body.password || '');
      const pw2 = String(req.body.password2 || '');
      const row = await db.prepare('SELECT * FROM members WHERE id = ?').get(req.session.member.id);
      if (!row || !(await bcrypt.compare(current, row.password_hash))) {
        return renderAccount(req, res, { err: 'Mật khẩu hiện tại không đúng.' });
      }
      if (pw.length < 6 || pw.length > 100) return renderAccount(req, res, { err: 'Mật khẩu mới cần từ 6 đến 100 ký tự.' });
      if (pw !== pw2) return renderAccount(req, res, { err: 'Hai lần nhập mật khẩu mới không khớp.' });
      await db.prepare('UPDATE members SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(pw, 10), row.id);
      await db.flush();
      await renderAccount(req, res, { msg: 'Đã đổi mật khẩu.' });
    } catch (err) {
      next(err);
    }
  });

  // ===== QUÊN MẬT KHẨU (gửi link qua email, dùng 1 lần, hiệu lực 60 phút) =====
  const forgotLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 8,
    message: 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.'
  });

  function renderSimple(res, view, status, extra = {}) {
    res.status(status).render(view, {
      title: 'Quên mật khẩu',
      error: null,
      info: null,
      token: '',
      canonicalPath: '/auth/quen-mat-khau',
      isStatic: false,
      staticPrefix: '/',
      ...extra
    });
  }

  router.get('/quen-mat-khau', (req, res) => renderSimple(res, 'auth/member-forgot', 200));

  router.post('/quen-mat-khau', forgotLimiter, verifyCsrf, async (req, res, next) => {
    try {
      const reset = await createPasswordReset(db, req.body.email);
      let smtpOk = true;
      if (reset) {
        const url = `${getSafeBaseUrl(req)}/auth/dat-lai-mat-khau?token=${reset.token}`;
        try {
          const r = await sendPasswordResetEmail(db, reset.member.email, url);
          if (!r.sent) smtpOk = false;
        } catch (e) {
          smtpOk = false;
          console.error('[Reset email]', e.message || e);
        }
      }
      // Luôn trả cùng một thông báo để không lộ email nào đã đăng ký
      renderSimple(res, 'auth/member-forgot', 200, {
        info: smtpOk
          ? 'Nếu email này đã đăng ký, chúng tôi vừa gửi link đặt lại mật khẩu (hiệu lực 60 phút). Hãy kiểm tra cả mục Spam.'
          : 'Hệ thống chưa gửi được email. Vui lòng nhắn quản trị viên qua Telegram để được đặt lại mật khẩu.'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/dat-lai-mat-khau', async (req, res, next) => {
    try {
      const token = String(req.query.token || '');
      const ok = await findPasswordReset(db, token);
      if (!ok) return renderSimple(res, 'auth/member-forgot', 400, { error: 'Link không hợp lệ hoặc đã hết hạn. Hãy yêu cầu link mới.' });
      renderSimple(res, 'auth/member-reset', 200, { title: 'Đặt lại mật khẩu', token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/dat-lai-mat-khau', forgotLimiter, verifyCsrf, async (req, res, next) => {
    try {
      const token = String(req.body.token || '');
      const pw = String(req.body.password || '');
      const pw2 = String(req.body.password2 || '');
      if (pw.length < 6 || pw.length > 100) {
        return renderSimple(res, 'auth/member-reset', 400, { title: 'Đặt lại mật khẩu', token, error: 'Mật khẩu cần từ 6 đến 100 ký tự.' });
      }
      if (pw !== pw2) {
        return renderSimple(res, 'auth/member-reset', 400, { title: 'Đặt lại mật khẩu', token, error: 'Hai lần nhập mật khẩu không khớp.' });
      }
      const done = await consumePasswordReset(db, token, await bcrypt.hash(pw, 10));
      if (!done) return renderSimple(res, 'auth/member-forgot', 400, { error: 'Link không hợp lệ hoặc đã hết hạn. Hãy yêu cầu link mới.' });
      renderMemberPage(res, 'auth/member-login', 200, { next: '/', info: 'Đã đặt lại mật khẩu. Hãy đăng nhập.' });
    } catch (err) {
      next(err);
    }
  });

  router.post('/dang-xuat', verifyCsrf, (req, res) => {
    if (req.session) {
      delete req.session.member;
      return req.session.save(() => res.redirect(safeNext(req.body.next)));
    }
    res.redirect('/');
  });

  return router;
}

module.exports = { createAuthRouter };
