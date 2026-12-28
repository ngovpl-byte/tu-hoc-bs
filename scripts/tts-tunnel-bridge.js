'use strict';

require('../db/loadEnv');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { initDb } = require('../db/database');

const ROOT = path.resolve(__dirname, '..');
const TOOLS_DIR = path.join(ROOT, 'tools');
const CLOUDFLARED_EXE = path.join(TOOLS_DIR, 'cloudflared.exe');
const DAEMON_SCRIPT = path.join(ROOT, 'scripts', 'vieneu_tts_daemon.py');
const LOG_FILE = path.join(TOOLS_DIR, 'tts-bridge.log');
const PID_FILE = path.join(TOOLS_DIR, 'tts-bridge.pid');
const TOKEN_FILE = path.join(TOOLS_DIR, '.tts-bridge-token');
const DAEMON_PORT = Number(process.env.TTS_DAEMON_PORT || 47835);
const DAEMON_URL = `http://127.0.0.1:${DAEMON_PORT}`;

function getOrCreateBridgeToken() {
  const envToken = String(process.env.TTS_BRIDGE_TOKEN || '').trim();
  if (envToken) return envToken;
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      const saved = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
      if (saved) return saved;
    }
  } catch (e) { /* ignore */ }
  const generated = crypto.randomBytes(16).toString('hex');
  try {
    fs.mkdirSync(TOOLS_DIR, { recursive: true });
    fs.writeFileSync(TOKEN_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  } catch (e) { /* ignore */ }
  return generated;
}

const bridgeToken = getOrCreateBridgeToken();

let daemonProc = null;
let tunnelProc = null;
let currentTunnelUrl = '';
let shuttingDown = false;

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.mkdirSync(TOOLS_DIR, { recursive: true });
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) {
      const tail = fs.readFileSync(LOG_FILE, 'utf8').slice(-128 * 1024);
      fs.writeFileSync(LOG_FILE, tail, 'utf8');
    }
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch (e) {}
}

async function ping(url, timeoutMs = 2500) {
  try {
    const headers = bridgeToken ? { 'X-TTS-Bridge-Token': bridgeToken } : {};
    const r = await fetch(`${url}/health`, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function ensureCloudflared() {
  if (fs.existsSync(CLOUDFLARED_EXE)) return;
  fs.mkdirSync(TOOLS_DIR, { recursive: true });
  log('Đang tải cloudflared.exe chính thức...');
  const dlUrl = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  const r = await fetch(dlUrl, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`Không tải được cloudflared.exe (${r.status})`);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(CLOUDFLARED_EXE + '.part', buf);
  fs.renameSync(CLOUDFLARED_EXE + '.part', CLOUDFLARED_EXE);
  log(`Đã tải xong cloudflared.exe (${buf.length} bytes).`);
}

function getPythonBin() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  if (process.platform === 'win32' && fs.existsSync('C:\\Python314\\python.exe')) {
    return 'C:\\Python314\\python.exe';
  }
  return 'python';
}

async function ensurePythonDaemon() {
  const st = await ping(DAEMON_URL, 1200);
  if (st && st.ok && st.ready) return st;

  if (!daemonProc || daemonProc.killed) {
    log('Đang khởi động Python VieNeu Nano daemon...');
    daemonProc = spawn(getPythonBin(), [DAEMON_SCRIPT], {
      cwd: ROOT,
      env: {
        ...process.env,
        TTS_DAEMON_PORT: String(DAEMON_PORT),
        TTS_BRIDGE_TOKEN: bridgeToken,
        PYTHONIOENCODING: 'utf-8',
      },
      stdio: 'ignore',
      windowsHide: true,
    });
    daemonProc.on('exit', (code) => {
      log(`Python daemon thoát (code=${code}).`);
      daemonProc = null;
    });
  }

  for (let i = 0; i < 40; i++) {
    const res = await ping(DAEMON_URL, 1500);
    if (res && res.ok) return res;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Python daemon không phản hồi.');
}

async function saveRemoteUrlToDb(tunnelUrl) {
  const db = await initDb();
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('tts_remote_url', ?)").run(tunnelUrl);
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('tts_bridge_token', ?)").run(bridgeToken);
  if (typeof db.flush === 'function') await db.flush();
  log(`Đã cập nhật tts_remote_url và tts_bridge_token lên ${db.isCloud ? 'Turso Cloud' : 'Local SQLite'}: ${tunnelUrl}`);
}

function startTunnel() {
  return new Promise((resolve, reject) => {
    if (tunnelProc && !tunnelProc.killed) {
      try { tunnelProc.kill(); } catch (e) {}
    }
    currentTunnelUrl = '';
    log('Đang mở Cloudflare Tunnel tới cổng ' + DAEMON_PORT + '...');
    const proc = spawn(CLOUDFLARED_EXE, ['tunnel', '--no-autoupdate', '--url', DAEMON_URL], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    tunnelProc = proc;
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Hết thời gian chờ URL trycloudflare.com'));
      }
    }, 35000);

    function handleChunk(chunk) {
      const text = chunk.toString('utf8');
      const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        currentTunnelUrl = m[0];
        resolve(currentTunnelUrl);
      }
    }

    proc.stdout.on('data', handleChunk);
    proc.stderr.on('data', handleChunk);
    proc.on('exit', (code) => {
      log(`Cloudflare Tunnel thoát (code=${code}).`);
      tunnelProc = null;
      currentTunnelUrl = '';
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`cloudflared thoát sớm (code=${code})`));
      }
    });
  });
}

async function bootBridge() {
  await ensureCloudflared();
  await ensurePythonDaemon();
  const url = await startTunnel();
  log('Tunnel URL: ' + url);
  // Đợi 3s cho Cloudflare Edge đăng ký route rồi ghi lên Turso Cloud (không phụ thuộc DNS nội mạng)
  await new Promise((r) => setTimeout(r, 3000));
  await saveRemoteUrlToDb(url);
}

function ensureSingleInstance() {
  try {
    fs.mkdirSync(TOOLS_DIR, { recursive: true });
    if (fs.existsSync(PID_FILE)) {
      const oldPid = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
      if (oldPid && oldPid !== process.pid) {
        try {
          process.kill(oldPid, 0);
          try { process.kill(oldPid, 'SIGTERM'); } catch (e) {}
        } catch (e) {}
      }
    }
    fs.writeFileSync(PID_FILE, String(process.pid), 'utf8');
  } catch (e) {}
}

async function main() {
  ensureSingleInstance();
  await bootBridge();
  setInterval(async () => {
    if (shuttingDown) return;
    try {
      const dOk = await ping(DAEMON_URL, 2000);
      if (!dOk || !dOk.ok) {
        log('Daemon mất phản hồi, đang khởi động lại...');
        await ensurePythonDaemon();
      }
      const tunnelAlive = tunnelProc && !tunnelProc.killed && tunnelProc.exitCode === null && !!currentTunnelUrl;
      if (!tunnelAlive) {
        log('Tunnel bị ngắt, đang mở lại...');
        await bootBridge();
      }
    } catch (err) {
      log('Lỗi giám sát cầu nối: ' + (err.message || err));
    }
  }, 60000);
}

process.on('SIGINT', () => {
  shuttingDown = true;
  if (tunnelProc) try { tunnelProc.kill(); } catch (e) {}
  if (daemonProc) try { daemonProc.kill(); } catch (e) {}
  process.exit(0);
});

main().catch((err) => {
  log('Khởi động cầu nối thất bại: ' + (err.stack || err.message || err));
  process.exit(1);
});
