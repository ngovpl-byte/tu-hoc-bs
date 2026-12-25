'use strict';

require('../db/loadEnv');
const { initDb } = require('../db/database');
const { SPECIALTIES, STUDY_APPS } = require('../db/seedCatalog');

async function main() {
  const db = await initDb();

  // Xóa các chuyên mục & app mẫu cũ nếu còn sót từ bản khởi tạo đầu tiên
  const legacySlugs = ['mau-cap-cuu-phan-ve'];
  for (const s of legacySlugs) {
    await db.prepare('DELETE FROM apps WHERE slug = ?').run(s);
  }
  const legacyCats = ['noi-khoa', 'da-lieu', 'ky-nang-lam-sang'];
  for (const cs of legacyCats) {
    const cat = await db.prepare('SELECT id FROM categories WHERE slug = ?').get(cs);
    if (cat) {
      const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE category_id = ?').get(cat.id);
      if (!cnt || Number(cnt.cnt) === 0) {
        await db.prepare('DELETE FROM categories WHERE id = ?').run(cat.id);
      }
    }
  }

  // Upsert các chuyên ngành theo SPECIALTIES
  const catIdBySlug = {};
  for (const c of SPECIALTIES) {
    const existing = await db.prepare('SELECT id FROM categories WHERE slug = ?').get(c.slug);
    if (existing) {
      await db.prepare(
        'UPDATE categories SET name = ?, description = ?, accent = ?, hero_subtitle = ?, sort_order = ? WHERE id = ?'
      ).run(c.name, c.description, c.accent, c.hero_subtitle, c.sort_order, existing.id);
      catIdBySlug[c.slug] = existing.id;
    } else {
      await db.prepare(
        'INSERT INTO categories (name, slug, description, accent, hero_subtitle, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(c.name, c.slug, c.description, c.accent, c.hero_subtitle, c.sort_order);
      const inserted = await db.prepare('SELECT id FROM categories WHERE slug = ?').get(c.slug);
      catIdBySlug[c.slug] = inserted.id;
    }
  }

  // Upsert 37 app học sách
  for (const a of STUDY_APPS) {
    const catId = catIdBySlug[a.category_slug] || null;
    const existing = await db.prepare('SELECT id FROM apps WHERE slug = ?').get(a.slug);
    if (existing) {
      await db.prepare(`
        UPDATE apps SET
          title = ?, short_title = ?, subtitle = ?, category_id = ?, badge = ?, accent = ?,
          level = ?, stats = ?, description = ?, highlights_json = ?, keywords = ?,
          entry_file = 'index.html', app_type = ?, is_paid = 1, price_vnd = ?, is_featured = ?, is_published = 1,
          sort_order = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        a.title, a.short_title, a.subtitle, catId, a.badge, a.accent,
        a.level, a.stats, a.description, JSON.stringify(a.highlights || []), a.keywords,
        a.app_type || 'zip', a.price_vnd || 10000, a.is_featured ? 1 : 0, a.sort_order, existing.id
      );
    } else {
      await db.prepare(`
        INSERT INTO apps (
          slug, title, short_title, subtitle, category_id, badge, accent, level,
          stats, description, highlights_json, keywords, entry_file, app_type,
          external_url, file_size, file_count, is_featured, is_published, is_paid, price_vnd, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'index.html', ?, '', 0, 1, ?, 1, 1, ?, ?)
      `).run(
        a.slug, a.title, a.short_title, a.subtitle, catId, a.badge, a.accent, a.level,
        a.stats, a.description, JSON.stringify(a.highlights || []), a.keywords,
        a.app_type || 'zip', a.is_featured ? 1 : 0, a.price_vnd || 10000, a.sort_order
      );
    }
  }

  // Xóa các chuyên mục không còn trong SPECIALTIES (khi không còn app nào trỏ tới)
  const validCatSlugs = new Set(SPECIALTIES.map((c) => c.slug));
  const allCats = await db.prepare('SELECT id, slug FROM categories').all();
  for (const cat of allCats) {
    if (!validCatSlugs.has(cat.slug)) {
      const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE category_id = ?').get(cat.id);
      if (!cnt || Number(cnt.cnt) === 0) {
        await db.prepare('DELETE FROM categories WHERE id = ?').run(cat.id);
      }
    }
  }

  // Cập nhật các thông số mặc định mới cho Paywall 30%, Telegram & Hero notice
  const settingsUpdates = {
    site_tagline: 'Cổng Tự học Y khoa Tương tác · 14 Chuyên ngành · 49 Ứng dụng',
    hero_notice: 'Các ứng dụng trên web cho phép học thử 30% đầu miễn phí; mua mã mở khóa qua VietQR hoặc Bot Telegram để học 100% và xem bản sách dịch đầy đủ.',
    paywall_enabled: '1',
    free_preview_percent: '30'
  };
  for (const [k, v] of Object.entries(settingsUpdates)) {
    await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, v);
  }
  const extraDefaults = {
    combo_price_vnd: '199000',
    telegram_bot_token: '',
    telegram_bot_username: '',
    telegram_bot_secret: '',
    telegram_admin_chat_id: '',
    telegram_url: '',
    telegram_handle: '',
    book_purchase_title: 'Cần mua bản sách dịch tiếng Việt đầy đủ?',
    book_purchase_notice: 'Toàn bộ ứng dụng trên web là bản tóm tắt tương tác giúp học nhanh và ôn thi hiệu quả. Nếu bạn cần bản dịch tiếng Việt đầy đủ (giữ nguyên cấu trúc và hình minh họa của sách gốc), hãy nhắn trực tiếp qua Telegram để được hỗ trợ.'
  };
  for (const [k, v] of Object.entries(extraDefaults)) {
    await db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(k, v);
  }

  await db.flush();
  const catCnt = await db.prepare('SELECT COUNT(*) AS cnt FROM categories').get();
  const appCnt = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
  console.log(`✅ Đã đồng bộ xong ${catCnt.cnt} chuyên ngành và ${appCnt.cnt} ứng dụng học sách!`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Lỗi import catalog:', err);
  process.exit(1);
});
