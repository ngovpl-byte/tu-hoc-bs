'use strict';

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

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

class LocalSqlJsWrapper {
  constructor(sqlDb, dbPath) {
    this._db = sqlDb;
    this._dbPath = dbPath;
    this.isCloud = false;
    this._saveTimer = null;
    this._dirty = false;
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

  async flush() {
    this.flushSync();
  }

  flushSync() {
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

  async flush() {}
  flushSync() {}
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
  status TEXT NOT NULL DEFAULT 'pending_payment',
  payment_ref TEXT DEFAULT '',
  paid_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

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
    site_tagline: 'Cổng Tự học Y khoa Tương tác · Nội khoa · Da liễu · Thẩm mỹ & Lâm sàng',
    hero_title: 'Trung tâm Tự học Y khoa Tương tác',
    hero_description: 'Kho ứng dụng tự học, luyện trắc nghiệm MCQ, thẻ ghi nhớ Flashcards và tình huống lâm sàng trực tuyến. Tiến độ học được lưu ngay trên trình duyệt của bạn.',
    hero_notice: 'Tất cả ứng dụng mở trực tiếp trên trình duyệt máy tính, máy tính bảng và điện thoại — không cần cài đặt.',
    footer_notice: 'Nội dung và ứng dụng chỉ phục vụ mục đích học tập, ôn luyện kiến thức y khoa; không thay thế chẩn đoán hay quyết định điều trị lâm sàng.',
    site_maintenance_mode: '0',
    password_changed: '0',
    paywall_enabled: '0',
    payment_bank_code: '',
    payment_account_no: '',
    payment_account_name: '',
    payment_webhook_token: '',
    app_price_default: '10000'
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  }

  const catCountRow = await db.prepare('SELECT COUNT(*) AS cnt FROM categories').get();
  if (!catCountRow || Number(catCountRow.cnt) === 0) {
    const defaultCats = [
      {
        name: 'Nội khoa',
        slug: 'noi-khoa',
        accent: '#0f4c81',
        hero_subtitle: 'Tiếp cận lâm sàng, phác đồ cấp cứu, hồi sức và xử trí bệnh lý nội khoa.',
        description: 'Các ứng dụng tự học, lưu đồ xử trí và ca lâm sàng Nội khoa – Cấp cứu.',
        sort_order: 1
      },
      {
        name: 'Da liễu',
        slug: 'da-lieu',
        accent: '#0d7377',
        hero_subtitle: 'Hình ảnh sang thương, soi da, bệnh lý da – tóc – móng và hoa liễu.',
        description: 'Kho học liệu, Spot Test hình ảnh và bộ đề chuyên sâu Da liễu.',
        sort_order: 2
      },
      {
        name: 'Thẩm mỹ nội khoa',
        slug: 'tham-my-noi-khoa',
        accent: '#6d28d9',
        hero_subtitle: 'Giải phẫu vùng mặt, botulinum toxin, chất làm đầy, laser và xử trí biến chứng.',
        description: 'Ứng dụng ôn luyện an toàn thủ thuật và kiến thức Thẩm mỹ nội khoa.',
        sort_order: 3
      },
      {
        name: 'Kỹ năng & Cận lâm sàng',
        slug: 'ky-nang-lam-sang',
        accent: '#b45309',
        hero_subtitle: 'Điện tâm đồ, đọc kết quả xét nghiệm, nghiên cứu khoa học và giao tiếp lâm sàng.',
        description: 'Công cụ thực hành kỹ năng lâm sàng, ECG và phương pháp luận NCKH.',
        sort_order: 4
      }
    ];
    for (const c of defaultCats) {
      await db.prepare(
        'INSERT INTO categories (name, slug, description, accent, hero_subtitle, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(c.name, c.slug, c.description, c.accent, c.hero_subtitle, c.sort_order);
    }
  }

  const appCountRow = await db.prepare('SELECT COUNT(*) AS cnt FROM apps').get();
  if (!appCountRow || Number(appCountRow.cnt) === 0) {
    const noiKhoa = await db.prepare('SELECT id FROM categories WHERE slug = ?').get('noi-khoa');
    const sampleHtml = path.join(__dirname, '..', 'public', 'apps', 'mau-cap-cuu-phan-ve', 'index.html');
    const sampleSize = fs.existsSync(sampleHtml) ? fs.statSync(sampleHtml).size : 0;
    await db.prepare(`
      INSERT INTO apps (
        slug, title, short_title, subtitle, category_id, badge, accent, level,
        stats, description, highlights_json, keywords, entry_file, app_type,
        external_url, file_size, file_count, is_featured, is_published, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'mau-cap-cuu-phan-ve',
      'Xử trí Phản vệ Cấp cứu (Ứng dụng mẫu)',
      'Xử trí Phản vệ (Mẫu)',
      'Phân độ lâm sàng · Liều Adrenaline · Flashcards & Trắc nghiệm MCQ',
      noiKhoa ? noiKhoa.id : null,
      'Cấp cứu · Mẫu có sẵn',
      '#0f4c81',
      'co-ban',
      '4 mức độ · 6 Flashcards · 5 MCQ · Lưu tiến độ offline',
      'Ứng dụng tự học mẫu cài sẵn giúp kiểm tra giao diện trình chiếu, thẻ ghi nhớ và trắc nghiệm chấm điểm tức thì. Bạn có thể sửa hoặc thay bằng các app học riêng trong trang Quản trị.',
      JSON.stringify([
        'Tóm tắt nhanh 4 mức độ phản vệ và liều Adrenaline tiêm bắp theo cân nặng',
        '6 thẻ Flashcards lật 2 mặt giúp ghi nhớ mốc thời gian và xử trí ban đầu',
        '5 câu trắc nghiệm MCQ chấm điểm tức thì và lưu tiến độ trên trình duyệt'
      ]),
      'phan ve adrenaline cap cuu soc phan ve noi khoa mau',
      'index.html',
      'html',
      '',
      sampleSize,
      1,
      1,
      1,
      1
    );
  }
}

async function ensureMigrations(db) {
  const cols = [
    ['is_paid', 'INTEGER DEFAULT 0'],
    ['price_vnd', 'INTEGER DEFAULT 0'],
    ['free_preview_note', "TEXT DEFAULT ''"]
  ];
  for (const [col, def] of cols) {
    try {
      await db.prepare(`ALTER TABLE apps ADD COLUMN ${col} ${def}`).run();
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
      flushOnExit();
      process.exit(0);
    });
    process.on('SIGTERM', () => {
      flushOnExit();
      process.exit(0);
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
