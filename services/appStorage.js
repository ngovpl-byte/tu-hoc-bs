'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const slugify = require('slugify');

const MAX_FILES = 5000;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 300 * 1024 * 1024; // 300 MB

const ALLOWED_EXTS = new Set([
  '.html', '.htm', '.js', '.mjs', '.css', '.json', '.png', '.jpg', '.jpeg',
  '.webp', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp3', '.wav', '.ogg', '.mp4', '.webm', '.pdf', '.txt', '.md',
  '.webmanifest', '.map', '.csv', '.xml', '.wasm'
]);

const BLOCKED_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.ps1', '.sh', '.php', '.dll', '.msi', '.vbs', '.jar', '.py', '.rb', '.pl'
]);

function getAppsRoot() {
  return process.env.APPS_DIR
    ? path.resolve(process.env.APPS_DIR)
    : path.join(__dirname, '..', 'public', 'apps');
}

function normalizeSlug(raw) {
  const cleaned = slugify(String(raw || ''), {
    lower: true,
    strict: true,
    locale: 'vi'
  }).replace(/^-+|-+$/g, '').slice(0, 80);
  if (!cleaned || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function isOsJunk(relPosix) {
  const parts = relPosix.split('/');
  if (parts[0] === '__MACOSX') return true;
  const base = parts[parts.length - 1];
  return base === '.DS_Store' || base === 'Thumbs.db' || base === 'desktop.ini';
}

function assertSafeTargetDir(slug) {
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) {
    throw new Error('Slug ứng dụng không hợp lệ.');
  }
  const root = path.resolve(getAppsRoot());
  const target = path.resolve(root, slug);
  if (!target.startsWith(root + path.sep)) {
    throw new Error('Đường dẫn đích không hợp lệ.');
  }
  return { root, target };
}

function atomicSwapDir(stagingDir, targetDir) {
  const parent = path.dirname(targetDir);
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  const backupDir = `${targetDir}.bak-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const hadExisting = fs.existsSync(targetDir);
  try {
    if (hadExisting) {
      fs.renameSync(targetDir, backupDir);
    }
    fs.renameSync(stagingDir, targetDir);
    if (hadExisting && fs.existsSync(backupDir)) {
      fs.rmSync(backupDir, { recursive: true, force: true });
    }
  } catch (err) {
    if (!fs.existsSync(targetDir) && hadExisting && fs.existsSync(backupDir)) {
      try { fs.renameSync(backupDir, targetDir); } catch (e) { /* ignore */ }
    }
    throw err;
  }
}

function extractTitleFromHtml(htmlText) {
  const m = String(htmlText || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return '';
  return m[1].replace(/\s+/g, ' ').trim().slice(0, 140);
}

function installHtmlApp(slug, uploadedFilePath) {
  const { root, target } = assertSafeTargetDir(slug);
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
  const staging = path.join(root, `.staging-${slug}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);
  fs.mkdirSync(staging, { recursive: true });

  try {
    const destHtml = path.join(staging, 'index.html');
    fs.copyFileSync(uploadedFilePath, destHtml);
    const stat = fs.statSync(destHtml);
    const headChunk = fs.readFileSync(destHtml, 'utf8').slice(0, 8192);
    const detectedTitle = extractTitleFromHtml(headChunk);
    atomicSwapDir(staging, target);
    return {
      entryFile: 'index.html',
      fileCount: 1,
      totalSize: stat.size,
      detectedTitle
    };
  } catch (err) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw err;
  }
}

function installZipApp(slug, zipFilePath) {
  const { root, target } = assertSafeTargetDir(slug);
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });

  const zip = new AdmZip(zipFilePath);
  const rawEntries = zip.getEntries();

  const validFiles = [];
  const seenRel = new Set();
  let totalUncompressed = 0;

  for (const entry of rawEntries) {
    const unixMode = (Number(entry.header && entry.header.attr) >>> 16) & 0o170000;
    if (unixMode === 0o120000) {
      throw new Error(`Phát hiện symlink không được phép trong file ZIP: ${entry.entryName}`);
    }
    if (entry.isDirectory) continue;
    const rawName = String(entry.entryName || '').replace(/\\/g, '/');
    if (!rawName || rawName.includes('\0') || rawName.startsWith('/') || /^[a-zA-Z]:/.test(rawName)) {
      throw new Error(`Phát hiện đường dẫn không an toàn trong file ZIP: ${rawName}`);
    }
    const parts = rawName.split('/').filter((p) => p.length > 0 && p !== '.');
    if (parts.length === 0 || parts.some((p) => p === '..')) {
      throw new Error(`Phát hiện đường dẫn thoát thư mục (Zip-Slip) trong file ZIP: ${rawName}`);
    }
    const normRel = parts.join('/');
    if (isOsJunk(normRel)) continue;

    const relKey = normRel.toLowerCase();
    if (seenRel.has(relKey)) {
      throw new Error(`Phát hiện đường dẫn trùng lặp trong file ZIP: ${normRel}`);
    }
    seenRel.add(relKey);

    const ext = path.extname(parts[parts.length - 1]).toLowerCase();
    if (BLOCKED_EXTS.has(ext) || (ext && !ALLOWED_EXTS.has(ext))) {
      throw new Error(`Định dạng file không được phép trong gói app: ${normRel}`);
    }

    const size = Number(entry.header && entry.header.size ? entry.header.size : 0);
    totalUncompressed += size;
    if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error('Tổng dung lượng giải nén vượt quá giới hạn 300 MB.');
    }

    validFiles.push({ entry, parts, normRel });
    if (validFiles.length > MAX_FILES) {
      throw new Error(`Gói ZIP chứa quá nhiều file (tối đa ${MAX_FILES} file).`);
    }
  }

  if (validFiles.length === 0) {
    throw new Error('File ZIP không có dữ liệu hợp lệ.');
  }

  // Nếu mọi file đều nằm trong cùng 1 thư mục gốc bọc ngoài thì tự bóc 1 lớp
  const firstSegments = new Set(validFiles.map((f) => (f.parts.length > 1 ? f.parts[0] : '')));
  const stripTopFolder = firstSegments.size === 1 && !firstSegments.has('');

  const prepared = validFiles.map((f) => {
    const relParts = stripTopFolder ? f.parts.slice(1) : f.parts;
    return {
      entry: f.entry,
      relParts,
      relPosix: relParts.join('/')
    };
  });

  // Tìm file HTML khởi chạy
  const htmlFiles = prepared
    .filter((f) => /\.(html|htm)$/i.test(f.relPosix))
    .sort((a, b) => {
      if (a.relPosix.toLowerCase() === 'index.html') return -1;
      if (b.relPosix.toLowerCase() === 'index.html') return 1;
      if (a.relParts.length !== b.relParts.length) return a.relParts.length - b.relParts.length;
      return a.relPosix.localeCompare(b.relPosix);
    });

  if (htmlFiles.length === 0) {
    throw new Error('Gói ZIP phải chứa ít nhất 1 file .html (ví dụ index.html).');
  }

  const entryFile = htmlFiles[0].relPosix;
  const staging = path.join(root, `.staging-${slug}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);
  fs.mkdirSync(staging, { recursive: true });

  let actualTotalSize = 0;
  let detectedTitle = '';

  try {
    const stagingResolved = path.resolve(staging);
    for (const item of prepared) {
      const destPath = path.resolve(stagingResolved, ...item.relParts);
      if (!destPath.startsWith(stagingResolved + path.sep)) {
        throw new Error(`Đường dẫn giải nén không hợp lệ: ${item.relPosix}`);
      }
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const buf = item.entry.getData();
      actualTotalSize += buf.length;
      if (actualTotalSize > MAX_TOTAL_UNCOMPRESSED_BYTES) {
        throw new Error('Tổng dung lượng giải nén vượt quá giới hạn 300 MB.');
      }
      fs.writeFileSync(destPath, buf);
      if (item.relPosix === entryFile) {
        detectedTitle = extractTitleFromHtml(buf.toString('utf8').slice(0, 8192));
      }
    }

    atomicSwapDir(staging, target);
    return {
      entryFile,
      fileCount: prepared.length,
      totalSize: actualTotalSize,
      detectedTitle
    };
  } catch (err) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw err;
  }
}

function removeAppFiles(slug) {
  if (!slug || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return;
  const { target } = assertSafeTargetDir(slug);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

module.exports = {
  getAppsRoot,
  normalizeSlug,
  installHtmlApp,
  installZipApp,
  removeAppFiles,
  formatBytes
};
