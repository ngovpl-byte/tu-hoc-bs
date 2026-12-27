'use strict';

require('../db/loadEnv');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

const WATCH_TARGETS = [
  'public',
  'views',
  'routes',
  'services',
  'middleware',
  'db/seedCatalog.js',
  'server.js',
  'package.json',
  'render.yaml',
  '.github',
];

const IGNORE_RE = /(?:^|[\\/])(?:\.git|node_modules|backups|dist-static|tmp-uploads|__pycache__)(?:[\\/]|$)|\.db(?:-shm|-wal)?$|\.pyc$|(?:^|[\\/])\.env$/i;

function parseArgs(argv) {
  const opts = {
    debounceSec: 15,
    intervalMin: 0,
    once: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--once') opts.once = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--debounce' && argv[i + 1]) {
      opts.debounceSec = Math.max(2, Number(argv[++i]) || 15);
    } else if (a === '--interval' && argv[i + 1]) {
      opts.intervalMin = Math.max(0, Number(argv[++i]) || 0);
    }
  }
  return opts;
}

function nowStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function log(msg) {
  console.log(`[${nowStr()}] ${msg}`);
}

function runCmd(bin, args, capture = false) {
  return execFileSync(bin, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
}

function getChangedWatchedFiles() {
  const out = runCmd('git', ['status', '--porcelain', '--', ...WATCH_TARGETS], true);
  return out
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .map((line) => {
      let filePart = line.slice(3).trim();
      if (filePart.includes(' -> ')) filePart = filePart.split(' -> ').pop().trim();
      if (filePart.startsWith('"') && filePart.endsWith('"')) {
        filePart = filePart.slice(1, -1);
      }
      return filePart;
    })
    .filter((f) => f && !IGNORE_RE.test(f));
}

function triggerRenderHook(hookUrl) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(hookUrl);
    const client = parsed.protocol === 'http:' ? http : https;
    const req = client.request(parsed, { method: 'POST', timeout: 15000 }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ status: res.statusCode, body });
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('Render deploy hook timeout')); });
    req.end();
  });
}

let running = false;
let pending = false;

async function deployCycle(opts) {
  if (running) {
    pending = true;
    return;
  }
  running = true;
  try {
    const changed = getChangedWatchedFiles();
    if (changed.length === 0) {
      log('Không có thay đổi nào trong các thư mục theo dõi.');
      return;
    }

    log(`Phát hiện ${changed.length} file thay đổi: ${changed.slice(0, 6).join(', ')}${changed.length > 6 ? '...' : ''}`);

    if (opts.dryRun) {
      log('[DRY-RUN] Bỏ qua import-catalog, sync-to-turso, git commit & git push.');
      return;
    }

    if (changed.some((f) => f.replace(/\\/g, '/') === 'db/seedCatalog.js')) {
      log('Phát hiện thay đổi db/seedCatalog.js -> chạy import-catalog.js...');
      runCmd('node', ['scripts/import-catalog.js']);
      if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) {
        log('Đang đồng bộ catalog lên Turso Cloud...');
        runCmd('node', ['scripts/sync-to-turso.js']);
      }
    }

    runCmd('git', ['add', '--', ...WATCH_TARGETS]);
    const staged = runCmd('git', ['diff', '--cached', '--name-only'], true).trim();
    if (!staged) {
      log('Không có thay đổi nào được stage sau git add.');
      return;
    }

    const commitMsg = `chore(auto-deploy): sync ${nowStr()}`;
    runCmd('git', ['commit', '-m', commitMsg]);
    log('Đang đẩy lên GitHub (origin main) để kích hoạt Render auto-deploy...');
    runCmd('git', ['push', 'origin', 'main']);
    log('✅ Đã push lên GitHub main thành công!');

    const hookUrl = (process.env.RENDER_DEPLOY_HOOK_URL || '').trim();
    if (hookUrl) {
      log('Đang gọi RENDER_DEPLOY_HOOK_URL...');
      const res = await triggerRenderHook(hookUrl);
      log(`✅ Render deploy hook phản hồi HTTP ${res.status}`);
    }
  } catch (err) {
    log(`❌ Lỗi auto-deploy: ${err.message || err}`);
  } finally {
    running = false;
    if (pending) {
      pending = false;
      setTimeout(() => deployCycle(opts), 2000);
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.once) {
    await deployCycle(opts);
    return;
  }

  log(`Bắt đầu theo dõi thay đổi (debounce ${opts.debounceSec}s${opts.intervalMin ? `, kiểm tra định kỳ ${opts.intervalMin} phút` : ''})...`);
  log('Nhấn Ctrl+C để dừng.');

  let debounceTimer = null;
  const scheduleDeploy = (relPath) => {
    if (relPath && IGNORE_RE.test(relPath)) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      deployCycle(opts);
    }, opts.debounceSec * 1000);
  };

  for (const rel of WATCH_TARGETS) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const isDir = fs.statSync(full).isDirectory();
    try {
      fs.watch(full, { recursive: isDir }, (_eventType, filename) => {
        const changedPath = filename ? path.join(rel, String(filename)) : rel;
        scheduleDeploy(changedPath);
      });
    } catch (err) {
      log(`Cảnh báo không theo dõi được ${rel}: ${err.message}`);
    }
  }

  if (opts.intervalMin > 0) {
    setInterval(() => deployCycle(opts), opts.intervalMin * 60 * 1000);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
