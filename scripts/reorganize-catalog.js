'use strict';

require('../db/loadEnv');
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { SPECIALTIES, STUDY_APPS } = require('../db/seedCatalog');

async function main() {
  const dbPath = path.join(__dirname, '..', 'db', 'tuhocbs.db');
  if (!fs.existsSync(dbPath)) {
    throw new Error('Missing db/tuhocbs.db — run pull-backup-from-turso.js first.');
  }

  const SQL = await initSqlJs();
  const db = new SQL.Database(fs.readFileSync(dbPath));

  try {
    db.run("ALTER TABLE categories ADD COLUMN group_slug TEXT DEFAULT ''");
  } catch (e) { /* cột đã tồn tại */ }

  // 1. Upsert all 42 subspecialties with group_slug
  for (const s of SPECIALTIES) {
    const existing = db.exec('SELECT id FROM categories WHERE slug = ?', [s.slug]);
    if (existing.length && existing[0].values.length) {
      db.run(
        'UPDATE categories SET name = ?, group_slug = ?, description = ?, accent = ?, hero_subtitle = ?, sort_order = ? WHERE slug = ?',
        [s.name, s.group_slug || 'chuyen-khoa-le', s.description || '', s.accent || '#0d7377', s.hero_subtitle || '', s.sort_order || 0, s.slug]
      );
    } else {
      db.run(
        'INSERT INTO categories (name, slug, group_slug, description, accent, hero_subtitle, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [s.name, s.slug, s.group_slug || 'chuyen-khoa-le', s.description || '', s.accent || '#0d7377', s.hero_subtitle || '', s.sort_order || 0]
      );
    }
  }

  const catRows = db.exec('SELECT id, slug FROM categories')[0].values;
  const catMap = Object.fromEntries(catRows.map(([id, slug]) => [slug, id]));

  // 2. Upsert & re-categorize all 92 apps
  for (const a of STUDY_APPS) {
    const catId = catMap[a.category_slug];
    if (!catId) throw new Error(`Missing category_id for ${a.category_slug}`);

    const existing = db.exec('SELECT id FROM apps WHERE slug = ?', [a.slug]);
    if (existing.length && existing[0].values.length) {
      db.run(
        'UPDATE apps SET category_id = ?, sort_order = ?, is_published = 1, updated_at = CURRENT_TIMESTAMP WHERE slug = ?',
        [catId, a.sort_order || 0, a.slug]
      );
    } else {
      db.run(
        `INSERT INTO apps (
          slug, title, short_title, subtitle, category_id, badge, accent, level,
          stats, description, highlights_json, keywords, entry_file, app_type,
          external_url, file_size, file_count, is_featured, is_published, is_paid,
          price_vnd, free_preview_note, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'index.html', ?, '', 0, 1, ?, 1, 1, ?, '', ?)`,
        [
          a.slug,
          a.title,
          a.short_title,
          a.subtitle || '',
          catId,
          a.badge || '',
          a.accent || '#0d7377',
          a.level || 'sau-dai-hoc',
          a.stats || '',
          a.description || '',
          JSON.stringify(a.highlights || []),
          a.keywords || '',
          a.app_type || 'zip',
          a.is_featured ? 1 : 0,
          a.price_vnd || 10000,
          a.sort_order || 0
        ]
      );
    }
  }

  // 3. Delete retired categories
  const keepSlugs = new Set(SPECIALTIES.map((s) => s.slug));
  for (const [id, slug] of catRows) {
    if (!keepSlugs.has(slug)) {
      db.run('DELETE FROM categories WHERE id = ?', [id]);
    }
  }

  const finalCats = db.exec('SELECT COUNT(*) FROM categories')[0].values[0][0];
  const finalApps = db.exec('SELECT COUNT(*) FROM apps WHERE is_published = 1')[0].values[0][0];
  const nullApps = db.exec('SELECT COUNT(*) FROM apps WHERE category_id IS NULL')[0].values[0][0];

  fs.writeFileSync(dbPath, Buffer.from(db.export()));
  console.log(`Local DB migrated: categories=${finalCats}, published_apps=${finalApps}, null_category_apps=${nullApps}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
