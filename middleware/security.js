'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DEFAULT_PUBLIC_BASE_URL = 'https://tu-hoc-bs.onrender.com';
const WEAK_SECRETS = new Set([
  '',
  'change-this-to-a-long-random-secret',
  'tuhocbs-local-dev-secret'
]);
const MAX_IP_MAP_SIZE = 5000;

let cachedAppSecret = null;

function getAppSecret() {
  if (cachedAppSecret) return cachedAppSecret;

  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  if (envSecret && !WEAK_SECRETS.has(envSecret)) {
    cachedAppSecret = envSecret;
    return cachedAppSecret;
  }

  const candidates = [
    path.join(__dirname, '..', 'db', '.app_secret'),
    path.join(os.tmpdir(), 'tuhocbs-app-secret')
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const existing = String(fs.readFileSync(filePath, 'utf8') || '').trim();
        if (existing && !WEAK_SECRETS.has(existing)) {
          cachedAppSecret = existing;
          return cachedAppSecret;
        }
      }
    } catch (e) { /* try next */ }
  }

  const generated = crypto.randomBytes(32).toString('hex');
  for (const filePath of candidates) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, generated, { encoding: 'utf8', mode: 0o600 });
      cachedAppSecret = generated;
      return cachedAppSecret;
    } catch (e) { /* try fallback */ }
  }

  cachedAppSecret = generated;
  return cachedAppSecret;
}

function isTrustedHost(hostname) {
  if (!hostname) return false;
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1') return true;
  if (h.endsWith('.onrender.com') && h.length > '.onrender.com'.length) return true;
  if (h.endsWith('.trycloudflare.com') && h.length > '.trycloudflare.com'.length) return true;

  const extra = String(process.env.ALLOWED_HOSTS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const entry of extra) {
    if (entry.startsWith('*.')) {
      const suffix = entry.slice(1);
      if (h.endsWith(suffix) && h.length > suffix.length) return true;
    } else if (h === entry) {
      return true;
    }
  }
  return false;
}

function getSafeBaseUrl(req) {
  const configured = String(process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  const rawHost = req && typeof req.get === 'function' ? String(req.get('host') || '').trim() : '';
  const isLocalReq = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i.test(rawHost);

  if (configured && !isLocalReq) {
    return configured;
  }

  if (!rawHost || !/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost)) {
    return configured || DEFAULT_PUBLIC_BASE_URL;
  }

  const hostname = rawHost.replace(/:\d+$/, '').toLowerCase();
  if (!isTrustedHost(hostname)) {
    return DEFAULT_PUBLIC_BASE_URL;
  }

  const rawProto = String((req.headers && req.headers['x-forwarded-proto']) || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = (rawProto === 'http' || rawProto === 'https') ? rawProto : 'https';
  return `${proto}://${rawHost}`;
}

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.path.startsWith('/admin') || req.path.startsWith('/auth')) {
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
  }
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
    if (req.file && req.file.path) {
      fs.unlink(req.file.path, () => {});
    }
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

function pruneIpMap(map, now = Date.now()) {
  if (map.size < MAX_IP_MAP_SIZE) return;
  for (const [key, entry] of map.entries()) {
    if (now > entry.resetAt) map.delete(key);
  }
  if (map.size >= MAX_IP_MAP_SIZE) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
}

function createRateLimiter({ windowMs = 60000, max = 60, message = 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' } = {}) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now > entry.resetAt) hits.delete(key);
    }
  }, Math.max(10000, Math.min(windowMs, 15 * 60 * 1000)));
  if (cleanup.unref) cleanup.unref();

  return function rateLimiter(req, res, next) {
    const ip = getClientIp(req);
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      pruneIpMap(hits, now);
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const wantsJson =
        (req.headers['content-type'] || '').includes('application/json') ||
        (req.headers.accept || '').includes('application/json') ||
        (req.path && req.path.startsWith('/api/')) ||
        (req.originalUrl && req.originalUrl.startsWith('/api/'));
      if (wantsJson) {
        return res.status(429).json({ error: message });
      }
      return res.status(429).send(message);
    }
    next();
  };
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
    pruneIpMap(failedLogins, now);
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
  getAppSecret,
  getSafeBaseUrl,
  getClientIp,
  createRateLimiter,
  securityHeaders,
  ensureCsrfToken,
  verifyCsrf,
  isLoginBlocked,
  recordFailedLogin,
  clearFailedLogin,
  isSafeExternalUrl
};
