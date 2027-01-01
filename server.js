'use strict';

require('./db/loadEnv');
const express = require('express');
const session = require('express-session');
const compression = require('compression');
const path = require('path');
const fs = require('fs');

const { initDb } = require('./db/database');
const { SPECIALTY_GROUPS } = require('./db/seedCatalog');
const SqliteSessionStore = require('./db/sessionStore');
const { securityHeaders, ensureCsrfToken, getAppSecret, getSafeBaseUrl } = require('./middleware/security');
const { getAppsRoot } = require('./services/appStorage');
const { createPreviewGateMiddleware } = require('./services/previewGate');
const { createMemberAccessMiddleware } = require('./services/memberService');
const { assetProxy } = require('./services/assetProxy');
const { createPublicRouter } = require('./routes/public');
const { createAuthRouter } = require('./routes/auth');
const { createAdminRouter } = require('./routes/admin');
const { createPaymentsRouter } = require('./routes/payments');
const { createTtsRouter } = require('./routes/tts');
const { getPaymentConfig } = require('./services/paymentService');
const { sendPendingRequestsReminder } = require('./services/telegramBot');

function startPendingReminderScheduler(db) {
  if (process.env.DISABLE_REMINDER_SCHEDULER === '1') return;
  async function tick() {
    try {
      const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
      const hour = vnNow.getUTCHours();
      if (hour < 8) return;
      const todayVn = vnNow.toISOString().slice(0, 10);
      const lastRow = await db.prepare("SELECT value FROM settings WHERE key = 'last_pending_reminder_date'").get();
      if (lastRow && lastRow.value === todayVn) return;
      const cfg = await getPaymentConfig(db);
      if (!cfg.telegramBotToken || !cfg.telegramAdminChatId) return;
      const cntRow = await db.prepare("SELECT COUNT(*) AS cnt FROM unlock_requests WHERE status = 'pending'").get();
      if (!cntRow || Number(cntRow.cnt) <= 0) return;
      await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_pending_reminder_date', ?)").run(todayVn);
      await db.flush();
      const base = (process.env.PUBLIC_BASE_URL || 'https://tu-hoc-bs.onrender.com').replace(/\/+$/, '');
      await sendPendingRequestsReminder(db, base);
    } catch (e) {
      /* ignore scheduler errors */
    }
  }
  const timer = setInterval(tick, 30 * 60 * 1000);
  if (timer.unref) timer.unref();
}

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

  const sessionSecret = getAppSecret();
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

  // Phục vụ các thư mục tĩnh thuần túy trước sessionMiddleware (không đặt public/ tổng lên trước previewGate)
  app.use('/css', express.static(path.join(__dirname, 'public', 'css'), { maxAge: '7d' }));
  app.use('/js', express.static(path.join(__dirname, 'public', 'js'), { maxAge: '1d' }));
  app.use('/images', express.static(path.join(__dirname, 'public', 'images'), { maxAge: '7d' }));
  app.use('/music', express.static(path.join(__dirname, 'public', 'music'), { maxAge: '7d' }), assetProxy('/music'));

  app.use((req, res, next) => {
    const hasSid = Boolean(req.headers.cookie && req.headers.cookie.includes('connect.sid='));
    if (req.path.startsWith('/auth') || req.path.startsWith('/admin') || hasSid) {
      return sessionMiddleware(req, res, next);
    }
    req.session = null;
    next();
  });

  app.use((req, res, next) => {
    if (req.session) {
      return ensureCsrfToken(req, res, next);
    }
    res.locals.csrfToken = '';
    next();
  });

  // Nạp quyền mở khóa đã được Admin duyệt cho tài khoản thành viên đang đăng nhập
  app.use(createMemberAccessMiddleware(db));

  // Đảm bảo URL /apps/<slug> luôn có dấu / cuối để đường dẫn tương đối ./data/*.js hoạt động đúng
  app.use('/apps/:slug', (req, res, next) => {
    if (req.path === '/' && !req.originalUrl.split('?')[0].endsWith('/')) {
      const qsIdx = req.originalUrl.indexOf('?');
      const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
      return res.redirect(301, req.baseUrl + '/' + qs);
    }
    next();
  });

  // Chặn công cụ tìm kiếm index trực tiếp khung iframe /apps/ (ưu tiên index trang /hoc/<slug>)
  app.use('/apps', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Bảo vệ & giới hạn 30% học thử cho app thu phí nếu paywall đang bật
  app.use('/apps/:slug', createPreviewGateMiddleware(db, appsRoot));

  app.use('/apps', express.static(appsRoot, {
    setHeaders: (res, filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.html' || ext === '.htm' || ext === '.js' || ext === '.json') {
        res.setHeader('Cache-Control', 'no-cache, private');
        res.setHeader('Vary', 'Cookie');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    }
  }), assetProxy('/apps'));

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
      res.locals.user = (req.session && req.session.user) || null;
      res.locals.member = (req.session && req.session.member) || null;
      res.locals.currentPath = req.path;
      res.locals.maintenanceBanner = false;
      res.locals.isStatic = false;
      res.locals.staticPrefix = '/';

      if (req.path === '/health' || req.path === '/api' || req.path.startsWith('/api/')) {
        return next();
      }

      res.locals.seoBaseUrl = getSafeBaseUrl(req);

      const settings = await db.getCachedSettings();
      res.locals.settings = settings;

      const categories = await db.getCachedCategories();
      res.locals.categories = categories;
      res.locals.specialtyGroups = SPECIALTY_GROUPS;

      const isMaintenance = settings.site_maintenance_mode === '1';
      const isBypass = req.path === '/health' || req.path.startsWith('/auth') || req.path.startsWith('/admin') || req.path.startsWith('/api');
      if (isMaintenance && !isBypass) {
        if (!req.session || !req.session.user) {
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

  app.use('/api/tts', createTtsRouter(db));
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

  startPendingReminderScheduler(db);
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
