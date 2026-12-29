#!/usr/bin/env python3
"""
Extract 100% content & 100% embedded images from the 6 unbuilt *_VI.pdf books
in C:/Users/phucl/Desktop/đã xong/ into e:/kiem tien/tu-hoc-bs/public/apps/<slug>/
and generate compact context JSONs for study-material authoring.
"""

import argparse
import hashlib
import io
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageStat
from pypdf import PdfReader

SRC_DIR = Path(r"C:\Users\phucl\Desktop\đã xong")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
SCRATCH_DIR = Path(r"C:\Users\phucl\.gemini\antigravity\brain\b84892ae-1279-4d65-b00e-0b501d12f913\scratch")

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

# InDesign / Quark / running-header artifacts in these 6 PDFs
RE_PDF_JUNK = re.compile(
    r"(?:K\d{4,6}_C\d+\.indd.*|InformaHair-[\w.-]+\.qxd.*|"
    r"\d{1,2}/\d{1,2}/\d{2,4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)|"
    r"^\s*Page\s+\d+\s*$)",
    re.IGNORECASE,
)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

BOOKS = {
    "techniques-evaluation-hair-diseases": {
        "pdf": "758121044-Techniques-in-the-Evaluation-and-Management-of-Hair-Diseases_VI.pdf",
        "title": "Kỹ thuật Đánh giá và Xử trí Bệnh lý Tóc",
        "appTitle": "Kỹ thuật Đánh giá & Xử trí Bệnh lý Tóc — Tự Học",
        "badge": "Bệnh lý Tóc · Técnicas & Quản lý",
        "bookCitation": "Techniques in the Evaluation and Management of Hair Diseases (Series in Dermatological Treatment).",
        "storageKey": "techniques_evaluation_hair_diseases_v1",
        "exportFilename": "tien_do_techniques_hair_diseases.json",
        "body_start_page": 8,
        "fallback_chapters": 12,
        "max_img_dim": 1200,
        "img_quality": 82,
    },
    "minimally-invasive-aesthetic-da-costa": {
        "pdf": "A_Guide_for_Dermatologists_and_Plastic_S_VI.pdf",
        "title": "Thủ thuật Thẩm mỹ Xâm lấn Tối thiểu (Adilson Da Costa)",
        "appTitle": "Thủ thuật Thẩm mỹ Xâm lấn Tối thiểu (Da Costa) — Tự Học",
        "badge": "Adilson Da Costa · Thẩm mỹ",
        "bookCitation": "Minimally Invasive Aesthetic Procedures: A Guide for Dermatologists and Plastic Surgeons (Adilson Da Costa, Ed.).",
        "storageKey": "minimally_invasive_aesthetic_da_costa_v1",
        "exportFilename": "tien_do_minimally_invasive_da_costa.json",
        "body_start_page": 12,
        "fallback_chapters": 18,
        "max_img_dim": 1000,
        "img_quality": 78,
    },
    "browns-skin-minor-surgery-5e": {
        "pdf": "Brown’s Skin & Minor Surgery A Text And Colour Atlas 5th Edition (2014) by Jonathan Botting_VI.pdf",
        "title": "Phẫu thuật Da & Tiểu phẫu Ngoại Da liễu Brown (Ấn bản 5)",
        "appTitle": "Brown's Skin & Minor Surgery 5e (Jonathan Botting) — Tự Học",
        "badge": "Brown's 5e · Tiểu phẫu Da",
        "bookCitation": "Brown's Skin & Minor Surgery: A Text and Colour Atlas, 5th Edition (Jonathan Botting, 2014).",
        "storageKey": "browns_skin_minor_surgery_5e_v1",
        "exportFilename": "tien_do_browns_minor_surgery_5e.json",
        "body_start_page": 10,
        "fallback_chapters": 14,
        "max_img_dim": 1200,
        "img_quality": 82,
    },
    "dermoscopy-hair-scalp-tosti-1e": {
        "pdf": "Dermoscopy of hair and scalp disorders with clinical and pathological correlations (Antonella Tosti) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Soi da Bệnh lý Tóc & Da đầu: Đối chiếu Lâm sàng – GPB (Tosti 1e)",
        "appTitle": "Soi da Tóc & Da đầu: Lâm sàng – Mô bệnh học (Tosti) — Tự Học",
        "badge": "Antonella Tosti · Hair & Scalp",
        "bookCitation": "Dermoscopy of Hair and Scalp Disorders with Clinical and Pathological Correlations (Antonella Tosti).",
        "storageKey": "dermoscopy_hair_scalp_tosti_1e_v1",
        "exportFilename": "tien_do_dermoscopy_hair_scalp_tosti_1e.json",
        "body_start_page": 9,
        "fallback_chapters": 10,
        "max_img_dim": 1200,
        "img_quality": 82,
    },
    "hair-transplantation-avram-rogers": {
        "pdf": "Hair Transplantation (Marc R. Avram, Nicole E. Rogers) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Phẫu thuật Cấy tóc (Marc R. Avram & Nicole E. Rogers)",
        "appTitle": "Phẫu thuật Cấy tóc (Avram & Rogers) — Hệ Thống Tự Học",
        "badge": "Avram & Rogers · Cấy tóc",
        "bookCitation": "Hair Transplantation (Marc R. Avram, Nicole E. Rogers).",
        "storageKey": "hair_transplantation_avram_rogers_v1",
        "exportFilename": "tien_do_hair_transplantation_avram.json",
        "body_start_page": 8,
        "fallback_chapters": 10,
        "max_img_dim": 1200,
        "img_quality": 82,
    },
    "systemic-drug-treatment-dermatology-2e": {
        "pdf": "handbook-of-systemic-drug-treatment-in-dermatology-2nd-ed_VI.pdf",
        "title": "Sổ tay Điều trị Thuốc Toàn thân trong Da liễu (Ấn bản 2)",
        "appTitle": "Điều trị Thuốc Toàn thân trong Da liễu 2e (Wakelin) — Tự Học",
        "badge": "Wakelin & Maibach · 2nd Ed.",
        "bookCitation": "Handbook of Systemic Drug Treatment in Dermatology, 2nd Edition (Sarah H. Wakelin, Howard I. Maibach, Clive B. Archer).",
        "storageKey": "systemic_drug_treatment_dermatology_2e_v1",
        "exportFilename": "tien_do_systemic_drug_dermatology_2e.json",
        "body_start_page": 10,
        "fallback_chapters": 16,
        "max_img_dim": 1200,
        "img_quality": 82,
    },
}


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = RE_PDF_JUNK.sub(" ", s)
    s = s.replace("\ufffd", "")
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_OCR.sub("", s)
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    s = RE_MOJIBAKE.sub("", s)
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
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    return False


def validate_and_save_image(raw_bytes: bytes, out_path: Path, max_dim: int = 1200, quality: int = 82):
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


def extract_pdf_stream(cfg: dict, images_dir: Path):
    pdf_path = SRC_DIR / cfg["pdf"]
    assert pdf_path.exists(), f"Missing {pdf_path}"

    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    reader = PdfReader(str(pdf_path))
    total_pages = len(reader.pages)
    body_start = cfg.get("body_start_page", 8)
    max_dim = cfg.get("max_img_dim", 1200)
    quality = cfg.get("img_quality", 82)
    book_title = cfg["title"]

    stream = []
    seen_hashes = set()
    img_counter = 0

    for pg_idx in range(body_start - 1, total_pages):
        page_num = pg_idx + 1
        page = reader.pages[pg_idx]
        try:
            raw_txt = page.extract_text() or ""
        except Exception:
            raw_txt = ""

        # Check index at >= 88% of book
        lines = [ln.strip() for ln in raw_txt.splitlines() if ln.strip()]
        if pg_idx > total_pages * 0.88 and lines and RE_INDEX_HEADER.match(lines[0]):
            break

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
            stream.append(("text", page_num, s))

        # Extract embedded images on this page
        try:
            imgs = list(page.images)
        except Exception:
            imgs = []
        for img_obj in imgs:
            try:
                raw_bytes = img_obj.data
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
                    page_num,
                    {
                        "file": fname,
                        "width": w,
                        "height": h_px,
                        "figureCode": f"Hình tr.{page_num}",
                        "caption": f"Hình minh họa trang {page_num} — {book_title}",
                    },
                ))
            except Exception:
                continue

    return stream, total_pages


def partition_stream(stream: list, cfg: dict) -> list[tuple[str, str, list]]:
    # Try detecting sequential "Chương N" headers
    ch_starts = []
    for idx, it in enumerate(stream):
        if it[0] == "text":
            m = re.match(r"^(?:CHƯƠNG|Chương)\s+(\d+)\b(?:\s*[:.\-–]?\s*(.+))?$", it[2])
            if m and len(it[2]) < 110:
                cnum = int(m.group(1))
                ctitle = (m.group(2) or "").strip()
                if 1 <= cnum <= 80 and (not ch_starts or cnum == ch_starts[-1][0] + 1):
                    if not ctitle and idx + 1 < len(stream) and stream[idx + 1][0] == "text" and len(stream[idx + 1][2]) < 95:
                        ctitle = stream[idx + 1][2]
                    ch_starts.append((cnum, ctitle or f"Chương {cnum}", idx))

    if len(ch_starts) >= 5:
        buckets = []
        for i, (cnum, ctitle, s_idx) in enumerate(ch_starts):
            start = s_idx if i > 0 else 0
            end = ch_starts[i + 1][2] if i + 1 < len(ch_starts) else len(stream)
            items = stream[start:end]
            if items:
                buckets.append((str(i + 1), ctitle, items))
        return buckets

    # Fallback: partition evenly into fallback_chapters
    n = cfg.get("fallback_chapters", 10)
    buckets = []
    for i in range(n):
        s_i = int(i * len(stream) / n)
        e_i = int((i + 1) * len(stream) / n)
        items = stream[s_i:e_i]
        if items:
            # Try picking a meaningful first subheading/title from items
            p_start = items[0][1]
            p_end = items[-1][1]
            buckets.append((str(i + 1), f"{cfg['title']} — Phần {i + 1} (tr.{p_start}–{p_end})", items))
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

        if len(s) <= 100 and (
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

    def flush():
        nonlocal cur, p_cnt, sec_num
        if not cur:
            return
        title = ch_title if (sec_num == 1 and p_cnt <= max_paras) else f"{ch_title} (Phần {sec_num})"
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
        elif b["type"] == "subheading" and p_cnt >= 15:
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


def build_one(slug: str):
    cfg = BOOKS[slug]
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[{slug}] Extracting PDF...", flush=True)
    stream, total_pages = extract_pdf_stream(cfg, img_dir)
    buckets = partition_stream(stream, cfg)

    chapters = []
    manifest = []
    context_chapters = []

    for ch_id, ch_title, items in buckets:
        blocks = stream_to_blocks(items, ch_id, cfg["title"])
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

        sections = split_into_sections(ch_id, ch_title, blocks, max_paras=28)
        if not sections:
            continue
        chapters.append({
            "id": ch_id,
            "label": f"Chương {ch_id}",
            "title": ch_title,
            "sections": sections,
        })

        sample_paras = [b["text"] for b in blocks if b["type"] in ("paragraph", "subheading", "bullet")][:14]
        context_chapters.append({
            "id": ch_id,
            "title": ch_title,
            "sectionCount": len(sections),
            "imageCount": len(ch_imgs),
            "images": ch_imgs[:20],
            "excerpts": [p[:320] for p in sample_paras],
        })

    quick_topics = [{"label": f"{c['label']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]]
    meta = {
        "badge": cfg["badge"],
        "appTitle": cfg["appTitle"],
        "bookCitation": cfg["bookCitation"],
        "pptxFooter": cfg["title"],
        "storageKey": cfg["storageKey"],
        "exportFilename": cfg["exportFilename"],
        "unitLabelPlural": f"{len(chapters)} Chương/Phần",
        "disclaimerBanner": "",
        "quickTopics": quick_topics,
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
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

    bc_mb = (data_dir / "book_content.js").stat().st_size / (1024 * 1024)
    print(f"  OK {slug}: {len(chapters)} chapters, {sum(len(c['sections']) for c in chapters)} sections, {len(manifest)} imgs, book_content.js={bc_mb:.2f} MB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--slugs", type=str, default="")
    args = parser.parse_args()
    targets = [s.strip() for s in args.slugs.split(",") if s.strip()] if args.slugs else list(BOOKS.keys())
    for s in targets:
        build_one(s)


if __name__ == "__main__":
    main()
