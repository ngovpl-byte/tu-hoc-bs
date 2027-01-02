#!/usr/bin/env python3
"""
Extract 100% content & valid images for 10 newly translated PDFs (Jan 01, 2027)
from C:/Users/phucl/Desktop/cần dịch/sách đã dịch into e:/kiem tien/tu-hoc-bs/public/apps/<slug>/,
export compact context JSONs for subagent authoring, and finalize authored study suites + index.html.
"""

import argparse
import hashlib
import io
import json
import logging
import re
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageStat
import pdfplumber
from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.CRITICAL)

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
SCRATCH_DIR = Path(
    r"C:\Users\phucl\.gemini\antigravity\brain\5a8cc1fb-f26d-4608-9769-984d34fa1fb5\scratch"
)
TEMPLATE_HTML = Path(
    r"C:\Users\phucl\.gemini\config\skills\dung-app-hoc-sach\resources\app_template.html"
)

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
RE_PDF_JUNK = re.compile(
    r"(?:USMLE\s+Step\s+1\s+[\w\s]+\.indb\s+\d+.*|"
    r"\d{1,2}/\d{1,2}/\d{2,4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)|"
    r"^\s*Page\s+\d+\s*$|"
    r"z-library\.sk|1lib\.sk|z-lib\.sk|Downloaded\s+from)",
    re.IGNORECASE,
)
RE_RUNNING_HEADER = re.compile(
    r"^(?:100\s+trường\s+hợp\s+trong\s+chỉnh\s+hình\s+và\s+thấp\s+khớp|"
    r"100\s+trường\s+hợp\s+lâm\s+sàng\s+trong\s+y\s+học|"
    r"HỒ\s+SƠ\s+(?:VỤ\s+ÁN|CA\s+BỆNH)\s*:\s*(?:KHOA\s+HỌC\s+THẦN\s+KINH|Y\s+HỌC\s+CẤP\s+CỨU|TÂM\s+THẦN\s+HỌC)|"
    r"Anatomy\s+Pharmacology\s+Physiology.*|"
    r"Anatomy\s+Immunology|Pharmacology\s+Biochemistry|"
    r"Pathology\s+Microbiology|Behavioral\s+Science/Social\s+Sciences)$",
    re.IGNORECASE,
)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

BOOKS = {
    "100-cases-orthopaedics-rheumatology-singh": {
        "pdf": "100 Cases in Orthopaedics and Rheumatology (PARMINDER J SINGH) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "100 Ca Lâm sàng Chỉnh hình & Thấp khớp học (Parminder J. Singh)",
        "appTitle": "100 Ca Lâm sàng Chỉnh hình & Thấp khớp (Singh) — Tự Học",
        "badge": "100 Cases · Chỉnh hình & Thấp khớp",
        "bookCitation": "100 Cases in Orthopaedics and Rheumatology (Parminder J. Singh, Hodder Arnold).",
        "storageKey": "100_cases_ortho_rheum_singh_v1",
        "exportFilename": "tien_do_100_cases_ortho_rheum.json",
        "category_id": 38,
        "body_start_page": 9,
        "mode": "cases100",
        "parts": [(1, 50, "Phần I: Chỉnh hình học"), (51, 100, "Phần II: Thấp khớp học")],
        "group_size": 10,
    },
    "100-cases-clinical-medicine-rees": {
        "pdf": "100 Cases in Clinical Medicine (P John Rees, James M. Pattison etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "100 Ca Lâm sàng Nội khoa (P. John Rees & James M. Pattison)",
        "appTitle": "100 Ca Lâm sàng Nội khoa (Rees & Pattison) — Tự Học",
        "badge": "100 Cases · Nội khoa Lâm sàng",
        "bookCitation": "100 Cases in Clinical Medicine (P. John Rees, James M. Pattison, Gwyn Williams).",
        "storageKey": "100_cases_clinical_medicine_rees_v1",
        "exportFilename": "tien_do_100_cases_clinical_medicine.json",
        "category_id": 26,
        "body_start_page": 11,
        "mode": "cases100",
        "parts": [(1, 25, "Phần I: Tim mạch & Hô hấp"), (26, 55, "Phần II: Tiêu hóa, Thận & Nội tiết"), (56, 80, "Phần III: Thần kinh, Huyết học & Truyền nhiễm"), (81, 100, "Phần IV: Ca tự lượng giá Tổng hợp")],
        "group_size": 10,
    },
    "case-files-neuroscience-toy": {
        "pdf": "Case Files Neuroscience (C. Toy  Rahul Jandial  Evan Y. Snyder) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Case Files: Khoa học Thần kinh (Toy, Jandial & Snyder)",
        "appTitle": "Case Files: Neuroscience (Toy & Jandial) — Hệ Thống Tự Học",
        "badge": "LANGE Case Files · Thần kinh",
        "bookCitation": "Case Files: Neuroscience (Eugene C. Toy, Rahul Jandial, Evan Y. Snyder).",
        "storageKey": "case_files_neuroscience_toy_v1",
        "exportFilename": "tien_do_case_files_neuroscience.json",
        "category_id": 31,
        "body_start_page": 16,
        "mode": "casefiles",
        "group_size": 6,
    },
    "case-files-psychiatry-toy": {
        "pdf": "Case Files Psychiatry (Eugene C. Toy, Debra L. Klamen, Eugene Toy etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Case Files: Tâm thần học (Eugene C. Toy & Debra L. Klamen)",
        "appTitle": "Case Files: Psychiatry (Toy & Klamen) — Hệ Thống Tự Học",
        "badge": "LANGE Case Files · Tâm thần",
        "bookCitation": "Case Files: Psychiatry (Eugene C. Toy, Debra L. Klamen).",
        "storageKey": "case_files_psychiatry_toy_v1",
        "exportFilename": "tien_do_case_files_psychiatry.json",
        "category_id": 54,
        "body_start_page": 18,
        "mode": "casefiles",
        "group_size": 6,
    },
    "case-files-emergency-medicine-toy": {
        "pdf": "Case files. Emergency medicine (Toy, Eugene C.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Case Files: Y học Cấp cứu (Eugene C. Toy)",
        "appTitle": "Case Files: Emergency Medicine (Eugene C. Toy) — Tự Học",
        "badge": "LANGE Case Files · Cấp cứu",
        "bookCitation": "Case Files: Emergency Medicine (Eugene C. Toy).",
        "storageKey": "case_files_emergency_medicine_toy_v1",
        "exportFilename": "tien_do_case_files_emergency_med.json",
        "category_id": 48,
        "body_start_page": 16,
        "mode": "casefiles",
        "group_size": 6,
    },
    "iemergency-medicine-clerkship-cevik": {
        "pdf": "A Free Book For Emergency Medicine Clerkship Students (iEmergency Medicine for Medical Students and Interns) (Arif Alper Cevik, Lit Sin Quek etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Cẩm nang Thực hành Cấp cứu Lâm sàng (iEmergency Medicine — Cevik)",
        "appTitle": "iEmergency Medicine: Thực hành Cấp cứu (Cevik) — Tự Học",
        "badge": "iEmergency · Cấp cứu Lâm sàng",
        "bookCitation": "A Free Book For Emergency Medicine Clerkship Students (Arif Alper Cevik, Lit Sin Quek et al.).",
        "storageKey": "iemergency_medicine_clerkship_cevik_v1",
        "exportFilename": "tien_do_iemergency_cevik.json",
        "category_id": 48,
        "body_start_page": 10,
        "mode": "chapters",
        "fallback_chapters": 14,
    },
    "kaplan-usmle-step1-pharmacology-2018": {
        "pdf": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Pharmacology (Craig Davis, Steven R. Harris etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 1: Dược lý học (Lecture Notes 2018)",
        "appTitle": "Kaplan USMLE Step 1: Dược lý học (2018) — Tự Học",
        "badge": "Kaplan USMLE Step 1 · Dược lý",
        "bookCitation": "USMLE Step 1 Lecture Notes 2018: Pharmacology (Craig Davis, Steven R. Harris, Kaplan Medical).",
        "storageKey": "kaplan_usmle_step1_pharmacology_2018_v1",
        "exportFilename": "tien_do_kaplan_pharmacology_2018.json",
        "category_id": 60,
        "body_start_page": 10,
        "mode": "chapters",
        "fallback_chapters": 10,
    },
    "kaplan-usmle-step1-physiology-2018": {
        "pdf": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Physiology (L. Britt Wilson, Raj Dasgupta etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 1: Sinh lý học (Lecture Notes 2018)",
        "appTitle": "Kaplan USMLE Step 1: Sinh lý học (2018) — Tự Học",
        "badge": "Kaplan USMLE Step 1 · Sinh lý",
        "bookCitation": "USMLE Step 1 Lecture Notes 2018: Physiology (L. Britt Wilson, Raj Dasgupta, Kaplan Medical).",
        "storageKey": "kaplan_usmle_step1_physiology_2018_v1",
        "exportFilename": "tien_do_kaplan_physiology_2018.json",
        "category_id": 26,
        "body_start_page": 10,
        "mode": "chapters",
        "fallback_chapters": 10,
    },
    "kaplan-usmle-step1-biochemistry-genetics-2018": {
        "pdf": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Biochemistry and Medical Genetics (Sam Turco, Roger Lane, Ryan M. Harden) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 1: Hóa sinh & Di truyền Y học (Lecture Notes 2018)",
        "appTitle": "Kaplan USMLE Step 1: Hóa sinh & Di truyền (2018) — Tự Học",
        "badge": "Kaplan USMLE Step 1 · Hóa sinh & Di truyền",
        "bookCitation": "USMLE Step 1 Lecture Notes 2018: Biochemistry and Medical Genetics (Sam Turco, Roger Lane, Ryan M. Harden).",
        "storageKey": "kaplan_usmle_step1_biochem_genetics_2018_v1",
        "exportFilename": "tien_do_kaplan_biochem_2018.json",
        "category_id": 60,
        "body_start_page": 10,
        "mode": "chapters",
        "fallback_chapters": 10,
    },
    "kaplan-usmle-step1-anatomy-2018": {
        "pdf": "USMLE Step 1 Lecture Notes (Kaplan) 2018 Anatomy (James White, David Seiden) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
        "title": "Kaplan USMLE Step 1: Giải phẫu học (Lecture Notes 2018)",
        "appTitle": "Kaplan USMLE Step 1: Giải phẫu học (2018) — Tự Học",
        "badge": "Kaplan USMLE Step 1 · Giải phẫu",
        "bookCitation": "USMLE Step 1 Lecture Notes 2018: Anatomy (James White, David Seiden, Kaplan Medical).",
        "storageKey": "kaplan_usmle_step1_anatomy_2018_v1",
        "exportFilename": "tien_do_kaplan_anatomy_2018.json",
        "category_id": 23,
        "body_start_page": 10,
        "mode": "chapters",
        "fallback_chapters": 10,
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
    s = re.sub(r"\bHỒ\s+SƠ\s+VỤ\s+ÁN\b", "HỒ SƠ CA BỆNH", s, flags=re.I)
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
    if RE_RUNNING_HEADER.match(s):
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
    book_title = cfg["title"]

    stream = []
    seen_hashes = set()
    img_counter = 0

    with pdfplumber.open(str(pdf_path)) as pdf:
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

            # Collect caption candidates on this page for spatial/proximity matching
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

            # Extract embedded images on this page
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


def _part_for_case(case_num: int, parts_cfg: list) -> str:
    for lo, hi, pname in parts_cfg:
        if lo <= case_num <= hi:
            return pname
    return parts_cfg[-1][2] if parts_cfg else "Nội dung chính"


def partition_stream(stream: list, cfg: dict) -> list[tuple[str, str, str, list]]:
    """Returns list of (ch_id, part_name, ch_title, items)."""
    mode = cfg.get("mode", "chapters")

    if mode == "cases100":
        # Detect TRƯỜNG HỢP N / CA N / CASE N
        case_starts = []
        for idx, it in enumerate(stream):
            if it[0] == "text":
                m = re.match(r"^(?:TRƯỜNG\s+HỢP|CA\s+LÂM\s+SÀNG|CA\s+BỆNH|CASE)\s+(\d+)\b(?:\s*[:.\-–]?\s*(.*))?$", it[2], re.I)
                if m and len(it[2]) < 120:
                    cnum = int(m.group(1))
                    if 1 <= cnum <= 105 and (not case_starts or cnum > case_starts[-1][0]):
                        ctitle = (m.group(2) or "").strip()
                        case_starts.append((cnum, ctitle, idx))
        if len(case_starts) >= 40:
            # Group into chapters of group_size cases
            gsize = cfg.get("group_size", 10)
            parts_cfg = cfg.get("parts", [(1, 100, "Nội dung chính")])
            buckets = []
            for g_idx in range(0, len(case_starts), gsize):
                grp = case_starts[g_idx:g_idx + gsize]
                s_idx = grp[0][2] if g_idx > 0 else 0
                e_idx = case_starts[g_idx + gsize][2] if (g_idx + gsize) < len(case_starts) else len(stream)
                c_lo, c_hi = grp[0][0], grp[-1][0]
                ch_id = str(len(buckets) + 1)
                part_name = _part_for_case(c_lo, parts_cfg)
                ch_title = f"Ca lâm sàng {c_lo}–{c_hi}"
                buckets.append((ch_id, part_name, ch_title, stream[s_idx:e_idx]))
            return buckets

    if mode == "casefiles":
        case_starts = []
        for idx, it in enumerate(stream):
            if it[0] == "text":
                m = re.match(r"^(?:TRƯỜNG\s+HỢP|CA\s+BỆNH|CASE)\s+(\d+)\b(?:\s*[:.\-–]?\s*(.*))?$", it[2], re.I)
                if m and len(it[2]) < 120:
                    cnum = int(m.group(1))
                    if 1 <= cnum <= 70 and (not case_starts or cnum == case_starts[-1][0] + 1 or (cnum > case_starts[-1][0] and cnum - case_starts[-1][0] <= 3)):
                        ctitle = (m.group(2) or "").strip()
                        case_starts.append((cnum, ctitle, idx))
        if len(case_starts) >= 20:
            gsize = cfg.get("group_size", 6)
            buckets = []
            for g_idx in range(0, len(case_starts), gsize):
                grp = case_starts[g_idx:g_idx + gsize]
                s_idx = grp[0][2] if g_idx > 0 else 0
                e_idx = case_starts[g_idx + gsize][2] if (g_idx + gsize) < len(case_starts) else len(stream)
                c_lo, c_hi = grp[0][0], grp[-1][0]
                ch_id = str(len(buckets) + 1)
                buckets.append((ch_id, "Các ca lâm sàng trọng tâm", f"Ca lâm sàng {c_lo}–{c_hi}", stream[s_idx:e_idx]))
            return buckets

    # General chapters mode (CHƯƠNG N / Chương N / Chapter N)
    ch_starts = []
    for idx, it in enumerate(stream):
        if it[0] == "text":
            m = re.match(r"^(?:CHƯƠNG|Chương|Chapter)\s+(\d+)\b(?:\s*[●•:.\-–]?\s*(.+))?$", it[2])
            if m and len(it[2]) < 120:
                cnum = int(m.group(1))
                ctitle = (m.group(2) or "").strip()
                if 1 <= cnum <= 60 and (not ch_starts or cnum > ch_starts[-1][0]):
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

    # Fallback: clean balanced sections by page breaks (never named after book title)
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
            re.match(r"^(?:CHƯƠNG|PHẦN|MỤC|BÀI|TRƯỜNG\s+HỢP|CA\s+LÂM\s+SÀNG|CA\s+BỆNH|CÂU\s+TRẢ\s+LỜI|ĐÁP\s+ÁN)\s+[\dIVX]+", s, re.I)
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

    cur_sub_title = ""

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
        is_case_hdr = (
            b["type"] == "subheading"
            and re.match(r"^(?:TRƯỜNG\s+HỢP|CA\s+LÂM\s+SÀNG|CA\s+BỆNH|CASE)\s+\d+", b["text"], re.I)
        )
        if is_case_hdr and cur:
            flush()
            cur_sub_title = b["text"][:90]
        elif b["type"] == "paragraph" and p_cnt >= max_paras:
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

    for ch_id, part_name, ch_title, items in buckets:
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
    print(f"  OK {slug}: {len(chapters)} chapters, {sum(len(c['sections']) for c in chapters)} sections, {len(manifest)} imgs, book_content.js={bc_mb:.2f} MB", flush=True)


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

    # Deduplicate and validate image_quiz against manifest
    raw_iq = authored.get("image_quiz", [])
    seen_iq = set()
    image_quiz = []
    for q in raw_iq:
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

    (data_dir / "slides_data.js").write_text(
        "window.SLIDES_DATA = " + json.dumps(slides, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    (data_dir / "mcq_data.js").write_text(
        "window.MCQ_DATA = " + json.dumps(mcq, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    (data_dir / "image_quiz_data.js").write_text(
        "window.IMAGE_QUIZ_DATA = " + json.dumps(image_quiz, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    (data_dir / "essay_data.js").write_text(
        "window.ESSAY_DATA = " + json.dumps(essay, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    (data_dir / "glossary_data.js").write_text(
        "window.GLOSSARY_DATA = " + json.dumps(glossary, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    deploy_index_html(app_dir, cfg["appTitle"], version=1)
    print(f"  FINALIZED {slug}: slides={len(slides)}, mcq={len(mcq)}, spot={len(image_quiz)}, essay={len(essay)}, glossary={len(glossary)}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["extract", "finalize"])
    parser.add_argument("--slugs", type=str, default="")
    args = parser.parse_args()
    targets = [s.strip() for s in args.slugs.split(",") if s.strip()] if args.slugs else list(BOOKS.keys())
    for s in targets:
        if args.action == "extract":
            extract_one(s)
        else:
            finalize_one(s)


if __name__ == "__main__":
    main()
