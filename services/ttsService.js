'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DAEMON_SCRIPT = path.join(ROOT_DIR, 'scripts', 'vieneu_tts_daemon.py');
const MODEL_DIR = process.env.VIENEU_NANO_DIR
  ? path.resolve(process.env.VIENEU_NANO_DIR)
  : path.join(ROOT_DIR, 'tools', 'vieneu-nano');
const DAEMON_PORT = Number(process.env.TTS_DAEMON_PORT || 47835);
const DAEMON_BASE = `http://127.0.0.1:${DAEMON_PORT}`;

const NANO_VOICES = [
  { id: 'nano:Minh Quân', name: 'Minh Quân', label: 'Minh Quân (VieNeu Nano)', desc: 'Nam · Bắc · Phong cách tự nhiên', gender: 'male', offline: true },
  { id: 'nano:Adam', name: 'Adam', label: 'Adam (VieNeu Nano)', desc: 'Nam · Nam · Giọng đọc tự nhiên', gender: 'male', offline: true },
  { id: 'nano:Ái Hân', name: 'Ái Hân', label: 'Ái Hân (VieNeu Nano)', desc: 'Nữ · Nam · Phong cách tin tức', gender: 'female', offline: true },
  { id: 'nano:Mỹ Duyên', name: 'Mỹ Duyên', label: 'Mỹ Duyên (VieNeu Nano)', desc: 'Nữ · Bắc · Phong cách đọc truyện', gender: 'female', offline: true },
  { id: 'nano:Đức Trí', name: 'Đức Trí', label: 'Đức Trí (VieNeu Nano)', desc: 'Nam · Bắc · Phong cách đọc truyện', gender: 'male', offline: true },
  { id: 'nano:Hữu Quân', name: 'Hữu Quân', label: 'Hữu Quân (VieNeu Nano)', desc: 'Nam · Bắc · Phong cách tin tức', gender: 'male', offline: true },
  { id: 'nano:Xuân Tiên', name: 'Xuân Tiên', label: 'Xuân Tiên (VieNeu Nano)', desc: 'Nữ · Bắc · Phong cách tin tức', gender: 'female', offline: true },
  { id: 'nano:Mai Anh', name: 'Mai Anh', label: 'Mai Anh (VieNeu Nano)', desc: 'Nữ · Bắc · Phong cách tin tức', gender: 'female', offline: true },
  { id: 'nano:Trúc Ly', name: 'Trúc Ly', label: 'Trúc Ly (VieNeu Nano)', desc: 'Nữ · Bắc · Phong cách tự nhiên', gender: 'female', offline: true },
  { id: 'nano:Anh Khôi', name: 'Anh Khôi', label: 'Anh Khôi (VieNeu Nano)', desc: 'Nam · Bắc · Phong cách kể chuyện', gender: 'male', offline: true },
  { id: 'nano:Mạnh Dũng', name: 'Mạnh Dũng', label: 'Mạnh Dũng (VieNeu Nano)', desc: 'Nam · Bắc · Phong cách tự nhiên', gender: 'male', offline: true },
];

const EDGE_VOICES = [
  { id: 'edge:hoaimy', label: 'Hoài My (Microsoft Neural)', desc: 'Nữ · Miền Nam · Tự nhiên (Cần Internet)', gender: 'female', lang: 'vi', offline: false },
  { id: 'edge:namminh', label: 'Nam Minh (Microsoft Neural)', desc: 'Nam · Miền Bắc · Tự nhiên (Cần Internet)', gender: 'male', lang: 'vi', offline: false },
];

const EN_VOICES = [
  { id: 'edge:jenny', label: 'Jenny (English Neural)', desc: 'Nữ · Tiếng Anh · Thuật ngữ y khoa (Cần Internet)', gender: 'female', lang: 'en', offline: false },
  { id: 'edge:guy', label: 'Guy (English Neural)', desc: 'Nam · Tiếng Anh · Thuật ngữ y khoa (Cần Internet)', gender: 'male', lang: 'en', offline: false },
];

const REQUIRED_MODEL_FILES = [
  ['nano_voices.bin', 100000],
  ['config.json', 1000],
  ['duration_predictor.onnx', 500000],
  ['text_encoder.onnx', 20000000],
  ['codec_decoder.onnx', 80000000],
  ['vector_estimator.onnx', 120000000],
];

let daemonProc = null;
let startPromise = null;
let remoteCache = { url: '', token: '', at: 0 };
const googleCache = new Map();

function isModelReadyOnDisk() {
  try {
    for (const [fn, minSize] of REQUIRED_MODEL_FILES) {
      const p = path.join(MODEL_DIR, fn);
      if (!fs.existsSync(p)) return false;
      const st = fs.statSync(p);
      if (!st.isFile() || st.size < minSize) return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function getRemoteTtsConfig(db) {
  const envUrl = String(process.env.TTS_REMOTE_URL || '').trim().replace(/\/+$/, '');
  const envToken = String(process.env.TTS_BRIDGE_TOKEN || '').trim();
  if (envUrl) return { url: envUrl, token: envToken };
  if (process.env.NODE_ENV === 'test' || !db) return { url: '', token: envToken };
  if (Date.now() - remoteCache.at < 20000) {
    return { url: remoteCache.url, token: remoteCache.token };
  }
  try {
    let rawUrl = '';
    let rawToken = '';
    if (typeof db.getCachedSettings === 'function') {
      const settings = await db.getCachedSettings();
      rawUrl = settings && settings.tts_remote_url ? String(settings.tts_remote_url) : '';
      rawToken = settings && settings.tts_bridge_token ? String(settings.tts_bridge_token) : '';
    } else {
      const rows = await db.prepare("SELECT key, value FROM settings WHERE key IN ('tts_remote_url', 'tts_bridge_token')").all();
      for (const r of rows || []) {
        if (r.key === 'tts_remote_url') rawUrl = String(r.value || '');
        if (r.key === 'tts_bridge_token') rawToken = String(r.value || '');
      }
    }
    const cleanUrl = rawUrl.trim().replace(/\/+$/, '');
    const cleanToken = rawToken.trim() || envToken;
    remoteCache = {
      url: /^https?:\/\//i.test(cleanUrl) ? cleanUrl : '',
      token: cleanToken,
      at: Date.now(),
    };
  } catch (e) {
    remoteCache = { url: '', token: envToken, at: Date.now() };
  }
  return { url: remoteCache.url, token: remoteCache.token };
}

async function pingUrl(baseUrl, timeoutMs = 1500, bridgeToken = '') {
  if (!baseUrl) return null;
  try {
    const headers = bridgeToken ? { 'X-TTS-Bridge-Token': bridgeToken } : {};
    const r = await fetch(`${baseUrl}/health`, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

function getPythonCommand() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  if (process.platform === 'win32') {
    const py314 = 'C:\\Python314\\python.exe';
    if (fs.existsSync(py314)) return py314;
  }
  return 'python';
}

async function ensureDaemon() {
  const existing = await pingUrl(DAEMON_BASE, 1000);
  if (existing && existing.ok) return existing;

  if (startPromise) return startPromise;

  startPromise = (async () => {
    try {
      if (!fs.existsSync(DAEMON_SCRIPT)) {
        throw new Error('Không tìm thấy scripts/vieneu_tts_daemon.py');
      }
      const pyBin = getPythonCommand();
      const child = spawn(pyBin, [DAEMON_SCRIPT], {
        cwd: ROOT_DIR,
        env: {
          ...process.env,
          TTS_DAEMON_PORT: String(DAEMON_PORT),
          VIENEU_NANO_DIR: MODEL_DIR,
          PYTHONIOENCODING: 'utf-8',
        },
        stdio: 'ignore',
        windowsHide: true,
      });
      daemonProc = child;
      child.on('exit', () => {
        if (daemonProc === child) daemonProc = null;
      });
      if (typeof child.unref === 'function') child.unref();

      const deadline = Date.now() + 25000;
      while (Date.now() < deadline) {
        const st = await pingUrl(DAEMON_BASE, 1200);
        if (st && st.ok) return st;
        await new Promise((res) => {
          const t = setTimeout(res, 350);
          if (typeof t.unref === 'function') t.unref();
        });
      }
      throw new Error('Không khởi động được máy chủ giọng đọc VieNeu Nano.');
    } finally {
      startPromise = null;
    }
  })();

  return startPromise;
}

function splitForGoogle(text, maxLen = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const parts = [];
  let rest = clean;
  while (rest.length > maxLen) {
    const slice = rest.slice(0, maxLen);
    let cut = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf(', '), slice.lastIndexOf('; '), slice.lastIndexOf(': '));
    if (cut < maxLen / 3) cut = slice.lastIndexOf(' ');
    if (cut <= 0) cut = maxLen;
    parts.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

async function synthesizeGoogleNode(text, lang = 'vi') {
  const tl = lang === 'en' ? 'en' : 'vi';
  const key = `${tl}|${text}`;
  if (googleCache.has(key)) {
    const cached = googleCache.get(key);
    googleCache.delete(key);
    googleCache.set(key, cached);
    return {
      buffer: cached,
      contentType: 'audio/mpeg',
      engine: `google-${tl}`,
      rtf: '0',
      fallback: true,
    };
  }

  const chunks = splitForGoogle(text, 180);
  const bufs = [];
  for (const ch of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(ch)}`;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) {
      throw new Error(`Google TTS HTTP ${r.status}`);
    }
    bufs.push(Buffer.from(await r.arrayBuffer()));
  }
  const combined = Buffer.concat(bufs);
  if (combined.length < 100) {
    throw new Error('Google TTS trả về dữ liệu rỗng.');
  }

  googleCache.set(key, combined);
  if (googleCache.size > 120) {
    const firstKey = googleCache.keys().next().value;
    if (firstKey !== undefined) googleCache.delete(firstKey);
  }

  return {
    buffer: combined,
    contentType: 'audio/mpeg',
    engine: `google-${tl}`,
    rtf: '0',
    fallback: true,
  };
}

async function getVoicesStatus({ db = null, autostart = false } = {}) {
  const localDiskReady = isModelReadyOnDisk();
  const localLive = await pingUrl(DAEMON_BASE, 800);
  if (localLive && localLive.ok) {
    return { ...localLive, mode: 'local-vieneu', fallbackReady: true };
  }

  if (localDiskReady && autostart && process.env.NODE_ENV !== 'test') {
    try {
      const started = await ensureDaemon();
      if (started && started.ok) {
        return { ...started, mode: 'local-vieneu', fallbackReady: true };
      }
    } catch (e) {}
  }

  const remoteCfg = await getRemoteTtsConfig(db);
  if (remoteCfg.url) {
    const remoteLive = await pingUrl(remoteCfg.url, 2500, remoteCfg.token);
    if (remoteLive && remoteLive.ok && remoteLive.ready) {
      return { ...remoteLive, mode: 'remote-vieneu', fallbackReady: true };
    }
  }

  return {
    ok: true,
    ready: localDiskReady,
    loaded: false,
    downloading: false,
    haveBytes: 0,
    totalBytes: 281699969,
    error: '',
    lastRtf: 0,
    mode: localDiskReady ? 'local-vieneu' : 'cloud-fallback',
    fallbackReady: true,
    nanoVoices: NANO_VOICES,
    edgeVoices: EDGE_VOICES,
    enVoices: EN_VOICES,
  };
}

async function triggerDownload() {
  await ensureDaemon();
  const headers = { 'Content-Type': 'application/json' };
  const envToken = String(process.env.TTS_BRIDGE_TOKEN || '').trim();
  if (envToken) headers['X-TTS-Bridge-Token'] = envToken;
  const r = await fetch(`${DAEMON_BASE}/download`, {
    method: 'POST',
    headers,
    body: '{}',
    signal: AbortSignal.timeout(15000),
  });
  return await r.json();
}

async function forwardSynthesize(baseUrl, payload, timeoutMs = 35000, bridgeToken = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (bridgeToken) headers['X-TTS-Bridge-Token'] = bridgeToken;
  const r = await fetch(`${baseUrl}/synthesize`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) {
    let msg = `TTS lỗi (${r.status})`;
    try {
      const j = await r.json();
      if (j && j.error) msg = j.error;
    } catch (e) {}
    throw new Error(msg);
  }
  const arrBuf = await r.arrayBuffer();
  return {
    buffer: Buffer.from(arrBuf),
    contentType: r.headers.get('content-type') || 'audio/wav',
    engine: r.headers.get('x-tts-engine') || payload.voice,
    rtf: r.headers.get('x-tts-rtf') || '0',
    fallback: false,
  };
}

async function synthesizeSpeech({ db = null, text, voice = 'nano:Minh Quân', quality = 'fast', modelSpeed = 1.0 }) {
  const payload = { text, voice, quality, modelSpeed };
  const isEnVoice = voice === 'edge:jenny' || voice === 'edge:guy';

  // 1. Ưu tiên Python daemon cục bộ nếu máy hiện tại có model VieNeu Nano
  const envToken = String(process.env.TTS_BRIDGE_TOKEN || '').trim();
  if (isModelReadyOnDisk()) {
    try {
      await ensureDaemon();
      return await forwardSynthesize(DAEMON_BASE, payload, 45000, envToken);
    } catch (e) {
      // Thử sang cầu nối hoặc fallback bên dưới
    }
  }

  // 2. Nếu đang chạy trên cloud (Render), chuyển tiếp về cầu nối máy tính mở lâu dài
  const remoteCfg = await getRemoteTtsConfig(db);
  if (remoteCfg.url) {
    try {
      return await forwardSynthesize(remoteCfg.url, payload, 35000, remoteCfg.token);
    } catch (e) {
      // Nếu tunnel tạm ngắt, tự động chuyển sang giọng Việt Node.js bên dưới
    }
  }

  // 3. Dự phòng 100% Node.js: luôn trả tiếng Việt chuẩn (không bao giờ trả 500 khiến trình duyệt đọc giọng Anh)
  return await synthesizeGoogleNode(text, isEnVoice ? 'en' : 'vi');
}

function closeTtsService() {
  if (daemonProc && !daemonProc.killed) {
    try {
      daemonProc.kill('SIGTERM');
    } catch (e) {}
    daemonProc = null;
  }
}

module.exports = {
  NANO_VOICES,
  EDGE_VOICES,
  EN_VOICES,
  isModelReadyOnDisk,
  getVoicesStatus,
  triggerDownload,
  synthesizeSpeech,
  synthesizeGoogleNode,
  closeTtsService,
};
