'use strict';

require('../db/loadEnv');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const GIT_DIR = path.join(ROOT, '.git');
const LOG_FILE = path.join(GIT_DIR, 'auto-deploy.log');
const LOCK_FILE = path.join(GIT_DIR, 'auto-deploy.lock');
const INDEX_LOCK_FILE = path.join(GIT_DIR, 'index.lock');
const MAX_LOG_BYTES = 1024 * 1024;
const KEEP_LOG_BYTES = 256 * 1024;

if (process.platform === 'win32') {
  const extraPaths = ['C:\\Program Files\\Git\\cmd', 'C:\\Program Files\\nodejs'];
  const currentPath = process.env.PATH || '';
  const parts = currentPath.split(';').filter(Boolean);
  for (const p of extraPaths) {
    if (!parts.some((x) => x.toLowerCase() === p.toLowerCase())) {
      parts.push(p);
    }
  }
  process.env.PATH = parts.join(';');
}

const WATCH_TARGETS = [
  'public',
  'views',
  'routes',
  'services',
  'middleware',
  'db',
  'server.js',
  'package.json',
  'package-lock.json',
  'render.yaml',
  '.github',
  'scripts/auto-deploy-watch.js',
  'scripts/run-auto-deploy-hidden.vbs',
  'scripts/install-auto-deploy-task.ps1',
  'tu-dong-deploy-render.bat',
  'tat-tu-dong-deploy-render.bat',
];

const IGNORE_RE = /(?:^|[\\/])(?:\.git|node_modules|backups|dist-static|tmp-uploads|__pycache__)(?:[\\/]|$)|\.db(?:-shm|-wal)?$|\.pyc$|(?:^|[\\/])\.env$/i;

function parseArgs(argv) {
  const opts = {
    debounceSec: 15,
    intervalMin: 1,
    once: false,
    dryRun: false,
    forceHook: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--once') opts.once = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--force-hook') opts.forceHook = true;
    else if (a === '--debounce' && argv[i + 1]) {
      opts.debounceSec = Math.max(2, Number(argv[++i]) || 15);
    } else if (a === '--interval' && argv[i + 1] !== undefined) {
      const val = Number(argv[++i]);
      if (Number.isFinite(val)) {
        opts.intervalMin = val === 0 ? 0 : Math.max(0, val);
      }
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
  const line = `[${nowStr()}] ${msg}`;
  console.log(line);
  try {
    if (fs.existsSync(GIT_DIR)) {
      if (fs.existsSync(LOG_FILE)) {
        const stat = fs.statSync(LOG_FILE);
        if (stat.size > MAX_LOG_BYTES) {
          const buf = fs.readFileSync(LOG_FILE);
          const trimmed = buf.slice(Math.max(0, buf.length - KEEP_LOG_BYTES));
          fs.writeFileSync(LOG_FILE, trimmed);
        }
      }
      fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
    }
  } catch {
    // Không để lỗi ghi log làm gián đoạn auto-deploy
  }
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number' || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === 'EPERM';
  }
}

function acquireProcessLock() {
  try {
    if (!fs.existsSync(GIT_DIR)) return true;
    if (fs.existsSync(LOCK_FILE)) {
      try {
        const data = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'));
        if (data && data.pid && data.pid !== process.pid && isPidAlive(Number(data.pid))) {
          log(`Đang có tiến trình auto-deploy khác đang chạy (PID ${data.pid}), bỏ qua nhịp này.`);
          return false;
        }
      } catch {
        // Lockfile hỏng hoặc đọc lỗi, ghi đè lại
      }
    }
    fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.pid, startedAt: Date.now() }), 'utf8');
    return true;
  } catch {
    return true;
  }
}

function releaseProcessLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const data = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'));
      if (data && data.pid === process.pid) {
        fs.unlinkSync(LOCK_FILE);
      }
    }
  } catch {
    // Bỏ qua lỗi dọn lockfile
  }
}

function runCmd(bin, args, capture = false) {
  return execFileSync(bin, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
}

function getChangedWatchedFiles() {
  const existingTargets = WATCH_TARGETS.filter((t) => fs.existsSync(path.join(ROOT, t)));
  if (existingTargets.length === 0) return [];
  const out = runCmd('git', ['status', '--porcelain', '--', ...existingTargets], true);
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

function getUnpushedCommitCount() {
  try {
    const out = runCmd('git', ['rev-list', '--count', 'origin/main..HEAD'], true).trim();
    return Number(out) || 0;
  } catch {
    return 0;
  }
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
  if (!acquireProcessLock()) {
    return;
  }
  running = true;
  try {
    if (fs.existsSync(INDEX_LOCK_FILE)) {
      const ageMs = Date.now() - fs.statSync(INDEX_LOCK_FILE).mtimeMs;
      if (ageMs < 60 * 60 * 1000) {
        log('Phát hiện .git/index.lock đang bận bởi tiến trình Git khác, tạm hoãn sang phút kế tiếp.');
        return;
      }
    }

    const changed = getChangedWatchedFiles();
    const unpushedBefore = getUnpushedCommitCount();

    if (changed.length === 0 && unpushedBefore === 0) {
      const hookUrl = (process.env.RENDER_DEPLOY_HOOK_URL || '').trim();
      if (opts.forceHook && hookUrl && !opts.dryRun) {
        log('Không có thay đổi mới, nhưng --force-hook đang bật -> gọi RENDER_DEPLOY_HOOK_URL...');
        const res = await triggerRenderHook(hookUrl);
        log(`✅ Render deploy hook phản hồi HTTP ${res.status}`);
      } else {
        log('Không có thay đổi mới hoặc commit chờ đẩy.');
      }
      return;
    }

    if (changed.length > 0) {
      log(`Phát hiện ${changed.length} file thay đổi: ${changed.slice(0, 6).join(', ')}${changed.length > 6 ? '...' : ''}`);
    }
    if (unpushedBefore > 0) {
      log(`Phát hiện ${unpushedBefore} commit chưa đẩy lên origin/main.`);
    }

    if (opts.dryRun) {
      log(`[DRY-RUN] changed=${changed.length}, unpushed=${unpushedBefore}`);
      return;
    }

    let createdCommit = false;
    if (changed.length > 0) {
      if (changed.some((f) => f.replace(/\\/g, '/') === 'db/seedCatalog.js')) {
        log('Phát hiện thay đổi db/seedCatalog.js -> chạy import-catalog.js...');
        runCmd('node', ['scripts/import-catalog.js']);
        if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) {
          log('Đang đồng bộ catalog lên Turso Cloud...');
          runCmd('node', ['scripts/sync-to-turso.js']);
        }
      }

      const existingTargets = WATCH_TARGETS.filter((t) => fs.existsSync(path.join(ROOT, t)));
      runCmd('git', ['-c', 'core.safecrlf=false', 'add', '--', ...existingTargets]);
      const staged = runCmd('git', ['diff', '--cached', '--name-only'], true).trim();
      if (staged) {
        const commitMsg = `chore(auto-deploy): sync ${nowStr()}`;
        runCmd('git', ['commit', '-m', commitMsg]);
        createdCommit = true;
      }
    }

    const unpushedAfter = getUnpushedCommitCount();
    if (createdCommit || unpushedAfter > 0) {
      log('Đang đẩy lên GitHub (origin main) để kích hoạt Render auto-deploy...');
      runCmd('git', ['push', 'origin', 'main']);
      log('✅ Đã push lên GitHub main thành công -> Render tự động deploy!');

      const hookUrl = (process.env.RENDER_DEPLOY_HOOK_URL || '').trim();
      if (hookUrl) {
        log('Đang gọi RENDER_DEPLOY_HOOK_URL...');
        const res = await triggerRenderHook(hookUrl);
        log(`✅ Render deploy hook phản hồi HTTP ${res.status}`);
      }
    } else {
      log('Không có thay đổi nào được stage sau git add.');
    }
  } catch (err) {
    log(`❌ Lỗi auto-deploy: ${err.message || err}`);
  } finally {
    running = false;
    releaseProcessLock();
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

  await deployCycle(opts);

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
    if (rel === 'public') continue; // Tránh ngốn handle & I/O Windows trên 15.400+ file; chu kỳ setInterval vẫn kiểm tra public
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
