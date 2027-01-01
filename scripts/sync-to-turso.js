'use strict';

require('../db/loadEnv');
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { initDb } = require('../db/database');

async function main() {
  const localDbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, '..', 'db', 'tuhocbs.db');

  if (!fs.existsSync(localDbPath)) {
    throw new Error('Không tìm thấy db/tuhocbs.db trên máy.');
  }
  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error('Vui lòng đặt biến môi trường TURSO_DATABASE_URL và TURSO_AUTH_TOKEN trước khi đồng bộ.');
  }

  const cloudDb = await initDb();
  if (!cloudDb.isCloud) {
    throw new Error('Không kết nối được chế độ Turso Cloud.');
  }

  const SQL = await initSqlJs();
  const local = new SQL.Database(fs.readFileSync(localDbPath));
  const readAll = (sql) => {
    const stmt = local.prepare(sql);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  };

  for (const u of readAll('SELECT * FROM users')) {
    await cloudDb.prepare(`
      INSERT OR REPLACE INTO users (id, username, password_hash, display_name, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(u.id, u.username, u.password_hash, u.display_name || 'Quản trị viên', u.created_at);
  }

  try {
    await cloudDb.prepare("ALTER TABLE categories ADD COLUMN group_slug TEXT DEFAULT ''").run();
  } catch (e) { /* cột đã tồn tại */ }

  const localCategories = readAll('SELECT * FROM categories');
  for (const c of localCategories) {
    await cloudDb.prepare(`
      INSERT OR REPLACE INTO categories (id, name, slug, group_slug, description, accent, hero_subtitle, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(c.id, c.name, c.slug, c.group_slug || 'chuyen-khoa-le', c.description || '', c.accent || '#0d7377', c.hero_subtitle || '', c.sort_order || 0, c.created_at);
  }

  try {
    await cloudDb.prepare("ALTER TABLE apps ADD COLUMN book_drive_url TEXT DEFAULT ''").run();
  } catch (e) { /* cột đã tồn tại */ }

  for (const a of readAll('SELECT * FROM apps')) {
    await cloudDb.prepare(`
      INSERT OR REPLACE INTO apps (
        id, slug, title, short_title, subtitle, category_id, badge, accent, level,
        stats, description, highlights_json, keywords, entry_file, app_type,
        external_url, file_size, file_count, is_featured, is_published, is_paid,
        price_vnd, free_preview_note, book_drive_url, sort_order, view_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      a.id, a.slug, a.title, a.short_title, a.subtitle || '', a.category_id,
      a.badge || '', a.accent || '#0d7377', a.level || 'sau-dai-hoc',
      a.stats || '', a.description || '', a.highlights_json || '[]', a.keywords || '',
      a.entry_file || 'index.html', a.app_type || 'html', a.external_url || '',
      a.file_size || 0, a.file_count || 1, a.is_featured || 0, a.is_published ?? 1,
      a.is_paid || 0, a.price_vnd || 0, a.free_preview_note || '', a.book_drive_url || '',
      a.sort_order || 0, a.view_count || 0, a.created_at, a.updated_at
    );
  }

  // Xóa các chuyên ngành cũ trên Turso không còn trong danh sách local
  const localCatSlugs = new Set(localCategories.map((c) => c.slug));
  const remoteCats = await cloudDb.prepare('SELECT id, slug FROM categories').all();
  for (const rc of remoteCats) {
    if (!localCatSlugs.has(rc.slug)) {
      await cloudDb.prepare('DELETE FROM categories WHERE id = ?').run(rc.id);
    }
  }

  for (const [col, def] of [['telegram_chat_id', "TEXT DEFAULT ''"], ['email_sent_at', 'DATETIME']]) {
    try {
      await cloudDb.prepare(`ALTER TABLE app_orders ADD COLUMN ${col} ${def}`).run();
    } catch (e) { /* cột đã tồn tại */ }
  }

  try {
    const remoteOrders = await cloudDb.prepare('SELECT order_code, status FROM app_orders').all();
    const remoteOrderMap = new Map(remoteOrders.map((r) => [r.order_code, r.status]));

    for (const o of readAll('SELECT * FROM app_orders')) {
      const remoteStatus = remoteOrderMap.get(o.order_code);
      if (!remoteStatus) {
        await cloudDb.prepare(`
          INSERT OR IGNORE INTO app_orders (
            id, order_code, unlock_key, app_slug, app_title, amount_vnd,
            customer_contact, telegram_chat_id, status, payment_ref, email_sent_at, paid_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          o.id, o.order_code, o.unlock_key, o.app_slug, o.app_title, o.amount_vnd,
          o.customer_contact || '', o.telegram_chat_id || '', o.status, o.payment_ref || '',
          o.email_sent_at || null, o.paid_at, o.created_at
        );
      } else if (remoteStatus === 'pending_payment' && o.status === 'paid') {
        await cloudDb.prepare(`
          UPDATE app_orders
          SET status = 'paid', payment_ref = ?, paid_at = COALESCE(?, paid_at),
              email_sent_at = COALESCE(?, email_sent_at)
          WHERE order_code = ? AND status = 'pending_payment'
        `).run(o.payment_ref || '', o.paid_at || null, o.email_sent_at || null, o.order_code);
      }
    }
  } catch (e) { /* bảng chưa có ở DB cũ */ }

  const PROTECTED_SETTINGS_KEYS = new Set([
    'tts_remote_url',
    'tts_bridge_token',
    'telegram_bot_secret',
    'payment_webhook_token',
    'smtp_pass',
    'telegram_bot_token',
  ]);
  const remoteSettings = await cloudDb.prepare('SELECT key, value FROM settings').all();
  const remoteSettingsMap = new Map(remoteSettings.map((r) => [r.key, String(r.value || '')]));

  for (const s of readAll('SELECT * FROM settings')) {
    const localVal = s.value === null || s.value === undefined ? '' : String(s.value);
    const remoteVal = remoteSettingsMap.get(s.key) || '';
    if (PROTECTED_SETTINGS_KEYS.has(s.key) && localVal.trim() === '' && remoteVal.trim() !== '') {
      continue;
    }
    await cloudDb.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(s.key, s.value);
  }

  console.log('✅ Đã đồng bộ dữ liệu lên Turso Cloud thành công!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Lỗi đồng bộ Turso:', err.message || err);
  process.exit(1);
});
