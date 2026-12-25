'use strict';

const express = require('express');
const { getDb } = require('../db/database');
const { buildAppUrl, parseHighlights } = require('../services/staticExporter');
const {
  getPaymentConfig,
  getEffectiveAppPrice,
  getAppAccessMode,
  appendUnlockCookie,
  formatVnd
} = require('../services/paymentService');

function createPublicRouter() {
  const router = express.Router();
  const db = getDb();

  async function loadPublishedApps(whereClause = '', params = []) {
    const payCfg = await getPaymentConfig(db);
    const rows = await db.prepare(`
      SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent
      FROM apps a
      LEFT JOIN categories c ON a.category_id = c.id
      WHERE a.is_published = 1 ${whereClause}
      ORDER BY a.is_featured DESC, a.sort_order ASC, a.id DESC
    `).all(...params);

    return {
      payCfg,
      apps: rows.map((a) => {
        const effPrice = getEffectiveAppPrice(a, payCfg);
        return {
          ...a,
          highlights: parseHighlights(a.highlights_json),
          launchUrl: buildAppUrl(a, '/'),
          effectivePrice: effPrice,
          effectivePriceFormatted: formatVnd(effPrice)
        };
      })
    };
  }

  router.get('/health', async (req, res) => {
    const row = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
    res.json({
      ok: true,
      mode: db.isCloud ? 'turso-cloud' : 'local-sqlite',
      appsCount: row ? Number(row.cnt) : 0
    });
  });

  router.get('/', async (req, res, next) => {
    try {
      const { apps, payCfg } = await loadPublishedApps();
      const featuredApp = apps.find((a) => a.is_featured) || apps[0] || null;
      res.render('public/home', {
        title: res.locals.settings.site_name || 'Tự học BS',
        apps,
        featuredApp,
        payCfg,
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/chuyen-muc/:slug', async (req, res, next) => {
    try {
      const category = await db.prepare('SELECT * FROM categories WHERE slug = ?').get(req.params.slug);
      if (!category) {
        return res.status(404).render('error', {
          title: 'Không tìm thấy chuyên mục',
          message: 'Chuyên mục bạn tìm kiếm không tồn tại.'
        });
      }
      const { apps, payCfg } = await loadPublishedApps('AND a.category_id = ?', [category.id]);
      res.render('public/category', {
        title: category.name,
        category,
        apps,
        payCfg,
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/hoc/:slug', async (req, res, next) => {
    try {
      const app = await db.prepare(`
        SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent
        FROM apps a
        LEFT JOIN categories c ON a.category_id = c.id
        WHERE a.slug = ?
      `).get(req.params.slug);

      const isAdmin = Boolean(req.session && req.session.user);
      if (!app || (!app.is_published && !isAdmin)) {
        return res.status(404).render('error', {
          title: 'Không tìm thấy ứng dụng',
          message: 'Ứng dụng này không tồn tại hoặc đang tạm ẩn.'
        });
      }

      await db.prepare('UPDATE apps SET view_count = COALESCE(view_count, 0) + 1 WHERE id = ?').run(app.id);

      if (req.query && req.query.key) {
        const qKey = String(req.query.key || '').trim().toUpperCase();
        const keyOrder = await db.prepare(
          "SELECT * FROM app_orders WHERE UPPER(unlock_key) = ? AND status = 'paid'"
        ).get(qKey);
        if (keyOrder && (keyOrder.app_slug === app.slug || keyOrder.app_slug === '*')) {
          appendUnlockCookie(req, res, keyOrder.app_slug);
          return res.redirect(`/hoc/${encodeURIComponent(app.slug)}`);
        }
      }

      const payCfg = await getPaymentConfig(db);
      const accessMode = getAppAccessMode(app, payCfg, req);
      const isLocked = accessMode === 'locked';
      const isPreview = accessMode === 'preview';
      const effPrice = getEffectiveAppPrice(app, payCfg);

      const { apps: siblingApps } = app.category_id
        ? await loadPublishedApps('AND a.category_id = ?', [app.category_id])
        : { apps: [] };

      const enrichedApp = {
        ...app,
        highlights: parseHighlights(app.highlights_json),
        launchUrl: buildAppUrl(app, '/'),
        effectivePrice: effPrice,
        effectivePriceFormatted: formatVnd(effPrice)
      };

      res.render('public/viewer', {
        title: app.title,
        app: enrichedApp,
        siblingApps,
        accessMode,
        isLocked,
        isPreview,
        comboPriceFormatted: formatVnd(payCfg.comboPriceVnd || 199000),
        payCfg,
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/mua-sach-dich', async (req, res, next) => {
    try {
      const { apps } = await loadPublishedApps();
      res.render('public/buy-books', {
        title: 'Mua sách dịch tiếng Việt',
        apps,
        appsCount: apps.length,
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/huong-dan', (req, res) => {
    res.render('public/guide', {
      title: 'Hướng dẫn sử dụng',
      isStatic: false,
      staticPrefix: '/'
    });
  });

  return router;
}

module.exports = { createPublicRouter };
