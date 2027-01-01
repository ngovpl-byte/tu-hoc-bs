'use strict';

require('../db/loadEnv');
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { initDb } = require('../db/database');

async function main() {
  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error('Vui lòng cấu hình TURSO_DATABASE_URL và TURSO_AUTH_TOKEN trong .env trước khi sao lưu.');
  }

  const cloudDb = await initDb();
  if (!cloudDb.isCloud) {
    throw new Error('Không kết nối được Turso Cloud.');
  }

  const users = await cloudDb.prepare('SELECT * FROM users').all();
  const categories = await cloudDb.prepare('SELECT * FROM categories').all();
  const apps = await cloudDb.prepare('SELECT * FROM apps').all();
  const orders = await cloudDb.prepare('SELECT * FROM app_orders').all().catch(() => []);
  const settings = await cloudDb.prepare('SELECT * FROM settings').all();
  const members = await cloudDb.prepare('SELECT * FROM members').all().catch(() => []);
  const unlockRequests = await cloudDb.prepare('SELECT * FROM unlock_requests').all().catch(() => []);
  const memberUnlocks = await cloudDb.prepare('SELECT * FROM member_unlocks').all().catch(() => []);
  const memberProgress = await cloudDb.prepare('SELECT * FROM member_progress').all().catch(() => []);
  const feedbacks = await cloudDb.prepare('SELECT * FROM feedbacks').all().catch(() => []);
  const memberMonthlyGifts = await cloudDb.prepare('SELECT * FROM member_monthly_gifts').all().catch(() => []);
  const bookRequests = await cloudDb.prepare('SELECT * FROM book_requests').all().catch(() => []);

  const snapshotDir = path.join(__dirname, '..', 'backups', 'snapshots');
  fs.mkdirSync(snapshotDir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const snapFile = path.join(snapshotDir, `backup-${stamp}.json`);
  fs.writeFileSync(snapFile, JSON.stringify({
    exportedAt: new Date().toISOString(),
    usersCount: users.length,
    categories,
    apps,
    orders,
    members,
    unlockRequests,
    memberUnlocks,
    memberProgress,
    feedbacks,
    memberMonthlyGifts,
    bookRequests,
    settings
  }, null, 2), 'utf8');

  // Đồng bộ về file SQLite cục bộ
  const localPath = path.join(__dirname, '..', 'db', 'tuhocbs.db');
  const SQL = await initSqlJs();
  const localDb = fs.existsSync(localPath)
    ? new SQL.Database(fs.readFileSync(localPath))
    : new SQL.Database();

  localDb.exec(`
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, display_name TEXT NOT NULL DEFAULT 'Quản trị viên', created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT DEFAULT '', accent TEXT DEFAULT '#0d7377', hero_subtitle TEXT DEFAULT '', sort_order INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS apps (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, short_title TEXT NOT NULL, subtitle TEXT DEFAULT '', category_id INTEGER, badge TEXT DEFAULT '', accent TEXT DEFAULT '#0d7377', level TEXT DEFAULT 'sau-dai-hoc', stats TEXT DEFAULT '', description TEXT DEFAULT '', highlights_json TEXT DEFAULT '[]', keywords TEXT DEFAULT '', entry_file TEXT DEFAULT 'index.html', app_type TEXT DEFAULT 'html', external_url TEXT DEFAULT '', file_size INTEGER DEFAULT 0, file_count INTEGER DEFAULT 1, is_featured INTEGER DEFAULT 0, is_published INTEGER DEFAULT 1, is_paid INTEGER DEFAULT 0, price_vnd INTEGER DEFAULT 0, free_preview_note TEXT DEFAULT '', sort_order INTEGER DEFAULT 0, view_count INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS app_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, order_code TEXT NOT NULL UNIQUE, unlock_key TEXT NOT NULL UNIQUE, app_slug TEXT NOT NULL, app_title TEXT NOT NULL, amount_vnd INTEGER NOT NULL, customer_contact TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'pending_payment', payment_ref TEXT DEFAULT '', paid_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, email TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL, display_name TEXT NOT NULL DEFAULT '', created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS unlock_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, request_code TEXT NOT NULL UNIQUE, member_id INTEGER NOT NULL, app_slug TEXT NOT NULL, app_title TEXT NOT NULL DEFAULT '', note TEXT DEFAULT '', telegram_chat_id TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP, decided_at DATETIME);
    CREATE TABLE IF NOT EXISTS member_unlocks (member_id INTEGER NOT NULL, app_slug TEXT NOT NULL, source TEXT DEFAULT 'request', granted_at DATETIME DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (member_id, app_slug));
    CREATE TABLE IF NOT EXISTS member_progress (member_id INTEGER NOT NULL, app_slug TEXT NOT NULL, storage_json TEXT NOT NULL DEFAULT '{}', summary_json TEXT NOT NULL DEFAULT '{}', updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (member_id, app_slug));
    CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, sess TEXT NOT NULL, expires INTEGER NOT NULL);
  `);

  for (const u of users) {
    localDb.run('INSERT OR REPLACE INTO users (id, username, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?)', [u.id, u.username, u.password_hash, u.display_name, u.created_at]);
  }
  for (const c of categories) {
    localDb.run('INSERT OR REPLACE INTO categories (id, name, slug, description, accent, hero_subtitle, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [c.id, c.name, c.slug, c.description || '', c.accent || '#0d7377', c.hero_subtitle || '', c.sort_order || 0, c.created_at]);
  }
  for (const a of apps) {
    localDb.run(
      `INSERT OR REPLACE INTO apps (id, slug, title, short_title, subtitle, category_id, badge, accent, level, stats, description, highlights_json, keywords, entry_file, app_type, external_url, file_size, file_count, is_featured, is_published, is_paid, price_vnd, free_preview_note, sort_order, view_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [a.id, a.slug, a.title, a.short_title, a.subtitle || '', a.category_id, a.badge || '', a.accent || '#0d7377', a.level || 'sau-dai-hoc', a.stats || '', a.description || '', a.highlights_json || '[]', a.keywords || '', a.entry_file || 'index.html', a.app_type || 'html', a.external_url || '', a.file_size || 0, a.file_count || 1, a.is_featured || 0, a.is_published ?? 1, a.is_paid || 0, a.price_vnd || 0, a.free_preview_note || '', a.sort_order || 0, a.view_count || 0, a.created_at, a.updated_at]
    );
  }
  for (const o of orders) {
    localDb.run('INSERT OR REPLACE INTO app_orders (id, order_code, unlock_key, app_slug, app_title, amount_vnd, customer_contact, status, payment_ref, paid_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [o.id, o.order_code, o.unlock_key, o.app_slug, o.app_title, o.amount_vnd, o.customer_contact || '', o.status, o.payment_ref || '', o.paid_at, o.created_at]);
  }
  for (const s of settings) {
    localDb.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [s.key, s.value]);
  }
  for (const m of members) {
    localDb.run('INSERT OR REPLACE INTO members (id, username, email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?, ?)', [m.id, m.username, m.email || '', m.password_hash, m.display_name || '', m.created_at]);
  }
  for (const r of unlockRequests) {
    localDb.run('INSERT OR REPLACE INTO unlock_requests (id, request_code, member_id, app_slug, app_title, note, telegram_chat_id, status, created_at, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [r.id, r.request_code, r.member_id, r.app_slug, r.app_title || '', r.note || '', r.telegram_chat_id || '', r.status, r.created_at, r.decided_at || null]);
  }
  for (const u of memberUnlocks) {
    localDb.run('INSERT OR REPLACE INTO member_unlocks (member_id, app_slug, source, granted_at) VALUES (?, ?, ?, ?)', [u.member_id, u.app_slug, u.source || 'request', u.granted_at]);
  }
  for (const p of memberProgress) {
    localDb.run('INSERT OR REPLACE INTO member_progress (member_id, app_slug, storage_json, summary_json, updated_at) VALUES (?, ?, ?, ?, ?)', [p.member_id, p.app_slug, p.storage_json || '{}', p.summary_json || '{}', p.updated_at]);
  }

  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, Buffer.from(localDb.export()));

  console.log(`✅ Đã sao lưu về máy:\n   - ${localPath}\n   - ${snapFile}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Lỗi sao lưu:', err.message || err);
  process.exit(1);
});
