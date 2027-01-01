'use strict';

const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { getAppsRoot } = require('./appStorage');
const { gateStudySuiteJs } = require('./previewGate');
const { SPECIALTY_GROUPS, isMajorTextbook, sortAppsWithMajorFirst } = require('../db/seedCatalog');

const GATED_DATA_FILES = [
  'book_content.js',
  'slides_data.js',
  'mcq_data.js',
  'image_quiz_data.js',
  'essay_data.js',
  'glossary_data.js',
  'simulator_data.js',
  'cases_data.js',
  'flashcards_data.js',
  'roleplay_data.js',
  'phrasebank_data.js',
];

function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return 0;
  fs.mkdirSync(destDir, { recursive: true });
  let count = 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.name.startsWith('.staging-') || ent.name.includes('.bak-')) continue;
    const srcPath = path.join(srcDir, ent.name);
    const destPath = path.join(destDir, ent.name);
    if (ent.isDirectory()) {
      count += copyDirRecursive(srcPath, destPath);
    } else if (ent.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

function parseHighlights(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function buildAppUrl(app, staticPrefix) {
  if (app.app_type === 'external' && app.external_url) {
    return app.external_url;
  }
  const entry = (app.entry_file || 'index.html').replace(/^\/+/, '');
  return `${staticPrefix}apps/${app.slug}/${entry}`;
}

async function exportStaticSite(opts = {}) {
  const { db, outDir } = opts;
  const targetOut = path.resolve(outDir || path.join(__dirname, '..', 'dist-static'));
  const viewsDir = path.join(__dirname, '..', 'views', 'public');
  const publicDir = path.join(__dirname, '..', 'public');
  const appsRoot = getAppsRoot();

  const settingsRows = await db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  settingsRows.forEach((r) => { settings[r.key] = r.value; });

  const categories = await db.prepare(
    'SELECT * FROM categories ORDER BY sort_order ASC, id ASC'
  ).all();

  const rawApps = await db.prepare(`
    SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent, c.group_slug AS category_group_slug
    FROM apps a
    LEFT JOIN categories c ON a.category_id = c.id
    WHERE a.is_published = 1
    ORDER BY a.is_featured DESC, a.sort_order ASC, a.id DESC
  `).all();

  const apps = sortAppsWithMajorFirst(rawApps).map((a) => ({
    ...a,
    isMajorTextbook: isMajorTextbook(a),
    highlights: parseHighlights(a.highlights_json)
  }));

  // Dọn sạch thư mục xuất cũ và tạo mới
  if (fs.existsSync(targetOut)) {
    fs.rmSync(targetOut, { recursive: true, force: true });
  }
  fs.mkdirSync(targetOut, { recursive: true });
  fs.writeFileSync(path.join(targetOut, '.nojekyll'), '');

  let totalFiles = 1; // .nojekyll
  let pagesCount = 0;

  // Chép CSS, JS, Images, Music
  totalFiles += copyDirRecursive(path.join(publicDir, 'css'), path.join(targetOut, 'css'));
  totalFiles += copyDirRecursive(path.join(publicDir, 'js'), path.join(targetOut, 'js'));
  totalFiles += copyDirRecursive(path.join(publicDir, 'images'), path.join(targetOut, 'images'));
  totalFiles += copyDirRecursive(path.join(publicDir, 'music'), path.join(targetOut, 'music'));

  // Chép thư mục các app đang công khai
  let appsCount = 0;
  for (const app of apps) {
    if (app.app_type !== 'external') {
      const srcAppDir = path.join(appsRoot, app.slug);
      if (fs.existsSync(srcAppDir)) {
        const destAppDir = path.join(targetOut, 'apps', app.slug);
        totalFiles += copyDirRecursive(srcAppDir, destAppDir);
        if (settings.paywall_enabled === '1' && Number(app.is_paid) === 1 && !(opts && opts.includeFullPaid)) {
          const percent = Math.max(5, Math.min(90, Number(settings.free_preview_percent || 30) || 30));
          const ratio = percent / 100;
          for (const fn of GATED_DATA_FILES) {
            const dataFile = path.join(destAppDir, 'data', fn);
            if (fs.existsSync(dataFile)) {
              try {
                const rawJs = fs.readFileSync(dataFile, 'utf8');
                const gatedJs = gateStudySuiteJs(rawJs, ratio, percent);
                fs.writeFileSync(dataFile, gatedJs, 'utf8');
              } catch (err) {
                console.warn(`[StaticExport] Không thể cắt preview ${app.slug}/data/${fn}: ${err.message}`);
              }
            }
          }
        }
        appsCount += 1;
      }
    } else {
      appsCount += 1;
    }
  }

  const baseLocals = (staticPrefix, currentPath, title) => ({
    title,
    settings,
    categories,
    specialtyGroups: SPECIALTY_GROUPS,
    user: null,
    csrfToken: '',
    currentPath,
    isStatic: true,
    staticPrefix
  });

  // 1. Trang chủ: index.html
  {
    const prefix = './';
    const enrichedApps = apps.map((a) => ({ ...a, launchUrl: buildAppUrl(a, prefix) }));
    const featuredApp = enrichedApps.find((a) => a.is_featured) || enrichedApps[0] || null;
    const html = await ejs.renderFile(path.join(viewsDir, 'home.ejs'), {
      ...baseLocals(prefix, '/', settings.site_name || 'Tự học BS'),
      apps: enrichedApps,
      featuredApp
    });
    fs.writeFileSync(path.join(targetOut, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 2. Trang hướng dẫn: huong-dan/index.html
  {
    const prefix = '../';
    const html = await ejs.renderFile(path.join(viewsDir, 'guide.ejs'), {
      ...baseLocals(prefix, '/huong-dan', 'Hướng dẫn sử dụng')
    });
    const dir = path.join(targetOut, 'huong-dan');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 2b. Trang mua sách dịch: mua-sach-dich/index.html
  {
    const prefix = '../';
    const comboPriceVnd = parseInt(settings.combo_price_vnd, 10) >= 1000 ? parseInt(settings.combo_price_vnd, 10) : 199000;
    const payCfg = {
      paywallEnabled: settings.paywall_enabled === '1',
      freePreviewPercent: parseInt(settings.free_preview_percent, 10) || 30,
      comboPriceVnd,
      telegramBotUsername: String(settings.telegram_bot_username || '').replace(/^@+/, '').trim()
    };
    const html = await ejs.renderFile(path.join(viewsDir, 'buy-books.ejs'), {
      ...baseLocals(prefix, '/mua-sach-dich', 'Mua sách dịch tiếng Việt'),
      apps,
      appsCount: apps.length,
      payCfg,
      comboPriceFormatted: `${comboPriceVnd.toLocaleString('vi-VN')}đ`
    });
    const dir = path.join(targetOut, 'mua-sach-dich');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 2c. Trang thành viên: thanh-vien/index.html
  {
    const prefix = '../';
    const memPriceVnd = parseInt(settings.membership_price_vnd, 10) >= 1000 ? parseInt(settings.membership_price_vnd, 10) : 49000;
    const memDays = parseInt(settings.membership_duration_days, 10) >= 1 ? parseInt(settings.membership_duration_days, 10) : 30;
    const giftLim = Number.isFinite(parseInt(settings.membership_monthly_gift_limit, 10)) ? parseInt(settings.membership_monthly_gift_limit, 10) : 1;
    const defaultAppPrice = parseInt(settings.app_price_default, 10) >= 1000 ? parseInt(settings.app_price_default, 10) : 10000;
    const appsWithPrice = apps.map((a) => ({
      ...a,
      effectivePrice: (Number(a.price_vnd) >= 1000 ? Number(a.price_vnd) : defaultAppPrice)
    }));
    const payCfg = {
      paywallEnabled: settings.paywall_enabled === '1',
      freePreviewPercent: parseInt(settings.free_preview_percent, 10) || 30,
      memberDiscountPercent: parseInt(settings.member_discount_percent, 10) || 30,
      telegramBotUsername: String(settings.telegram_bot_username || '').replace(/^@+/, '').trim()
    };
    const html = await ejs.renderFile(path.join(viewsDir, 'membership.ejs'), {
      ...baseLocals(prefix, '/thanh-vien', 'Đăng ký Thành viên & Quản lý Tủ sách'),
      apps: appsWithPrice,
      appsCount: apps.length,
      payCfg,
      membershipStatus: null,
      unlockedSlugs: [],
      bookRequests: [],
      pendingMembershipRequest: null,
      membershipPriceFormatted: `${memPriceVnd.toLocaleString('vi-VN')}đ`,
      membershipDurationDays: memDays,
      monthlyGiftLimit: giftLim
    });
    const dir = path.join(targetOut, 'thanh-vien');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 3. Trang chuyên mục: chuyen-muc/<slug>/index.html
  for (const cat of categories) {
    const prefix = '../../';
    const catApps = apps
      .filter((a) => a.category_id === cat.id)
      .map((a) => ({ ...a, launchUrl: buildAppUrl(a, prefix) }));
    const parentGroup = SPECIALTY_GROUPS.find((g) => g.slug === cat.group_slug) || null;
    const siblingCategories = categories.filter((c) => c.group_slug === cat.group_slug);
    const html = await ejs.renderFile(path.join(viewsDir, 'category.ejs'), {
      ...baseLocals(prefix, `/chuyen-muc/${cat.slug}`, cat.name),
      category: cat,
      isGroupPage: false,
      parentGroup,
      siblingCategories,
      childCategories: [],
      apps: catApps
    });
    const dir = path.join(targetOut, 'chuyen-muc', cat.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 3b. Trang khối chuyên khoa lớn: chuyen-muc/<group_slug>/index.html
  for (const grp of SPECIALTY_GROUPS) {
    const prefix = '../../';
    const childCategories = categories.filter((c) => c.group_slug === grp.slug);
    const childIdSet = new Set(childCategories.map((c) => Number(c.id)));
    const grpApps = apps
      .filter((a) => childIdSet.has(Number(a.category_id)))
      .map((a) => ({ ...a, launchUrl: buildAppUrl(a, prefix) }));
    const html = await ejs.renderFile(path.join(viewsDir, 'category.ejs'), {
      ...baseLocals(prefix, `/chuyen-muc/${grp.slug}`, grp.name),
      category: grp,
      isGroupPage: true,
      parentGroup: grp,
      childCategories,
      siblingCategories: [],
      apps: grpApps
    });
    const dir = path.join(targetOut, 'chuyen-muc', grp.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  // 4. Trang học từng app: hoc/<slug>/index.html
  for (const app of apps) {
    const prefix = '../../';
    const currentApp = { ...app, launchUrl: buildAppUrl(app, prefix) };
    const siblingApps = apps
      .filter((a) => a.category_id === app.category_id)
      .map((a) => ({ ...a, launchUrl: buildAppUrl(a, prefix) }));
    const html = await ejs.renderFile(path.join(viewsDir, 'viewer.ejs'), {
      ...baseLocals(prefix, `/hoc/${app.slug}`, app.title),
      app: currentApp,
      siblingApps
    });
    const dir = path.join(targetOut, 'hoc', app.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    pagesCount += 1;
    totalFiles += 1;
  }

  return {
    outDir: targetOut,
    pagesCount,
    appsCount,
    totalFiles
  };
}

module.exports = { exportStaticSite, buildAppUrl, parseHighlights };
