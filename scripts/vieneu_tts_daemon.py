# -*- coding: utf-8 -*-
"""VieNeu-TTS v3 Nano (ONNX CPU Offline, 11 voices) + Edge-TTS Daemon."""
from __future__ import annotations

import asyncio
import collections
import hmac
import http.server
import io
import json
import math
import os
import re
import struct
import threading
import time
import urllib.parse
import urllib.request
import wave
from pathlib import Path

import numpy as np

ROOT_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = Path(os.environ.get("VIENEU_NANO_DIR") or (ROOT_DIR / "tools" / "vieneu-nano"))
PORT = int(os.environ.get("TTS_DAEMON_PORT") or 47835)
BRIDGE_TOKEN = os.environ.get("TTS_BRIDGE_TOKEN", "").strip()
HF_BASE = "https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Nano/resolve/main/"

REQUIRED_FILES = [
    ("config.json", 1000),
    ("duration_predictor.onnx", 500_000),
    ("text_encoder.onnx", 20_000_000),
    ("codec_decoder.onnx", 80_000_000),
    ("vector_estimator.onnx", 120_000_000),
]

EDGE_VOICES = {
    "edge:hoaimy": {"id": "edge:hoaimy", "label": "Hoài My (Microsoft Neural)", "desc": "Nữ · Miền Nam · Tự nhiên (Cần Internet)", "gender": "female", "lang": "vi", "edgeVoice": "vi-VN-HoaiMyNeural", "offline": False},
    "edge:namminh": {"id": "edge:namminh", "label": "Nam Minh (Microsoft Neural)", "desc": "Nam · Miền Bắc · Tự nhiên (Cần Internet)", "gender": "male", "lang": "vi", "edgeVoice": "vi-VN-NamMinhNeural", "offline": False},
    "edge:jenny": {"id": "edge:jenny", "label": "Jenny (English Neural)", "desc": "Nữ · Tiếng Anh · Thuật ngữ y khoa (Cần Internet)", "gender": "female", "lang": "en", "edgeVoice": "en-US-JennyNeural", "offline": False},
    "edge:guy": {"id": "edge:guy", "label": "Guy (English Neural)", "desc": "Nam · Tiếng Anh · Thuật ngữ y khoa (Cần Internet)", "gender": "male", "lang": "en", "edgeVoice": "en-US-GuyNeural", "offline": False},
}

DEFAULT_NANO_ROSTER = [
    {"id": "nano:Minh Quân", "name": "Minh Quân", "label": "Minh Quân (VieNeu Nano)", "desc": "Nam · Bắc · Phong cách tự nhiên", "gender": "male", "offline": True},
    {"id": "nano:Adam", "name": "Adam", "label": "Adam (VieNeu Nano)", "desc": "Nam · Nam · Giọng đọc tự nhiên", "gender": "male", "offline": True},
    {"id": "nano:Ái Hân", "name": "Ái Hân", "label": "Ái Hân (VieNeu Nano)", "desc": "Nữ · Nam · Phong cách tin tức", "gender": "female", "offline": True},
    {"id": "nano:Mỹ Duyên", "name": "Mỹ Duyên", "label": "Mỹ Duyên (VieNeu Nano)", "desc": "Nữ · Bắc · Phong cách đọc truyện", "gender": "female", "offline": True},
    {"id": "nano:Đức Trí", "name": "Đức Trí", "label": "Đức Trí (VieNeu Nano)", "desc": "Nam · Bắc · Phong cách đọc truyện", "gender": "male", "offline": True},
    {"id": "nano:Hữu Quân", "name": "Hữu Quân", "label": "Hữu Quân (VieNeu Nano)", "desc": "Nam · Bắc · Phong cách tin tức", "gender": "male", "offline": True},
    {"id": "nano:Xuân Tiên", "name": "Xuân Tiên", "label": "Xuân Tiên (VieNeu Nano)", "desc": "Nữ · Bắc · Phong cách tin tức", "gender": "female", "offline": True},
    {"id": "nano:Mai Anh", "name": "Mai Anh", "label": "Mai Anh (VieNeu Nano)", "desc": "Nữ · Bắc · Phong cách tin tức", "gender": "female", "offline": True},
    {"id": "nano:Trúc Ly", "name": "Trúc Ly", "label": "Trúc Ly (VieNeu Nano)", "desc": "Nữ · Bắc · Phong cách tự nhiên", "gender": "female", "offline": True},
    {"id": "nano:Anh Khôi", "name": "Anh Khôi", "label": "Anh Khôi (VieNeu Nano)", "desc": "Nam · Bắc · Phong cách kể chuyện", "gender": "male", "offline": True},
    {"id": "nano:Mạnh Dũng", "name": "Mạnh Dũng", "label": "Mạnh Dũng (VieNeu Nano)", "desc": "Nam · Bắc · Phong cách tự nhiên", "gender": "male", "offline": True},
]

_EMOTION_TAG_TO_K = {
    "chuckle": 1, "cười": 1, "cuoi": 1,
    "sigh": 2, "thở dài": 2, "tho dai": 2,
    "clear throat": 3, "hắng giọng": 3, "hang giong": 3,
}
_EMOTION_SPLIT_RE = re.compile(r"(\[[^\]]+\]|<\|emotion_\d+\|>)")
_ABBR = {"al", "vd", "ts", "bs", "ths", "pgs", "gs", "dr", "mr", "mrs", "e.g", "i.e", "tr", "fig", "vol", "no", "st", "spp", "sp", "var", "cf", "vs", "ca"}
_SENT_END = re.compile(r"[.!?…]+[\"”’)\]]*\s+|\n+")


def trim_and_fade(wav: np.ndarray, sr: int = 24000, thresh_db: float = -45.0, keep_s: float = 0.04, fade_s: float = 0.015) -> np.ndarray:
    if wav.size == 0:
        return wav
    win = max(1, int(0.01 * sr))
    n_win = wav.size // win
    if n_win > 0:
        env = np.abs(wav[: n_win * win]).reshape(n_win, win).mean(1)
        above = np.flatnonzero(env > 10 ** (thresh_db / 20.0))
        if above.size:
            lead = int(above[0]) * win
            tail = wav.size - (int(above[-1]) + 1) * win
            keep = int(keep_s * sr)
            a = max(0, lead - keep)
            b = wav.size - max(0, tail - keep)
            wav = np.array(wav[a:b], dtype=np.float32, copy=True)
    n = min(int(fade_s * sr), wav.size // 2)
    if n > 0:
        ramp = (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))).astype(np.float32)
        wav[:n] *= ramp
        wav[-n:] *= ramp[::-1]
    return wav


def float_to_wav_bytes(wav: np.ndarray, sr: int = 24000) -> bytes:
    pcm = (np.clip(wav, -1.0, 1.0) * 32767.0).astype("<i2")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


def split_text_chunks(text: str, max_len: int = 155) -> list[str]:
    text = re.sub(r"\s+", " ", (text or "").strip())
    if not text:
        return []
    if len(text) <= max_len:
        return [text]
    chunks: list[str] = []
    pos = 0
    n = len(text)

    def push_seg(s: int, e: int) -> None:
        while e - s > max_len:
            seg = text[s:s + max_len]
            cut = max(seg.rfind(", "), seg.rfind("; "), seg.rfind(": "))
            if cut < max_len // 3:
                cut = seg.rfind(" ")
            if cut <= 0:
                cut = max_len - 1
            piece = text[s:s + cut + 1].strip()
            if piece:
                chunks.append(piece)
            s = s + cut + 1
            while s < e and text[s].isspace():
                s += 1
        tail = text[s:e].strip()
        if tail and re.search(r"\w", tail):
            chunks.append(tail)

    for m in _SENT_END.finditer(text):
        e = m.end()
        if m.group().startswith(".") and not m.group().startswith(".."):
            before = text[max(pos, m.start() - 6):m.start()].split(" ")[-1].lower()
            after = text[e:e + 1]
            if before in _ABBR or (after and (after.islower() or after.isdigit())):
                continue
        push_seg(pos, e)
        pos = e
    if pos < n:
        push_seg(pos, n)
    return chunks or [text[:max_len]]


def load_vnv1_voices(bin_path: Path) -> tuple[np.ndarray, np.ndarray, dict, list[dict]]:
    raw = bin_path.read_bytes()
    if raw[:4] != b"VNV1":
        raise ValueError("Invalid nano_voices.bin magic header")
    count = struct.unpack(">I", raw[4:8])[0]
    pos = 8
    null_spk = None
    null_style = None
    voices: dict[str, dict] = {}
    roster: list[dict] = []
    for _ in range(count):
        id_len = struct.unpack(">H", raw[pos:pos + 2])[0]; pos += 2
        vid = raw[pos:pos + id_len].decode("utf-8"); pos += id_len
        desc_len = struct.unpack(">H", raw[pos:pos + 2])[0]; pos += 2
        vdesc = raw[pos:pos + desc_len].decode("utf-8"); pos += desc_len
        gen_len = struct.unpack(">H", raw[pos:pos + 2])[0]; pos += 2
        vgen = raw[pos:pos + gen_len].decode("utf-8"); pos += gen_len
        spk = np.frombuffer(raw, dtype=">f4", count=192, offset=pos).astype(np.float32).reshape(1, 192)
        pos += 192 * 4
        style = np.frombuffer(raw, dtype=">f4", count=50 * 256, offset=pos).astype(np.float32).reshape(1, 50, 256)
        pos += 50 * 256 * 4
        if vid == "__null__":
            null_spk = spk
            null_style = style
        else:
            voices[vid] = {"spk": spk, "style": style, "desc": vdesc, "gender": vgen}
            roster.append({
                "id": f"nano:{vid}",
                "name": vid,
                "label": f"{vid} (VieNeu Nano)",
                "desc": vdesc,
                "gender": vgen,
                "offline": True,
            })
    if null_spk is None or null_style is None:
        raise ValueError("nano_voices.bin missing __null__ speaker")
    return null_spk, null_style, voices, roster


class VieNeuNanoEngine:
    SAMPLE_RATE = 24000

    def __init__(self, model_dir: Path):
        import onnxruntime as ort
        from sea_g2p import SEAPipeline

        self._lock = threading.RLock()
        self.model_dir = model_dir
        self.cfg = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
        self.vocab: dict[str, int] = self.cfg["vocab"]
        self.bos = int(self.cfg["bos_id"])
        self.eos = int(self.cfg["eos_id"])
        self.pad = int(self.cfg["pad_id"])
        self.fps = float(self.cfg.get("flow_fps", 24000 / 256 / 6))
        self.emotion_map: dict[str, str] = dict(self.cfg.get("emotion_tags", {}))

        self.null_spk, self.null_style, self.voices, self.roster = load_vnv1_voices(model_dir / "nano_voices.bin")

        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        so.inter_op_num_threads = 1
        so.add_session_config_entry("session.intra_op.allow_spinning", "0")
        so.intra_op_num_threads = min(max((os.cpu_count() or 4) // 2, 1), 8)
        so.log_severity_level = 3
        prov = ["CPUExecutionProvider"]

        self.s_text = ort.InferenceSession(str(model_dir / "text_encoder.onnx"), so, providers=prov)
        self.s_dur = ort.InferenceSession(str(model_dir / "duration_predictor.onnx"), so, providers=prov)
        self.s_ve = ort.InferenceSession(str(model_dir / "vector_estimator.onnx"), so, providers=prov)
        self.s_dec = ort.InferenceSession(str(model_dir / "codec_decoder.onnx"), so, providers=prov)

        null_ids = np.array([[self.bos, self.eos]], dtype=np.int64)
        self._null_ctx = self.s_text.run(None, {"ids": null_ids, "style": self.null_style})[0]
        self._null_mask = null_ids != self.pad
        self.pipeline = SEAPipeline(lang="vi")
        self.last_rtf = 0.0

    def phonemize(self, text: str) -> str:
        parts = _EMOTION_SPLIT_RE.split(text)
        out: list[str] = []
        for p in parts:
            if not p:
                continue
            if p.startswith("[") and p.endswith("]"):
                k = _EMOTION_TAG_TO_K.get(p[1:-1].strip().lower())
                if k is not None:
                    out.append(f"<|emotion_{k}|>")
                    continue
            if p.startswith("<|emotion_") and p.endswith("|>"):
                out.append(p)
                continue
            ph = self.pipeline.run(p, punc_norm=True)
            if ph:
                out.append(ph)
        return " ".join(out)

    def encode_phones(self, phones: str) -> np.ndarray:
        s = phones
        for tag, ch in self.emotion_map.items():
            s = s.replace(tag, ch)
        ids = [self.bos]
        for ch in s:
            idx = self.vocab.get(ch)
            if idx is not None:
                ids.append(idx)
        ids.append(self.eos)
        return np.array([ids], dtype=np.int64)

    def _infer_chunk(self, text: str, spk: np.ndarray, style: np.ndarray, steps: int, cfg: float, sway: float, speed: float) -> np.ndarray:
        phonemes = self.phonemize(text)
        ids = self.encode_phones(phonemes)
        mask = ids != self.pad
        ctx = self.s_text.run(None, {"ids": ids, "style": style})[0]
        log_s = float(self.s_dur.run(None, {"ctx": ctx, "ctx_mask": mask, "spk": spk})[0][0])
        secs = min(math.exp(log_s) / max(float(speed), 0.25), 15.0)
        t_frames = max(2, int(round(secs * self.fps)))
        rng = np.random.default_rng()
        x = rng.standard_normal((1, 144, t_frames)).astype(np.float32)
        n = max(1, int(steps))
        u = np.linspace(0.0, 1.0, n + 1, dtype=np.float64)
        tg = u + float(sway) * (np.cos(np.pi / 2 * u) - 1 + u)
        for i in range(n):
            t = np.array([tg[i]], dtype=np.float32)
            v = self.s_ve.run(None, {"x": x, "t": t, "ctx": ctx, "ctx_mask": mask, "spk": spk, "style": style})[0]
            if cfg > 0:
                vu = self.s_ve.run(None, {"x": x, "t": t, "ctx": self._null_ctx, "ctx_mask": self._null_mask, "spk": self.null_spk, "style": self.null_style})[0]
                v = vu + float(cfg) * (v - vu)
            x = x + np.float32(tg[i + 1] - tg[i]) * v
        wav = self.s_dec.run(None, {"x": x})[0][0, 0]
        return trim_and_fade(np.clip(wav, -1.0, 1.0).astype(np.float32), self.SAMPLE_RATE)

    def synthesize(self, text: str, voice_name: str = "Minh Quân", steps: int = 8, cfg: float = 3.0, sway: float = -1.0, speed: float = 1.0) -> bytes:
        v = self.voices.get(voice_name) or self.voices.get("Minh Quân") or next(iter(self.voices.values()))
        chunks = split_text_chunks(text, max_len=155)
        if not chunks:
            return float_to_wav_bytes(np.zeros(2400, dtype=np.float32), self.SAMPLE_RATE)
        t0 = time.perf_counter()
        parts: list[np.ndarray] = []
        gap = np.zeros(int(0.16 * self.SAMPLE_RATE), dtype=np.float32)
        with self._lock:
            for idx, ch in enumerate(chunks):
                wav = self._infer_chunk(ch, v["spk"], v["style"], steps, cfg, sway, speed)
                if idx > 0 and wav.size:
                    parts.append(gap)
                if wav.size:
                    parts.append(wav)
        full = np.concatenate(parts) if parts else np.zeros(2400, dtype=np.float32)
        elapsed = time.perf_counter() - t0
        dur = max(0.05, full.size / self.SAMPLE_RATE)
        self.last_rtf = round(elapsed / dur, 3)
        return float_to_wav_bytes(full, self.SAMPLE_RATE)


class TTSServiceState:
    def __init__(self):
        self.lock = threading.Lock()
        self.engine: VieNeuNanoEngine | None = None
        self.downloading = False
        self.have_bytes = 0
        self.total_bytes = sum(sz for _, sz in REQUIRED_FILES)
        self.error = ""
        self.cache: collections.OrderedDict[tuple, tuple[str, bytes]] = collections.OrderedDict()
        self.max_cache = 160

    def files_ready(self) -> bool:
        if not (MODEL_DIR / "nano_voices.bin").is_file():
            return False
        for fn, min_sz in REQUIRED_FILES:
            p = MODEL_DIR / fn
            if not p.is_file() or p.stat().st_size < min_sz:
                return False
        return True

    def ensure_engine(self) -> VieNeuNanoEngine:
        with self.lock:
            if self.engine is not None:
                return self.engine
            if not self.files_ready():
                raise RuntimeError("Model VieNeu Nano chưa tải xong. Vui lòng tải model trước.")
            self.engine = VieNeuNanoEngine(MODEL_DIR)
            self.error = ""
            return self.engine

    def start_download(self) -> None:
        with self.lock:
            if self.downloading or self.files_ready():
                return
            self.downloading = True
            self.error = ""
            self.have_bytes = 0
        threading.Thread(target=self._download_worker, daemon=True).start()

    def _download_worker(self) -> None:
        try:
            MODEL_DIR.mkdir(parents=True, exist_ok=True)
            done_bytes = 0
            for fn, min_sz in REQUIRED_FILES:
                dest = MODEL_DIR / fn
                if dest.is_file() and dest.stat().st_size >= min_sz:
                    done_bytes += dest.stat().st_size
                    self.have_bytes = done_bytes
                    continue
                part = MODEL_DIR / (fn + ".part")
                req = urllib.request.Request(HF_BASE + fn, headers={"User-Agent": "TuHocBS-TTS/1.0"})
                with urllib.request.urlopen(req, timeout=180) as r, open(part, "wb") as out:
                    while True:
                        chunk = r.read(262144)
                        if not chunk:
                            break
                        out.write(chunk)
                        self.have_bytes = done_bytes + part.stat().st_size
                if part.stat().st_size < min_sz:
                    raise RuntimeError(f"File {fn} tải không đầy đủ.")
                os.replace(part, dest)
                done_bytes += dest.stat().st_size
                self.have_bytes = done_bytes
        except Exception as exc:
            self.error = str(exc)
        finally:
            self.downloading = False

    def status_dict(self) -> dict:
        ready = self.files_ready()
        roster = self.engine.roster if self.engine else DEFAULT_NANO_ROSTER
        return {
            "ok": True,
            "ready": ready,
            "loaded": self.engine is not None,
            "downloading": self.downloading,
            "haveBytes": self.have_bytes,
            "totalBytes": self.total_bytes,
            "error": self.error,
            "lastRtf": self.engine.last_rtf if self.engine else 0.0,
            "nanoVoices": roster,
            "edgeVoices": [EDGE_VOICES["edge:hoaimy"], EDGE_VOICES["edge:namminh"]],
            "enVoices": [EDGE_VOICES["edge:jenny"], EDGE_VOICES["edge:guy"]],
        }


STATE = TTSServiceState()


def synth_edge(text: str, edge_voice: str, rate_pct: int = 0) -> bytes:
    import edge_tts

    rate_str = f"{rate_pct:+d}%"

    async def _run() -> bytes:
        comm = edge_tts.Communicate(text, edge_voice, rate=rate_str)
        chunks = []
        async for item in comm.stream():
            if item.get("type") == "audio":
                chunks.append(item["data"])
        return b"".join(chunks)

    return asyncio.run(asyncio.wait_for(_run(), timeout=25))


class DaemonHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code: int, body: bytes | str | dict, ctype: str = "application/json; charset=utf-8", extra: dict | None = None):
        if isinstance(body, dict):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _is_tunneled(self) -> bool:
        return bool(
            self.headers.get("Cf-Connecting-Ip")
            or self.headers.get("Cf-Ray")
            or self.headers.get("X-Forwarded-For")
        )

    def _check_bridge_auth(self, require_token: bool = False) -> bool:
        if not BRIDGE_TOKEN:
            return True
        if not require_token and not self._is_tunneled():
            return True
        provided = (self.headers.get("X-TTS-Bridge-Token") or "").strip()
        if not provided or not hmac.compare_digest(provided, BRIDGE_TOKEN):
            self._send(401, {"error": "Unauthorized TTS bridge"})
            return False
        return True

    def do_GET(self):
        if not self._check_bridge_auth(require_token=False):
            return
        path = urllib.parse.urlparse(self.path).path
        if path in ("/health", "/status"):
            return self._send(200, STATE.status_dict())
        return self._send(404, {"error": "not found"})

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if not self._check_bridge_auth(require_token=(path in ("/synthesize", "/download"))):
            return
        n = int(self.headers.get("Content-Length") or 0)
        if n > 1024 * 1024:
            return self._send(413, {"error": "Payload too large"})
        raw = self.rfile.read(n) if n else b""
        try:
            body = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            return self._send(400, {"error": "Invalid JSON"})

        if path == "/download":
            STATE.start_download()
            return self._send(200, STATE.status_dict())

        if path == "/synthesize":
            text = str(body.get("text") or "").strip()
            if not text:
                return self._send(400, {"error": "Thiếu nội dung văn bản."})
            if len(text) > 1500:
                text = text[:1500]
            voice = str(body.get("voice") or "nano:Minh Quân")
            quality = str(body.get("quality") or "fast")
            try:
                model_speed = float(body.get("modelSpeed") or 1.0)
            except Exception:
                model_speed = 1.0
            model_speed = max(0.6, min(1.8, model_speed))
            steps = 16 if quality == "high" else 8
            sway = 0.0 if quality == "high" else -1.0

            cache_key = (voice, steps, round(model_speed, 2), text)
            with STATE.lock:
                cached = STATE.cache.get(cache_key)
                if cached is not None:
                    STATE.cache.move_to_end(cache_key)
            if cached is not None:
                ctype, audio_bytes = cached
                return self._send(200, audio_bytes, ctype, {"X-TTS-Cache": "hit", "X-TTS-Engine": voice})

            try:
                if voice in EDGE_VOICES:
                    rate_pct = int(round((model_speed - 1.0) * 100))
                    audio_bytes = synth_edge(text, EDGE_VOICES[voice]["edgeVoice"], rate_pct)
                    ctype = "audio/mpeg"
                    rtf = "0.0"
                else:
                    vname = voice[5:] if voice.startswith("nano:") else voice
                    eng = STATE.ensure_engine()
                    audio_bytes = eng.synthesize(text, voice_name=vname, steps=steps, cfg=3.0, sway=sway, speed=model_speed)
                    ctype = "audio/wav"
                    rtf = str(eng.last_rtf)

                with STATE.lock:
                    STATE.cache[cache_key] = (ctype, audio_bytes)
                    while len(STATE.cache) > STATE.max_cache:
                        STATE.cache.popitem(last=False)

                return self._send(200, audio_bytes, ctype, {"X-TTS-RTF": rtf, "X-TTS-Engine": voice})
            except Exception as exc:
                return self._send(500, {"error": str(exc)})

        return self._send(404, {"error": "not found"})


class ThreadedServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    srv = ThreadedServer(("127.0.0.1", PORT), DaemonHandler)
    print(f"VieNeu TTS Daemon listening on http://127.0.0.1:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
