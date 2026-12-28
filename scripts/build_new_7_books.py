#!/usr/bin/env python3
"""
Extract 100% content & 100% images for the 7 newly translated books into
e:/kiem tien/tu-hoc-bs/public/apps/<slug>/ and generate compact context JSONs
for study-material authoring.
"""

import argparse
import hashlib
import io
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from PIL import Image, ImageStat

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
SCRATCH_DIR = Path(r"C:\Users\phucl\.gemini\antigravity\brain\b84892ae-1279-4d65-b00e-0b501d12f913\scratch")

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

RE_UI_NOISE = re.compile(
    r"^(?:Gửi câu trả lời|Phạm vi tham chiếu|Tiến sĩ Jamil Alrajhi|PassMedicine|Alrajhi Jad|"
    r"773-555-493|jameelalrajhi@gmail\.com|June 29, 2025|m m m|1-)$",
    re.IGNORECASE,
)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")


BOOKS = {
    "dermatoscopy-clinical-practice-2e-micali": {
        "docx": "Dermatoscopy in Clinical Practice (Micali, Giuseppe) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Soi da trong Thực hành Lâm sàng (Ấn bản 2)",
        "appTitle": "Soi da trong Thực hành Lâm sàng (Micali 2e) — Hệ Thống Tự Học",
        "badge": "G. Micali & F. Lacarrubba · 2e",
        "bookCitation": "Dermatoscopy in Clinical Practice: Beyond Pigmented Lesions, 2nd Ed. (Giuseppe Micali, Francesco Lacarrubba).",
        "storageKey": "dermatoscopy_clinical_practice_2e_micali_v1",
        "exportFilename": "tien_do_dermatoscopy_micali_2e.json",
        "body_start_page": 12,
        "page_offset": 17,
        "max_img_dim": 1200,
        "img_quality": 84,
        "chapters": [
            ("1", 1, "Thiết bị dùng cho soi da & quay video da liễu"),
            ("2", 9, "Bệnh ký sinh trùng: Ghẻ"),
            ("3", 15, "Bệnh ký sinh trùng: Bệnh chấy rận"),
            ("4", 21, "Theo dõi điều trị ghẻ và chấy rận"),
            ("5", 25, "Bệnh ký sinh trùng: Bệnh Demodex & Tungiasis"),
            ("6", 31, "Bệnh ký sinh trùng: Ấu trùng di chuyển dưới da"),
            ("7", 33, "Bệnh ký sinh trùng: Bệnh Leishmaniasis da"),
            ("8", 37, "Bệnh ký sinh trùng: Bệnh Trombiculiasis"),
            ("9", 39, "Bệnh truyền nhiễm: Mụn cóc ngoài da & sinh dục"),
            ("10", 43, "Bệnh truyền nhiễm: U mềm lây"),
            ("11", 47, "Bệnh truyền nhiễm: Nấm da đầu"),
            ("12", 55, "Rối loạn rụng tóc và thân tóc"),
            ("13", 67, "Bệnh viêm da: Bệnh vảy nến"),
            ("14", 79, "Bệnh viêm da: Lichen planus"),
            ("15", 87, "Mề đay thông thường và viêm mạch mề đay"),
            ("16", 93, "Bệnh mô liên kết"),
            ("17", 97, "Bệnh trứng cá đỏ (Rosacea)"),
            ("18", 101, "Bệnh xuất huyết sắc tố"),
            ("19", 105, "Bệnh vảy nến dạng lichen & Porokeratosis"),
            ("20", 111, "U tế bào đáy & Tổn thương không sắc tố"),
            ("21", 117, "U gai tế bào sáng (Clear cell acanthoma)"),
            ("22", 121, "U hạt mủ (Pyogenic granuloma)"),
            ("23", 125, "U mạch sừng (Angiokeratoma)"),
            ("24", 127, "Tăng sản tuyến bã nhờn"),
            ("25", 131, "Tổn thương dạng u vàng"),
            ("26", 137, "Bệnh dày sừng lỗ chân lông"),
            ("27", 141, "U nang tuyến mồ hôi apocrine"),
            ("28", 145, "Bệnh Bowen"),
            ("29", 151, "Dày sừng quang hóa & Ung thư biểu mô tế bào vảy"),
            ("30", 159, "Dị tật mao mạch"),
            ("31", 167, "Các rối loạn da khác"),
            ("32", 179, "Da tổn thương do ánh nắng mặt trời và lão hóa"),
        ],
    },
    "dermoscopy-hair-nails-2e-tosti": {
        "docx": "Dermoscopy of the hair and nails (Tosti, Antonella) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Soi da của Tóc và Móng tay (Tosti 2e)",
        "appTitle": "Soi da Tóc & Móng tay (Antonella Tosti 2e) — Hệ Thống Tự Học",
        "badge": "Antonella Tosti · 2nd Ed.",
        "bookCitation": "Dermoscopy of the Hair and Nails, 2nd Ed. (Antonella Tosti, 2016).",
        "storageKey": "dermoscopy_hair_nails_2e_tosti_v1",
        "exportFilename": "tien_do_dermoscopy_hair_nails_tosti_2e.json",
        "body_start_page": 13,
        "page_offset": 12,
        "max_img_dim": 1200,
        "img_quality": 84,
        "chapters": [
            ("1", 1, "Các kiểu mẫu soi tóc (Mô hình nang, giữa nang & thân tóc)"),
            ("2", 21, "Da đầu bình thường"),
            ("3", 25, "Dụng cụ soi da đầu & Cách khám"),
            ("4", 29, "Chứng rụng tóc không để lại sẹo"),
            ("5", 50, "Chứng rụng tóc gây sẹo nguyên phát"),
            ("6", 71, "Các rối loạn ở thân tóc"),
            ("7", 77, "Bệnh lý về tóc ở trẻ em"),
            ("8", 84, "Soi da đầu ở người da màu"),
            ("9", 98, "Sự phong hóa của tóc"),
            ("10", 105, "Bệnh hệ thống biểu hiện ở tóc"),
            ("11", 112, "Các bệnh viêm da đầu"),
            ("12", 117, "Bệnh nhiễm trùng da đầu & tóc"),
            ("13", 122, "Bệnh ký sinh trùng ở da đầu"),
            ("14", 126, "Rối loạn lông trên cơ thể"),
            ("15", 133, "Đánh giá chân tóc & Trichogram"),
            ("16", 136, "Sinh thiết có hướng dẫn bằng soi da"),
            ("17", 142, "Soi da ngoài cơ thể (Ex vivo dermoscopy)"),
            ("18", 145, "Soi da trong bệnh rụng lông ở thú y"),
            ("19", 159, "Soi da bản móng tay"),
            ("20", 163, "Soi da vùng nếp gấp móng gần"),
            ("21", 165, "Soi da vùng dưới móng"),
            ("22", 167, "Soi da vùng rìa xa của móng tay"),
            ("23", 169, "Các bệnh viêm móng"),
            ("24", 172, "Bệnh lý về móng do chấn thương"),
            ("25", 177, "Hội chứng móng dễ gãy"),
            ("26", 179, "Bệnh nấm móng"),
            ("27", 182, "Khối u vùng móng tay"),
            ("28", 187, "Bệnh hắc tố móng (Melanonychia)"),
            ("29", 195, "Rối loạn mô liên kết ở móng"),
        ],
    },
    "hair-loss-principles-shapiro": {
        "docx": "Hair Loss Principles of Diagnosis and Management of Alopecia (Jerry Shapiro) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Rụng tóc: Nguyên tắc Chẩn đoán và Quản lý (Shapiro)",
        "appTitle": "Nguyên tắc Chẩn đoán & Điều trị Rụng tóc (Jerry Shapiro) — Tự Học",
        "badge": "Jerry Shapiro · Alopecia",
        "bookCitation": "Hair Loss: Principles of Diagnosis and Management of Alopecia (Jerry Shapiro).",
        "storageKey": "hair_loss_principles_shapiro_v1",
        "exportFilename": "tien_do_hair_loss_shapiro.json",
        "body_start_page": 11,
        "page_offset": 10,
        "max_img_dim": 1200,
        "img_quality": 84,
        "chapters": [
            ("1", 1, "Đánh giá bệnh nhân có chứng rụng tóc"),
            ("2", 19, "Rụng tóc từng mảng: Cơ chế, lâm sàng, chẩn đoán & quản lý"),
            ("3", 83, "Rụng tóc do di truyền (Androgenetic Alopecia)"),
            ("4", 121, "Điều trị phẫu thuật rụng tóc do di truyền"),
            ("5", 135, "Rụng tóc do thuốc"),
            ("6", 147, "Rụng tóc giai đoạn Telogen: Cấp tính và Mạn tính"),
            ("7", 155, "Rụng tóc gây sẹo (Cicatricial Alopecia)"),
        ],
    },
    "alopecias-diagnosis-treatments-bouhanna": {
        "docx": "Alopecias  diagnosis and treatments (Bouhanna, Eric Bouhanna, Pierre) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Alopecias: Chẩn đoán và Các phương pháp Điều trị (Bouhanna)",
        "appTitle": "Alopecias: Chẩn đoán & Điều trị (Bouhanna) — Hệ Thống Tự Học",
        "badge": "Pierre & Eric Bouhanna",
        "bookCitation": "Alopecias: Diagnosis and Treatments (Pierre Bouhanna, Eric Bouhanna).",
        "storageKey": "alopecias_bouhanna_v1",
        "exportFilename": "tien_do_alopecias_bouhanna.json",
        "body_start_page": 12,
        "page_offset": 12,
        "max_img_dim": 1200,
        "img_quality": 84,
        "chapters": [
            ("1", 1, "Sinh học của nang tóc"),
            ("2", 11, "Khám tóc và da đầu"),
            ("3", 27, "Soi da đầu (Trichoscopy)"),
            ("4", 35, "Rụng tóc và đánh giá bệnh nhân"),
            ("5", 45, "Chẩn đoán phân biệt các chứng rụng tóc"),
            ("6", 59, "Điều trị chứng rụng tóc do di truyền ở nam giới"),
            ("7", 67, "Điều trị chứng rụng tóc do di truyền ở nữ giới"),
            ("8", 71, "Điều trị chứng rụng tóc lan tỏa"),
            ("9", 79, "Quản lý chứng rụng tóc khu trú không để lại sẹo"),
            ("10", 91, "Rụng tóc do chấn thương"),
            ("11", 99, "Quản lý chứng rụng tóc sẹo nguyên phát mắc phải"),
            ("12", 119, "Quản lý rụng tóc ở người gốc Phi"),
            ("13", 131, "Quản lý rụng tóc ở người châu Á"),
            ("14", 151, "Cấy ghép tóc trong tái tạo khuôn mặt và da đầu"),
            ("15", 163, "Cấy ghép tóc thẩm mỹ da đầu và tóc trên cơ thể"),
            ("16", 189, "Cấy ghép tế bào nang tóc: Nhân bản tóc"),
            ("17", 195, "Huyết tương giàu tiểu cầu (PRP) và tế bào gốc"),
            ("18", 211, "Liệu pháp hỗ trợ: Tóc nhân tạo, phun xăm, tóc giả"),
            ("19", 225, "Thẩm mỹ tóc"),
        ],
    },
    "clinical-cases-internal-medicine-azer": {
        "docx": "Clinical Cases in Internal Medicine (Azer, Samy) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Các Trường hợp Lâm sàng trong Nội khoa (Samy Azer)",
        "appTitle": "Ca Lâm sàng Nội khoa (Samy Azer) — Hệ Thống Tự Học",
        "badge": "Samy Azer · Nội khoa",
        "bookCitation": "Clinical Cases in Internal Medicine (Samy Azer).",
        "storageKey": "clinical_cases_internal_medicine_azer_v1",
        "exportFilename": "tien_do_clinical_cases_azer.json",
        "body_start_page": 12,
        "max_img_dim": 1200,
        "img_quality": 84,
        "mode": "azer",
    },
    "passmedicine-mrcp2-endocrine-2025": {
        "docx": "PassMedicine MRCP Part II 2025 Endocrine (Dr. Jamil Alrajhi) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "PassMedicine MRCP Part II 2025 — Nội tiết học",
        "appTitle": "PassMedicine MRCP Part II 2025: Nội tiết (Endocrine) — Tự Học",
        "badge": "MRCP Part II 2025 · Endocrine",
        "bookCitation": "PassMedicine MRCP Part II 2025 Endocrinology (Edited by Dr. Jamil Alrajhi).",
        "storageKey": "passmedicine_mrcp2_endocrine_2025_v1",
        "exportFilename": "tien_do_passmedicine_endo_2025.json",
        "body_start_page": 2,
        "max_img_dim": 1000,
        "img_quality": 80,
        "mode": "passmedicine",
    },
    "fishman-pulmonary-diseases-5e": {
        "docx": "Fishman’s Pulmonary Diseases and Disorders, Fifth Edition (Grippi, Michael  Elias, Jack  Fishman etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
        "title": "Bệnh học Phổi Fishman (Ấn bản 5)",
        "appTitle": "Fishman's Pulmonary Diseases & Disorders 5e — Hệ Thống Tự Học",
        "badge": "Đại giáo trình · Fishman 5e",
        "bookCitation": "Fishman's Pulmonary Diseases and Disorders, 5th Edition (Michael A. Grippi et al.).",
        "storageKey": "fishman_pulmonary_diseases_5e_v1",
        "exportFilename": "tien_do_fishman_pulmonary_5e.json",
        "body_start_page": 45,
        "max_img_dim": 1000,
        "img_quality": 78,
        "mode": "fishman",
    },
}


def clean_text(s: str) -> str:
    if not s:
        return ""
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
    if RE_PAGE_MARKER.match(s) or RE_BLANK_PAGE.match(s):
        return True
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    if RE_UI_NOISE.match(s):
        return True
    if s.startswith(("Bản dịch tiếng Việt", "Generated by")):
        return True
    if re.match(r"^CHAPTER\s+\d+\s*■", s, re.I):
        return True
    return False


def validate_and_save_image(raw_bytes: bytes, out_path: Path, max_dim: int = 1200, quality: int = 84):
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


def extract_stream_fast(cfg: dict, images_dir: Path):
    """Extract ordered stream of ('text', page, str) and ('image', page, dict) using zipfile+ET."""
    docx_path = SRC_DIR / cfg["docx"]
    assert docx_path.exists(), f"Missing {docx_path}"

    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    stream = []
    seen_hashes = set()
    img_counter = 0
    cur_page = 0
    in_refs = False
    body_start = cfg.get("body_start_page", 10)
    max_dim = cfg.get("max_img_dim", 1200)
    quality = cfg.get("img_quality", 84)
    book_title = cfg["title"]

    with zipfile.ZipFile(docx_path, "r") as z:
        rel_map = parse_rels(z)
        namelist = set(z.namelist())
        xml_bytes = z.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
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

            if RE_REF_HEADER.match(raw_text):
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
                fname = f"img_{img_counter:04d}.jpg" if cfg.get("mode") == "fishman" else f"img_{img_counter:03d}.jpg"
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

        if len(s) <= 105 and (
            re.match(r"^(?:CHƯƠNG|PHẦN|MỤC|BÀI|CA\s+LÂM\s+SÀNG|TRƯỜNG\s+HỢP|CÂU\s+HỎI)\s+[\dIVX]+", s, re.I)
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


def partition_by_toc_pages(stream: list, cfg: dict) -> list[tuple[str, str, list]]:
    offset = cfg.get("page_offset", 0)
    chs = cfg["chapters"]
    buckets = []
    for i, (ch_id, toc_pg, ch_title) in enumerate(chs):
        p_start = toc_pg + offset if i > 0 else 0
        p_end = (chs[i + 1][1] + offset) if i + 1 < len(chs) else 999999
        items = [it for it in stream if p_start <= it[1] < p_end]
        if items:
            buckets.append((ch_id, ch_title, items))
    return buckets


def partition_azer(stream: list) -> list[tuple[str, str, list]]:
    part_titles = {
        "1": "Phần 1: Hệ thống Tiêu hóa & Gan mật",
        "2": "Phần 2: Hệ thống Tim mạch & Hô hấp",
        "3": "Phần 3: Hệ thống Thần kinh",
        "4": "Phần 4: Hệ thống Nội tiết",
        "5": "Phần 5: Hệ thống Huyết học & Miễn dịch",
        "6": "Phần 6: Hệ thống Cơ xương khớp",
        "7": "Phần 7: Hệ thống Thận & Tiết niệu",
    }
    buckets = {str(i): [] for i in range(1, 8)}
    cur_part = "1"
    for it in stream:
        if it[0] == "text":
            m = re.match(r"^PHẦN\s+(\d+)\b", it[2])
            if m and m.group(1) in buckets:
                cur_part = m.group(1)
                continue
        buckets[cur_part].append(it)
    return [(k, part_titles[k], buckets[k]) for k in sorted(buckets.keys(), key=int) if buckets[k]]


def partition_passmedicine(stream: list) -> list[tuple[str, str, list]]:
    # Split PassMedicine into 12 balanced thematic/sequential modules (~50-60 questions each)
    q_markers = []
    for idx, it in enumerate(stream):
        if it[0] == "text" and re.match(r"^Câu hỏi\s+\d+\s+trong\s+(?:tổng\s+)?số\s+\d+", it[2]):
            q_markers.append(idx)
    if len(q_markers) < 20:
        # fallback uniform 10 parts
        n = 10
        return [(str(i + 1), f"Chuyên đề Nội tiết MRCP — Phần {i + 1}", stream[int(i * len(stream) / n):int((i + 1) * len(stream) / n)]) for i in range(n)]

    n_ch = 12
    buckets = []
    for c in range(n_ch):
        m_start = int(c * len(q_markers) / n_ch)
        m_end = int((c + 1) * len(q_markers) / n_ch)
        s_idx = q_markers[m_start] if c > 0 else 0
        e_idx = q_markers[m_end] if c + 1 < n_ch else len(stream)
        items = stream[s_idx:e_idx]
        if items:
            buckets.append((str(c + 1), f"Ngân hàng & Kiến thức Nội tiết MRCP — Phần {c + 1}", items))
    return buckets


def partition_fishman(stream: list) -> list[tuple[str, str, list]]:
    # Group into 21 Parts matching Fishman's structure (PHẦN 1..PHẦN 21) or fallback by CHƯƠNG groups
    part_starts = []
    for idx, it in enumerate(stream):
        if it[0] == "text":
            m = re.match(r"^PHẦN\s+(\d+)\s*[:：]\s*(.+)$", it[2])
            if m and len(it[2]) < 120:
                pnum = int(m.group(1))
                if 1 <= pnum <= 25 and (not part_starts or pnum > part_starts[-1][0]):
                    part_starts.append((pnum, m.group(2).strip(), idx))
    if len(part_starts) >= 10:
        buckets = []
        for i, (pnum, ptitle, s_idx) in enumerate(part_starts):
            start = s_idx if i > 0 else 0
            end = part_starts[i + 1][2] if i + 1 < len(part_starts) else len(stream)
            items = stream[start:end]
            if items:
                buckets.append((str(i + 1), f"Phần {pnum}: {ptitle}", items))
        return buckets

    # Fallback: 20 equal chunks
    n = 20
    return [(str(i + 1), f"Bệnh học Phổi Fishman 5e — Phần {i + 1}", stream[int(i * len(stream) / n):int((i + 1) * len(stream) / n)]) for i in range(n)]


def build_book(slug: str):
    cfg = BOOKS[slug]
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[{slug}] Extracting DOCX stream...", flush=True)
    stream = extract_stream_fast(cfg, img_dir)

    mode = cfg.get("mode", "toc")
    if mode == "azer":
        buckets = partition_azer(stream)
    elif mode == "passmedicine":
        buckets = partition_passmedicine(stream)
    elif mode == "fishman":
        buckets = partition_fishman(stream)
    else:
        buckets = partition_by_toc_pages(stream, cfg)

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
            "label": f"Chương {ch_id}" if mode == "toc" else f"Phần {ch_id}",
            "title": ch_title,
            "sections": sections,
        })

        # Build compact summary for context JSON
        sample_paras = [b["text"] for b in blocks if b["type"] in ("paragraph", "subheading", "bullet")][:14]
        context_chapters.append({
            "id": ch_id,
            "title": ch_title,
            "sectionCount": len(sections),
            "imageCount": len(ch_imgs),
            "images": ch_imgs[:20],
            "excerpts": [p[:320] for p in sample_paras],
        })

    # Write book_meta.js
    quick_topics = [{"label": f"{c['label']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]]
    meta = {
        "badge": cfg["badge"],
        "appTitle": cfg["appTitle"],
        "bookCitation": cfg["bookCitation"],
        "pptxFooter": cfg["title"],
        "storageKey": cfg["storageKey"],
        "exportFilename": cfg["exportFilename"],
        "unitLabelPlural": f"{len(chapters)} Phần/Chương",
        "disclaimerBanner": "",
        "quickTopics": quick_topics,
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    # Minify book_content.js if large (> 5 MB)
    bc_json = json.dumps(chapters, ensure_ascii=False, separators=(",", ":"))
    (data_dir / "book_content.js").write_text(f"window.BOOK_CHAPTERS = {bc_json};\n", encoding="utf-8")
    (img_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    ctx = {
        "slug": slug,
        "title": cfg["title"],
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
        build_book(s)


if __name__ == "__main__":
    main()
