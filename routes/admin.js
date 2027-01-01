'use strict';

const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { getDb } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { verifyCsrf, isSafeExternalUrl } = require('../middleware/security');
const {
  normalizeSlug,
  installHtmlApp,
  installZipApp,
  removeAppFiles,
  formatBytes,
  getAppsRoot
} = require('../services/appStorage');
const { exportStaticSite, parseHighlights } = require('../services/staticExporter');
const { clearPreviewGateCache } = require('../services/previewGate');
const crypto = require('crypto');
const {
  getPaymentConfig,
  generateOrderCode,
  formatVnd,
  getEffectiveAppPrice
} = require('../services/paymentService');
const {
  getBaseUrl,
  createOrderRecord,
  notifyTelegramOrderPaid,
  setupTelegramWebhook,
  callTelegramApi,
  decideUnlockRequest,
  sendPendingRequestsReminder
} = require('../services/telegramBot');
const {
  extractEmail,
  sendOrderThankYouEmail,
  sendTestEmail
} = require('../services/emailService');
const {
  revokeUnlockRequest,
  approveAllPendingRequests,
  getCurrentMonthKeyVn,
  isMemberSubscriptionActive,
  activateMemberSubscription,
  revokeMemberSubscription
} = require('../services/memberService');

function createAdminRouter() {
  const router = express.Router();
  const db = getDb();

  const maxUploadMb = Math.max(10, parseInt(process.env.MAX_UPLOAD_MB || '150', 10) || 150);
  const tmpUploadDir = path.join(os.tmpdir(), 'tuhocbs-uploads');
  if (!fs.existsSync(tmpUploadDir)) fs.mkdirSync(tmpUploadDir, { recursive: true });

  const upload = multer({
    dest: tmpUploadDir,
    limits: { fileSize: maxUploadMb * 1024 * 1024 }
  });

  router.use(requireAuth);

  router.use(async (req, res, next) => {
    if (req.method !== 'GET') return next();
    try {
      const fbRow = await db.prepare("SELECT COUNT(*) AS cnt FROM feedbacks WHERE status = 'new'").get();
      const brRow = await db.prepare("SELECT COUNT(*) AS cnt FROM book_requests WHERE status = 'pending'").get();
      res.locals.adminBadgeCounts = {
        newFeedbacks: Number((fbRow && fbRow.cnt) || 0),
        pendingBookRequests: Number((brRow && brRow.cnt) || 0)
      };
    } catch (e) {
      res.locals.adminBadgeCounts = { newFeedbacks: 0, pendingBookRequests: 0 };
    }
    next();
  });

  function consumeFlash(req) {
    const flash = req.session.flash || null;
    delete req.session.flash;
    return flash;
  }

  function setFlash(req, type, message) {
    req.session.flash = { type, message };
  }

  function parseHighlightsInput(raw) {
    const lines = String(raw || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    return JSON.stringify(lines);
  }

  router.get('/', async (req, res, next) => {
    try {
      const totalAppsRow = await db.prepare('SELECT COUNT(*) AS cnt FROM apps').get();
      const pubAppsRow = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
      const catsRow = await db.prepare('SELECT COUNT(*) AS cnt FROM categories').get();
      const viewsRow = await db.prepare('SELECT COALESCE(SUM(view_count), 0) AS total FROM apps').get();
      const membersRow = await db.prepare('SELECT COUNT(*) AS cnt FROM members').get();
      const newFbRow = await db.prepare("SELECT COUNT(*) AS cnt FROM feedbacks WHERE status = 'new'").get();
      const pendBrRow = await db.prepare("SELECT COUNT(*) AS cnt FROM book_requests WHERE status = 'pending'").get();

      const recentApps = await db.prepare(`
        SELECT a.*, c.name AS category_name
        FROM apps a
        LEFT JOIN categories c ON a.category_id = c.id
        ORDER BY a.updated_at DESC, a.id DESC
        LIMIT 8
      `).all();

      res.render('admin/dashboard', {
        title: 'Tổng quan',
        flash: consumeFlash(req),
        stats: {
          totalApps: Number(totalAppsRow?.cnt || 0),
          publishedApps: Number(pubAppsRow?.cnt || 0),
          totalCategories: Number(catsRow?.cnt || 0),
          totalViews: Number(viewsRow?.total || 0),
          totalMembers: Number(membersRow?.cnt || 0),
          newFeedbacks: Number(newFbRow?.cnt || 0),
          pendingBookRequests: Number(pendBrRow?.cnt || 0)
        },
        recentApps
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/apps', async (req, res, next) => {
    try {
      const apps = await db.prepare(`
        SELECT a.*, c.name AS category_name
        FROM apps a
        LEFT JOIN categories c ON a.category_id = c.id
        ORDER BY a.sort_order ASC, a.id DESC
      `).all();

      res.render('admin/apps', {
        title: 'Quản lý App học',
        flash: consumeFlash(req),
        apps,
        formatBytes
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/apps/new', async (req, res, next) => {
    try {
      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      res.render('admin/app-form', {
        title: 'Upload App mới',
        app: null,
        categories,
        error: null,
        maxUploadMb
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/apps/new', upload.single('app_file'), verifyCsrf, async (req, res, next) => {
    const tempFile = req.file ? req.file.path : null;
    try {
      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      const renderErr = (msg) => res.status(400).render('admin/app-form', {
        title: 'Upload App mới',
        app: {
          ...req.body,
          highlights: String(req.body.highlights || '').split(/\r?\n/).filter(Boolean)
        },
        categories,
        error: msg,
        maxUploadMb
      });

      const title = String(req.body.title || '').trim();
      if (!title) return renderErr('Vui lòng nhập tên đầy đủ của ứng dụng.');

      const slug = normalizeSlug(req.body.slug || title);
      if (!slug) return renderErr('Slug không hợp lệ. Chỉ dùng chữ không dấu, số và dấu gạch ngang.');

      const dup = await db.prepare('SELECT id FROM apps WHERE slug = ?').get(slug);
      if (dup) return renderErr(`Đường dẫn (slug) "${slug}" đã tồn tại. Vui lòng chọn slug khác.`);

      const sourceMode = req.body.source_mode === 'external' ? 'external' : 'upload';
      let appType = 'html';
      let entryFile = 'index.html';
      let externalUrl = '';
      let fileSize = 0;
      let fileCount = 1;

      if (sourceMode === 'external') {
        const rawUrl = String(req.body.external_url || '').trim();
        if (!isSafeExternalUrl(rawUrl)) {
          return renderErr('Đường dẫn ngoài phải bắt đầu bằng http:// hoặc https://.');
        }
        appType = 'external';
        externalUrl = rawUrl;
        entryFile = '';
        fileCount = 0;
      } else {
        if (!req.file) {
          return renderErr('Vui lòng chọn file .html hoặc gói .zip để tải lên.');
        }
        const origExt = path.extname(req.file.originalname || '').toLowerCase();
        if (origExt === '.html' || origExt === '.htm') {
          const info = installHtmlApp(slug, req.file.path);
          appType = 'html';
          entryFile = info.entryFile;
          fileSize = info.totalSize;
          fileCount = info.fileCount;
        } else if (origExt === '.zip') {
          const info = installZipApp(slug, req.file.path);
          appType = 'zip';
          entryFile = info.entryFile;
          fileSize = info.totalSize;
          fileCount = info.fileCount;
        } else {
          return renderErr('Chỉ hỗ trợ file .html, .htm hoặc .zip.');
        }
      }

      const categoryId = req.body.category_id ? parseInt(req.body.category_id, 10) : null;
      const shortTitle = String(req.body.short_title || '').trim() || title;
      const subtitle = String(req.body.subtitle || '').trim();
      const badge = String(req.body.badge || '').trim();
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(req.body.accent || '')) ? req.body.accent : '#0d7377';
      const level = ['co-ban', 'sau-dai-hoc', 'chuyen-sau'].includes(req.body.level) ? req.body.level : 'sau-dai-hoc';
      const stats = String(req.body.stats || '').trim();
      const description = String(req.body.description || '').trim();
      const highlightsJson = parseHighlightsInput(req.body.highlights);
      const keywords = String(req.body.keywords || '').trim();
      const sortOrder = parseInt(req.body.sort_order, 10) || 10;
      const isPublished = req.body.is_published === '1' ? 1 : 0;
      const isFeatured = req.body.is_featured === '1' ? 1 : 0;
      const isPaid = req.body.is_paid === '1' ? 1 : 0;
      const priceVnd = Math.max(0, parseInt(req.body.price_vnd, 10) || 0);
      const freePreviewNote = String(req.body.free_preview_note || '').trim();
      const rawDriveUrl = String(req.body.book_drive_url || '').trim();
      const bookDriveUrl = isSafeExternalUrl(rawDriveUrl) ? rawDriveUrl : '';

      if (isFeatured) {
        await db.prepare('UPDATE apps SET is_featured = 0').run();
      }

      await db.prepare(`
        INSERT INTO apps (
          slug, title, short_title, subtitle, category_id, badge, accent, level,
          stats, description, highlights_json, keywords, entry_file, app_type,
          external_url, file_size, file_count, is_featured, is_published, is_paid, price_vnd, free_preview_note, book_drive_url, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        slug, title, shortTitle, subtitle, categoryId, badge, accent, level,
        stats, description, highlightsJson, keywords, entryFile, appType,
        externalUrl, fileSize, fileCount, isFeatured, isPublished, isPaid, priceVnd, freePreviewNote, bookDriveUrl, sortOrder
      );
      await db.flush();
      clearPreviewGateCache(slug);

      setFlash(req, 'success', `Đã tải lên thành công ứng dụng "${title}" (/${slug}).`);
      res.redirect('/admin/apps');
    } catch (err) {
      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all().catch(() => []);
      return res.status(400).render('admin/app-form', {
        title: 'Upload App mới',
        app: {
          ...req.body,
          highlights: String(req.body.highlights || '').split(/\r?\n/).filter(Boolean)
        },
        categories,
        error: err.message || 'Lỗi xử lý tệp tải lên.',
        maxUploadMb
      });
    } finally {
      if (tempFile && fs.existsSync(tempFile)) {
        fs.unlink(tempFile, () => {});
      }
    }
  });

  router.get('/apps/:id/edit', async (req, res, next) => {
    try {
      const app = await db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
      if (!app) {
        setFlash(req, 'error', 'Không tìm thấy ứng dụng.');
        return res.redirect('/admin/apps');
      }
      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      res.render('admin/app-form', {
        title: 'Chỉnh sửa App',
        app: { ...app, highlights: parseHighlights(app.highlights_json) },
        categories,
        error: null,
        maxUploadMb
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/apps/:id/edit', upload.single('app_file'), verifyCsrf, async (req, res, next) => {
    const tempFile = req.file ? req.file.path : null;
    try {
      const existing = await db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
      if (!existing) {
        setFlash(req, 'error', 'Không tìm thấy ứng dụng.');
        return res.redirect('/admin/apps');
      }

      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      const renderErr = (msg) => res.status(400).render('admin/app-form', {
        title: 'Chỉnh sửa App',
        app: {
          ...existing,
          ...req.body,
          id: existing.id,
          highlights: String(req.body.highlights || '').split(/\r?\n/).filter(Boolean)
        },
        categories,
        error: msg,
        maxUploadMb
      });

      const title = String(req.body.title || '').trim();
      if (!title) return renderErr('Tên ứng dụng không được để trống.');

      const newSlug = normalizeSlug(req.body.slug || existing.slug);
      if (!newSlug) return renderErr('Slug không hợp lệ.');

      const dup = await db.prepare('SELECT id FROM apps WHERE slug = ? AND id != ?').get(newSlug, existing.id);
      if (dup) return renderErr(`Slug "${newSlug}" đã được sử dụng bởi ứng dụng khác.`);

      let appType = existing.app_type;
      let entryFile = existing.entry_file;
      let externalUrl = existing.external_url;
      let fileSize = existing.file_size;
      let fileCount = existing.file_count;

      const sourceMode = req.body.source_mode === 'external' ? 'external' : 'upload';

      if (sourceMode === 'external') {
        const rawUrl = String(req.body.external_url || '').trim();
        if (!isSafeExternalUrl(rawUrl)) {
          return renderErr('Đường dẫn ngoài phải bắt đầu bằng http:// hoặc https://.');
        }
        if (existing.app_type !== 'external') {
          removeAppFiles(existing.slug);
        }
        appType = 'external';
        externalUrl = rawUrl;
        entryFile = '';
        fileSize = 0;
        fileCount = 0;
      } else if (req.file) {
        const origExt = path.extname(req.file.originalname || '').toLowerCase();
        if (origExt === '.html' || origExt === '.htm') {
          const info = installHtmlApp(newSlug, req.file.path);
          appType = 'html';
          entryFile = info.entryFile;
          fileSize = info.totalSize;
          fileCount = info.fileCount;
        } else if (origExt === '.zip') {
          const info = installZipApp(newSlug, req.file.path);
          appType = 'zip';
          entryFile = info.entryFile;
          fileSize = info.totalSize;
          fileCount = info.fileCount;
        } else {
          return renderErr('Chỉ hỗ trợ file .html, .htm hoặc .zip.');
        }
        externalUrl = '';
        if (newSlug !== existing.slug) {
          removeAppFiles(existing.slug);
        }
      } else if (newSlug !== existing.slug && existing.app_type !== 'external') {
        const oldDir = path.join(getAppsRoot(), existing.slug);
        const newDir = path.join(getAppsRoot(), newSlug);
        if (fs.existsSync(oldDir) && !fs.existsSync(newDir)) {
          fs.renameSync(oldDir, newDir);
        }
      }

      const categoryId = req.body.category_id ? parseInt(req.body.category_id, 10) : null;
      const shortTitle = String(req.body.short_title || '').trim() || title;
      const subtitle = String(req.body.subtitle || '').trim();
      const badge = String(req.body.badge || '').trim();
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(req.body.accent || '')) ? req.body.accent : '#0d7377';
      const level = ['co-ban', 'sau-dai-hoc', 'chuyen-sau'].includes(req.body.level) ? req.body.level : 'sau-dai-hoc';
      const stats = String(req.body.stats || '').trim();
      const description = String(req.body.description || '').trim();
      const highlightsJson = parseHighlightsInput(req.body.highlights);
      const keywords = String(req.body.keywords || '').trim();
      const sortOrder = parseInt(req.body.sort_order, 10) || 10;
      const isPublished = req.body.is_published === '1' ? 1 : 0;
      const isFeatured = req.body.is_featured === '1' ? 1 : 0;
      const isPaid = req.body.is_paid === '1' ? 1 : 0;
      const priceVnd = Math.max(0, parseInt(req.body.price_vnd, 10) || 0);
      const freePreviewNote = String(req.body.free_preview_note || '').trim();
      const rawDriveUrl = String(req.body.book_drive_url || '').trim();
      const bookDriveUrl = isSafeExternalUrl(rawDriveUrl) ? rawDriveUrl : '';

      if (isFeatured) {
        await db.prepare('UPDATE apps SET is_featured = 0').run();
      }

      await db.prepare(`
        UPDATE apps SET
          slug = ?, title = ?, short_title = ?, subtitle = ?, category_id = ?,
          badge = ?, accent = ?, level = ?, stats = ?, description = ?,
          highlights_json = ?, keywords = ?, entry_file = ?, app_type = ?,
          external_url = ?, file_size = ?, file_count = ?, is_featured = ?,
          is_published = ?, is_paid = ?, price_vnd = ?, free_preview_note = ?, book_drive_url = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        newSlug, title, shortTitle, subtitle, categoryId,
        badge, accent, level, stats, description,
        highlightsJson, keywords, entryFile, appType,
        externalUrl, fileSize, fileCount, isFeatured,
        isPublished, isPaid, priceVnd, freePreviewNote, bookDriveUrl, sortOrder, existing.id
      );
      await db.flush();
      clearPreviewGateCache(existing.slug);
      clearPreviewGateCache(newSlug);

      setFlash(req, 'success', `Đã cập nhật ứng dụng "${title}".`);
      res.redirect('/admin/apps');
    } catch (err) {
      next(err);
    } finally {
      if (tempFile && fs.existsSync(tempFile)) {
        fs.unlink(tempFile, () => {});
      }
    }
  });

  router.post('/apps/:id/toggle-publish', verifyCsrf, async (req, res, next) => {
    try {
      const app = await db.prepare('SELECT id, slug, is_published, title FROM apps WHERE id = ?').get(req.params.id);
      if (app) {
        const nextState = app.is_published ? 0 : 1;
        await db.prepare('UPDATE apps SET is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(nextState, app.id);
        await db.flush();
        clearPreviewGateCache(app.slug);
        setFlash(req, 'success', `Đã ${nextState ? 'công khai' : 'ẩn'} "${app.title}".`);
      }
      res.redirect('/admin/apps');
    } catch (err) {
      next(err);
    }
  });

  router.post('/apps/:id/delete', verifyCsrf, async (req, res, next) => {
    try {
      const app = await db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
      if (app) {
        if (app.app_type !== 'external') {
          removeAppFiles(app.slug);
        }
        await db.prepare('DELETE FROM apps WHERE id = ?').run(app.id);
        await db.flush();
        clearPreviewGateCache(app.slug);
        setFlash(req, 'success', `Đã xóa hoàn toàn ứng dụng "${app.title}".`);
      }
      res.redirect('/admin/apps');
    } catch (err) {
      next(err);
    }
  });

  router.get('/categories', async (req, res, next) => {
    try {
      const categories = await db.prepare(`
        SELECT c.*, COUNT(a.id) AS app_count
        FROM categories c
        LEFT JOIN apps a ON a.category_id = c.id
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.id ASC
      `).all();

      res.render('admin/categories', {
        title: 'Quản lý Chuyên mục',
        flash: consumeFlash(req),
        categories
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/categories/new', verifyCsrf, async (req, res, next) => {
    try {
      const name = String(req.body.name || '').trim();
      const slug = normalizeSlug(req.body.slug || name);
      if (!name || !slug) {
        setFlash(req, 'error', 'Tên chuyên mục hoặc slug không hợp lệ.');
        return res.redirect('/admin/categories');
      }
      const dup = await db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug);
      if (dup) {
        setFlash(req, 'error', `Slug chuyên mục "${slug}" đã tồn tại.`);
        return res.redirect('/admin/categories');
      }
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(req.body.accent || '')) ? req.body.accent : '#0d7377';
      const groupSlug = String(req.body.group_slug || '').trim() || 'chuyen-khoa-le';
      const heroSubtitle = String(req.body.hero_subtitle || '').trim();
      const sortOrder = parseInt(req.body.sort_order, 10) || 10;

      await db.prepare(
        'INSERT INTO categories (name, slug, group_slug, accent, hero_subtitle, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(name, slug, groupSlug, accent, heroSubtitle, sortOrder);
      await db.flush();
      setFlash(req, 'success', `Đã thêm chuyên mục "${name}".`);
      res.redirect('/admin/categories');
    } catch (err) {
      next(err);
    }
  });

  router.post('/categories/:id/edit', verifyCsrf, async (req, res, next) => {
    try {
      const name = String(req.body.name || '').trim();
      if (!name) {
        setFlash(req, 'error', 'Tên chuyên mục không được để trống.');
        return res.redirect('/admin/categories');
      }
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(req.body.accent || '')) ? req.body.accent : '#0d7377';
      const groupSlug = String(req.body.group_slug || '').trim() || 'chuyen-khoa-le';
      const heroSubtitle = String(req.body.hero_subtitle || '').trim();
      const sortOrder = parseInt(req.body.sort_order, 10) || 0;

      await db.prepare(
        'UPDATE categories SET name = ?, group_slug = ?, accent = ?, hero_subtitle = ?, sort_order = ? WHERE id = ?'
      ).run(name, groupSlug, accent, heroSubtitle, sortOrder, req.params.id);
      await db.flush();
      setFlash(req, 'success', `Đã cập nhật chuyên mục "${name}".`);
      res.redirect('/admin/categories');
    } catch (err) {
      next(err);
    }
  });

  router.post('/categories/:id/delete', verifyCsrf, async (req, res, next) => {
    try {
      await db.prepare('UPDATE apps SET category_id = NULL WHERE category_id = ?').run(req.params.id);
      await db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
      await db.flush();
      setFlash(req, 'success', 'Đã xóa chuyên mục.');
      res.redirect('/admin/categories');
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings', (req, res) => {
    res.render('admin/settings', {
      title: 'Cài đặt Website',
      flash: consumeFlash(req)
    });
  });

  router.post('/settings', verifyCsrf, async (req, res, next) => {
    try {
      const keys = [
        'site_name', 'site_tagline', 'hero_title', 'hero_description',
        'hero_notice', 'footer_notice', 'telegram_url', 'telegram_handle',
        'google_site_verification', 'book_purchase_title', 'book_purchase_notice'
      ];
      for (const k of keys) {
        if (req.body[k] !== undefined) {
          await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, String(req.body[k]).trim());
        }
      }
      const maint = req.body.site_maintenance_mode === '1' ? '1' : '0';
      await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('site_maintenance_mode', maint);
      await db.flush();
      setFlash(req, 'success', 'Đã lưu cài đặt website.');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/password', verifyCsrf, async (req, res, next) => {
    try {
      const cur = String(req.body.current_password || '');
      const nextPwd = String(req.body.new_password || '');
      if (nextPwd.length < 8) {
        setFlash(req, 'error', 'Mật khẩu mới phải có ít nhất 8 ký tự.');
        return res.redirect('/admin/settings');
      }
      const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);
      if (!user || !(await bcrypt.compare(cur, user.password_hash))) {
        setFlash(req, 'error', 'Mật khẩu hiện tại không đúng.');
        return res.redirect('/admin/settings');
      }
      const hash = await bcrypt.hash(nextPwd, 10);
      await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, user.id);
      await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('password_changed', '1');
      await db.flush();
      setFlash(req, 'success', 'Đã đổi mật khẩu quản trị thành công.');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  });

  router.post('/export-static', verifyCsrf, async (req, res, next) => {
    try {
      const result = await exportStaticSite({ db });
      setFlash(
        req,
        'success',
        `Đã xuất bản web tĩnh ra thư mục dist-static/ (${result.pagesCount} trang HTML, ${result.appsCount} ứng dụng, ${result.totalFiles} tệp). Bạn có thể tải thư mục này lên Cloudflare Pages hoặc GitHub Pages.`
      );
      res.redirect(req.get('referer') || '/admin');
    } catch (err) {
      next(err);
    }
  });

  router.get('/backup/json', async (req, res, next) => {
    try {
      const settings = await db.prepare('SELECT * FROM settings').all();
      const includeSecrets = req.query && req.query.include_secrets === '1';
      const SECRET_KEYS = new Set([
        'smtp_pass',
        'telegram_bot_token',
        'telegram_bot_secret',
        'payment_webhook_token',
        'tts_bridge_token'
      ]);
      const safeSettings = (settings || []).map((s) => {
        if (!includeSecrets && SECRET_KEYS.has(s.key) && s.value) {
          return { ...s, value: '***REDACTED***' };
        }
        return s;
      });
      const categories = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      const apps = await db.prepare('SELECT * FROM apps ORDER BY sort_order ASC, id ASC').all();
      const feedbacks = await db.prepare('SELECT * FROM feedbacks ORDER BY id DESC').all().catch(() => []);
      const bookRequests = await db.prepare('SELECT * FROM book_requests ORDER BY id DESC').all().catch(() => []);
      const payload = {
        exportedAt: new Date().toISOString(),
        settings: safeSettings,
        categories,
        apps,
        feedbacks,
        bookRequests
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="tuhocbs-backup.json"');
      res.send(JSON.stringify(payload, null, 2));
    } catch (err) {
      next(err);
    }
  });

  router.get('/backup/sqlite', (req, res) => {
    if (typeof db.exportBuffer === 'function') {
      const buf = db.exportBuffer();
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="tuhocbs-db-backup.db"');
      return res.send(buf);
    }
    res.status(400).send('Chế độ Turso Cloud không xuất file SQLite cục bộ.');
  });

  // === ĐƠN HÀNG & CẤU HÌNH THU PHÍ VIETQR + BOT TELEGRAM ===
  router.get('/orders', async (req, res, next) => {
    try {
      const payCfg = await getPaymentConfig(db);
      const apps = await db.prepare('SELECT id, slug, title, is_paid, price_vnd FROM apps ORDER BY sort_order ASC, id ASC').all();
      const orders = await db.prepare('SELECT * FROM app_orders ORDER BY id DESC LIMIT 100').all();
      const unlockRequests = await db.prepare(`
        SELECT r.*, m.username AS member_username, m.email AS member_email
        FROM unlock_requests r
        LEFT JOIN members m ON m.id = r.member_id
        ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.id DESC
        LIMIT 100
      `).all();
      const membersRow = await db.prepare('SELECT COUNT(*) AS cnt FROM members').get();
      const members = await db.prepare(`
        SELECT m.id, m.username, m.email, m.created_at,
          (SELECT COUNT(*) FROM member_unlocks u WHERE u.member_id = m.id) AS unlock_count,
          (SELECT COUNT(*) FROM app_orders o WHERE o.member_id = m.id AND o.status = 'paid') AS paid_count
        FROM members m ORDER BY m.id DESC LIMIT 50
      `).all();
      const paywallFunnel = await db.prepare(`
        SELECT p.app_slug, COALESCE(a.title, p.app_slug) AS app_title,
          SUM(CASE WHEN p.event_type = 'lock_hit' THEN 1 ELSE 0 END) AS lock_hit,
          SUM(CASE WHEN p.event_type = 'tab_buy' THEN 1 ELSE 0 END) AS tab_buy,
          SUM(CASE WHEN p.event_type = 'qr_created' THEN 1 ELSE 0 END) AS qr_created,
          SUM(CASE WHEN p.event_type = 'tab_req' THEN 1 ELSE 0 END) AS tab_req,
          SUM(CASE WHEN p.event_type = 'tab_key' THEN 1 ELSE 0 END) AS tab_key
        FROM paywall_events p
        LEFT JOIN apps a ON a.slug = p.app_slug
        WHERE p.created_at >= datetime('now', '-30 days')
        GROUP BY p.app_slug
        ORDER BY lock_hit DESC, tab_buy DESC
        LIMIT 30
      `).all();
      const funnelTotals = (paywallFunnel || []).reduce((acc, r) => {
        acc.lock_hit += Number(r.lock_hit || 0);
        acc.tab_buy += Number(r.tab_buy || 0);
        acc.qr_created += Number(r.qr_created || 0);
        acc.tab_req += Number(r.tab_req || 0);
        acc.tab_key += Number(r.tab_key || 0);
        return acc;
      }, { lock_hit: 0, tab_buy: 0, qr_created: 0, tab_req: 0, tab_key: 0 });
      const base = getBaseUrl(req);
      const webhookUrl = `${base}/api/payments/webhook`;
      const telegramWebhookUrl = `${base}/api/telegram/webhook`;
      res.render('admin/orders', {
        title: 'Đơn hàng & Thu phí',
        flash: consumeFlash(req),
        payCfg,
        apps,
        orders,
        unlockRequests,
        members,
        paywallFunnel,
        funnelTotals,
        membersCount: Number((membersRow && membersRow.cnt) || 0),
        webhookUrl,
        telegramWebhookUrl,
        formatVnd,
        extractEmail
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/settings', verifyCsrf, async (req, res, next) => {
    try {
      const bankCode = String(req.body.payment_bank_code || '').trim().toUpperCase().slice(0, 20);
      const accountNo = String(req.body.payment_account_no || '').trim().slice(0, 40);
      const accountName = String(req.body.payment_account_name || '').trim().slice(0, 80);
      const webhookToken = String(req.body.payment_webhook_token || '').trim().slice(0, 120);
      const paywallEnabled = req.body.paywall_enabled === '1' ? '1' : '0';
      const parsedDefault = Math.max(1000, parseInt(req.body.app_price_default, 10) || 10000);
      const parsedPreviewRaw = parseInt(req.body.free_preview_percent, 10);
      const freePreviewPercent = Number.isFinite(parsedPreviewRaw)
        ? Math.max(0, Math.min(100, parsedPreviewRaw))
        : 30;
      const comboPriceVnd = Math.max(1000, parseInt(req.body.combo_price_vnd, 10) || 199000);
      const parsedDiscountRaw = parseInt(req.body.member_discount_percent, 10);
      const memberDiscountPercent = Number.isFinite(parsedDiscountRaw) ? Math.max(0, Math.min(90, parsedDiscountRaw)) : 30;
      const tgBotToken = String(req.body.telegram_bot_token || '').trim().slice(0, 180);
      const tgBotUsername = String(req.body.telegram_bot_username || '').replace(/^@+/, '').trim().slice(0, 80);
      const tgAdminChatId = String(req.body.telegram_admin_chat_id || '').trim().slice(0, 60);
      const rawBonusDrive = String(req.body.bonus_drive_url || '').trim();
      const bonusDriveUrl = isSafeExternalUrl(rawBonusDrive) ? rawBonusDrive : '';
      const smtpHost = String(req.body.smtp_host || 'smtp.gmail.com').trim().slice(0, 120);
      const smtpPort = String(Math.max(1, parseInt(req.body.smtp_port, 10) || 465));
      const smtpUser = String(req.body.smtp_user || '').trim().slice(0, 120);
      const smtpPass = String(req.body.smtp_pass || '').trim().slice(0, 120);
      const smtpFrom = String(req.body.smtp_from || '').trim().slice(0, 150);
      const emailSubject = String(req.body.email_thank_you_subject || '').trim().slice(0, 200);
      const emailNote = String(req.body.email_thank_you_note || '').trim().slice(0, 1000);

      const pairs = [
        ['payment_bank_code', bankCode],
        ['payment_account_no', accountNo],
        ['payment_account_name', accountName],
        ['payment_webhook_token', webhookToken],
        ['paywall_enabled', paywallEnabled],
        ['app_price_default', String(parsedDefault)],
        ['free_preview_percent', String(freePreviewPercent)],
        ['combo_price_vnd', String(comboPriceVnd)],
        ['member_discount_percent', String(memberDiscountPercent)],
        ['telegram_bot_token', tgBotToken],
        ['telegram_bot_username', tgBotUsername],
        ['telegram_admin_chat_id', tgAdminChatId],
        ['bonus_drive_url', bonusDriveUrl],
        ['smtp_host', smtpHost],
        ['smtp_port', smtpPort],
        ['smtp_user', smtpUser],
        ['smtp_pass', smtpPass],
        ['smtp_from', smtpFrom],
        ['email_thank_you_subject', emailSubject],
        ['email_thank_you_note', emailNote]
      ];
      for (const [k, v] of pairs) {
        await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, v);
      }
      await db.flush();
      setFlash(req, 'success', 'Đã lưu cấu hình VietQR, Quà tặng Google Drive, Email & Bot Telegram.');
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/telegram/setup-webhook', verifyCsrf, async (req, res, next) => {
    try {
      const result = await setupTelegramWebhook(db, getBaseUrl(req));
      if (!result.ok) {
        setFlash(req, 'error', result.error || 'Không kích hoạt được Bot Telegram.');
      } else {
        setFlash(req, 'success', `Đã kích hoạt Bot @${result.botUsername} với Webhook ${result.webhookUrl}`);
      }
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/settings/gen-token', verifyCsrf, async (req, res, next) => {
    try {
      const token = crypto.randomBytes(16).toString('hex');
      await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('payment_webhook_token', token);
      await db.flush();
      setFlash(req, 'success', `Đã tạo Webhook Token mới: ${token}`);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/create-key', verifyCsrf, async (req, res, next) => {
    try {
      const slug = String(req.body.app_slug || '').trim();
      const contact = String(req.body.customer_contact || '').trim().slice(0, 150);
      const created = await createOrderRecord(db, {
        appSlug: slug,
        customerContact: contact,
        paidImmediately: true,
        paymentRef: 'manual-admin'
      });
      if (created.error) {
        setFlash(req, 'error', created.error);
        return res.redirect('/admin/orders');
      }
      if (created.order) {
        sendOrderThankYouEmail(db, created.order, getBaseUrl(req)).catch(() => {});
      }
      setFlash(req, 'success', `Đã tạo mã mở khóa thủ công cho "${created.appTitle}": ${created.unlockKey}`);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/email/test', verifyCsrf, async (req, res, next) => {
    try {
      const result = await sendTestEmail(db, req.body.test_email, getBaseUrl(req));
      if (!result.sent) {
        setFlash(req, 'error', result.error || 'Không gửi được email thử nghiệm.');
      } else {
        setFlash(req, 'success', `Đã gửi email cảm ơn + link Drive thử nghiệm tới ${result.to}.`);
      }
      res.redirect('/admin/orders');
    } catch (err) {
      setFlash(req, 'error', `Lỗi gửi email: ${err.message || err}`);
      res.redirect('/admin/orders');
    }
  });

  router.post('/orders/:id/resend-email', verifyCsrf, async (req, res, next) => {
    try {
      const order = await db.prepare('SELECT * FROM app_orders WHERE id = ?').get(req.params.id);
      if (!order) {
        setFlash(req, 'error', 'Không tìm thấy đơn hàng.');
        return res.redirect('/admin/orders');
      }
      const result = await sendOrderThankYouEmail(db, order, getBaseUrl(req));
      if (!result.sent) {
        setFlash(req, 'error', `Chưa gửi được email (${result.reason}). Kiểm tra địa chỉ email khách hàng và cấu hình SMTP.`);
      } else {
        setFlash(req, 'success', `Đã gửi lại email cảm ơn & quà tặng sách dịch tới ${result.to}.`);
      }
      res.redirect('/admin/orders');
    } catch (err) {
      setFlash(req, 'error', `Lỗi gửi email: ${err.message || err}`);
      res.redirect('/admin/orders');
    }
  });

  router.post('/orders/:id/approve', verifyCsrf, async (req, res, next) => {
    try {
      const order = await db.prepare('SELECT * FROM app_orders WHERE id = ?').get(req.params.id);
      await db.prepare(
        "UPDATE app_orders SET status = 'paid', payment_ref = 'manual-admin', paid_at = CURRENT_TIMESTAMP WHERE id = ?"
      ).run(req.params.id);
      await db.flush();
      if (order) {
        if (order.app_slug === '@membership' && Number(order.member_id) > 0) {
          const payCfg = await getPaymentConfig(db);
          await activateMemberSubscription(db, order.member_id, payCfg.membershipDurationDays || 30, order.order_code);
        }
        const paidOrder = { ...order, status: 'paid' };
        const base = getBaseUrl(req);
        notifyTelegramOrderPaid(db, paidOrder, base).catch(() => {});
        sendOrderThankYouEmail(db, paidOrder, base).catch(() => {});
      }
      setFlash(req, 'success', 'Đã duyệt đơn thanh toán.');
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/:id/cancel', verifyCsrf, async (req, res, next) => {
    try {
      await db.prepare("UPDATE app_orders SET status = 'cancelled' WHERE id = ?").run(req.params.id);
      await db.flush();
      setFlash(req, 'success', 'Đã hủy đơn hàng.');
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  // === YÊU CẦU XIN MỞ KHÓA MIỄN PHÍ CỦA THÀNH VIÊN (Admin duyệt) ===
  router.post('/requests/:code/approve', verifyCsrf, async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      const result = await decideUnlockRequest(db, cfg, req.params.code, true, getBaseUrl(req));
      setFlash(req, result.ok ? 'success' : 'error', result.ok ? 'Đã duyệt: tài khoản này được mở khóa học liệu.' : result.error);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/approve-batch', verifyCsrf, async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      const base = getBaseUrl(req);
      if (req.body && req.body.approve_all === '1') {
        const resAll = await approveAllPendingRequests(db);
        if (cfg.telegramBotToken) {
          for (const r of resAll.approvedRequests || []) {
            if (!r.telegram_chat_id) continue;
            const url = r.app_slug === '*' ? base : `${base}/hoc/${encodeURIComponent(r.app_slug)}`;
            callTelegramApi(cfg.telegramBotToken, 'sendMessage', {
              chat_id: r.telegram_chat_id,
              text: `🎉 <b>Yêu cầu của bạn đã được duyệt!</b>\n📘 ${r.app_title || r.app_slug}\n\nĐăng nhập tài khoản trên web và tải lại trang để học toàn bộ nội dung.`,
              parse_mode: 'HTML',
              reply_markup: { inline_keyboard: [[{ text: '📖 Mở học liệu', url }]] }
            }).catch(() => {});
          }
        }
        setFlash(req, 'success', `Đã duyệt tất cả ${resAll.count} yêu cầu đang chờ.`);
        return res.redirect('/admin/orders');
      }

      const rawCodes = (req.body && req.body.request_codes) || [];
      const codes = (Array.isArray(rawCodes) ? rawCodes : [rawCodes])
        .map((c) => String(c || '').trim().toUpperCase())
        .filter(Boolean);
      if (!codes.length) {
        setFlash(req, 'error', 'Vui lòng chọn ít nhất một yêu cầu để duyệt.');
        return res.redirect('/admin/orders');
      }
      let approvedCount = 0;
      for (const code of codes) {
        const result = await decideUnlockRequest(db, cfg, code, true, base);
        if (result.ok && !result.already) approvedCount++;
      }
      setFlash(req, 'success', `Đã duyệt ${approvedCount} yêu cầu được chọn.`);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/remind', verifyCsrf, async (req, res, next) => {
    try {
      const result = await sendPendingRequestsReminder(db, getBaseUrl(req), { force: true });
      if (result.reason === 'not_configured') {
        setFlash(req, 'error', 'Chưa cấu hình Telegram Bot Token hoặc Admin Chat ID.');
      } else if (!result.sent) {
        setFlash(req, 'error', `Không gửi được nhắc Telegram: ${result.error || 'lỗi kết nối'}`);
      } else {
        setFlash(req, 'success', result.count > 0
          ? `Đã gửi nhắc Telegram cho ${result.count} yêu cầu đang chờ.`
          : 'Đã gửi xác nhận tới Telegram: không có yêu cầu chờ duyệt.');
      }
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:code/reject', verifyCsrf, async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      const result = await decideUnlockRequest(db, cfg, req.params.code, false, getBaseUrl(req));
      setFlash(req, result.ok ? 'success' : 'error', result.ok ? 'Đã từ chối yêu cầu.' : result.error);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:code/revoke', verifyCsrf, async (req, res, next) => {
    try {
      const result = await revokeUnlockRequest(db, req.params.code);
      setFlash(req, result.ok ? 'success' : 'error', result.ok ? 'Đã thu hồi quyền mở khóa của tài khoản.' : result.error);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  router.post('/members/:id/reset-password', verifyCsrf, async (req, res, next) => {
    try {
      const member = await db.prepare('SELECT id, username FROM members WHERE id = ?').get(req.params.id);
      if (!member) {
        setFlash(req, 'error', 'Không tìm thấy thành viên.');
        return res.redirect('/admin/orders');
      }
      const temp = crypto.randomBytes(5).toString('hex');
      await db.prepare('UPDATE members SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(temp, 10), member.id);
      await db.flush();
      setFlash(req, 'success', `Đã đặt lại mật khẩu cho "${member.username}": ${temp} (gửi cho thành viên, họ có thể tự đổi trong trang Tài khoản).`);
      res.redirect(req.get('referer') || '/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  // === QUẢN TRỊ GÓP Ý & BÁO LỖI TỪ BẠN ĐỌC ===
  router.get('/feedback', async (req, res, next) => {
    try {
      const allowedStatus = new Set(['all', 'new', 'in_progress', 'resolved']);
      const allowedTypes = new Set(['all', 'sai-sot', 'cai-thien', 'giao-dien-loi', 'de-xuat-sach']);
      const filterStatus = allowedStatus.has(String(req.query.status || '')) ? String(req.query.status) : 'all';
      const filterType = allowedTypes.has(String(req.query.type || '')) ? String(req.query.type) : 'all';

      const allRows = await db.prepare(`
        SELECT f.*, m.username AS member_username
        FROM feedbacks f
        LEFT JOIN members m ON m.id = f.member_id
        ORDER BY CASE WHEN f.status = 'new' THEN 0 WHEN f.status = 'in_progress' THEN 1 ELSE 2 END ASC, f.id DESC
        LIMIT 300
      `).all();

      const counts = {
        total: (allRows || []).length,
        newCount: (allRows || []).filter((r) => r.status === 'new').length,
        inProgressCount: (allRows || []).filter((r) => r.status === 'in_progress').length,
        resolvedCount: (allRows || []).filter((r) => r.status === 'resolved').length
      };

      const feedbacks = (allRows || []).filter((r) => {
        if (filterStatus !== 'all' && r.status !== filterStatus) return false;
        if (filterType !== 'all' && r.feedback_type !== filterType) return false;
        return true;
      });

      res.render('admin/feedback', {
        title: 'Góp ý & Báo lỗi',
        flash: consumeFlash(req),
        feedbacks,
        counts,
        filterStatus,
        filterType
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/feedback/resolve-all-new', verifyCsrf, async (req, res, next) => {
    try {
      await db.prepare(
        "UPDATE feedbacks SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP WHERE status = 'new'"
      ).run();
      await db.flush();
      setFlash(req, 'success', 'Đã đánh dấu toàn bộ góp ý mới là Đã xử lý.');
      res.redirect('/admin/feedback');
    } catch (err) {
      next(err);
    }
  });

  router.post('/feedback/:id/update', verifyCsrf, async (req, res, next) => {
    try {
      const allowed = new Set(['new', 'in_progress', 'resolved']);
      const status = allowed.has(String(req.body.status || '')) ? String(req.body.status) : 'new';
      const adminNote = String(req.body.admin_note || '').trim().slice(0, 500);
      if (status === 'resolved') {
        await db.prepare(
          'UPDATE feedbacks SET status = ?, admin_note = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, adminNote, req.params.id);
      } else {
        await db.prepare(
          'UPDATE feedbacks SET status = ?, admin_note = ?, resolved_at = NULL WHERE id = ?'
        ).run(status, adminNote, req.params.id);
      }
      await db.flush();
      setFlash(req, 'success', 'Đã cập nhật trạng thái góp ý.');
      res.redirect(req.get('referer') || '/admin/feedback');
    } catch (err) {
      next(err);
    }
  });

  router.post('/feedback/:id/delete', verifyCsrf, async (req, res, next) => {
    try {
      await db.prepare('DELETE FROM feedbacks WHERE id = ?').run(req.params.id);
      await db.flush();
      setFlash(req, 'success', 'Đã xóa mục góp ý.');
      res.redirect(req.get('referer') || '/admin/feedback');
    } catch (err) {
      next(err);
    }
  });

  // === QUẢN TRỊ THÀNH VIÊN VIP, 3 SÁCH TẶNG THÁNG & YÊU CẦU SÁCH ===
  router.get('/members', async (req, res, next) => {
    try {
      const payCfg = await getPaymentConfig(db);
      const currentMonthKey = getCurrentMonthKeyVn();
      const rawMembers = await db.prepare(`
        SELECT m.*,
          (SELECT COUNT(*) FROM member_unlocks u WHERE u.member_id = m.id AND u.app_slug NOT LIKE '@%') AS unlock_count,
          (SELECT COUNT(*) FROM app_orders o WHERE o.member_id = m.id AND o.status = 'paid' AND o.app_slug != '@membership') AS paid_count,
          (SELECT COUNT(*) FROM member_monthly_gifts g WHERE g.member_id = m.id AND g.month_key = ?) AS month_gift_count
        FROM members m
        ORDER BY m.id DESC
        LIMIT 200
      `).all(currentMonthKey);

      const members = (rawMembers || []).map((m) => ({
        ...m,
        isVipActive: isMemberSubscriptionActive(m, payCfg)
      }));
      const activeVipCount = members.filter((m) => m.isVipActive).length;

      const bookRequests = await db.prepare(`
        SELECT br.*, m.username AS member_username, m.email AS member_email
        FROM book_requests br
        LEFT JOIN members m ON m.id = br.member_id
        ORDER BY CASE WHEN br.status = 'pending' THEN 0 WHEN br.status = 'in_progress' THEN 1 ELSE 2 END ASC, br.id DESC
        LIMIT 200
      `).all();

      const recentGifts = await db.prepare(`
        SELECT g.*, m.username AS member_username
        FROM member_monthly_gifts g
        LEFT JOIN members m ON m.id = g.member_id
        ORDER BY g.id DESC
        LIMIT 100
      `).all();

      const giftsThisMonthRow = await db.prepare(
        'SELECT COUNT(*) AS cnt FROM member_monthly_gifts WHERE month_key = ?'
      ).get(currentMonthKey);

      const apps = await db.prepare(
        'SELECT slug, title, short_title FROM apps WHERE is_published = 1 ORDER BY title ASC'
      ).all();

      res.render('admin/members', {
        title: 'Thành viên & Yêu cầu sách',
        flash: consumeFlash(req),
        payCfg,
        currentMonthKey,
        members,
        activeVipCount,
        bookRequests: bookRequests || [],
        pendingBookReqCount: (bookRequests || []).filter((r) => r.status === 'pending').length,
        recentGifts: recentGifts || [],
        giftsThisMonthCount: Number((giftsThisMonthRow && giftsThisMonthRow.cnt) || 0),
        apps: apps || []
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/members/settings', verifyCsrf, async (req, res, next) => {
    try {
      const priceVnd = Math.max(1000, parseInt(req.body.membership_price_vnd, 10) || 49000);
      const days = Math.max(1, Math.min(3650, parseInt(req.body.membership_duration_days, 10) || 30));
      const giftLimitRaw = parseInt(req.body.membership_monthly_gift_limit, 10);
      const giftLimit = Number.isFinite(giftLimitRaw) ? Math.max(0, Math.min(50, giftLimitRaw)) : 1;
      const freeForAll = req.body.membership_free_for_all === '1' ? '1' : '0';

      const pairs = [
        ['membership_price_vnd', String(priceVnd)],
        ['membership_duration_days', String(days)],
        ['membership_monthly_gift_limit', String(giftLimit)],
        ['membership_free_for_all', freeForAll]
      ];
      for (const [k, v] of pairs) {
        await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, v);
      }
      await db.flush();
      setFlash(req, 'success', `Đã lưu cấu hình Thành viên (${formatVnd(priceVnd)} / ${days} ngày · Tặng ${giftLimit} sách/tháng).`);
      res.redirect('/admin/members');
    } catch (err) {
      next(err);
    }
  });

  router.post('/members/:id/grant-vip', verifyCsrf, async (req, res, next) => {
    try {
      const days = Math.max(1, Math.min(3650, parseInt(req.body.days, 10) || 30));
      const result = await activateMemberSubscription(db, req.params.id, days);
      if (!result.ok) {
        setFlash(req, 'error', result.error || 'Không kích hoạt được Thành viên.');
      } else {
        setFlash(req, 'success', `Đã kích hoạt / gia hạn Thành viên VIP thêm ${days} ngày (hạn mới: ${result.expiresAt}).`);
      }
      res.redirect('/admin/members');
    } catch (err) {
      next(err);
    }
  });

  router.post('/members/:id/revoke-vip', verifyCsrf, async (req, res, next) => {
    try {
      await revokeMemberSubscription(db, req.params.id);
      setFlash(req, 'success', 'Đã hủy gói Thành viên VIP của tài khoản này.');
      res.redirect('/admin/members');
    } catch (err) {
      next(err);
    }
  });

  router.post('/book-requests/:id/update', verifyCsrf, async (req, res, next) => {
    try {
      const allowed = new Set(['pending', 'in_progress', 'completed', 'rejected']);
      const status = allowed.has(String(req.body.status || '')) ? String(req.body.status) : 'pending';
      const adminNote = String(req.body.admin_note || '').trim().slice(0, 500);
      const fulfilledSlug = String(req.body.fulfilled_app_slug || '').trim().slice(0, 120);
      await db.prepare(`
        UPDATE book_requests
        SET status = ?, admin_note = ?, fulfilled_app_slug = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(status, adminNote, fulfilledSlug, req.params.id);
      await db.flush();
      setFlash(req, 'success', 'Đã cập nhật phản hồi yêu cầu sách.');
      res.redirect('/admin/members');
    } catch (err) {
      next(err);
    }
  });

  router.post('/book-requests/:id/delete', verifyCsrf, async (req, res, next) => {
    try {
      await db.prepare('DELETE FROM book_requests WHERE id = ?').run(req.params.id);
      await db.flush();
      setFlash(req, 'success', 'Đã xóa yêu cầu sách.');
      res.redirect('/admin/members');
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/telegram/test', verifyCsrf, async (req, res, next) => {
    try {
      const cfg = await getPaymentConfig(db);
      if (!cfg.telegramBotToken || !cfg.telegramAdminChatId) {
        setFlash(req, 'error', 'Chưa điền Bot Token hoặc Admin Chat ID. Lưu cấu hình trước.');
        return res.redirect('/admin/orders');
      }
      const r = await callTelegramApi(cfg.telegramBotToken, 'sendMessage', {
        chat_id: cfg.telegramAdminChatId,
        text: '✅ Bot Tự học BS đã kết nối. Tin nhắn xin mở khóa từ thành viên sẽ hiện ở đây kèm nút Duyệt / Từ chối.'
      });
      setFlash(req, r && r.ok ? 'success' : 'error', r && r.ok
        ? 'Đã gửi tin thử tới Telegram của bạn — kết nối hoạt động.'
        : `Telegram báo lỗi: ${(r && r.description) || 'không rõ'}. Kiểm tra Token và Chat ID (nhắn /myid cho Bot; bạn phải bấm Start Bot trước).`);
      res.redirect('/admin/orders');
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createAdminRouter };
