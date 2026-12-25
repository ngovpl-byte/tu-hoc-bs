'use strict';

require('./db/loadEnv');
const express = require('express');
const crypto = require('crypto');
const session = require('express-session');
const compression = require('compression');
const path = require('path');
const fs = require('fs');

const { initDb } = require('./db/database');
const SqliteSessionStore = require('./db/sessionStore');
const { securityHeaders, ensureCsrfToken } = require('./middleware/security');
const { getAppsRoot } = require('./services/appStorage');
const { getPaymentConfig, isAppLockedForRequest } = require('./services/paymentService');
const { assetProxy } = require('./services/assetProxy');
const { createPublicRouter } = require('./routes/public');
const { createAuthRouter } = require('./routes/auth');
const { createAdminRouter } = require('./routes/admin');
const { createPaymentsRouter } = require('./routes/payments');

async function createApp() {
  const db = await initDb();
  const appsRoot = getAppsRoot();
  if (!fs.existsSync(appsRoot)) fs.mkdirSync(appsRoot, { recursive: true });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  app.use(securityHeaders);
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const sessionMiddleware = session({
    store: new SqliteSessionStore(db),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0'
    }
  });

  app.use(sessionMiddleware);
  app.use(ensureCsrfToken);

  // Đảm bảo URL /apps/<slug> luôn có dấu / cuối để đường dẫn tương đối ./data/*.js hoạt động đúng
  app.use('/apps/:slug', (req, res, next) => {
    if (req.path === '/' && !req.originalUrl.split('?')[0].endsWith('/')) {
      const qsIdx = req.originalUrl.indexOf('?');
      const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
      return res.redirect(301, req.baseUrl + '/' + qs);
    }
    next();
  });

  // Bảo vệ app thu phí nếu paywall đang bật
  app.use('/apps/:slug', async (req, res, next) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const appRow = await db.prepare('SELECT id, slug, title, is_paid, price_vnd FROM apps WHERE slug = ?').get(slug);
      if (!appRow) return next();
      const payCfg = await getPaymentConfig(db);
      if (!isAppLockedForRequest(appRow, payCfg, req)) return next();

      if ((req.headers.accept || '').includes('application/json') || req.path.endsWith('.json')) {
        return res.status(402).json({ error: 'Ứng dụng này yêu cầu mở khóa.', appSlug: slug });
      }
      return res.status(402).send(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Cần mở khóa</title></head><body style="font-family:sans-serif;text-align:center;padding:48px 16px;background:#f8fafc;color:#0f2942;"><h2>Ứng dụng này cần mở khóa để truy cập</h2><p style="margin:12px 0 20px;color:#475569;">Vui lòng mở trang học chính thức để thanh toán qua VietQR hoặc nhập mã mở khóa.</p><a href="/hoc/${encodeURIComponent(slug)}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Đi tới trang mở khóa →</a></body></html>`);
    } catch (err) {
      next(err);
    }
  });

  app.use('/apps', express.static(appsRoot, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html') || filePath.endsWith('.htm')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  }), assetProxy('/apps'));

  app.use('/music', express.static(path.join(__dirname, 'public', 'music'), {
    maxAge: '7d'
  }), assetProxy('/music'));

  app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.html' || ext === '.htm') {
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  }));

  app.use(async (req, res, next) => {
    try {
      res.locals.user = req.session.user || null;
      res.locals.currentPath = req.path;
      res.locals.maintenanceBanner = false;
      res.locals.isStatic = false;
      res.locals.staticPrefix = '/';

      const settingsRows = await db.prepare('SELECT key, value FROM settings').all();
      const settings = {};
      settingsRows.forEach((r) => { settings[r.key] = r.value; });
      res.locals.settings = settings;

      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      res.locals.categories = categories;

      const isMaintenance = settings.site_maintenance_mode === '1';
      const isBypass = req.path === '/health' || req.path.startsWith('/auth') || req.path.startsWith('/admin') || req.path.startsWith('/api');
      if (isMaintenance && !isBypass) {
        if (!req.session.user) {
          return res.status(503).render('error', {
            title: 'Website đang bảo trì',
            message: 'Hệ thống đang tạm khóa để cập nhật học liệu. Vui lòng quay lại sau.'
          });
        }
        res.locals.maintenanceBanner = true;
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', createPaymentsRouter());
  app.use('/', createPublicRouter());
  app.use('/auth', createAuthRouter());
  app.use('/admin', createAdminRouter());

  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Không tìm thấy trang',
      message: 'Trang bạn yêu cầu không tồn tại.'
    });
  });

  app.use((err, req, res, next) => {
    console.error('[Server Error]', err);
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).render('error', {
        title: 'File quá lớn',
        message: 'Dung lượng tệp tải lên vượt quá giới hạn cho phép.'
      });
    }
    res.status(500).render('error', {
      title: 'Lỗi hệ thống',
      message: 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'
    });
  });

  return { app, db };
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  createApp()
    .then(({ app, db }) => {
      app.listen(PORT, () => {
        console.log(`\n📘 Tự học BS (${db.isCloud ? 'Turso Cloud' : 'Local SQLite'}) đang chạy tại: http://localhost:${PORT}`);
        console.log(`🔧 Trang Quản trị & Up App: http://localhost:${PORT}/admin\n`);
      });
    })
    .catch((err) => {
      console.error('Không thể khởi động máy chủ:', err);
      process.exit(1);
    });
}

module.exports = { createApp };
