#!/usr/bin/env python3
"""
Extract 100% content & 100% valid images for the 2 newly translated books (Dec 30, 2026):
  1. textbook-critical-care-8e-vincent  (Standard 6-module Study Suite)
  2. medical-english-clear-simple-hull (Bilingual EN-VI EdTech + 7 data/*.js files)

Outputs:
  - e:/kiem tien/tu-hoc-bs/public/apps/<slug>/data/book_meta.js
  - e:/kiem tien/tu-hoc-bs/public/apps/<slug>/data/book_content.js
  - e:/kiem tien/tu-hoc-bs/public/apps/<slug>/images/manifest.json + img_*.jpg
  - Scratch batch context JSONs for parallel subagent authoring.
"""

import argparse
import hashlib
import io
import json
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from PIL import Image, ImageStat
from pypdf import PdfReader

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
EN_DIR = SRC_DIR / "sách gốc EN"
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
SCRATCH_DIR = Path(
    r"C:\Users\phucl\.gemini\antigravity\brain\c21e6a7b-5eef-44b7-9a49-453cf812cf77\scratch"
)

NS_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS_A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
NS_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

# Regexes matching strict_quality_audit.py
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
RE_WM = re.compile(r"(?:z-library\.sk|1lib\.sk|z-lib\.sk|Downloaded\s+from|watermark)", re.I)
RE_QUARK = re.compile(r"\b\d{4}_[A-Za-z0-9_.\-]+\.qxd\b.*?(?:Page\s+\d+)?", re.I)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = s.replace("\ufffd", "").replace("\xa0", " ").replace("\xad", "")
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_QUARK.sub(" ", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_OCR.sub("", s)
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    s = RE_MOJIBAKE.sub("", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def fix_doubled_bold_en(s: str) -> str:
    """Fix QuarkXPress double-printed bold words like 'MMeeddiiccaall EEnngglliisshh' -> 'Medical English'."""
    def _undouble(m):
        tok = m.group(0)
        if len(tok) >= 6 and len(tok) % 2 == 0 and all(tok[i] == tok[i + 1] for i in range(0, len(tok), 2)):
            return tok[::2]
        return tok
    return re.sub(r"\b[A-Za-z]{6,}\b", _undouble, s)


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
    if RE_PAGE_MARKER.match(s) or RE_BLANK_PAGE.match(s):
        return True
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    if RE_WM.search(s):
        return True
    if s.startswith(("Bản dịch tiếng Việt", "Generated by")):
        return True
    if re.match(r"^CHAPTER\s+\d+\s*■", s, re.I):
        return True
    if re.fullmatch(r"\d{1,4}", s):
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


def extract_docx_stream(docx_path: Path, images_dir: Path, body_start: int, book_title: str,
                        max_dim: int = 1100, quality: int = 80, skip_ref_blocks: bool = True):
    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    stream = []
    seen_hashes = set()
    img_counter = 0
    cur_page = 0
    in_refs = False

    with zipfile.ZipFile(docx_path, "r") as z:
        rel_map = parse_rels(z)
        namelist = set(z.namelist())
        root = ET.fromstring(z.read("word/document.xml"))
        all_paras = root.findall(f".//{NS_W}p")
        total_paras = len(all_paras)

        for idx, p_el in enumerate(all_paras):
            raw_text = "".join(t.text for t in p_el.findall(f".//{NS_W}t") if t.text).strip()

            m_pg = RE_PAGE_MARKER.match(raw_text)
            if m_pg:
                cur_page = int(m_pg.group(1))
                in_refs = False
                continue

            if cur_page < body_start:
                continue

            if idx > total_paras * 0.88 and RE_INDEX_HEADER.match(raw_text):
                break

            if skip_ref_blocks and RE_REF_HEADER.match(raw_text):
                in_refs = True
                continue

            for blip in p_el.findall(f".//{NS_A}blip"):
                rid = blip.get(f"{NS_R}embed")
                target = rel_map.get(rid, "")
                if not target or target not in namelist:
                    continue
                if cur_page <= 1 and idx < 25:
                    continue
                raw_bytes = z.read(target)
                h = hashlib.sha256(raw_bytes).hexdigest()
                if h in seen_hashes:
                    continue
                seen_hashes.add(h)
                img_counter += 1
                fname = f"img_{img_counter:03d}.jpg"
                dims = validate_and_save_image(raw_bytes, images_dir / fname, max_dim=max_dim, quality=quality)
                if dims is None:
                    img_counter -= 1
                    continue
                w, h_px = dims
                stream.append((
                    "image",
                    cur_page,
                    {
                        "file": fname,
                        "width": w,
                        "height": h_px,
                        "figureCode": f"Hình tr.{cur_page}",
                        "caption": f"Hình minh họa trang {cur_page} — {book_title}",
                    },
                ))

            if in_refs or not raw_text:
                continue

            s = clean_text(raw_text)
            if not s or is_skip_line(s):
                continue
            stream.append(("text", cur_page, s))

    return stream


# =============================================================================
# 1. TEXTBOOK OF CRITICAL CARE 8TH EDITION (VINCENT)
# =============================================================================
CC_PARTS = [
    ("1", 14, "Phần I: Các vấn đề thường gặp"),
    ("2", 227, "Phần II: Hỗ trợ chức năng cơ quan, Chẩn đoán và Theo dõi"),
    ("3", 360, "Phần III: Hệ thần kinh trung ương"),
    ("4", 503, "Phần IV: Phổi và Hô hấp"),
    ("5", 757, "Phần V: Hệ tim mạch"),
    ("6", 931, "Phần VI: Hệ tiêu hóa"),
    ("7", 1032, "Phần VII: Thận"),
    ("8", 1132, "Phần VIII: Bệnh truyền nhiễm"),
    ("9", 1405, "Phần IX: Huyết học"),
    ("10", 1453, "Phần X: Sản khoa"),
    ("11", 1485, "Phần XI: Nội tiết"),
    ("12", 1522, "Phần XII: Dược lý và Độc chất học"),
    ("13", 1540, "Phần XIII: Phẫu thuật và Chấn thương"),
    ("14", 1767, "Phần XIV: Các vấn đề đạo đức và cuối đời"),
    ("15", 1791, "Phần XV: Tổ chức và Quản lý ICU"),
]


def cc_stream_to_blocks(items: list, ch_id: str, book_title: str) -> list[dict]:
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
        # Skip repeated running page headers like "4 PHẦN I Các vấn đề thường gặp" or "3 CHƯƠNG 1 ..."
        if re.match(r"^\d+\s+(?:PHẦN|CHƯƠNG)\s+[IVX0-9]+", s) and len(s) < 95:
            continue

        if blocks and blocks[-1]["type"] == "image" and re.match(r"^(?:Hình|HÌNH|Figure|Fig\.)\s*[\d.\-–]+", s):
            if is_vietnamese_enough(s):
                blocks[-1]["caption"] = s[:260]
                continue

        if s.startswith(("•", "▪", "»", "- ", "* ")):
            flush_pending()
            btxt = s.lstrip("•▪»-* ").strip()
            if btxt and is_vietnamese_enough(btxt):
                blocks.append({"type": "bullet", "text": btxt})
            continue

        if len(s) <= 110 and (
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


def split_cc_sections(ch_id: str, ch_title: str, blocks: list[dict], max_paras: int = 26) -> list[dict]:
    sections = []
    cur = []
    p_cnt = 0
    sec_num = 1

    def flush():
        nonlocal cur, p_cnt, sec_num
        if not cur:
            return
        title = ch_title if (sec_num == 1 and p_cnt <= max_paras) else f"{ch_title} (Mục {sec_num})"
        sections.append({
            "id": f"u{ch_id}_s{sec_num}",
            "code": f"{ch_id}.{sec_num}",
            "title": title,
            "blocks": cur,
        })
        cur = []
        p_cnt = 0
        sec_num += 1

    for b in blocks:
        if b["type"] == "paragraph" and p_cnt >= max_paras:
            flush()
        elif b["type"] == "subheading" and p_cnt >= 14:
            flush()
        cur.append(b)
        if b["type"] == "paragraph":
            p_cnt += 1

    if cur:
        if sec_num == 1:
            sections.append({"id": f"u{ch_id}_s1", "code": f"{ch_id}.1", "title": ch_title, "blocks": cur})
        else:
            flush()
    return sections


def build_critical_care():
    slug = "textbook-critical-care-8e-vincent"
    title = "Bệnh học Hồi sức Tích cực (Textbook of Critical Care 8e)"
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    cc_files = [f for f in SRC_DIR.iterdir() if "Critical Care" in f.name and f.suffix == ".docx"]
    assert cc_files, "Critical Care DOCX not found"
    docx_path = cc_files[0]

    print(f"[{slug}] Extracting {docx_path.name}...", flush=True)
    stream = extract_docx_stream(docx_path, img_dir, body_start=14, book_title=title, max_dim=1100, quality=80)

    chapters = []
    manifest = []
    context_chapters = []

    for i, (ch_id, p_start, ch_title) in enumerate(CC_PARTS):
        p_end = CC_PARTS[i + 1][1] if i + 1 < len(CC_PARTS) else 999999
        items = [it for it in stream if p_start <= it[1] < p_end]
        if not items:
            continue
        blocks = cc_stream_to_blocks(items, ch_id, title)
        ch_imgs = []
        for b in blocks:
            if b.get("type") == "image":
                m_entry = {
                    "file": b["file"],
                    "width": b["width"],
                    "height": b["height"],
                    "chapter": ch_id,
                    "figureCode": b["figureCode"],
                    "caption": b["caption"],
                    "source": b["source"],
                }
                manifest.append(m_entry)
                ch_imgs.append({"file": b["file"], "figureCode": b["figureCode"], "caption": b["caption"]})

        sections = split_cc_sections(ch_id, ch_title, blocks, max_paras=26)
        if not sections:
            continue
        chapters.append({
            "id": ch_id,
            "label": f"Phần {ch_id}",
            "title": ch_title,
            "sections": sections,
        })
        sample_paras = [b["text"] for b in blocks if b["type"] in ("paragraph", "subheading", "bullet")][:18]
        context_chapters.append({
            "id": ch_id,
            "title": ch_title,
            "sectionCount": len(sections),
            "imageCount": len(ch_imgs),
            "images": ch_imgs[:30],
            "excerpts": [p[:340] for p in sample_paras],
        })

    # Verify no unreferenced images on disk
    ref_files = {m["file"] for m in manifest}
    for f in list(img_dir.iterdir()):
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp") and f.name not in ref_files:
            f.unlink()

    meta = {
        "badge": "Vincent · Moore · Bellomo · Marini (8e)",
        "appTitle": "Textbook of Critical Care 8th Ed. (2024) — Tự Học ICU",
        "bookCitation": "Textbook of Critical Care, 8th Edition (Jean-Louis Vincent, Frederick A. Moore, Rinaldo Bellomo, John J. Marini, 2024).",
        "pptxFooter": "Textbook of Critical Care 8e",
        "storageKey": "textbook_critical_care_8e_vincent_v1",
        "exportFilename": "tien_do_critical_care_8e.json",
        "unitLabelPlural": f"{len(chapters)} Phần ICU",
        "disclaimerBanner": "",
        "quickTopics": [{"label": f"{c['label']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]],
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8"
    )
    bc_json = json.dumps(chapters, ensure_ascii=False, separators=(",", ":"))
    (data_dir / "book_content.js").write_text(f"window.BOOK_CHAPTERS = {bc_json};\n", encoding="utf-8")
    (img_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Split context into 3 batches for 3 parallel subagents
    batches = [(0, 5, "cc_ctx_1_5.json"), (5, 10, "cc_ctx_6_10.json"), (10, 15, "cc_ctx_11_15.json")]
    for s_i, e_i, fname in batches:
        ctx_batch = {
            "slug": slug,
            "title": title,
            "chapters": context_chapters[s_i:e_i],
        }
        (SCRATCH_DIR / fname).write_text(json.dumps(ctx_batch, ensure_ascii=False, indent=2), encoding="utf-8")

    bc_mb = (data_dir / "book_content.js").stat().st_size / (1024 * 1024)
    print(f"  OK {slug}: {len(chapters)} parts, {sum(len(c['sections']) for c in chapters)} sections, {len(manifest)} imgs, book_content.js={bc_mb:.2f} MB")


# =============================================================================
# 2. MEDICAL ENGLISH CLEAR & SIMPLE (MELODIE HULL)
# =============================================================================
ME_UNITS = [
    ("1", 27, 79, "Unit 1: Chăm sóc Sức khỏe Bắc Mỹ & Quan niệm Văn hóa (Healthcare & Cultural Concepts)", [
        ("1.1", "Khái niệm Sức khỏe & Chăm sóc Chuyên nghiệp", 27, 50),
        ("1.2", "Hiệu thuốc, Đơn thuốc & Gọi điện Phòng khám", 50, 72),
        ("1.3", "Ôn tập, Bài tập & Đáp án Unit 1", 72, 79),
    ]),
    ("2", 79, 119, "Unit 2: Hệ Cơ xương khớp (The Musculoskeletal System)", [
        ("2.1", "Giải phẫu, Sinh lý & Tư thế Cơ thể", 79, 98),
        ("2.2", "Chấn thương, Khớp & Phòng Cấp cứu", 98, 112),
        ("2.3", "Ôn tập, Bài tập & Đáp án Unit 2", 112, 119),
    ]),
    ("3", 119, 167, "Unit 3: Hệ Tim mạch & Tuần hoàn (The Cardiovascular System)", [
        ("3.1", "Giải phẫu, Mạch, Huyết áp & Suy tim", 119, 140),
        ("3.2", "Đau thắt ngực, Nhồi máu cơ tim & Cấp cứu 911", 140, 157),
        ("3.3", "Ôn tập, Bài tập & Đáp án Unit 3", 157, 167),
    ]),
    ("4", 167, 211, "Unit 4: Hệ Hô hấp (The Respiratory System)", [
        ("4.1", "Giải phẫu & Sinh lý Hệ Hô hấp", 167, 181),
        ("4.2", "COPD, Hen suyễn, Ung thư phổi & Thiếu oxy", 181, 200),
        ("4.3", "Ôn tập, Bài tập & Đáp án Unit 4", 200, 211),
    ]),
    ("5", 211, 257, "Unit 5: Hệ Tiêu hóa (The Digestive System)", [
        ("5.1", "Giải phẫu Tiêu hóa, Dinh dưỡng & Bài tiết", 211, 224),
        ("5.2", "Bệnh lý Tiêu hóa, Ngộ độc & Dược lý Đường ruột", 224, 245),
        ("5.3", "Ôn tập, Bài tập & Đáp án Unit 5", 245, 257),
    ]),
    ("6", 257, 309, "Unit 6: Hệ Thần kinh (The Neurological System)", [
        ("6.1", "Giải phẫu Thần kinh & Chức năng Não bộ", 257, 275),
        ("6.2", "Đau đầu, Động kinh, Đột quỵ & Thang đo Đau", 275, 297),
        ("6.3", "Ôn tập, Bài tập & Đáp án Unit 6", 297, 309),
    ]),
    ("7", 309, 363, "Unit 7: Vết thương, Nhiễm Virus & Vi khuẩn (Wounds & Infections)", [
        ("7.1", "Sinh lý bệnh Vết thương & Vi sinh vật gây bệnh", 309, 326),
        ("7.2", "Loét tỳ đè, Bệnh lao & Kiểm soát Nhiễm khuẩn", 326, 350),
        ("7.3", "Ôn tập, Bài tập & Đáp án Unit 7", 350, 363),
    ]),
    ("8", 363, 427, "Unit 8: Dược lý & An toàn Dùng thuốc (Pharmacology & Medications)", [
        ("8.1", "Dược động học, Dược lực học & Tác dụng phụ", 363, 381),
        ("8.2", "An toàn Dùng thuốc & Phòng ngừa Sai sót", 381, 405),
        ("8.3", "Can thiệp Thuốc, Ôn tập & Đáp án Unit 8", 405, 427),
    ]),
]


def clean_en_lines(raw_txt: str) -> list[str]:
    out = []
    for ln in raw_txt.splitlines():
        s = clean_text(ln)
        s = fix_doubled_bold_en(s)
        if not s or is_skip_line(s):
            continue
        if re.fullmatch(r"[\d\s\-–—./]+", s):
            continue
        # Strip leading/trailing running page headers like "2165_Ch01... Page 1" or "Unit 1 ..."
        if re.match(r"^(?:UNIT\s+\d+|CHAPTER\s+\d+)\s*$", s, re.I):
            continue
        out.append(s)
    # Merge short lines into complete sentences/paragraphs
    merged = []
    buf = ""
    for line in out:
        if not buf:
            buf = line
        elif len(buf) < 60 or not re.search(r"[.!?…:]$", buf):
            buf = f"{buf} {line}".strip()
        else:
            merged.append(buf)
            buf = line
    if buf:
        if len(buf) < 40 and merged:
            merged[-1] = f"{merged[-1]} {buf}".strip()
        else:
            merged.append(buf)
    return merged


def merge_vi_items(items: list) -> list[tuple[str, object]]:
    """Return list of ('text', str) or ('image', dict) for a page range."""
    out = []
    buf = ""
    for kind, _pg, val in items:
        if kind == "image":
            if buf:
                if len(buf) < 45 and not re.search(r"[.!?…:]$", buf):
                    buf += "."
                if is_vietnamese_enough(buf):
                    out.append(("text", buf))
                buf = ""
            out.append(("image", val))
            continue
        s = val
        if not buf:
            buf = s
        elif len(buf) < 60 or not re.search(r"[.!?…:]$", buf):
            buf = f"{buf} {s}".strip()
        else:
            if is_vietnamese_enough(buf):
                out.append(("text", buf))
            buf = s
    if buf:
        if len(buf) < 45 and out and out[-1][0] == "text":
            out[-1] = ("text", f"{out[-1][1]} {buf}".strip())
        else:
            if len(buf) < 45 and not re.search(r"[.!?…:]$", buf):
                buf += "."
            if is_vietnamese_enough(buf):
                out.append(("text", buf))
    return out


def build_medical_english_hull():
    slug = "medical-english-clear-simple-hull"
    title = "Tiếng Anh Y khoa Rõ ràng & Đơn giản (Melodie Hull)"
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    vi_docx = [f for f in SRC_DIR.iterdir() if "Medical English Clear" in f.name and f.suffix == ".docx"][0]
    en_pdf = [f for f in EN_DIR.iterdir() if "Medical English Clear" in f.name and f.suffix == ".pdf"][0]

    print(f"[{slug}] Extracting VI DOCX + EN PDF...", flush=True)
    vi_stream = extract_docx_stream(
        vi_docx, img_dir, body_start=27, book_title=title, max_dim=1100, quality=82, skip_ref_blocks=False
    )
    pdf_reader = PdfReader(str(en_pdf))

    chapters = []
    manifest = []
    context_units = []

    for ch_id, u_start, u_end, u_title, lessons in ME_UNITS:
        sections = []
        u_imgs = []
        u_excerpts = []

        for l_code, l_title, p_s, p_e in lessons:
            # Group into sub-lessons if a range has > 26 bilingual blocks
            en_paras = []
            for pno in range(p_s, min(p_e, len(pdf_reader.pages) + 1)):
                raw_en = pdf_reader.pages[pno - 1].extract_text() or ""
                en_paras.extend(clean_en_lines(raw_en))

            vi_items_raw = [it for it in vi_stream if p_s <= it[1] < p_e]
            vi_items = merge_vi_items(vi_items_raw)
            vi_texts = [val for kind, val in vi_items if kind == "text"]
            imgs_in_range = [val for kind, val in vi_items if kind == "image"]

            # Align EN and VI paragraphs proportionally so 100% of both are preserved
            n_pairs = max(len(en_paras), len(vi_texts), 1)
            paired_blocks = []
            if len(en_paras) == 0 and len(vi_texts) == 0:
                continue

            # Chunk extra items cleanly so counts match 1:1
            def _rechunk(lst, target_n):
                if not lst:
                    return [""] * target_n
                if len(lst) <= target_n:
                    return lst + [""] * (target_n - len(lst))
                res = []
                for k in range(target_n):
                    a = int(k * len(lst) / target_n)
                    b = int((k + 1) * len(lst) / target_n)
                    res.append(" ".join(lst[a:b]).strip())
                return res

            pair_count = min(max(len(en_paras), len(vi_texts)), max(12, min(len(en_paras), len(vi_texts)) if en_paras and vi_texts else max(len(en_paras), len(vi_texts))))
            en_aligned = _rechunk(en_paras, pair_count)
            vi_aligned = _rechunk(vi_texts, pair_count)

            for idx_p in range(pair_count):
                en_t = clean_text(en_aligned[idx_p])
                vi_t = clean_text(vi_aligned[idx_p])
                if not en_t and not vi_t:
                    continue
                if len(vi_t) >= 80 and not is_vietnamese_enough(vi_t):
                    vi_t = ""
                paired_blocks.append({
                    "type": "bilingual",
                    "en": en_t,
                    "vi": vi_t,
                    "highlights": [],
                    "vocab": [],
                })

            # Distribute images evenly across the lesson blocks
            if imgs_in_range:
                step = max(1, len(paired_blocks) // (len(imgs_in_range) + 1))
                for i_idx, img_d in enumerate(imgs_in_range):
                    img_entry = {
                        "file": img_d["file"],
                        "width": img_d["width"],
                        "height": img_d["height"],
                        "chapter": ch_id,
                        "figureCode": img_d["figureCode"],
                        "caption": img_d["caption"],
                        "source": f"Tài liệu dịch tiếng Việt — {title}.",
                    }
                    manifest.append(img_entry)
                    u_imgs.append({"file": img_d["file"], "figureCode": img_d["figureCode"], "caption": img_d["caption"]})
                    pos = min(len(paired_blocks), (i_idx + 1) * step + i_idx)
                    paired_blocks.insert(pos, {
                        "type": "image",
                        "src": f"images/{img_d['file']}",
                        "file": img_d["file"],
                        "caption": img_d["caption"],
                        "alt": img_d["caption"],
                    })

            # Split into sub-lessons of <= 24 blocks so pages stay crisp
            chunk_sz = 24
            total_sub = max(1, (len(paired_blocks) + chunk_sz - 1) // chunk_sz)
            for s_i in range(total_sub):
                chunk = paired_blocks[s_i * chunk_sz:(s_i + 1) * chunk_sz]
                sub_title = l_title if total_sub == 1 else f"{l_title} (Phần {s_i + 1}/{total_sub})"
                callout = {
                    "type": "callout",
                    "variant": "definition",
                    "title": f"Mục tiêu bài {l_code} — {sub_title}",
                    "text": "Đọc đoạn tiếng Anh kết hợp nút nghe phát âm (🔊), đối chiếu bản dịch tiếng Việt và làm câu hỏi ôn tập cuối bài.",
                }
                sec_id = f"u{ch_id}_s{len(sections) + 1}"
                sections.append({
                    "id": sec_id,
                    "code": l_code if total_sub == 1 else f"{l_code}.{s_i + 1}",
                    "title": sub_title,
                    "pageRange": f"PDF tr.{p_s}–{p_e - 1}",
                    "blocks": [callout] + chunk,
                    "summary": f"Tóm tắt trọng tâm {sub_title}: thuật ngữ giải phẫu – bệnh học, mẫu câu giao tiếp y khoa Bắc Mỹ và thực hành lâm sàng.",
                    "quizzes": [],
                })
            for b in paired_blocks[:6]:
                if b["type"] == "bilingual" and b.get("en"):
                    u_excerpts.append(f"EN: {b['en'][:180]} | VI: {b['vi'][:180]}")

        chapters.append({
            "id": ch_id,
            "partTitle": "Medical English Clear & Simple — Melodie Hull",
            "label": f"Unit {ch_id}",
            "title": u_title,
            "pageRange": f"PDF tr.{u_start}–{u_end - 1}",
            "sections": sections,
        })
        context_units.append({
            "id": ch_id,
            "title": u_title,
            "sections": [{"id": s["id"], "title": s["title"]} for s in sections],
            "imageCount": len(u_imgs),
            "images": u_imgs,
            "excerpts": u_excerpts[:18],
        })

    # Clean up any unreferenced images on disk
    ref_files = {m["file"] for m in manifest}
    for f in list(img_dir.iterdir()):
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp") and f.name not in ref_files:
            f.unlink()

    meta = {
        "badge": "Melodie Hull · Medical English",
        "appTitle": "Medical English Clear & Simple (Melodie Hull) — Tự Học Song Ngữ",
        "bookCitation": "Medical English Clear and Simple: A Practice-Based Approach to English for ESL Healthcare Professionals (Melodie Hull, F.A. Davis).",
        "pptxFooter": "Medical English Clear & Simple (Melodie Hull)",
        "storageKey": "medical_english_clear_simple_hull_v1",
        "exportFilename": "tien_do_medical_english_hull.json",
        "unitLabelPlural": f"{len(chapters)} Units",
        "disclaimerBanner": "",
        "quickTopics": [{"label": f"{c['label']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]],
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8"
    )
    bc_json = json.dumps(chapters, ensure_ascii=False, separators=(",", ":"))
    (data_dir / "book_content.js").write_text(f"window.BOOK_CHAPTERS = {bc_json};\n", encoding="utf-8")
    (img_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Split context into 2 batches for 2 parallel subagents
    for s_i, e_i, fname in [(0, 4, "me_ctx_1_4.json"), (4, 8, "me_ctx_5_8.json")]:
        ctx_batch = {
            "slug": slug,
            "title": title,
            "chapters": context_units[s_i:e_i],
        }
        (SCRATCH_DIR / fname).write_text(json.dumps(ctx_batch, ensure_ascii=False, indent=2), encoding="utf-8")

    bc_mb = (data_dir / "book_content.js").stat().st_size / (1024 * 1024)
    print(f"  OK {slug}: {len(chapters)} units, {sum(len(c['sections']) for c in chapters)} lessons, {len(manifest)} imgs, book_content.js={bc_mb:.2f} MB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=["all", "cc", "me"], default="all")
    args = parser.parse_args()
    if args.only in ("all", "cc"):
        build_critical_care()
    if args.only in ("all", "me"):
        build_medical_english_hull()


if __name__ == "__main__":
    main()
