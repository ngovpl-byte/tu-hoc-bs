'use strict';

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { SPECIALTIES, STUDY_APPS } = require('./seedCatalog');

function getDbPath() {
  return process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, 'tuhocbs.db');
}

function splitSqlStatements(sql) {
  const stmts = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && sql[i + 1] === "'") {
        cur += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (ch === ';' && !inSingle && !inDouble) {
      if (cur.trim()) stmts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

function shouldInvalidateMetaCache(sql) {
  return (
    /\b(INSERT|UPDATE|DELETE|REPLACE|ALTER)\b/i.test(sql) &&
    /\b(settings|categories|apps)\b/i.test(sql) &&
    !/SET\s+view_count\s*=/i.test(sql)
  );
}

function attachMetaCache(db) {
  let settingsCache = null;
  let categoriesCache = null;
  let publishedCountCache = null;
  let publishedAppsCache = null;
  const appBySlugCache = new Map();
  const MAX_APP_CACHE = 200;

  db._pendingViews = new Map();
  db._viewFlushTimer = null;

  db.invalidateMetaCache = () => {
    settingsCache = null;
    categoriesCache = null;
    publishedCountCache = null;
    publishedAppsCache = null;
    appBySlugCache.clear();
  };

  db.getCachedSettings = async (ttlMs = 30000) => {
    const now = Date.now();
    if (settingsCache && now < settingsCache.expiresAt) {
      return settingsCache.data;
    }
    const rows = await db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    settingsCache = { data: settings, expiresAt: Date.now() + ttlMs };
    return settings;
  };

  db.getCachedCategories = async (ttlMs = 30000) => {
    const now = Date.now();
    if (categoriesCache && now < categoriesCache.expiresAt) {
      return categoriesCache.data;
    }
    const rows = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
    categoriesCache = { data: rows, expiresAt: Date.now() + ttlMs };
    return rows;
  };

  db.getCachedAppBySlug = async (slug, ttlMs = 30000) => {
    const key = String(slug || '');
    const now = Date.now();
    const cached = appBySlugCache.get(key);
    if (cached && now < cached.expiresAt) {
      return cached.data;
    }
    if (cached) {
      appBySlugCache.delete(key);
    }
    const row = await db.prepare(`
      SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent, c.group_slug AS category_group_slug
      FROM apps a
      LEFT JOIN categories c ON a.category_id = c.id
      WHERE a.slug = ?
    `).get(key);
    if (appBySlugCache.size >= MAX_APP_CACHE) {
      const oldestKey = appBySlugCache.keys().next().value;
      appBySlugCache.delete(oldestKey);
    }
    appBySlugCache.set(key, { data: row, expiresAt: Date.now() + ttlMs });
    return row;
  };

  db.getCachedPublishedCount = async (ttlMs = 30000) => {
    const now = Date.now();
    if (publishedCountCache && now < publishedCountCache.expiresAt) {
      return publishedCountCache.data;
    }
    const row = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
    const count = Number(row ? row.cnt : 0);
    publishedCountCache = { data: count, expiresAt: Date.now() + ttlMs };
    return count;
  };

  db.getCachedPublishedApps = async (ttlMs = 30000) => {
    const now = Date.now();
    if (publishedAppsCache && now < publishedAppsCache.expiresAt) {
      return publishedAppsCache.data;
    }
    const rows = await db.prepare(`
      SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent AS category_accent, c.group_slug AS category_group_slug
      FROM apps a
      LEFT JOIN categories c ON a.category_id = c.id
      WHERE a.is_published = 1
      ORDER BY a.is_featured DESC, a.sort_order ASC, a.id DESC
    `).all();
    publishedAppsCache = { data: rows, expiresAt: Date.now() + ttlMs };
    return rows;
  };

  db.incrementAppView = (appId) => {
    const id = Number(appId);
    if (!Number.isFinite(id) || id <= 0) return;
    db._pendingViews.set(id, (db._pendingViews.get(id) || 0) + 1);
    if (!db._viewFlushTimer) {
      db._viewFlushTimer = setTimeout(() => {
        db._viewFlushTimer = null;
        Promise.resolve(db.flush()).catch((err) => {
          console.error('[DB] Lỗi xả view_count:', err.message);
        });
      }, 20000);
      if (db._viewFlushTimer.unref) db._viewFlushTimer.unref();
    }
  };
}

class LocalSqlJsWrapper {
  constructor(sqlDb, dbPath) {
    this._db = sqlDb;
    this._dbPath = dbPath;
    this.isCloud = false;
    this._saveTimer = null;
    this._dirty = false;
    attachMetaCache(this);
  }

  prepare(sql) {
    const self = this;
    const sanitize = (params) => params.map((p) => (p === undefined ? null : p));
    return {
      async run(...params) {
        const clean = sanitize(params);
        if (clean.length > 0) {
          self._db.run(sql, clean);
        } else {
          self._db.run(sql);
        }
        self._scheduleSave();
        if (shouldInvalidateMetaCache(sql)) {
          self.invalidateMetaCache();
        }
        return { changes: self._db.getRowsModified() };
      },
      async get(...params) {
        const clean = sanitize(params);
        const stmt = self._db.prepare(sql);
        if (clean.length > 0) stmt.bind(clean);
        if (stmt.step()) {
          const row = stmt.getAsObject();
          stmt.free();
          return row;
        }
        stmt.free();
        return undefined;
      },
      async all(...params) {
        const clean = sanitize(params);
        const results = [];
        const stmt = self._db.prepare(sql);
        if (clean.length > 0) stmt.bind(clean);
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      }
    };
  }

  async exec(sql) {
    this._db.exec(sql);
    this._scheduleSave();
    if (shouldInvalidateMetaCache(sql)) {
      this.invalidateMetaCache();
    }
  }

  async batch(statements) {
    const out = [];
    for (const s of statements) {
      out.push(await this.prepare(s.sql).all(...(s.args || [])));
    }
    return out;
  }

  _scheduleSave() {
    this._dirty = true;
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.flushSync();
    }, 120);
    if (this._saveTimer.unref) this._saveTimer.unref();
  }

  _flushPendingViewsSync() {
    if (!this._pendingViews || this._pendingViews.size === 0) return;
    if (this._viewFlushTimer) {
      clearTimeout(this._viewFlushTimer);
      this._viewFlushTimer = null;
    }
    const entries = Array.from(this._pendingViews.entries());
    this._pendingViews.clear();
    for (const [id, delta] of entries) {
      this._db.run('UPDATE apps SET view_count = COALESCE(view_count, 0) + ? WHERE id = ?', [delta, id]);
    }
    this._dirty = true;
  }

  async flush() {
    this.flushSync();
  }

  flushSync() {
    this._flushPendingViewsSync();
    if (!this._dirty) return;
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this._save();
  }

  _save() {
    try {
      const dir = path.dirname(this._dbPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const data = this._db.export();
      const tmp = `${this._dbPath}.tmp-${process.pid}`;
      fs.writeFileSync(tmp, Buffer.from(data));
      fs.renameSync(tmp, this._dbPath);
      this._dirty = false;
    } catch (err) {
      console.error('[DB] Lỗi ghi file SQLite:', err.message);
    }
  }

  exportBuffer() {
    this.flushSync();
    return Buffer.from(this._db.export());
  }
}

function toTursoArg(v) {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return { type: 'integer', value: String(v) };
    return { type: 'float', value: v };
  }
  if (typeof v === 'boolean') return { type: 'integer', value: v ? '1' : '0' };
  return { type: 'text', value: String(v) };
}

function fromTursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  return cell.value;
}

class TursoHttpWrapper {
  constructor(url, token) {
    this._url = url.replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '') + '/v2/pipeline';
    this._token = token;
    this.isCloud = true;
    attachMetaCache(this);
  }

  async _pipeline(requests) {
    const res = await fetch(this._url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this._token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ requests })
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Turso HTTP ${res.status}: ${txt}`);
    }
    const json = await res.json();
    const results = json.results || [];
    for (const r of results) {
      if (r.type === 'error') {
        throw new Error(r.error?.message || 'Turso pipeline error');
      }
    }
    return results;
  }

  prepare(sql) {
    const self = this;
    return {
      async run(...params) {
        const results = await self._pipeline([
          { type: 'execute', stmt: { sql, args: params.map(toTursoArg) } },
          { type: 'close' }
        ]);
        const affected = results[0]?.response?.result?.affected_row_count || 0;
        if (shouldInvalidateMetaCache(sql)) {
          self.invalidateMetaCache();
        }
        return { changes: affected };
      },
      async get(...params) {
        const rows = await this.all(...params);
        return rows[0];
      },
      async all(...params) {
        const results = await self._pipeline([
          { type: 'execute', stmt: { sql, args: params.map(toTursoArg) } },
          { type: 'close' }
        ]);
        const res = results[0]?.response?.result;
        if (!res) return [];
        const cols = (res.cols || []).map((c) => c.name);
        return (res.rows || []).map((row) => {
          const obj = {};
          cols.forEach((col, i) => {
            obj[col] = fromTursoCell(row[i]);
          });
          return obj;
        });
      }
    };
  }

  async exec(sql) {
    const stmts = splitSqlStatements(sql);
    if (!stmts.length) return;
    const reqs = stmts.map((s) => ({ type: 'execute', stmt: { sql: s, args: [] } }));
    reqs.push({ type: 'close' });
    await this._pipeline(reqs);
    if (shouldInvalidateMetaCache(sql)) {
      this.invalidateMetaCache();
    }
  }

  async batch(statements) {
    if (!statements.length) return [];
    const reqs = statements.map((s) => ({
      type: 'execute',
      stmt: { sql: s.sql, args: (s.args || []).map(toTursoArg) }
    }));
    reqs.push({ type: 'close' });
    const results = await this._pipeline(reqs);
    return results.slice(0, statements.length).map((r) => {
      const res = r?.response?.result;
      if (!res) return [];
      const cols = (res.cols || []).map((c) => c.name);
      return (res.rows || []).map((row) => {
        const obj = {};
        cols.forEach((col, i) => {
          obj[col] = fromTursoCell(row[i]);
        });
        return obj;
      });
    });
  }

  async _flushPendingViews() {
    if (!this._pendingViews || this._pendingViews.size === 0) return;
    if (this._viewFlushTimer) {
      clearTimeout(this._viewFlushTimer);
      this._viewFlushTimer = null;
    }
    const entries = Array.from(this._pendingViews.entries());
    this._pendingViews.clear();
    const stmts = entries.map(([id, delta]) => ({
      sql: 'UPDATE apps SET view_count = COALESCE(view_count, 0) + ? WHERE id = ?',
      args: [delta, id]
    }));
    try {
      await this.batch(stmts);
    } catch (err) {
      for (const [id, delta] of entries) {
        this._pendingViews.set(id, (this._pendingViews.get(id) || 0) + delta);
      }
      throw err;
    }
  }

  async flush() {
    await this._flushPendingViews();
  }

  flushSync() {
    this._flushPendingViews().catch((err) => {
      console.error('[DB] Lỗi xả view_count khi thoát:', err.message);
    });
  }
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Quản trị viên',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  group_slug TEXT DEFAULT 'chuyen-khoa-le',
  description TEXT DEFAULT '',
  accent TEXT DEFAULT '#0d7377',
  hero_subtitle TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS apps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  badge TEXT DEFAULT '',
  accent TEXT DEFAULT '#0d7377',
  level TEXT DEFAULT 'sau-dai-hoc',
  stats TEXT DEFAULT '',
  description TEXT DEFAULT '',
  highlights_json TEXT DEFAULT '[]',
  keywords TEXT DEFAULT '',
  entry_file TEXT DEFAULT 'index.html',
  app_type TEXT DEFAULT 'html',
  external_url TEXT DEFAULT '',
  file_size INTEGER DEFAULT 0,
  file_count INTEGER DEFAULT 1,
  is_featured INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  is_paid INTEGER DEFAULT 0,
  price_vnd INTEGER DEFAULT 0,
  free_preview_note TEXT DEFAULT '',
  book_drive_url TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  unlock_key TEXT NOT NULL UNIQUE,
  app_slug TEXT NOT NULL,
  app_title TEXT NOT NULL,
  amount_vnd INTEGER NOT NULL,
  customer_contact TEXT DEFAULT '',
  telegram_chat_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_payment',
  payment_ref TEXT DEFAULT '',
  email_sent_at DATETIME,
  paid_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS unlock_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT NOT NULL UNIQUE,
  member_id INTEGER NOT NULL,
  app_slug TEXT NOT NULL,
  app_title TEXT NOT NULL DEFAULT '',
  note TEXT DEFAULT '',
  telegram_chat_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  decided_at DATETIME
);

CREATE TABLE IF NOT EXISTS member_unlocks (
  member_id INTEGER NOT NULL,
  app_slug TEXT NOT NULL,
  source TEXT DEFAULT 'request',
  granted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id, app_slug)
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS paywall_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  app_slug TEXT NOT NULL,
  event_type TEXT NOT NULL,
  member_id INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_paywall_events_slug_type ON paywall_events (app_slug, event_type);
CREATE INDEX IF NOT EXISTS idx_paywall_events_created ON paywall_events (created_at);

CREATE TABLE IF NOT EXISTS member_progress (
  member_id INTEGER NOT NULL,
  app_slug TEXT NOT NULL,
  storage_json TEXT NOT NULL DEFAULT '{}',
  summary_json TEXT NOT NULL DEFAULT '{}',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id, app_slug)
);

CREATE TABLE IF NOT EXISTS feedbacks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feedback_type TEXT NOT NULL DEFAULT 'cai-thien',
  app_slug TEXT DEFAULT '',
  app_title TEXT DEFAULT '',
  page_url TEXT DEFAULT '',
  sender_name TEXT DEFAULT '',
  sender_contact TEXT DEFAULT '',
  member_id INTEGER DEFAULT 0,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  admin_note TEXT DEFAULT '',
  ip_hash TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_feedbacks_status_created ON feedbacks (status, created_at);

CREATE TABLE IF NOT EXISTS member_monthly_gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  month_key TEXT NOT NULL,
  app_slug TEXT NOT NULL,
  app_title TEXT NOT NULL DEFAULT '',
  claimed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (member_id, app_slug)
);

CREATE INDEX IF NOT EXISTS idx_monthly_gifts_member_month ON member_monthly_gifts (member_id, month_key);

CREATE TABLE IF NOT EXISTS book_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  book_title TEXT NOT NULL,
  book_author TEXT DEFAULT '',
  specialty TEXT DEFAULT '',
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT DEFAULT '',
  fulfilled_app_slug TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_book_requests_member ON book_requests (member_id, created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  sess TEXT NOT NULL,
  expires INTEGER NOT NULL
);
`;

async function seedInitialData(db) {
  const userCountRow = await db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (!userCountRow || Number(userCountRow.cnt) === 0) {
    const initialPassword = process.env.ADMIN_PASSWORD || 'tuhocbs2026';
    const hash = bcrypt.hashSync(initialPassword, 10);
    await db.prepare(
      'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)'
    ).run('admin', hash, 'Quản trị viên');
  }

  const defaultSettings = {
    site_name: 'Tự học BS',
    site_tagline: 'Cổng Tự học Y khoa Tương tác · 15 Chuyên ngành · 56 Ứng dụng',
    hero_title: 'Trung tâm Tự học Y khoa Tương tác',
    hero_description: 'Kho ứng dụng tự học, luyện trắc nghiệm MCQ, thẻ ghi nhớ Flashcards và tình huống lâm sàng trực tuyến. Tiến độ học được lưu ngay trên trình duyệt của bạn.',
    hero_notice: 'Các ứng dụng trên web là bản rút gọn để dễ học. Nếu cần mua bản sách dịch tiếng Việt đầy đủ, vui lòng liên hệ qua Telegram.',
    footer_notice: 'Nội dung và ứng dụng chỉ phục vụ mục đích học tập, ôn luyện kiến thức y khoa; không thay thế chẩn đoán hay quyết định điều trị lâm sàng.',
    site_maintenance_mode: '0',
    password_changed: '0',
    paywall_enabled: '1',
    free_preview_percent: '30',
    combo_price_vnd: '199000',
    membership_price_vnd: '49000',
    membership_duration_days: '30',
    membership_monthly_gift_limit: '1',
    membership_free_for_all: '0',
    payment_bank_code: '',
    payment_account_no: '',
    payment_account_name: '',
    payment_webhook_token: '',
    app_price_default: '10000',
    telegram_bot_token: '',
    telegram_bot_username: '',
    telegram_bot_secret: '',
    telegram_admin_chat_id: '',
    bonus_drive_url: '',
    smtp_host: 'smtp.gmail.com',
    smtp_port: '465',
    smtp_user: '',
    smtp_pass: '',
    smtp_from: '',
    email_thank_you_subject: '🎁 Cảm ơn bạn đã mở khóa {app_title} — Mã mở khóa & Quà tặng Sách dịch',
    email_thank_you_note: 'Chân thành cảm ơn bạn đã tin tưởng và ủng hộ Tự học BS! Chúc bạn học tập thật hiệu quả và ứng dụng tốt trong thực hành lâm sàng.',
    telegram_url: '',
    telegram_handle: '',
    google_site_verification: '',
    book_purchase_title: 'Cần mua bản sách dịch tiếng Việt đầy đủ?',
    book_purchase_notice: 'Toàn bộ ứng dụng trên web là bản tóm tắt tương tác giúp học nhanh và ôn thi hiệu quả. Nếu bạn cần bản dịch tiếng Việt đầy đủ (giữ nguyên cấu trúc và hình minh họa của sách gốc), hãy nhắn trực tiếp qua Telegram để được hỗ trợ.'
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  }

  const catCountRow = await db.prepare('SELECT COUNT(*) AS cnt FROM categories').get();
  if (!catCountRow || Number(catCountRow.cnt) === 0) {
    for (const c of SPECIALTIES) {
      await db.prepare(
        'INSERT INTO categories (name, slug, group_slug, description, accent, hero_subtitle, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(c.name, c.slug, c.group_slug || 'chuyen-khoa-le', c.description, c.accent, c.hero_subtitle, c.sort_order);
    }
  }

  const appCountRow = await db.prepare('SELECT COUNT(*) AS cnt FROM apps').get();
  if (!appCountRow || Number(appCountRow.cnt) === 0) {
    const cats = await db.prepare('SELECT id, slug FROM categories').all();
    const catMap = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
    for (const a of STUDY_APPS) {
      await db.prepare(`
        INSERT INTO apps (
          slug, title, short_title, subtitle, category_id, badge, accent, level,
          stats, description, highlights_json, keywords, entry_file, app_type,
          external_url, file_size, file_count, is_featured, is_published, is_paid, price_vnd, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'index.html', ?, '', 0, 1, ?, 1, ?, ?, ?)
      `).run(
        a.slug, a.title, a.short_title, a.subtitle, catMap[a.category_slug] || null,
        a.badge, a.accent, a.level, a.stats, a.description,
        JSON.stringify(a.highlights || []), a.keywords, a.app_type || 'zip',
        a.is_featured ? 1 : 0, a.is_paid === 0 ? 0 : 1, a.price_vnd || 10000, a.sort_order
      );
    }
  }
}

async function ensureMigrations(db) {
  try {
    await db.prepare("ALTER TABLE categories ADD COLUMN group_slug TEXT DEFAULT ''").run();
  } catch (e) {
    // Cột đã tồn tại
  }
  const cols = [
    ['is_paid', 'INTEGER DEFAULT 0'],
    ['price_vnd', 'INTEGER DEFAULT 0'],
    ['free_preview_note', "TEXT DEFAULT ''"],
    ['book_drive_url', "TEXT DEFAULT ''"]
  ];
  for (const [col, def] of cols) {
    try {
      await db.prepare(`ALTER TABLE apps ADD COLUMN ${col} ${def}`).run();
    } catch (e) {
      // Cột đã tồn tại
    }
  }
  for (const [col, def] of [['telegram_chat_id', "TEXT DEFAULT ''"], ['email_sent_at', 'DATETIME'], ['member_id', 'INTEGER DEFAULT 0'], ['discount_percent', 'INTEGER DEFAULT 0']]) {
    try {
      await db.prepare(`ALTER TABLE app_orders ADD COLUMN ${col} ${def}`).run();
    } catch (e) {
      // Cột đã tồn tại
    }
  }
  for (const [col, def] of [['membership_tier', "TEXT DEFAULT 'free'"], ['membership_expires_at', 'DATETIME'], ['monthly_gift_quota', 'INTEGER DEFAULT 0']]) {
    try {
      await db.prepare(`ALTER TABLE members ADD COLUMN ${col} ${def}`).run();
    } catch (e) {
      // Cột đã tồn tại
    }
  }
}

let dbInstance = null;
let hooksRegistered = false;

async function initDb() {
  if (dbInstance) return dbInstance;

  const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();

  if (tursoUrl && tursoToken) {
    dbInstance = new TursoHttpWrapper(tursoUrl, tursoToken);
  } else {
    const dbPath = getDbPath();
    const SQL = await initSqlJs();
    let sqlDb;
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      sqlDb = new SQL.Database(fileBuffer);
    } else {
      sqlDb = new SQL.Database();
    }
    dbInstance = new LocalSqlJsWrapper(sqlDb, dbPath);
  }

  await dbInstance.exec(SCHEMA_SQL);
  await ensureMigrations(dbInstance);
  await seedInitialData(dbInstance);
  await dbInstance.flush();

  if (!hooksRegistered) {
    hooksRegistered = true;
    const flushOnExit = () => {
      if (dbInstance) dbInstance.flushSync();
    };
    process.on('exit', flushOnExit);
    process.on('SIGINT', () => {
      if (dbInstance) {
        Promise.resolve(dbInstance.flush()).catch(() => {}).finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    process.on('SIGTERM', () => {
      if (dbInstance) {
        Promise.resolve(dbInstance.flush()).catch(() => {}).finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  }

  return dbInstance;
}

function getDb() {
  if (!dbInstance) {
    throw new Error('Database chưa được khởi tạo. Hãy gọi await initDb() trước.');
  }
  return dbInstance;
}

function resetDbForTest() {
  dbInstance = null;
}

module.exports = { initDb, getDb, resetDbForTest };
