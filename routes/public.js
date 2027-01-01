'use strict';

const express = require('express');
const { getDb } = require('../db/database');
const { SPECIALTY_GROUPS, isMajorTextbook, sortAppsWithMajorFirst } = require('../db/seedCatalog');
const { getSafeBaseUrl, createRateLimiter } = require('../middleware/security');
const { buildAppUrl, parseHighlights } = require('../services/staticExporter');
const {
  getPaymentConfig,
  getEffectiveAppPrice,
  getAppAccessMode,
  applyMemberDiscount,
  appendUnlockCookie,
  formatVnd
} = require('../services/paymentService');
const {
  getMemberAppProgress,
  getMemberMembershipStatus,
  loadMemberUnlocks,
  getMemberBookRequests,
  getLatestRequest
} = require('../services/memberService');

function createPublicRouter() {
  const router = express.Router();
  const db = getDb();

  const keyQueryLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Bạn đã thử mã mở khóa quá nhiều lần. Vui lòng thử lại sau 15 phút.'
  });

  async function loadPublishedApps(categoryId = null) {
    const payCfg = await getPaymentConfig(db);
    let rows;
    if (typeof db.getCachedPublishedApps === 'function') {
      rows = await db.getCachedPublishedApps();
      if (categoryId !== null && categoryId !== undefined) {
        rows = rows.filter((a) => Number(a.category_id) === Number(categoryId));
      }
    } else if (categoryId !== null && categoryId !== undefined) {
      rows = await db.prepare(`
        SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent
        FROM apps a
        LEFT JOIN categories c ON a.category_id = c.id
        WHERE a.is_published = 1 AND a.category_id = ?
        ORDER BY a.is_featured DESC, a.sort_order ASC, a.id DESC
      `).all(categoryId);
    } else {
      rows = await db.prepare(`
        SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent
        FROM apps a
        LEFT JOIN categories c ON a.category_id = c.id
        WHERE a.is_published = 1
        ORDER BY a.is_featured DESC, a.sort_order ASC, a.id DESC
      `).all();
    }

    const sortedRows = sortAppsWithMajorFirst(rows);
    return {
      payCfg,
      apps: sortedRows.map((a) => {
        const effPrice = getEffectiveAppPrice(a, payCfg);
        return {
          ...a,
          isMajorTextbook: isMajorTextbook(a),
          highlights: parseHighlights(a.highlights_json),
          launchUrl: buildAppUrl(a, '/'),
          effectivePrice: effPrice,
          effectivePriceFormatted: formatVnd(effPrice)
        };
      })
    };
  }

  router.get('/health', async (req, res) => {
    const cnt = typeof db.getCachedPublishedCount === 'function'
      ? await db.getCachedPublishedCount()
      : Number(((await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get()) || {}).cnt || 0);
    res.json({
      ok: true,
      mode: db.isCloud ? 'turso-cloud' : 'local-sqlite',
      appsCount: cnt
    });
  });

  function getSeoBaseUrl(req) {
    return getSafeBaseUrl(req);
  }

  function escXml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  router.get('/robots.txt', (req, res) => {
    const base = getSeoBaseUrl(req);
    res.type('text/plain; charset=utf-8');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /auth\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`);
  });

  router.get('/sitemap.xml', async (req, res, next) => {
    try {
      const base = getSeoBaseUrl(req);
      const cats = typeof db.getCachedCategories === 'function'
        ? await db.getCachedCategories()
        : await db.prepare('SELECT slug FROM categories ORDER BY sort_order ASC, id ASC').all();
      const apps = typeof db.getCachedPublishedApps === 'function'
        ? await db.getCachedPublishedApps()
        : await db.prepare('SELECT slug, updated_at FROM apps WHERE is_published = 1 ORDER BY sort_order ASC, id DESC').all();
      const urls = [
        { loc: `${base}/`, priority: '1.0', changefreq: 'daily' },
        { loc: `${base}/thanh-vien`, priority: '0.85', changefreq: 'weekly' },
        { loc: `${base}/mua-sach-dich`, priority: '0.8', changefreq: 'weekly' },
        { loc: `${base}/huong-dan`, priority: '0.7', changefreq: 'monthly' }
      ];
      for (const g of SPECIALTY_GROUPS) {
        urls.push({ loc: `${base}/chuyen-muc/${encodeURIComponent(g.slug)}`, priority: '0.85', changefreq: 'weekly' });
      }
      for (const c of cats) {
        urls.push({ loc: `${base}/chuyen-muc/${encodeURIComponent(c.slug)}`, priority: '0.8', changefreq: 'weekly' });
      }
      for (const a of apps) {
        const lastmod = a.updated_at ? String(a.updated_at).slice(0, 10) : '';
        urls.push({ loc: `${base}/hoc/${encodeURIComponent(a.slug)}`, priority: '0.9', changefreq: 'weekly', lastmod });
      }
      const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls.map((u) => {
          const lm = u.lastmod ? `<lastmod>${escXml(u.lastmod)}</lastmod>` : '';
          return `  <url><loc>${escXml(u.loc)}</loc>${lm}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
        }).join('\n') +
        '\n</urlset>\n';
      res.type('application/xml; charset=utf-8');
      res.send(xml);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const { apps, payCfg } = await loadPublishedApps();
      const featuredApp = apps.find((a) => a.is_featured) || apps[0] || null;
      const base = getSeoBaseUrl(req);
      const cats = Array.isArray(res.locals.categories) ? res.locals.categories : [];
      res.render('public/home', {
        title: res.locals.settings.site_name || 'Tự học BS',
        apps,
        featuredApp,
        payCfg,
        canonicalPath: '/',
        metaDescription: `Tự học BS — Cổng tự học y khoa tương tác với ${apps.length} ứng dụng học sách, trắc nghiệm MCQ, Spot Test hình ảnh lâm sàng, Flashcards và Case lâm sàng.`,
        metaKeywords: 'tự học bs, tự học y khoa, ứng dụng học y khoa, trắc nghiệm mcq y khoa, spot test lâm sàng, sách dịch y khoa',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': `${base}/#website`,
              name: res.locals.settings.site_name || 'Tự học BS',
              url: base,
              inLanguage: 'vi',
              description: res.locals.settings.hero_description || 'Cổng Tự học Y khoa Tương tác',
              potentialAction: {
                '@type': 'SearchAction',
                target: `${base}/?q={search_term_string}`,
                'query-input': 'required name=search_term_string'
              }
            },
            {
              '@type': 'ItemList',
              name: 'Chuyên khoa Y khoa tại Tự học BS',
              itemListElement: cats.map((c, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: c.name,
                url: `${base}/chuyen-muc/${encodeURIComponent(c.slug)}`
              }))
            }
          ]
        },
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  const LEGACY_CATEGORY_REDIRECTS = {
    'mong-va-toc': 'da-lieu',
    'soi-da-toc-mong': 'da-lieu',
    'nhiem-trung-sti': 'da-lieu',
    'sac-to-da': 'da-lieu',
    'laser-thiet-bi-nang-luong': 'tham-my-noi-khoa'
  };

  router.get('/chuyen-muc/:slug', async (req, res, next) => {
    try {
      if (LEGACY_CATEGORY_REDIRECTS[req.params.slug]) {
        return res.redirect(301, `/chuyen-muc/${LEGACY_CATEGORY_REDIRECTS[req.params.slug]}`);
      }
      const categoriesList = typeof db.getCachedCategories === 'function'
        ? await db.getCachedCategories()
        : await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();

      const category = categoriesList.find((c) => c.slug === req.params.slug);
      const group = !category ? SPECIALTY_GROUPS.find((g) => g.slug === req.params.slug) : null;

      if (!category && !group) {
        return res.status(404).render('error', {
          title: 'Không tìm thấy chuyên mục',
          message: 'Chuyên mục bạn tìm kiếm không tồn tại.'
        });
      }

      const isGroupPage = Boolean(group);
      const target = isGroupPage ? group : category;
      const parentGroup = isGroupPage
        ? group
        : (SPECIALTY_GROUPS.find((g) => g.slug === category.group_slug) || null);
      const childCategories = isGroupPage
        ? categoriesList.filter((c) => c.group_slug === group.slug)
        : [];
      const siblingCategories = !isGroupPage
        ? categoriesList.filter((c) => c.group_slug === category.group_slug)
        : [];

      let apps;
      let payCfg;
      if (isGroupPage) {
        const loaded = await loadPublishedApps();
        payCfg = loaded.payCfg;
        const childIdSet = new Set(childCategories.map((c) => Number(c.id)));
        apps = loaded.apps.filter((a) => childIdSet.has(Number(a.category_id)));
      } else {
        const loaded = await loadPublishedApps(category.id);
        payCfg = loaded.payCfg;
        apps = loaded.apps;
      }

      const base = getSeoBaseUrl(req);
      const catUrl = `${base}/chuyen-muc/${encodeURIComponent(target.slug)}`;
      const breadcrumbItems = [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` }
      ];
      if (!isGroupPage && parentGroup) {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: parentGroup.name,
          item: `${base}/chuyen-muc/${encodeURIComponent(parentGroup.slug)}`
        });
        breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: target.name, item: catUrl });
      } else {
        breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: target.name, item: catUrl });
      }

      res.render('public/category', {
        title: target.name,
        category: target,
        isGroupPage,
        parentGroup,
        childCategories,
        siblingCategories,
        apps,
        payCfg,
        canonicalPath: `/chuyen-muc/${target.slug}`,
        metaDescription: `${target.name}: ${apps.length} ứng dụng tự học sách chuyên ngành, MCQ, Spot Test và case lâm sàng tại Tự học BS.`,
        metaKeywords: `${target.name}, tự học ${target.name}, mcq ${target.name}, sách dịch y khoa`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbItems
            },
            {
              '@type': 'CollectionPage',
              name: target.name,
              url: catUrl,
              inLanguage: 'vi',
              description: target.hero_subtitle || target.description || `${target.name} — Thư viện học liệu Tự học BS`,
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: apps.length,
                itemListElement: apps.slice(0, 30).map((a, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  name: a.title,
                  url: `${base}/hoc/${encodeURIComponent(a.slug)}`
                }))
              }
            }
          ]
        },
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/hoc/:slug', (req, res, next) => {
    if (req.query && req.query.key) {
      return keyQueryLimiter(req, res, next);
    }
    return next();
  }, async (req, res, next) => {
    try {
      const app = typeof db.getCachedAppBySlug === 'function'
        ? await db.getCachedAppBySlug(req.params.slug)
        : await db.prepare(`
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

      if (typeof db.incrementAppView === 'function') {
        db.incrementAppView(app.id);
      } else {
        await db.prepare('UPDATE apps SET view_count = COALESCE(view_count, 0) + 1 WHERE id = ?').run(app.id);
      }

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
      const forcePreview = Boolean(req.query && req.query.preview === '1');
      const accessMode = getAppAccessMode(app, payCfg, req);
      const isLocked = accessMode === 'locked';
      const isPreview = accessMode === 'preview';
      const isAdminBypass = Boolean(isAdmin && !forcePreview && payCfg.paywallEnabled && Number(app.is_paid) === 1 && accessMode === 'full');
      const basePrice = getEffectiveAppPrice(app, payCfg);
      const isMonthlyGiftEligible = Number(app.is_paid) === 1 && basePrice === 10000;
      const effPrice = (req.session && req.session.member)
        ? applyMemberDiscount(basePrice, payCfg.memberDiscountPercent)
        : basePrice;

      const memberProgress = (req.session && req.session.member && !isLocked)
        ? await getMemberAppProgress(db, req.session.member.id, app.slug)
        : null;
      const membershipStatus = (req.session && req.session.member)
        ? await getMemberMembershipStatus(db, req.session.member.id, payCfg)
        : null;

      const { apps: siblingApps } = app.category_id
        ? await loadPublishedApps(app.category_id)
        : { apps: [] };

      let launchUrl = buildAppUrl(app, '/');
      if (launchUrl && launchUrl.startsWith('/apps/')) {
        const ver = app.updated_at ? String(app.updated_at).replace(/\D+/g, '').slice(0, 14) : '';
        if (ver && !/[?&]v=/.test(launchUrl)) {
          launchUrl += (launchUrl.includes('?') ? '&' : '?') + 'v=' + ver;
        }
      }
      if (forcePreview && launchUrl && !/[?&]preview=1(?:&|$)/.test(launchUrl)) {
        launchUrl += (launchUrl.includes('?') ? '&' : '?') + 'preview=1';
      }

      const enrichedApp = {
        ...app,
        isMajorTextbook: isMajorTextbook(app),
        highlights: parseHighlights(app.highlights_json),
        launchUrl,
        effectivePrice: effPrice,
        effectivePriceFormatted: formatVnd(effPrice)
      };

      const base = getSeoBaseUrl(req);
      const appUrl = `${base}/hoc/${encodeURIComponent(app.slug)}`;
      const breadcrumbItems = [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` }
      ];
      if (app.category_name && app.category_slug) {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: app.category_name,
          item: `${base}/chuyen-muc/${encodeURIComponent(app.category_slug)}`
        });
      }
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: app.title,
        item: appUrl
      });
      const learningResource = {
        '@type': 'LearningResource',
        name: app.title,
        description: app.description || app.subtitle || app.title,
        url: appUrl,
        inLanguage: 'vi',
        provider: {
          '@type': 'Organization',
          name: 'Tự học BS',
          url: base
        }
      };
      if (app.keywords) {
        learningResource.keywords = app.keywords;
      }

      res.render('public/viewer', {
        title: app.title,
        app: enrichedApp,
        siblingApps,
        accessMode,
        isLocked,
        isPreview,
        isAdminBypass,
        forcePreview,
        isMonthlyGiftEligible,
        memberProgress,
        membershipStatus,
        comboPriceFormatted: formatVnd(payCfg.comboPriceVnd || 199000),
        payCfg,
        canonicalPath: `/hoc/${app.slug}`,
        metaDescription: app.description || app.subtitle || `${app.title} — Ứng dụng tự học tương tác tại Tự học BS.`,
        metaKeywords: `${app.title}, ${app.category_name || ''}, ${app.keywords || ''}`.replace(/,\s*$/, ''),
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbItems
            },
            learningResource
          ]
        },
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/thanh-vien', async (req, res, next) => {
    try {
      const { apps, payCfg } = await loadPublishedApps();
      const base = getSeoBaseUrl(req);
      let membershipStatus = null;
      let unlockedSlugs = [];
      let bookRequests = [];
      let pendingMembershipRequest = null;

      if (req.session && req.session.member && req.session.member.id) {
        const memberId = req.session.member.id;
        membershipStatus = await getMemberMembershipStatus(db, memberId, payCfg);
        const set = await loadMemberUnlocks(db, memberId);
        unlockedSlugs = [...set];
        bookRequests = await getMemberBookRequests(db, memberId, 30);
        pendingMembershipRequest = await getLatestRequest(db, memberId, '@membership');
      }

      res.render('public/membership', {
        title: 'Thành viên & Tặng 1 sách 10k mỗi tháng',
        apps,
        appsCount: apps.length,
        payCfg,
        membershipStatus,
        unlockedSlugs,
        bookRequests,
        pendingMembershipRequest,
        membershipPriceFormatted: formatVnd(payCfg.membershipPriceVnd || 49000),
        membershipDurationDays: payCfg.membershipDurationDays || 30,
        monthlyGiftLimit: Number.isFinite(Number(payCfg.membershipMonthlyGiftLimit)) ? payCfg.membershipMonthlyGiftLimit : 1,
        canonicalPath: '/thanh-vien',
        metaDescription: 'Đăng ký tài khoản miễn phí bằng Email (Gmail) để quản lý tủ sách đã mua, tự chọn nhận 1 sách giá 10.000đ miễn phí mỗi tháng (không cộng dồn) và yêu cầu biên dịch sách y khoa mới.',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` },
            { '@type': 'ListItem', position: 2, name: 'Tài khoản & Thành viên', item: `${base}/thanh-vien` }
          ]
        },
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/mua-sach-dich', async (req, res, next) => {
    try {
      const { apps, payCfg } = await loadPublishedApps();
      const base = getSeoBaseUrl(req);
      res.render('public/buy-books', {
        title: 'Mua sách dịch tiếng Việt',
        apps,
        appsCount: apps.length,
        payCfg,
        comboPriceFormatted: formatVnd(payCfg.comboPriceVnd || 199000),
        canonicalPath: '/mua-sach-dich',
        metaDescription: `Danh mục ${apps.length} sách y khoa dịch tiếng Việt đầy đủ & bộ app tự học tương tác tại Tự học BS.`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` },
            { '@type': 'ListItem', position: 2, name: 'Mua sách dịch tiếng Việt', item: `${base}/mua-sach-dich` }
          ]
        },
        isStatic: false,
        staticPrefix: '/'
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/huong-dan', (req, res) => {
    const base = getSeoBaseUrl(req);
    res.render('public/guide', {
      title: 'Hướng dẫn sử dụng',
      canonicalPath: '/huong-dan',
      metaDescription: 'Hướng dẫn sử dụng Tự học BS: học sách y khoa tương tác 6 phân hệ, sử dụng giọng đọc sách AI, nhạc nền tập trung và phương pháp học Pomodoro 25 phút nghỉ 5 phút.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: 'Hướng dẫn sử dụng', item: `${base}/huong-dan` }
        ]
      },
      isStatic: false,
      staticPrefix: '/'
    });
  });

  return router;
}

module.exports = { createPublicRouter };
