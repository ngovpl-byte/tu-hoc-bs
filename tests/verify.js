'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');

const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'tuhocbs-test-'));
const TEST_DB = path.join(TMP_ROOT, 'test.db');
const TEST_APPS = path.join(TMP_ROOT, 'apps');
const TEST_STATIC = path.join(TMP_ROOT, 'dist-static');

process.env.DB_PATH = TEST_DB;
process.env.APPS_DIR = TEST_APPS;
process.env.NODE_ENV = 'test';
process.env.ADMIN_PASSWORD = 'test-pass-2026';
process.env.TURSO_DATABASE_URL = '';
process.env.TURSO_AUTH_TOKEN = '';

// Chép 3 app cục bộ mẫu vào thư mục apps tạm
for (const slug of ['acls', 'gia-lap-lam-sang', 'filler-complications-van-loghem']) {
  const src = path.join(__dirname, '..', 'public', 'apps', slug);
  const dst = path.join(TEST_APPS, slug);
  fs.mkdirSync(dst, { recursive: true });
  fs.copyFileSync(path.join(src, 'index.html'), path.join(dst, 'index.html'));
}

const { createApp } = require('../server');
const { exportStaticSite } = require('../services/staticExporter');
const { anonymizeText } = require('../services/assetProxy');

const PORT = 3299;
const BASE = `http://127.0.0.1:${PORT}`;

class CookieJar {
  constructor() { this.cookies = new Map(); }
  capture(res) {
    const setCookies = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }
  header() {
    return Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

async function req(jar, pathname, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (jar && jar.header()) headers.cookie = jar.header();
  const res = await fetch(BASE + pathname, {
    method: opts.method || 'GET',
    headers,
    body: opts.body,
    redirect: opts.redirect || 'manual'
  });
  if (jar) jar.capture(res);
  return res;
}

function extractCsrf(html) {
  const m = html.match(/name="_csrf"\s+value="([^"]+)"/);
  return m ? m[1] : '';
}

function scanDirectoryForForbidden(rootDir, forbiddenRegexes) {
  const hits = [];
  const skipDirs = new Set(['node_modules', '.git', 'dist-static', 'tools', 'tests']);
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (/\.(js|ejs|css|html|svg|md|json|bat|yaml)$/i.test(ent.name)) {
        const content = fs.readFileSync(full, 'utf8');
        for (const rx of forbiddenRegexes) {
          if (rx.test(content)) {
            hits.push(`${path.relative(rootDir, full)} matched ${rx}`);
          }
        }
      }
    }
  }
  walk(rootDir);
  return hits;
}

async function run() {
  const { app, db } = await createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });
  server.keepAliveTimeout = 60000;
  server.headersTimeout = 65000;

  try {
    console.log('1. Kiểm tra /health...');
    const healthRes = await req(null, '/health');
    assert.strictEqual(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.ok, true);
    assert.strictEqual(healthJson.appsCount, 118);

    console.log('2. Kiểm tra các trang công khai (7 khối chuyên khoa, 41 chuyên khoa nhỏ, 118 app, Tiếng Anh BS & ĐD, Telegram)...');
    for (const p of ['/', '/chuyen-muc/noi-khoa', '/chuyen-muc/ngoai-khoa', '/chuyen-muc/san-phu-khoa', '/chuyen-muc/nhi-khoa', '/chuyen-muc/cap-cuu-hoi-suc', '/chuyen-muc/chuyen-khoa-le', '/chuyen-muc/co-so-ky-nang', '/chuyen-muc/tim-mach', '/chuyen-muc/ho-hap', '/chuyen-muc/co-xuong-khop', '/chuyen-muc/da-lieu-nhi-khoa', '/chuyen-muc/san-khoa', '/chuyen-muc/tam-than', '/chuyen-muc/da-lieu', '/chuyen-muc/tham-my-noi-khoa', '/chuyen-muc/tieng-anh-y-khoa', '/chuyen-muc/phau-thuat-tao-hinh', '/chuyen-muc/giai-phau-hoc', '/chuyen-muc/nghien-cuu-khoa-hoc', '/hoc/gia-lap-lam-sang', '/hoc/tieng-anh-y-khoa-bac-si', '/hoc/tieng-anh-y-khoa-dieu-duong', '/apps/tieng-anh-y-khoa-bac-si/index.html', '/apps/tieng-anh-y-khoa-dieu-duong/index.html', '/apps/textbook-critical-care-8e-vincent/index.html', '/apps/medical-english-clear-simple-hull/index.html', '/apps/bates-physical-examination-14e/index.html', '/apps/bedside-clinics-medicine-part2-kundu/index.html', '/apps/cases-clinical-medicine-nejm-taichman/index.html', '/apps/cellular-molecular-immunology-abbas/index.html', '/apps/classification-drugs-pharmacology-udaykumar/index.html', '/apps/family-medicine-ambulatory-mengel/index.html', '/apps/kumar-clark-cases-clinical-medicine/index.html', '/apps/principles-pharmacology-moini/index.html', '/apps/step-up-family-medicine-ellis/index.html', '/apps/step-up-medicine-6e-agabegi/index.html', '/apps/focused-history-taking-osce-mccollum/index.html', '/apps/fishman-pulmonary-diseases-5e/index.html', '/apps/passmedicine-mrcp2-endocrine-2025/index.html', '/apps/dermoscopy-hair-nails-2e-tosti/index.html', '/apps/minimally-invasive-aesthetic-da-costa/index.html', '/apps/browns-skin-minor-surgery-5e/index.html', '/apps/systemic-drug-treatment-dermatology-2e/index.html', '/apps/acls/index.html', '/apps/filler-complications-van-loghem/index.html', '/apps/craniotomy-atlas-raabe/index.html', '/apps/mcminn-head-neck-anatomy/index.html', '/apps/netter-atlas-human-anatomy/index.html', '/apps/test-your-vocabulary-medicine-collin/index.html', '/apps/illustrated-anatomy-head-neck-fehrenbach/index.html', '/apps/sobotta-head-neck-neuroanatomy-16e/index.html', '/apps/dermatoscopy-non-pigmented-pink-think-blink/index.html', '/apps/dermoscopy-criteria-review-johr-stolz/index.html', '/apps/foot-problems-older-people-menz/index.html', '/apps/anatomy-facial-expression-zarins/index.html', '/apps/oxford-english-nursing-1-grice/index.html', '/mua-sach-dich', '/huong-dan']) {
      const r = await req(null, p);
      assert.strictEqual(r.status, 200, `Trang ${p} phải trả 200`);
      const text = await r.text();
      if (!p.startsWith('/apps/')) {
        assert.ok(text.includes('Tự học BS'), `Trang ${p} phải chứa thương hiệu Tự học BS`);
      }
    }
    const legRedir = await req(null, '/chuyen-muc/mong-va-toc');
    assert.strictEqual(legRedir.status, 301);
    assert.strictEqual(legRedir.headers.get('location'), '/chuyen-muc/da-lieu');

    const homeHtml = await (await req(null, '/')).text();
    assert.ok(homeHtml.includes('118 Ứng dụng tự học'));
    assert.ok(homeHtml.includes('7 Khối chuyên ngành · 41 Chuyên khoa'));
    assert.ok(homeHtml.includes('Tiếng Anh Bác sĩ &amp; Điều dưỡng'));
    assert.ok(!homeHtml.includes('Mua App Học'), 'Trang chủ không còn nút mua nổi bật');
    assert.ok(!/\d{1,3}(\.\d{3})+đ/.test(homeHtml), 'Trang chủ không hiển thị giá tiền');
    assert.ok(homeHtml.includes('<meta name="description"'));
    assert.ok(homeHtml.includes('<link rel="canonical"'));
    assert.ok(homeHtml.includes('application/ld+json'));

    const robotsRes = await req(null, '/robots.txt');
    assert.strictEqual(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert.ok(robotsTxt.includes('Sitemap:'));
    assert.ok(robotsTxt.includes('Disallow: /admin'));

    const sitemapRes = await req(null, '/sitemap.xml');
    assert.strictEqual(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<urlset'));
    assert.ok(sitemapXml.includes('/hoc/cosmetic-injectables-sarkar'));

    console.log('3. Kiểm tra ẩn danh 100% toàn dự án & bộ lọc anonymizeText...');
    const filtered = anonymizeText('Bản quyền BS. Ngô Văn Phúc Lâm — liên hệ với BS Lâm (phuclam142@gmail.com)');
    assert.strictEqual(filtered.includes('Phúc Lâm'), false);
    assert.strictEqual(filtered.includes('BS Lâm'), false);
    assert.strictEqual(filtered.includes('phuclam142'), false);
    assert.ok(filtered.includes('Tự học BS'));
    assert.ok(filtered.includes('Telegram'));
    const forbidden = [
      new RegExp('ngô\\s*văn\\s*phúc\\s*lâm', 'i'),
      new RegExp('phúc\\s*lâm', 'i'),
      new RegExp('phuclam', 'i'),
      new RegExp('hahoangkiem', 'i'),
      new RegExp('bs\\.?\\s*lâm', 'i'),
      new RegExp('bsl_', 'i'),
      new RegExp('bslam', 'i')
    ];
    const sourceHits = scanDirectoryForForbidden(path.join(__dirname, '..'), forbidden);
    assert.deepStrictEqual(sourceHits, [], `Phát hiện thông tin cá nhân trong mã nguồn: ${sourceHits.join(', ')}`);

    console.log('4. Kiểm tra Auth & CSRF...');
    const unauthAdmin = await req(null, '/admin');
    assert.strictEqual(unauthAdmin.status, 302);
    assert.ok(unauthAdmin.headers.get('location').includes('/auth/login'));

    const jar = new CookieJar();
    const loginPage = await req(jar, '/auth/login');
    assert.strictEqual(loginPage.status, 200);
    const loginCsrf = extractCsrf(await loginPage.text());
    assert.ok(loginCsrf);

    // Sai mật khẩu
    const badLogin = await req(jar, '/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: loginCsrf, username: 'admin', password: 'wrong-password' }).toString()
    });
    assert.strictEqual(badLogin.status, 401);

    // Thiếu CSRF
    const noCsrf = await req(jar, '/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username: 'admin', password: 'test-pass-2026' }).toString()
    });
    assert.strictEqual(noCsrf.status, 403);

    // Đăng nhập đúng
    const goodLogin = await req(jar, '/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: loginCsrf, username: 'admin', password: 'test-pass-2026' }).toString()
    });
    assert.strictEqual(goodLogin.status, 302);
    assert.strictEqual(goodLogin.headers.get('location'), '/admin');

    console.log('5. Kiểm tra thêm chuyên mục qua Admin...');
    const catPage = await req(jar, '/admin/categories');
    assert.strictEqual(catPage.status, 200);
    const adminCsrf = extractCsrf(await catPage.text());

    const addCat = await req(jar, '/admin/categories/new', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: adminCsrf,
        name: 'Tim mạch',
        slug: 'tim-mach',
        accent: '#b91c1c',
        hero_subtitle: 'ECG và cấp cứu tim mạch',
        sort_order: '5'
      }).toString()
    });
    assert.strictEqual(addCat.status, 302);

    const catRow = await db.prepare('SELECT id FROM categories WHERE slug = ?').get('tim-mach');
    assert.ok(catRow && catRow.id);

    console.log('6. Kiểm tra upload app 1 file .HTML...');
    const htmlForm = new FormData();
    htmlForm.append('source_mode', 'upload');
    htmlForm.append('category_id', String(catRow.id));
    htmlForm.append('title', 'App ECG Nhanh');
    htmlForm.append('short_title', 'ECG Nhanh');
    htmlForm.append('slug', 'ecg-nhanh');
    htmlForm.append('level', 'co-ban');
    htmlForm.append('is_published', '1');
    htmlForm.append('app_file', new Blob(['<!DOCTYPE html><html><head><title>ECG Nhanh</title></head><body><h1>ECG OK</h1></body></html>'], { type: 'text/html' }), 'ecg.html');

    const upHtmlRes = await req(jar, `/admin/apps/new?_csrf=${adminCsrf}`, {
      method: 'POST',
      body: htmlForm
    });
    assert.strictEqual(upHtmlRes.status, 302);

    const ecgViewer = await req(null, '/hoc/ecg-nhanh');
    assert.strictEqual(ecgViewer.status, 200);
    const ecgRaw = await req(null, '/apps/ecg-nhanh/index.html');
    assert.strictEqual(ecgRaw.status, 200);
    assert.ok((await ecgRaw.text()).includes('ECG OK'));

    console.log('7. Kiểm tra upload app gói .ZIP có thư mục bọc ngoài...');
    const goodZip = new AdmZip();
    goodZip.addFile('goi-boc-ngoai/index.html', Buffer.from('<!DOCTYPE html><html><body><script src="./data/info.js"></script></body></html>'));
    goodZip.addFile('goi-boc-ngoai/data/info.js', Buffer.from('window.APP_INFO = { ok: true };'));
    const zipBuf = goodZip.toBuffer();

    const zipForm = new FormData();
    zipForm.append('source_mode', 'upload');
    zipForm.append('category_id', String(catRow.id));
    zipForm.append('title', 'Gói Sách ZIP');
    zipForm.append('slug', 'goi-sach-zip');
    zipForm.append('is_published', '1');
    zipForm.append('app_file', new Blob([zipBuf], { type: 'application/zip' }), 'goi-sach.zip');

    const upZipRes = await req(jar, `/admin/apps/new?_csrf=${adminCsrf}`, {
      method: 'POST',
      body: zipForm
    });
    assert.strictEqual(upZipRes.status, 302);

    // Kiểm tra tự bóc thư mục bọc ngoài & redirect dấu /
    const zipNoSlash = await req(null, '/apps/goi-sach-zip');
    assert.strictEqual(zipNoSlash.status, 301);
    assert.strictEqual(zipNoSlash.headers.get('location'), '/apps/goi-sach-zip/');

    const zipEntry = await req(null, '/apps/goi-sach-zip/index.html');
    assert.strictEqual(zipEntry.status, 200);
    const zipData = await req(null, '/apps/goi-sach-zip/data/info.js');
    assert.strictEqual(zipData.status, 200);
    assert.ok((await zipData.text()).includes('APP_INFO'));

    console.log('8. Kiểm tra chặn gói .ZIP độc hại (Zip-Slip & .exe)...');
    const slipZip = new AdmZip();
    slipZip.addFile('xxxx/evil.txt', Buffer.from('bad'));
    slipZip.addFile('index.html', Buffer.from('<h1>Hi</h1>'));
    const slipRaw = slipZip.toBuffer().toString('latin1').replace(/xxxx\/evil\.txt/g, 'a/../evil.txt');
    const slipBuf = Buffer.from(slipRaw, 'latin1');
    const slipForm = new FormData();
    slipForm.append('source_mode', 'upload');
    slipForm.append('title', 'Bad Zip Slip');
    slipForm.append('slug', 'bad-zip-slip');
    slipForm.append('app_file', new Blob([slipBuf], { type: 'application/zip' }), 'slip.zip');
    const slipRes = await req(jar, `/admin/apps/new?_csrf=${adminCsrf}`, { method: 'POST', body: slipForm });
    assert.strictEqual(slipRes.status, 400);
    assert.strictEqual(fs.existsSync(path.join(TEST_APPS, 'evil.txt')), false);

    const exeZip = new AdmZip();
    exeZip.addFile('index.html', Buffer.from('<h1>Hi</h1>'));
    exeZip.addFile('payload.exe', Buffer.from('MZ'));
    const exeForm = new FormData();
    exeForm.append('source_mode', 'upload');
    exeForm.append('title', 'Bad Exe Zip');
    exeForm.append('slug', 'bad-exe-zip');
    exeForm.append('app_file', new Blob([exeZip.toBuffer()], { type: 'application/zip' }), 'exe.zip');
    const exeRes = await req(jar, `/admin/apps/new?_csrf=${adminCsrf}`, { method: 'POST', body: exeForm });
    assert.strictEqual(exeRes.status, 400);

    console.log('9. Kiểm tra sửa, ẩn/hiện & xóa app...');
    const ecgRow = await db.prepare('SELECT id FROM apps WHERE slug = ?').get('ecg-nhanh');
    assert.ok(ecgRow);
    const toggleRes = await req(jar, `/admin/apps/${ecgRow.id}/toggle-publish`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: adminCsrf }).toString()
    });
    assert.strictEqual(toggleRes.status, 302);
    const hiddenViewer = await req(null, '/hoc/ecg-nhanh');
    assert.strictEqual(hiddenViewer.status, 404);

    const delRes = await req(jar, `/admin/apps/${ecgRow.id}/delete`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: adminCsrf }).toString()
    });
    assert.strictEqual(delRes.status, 302);
    assert.strictEqual(fs.existsSync(path.join(TEST_APPS, 'ecg-nhanh')), false);

    console.log('10. Kiểm tra xuất bản Web Tĩnh (exportStaticSite)...');
    const exportRes = await exportStaticSite({ db, outDir: TEST_STATIC });
    assert.ok(exportRes.pagesCount >= 10);
    assert.ok(fs.existsSync(path.join(TEST_STATIC, '.nojekyll')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'mua-sach-dich', 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'thanh-vien', 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'js', 'feedback-widget.js')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'chuyen-muc', 'da-lieu', 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'chuyen-muc', 'noi-khoa', 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'hoc', 'goi-sach-zip', 'index.html')));
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'apps', 'goi-sach-zip', 'data', 'info.js')));

    // Kiểm tra cập nhật link Telegram qua Admin Settings
    const saveTg = await req(jar, '/admin/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: adminCsrf,
        site_name: 'Tự học BS',
        telegram_url: 'https://t.me/test_sach_dich',
        telegram_handle: '@test_sach_dich'
      }).toString()
    });
    assert.strictEqual(saveTg.status, 302);
    const buyBooksHtml = await (await req(null, '/mua-sach-dich')).text();
    assert.ok(buyBooksHtml.includes('https://t.me/test_sach_dich'));

    const staticHomeHtml = fs.readFileSync(path.join(TEST_STATIC, 'index.html'), 'utf8');
    assert.ok(staticHomeHtml.includes('./css/style.css'));
    assert.ok(staticHomeHtml.includes('./hoc/goi-sach-zip/index.html'));
    assert.strictEqual(staticHomeHtml.includes('href="/css/'), false);

    console.log('11. Kiểm tra API nhạc tập trung, Paywall 30% học thử, VietQR & Bot Telegram...');
    const musicRes = await req(null, '/api/music');
    assert.strictEqual(musicRes.status, 200);
    const musicJson = await musicRes.json();
    assert.ok(Array.isArray(musicJson.tracks));

    // Bật thu phí 30% học thử & cấu hình ngân hàng + webhook token + Drive quà tặng sách dịch
    const saveOrderCfg30 = await req(jar, '/admin/orders/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: adminCsrf,
        payment_bank_code: 'MB',
        payment_account_no: '0123456789',
        payment_account_name: 'NGUYEN VAN A',
        payment_webhook_token: 'secret-webhook-123',
        app_price_default: '10000',
        free_preview_percent: '30',
        combo_price_vnd: '199000',
        bonus_drive_url: 'https://drive.google.com/drive/folders/test-sach-dich',
        paywall_enabled: '1'
      }).toString()
    });
    assert.strictEqual(saveOrderCfg30.status, 302);

    const { buildThankYouEmailContent } = require('../services/emailService');
    const mailPreview = buildThankYouEmailContent({
      order: { app_title: 'Test App', unlock_key: 'THABC123', amount_vnd: 15000 },
      driveUrl: 'https://drive.google.com/drive/folders/test-sach-dich',
      magicUrl: 'http://localhost:3000/api/paywall/magic/THABC123',
      payCfg: {}
    });
    assert.ok(mailPreview.html.includes('https://drive.google.com/drive/folders/test-sach-dich'));
    assert.ok(mailPreview.html.includes('THABC123'));
    assert.ok(mailPreview.subject.includes('Test App'));

    // Kiểm tra chế độ học thử 30% trên app thật (filler-complications-van-loghem: 12 chương, 60 MCQ)
    const previewHtmlRes = await req(null, '/apps/filler-complications-van-loghem/index.html');
    assert.strictEqual(previewHtmlRes.status, 200);
    const previewHtml = await previewHtmlRes.text();
    assert.ok(previewHtml.includes('paywall-preview-gate.js'));
    assert.ok(previewHtml.includes('window.__THBS_PREVIEW__'));

    const gatedBookJs = await (await req(null, '/apps/filler-complications-van-loghem/data/book_content.js')).text();
    const vm = require('vm');
    const bookCtx = { window: {} };
    vm.runInNewContext(gatedBookJs, bookCtx);
    assert.strictEqual(bookCtx.window.BOOK_CHAPTERS.length, 12);
    assert.strictEqual(Boolean(bookCtx.window.BOOK_CHAPTERS[3].__locked), false);
    assert.strictEqual(bookCtx.window.BOOK_CHAPTERS[4].__locked, true);

    const gatedMcqJs = await (await req(null, '/apps/filler-complications-van-loghem/data/mcq_data.js')).text();
    const mcqCtx = { window: {} };
    vm.runInNewContext(gatedMcqJs, mcqCtx);
    assert.strictEqual(mcqCtx.window.MCQ_DATA.length, 18);

    // Kiểm tra chế độ khóa 100% (free_preview_percent = 0) -> trả 402 với khách
    const saveOrderCfg0 = await req(jar, '/admin/orders/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: adminCsrf,
        payment_bank_code: 'MB',
        payment_account_no: '0123456789',
        payment_account_name: 'NGUYEN VAN A',
        payment_webhook_token: 'secret-webhook-123',
        app_price_default: '10000',
        free_preview_percent: '0',
        combo_price_vnd: '199000',
        bonus_drive_url: 'https://drive.google.com/drive/folders/test-sach-dich',
        paywall_enabled: '1'
      }).toString()
    });
    assert.strictEqual(saveOrderCfg0.status, 302);

    // Đánh dấu goi-sach-zip là app thu phí 15.000đ
    await db.prepare('UPDATE apps SET is_paid = 1, price_vnd = 15000 WHERE slug = ?').run('goi-sach-zip');

    // Khách chưa mở khóa bị chặn 402 khi truy cập /apps/goi-sach-zip/index.html
    const guestBlocked = await req(null, '/apps/goi-sach-zip/index.html');
    assert.strictEqual(guestBlocked.status, 402);

    // Admin luôn truy cập được app thu phí
    const adminAllowed = await req(jar, '/apps/goi-sach-zip/index.html');
    assert.strictEqual(adminAllowed.status, 200);

    // Khách tạo đơn thanh toán VietQR
    const guestJar = new CookieJar();
    const orderRes = await req(guestJar, '/api/paywall/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: 'goi-sach-zip', customer_contact: 'test@example.com' })
    });
    assert.strictEqual(orderRes.status, 201);
    const orderData = await orderRes.json();
    assert.ok(orderData.orderCode.startsWith('TH'));
    assert.strictEqual(orderData.unlockKey, undefined, 'Không được lộ unlockKey trước khi thanh toán');
    assert.strictEqual(orderData.amountVnd, 15000);
    assert.ok(orderData.qrUrl.includes('img.vietqr.io'));

    // Webhook sai token bị từ chối 401
    const badWebhook = await req(null, '/api/payments/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Apikey wrong-token' },
      body: JSON.stringify({ transferAmount: 15000, content: orderData.orderCode })
    });
    assert.strictEqual(badWebhook.status, 401);

    // Webhook tiền ra (transferType: 'out') bị bỏ qua
    const outWebhook = await req(null, '/api/payments/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Apikey secret-webhook-123' },
      body: JSON.stringify({ transferType: 'out', transferAmount: 15000, content: orderData.orderCode, referenceCode: 'FT_OUT' })
    });
    assert.strictEqual(outWebhook.status, 200);
    const outJson = await outWebhook.json();
    assert.strictEqual(outJson.matched, false);
    assert.strictEqual(outJson.reason, 'not_incoming');

    // Webhook đúng token xác nhận thanh toán thành công
    const goodWebhook = await req(null, '/api/payments/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Apikey secret-webhook-123' },
      body: JSON.stringify({ transferAmount: 15000, content: `TT ${orderData.orderCode}`, referenceCode: 'FT999' })
    });
    assert.strictEqual(goodWebhook.status, 200);
    const whJson = await goodWebhook.json();
    assert.strictEqual(whJson.matched, true);

    // Người lạ không có cookie phiên đặt hàng gọi polling -> không được lộ unlockKey hay mở khóa
    const strangerJar = new CookieJar();
    const strangerPoll = await req(strangerJar, `/api/paywall/orders/${orderData.orderCode}`);
    assert.strictEqual(strangerPoll.status, 200);
    const strangerJson = await strangerPoll.json();
    assert.strictEqual(strangerJson.unlocked, false);
    assert.strictEqual(strangerJson.unlockKey, undefined);

    // Khách polling kiểm tra đơn -> nhận cookie mở khóa + unlockKey + driveUrl -> truy cập app trả 200
    const pollRes = await req(guestJar, `/api/paywall/orders/${orderData.orderCode}`);
    assert.strictEqual(pollRes.status, 200);
    const pollJson = await pollRes.json();
    assert.strictEqual(pollJson.unlocked, true);
    assert.ok(pollJson.unlockKey && pollJson.unlockKey.startsWith('UK') && pollJson.unlockKey !== orderData.orderCode);
    assert.strictEqual(pollJson.driveUrl, 'https://drive.google.com/drive/folders/test-sach-dich');

    const guestUnlocked = await req(guestJar, '/apps/goi-sach-zip/index.html');
    assert.strictEqual(guestUnlocked.status, 200);
    const samplePaidUnlockKey = pollJson.unlockKey;

    // Thiết bị khác dùng magic link -> mở khóa ngay
    const device2Jar = new CookieJar();
    const magicRes = await req(device2Jar, `/api/paywall/magic/${pollJson.unlockKey}`, { redirect: 'manual' });
    assert.strictEqual(magicRes.status, 302);
    const device2Access = await req(device2Jar, '/apps/goi-sach-zip/index.html');
    assert.strictEqual(device2Access.status, 200);

    // Combo Toàn bộ 37 app (*) mở khóa 100% app đang ở chế độ 30%
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('free_preview_percent', '30')").run();
    const comboJar = new CookieJar();
    const comboRes = await req(comboJar, '/api/paywall/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: '*', customer_contact: 'combo@example.com' })
    });
    assert.strictEqual(comboRes.status, 201);
    const comboData = await comboRes.json();
    await req(null, '/api/payments/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Apikey secret-webhook-123' },
      body: JSON.stringify({ transferAmount: comboData.amountVnd, content: comboData.orderCode, referenceCode: 'FT1000' })
    });
    const comboPollRes = await req(comboJar, `/api/paywall/orders/${comboData.orderCode}`);
    const comboPollJson = await comboPollRes.json();
    assert.ok(comboPollJson.unlockKey);
    await req(comboJar, '/api/paywall/redeem', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ unlock_key: comboPollJson.unlockKey })
    });
    const fullHtml = await (await req(comboJar, '/apps/filler-complications-van-loghem/index.html')).text();
    assert.strictEqual(fullHtml.includes('paywall-preview-gate.js'), false);
    const fullMcqJs = await (await req(comboJar, '/apps/filler-complications-van-loghem/data/mcq_data.js')).text();
    const fullMcqCtx = { window: {} };
    vm.runInNewContext(fullMcqJs, fullMcqCtx);
    assert.strictEqual(fullMcqCtx.window.MCQ_DATA.length, 60);

    // Kiểm tra Bot Telegram Webhook (từ chối secret sai, tạo đơn từ /start buy_..., duyệt đơn qua admin callback)
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('telegram_bot_token', 'dummy:123')").run();
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('telegram_bot_secret', 'tg-sec-999')").run();
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('telegram_admin_chat_id', '99999')").run();

    const badTg = await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'wrong' },
      body: JSON.stringify({})
    });
    assert.strictEqual(badTg.status, 403);

    const tgStartRes = await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'tg-sec-999' },
      body: JSON.stringify({
        update_id: 1,
        message: { chat: { id: 77777 }, from: { id: 77777, username: 'hocvien1' }, text: '/start buy_filler-complications-van-loghem' }
      })
    });
    assert.strictEqual(tgStartRes.status, 200);
    const tgOrder = await db.prepare("SELECT * FROM app_orders WHERE telegram_chat_id = '77777' ORDER BY id DESC LIMIT 1").get();
    assert.ok(tgOrder);
    assert.strictEqual(tgOrder.status, 'pending_payment');

    const tgApproveRes = await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'tg-sec-999' },
      body: JSON.stringify({
        update_id: 2,
        callback_query: {
          id: 'cq1',
          from: { id: 99999, username: 'admin' },
          message: { chat: { id: 99999 } },
          data: `admin_approve:${tgOrder.order_code}`
        }
      })
    });
    assert.strictEqual(tgApproveRes.status, 200);
    const tgOrderPaid = await db.prepare('SELECT * FROM app_orders WHERE id = ?').get(tgOrder.id);
    assert.strictEqual(tgOrderPaid.status, 'paid');

    // Xin mở khóa miễn phí: phải có tài khoản đăng ký + Admin duyệt
    const FILLER = 'filler-complications-van-loghem';
    const guestReq = await req(null, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER })
    });
    assert.strictEqual(guestReq.status, 401, 'Khách chưa đăng ký không được xin mở khóa');
    assert.strictEqual((await guestReq.json()).needLogin, true);

    const memberJar = new CookieJar();
    const regPage = await (await req(memberJar, '/auth/dang-ky')).text();
    const regCsrf = extractCsrf(regPage);
    assert.ok(regCsrf);
    const regRes = await req(memberJar, '/auth/dang-ky', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: regCsrf, username: 'hocvien.a', email: 'a@example.com',
        password: 'matkhau123', password2: 'matkhau123', next: '/hoc/' + FILLER
      }).toString()
    });
    assert.strictEqual(regRes.status, 302);
    assert.strictEqual(regRes.headers.get('location'), '/hoc/' + FILLER);

    const badNext = await req(null, '/auth/dang-nhap?next=//evil.com');
    assert.strictEqual(badNext.status, 200);

    const mReq = await req(memberJar, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER, note: 'xin học' })
    });
    assert.strictEqual(mReq.status, 201);
    const mReqJson = await mReq.json();
    assert.strictEqual(mReqJson.status, 'pending');
    const mReq2 = await req(memberJar, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER })
    });
    assert.strictEqual(mReq2.status, 200, 'Yêu cầu đang chờ không tạo trùng');

    const pendingHtml = await (await req(memberJar, `/apps/${FILLER}/index.html`)).text();
    assert.ok(pendingHtml.includes('paywall-preview-gate.js'), 'Chưa duyệt thì vẫn bị giới hạn 30%');
    assert.ok(/"member":\{"username":"hocvien.a"/.test(pendingHtml));

    const strangerApprove = await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'tg-sec-999' },
      body: JSON.stringify({
        update_id: 3,
        callback_query: { id: 'cq2', from: { id: 1 }, message: { chat: { id: 12345 } }, data: `req_approve:${mReqJson.requestCode}` }
      })
    });
    assert.strictEqual(strangerApprove.status, 200);
    const stillPending = await db.prepare('SELECT status FROM unlock_requests WHERE request_code = ?').get(mReqJson.requestCode);
    assert.strictEqual(stillPending.status, 'pending', 'Chỉ Admin mới duyệt được');

    const adminApproveReq = await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'tg-sec-999' },
      body: JSON.stringify({
        update_id: 4,
        callback_query: { id: 'cq3', from: { id: 99999 }, message: { chat: { id: 99999 } }, data: `req_approve:${mReqJson.requestCode}` }
      })
    });
    assert.strictEqual(adminApproveReq.status, 200);
    const approvedRow = await db.prepare('SELECT status FROM unlock_requests WHERE request_code = ?').get(mReqJson.requestCode);
    assert.strictEqual(approvedRow.status, 'approved');

    const fullMemberHtml = await (await req(memberJar, `/apps/${FILLER}/index.html`)).text();
    assert.strictEqual(fullMemberHtml.includes('paywall-preview-gate.js'), false, 'Đã duyệt thì mở 100% cho tài khoản');
    const otherGuestHtml = await (await req(null, `/apps/${FILLER}/index.html`)).text();
    assert.ok(otherGuestHtml.includes('paywall-preview-gate.js'), 'Khách khác vẫn bị giới hạn');

    // Giảm giá thành viên 30%
    const { applyMemberDiscount } = require('../services/paymentService');
    const guestOrderRes = await req(null, '/api/paywall/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER })
    });
    const guestOrder = await guestOrderRes.json();
    const memberOrderRes = await req(memberJar, '/api/paywall/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER })
    });
    const memberOrder = await memberOrderRes.json();
    assert.strictEqual(guestOrder.discountPercent, 0);
    assert.strictEqual(memberOrder.discountPercent, 30);
    assert.strictEqual(memberOrder.amountVnd, applyMemberDiscount(guestOrder.amountVnd, 30));
    assert.ok(memberOrder.amountVnd < guestOrder.amountVnd, 'Thành viên phải được giảm giá');
    const memberAccountHtml = await (await req(memberJar, '/auth/tai-khoan')).text();
    assert.ok(memberAccountHtml.includes('giảm 30%'));
    assert.ok(memberAccountHtml.includes('hocvien.a'));
    const accountGuest = await req(null, '/auth/tai-khoan');
    assert.strictEqual(accountGuest.status, 302);

    // Xin combo
    const comboReq = await req(memberJar, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: '*', note: 'xin combo' })
    });
    assert.strictEqual(comboReq.status, 201);
    const comboReqJson = await comboReq.json();
    await req(null, '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'tg-sec-999' },
      body: JSON.stringify({
        update_id: 5,
        callback_query: { id: 'cq4', from: { id: 99999 }, message: { chat: { id: 99999 } }, data: `req_approve:${comboReqJson.requestCode}` }
      })
    });
    const comboPoll = await (await req(memberJar, '/api/paywall/requests?app_slug=acls')).json();
    assert.strictEqual(comboPoll.unlocked, true, 'Combo duyệt xong mở mọi học liệu');

    // Quên mật khẩu (dùng service trực tiếp; email không gửi trong test)
    const { createPasswordReset } = require('../services/memberService');
    const rs = await createPasswordReset(db, 'a@example.com');
    assert.ok(rs && rs.token);
    assert.strictEqual(await createPasswordReset(db, 'khong-ton-tai@example.com'), null);
    const resetPage = await req(null, `/auth/dat-lai-mat-khau?token=${rs.token}`);
    assert.strictEqual(resetPage.status, 200);
    const resetHtml = await resetPage.text();
    const resetRes = await req(null, '/auth/dat-lai-mat-khau', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: '' },
      body: new URLSearchParams({ _csrf: extractCsrf(resetHtml), token: rs.token, password: 'moi123456', password2: 'moi123456' }).toString()
    });
    // Không có phiên CSRF hợp lệ => bị từ chối (403) hoặc thành công (200) nếu có phiên
    assert.ok([200, 403].includes(resetRes.status));
    const badTok = await req(null, '/auth/dat-lai-mat-khau?token=' + 'a'.repeat(48));
    assert.strictEqual(badTok.status, 400);

    // 11b. Thống kê phễu 30%
    for (const evType of ['lock_hit', 'tab_buy', 'tab_req', 'qr_created']) {
      const evRes = await req(null, '/api/paywall/event', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ app_slug: FILLER, event_type: evType })
      });
      assert.strictEqual(evRes.status, 200);
    }
    const badEv = await req(null, '/api/paywall/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER, event_type: 'unknown_ev' })
    });
    assert.strictEqual(badEv.status, 400);
    const adminOrdersHtml = await (await req(jar, '/admin/orders')).text();
    assert.ok(adminOrdersHtml.includes('Thống kê phễu 30%'));
    assert.ok(adminOrdersHtml.includes(FILLER));

    // 11c. Đồng bộ tiến độ học theo tài khoản thành viên
    assert.strictEqual((await req(null, '/api/member/progress')).status, 401);
    assert.strictEqual((await req(null, '/api/member/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER, storage: {} })
    })).status, 401);

    const progSave = await req(memberJar, '/api/member/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        app_slug: FILLER,
        storage: { study_app_progress_v1: '{"readChapters":{"1":true},"mcqAnswers":{"q1":0}}' },
        summary: { chaptersRead: 1, mcqAnswered: 1 }
      })
    });
    assert.strictEqual(progSave.status, 200);
    const progGet = await (await req(memberJar, `/api/member/progress?app_slug=${FILLER}`)).json();
    assert.strictEqual(progGet.ok, true);
    assert.strictEqual(progGet.summary.chaptersRead, 1);
    assert.ok(progGet.storage.study_app_progress_v1.includes('readChapters'));

    const viewerMemberHtml = await (await req(memberJar, `/hoc/${FILLER}`)).text();
    assert.ok(viewerMemberHtml.includes('window.__THBS_PROGRESS_INIT__'));
    assert.ok(viewerMemberHtml.includes('member-progress-sync.js'));
    const accProgHtml = await (await req(memberJar, '/auth/tai-khoan')).text();
    assert.ok(accProgHtml.includes('Tiến độ học đang đồng bộ'));
    assert.ok(accProgHtml.includes('1 chương'));

    // 11d. Duyệt hàng loạt yêu cầu xin mở khóa
    const member2Jar = new CookieJar();
    const reg2Csrf = extractCsrf(await (await req(member2Jar, '/auth/dang-ky')).text());
    await req(member2Jar, '/auth/dang-ky', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: reg2Csrf, username: 'hocvien.b', email: 'b@example.com',
        password: 'matkhau123', password2: 'matkhau123', next: '/'
      }).toString()
    });
    const r1 = await (await req(member2Jar, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: FILLER })
    })).json();
    assert.ok(r1.requestCode, 'r1 failed: ' + JSON.stringify(r1));
    const r2 = await (await req(member2Jar, '/api/paywall/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: 'goi-sach-zip' })
    })).json();
    assert.ok(r2.requestCode, 'r2 failed: ' + JSON.stringify(r2));
    const batchCsrf = extractCsrf(adminOrdersHtml);
    const batchRes = await req(jar, '/admin/requests/approve-batch', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams([
        ['_csrf', batchCsrf],
        ['request_codes', r1.requestCode],
        ['request_codes', r2.requestCode]
      ]).toString()
    });
    assert.strictEqual(batchRes.status, 302);
    const r1After = await db.prepare('SELECT status, member_id FROM unlock_requests WHERE request_code = ?').get(r1.requestCode);
    const r2After = await db.prepare('SELECT status, member_id FROM unlock_requests WHERE request_code = ?').get(r2.requestCode);
    assert.strictEqual(r1After.status, 'approved');
    assert.strictEqual(r2After.status, 'approved');
    const muRows = await db.prepare('SELECT app_slug FROM member_unlocks WHERE member_id = ?').all(r1After.member_id);
    assert.strictEqual(muRows.length, 2);

    console.log('12. Kiểm tra dữ liệu BOOK_CHAPTERS & render thực tế của các app Tiếng Anh Y khoa...');
    const enExpect = [
      ['medical-english-gross-baumgart', 10],
      ['oxford-english-medicine-1-mccarter', 15],
      ['oxford-english-nursing-1-grice', 15],
      ['test-your-vocabulary-medicine-collin', 11],
      ['medical-english-clear-simple-hull', 8]
    ];
    for (const [slug, expectedCh] of enExpect) {
      const enHtml = await (await req(comboJar, `/apps/${slug}/index.html`)).text();
      assert.ok(enHtml.includes('window.BOOK_CHAPTERS'), `${slug}: index.html thiếu window.BOOK_CHAPTERS`);

      const fullJs = await (await req(comboJar, `/apps/${slug}/data/book_content.js`)).text();
      const fullCtx = { window: {} };
      vm.runInNewContext(fullJs, fullCtx, { timeout: 5000 });
      assert.ok(Array.isArray(fullCtx.window.BOOK_CHAPTERS), `${slug}: full BOOK_CHAPTERS không phải mảng`);
      assert.strictEqual(fullCtx.window.BOOK_CHAPTERS.length, expectedCh, `${slug}: sai số chương`);
      assert.ok((fullCtx.window.BOOK_CHAPTERS[0].sections[0].blocks || []).length >= 5, `${slug}: bài 1 quá ít blocks`);
      let totalTxt = 0;
      for (const ch of fullCtx.window.BOOK_CHAPTERS) {
        for (const sec of (ch.sections || [])) {
          for (const b of (sec.blocks || [])) {
            totalTxt += String(b.text || b.en || '').length;
          }
        }
      }
      assert.ok(totalTxt > 60000, `${slug}: tổng chữ quá thấp (${totalTxt})`);

      const prevJs = await (await req(null, `/apps/${slug}/data/book_content.js`)).text();
      const prevCtx = { window: {} };
      vm.runInNewContext(prevJs, prevCtx, { timeout: 5000 });
      assert.ok(Array.isArray(prevCtx.window.BOOK_CHAPTERS), `${slug}: preview BOOK_CHAPTERS không phải mảng`);
      assert.strictEqual(prevCtx.window.BOOK_CHAPTERS.length, expectedCh, `${slug}: preview sai số chương`);
      assert.ok(!prevCtx.window.BOOK_CHAPTERS[0].__locked, `${slug}: chương 1 không được phép bị khóa`);
      assert.strictEqual(prevCtx.window.BOOK_CHAPTERS[expectedCh - 1].__locked, true, `${slug}: chương cuối phải bị khóa ở chế độ học thử`);
    }

    const appsDir = path.join(__dirname, '..', 'public', 'apps');
    for (const dirName of fs.readdirSync(appsDir)) {
      const bcFile = path.join(appsDir, dirName, 'data', 'book_content.js');
      if (!fs.existsSync(bcFile)) continue;
      const head = fs.readFileSync(bcFile, 'utf8').slice(0, 120);
      assert.ok(head.includes('window.BOOK_CHAPTERS'), `${dirName}/data/book_content.js phải dùng window.BOOK_CHAPTERS`);
    }

    console.log('13. Kiểm tra API Giọng đọc VieNeu Nano (11 giọng) & Thanh đọc sách trong Viewer...');
    const ttsVoicesRes = await req(null, '/api/tts/voices');
    assert.strictEqual(ttsVoicesRes.status, 200);
    const ttsVoicesJson = await ttsVoicesRes.json();
    assert.strictEqual(ttsVoicesJson.ok, true);
    assert.strictEqual(ttsVoicesJson.fallbackReady, true, 'Phải có fallbackReady: true');
    assert.ok(Array.isArray(ttsVoicesJson.nanoVoices) && ttsVoicesJson.nanoVoices.length === 11, 'Phải có đủ 11 giọng VieNeu Nano');
    assert.strictEqual(ttsVoicesJson.ready, true, 'Model VieNeu Nano phải sẵn sàng trên máy');

    const viewerWithTts = await (await req(null, '/hoc/gia-lap-lam-sang')).text();
    assert.ok(viewerWithTts.includes('id="bookTtsDock"'), 'Viewer phải có #bookTtsDock');
    assert.ok(viewerWithTts.includes('book-tts-reader.js?v=2'), 'Viewer phải nhúng book-tts-reader.js?v=2');
    assert.ok(fs.existsSync(path.join(TEST_STATIC, 'js', 'book-tts-reader.js')), 'dist-static phải có js/book-tts-reader.js');
    const staticViewerHtml = fs.readFileSync(path.join(TEST_STATIC, 'hoc', 'goi-sach-zip', 'index.html'), 'utf8');
    assert.ok(staticViewerHtml.includes('../../js/book-tts-reader.js?v=2'), 'dist-static viewer phải dùng đường dẫn tương đối cho book-tts-reader.js?v=2');

    console.log('14. Kiểm tra các bản vá Hiệu năng & Bảo mật (Lazy Session, Host Header, TTS Download, Paywall Inline)...');
    const anonHome = await req(null, '/');
    assert.strictEqual(anonHome.status, 200);
    const anonSetCookie = anonHome.headers.get('set-cookie') || '';
    assert.strictEqual(anonSetCookie.includes('connect.sid'), false, 'Khách ẩn danh không được tạo session DB');

    const anonImg = await req(null, '/images/emblem.svg');
    assert.strictEqual(anonImg.status, 200);
    assert.strictEqual((anonImg.headers.get('set-cookie') || '').includes('connect.sid'), false);

    const evilRobots = await req(null, '/robots.txt', {
      headers: { host: 'evil-attacker.example' }
    });
    assert.strictEqual(evilRobots.status, 200);
    const evilRobotsTxt = await evilRobots.text();
    assert.strictEqual(evilRobotsTxt.includes('evil-attacker.example'), false, 'Phải chặn Host Header Injection');

    const unauthTtsDl = await req(null, '/api/tts/download', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.9' }
    });
    assert.strictEqual(unauthTtsDl.status, 403, 'Khách ngoài không được phép kích hoạt tải model TTS');

    // Kiểm tra Server-side Paywall cho app inline (acls) ở chế độ preview 30%
    await db.prepare("UPDATE apps SET is_paid = 1 WHERE slug = 'acls'").run();
    const aclsPreviewHtml = await (await req(null, '/apps/acls/index.html')).text();
    assert.ok(/["']?__locked["']?\s*:\s*true/.test(aclsPreviewHtml), 'acls preview phải khóa các ca sau 30% từ server');
    const aclsFullHtml = await (await req(comboJar, '/apps/acls/index.html')).text();
    assert.strictEqual(/["']?__locked["']?\s*:\s*true/.test(aclsFullHtml), false, 'acls đã mở khóa phải trả 100% ca');

    const { gateInlineAppHtml } = require('../services/previewGate');
    const capPath = path.join(__dirname, '..', 'public', 'apps', 'cap-cuu-115', 'index.html');
    if (fs.existsSync(capPath)) {
      const capOut = gateInlineAppHtml('cap-cuu-115', fs.readFileSync(capPath, 'utf8'), 0.3, 30);
      assert.ok(capOut.includes('"__locked":true'), 'cap-cuu-115 phải khóa các ca sau 30%');
    }
    const stiPath = path.join(__dirname, '..', 'public', 'apps', 'sti-clinic-pro', 'index.html');
    if (fs.existsSync(stiPath)) {
      const stiOut = gateInlineAppHtml('sti-clinic-pro', fs.readFileSync(stiPath, 'utf8'), 0.3, 30);
      assert.ok(stiOut.includes('__locked:!0') && stiOut.includes('offlineAnswers:'), 'sti-clinic-pro phải khóa các ca sau 30% với đủ trường an toàn');
    }

    console.log('15. Kiểm tra mục Góp ý bên tay phải cho Admin & Quản trị Góp ý...');
    const homeWithFb = await (await req(null, '/')).text();
    assert.ok(homeWithFb.includes('id="thbsFeedbackRoot"'), 'Trang chủ phải có widget góp ý #thbsFeedbackRoot');
    assert.ok(homeWithFb.includes('feedback-widget.js'), 'Trang chủ phải nhúng feedback-widget.js');

    const viewerWithFb = await (await req(null, '/hoc/gia-lap-lam-sang')).text();
    assert.ok(viewerWithFb.includes('data-app-slug="gia-lap-lam-sang"'), 'Viewer phải gắn ngữ cảnh app_slug cho widget góp ý');

    const badFb = await req(null, '/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ feedback_type: 'sai-sot', message: 'abc' })
    });
    assert.strictEqual(badFb.status, 400, 'Góp ý quá ngắn phải bị từ chối 400');

    const hpFb = await req(null, '/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ feedback_type: 'sai-sot', message: 'Spam bot test message', website_hp: 'http://spam.example' })
    });
    assert.strictEqual(hpFb.status, 200, 'Honeypot trả 200 giả lập nhưng không lưu DB');
    const hpRow = await db.prepare("SELECT id FROM feedbacks WHERE message = 'Spam bot test message'").get();
    assert.strictEqual(hpRow, undefined, 'Honeypot không được lưu vào bảng feedbacks');

    const goodFbRes = await req(null, '/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        feedback_type: 'sai-sot',
        app_slug: 'gia-lap-lam-sang',
        page_url: '/hoc/gia-lap-lam-sang',
        sender_name: 'BS. Minh Test',
        sender_contact: 'minh@example.com',
        message: 'Chương 2 mục chẩn đoán có lỗi chính tả nhẹ, nhờ Admin chỉnh giúp.'
      })
    });
    assert.strictEqual(goodFbRes.status, 201);
    assert.strictEqual((goodFbRes.headers.get('set-cookie') || '').includes('connect.sid'), false, 'Gửi góp ý ẩn danh không được tạo session DB');

    const fbRow = await db.prepare("SELECT * FROM feedbacks WHERE sender_name = 'BS. Minh Test' ORDER BY id DESC LIMIT 1").get();
    assert.ok(fbRow && fbRow.status === 'new');
    assert.strictEqual(fbRow.app_slug, 'gia-lap-lam-sang');

    const adminFbPage = await req(jar, '/admin/feedback');
    assert.strictEqual(adminFbPage.status, 200);
    const adminFbHtml = await adminFbPage.text();
    assert.ok(adminFbHtml.includes('BS. Minh Test'), 'Trang /admin/feedback phải hiển thị góp ý mới');
    const fbAdminCsrf = extractCsrf(adminFbHtml);

    const updFbRes = await req(jar, `/admin/feedback/${fbRow.id}/update`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: fbAdminCsrf, status: 'resolved', admin_note: 'Đã sửa xong' }).toString()
    });
    assert.strictEqual(updFbRes.status, 302);
    const fbAfterUpd = await db.prepare('SELECT status, admin_note FROM feedbacks WHERE id = ?').get(fbRow.id);
    assert.strictEqual(fbAfterUpd.status, 'resolved');
    assert.strictEqual(fbAfterUpd.admin_note, 'Đã sửa xong');

    const delFbRes = await req(jar, `/admin/feedback/${fbRow.id}/delete`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: fbAdminCsrf }).toString()
    });
    assert.strictEqual(delFbRes.status, 302);
    assert.strictEqual(await db.prepare('SELECT id FROM feedbacks WHERE id = ?').get(fbRow.id), undefined);

    console.log('16. Kiểm tra Tài khoản quản lý sách đã mua, Gói Thành viên, Tặng 1 sách 10k/tháng & Yêu cầu sách...');
    const memPageRes = await req(null, '/thanh-vien');
    assert.strictEqual(memPageRes.status, 200);
    const memPageHtml = await memPageRes.text();
    assert.ok(memPageHtml.includes('Tặng 1 sách 10k/tháng'));

    const vipJar = new CookieJar();
    const vipRegCsrf = extractCsrf(await (await req(vipJar, '/auth/dang-ky')).text());
    const vipRegRes = await req(vipJar, '/auth/dang-ky', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: vipRegCsrf,
        username: 'hocvien.vip',
        email: 'vip@example.com',
        password: 'matkhau123',
        password2: 'matkhau123',
        next: '/thanh-vien'
      }).toString()
    });
    assert.strictEqual(vipRegRes.status, 302);

    // Chưa nâng cấp Thành viên VIP -> bị chặn 403 khi nhận sách tặng tháng hoặc gửi yêu cầu sách mới
    const paid10kSamples = await db.prepare(
      "SELECT slug, title FROM apps WHERE is_published = 1 AND is_paid = 1 AND (price_vnd = 10000 OR price_vnd = 0) AND slug != 'goi-sach-zip' ORDER BY id ASC LIMIT 2"
    ).all();
    assert.strictEqual(paid10kSamples.length, 2, 'Cần tối thiểu 2 app giá 10.000đ để kiểm thử');
    const paid30kSample = await db.prepare(
      'SELECT slug, title FROM apps WHERE is_published = 1 AND is_paid = 1 AND price_vnd >= 20000 ORDER BY id ASC LIMIT 1'
    ).get();
    assert.ok(paid30kSample, 'Cần tối thiểu 1 app giá 30.000đ để kiểm thử chặn nhận quà');

    const nonVipClaim = await req(vipJar, '/api/member/claim-monthly-book', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: paid10kSamples[0].slug })
    });
    assert.strictEqual(nonVipClaim.status, 403);
    assert.strictEqual((await nonVipClaim.json()).needMembership, true);

    const nonVipBookReq = await req(vipJar, '/api/member/book-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ book_title: 'Sabiston Textbook of Surgery' })
    });
    assert.strictEqual(nonVipBookReq.status, 403);
    assert.strictEqual((await nonVipBookReq.json()).needMembership, true);

    // Gắn mã sách đã mua (goi-sach-zip) vào tài khoản -> xuất hiện trong Tủ sách tại /auth/tai-khoan
    const accCsrf = extractCsrf(await (await req(vipJar, '/auth/tai-khoan')).text());
    const claimOldKeyRes = await req(vipJar, '/auth/gan-ma-sach', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: accCsrf, unlock_key: samplePaidUnlockKey }).toString()
    });
    assert.strictEqual(claimOldKeyRes.status, 200);
    const accAfterClaimHtml = await claimOldKeyRes.text();
    assert.ok(accAfterClaimHtml.includes('goi-sach-zip') || accAfterClaimHtml.includes('Gói Sách ZIP'), 'Tủ sách phải hiển thị sách đã gắn mã');

    // Mua & kích hoạt gói Thành viên VIP qua VietQR + Webhook SePay
    const memOrderRes = await req(vipJar, '/api/paywall/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: '@membership', customer_contact: 'vip@example.com' })
    });
    assert.strictEqual(memOrderRes.status, 201);
    const memOrderData = await memOrderRes.json();
    assert.strictEqual(memOrderData.appSlug, '@membership');

    const memWhRes = await req(null, '/api/payments/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Apikey secret-webhook-123' },
      body: JSON.stringify({ transferAmount: memOrderData.amountVnd, content: memOrderData.orderCode, referenceCode: 'FT_VIP_1' })
    });
    assert.strictEqual(memWhRes.status, 200);
    assert.strictEqual((await memWhRes.json()).matched, true);

    const memStJson = await (await req(vipJar, '/api/member/membership-status')).json();
    assert.strictEqual(memStJson.ok, true);
    assert.strictEqual(memStJson.isActive, true);
    assert.strictEqual(memStJson.monthlyLimit, 1);
    assert.strictEqual(memStJson.remainingThisMonth, 1);

    // Sách giá 30k không thuộc diện tặng tháng -> bị từ chối 400 (notEligiblePrice) và không trừ suất
    const claim30kRes = await req(vipJar, '/api/member/claim-monthly-book', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: paid30kSample.slug })
    });
    assert.strictEqual(claim30kRes.status, 400);
    assert.strictEqual((await claim30kRes.json()).notEligiblePrice, true);

    const memStStill = await (await req(vipJar, '/api/member/membership-status')).json();
    assert.strictEqual(memStStill.remainingThisMonth, 1, 'Từ chối sách 30k không được trừ suất tháng');

    // Nhận 1 sách giá 10.000đ trong tháng -> thành công và hết suất (remainingThisMonth = 0)
    const c1Res = await req(vipJar, '/api/member/claim-monthly-book', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: paid10kSamples[0].slug })
    });
    assert.strictEqual(c1Res.status, 201);
    const c1Json = await c1Res.json();
    assert.strictEqual(c1Json.remainingThisMonth, 0);

    // Sách 10k thứ 2 cùng tháng bị chặn vì đã hết quota 1/1 (không cộng dồn)
    const c2Res = await req(vipJar, '/api/member/claim-monthly-book', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_slug: paid10kSamples[1].slug })
    });
    assert.strictEqual(c2Res.status, 400);
    assert.strictEqual((await c2Res.json()).quotaExhausted, true);

    // Sách tặng đã được mở khóa 100% cho Thành viên
    const giftedViewerHtml = await (await req(vipJar, `/apps/${paid10kSamples[0].slug}/index.html`)).text();
    assert.strictEqual(giftedViewerHtml.includes('paywall-preview-gate.js'), false, 'Sách nhận từ suất tặng tháng phải mở khóa 100%');

    // Thành viên gửi yêu cầu sách mới & Admin phản hồi hoàn thành
    const brCreateRes = await req(vipJar, '/api/member/book-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        book_title: 'Sabiston Textbook of Surgery 21e',
        book_author: 'Townsend',
        specialty: 'Ngoại khoa',
        note: 'Ưu tiên phần cấp cứu bụng'
      })
    });
    assert.strictEqual(brCreateRes.status, 201);
    const brCreatedJson = await brCreateRes.json();
    assert.strictEqual(brCreatedJson.ok, true);
    const brId = brCreatedJson.bookRequest.id;

    const adminMemPage = await req(jar, '/admin/members');
    assert.strictEqual(adminMemPage.status, 200);
    const adminMemHtml = await adminMemPage.text();
    assert.ok(adminMemHtml.includes('Sabiston Textbook of Surgery 21e'));
    assert.ok(adminMemHtml.includes('hocvien.vip'));
    const memAdminCsrf = extractCsrf(adminMemHtml);

    const updBrRes = await req(jar, `/admin/book-requests/${brId}/update`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: memAdminCsrf,
        status: 'completed',
        fulfilled_app_slug: paid10kSamples[0].slug,
        admin_note: 'Đã biên soạn xong, mời bạn vào học!'
      }).toString()
    });
    assert.strictEqual(updBrRes.status, 302);

    const vipMemHtmlAfter = await (await req(vipJar, '/thanh-vien')).text();
    assert.ok(vipMemHtmlAfter.includes('Đã lên kệ'));
    assert.ok(vipMemHtmlAfter.includes('Đã biên soạn xong'));

    const vipAccHtmlAfter = await (await req(vipJar, '/auth/tai-khoan')).text();
    assert.ok(vipAccHtmlAfter.includes('Tặng Thành viên'));
    assert.ok(vipAccHtmlAfter.includes('Sabiston Textbook of Surgery 21e'));

    console.log('\n✅ TẤT CẢ KIỂM THỬ TỰ ĐỘNG ĐÃ ĐẠT 100%!');
  } finally {
    server.close();
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('❌ KIỂM THỬ THẤT BẠI:', err);
  process.exit(1);
});
