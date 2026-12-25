'use strict';

const crypto = require('crypto');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function ensureCsrfToken(req, res, next) {
  if (req.session) {
    if (!req.session.csrfToken) {
      req.session.csrfToken = crypto.randomBytes(24).toString('hex');
    }
    res.locals.csrfToken = req.session.csrfToken;
  } else {
    res.locals.csrfToken = '';
  }
  next();
}

function verifyCsrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const sessionToken = req.session && req.session.csrfToken ? String(req.session.csrfToken) : '';
  const provided = String(
    (req.body && req.body._csrf) ||
    (req.query && req.query._csrf) ||
    req.headers['x-csrf-token'] ||
    ''
  );

  let valid = false;
  if (sessionToken && provided && sessionToken.length === provided.length) {
    try {
      valid = crypto.timingSafeEqual(Buffer.from(sessionToken), Buffer.from(provided));
    } catch (e) {
      valid = false;
    }
  }

  if (!valid) {
    const wantsJson =
      (req.headers['content-type'] || '').includes('application/json') ||
      (req.headers.accept || '').includes('application/json');
    if (wantsJson) {
      return res.status(403).json({ error: 'Phiên làm việc không hợp lệ hoặc đã hết hạn (CSRF).' });
    }
    return res.status(403).render('error', {
      title: 'Yêu cầu bị từ chối (403)',
      message: 'Phiên làm việc không hợp lệ hoặc đã hết hạn. Vui lòng quay lại và tải lại trang.'
    });
  }

  next();
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const failedLogins = new Map();

const loginCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of failedLogins.entries()) {
    if (now > entry.resetAt) failedLogins.delete(key);
  }
}, LOGIN_WINDOW_MS);
if (loginCleanup.unref) loginCleanup.unref();

function getClientIp(req) {
  return req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function isLoginBlocked(req) {
  const ip = getClientIp(req);
  const entry = failedLogins.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedLogins.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_LOGINS;
}

function recordFailedLogin(req) {
  const ip = getClientIp(req);
  const now = Date.now();
  let entry = failedLogins.get(ip);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    failedLogins.set(ip, entry);
  }
  entry.count += 1;
}

function clearFailedLogin(req) {
  failedLogins.delete(getClientIp(req));
}

function isSafeExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

module.exports = {
  securityHeaders,
  ensureCsrfToken,
  verifyCsrf,
  isLoginBlocked,
  recordFailedLogin,
  clearFailedLogin,
  isSafeExternalUrl
};
