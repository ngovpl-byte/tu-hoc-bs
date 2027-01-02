#!/usr/bin/env python3
"""
Extract, finalize, and publish the 6 newly translated Kaplan USMLE books (Jan 02, 2027)
from C:/Users/phucl/Desktop/cần dịch/sách đã dịch into e:/kiem tien/tu-hoc-bs/public/apps/<slug>/.
"""

import argparse
import hashlib
import io
import json
import logging
import re
import sqlite3
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from PIL import Image, ImageStat
import pdfplumber
from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.CRITICAL)

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
DB_PATH = Path(r"e:\kiem tien\tu-hoc-bs\db\tuhocbs.db")
FOLDER_ID = "196EIy7xwBxKmNOb7qv90qfsNeLwSErOV"
SCRATCH_DIR = Path(
    r"C:\Users\phucl\.gemini\antigravity\brain\5a8cc1fb-f26d-4608-9769-984d34fa1fb5\scratch"
)
TEMPLATE_HTML = Path(
    r"C:\Users\phucl\.gemini\config\skills\dung-app-hoc-sach\resources\app_template.html"
)

NS_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS_A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
NS_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

RE_MOJIBAKE = re.compile(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ä[\x80-\xbf]|Æ[\x80-\xbf]|á»|áº|â€|â€“|â€”|â€™")
RE_FOREIGN = re.compile(
    r"[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]"
)
RE_PUA = re.compile(r"[\uE000-\uF8FF]")
RE_CTRL = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")
RE_OCR_JUNK = re.compile(r"(?:[|~`^\\]{3,}|[?]{3,}|[!]{3,}|[_]{5,})")
RE_BROKEN_OCR = re.compile(
    r"(?:\b[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\s+){3,}[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\b"
)
RE_BROKEN_HYPHEN = re.compile(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b")

RE_FRONT_MATTER = re.compile(
    r"(?:Copyright\s*©?|©\s*\d{4}\s+selection|All\s+rights\s+reserved|"
    r"CRC\s+Press|Taylor\s*&\s*Francis|McGraw-Hill|accessmedicine\.com|"
    r"Broken\s+Sound\s+Parkway|Hackerbrücke|All\s+business\s+correspondence|"
    r"OVERVIEW\s+OF\s+NEW\s+EDITION|\bISBN[\s:-]*97[89]|"
    r"Park\s+Square,\s*Milton\s+Park|"
    r"Người\s+đóng\s+góp|Giới\s+thiệu\s+về\s+các\s+tác\s+giả|CÁCH\s+TẬN\s+DỤNG\s+TỐI\s+ĐA\s+CUỐN\s+SÁCH|"
    r"Common\s+Abbreviations|Lời\s+tựa|Lời\s+nói\s+đầu|\bMục\s+lục\b|"
    r"\bContributors\b|\bPreface\b|\bAcknowledgments\b|—\s*Trang\s+\d+\s*—)",
    re.IGNORECASE,
)
RE_TOC_DOTS = re.compile(r"\.\.\.\s*\d+\s*\d+\.\d+\.\d+")
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)
RE_REF_HEADER = re.compile(
    r"^\s*(?:TÀI\s+LIỆU\s+THAM\s+KHẢO|TÀI\s+LIỆU\s+ĐỌC\s+THÊM|ĐỌC\s+THÊM|"
    r"Tài\s+liệu\s+tham\s+khảo|References|REFERENCES|Bibliography|BIBLIOGRAPHY|"
    r"SUGGESTED\s+READINGS?|FURTHER\s+READING)\s*[:：]?\s*$",
    re.IGNORECASE,
)
RE_INDEX_HEADER = re.compile(r"^\s*(?:CHỈ\s+MỤC|MỤC\s+LỤC\s+TRA\s+CỨU|INDEX)\s*$", re.IGNORECASE)
RE_PAGE_MARKER = re.compile(r"^—\s*Trang\s+(\d+)\s*—$")
RE_BLANK_PAGE = re.compile(r"^Trang này được để trống một cách cố ý\.?$", re.IGNORECASE)
RE_PDF_JUNK = re.compile(
    r"(?:USMLE\s+Step\s+[123][\w\s.,\-]*\.indb\s+\d+.*|"
    r"\d{1,2}/\d{1,2}/\d{2,4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)|"
    r"^\s*Page\s+\d+\s*$|"
    r"z-library\.sk|1lib\.sk|z-lib\.sk|Downloaded\s+from|watermark)",
    re.IGNORECASE,
)
RE_RUNNING_HEADER = re.compile(
    r"^(?:Anatomy\s+Pharmacology\s+Physiology.*|"
    r"Anatomy\s+Immunology|Pharmacology\s+Biochemistry|"
    r"Pathology\s+Microbiology|Behavioral\s+Science/Social\s+Sciences|"
    r"Internal\s+Medicine|Obstetrics\s+and\s+Gynecology|Pediatrics|Surgery|Psychiatry)$",
    re.IGNORECASE,
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

BOOKS = {
    "kaplan-usmle-step2ck-psychiatry-epi-ethics-2019": {
        "source": "USMLE Step 2 CK Lecture Notes 2019 Psychiatry, Epidemiology, Ethics, Patient Safety (Alina Gonzalez-Mayo, Ted A. James) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "pdf": "USMLE Step 2 CK Lecture Notes 2019 Psychiatry, Epidemiology, Ethics, Patient Safety (Alina Gonzalez-Mayo, Ted A. James) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 2 CK: Tâm thần, Dịch tễ, Y đức & An toàn Người bệnh (2019)",
        "appTitle": "Kaplan Step 2 CK: Tâm thần, Dịch tễ & Y đức (2019) — Tự Học",
        "badge": "Kaplan Step 2 CK · Tâm thần & Dịch tễ",
        "bookCitation": "USMLE Step 2 CK Lecture Notes 2019: Psychiatry, Epidemiology, Ethics, Patient Safety (Alina Gonzalez-Mayo, Ted A. James).",
        "storageKey": "kaplan_step2ck_psych_epi_ethics_2019_v1",
        "exportFilename": "tien_do_kaplan_step2ck_psych_epi.json",
        "category_id": 54,
        "body_start_page": 6,
        "fallback_chapters": 10,
    },
    "kaplan-usmle-step2ck-surgery-2019": {
        "source": "USMLE Step 2 CK Lecture Notes 2019 Surgery (Carlos Pestana, Adil Farooqui etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "pdf": "USMLE Step 2 CK Lecture Notes 2019 Surgery (Carlos Pestana, Adil Farooqui etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 2 CK: Ngoại khoa (Lecture Notes 2019)",
        "appTitle": "Kaplan Step 2 CK: Ngoại khoa (Pestana 2019) — Tự Học",
        "badge": "Kaplan Step 2 CK · Ngoại khoa",
        "bookCitation": "USMLE Step 2 CK Lecture Notes 2019: Surgery (Carlos Pestana, Adil Farooqui).",
        "storageKey": "kaplan_step2ck_surgery_2019_v1",
        "exportFilename": "tien_do_kaplan_step2ck_surgery.json",
        "category_id": 36,
        "body_start_page": 8,
        "fallback_chapters": 12,
    },
    "kaplan-usmle-step2ck-pediatrics-2019": {
        "source": "USMLE Step 2 CK Lecture Notes 2019 Pediatrics (William G. Cvetnic, Eduardo Pino) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "pdf": "USMLE Step 2 CK Lecture Notes 2019 Pediatrics (William G. Cvetnic, Eduardo Pino) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 2 CK: Nhi khoa (Lecture Notes 2019)",
        "appTitle": "Kaplan Step 2 CK: Nhi khoa (2019) — Tự Học",
        "badge": "Kaplan Step 2 CK · Nhi khoa",
        "bookCitation": "USMLE Step 2 CK Lecture Notes 2019: Pediatrics (William G. Cvetnic, Eduardo Pino).",
        "storageKey": "kaplan_step2ck_pediatrics_2019_v1",
        "exportFilename": "tien_do_kaplan_step2ck_pediatrics.json",
        "category_id": 44,
        "body_start_page": 8,
        "fallback_chapters": 14,
    },
    "kaplan-usmle-step2ck-obgyn-2019": {
        "source": "USMLE Step 2 CK Lecture Notes 2019 ObstetricsGynecology (Elmar Peter Sakala, Joshua P. Kesterson etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "pdf": "USMLE Step 2 CK Lecture Notes 2019 ObstetricsGynecology (Elmar Peter Sakala, Joshua P. Kesterson etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 2 CK: Sản Phụ khoa (Lecture Notes 2019)",
        "appTitle": "Kaplan Step 2 CK: Sản Phụ khoa (2019) — Tự Học",
        "badge": "Kaplan Step 2 CK · Sản Phụ khoa",
        "bookCitation": "USMLE Step 2 CK Lecture Notes 2019: Obstetrics & Gynecology (Elmar Peter Sakala, Joshua P. Kesterson).",
        "storageKey": "kaplan_step2ck_obgyn_2019_v1",
        "exportFilename": "tien_do_kaplan_step2ck_obgyn.json",
        "category_id": 41,
        "body_start_page": 8,
        "fallback_chapters": 14,
    },
    "kaplan-usmle-step2ck-internal-medicine-2019": {
        "source": "USMLE Step 2 CK Lecture Notes 2019 Internal Medicine (Kaplan Medical) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "pdf": "USMLE Step 2 CK Lecture Notes 2019 Internal Medicine (Kaplan Medical) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 2 CK: Nội khoa Tổng hợp (Lecture Notes 2019)",
        "appTitle": "Kaplan Step 2 CK: Nội khoa (2019) — Tự Học",
        "badge": "Kaplan Step 2 CK · Nội khoa",
        "bookCitation": "USMLE Step 2 CK Lecture Notes 2019: Internal Medicine (Kaplan Medical).",
        "storageKey": "kaplan_step2ck_internal_med_2019_v1",
        "exportFilename": "tien_do_kaplan_step2ck_internal_med.json",
        "category_id": 26,
        "body_start_page": 8,
        "fallback_chapters": 16,
    },
    "kaplan-usmle-step1-immunology-microbiology-2018": {
        "source": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Immunology and Microbiology (Tiffany L. Alley, Kim Moscatello etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "pdf": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Immunology and Microbiology (Tiffany L. Alley, Kim Moscatello etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 1: Miễn dịch học & Vi sinh vật (Lecture Notes 2018)",
        "appTitle": "Kaplan Step 1: Miễn dịch & Vi sinh (2018) — Tự Học",
        "badge": "Kaplan Step 1 · Miễn dịch & Vi sinh",
        "bookCitation": "USMLE Step 1 Lecture Notes 2018: Immunology and Microbiology (Tiffany L. Alley, Kim Moscatello).",
        "storageKey": "kaplan_step1_immuno_micro_2018_v1",
        "exportFilename": "tien_do_kaplan_step1_immuno_micro.json",
        "category_id": 60,
        "body_start_page": 8,
        "fallback_chapters": 14,
    },
}


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = RE_PDF_JUNK.sub(" ", s)
    s = s.replace("\ufffd", "").replace("\xa0", " ").replace("\xad", "")
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_OCR.sub("", s)
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    s = RE_MOJIBAKE.sub("", s)
    s = re.sub(r"\bNHẠC\s+CỤ\b", "DỤNG CỤ", s)
    s = re.sub(r"^NHÂN\s+VẬT\s+(\d+[\-–.]\d+)", r"Hình \1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def is_vietnamese_enough(s: str) -> bool:
    if len(s) < 80:
        return True
    letters = len(RE_LETTERS.findall(s))
    if letters < 50:
        return True
    vn = len(RE_VN_CHARS.findall(s))
    return (vn / letters) >= 0.05


def is_skip_line(s: str) -> bool:
    if not s:
        return True
    if re.fullmatch(r"\d{1,4}", s):
        return True
    if RE_BLANK_PAGE.match(s) or RE_RUNNING_HEADER.match(s):
        return True
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    if s.startswith(("Bản dịch tiếng Việt", "Generated by")):
        return True
    return False


def validate_and_save_image(raw_bytes: bytes, out_path: Path, max_dim: int = 1100, quality: int = 80):
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im = im.convert("RGB")
            w, h = im.size
            if w < 150 or h < 120:
                return None
            ar = max(w / max(h, 1), h / max(w, 1))
            if ar > 4.0:
                return None
            for sz in ((160, 160), (120, 120)):
                rgb_small = im.resize(sz)
                stat = ImageStat.Stat(rgb_small)
                avg_std = sum(stat.stddev) / 3.0
                px = list(rgb_small.getdata())
                white_pct = sum(1 for r, g, b in px if r > 242 and g > 242 and b > 242) / len(px)
                black_pct = sum(1 for r, g, b in px if r < 15 and g < 15 and b < 15) / len(px)
                if avg_std < 18.5 or white_pct > 0.89 or black_pct > 0.89:
                    return None
            if max(w, h) > max_dim:
                scale = max_dim / float(max(w, h))
                im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
                w, h = im.size
            im.save(out_path, "JPEG", quality=quality, optimize=True)
            return w, h
    except Exception:
        return None


def parse_rels(z: zipfile.ZipFile) -> dict:
    rels_path = "word/_rels/document.xml.rels"
    if rels_path not in z.namelist():
        return {}
    root = ET.fromstring(z.read(rels_path))
    rel_map = {}
    for rel in root:
        rid = rel.attrib.get("Id", "")
        target = rel.attrib.get("Target", "")
        if target:
            if not target.startswith("word/"):
                target = "word/" + target.lstrip("/")
            rel_map[rid] = target
    return rel_map


def extract_docx_stream(src_path: Path, images_dir: Path, cfg: dict):
    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    stream = []
    seen_hashes = set()
    img_counter = 0
    cur_page = 0
    has_markers = False
    in_refs = False
    body_start = cfg.get("body_start_page", 8)
    book_title = cfg["title"]

    with zipfile.ZipFile(src_path, "r") as z:
        rel_map = parse_rels(z)
        namelist = set(z.namelist())
        root = ET.fromstring(z.read("word/document.xml"))
        all_paras = root.findall(f".//{NS_W}p")
        total_paras = len(all_paras)

        for idx, p_el in enumerate(all_paras):
            raw_text = "".join(t.text for t in p_el.findall(f".//{NS_W}t") if t.text).strip()
            m_pg = RE_PAGE_MARKER.match(raw_text)
            if m_pg:
                has_markers = True
                cur_page = int(m_pg.group(1))
                in_refs = False
                continue

            if has_markers and cur_page < body_start:
                continue
            if idx > total_paras * 0.85 and RE_INDEX_HEADER.match(raw_text):
                break
            if RE_REF_HEADER.match(raw_text):
                in_refs = True
                continue

            for blip in p_el.findall(f".//{NS_A}blip"):
                rid = blip.get(f"{NS_R}embed")
                target = rel_map.get(rid, "")
                if not target or target not in namelist:
                    continue
                raw_bytes = z.read(target)
                h = hashlib.sha256(raw_bytes).hexdigest()
                if h in seen_hashes:
                    continue
                seen_hashes.add(h)
                img_counter += 1
                fname = f"fig_{img_counter:03d}.jpg"
                dims = validate_and_save_image(raw_bytes, images_dir / fname)
                if dims is None:
                    img_counter -= 1
                    continue
                w, h_px = dims
                pg_disp = cur_page if cur_page > 0 else 1
                stream.append((
                    "image",
                    pg_disp,
                    {
                        "file": fname,
                        "width": w,
                        "height": h_px,
                        "figureCode": f"Hình tr.{pg_disp}",
                        "caption": f"Hình minh họa trang {pg_disp} — {book_title}",
                    },
                ))

            if in_refs or not raw_text:
                continue
            s = clean_text(raw_text)
            if not s or is_skip_line(s):
                continue
            stream.append(("text", cur_page if cur_page > 0 else 1, s))

    return stream, max(cur_page, 1)


def extract_pdf_stream(src_path: Path, images_dir: Path, cfg: dict):
    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    reader = PdfReader(str(src_path))
    total_pages = len(reader.pages)
    body_start = cfg.get("body_start_page", 8)
    book_title = cfg["title"]
    stream = []
    seen_hashes = set()
    img_counter = 0

    with pdfplumber.open(str(src_path)) as pdf:
        for pg_idx in range(body_start - 1, total_pages):
            page_num = pg_idx + 1
            pl_page = pdf.pages[pg_idx]
            py_page = reader.pages[pg_idx]
            try:
                raw_txt = pl_page.extract_text(x_tolerance=1.2) or ""
            except Exception:
                raw_txt = ""
            lines = [ln.strip() for ln in raw_txt.splitlines() if ln.strip()]
            if pg_idx > total_pages * 0.88 and lines and RE_INDEX_HEADER.match(lines[0]):
                break

            page_captions = []
            in_refs = False
            for ln in lines:
                if RE_REF_HEADER.match(ln):
                    in_refs = True
                    continue
                if in_refs:
                    continue
                s = clean_text(ln)
                if not s or is_skip_line(s):
                    continue
                if re.match(r"^(?:Hình|HÌNH|Ảnh|Figure|Fig\.)\s*[\dIVX.\-–]+", s):
                    page_captions.append(s)
                stream.append(("text", page_num, s))

            try:
                imgs = list(py_page.images)
            except Exception:
                imgs = []
            cap_idx = 0
            for img_obj in imgs:
                try:
                    raw_bytes = img_obj.data
                    h = hashlib.sha256(raw_bytes).hexdigest()
                    if h in seen_hashes:
                        continue
                    seen_hashes.add(h)
                    img_counter += 1
                    fname = f"fig_{img_counter:03d}.jpg"
                    dims = validate_and_save_image(raw_bytes, images_dir / fname)
                    if dims is None:
                        img_counter -= 1
                        continue
                    w, h_px = dims
                    if cap_idx < len(page_captions):
                        cap = page_captions[cap_idx][:260]
                        m_fc = re.match(r"^((?:Hình|HÌNH|Ảnh|Figure|Fig\.)\s*[\dIVX.\-–]+)", cap)
                        fcode = m_fc.group(1) if m_fc else f"Hình tr.{page_num}"
                        cap_idx += 1
                    else:
                        fcode = f"Hình tr.{page_num}"
                        cap = f"Hình minh họa trang {page_num} — {book_title}"
                    stream.append((
                        "image",
                        page_num,
                        {
                            "file": fname,
                            "width": w,
                            "height": h_px,
                            "figureCode": fcode,
                            "caption": cap,
                        },
                    ))
                except Exception:
                    continue
    return stream, total_pages


def partition_stream(stream: list, cfg: dict) -> list[tuple[str, str, str, list]]:
    ch_starts = []
    for idx, it in enumerate(stream):
        if it[0] == "text":
            m = re.match(r"^(?:CHƯƠNG|Chương|Chapter|PHẦN|Phần|Section)\s+(\d+)\b(?:\s*[●•:.\-–]?\s*(.+))?$", it[2])
            if m and len(it[2]) < 120:
                cnum = int(m.group(1))
                ctitle = (m.group(2) or "").strip()
                if 1 <= cnum <= 40 and (not ch_starts or cnum > ch_starts[-1][0]):
                    if not ctitle and idx + 1 < len(stream) and stream[idx + 1][0] == "text" and len(stream[idx + 1][2]) < 95:
                        ctitle = stream[idx + 1][2]
                    ch_starts.append((cnum, ctitle or f"Chương {cnum}", idx))

    if len(ch_starts) >= 4:
        buckets = []
        for i, (cnum, ctitle, s_idx) in enumerate(ch_starts):
            start = s_idx if i > 0 else 0
            end = ch_starts[i + 1][2] if i + 1 < len(ch_starts) else len(stream)
            items = stream[start:end]
            if items:
                buckets.append((str(i + 1), "Nội dung chính", ctitle, items))
        return buckets

    n = cfg.get("fallback_chapters", 10)
    buckets = []
    for i in range(n):
        s_i = int(i * len(stream) / n)
        e_i = int((i + 1) * len(stream) / n)
        items = stream[s_i:e_i]
        if items:
            p_start, p_end = items[0][1], items[-1][1]
            buckets.append((str(i + 1), "Nội dung chính", f"Chủ đề {i + 1} (tr.{p_start}–{p_end})", items))
    return buckets


def stream_to_blocks(items: list, ch_id: str, book_title: str) -> list[dict]:
    blocks = []
    pending_frag = ""

    def flush_pending():
        nonlocal pending_frag
        if pending_frag:
            if len(pending_frag) < 45 and not re.search(r"[.!?…:]$", pending_frag):
                pending_frag += "."
            if is_vietnamese_enough(pending_frag):
                blocks.append({"type": "paragraph", "text": pending_frag})
            pending_frag = ""

    for kind, _pg, val in items:
        if kind == "image":
            flush_pending()
            img_d = dict(val)
            img_d["chapter"] = ch_id
            img_d["source"] = f"Tài liệu dịch tiếng Việt — {book_title}."
            blocks.append({"type": "image", **img_d})
            continue

        s = val
        if blocks and blocks[-1]["type"] == "image" and re.match(r"^(?:Hình|HÌNH|Figure|Fig\.)\s*[\dIVX.\-–]+", s):
            if is_vietnamese_enough(s):
                blocks[-1]["caption"] = s[:260]
                continue

        if s.startswith(("•", "▪", "»", "◆", "❏", "- ", "* ")):
            flush_pending()
            btxt = s.lstrip("•▪»◆❏-* ").strip()
            if btxt and is_vietnamese_enough(btxt):
                blocks.append({"type": "bullet", "text": btxt})
            continue

        if len(s) <= 105 and (
            re.match(r"^(?:CHƯƠNG|PHẦN|MỤC|BÀI)\s+[\dIVX]+", s, re.I)
            or (s == s.upper() and len(RE_LETTERS.findall(s)) >= 4 and not s.endswith("."))
        ):
            flush_pending()
            blocks.append({"type": "subheading", "text": s})
            continue

        if len(s) < 45 and not re.search(r"[.!?…:]$", s):
            if pending_frag:
                pending_frag = f"{pending_frag} {s}".strip()
            elif blocks and blocks[-1]["type"] in ("paragraph", "bullet"):
                blocks[-1]["text"] = f"{blocks[-1]['text']} {s}".strip()
            else:
                pending_frag = s
            continue

        if pending_frag:
            s = f"{pending_frag} {s}".strip()
            pending_frag = ""

        if blocks and blocks[-1]["type"] == "paragraph" and not re.search(r"[.!?…:]$", blocks[-1]["text"]):
            blocks[-1]["text"] = f"{blocks[-1]['text']} {s}".strip()
        else:
            blocks.append({"type": "paragraph", "text": s})

    flush_pending()
    cleaned = []
    for b in blocks:
        if b["type"] in ("paragraph", "bullet"):
            txt = clean_text(b["text"])
            if not txt or is_skip_line(txt) or not is_vietnamese_enough(txt):
                continue
            if b["type"] == "paragraph" and len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                if cleaned and cleaned[-1]["type"] in ("paragraph", "bullet"):
                    cleaned[-1]["text"] = clean_text(f"{cleaned[-1]['text']} {txt}")
                    continue
                txt += "."
            b["text"] = txt
        elif b["type"] == "subheading":
            if not is_vietnamese_enough(b["text"]):
                continue
        cleaned.append(b)
    return cleaned


def split_into_sections(ch_id: str, ch_title: str, blocks: list[dict], max_paras: int = 28) -> list[dict]:
    sections = []
    cur = []
    p_cnt = 0
    sec_num = 1
    seen_titles = set()
    cur_sub_title = ""

    def unique_title(base: str) -> str:
        t = base.strip() or f"Mục {sec_num}"
        if t not in seen_titles:
            seen_titles.add(t)
            return t
        k = 2
        while f"{t} ({k})" in seen_titles:
            k += 1
        nt = f"{t} ({k})"
        seen_titles.add(nt)
        return nt

    def flush():
        nonlocal cur, p_cnt, sec_num, cur_sub_title
        if not cur:
            return
        t_base = cur_sub_title or (ch_title if sec_num == 1 else f"{ch_title} — Mục {sec_num}")
        sections.append({
            "id": f"u{ch_id}_s{sec_num}",
            "code": f"{ch_id}.{sec_num}",
            "title": unique_title(t_base),
            "blocks": cur,
        })
        cur = []
        p_cnt = 0
        sec_num += 1
        cur_sub_title = ""

    for b in blocks:
        if b["type"] == "paragraph" and p_cnt >= max_paras:
            flush()
        elif b["type"] == "subheading" and p_cnt >= 14:
            flush()
            cur_sub_title = b["text"][:90]
        elif not cur and b["type"] == "subheading":
            cur_sub_title = b["text"][:90]
        cur.append(b)
        if b["type"] == "paragraph":
            p_cnt += 1
    if cur:
        flush()
    return sections


def extract_one(slug: str):
    cfg = BOOKS[slug]
    src_path = SRC_DIR / cfg["source"]
    assert src_path.exists(), f"Missing {src_path}"
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[{slug}] Extracting {src_path.suffix}...", flush=True)
    if src_path.suffix.lower() == ".docx":
        stream, total_pages = extract_docx_stream(src_path, img_dir, cfg)
    else:
        stream, total_pages = extract_pdf_stream(src_path, img_dir, cfg)

    buckets = partition_stream(stream, cfg)
    chapters, manifest, context_chapters = [], [], []

    for ch_id, part_name, ch_title, items in buckets:
        blocks = stream_to_blocks(items, ch_id, cfg["title"])
        ch_imgs = []
        for b in blocks:
            if b.get("type") == "image":
                manifest.append({
                    "file": b["file"],
                    "width": b["width"],
                    "height": b["height"],
                    "chapter": ch_id,
                    "figureCode": b["figureCode"],
                    "caption": b["caption"],
                    "source": b["source"],
                })
                ch_imgs.append({"file": b["file"], "figureCode": b["figureCode"], "caption": b["caption"]})
        sections = split_into_sections(ch_id, ch_title, blocks, max_paras=28)
        if not sections:
            continue
        chapters.append({
            "id": ch_id,
            "part": part_name,
            "label": f"Chương {ch_id}",
            "shortLabel": f"Ch.{ch_id}",
            "title": ch_title,
            "sections": sections,
        })
        sample_paras = [b["text"] for b in blocks if b["type"] in ("paragraph", "subheading", "bullet")][:14]
        context_chapters.append({
            "id": ch_id,
            "part": part_name,
            "title": ch_title,
            "sectionCount": len(sections),
            "imageCount": len(ch_imgs),
            "images": ch_imgs[:20],
            "excerpts": [p[:320] for p in sample_paras],
        })

    quick_topics = [{"label": f"{c['shortLabel']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]]
    meta = {
        "badge": cfg["badge"],
        "appTitle": cfg["appTitle"],
        "bookCitation": cfg["bookCitation"],
        "pptxFooter": cfg["title"],
        "storageKey": cfg["storageKey"],
        "exportFilename": cfg["exportFilename"],
        "unitLabelPlural": f"{len(chapters)} Chương",
        "disclaimerBanner": "",
        "quickTopics": quick_topics,
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8"
    )
    bc_json = json.dumps(chapters, ensure_ascii=False, separators=(",", ":"))
    (data_dir / "book_content.js").write_text(f"window.BOOK_CHAPTERS = {bc_json};\n", encoding="utf-8")
    (img_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    ctx = {
        "slug": slug,
        "title": cfg["title"],
        "totalPages": total_pages,
        "totalChapters": len(chapters),
        "totalImages": len(manifest),
        "chapters": context_chapters,
    }
    (SCRATCH_DIR / f"context_{slug}.json").write_text(json.dumps(ctx, ensure_ascii=False, indent=2), encoding="utf-8")
    bc_mb = (data_dir / "book_content.js").stat().st_size / 1048576
    print(f"  OK {slug}: {len(chapters)} ch, {sum(len(c['sections']) for c in chapters)} sec, {len(manifest)} imgs, {bc_mb:.2f} MB", flush=True)


def deploy_index_html(app_dir: Path, app_title: str, version: int = 1):
    html = TEMPLATE_HTML.read_text(encoding="utf-8")
    html = html.replace("__APP_TITLE__", app_title)
    data_tags = "\n".join([
        f'  <script src="./data/book_meta.js?v={version}"></script>',
        f'  <script src="./data/book_content.js?v={version}"></script>',
        f'  <script src="./data/glossary_data.js?v={version}"></script>',
        f'  <script src="./data/slides_data.js?v={version}"></script>',
        f'  <script src="./data/mcq_data.js?v={version}"></script>',
        f'  <script src="./data/image_quiz_data.js?v={version}"></script>',
        f'  <script src="./data/essay_data.js?v={version}"></script>',
    ])
    html = html.replace("<!-- __INLINE_DATA_BUNDLE__ -->", data_tags)
    web_scripts = (
        '<script src="../../music/playlist.js?v=6"></script>\n'
        '<script src="../../js/focus-music-player.js?v=6"></script>\n'
        '<script src="/js/snow-effect.js"></script>'
    )
    html = re.sub(
        r"<!-- FOCUS_MUSIC_PLAYER_START -->.*?<!-- FOCUS_MUSIC_PLAYER_END -->",
        web_scripts,
        html,
        flags=re.DOTALL,
    )
    assert "__APP_TITLE__" not in html
    assert "__INLINE_DATA_BUNDLE__" not in html
    (app_dir / "index.html").write_text(html, encoding="utf-8")


def balance_mcq_answers(mcqs: list[dict]) -> list[dict]:
    for idx, q in enumerate(mcqs):
        opts = q.get("options", [])
        ci = q.get("correctIndex", 0)
        if len(opts) != 4 or not (0 <= ci < 4):
            continue
        target = idx % 4
        if ci != target:
            opts[ci], opts[target] = opts[target], opts[ci]
            q["correctIndex"] = target
    return mcqs


def finalize_one(slug: str):
    cfg = BOOKS[slug]
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    authored_path = SCRATCH_DIR / f"authored_{slug}.json"
    assert authored_path.exists(), f"Missing {authored_path}"

    authored = json.loads(authored_path.read_text(encoding="utf-8"))
    manifest = json.loads((img_dir / "manifest.json").read_text(encoding="utf-8"))
    valid_imgs = {m["file"]: m for m in manifest}

    slides = authored.get("slides", [])
    mcq = balance_mcq_answers(authored.get("mcq", []))
    for i, q in enumerate(mcq, 1):
        q["id"] = f"mcq_{i}"

    seen_iq = set()
    image_quiz = []
    for q in authored.get("image_quiz", []):
        fn = q.get("imageFile", "")
        if fn not in valid_imgs or fn in seen_iq:
            continue
        seen_iq.add(fn)
        q["id"] = f"spot_{len(image_quiz) + 1}"
        if not q.get("originalFigureCode"):
            q["originalFigureCode"] = valid_imgs[fn]["figureCode"]
        image_quiz.append(q)

    essay = authored.get("essay", [])
    for i, e in enumerate(essay, 1):
        e["id"] = f"essay_{i}"
    glossary = authored.get("glossary", [])

    (data_dir / "slides_data.js").write_text("window.SLIDES_DATA = " + json.dumps(slides, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (data_dir / "mcq_data.js").write_text("window.MCQ_DATA = " + json.dumps(mcq, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (data_dir / "image_quiz_data.js").write_text("window.IMAGE_QUIZ_DATA = " + json.dumps(image_quiz, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (data_dir / "essay_data.js").write_text("window.ESSAY_DATA = " + json.dumps(essay, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (data_dir / "glossary_data.js").write_text("window.GLOSSARY_DATA = " + json.dumps(glossary, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    deploy_index_html(app_dir, cfg["appTitle"], version=1)
    print(f"  FINALIZED {slug}: slides={len(slides)}, mcq={len(mcq)}, spot={len(image_quiz)}, essay={len(essay)}, glossary={len(glossary)}", flush=True)


def parse_file_id(stdout: str) -> str:
    text = stdout.strip()
    try:
        data = json.loads(text)
        if isinstance(data, dict) and data.get("id"):
            return data["id"]
    except Exception:
        pass
    for pat in (r'"id"\s*:\s*"([^"]+)"', r'\(ID:\s*([A-Za-z0-9_-]+)\)'):
        m = re.search(pat, text)
        if m:
            return m.group(1)
    raise RuntimeError(f"Could not parse file id: {text[:300]}")


def list_drive_map():
    for attempt in range(3):
        res = subprocess.run(
            ["gdrive.cmd", "readonly", "ls", FOLDER_ID, "--max", "0", "--json"],
            capture_output=True, text=True, encoding="utf-8",
        )
        if res.returncode == 0:
            return {f["name"]: f["id"] for f in json.loads(res.stdout)}
        time.sleep(25)
    return {}


def upload_pdf(pdf_name: str, drive_map: dict) -> str:
    if pdf_name in drive_map:
        return drive_map[pdf_name]
    local_path = SRC_DIR / pdf_name
    assert local_path.exists(), f"Missing {local_path}"
    backoffs = [25, 45, 65, 90, 120]
    for attempt in range(len(backoffs) + 1):
        up = subprocess.run(
            ["gdrive.cmd", "mutate", "upload", str(local_path), "--parent", FOLDER_ID, "--json"],
            capture_output=True, text=True, encoding="utf-8",
        )
        if up.returncode == 0:
            fid = parse_file_id(up.stdout)
            drive_map[pdf_name] = fid
            time.sleep(2)
            return fid
        err_txt = up.stderr or up.stdout or ""
        if attempt < len(backoffs) and any(k in err_txt for k in ("rateLimitExceeded", "RATE_LIMIT_EXCEEDED", "Error 403", "502", "503", "500", "wsarecv", "connection", "EOF", "timeout")):
            time.sleep(backoffs[attempt])
            continue
        raise RuntimeError(f"Upload failed for {pdf_name}: {err_txt[:300]}")
    raise RuntimeError(f"Upload exhausted retries for {pdf_name}")


def parse_js_var(path: Path):
    return json.loads(path.read_text(encoding="utf-8").split("=", 1)[1].rstrip(";\n "))


def publish_slugs(slugs: list[str]):
    drive_map = list_drive_map()
    conn = sqlite3.connect(str(DB_PATH))
    cur = conn.cursor()
    max_sort = cur.execute("SELECT COALESCE(MAX(sort_order), 0) FROM apps").fetchone()[0]

    for slug in slugs:
        cfg = BOOKS[slug]
        app_dir = APPS_DIR / slug
        fid = upload_pdf(cfg["pdf"], drive_map)
        drive_url = f"https://drive.google.com/file/d/{fid}/view?usp=drive_link"

        bc = parse_js_var(app_dir / "data/book_content.js")
        slides = parse_js_var(app_dir / "data/slides_data.js")
        mcq = parse_js_var(app_dir / "data/mcq_data.js")
        iq = parse_js_var(app_dir / "data/image_quiz_data.js")
        essay = parse_js_var(app_dir / "data/essay_data.js")
        glossary = parse_js_var(app_dir / "data/glossary_data.js")

        files = [f for f in app_dir.rglob("*") if f.is_file()]
        file_count = len(files)
        file_size = sum(f.stat().st_size for f in files)
        stats_str = f"{len(bc)} Chương · {len(slides)} Slide · {len(mcq)} MCQ · {len(iq)} Spot · {len(essay)} Tự luận · {len(glossary)} Thuật ngữ"

        existing = cur.execute("SELECT id FROM apps WHERE slug = ?", (slug,)).fetchone()
        if existing:
            app_id = existing[0]
            cur.execute(
                """UPDATE apps SET title=?, short_title=?, category_id=?, app_type='zip',
                   is_published=1, is_paid=1, price_vnd=15000, book_drive_url=?,
                   stats=?, file_size=?, file_count=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
                (cfg["title"], cfg["appTitle"], cfg["category_id"], drive_url, stats_str, file_size, file_count, app_id),
            )
        else:
            max_sort += 1
            cur.execute(
                """INSERT INTO apps (slug, title, short_title, description, category_id, app_type,
                   external_url, file_size, file_count, is_featured, is_published, is_paid,
                   price_vnd, free_preview_note, book_drive_url, stats, sort_order)
                   VALUES (?, ?, ?, ?, ?, 'zip', '', ?, ?, 0, 1, 1, 15000, '', ?, ?, ?)""",
                (slug, cfg["title"], cfg["appTitle"], cfg["bookCitation"], cfg["category_id"], file_size, file_count, drive_url, stats_str, max_sort),
            )
            app_id = cur.lastrowid
        conn.commit()
        print(f"  DB+DRIVE OK: [{app_id}] {slug} | {stats_str} | {drive_url}", flush=True)
    conn.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["extract", "finalize", "publish"])
    parser.add_argument("--slugs", type=str, default="")
    args = parser.parse_args()
    targets = [s.strip() for s in args.slugs.split(",") if s.strip()] if args.slugs else list(BOOKS.keys())
    if args.action == "publish":
        publish_slugs(targets)
        return
    for s in targets:
        if args.action == "extract":
            extract_one(s)
        else:
            finalize_one(s)


if __name__ == "__main__":
    main()
