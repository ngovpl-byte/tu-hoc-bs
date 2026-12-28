'use strict';

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db/database');
const {
  verifyCsrf,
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

  return router;
}

module.exports = { createAuthRouter };
