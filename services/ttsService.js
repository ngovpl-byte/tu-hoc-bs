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

async function pingDaemon(timeoutMs = 1500) {
  try {
    const r = await fetch(`${DAEMON_BASE}/health`, { signal: AbortSignal.timeout(timeoutMs) });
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
  const existing = await pingDaemon(1000);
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
        const st = await pingDaemon(1200);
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

async function getVoicesStatus({ autostart = false } = {}) {
  const live = await pingDaemon(800);
  if (live && live.ok) return live;

  if (autostart && process.env.NODE_ENV !== 'test') {
    try {
      return await ensureDaemon();
    } catch (e) {
      return {
        ok: true,
        ready: isModelReadyOnDisk(),
        loaded: false,
        downloading: false,
        haveBytes: 0,
        totalBytes: 281699969,
        error: e.message || 'Chưa kết nối được Python TTS daemon',
        lastRtf: 0,
        nanoVoices: NANO_VOICES,
        edgeVoices: EDGE_VOICES,
        enVoices: EN_VOICES,
      };
    }
  }

  return {
    ok: true,
    ready: isModelReadyOnDisk(),
    loaded: false,
    downloading: false,
    haveBytes: 0,
    totalBytes: 281699969,
    error: '',
    lastRtf: 0,
    nanoVoices: NANO_VOICES,
    edgeVoices: EDGE_VOICES,
    enVoices: EN_VOICES,
  };
}

async function triggerDownload() {
  await ensureDaemon();
  const r = await fetch(`${DAEMON_BASE}/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(15000),
  });
  return await r.json();
}

async function synthesizeSpeech({ text, voice = 'nano:Minh Quân', quality = 'fast', modelSpeed = 1.0 }) {
  await ensureDaemon();
  const r = await fetch(`${DAEMON_BASE}/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, quality, modelSpeed }),
    signal: AbortSignal.timeout(45000),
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
    engine: r.headers.get('x-tts-engine') || voice,
    rtf: r.headers.get('x-tts-rtf') || '0',
  };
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
  closeTtsService,
};
