'use strict';

function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  const wantsJson =
    (req.headers['content-type'] || '').includes('application/json') ||
    (req.headers.accept || '').includes('application/json');
  if (wantsJson) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập quản trị viên.' });
  }
  return res.redirect('/auth/login');
}

module.exports = { requireAuth };
