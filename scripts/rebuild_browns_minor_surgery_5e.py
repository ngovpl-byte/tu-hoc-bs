#!/usr/bin/env python3
"""
Rebuild E:/kiem tien/tu-hoc-bs/public/apps/browns-skin-minor-surgery-5e
from the Vietnamese translated PDF (Brown's Skin & Minor Surgery 5th Edition, 2014)
into its true 4-Part, 26-Chapter hierarchy with clean Vietnamese prose,
real section headings, and real figure captions.
"""

import json
import re
import sys
from pathlib import Path
from pypdf import PdfReader

VI_PDF = Path(
    r"C:\Users\phucl\Desktop\đã xong\Brown’s Skin & Minor Surgery A Text And Colour Atlas 5th Edition (2014) by Jonathan Botting_VI.pdf"
)
APP_DIR = Path(r"E:\kiem tien\tu-hoc-bs\public\apps\browns-skin-minor-surgery-5e")
DATA_DIR = APP_DIR / "data"
IMG_DIR = APP_DIR / "images"
SCRATCH_CTX = Path(
    r"C:\Users\phucl\.gemini\antigravity\brain\ee87a19f-17d2-4b02-8afe-03e86efe753e\scratch\browns_26ch_context.json"
)

CHAPTER_SPECS = [
    ("1", "Phần 1: Thông tin bối cảnh thiết yếu", "Cơ sở vật chất", "Facilities", 10, 37),
    ("2", "Phần 1: Thông tin bối cảnh thiết yếu", "Đồng thuận sau giải thích, lưu hồ sơ, tài liệu hóa và kiểm định", "Informed consent, record keeping, documentation, and audit", 38, 55),
    ("3", "Phần 1: Thông tin bối cảnh thiết yếu", "Kiểm soát nhiễm trùng", "Infection control", 56, 73),
    ("4", "Phần 1: Thông tin bối cảnh thiết yếu", "Vấn đề nghề nghiệp, pháp lý và an toàn sức khỏe lao động", "Professional and legal issues, and health and safety at work", 74, 81),
    ("5", "Phần 1: Thông tin bối cảnh thiết yếu", "Đánh giá bệnh nhân", "Patient assessment", 82, 85),
    ("6", "Phần 1: Thông tin bối cảnh thiết yếu", "Nguy cơ và cạm bẫy giải phẫu", "Anatomical hazards and pitfalls", 86, 101),
    ("7", "Phần 1: Thông tin bối cảnh thiết yếu", "Thuốc tê tại chỗ và gây tê vùng", "Local and regional anaesthetic agents", 102, 105),
    ("8", "Phần 1: Thông tin bối cảnh thiết yếu", "Xử trí sau phẫu thuật", "Postoperative management", 106, 113),

    ("9", "Phần 2: Kiến thức — Chẩn đoán và Xử trí", "Tổn thương da", "Skin lesions", 116, 151),
    ("10", "Phần 2: Kiến thức — Chẩn đoán và Xử trí", "Soi da — Dermoscopy", "Dermoscopy", 152, 157),
    ("11", "Phần 2: Kiến thức — Chẩn đoán và Xử trí", "Hội chứng ống cổ tay, co rút Dupuytren, ngón tay cò súng và nang hoạt dịch: Kiến thức", "Carpal tunnel syndrome, Dupuytren’s contracture, trigger finger, and ganglia: knowledge", 158, 167),
    ("12", "Phần 2: Kiến thức — Chẩn đoán và Xử trí", "Thắt ống dẫn tinh: Kiến thức", "Vasectomy: knowledge", 168, 175),
    ("13", "Phần 2: Kiến thức — Chẩn đoán và Xử trí", "Các vấn đề móng chân có thể cần phẫu thuật", "Toenail problems that may require surgery", 176, 185),

    ("14", "Phần 3: Kỹ năng chung thiết yếu", "Giao tiếp trong tiểu phẫu", "Communication", 188, 189),
    ("15", "Phần 3: Kỹ năng chung thiết yếu", "Gây tê tại chỗ và các thủ thuật tiểu phẫu", "Local anaesthesia and minor surgical procedures", 190, 197),
    ("16", "Phần 3: Kỹ năng chung thiết yếu", "Hồi sức cấp cứu", "Resuscitation", 198, 203),
    ("17", "Phần 3: Kỹ năng chung thiết yếu", "Các kỹ thuật phẫu thuật cơ bản", "Basic surgical techniques", 204, 225),
    ("18", "Phần 3: Kỹ năng chung thiết yếu", "Cầm máu", "Haemostasis", 226, 229),
    ("19", "Phần 3: Kỹ năng chung thiết yếu", "Kỹ thuật và mẹo thực hành da liễu", "Dermatological techniques and tips", 230, 241),

    ("20", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Các thủ thuật phẫu thuật khác: Nang và u mỡ", "Other surgical procedures: cysts and lipomas", 244, 259),
    ("21", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Chấn thương nhẹ", "Minor casualties", 260, 271),
    ("22", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Hội chứng ống cổ tay, co rút Dupuytren, ngón tay cò súng và nang hoạt dịch: Kỹ năng", "Carpal tunnel syndrome, Dupuytren’s contracture, trigger finger, and ganglia: skills", 272, 283),
    ("23", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Thắt ống dẫn tinh: Kỹ năng", "Vasectomy: skills", 284, 295),
    ("24", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Phẫu thuật móng chân", "Toenail surgery", 296, 303),
    ("25", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Các thủ thuật phẫu thuật nâng cao", "Advanced surgical procedures", 304, 319),
    ("26", "Phần 4: Kỹ năng và Thủ thuật phẫu thuật bổ sung", "Phẫu thuật điện", "Electrosurgery", 320, 330),
]

RE_PUA = re.compile(r"[\uE000-\uF8FF]")
RE_CTRL = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")
RE_FOREIGN = re.compile(
    r"[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]"
)
RE_MOJIBAKE = re.compile(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ä[\x80-\xbf]|Æ[\x80-\xbf]|á»|áº|â€|â€“|â€”|â€™")
RE_OCR_JUNK = re.compile(r"(?:[|~`^\\]{3,}|[?]{3,}|[!]{3,}|[_]{5,})")
RE_BROKEN_OCR = re.compile(
    r"(?:\b[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\s+){3,}[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\b"
)
RE_BROKEN_HYPHEN = re.compile(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b")

RE_FRONT_MATTER = re.compile(
    r"(?:Copyright\s*©?|©\s*\d{4}\s+selection|All\s+rights\s+reserved|"
    r"CRC\s+Press|Taylor\s*&\s*Francis|McGraw-Hill|accessmedicine\.com|"
    r"Broken\s+Sound\s+Parkway|Hackerbrücke|All\s+business\s+correspondence|"
    r"\bISBN[\s:-]*97[89]|Park\s+Square,\s*Milton\s+Park|"
    r"K18335_C\d+\.indd|www\.crcpress\.com|zelah\.pengilley|"
    r"Qrafter|QR\s*Droid|Blackberry:\s*QR|Windows/Symbian:\s*UpCode)",
    re.IGNORECASE,
)
RE_TOC_DOTS = re.compile(r"\.{5,}")
RE_REF_HEADER = re.compile(
    r"^(?:TÀI\s+LIỆU\s+THAM\s+KHẢO|TÀI\s+LIỆU\s+ĐỌC\s+THÊM|ĐỌC\s+THÊM|"
    r"Tài\s+liệu\s+tham\s+khảo|Đọc\s+thêm|References|REFERENCES|Further\s+reading|FURTHER\s+READING)\s*[:：]?\s*$",
    re.IGNORECASE,
)
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

ACRONYMS = {
    "NHS", "PPE", "BCC", "SCC", "VCJD", "CJD", "RSTL", "ABCDE", "AED", "CPR",
    "LA", "HIV", "HBV", "HCV", "ASA", "GP", "NICE", "BMA", "CSSD", "NLR", "INR",
    "SEA", "WHO", "UK", "IV", "IM", "SC", "ECG", "DNA", "RNA", "UV", "UVA", "UVB",
    "HPV", "HSV", "VZV", "MRSA", "COSHH", "RIDDOR", "MHRA", "CQC", "GMC", "BAPRAS",
    "BAD", "RCGP", "ENT", "CT", "MRI", "PDS", "VA", "IUD", "LED", "NPSA",
}

HEADING_FIXES = {
    "Cỡ": "Kích thước phòng",
    "Kiểm toán": "Kiểm định lâm sàng",
    "KIỂM TOÁN": "Kiểm định lâm sàng",
    "Liên lạc": "Giao tiếp trong tiểu phẫu",
    "Đề tựa": "Giới thiệu",
    "trợ lý phòng mổ Vai trò và trách nhiệm của": "Vai trò và trách nhiệm của trợ lý phòng mổ",
    "Đào tạo nhân viên và chuyên môn liên tục sọ mặt": "Đào tạo nhân viên và phát triển chuyên môn liên tục",
    "Chà tay để vệ sinh tay! rửa tay khi thấy bẩn rõ": "Chà tay sát khuẩn và rửa tay khi bẩn rõ",
    "sử dụng và xử lý an toàn vật sắc nhọn": "Sử dụng và xử lý an toàn vật sắc nhọn",
    "độc lập Leo thang khiếu kiện: cơ quan quản lý": "Leo thang khiếu kiện: cơ quan quản lý độc lập",
    "tiểu phẫu": "An toàn sức khỏe lao động trong tiểu phẫu",
    "lành thương kém và tạo sẹo": "Các vùng dễ lành thương kém và tạo sẹo",
    "u hắc tố ác tính, u hắc tố ác tính tại chỗ)": "Đốm sắc tố ác tính (Lentigo maligna — u hắc tố tại chỗ)",
    "chẩn đoán": "Tăng độ chính xác trong chẩn đoán ung thư da",
    "phác đồ": "Phác đồ xử trí cấp cứu ABCDE và phản vệ",
    "nhiễm trùng hoặc có sẹo Xử trí nang đang hoặc đã từng": "Xử trí nang đang hoặc đã từng nhiễm trùng hoặc có sẹo",
    "PHẪU THUẬT CẮT BỎ U MỠ Chỉ định": "Phẫu thuật cắt bỏ u mỡ: Chỉ định",
    "Sinh thiết đm thái dương": "Sinh thiết động mạch thái dương",
    "phẫu thuật lạnh Phẫu thuật cao tần kết hợp với": "Phẫu thuật cao tần kết hợp với phẫu thuật lạnh",
}


def clean_str(s: str) -> str:
    if not s:
        return ""
    s = (
        s.replace("\xa0", " ")
        .replace("\u202f", " ")
        .replace("\u2009", " ")
        .replace("\u2003", " ")
        .replace("\u2002", " ")
        .replace("\u037e", ";")
        .replace("\ufb01", "fi")
        .replace("\ufb02", "fl")
        .replace("\ufffd", "")
    )
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_MOJIBAKE.sub("", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_OCR.sub("", s)
    s = re.sub(r"\bbảng\s+mục\s+lục\b", "bảng danh mục vật tư", s, flags=re.IGNORECASE)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def is_vn_enough(s: str) -> bool:
    if len(s) < 80:
        return True
    letters = len(RE_LETTERS.findall(s))
    if letters < 50:
        return True
    vn = len(RE_VN_CHARS.findall(s))
    return (vn / letters) >= 0.05


def normalize_heading(title: str) -> str:
    t = clean_str(title).replace("\xad", "")
    t = re.sub(r"^[\d.]+\s*$", "", t).strip()
    if not t:
        return ""
    if t in HEADING_FIXES:
        return HEADING_FIXES[t]
    # Convert ALL-CAPS headings to clean sentence/title case while keeping acronyms
    letters = RE_LETTERS.findall(t)
    if letters and sum(1 for c in letters if c.isupper()) / len(letters) > 0.85 and len(t) > 4:
        words = t.split()
        out = []
        for idx, w in enumerate(words):
            core = re.sub(r"^[^\wÀ-ỹ]+|[^\wÀ-ỹ]+$", "", w)
            if core.upper() in ACRONYMS:
                out.append(w.upper())
            elif idx == 0:
                out.append(w[0].upper() + w[1:].lower())
            else:
                out.append(w.lower())
        t = " ".join(out)
    t = t.rstrip(":：").strip()
    return t


def extract_page_runs(page, pno: int):
    """Extract clean top-down Vietnamese runs with coordinates & effective font size."""
    runs = []
    dropped_vn = 0

    def visitor(text, cm, tm, font_dict, font_size):
        nonlocal dropped_vn
        if not text or not text.strip():
            return
        if cm[3] < 0 and cm[5] > 700:
            eff_sz = round(abs(tm[3]) * font_size if tm[3] else font_size, 1)
            raw = text.replace("\xa0", " ").replace("\u037e", ";")
            # Keep trailing \xad to detect soft-hyphen wraps
            t = raw.strip()
            if not t:
                return
            runs.append({
                "x": round(tm[4], 1),
                "y": round(tm[5], 1),
                "sz": eff_sz,
                "text": t,
            })
        else:
            if re.search(r"[\u00C0-\u024F\u1E00-\u1EFF]", text) and len(text.strip()) > 12:
                dropped_vn += len(text.strip())

    page.extract_text(visitor_text=visitor)
    return runs, dropped_vn


def group_runs_to_lines(runs: list[dict], pno: int, is_opener: bool) -> list[dict]:
    """Split 2-column page into Left & Right columns and merge runs on the same y-line."""
    # Gutter x is ~294 on even pages, ~319 on odd pages
    gutter = 294.0 if (pno % 2 == 0) else 319.0

    # If opener page, find y of GIỚI THIỆU (or first fs>=13.5 heading below y>=135)
    opener_cut_y = 0.0
    if is_opener:
        for rn in runs:
            if 13.5 <= rn["sz"] < 20.0 and rn["y"] >= 135.0:
                if "GIỚI THIỆU" in rn["text"].upper() or rn["y"] >= 145.0:
                    opener_cut_y = max(opener_cut_y, rn["y"] - 4.0) if opener_cut_y == 0 else min(opener_cut_y, rn["y"] - 4.0)
        if opener_cut_y == 0.0:
            opener_cut_y = 140.0

    filtered = []
    for rn in runs:
        t = clean_str(rn["text"].replace("\xad", ""))
        if not t:
            continue
        if rn["sz"] <= 6.5:
            continue
        if rn["sz"] >= 20.0:
            continue  # Chapter N / banner title
        if is_opener and rn["y"] < opener_cut_y:
            continue
        if RE_FRONT_MATTER.search(t) or RE_TOC_DOTS.search(t):
            continue
        if re.fullmatch(r"\d{1,3}", t) and (rn["y"] < 45 or rn["y"] > 745):
            continue
        if t.lower() in ("a", "b", "c", "d", "a b", "a b c", "a b c d"):
            continue
        col = 0 if rn["x"] < gutter else 1
        filtered.append({**rn, "col": col})

    lines = []
    for col in (0, 1):
        col_runs = [r for r in filtered if r["col"] == col]
        col_runs.sort(key=lambda r: (round(r["y"] / 2.5), r["x"]))
        cur_line = None
        for r in col_runs:
            if cur_line and abs(r["y"] - cur_line["y"]) <= 3.5 and (
                abs(r["sz"] - cur_line["sz"]) <= 1.2 or (r["sz"] < 11.2 and cur_line["sz"] < 11.2)
            ):
                # Join on same horizontal line
                prev_t = cur_line["raw_text"]
                if prev_t.endswith("\xad"):
                    cur_line["raw_text"] = prev_t[:-1] + r["text"]
                else:
                    cur_line["raw_text"] = prev_t + " " + r["text"]
                cur_line["sz"] = max(cur_line["sz"], r["sz"])
            else:
                if cur_line:
                    lines.append(cur_line)
                cur_line = {
                    "col": col,
                    "x": r["x"],
                    "y": r["y"],
                    "sz": r["sz"],
                    "raw_text": r["text"],
                }
        if cur_line:
            lines.append(cur_line)
    return lines


def extract_captions_and_body(lines: list[dict]) -> tuple[list[str], list[dict]]:
    """Separate figure captions (Hình X.Y ...) from body/heading lines."""
    captions = []
    body_lines = []
    i = 0
    while i < len(lines):
        ln = lines[i]
        t_clean = clean_str(ln["raw_text"].replace("\xad", ""))
        if re.match(r"^Hình\s+\d+\.\d+\b", t_clean) and ln["sz"] <= 9.6:
            cap_parts = [ln["raw_text"]]
            last_y = ln["y"]
            col = ln["col"]
            j = i + 1
            while j < len(lines):
                nxt = lines[j]
                nt = clean_str(nxt["raw_text"].replace("\xad", ""))
                if (
                    nxt["col"] == col
                    and nxt["sz"] <= 9.3
                    and (nxt["y"] - last_y) <= 12.5
                    and not re.match(r"^(?:Hình|Bảng|Hộp)\s+\d+\.\d+\b", nt)
                    and not nt.startswith(("•", "▪"))
                ):
                    cap_parts.append(nxt["raw_text"])
                    last_y = nxt["y"]
                    j += 1
                else:
                    break
            # Join caption parts cleanly
            cap_joined = ""
            for p in cap_parts:
                if cap_joined.endswith("\xad"):
                    cap_joined = cap_joined[:-1] + p
                else:
                    cap_joined = (cap_joined + " " + p).strip()
            cap_joined = clean_str(cap_joined.replace("\xad", ""))
            cap_joined = RE_BROKEN_HYPHEN.sub(r"\1\2", cap_joined)
            if len(cap_joined) >= 6:
                captions.append(cap_joined)
            i = j
            continue
        body_lines.append(ln)
        i += 1
    return captions, body_lines


def join_soft_hyphens(parts: list[str]) -> str:
    out = ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if out.endswith("\xad"):
            out = out[:-1] + p
        elif out.endswith("-") and p and p[0].islower():
            out = out[:-1] + p
        else:
            out = (out + " " + p).strip()
    out = clean_str(out.replace("\xad", ""))
    out = RE_BROKEN_HYPHEN.sub(r"\1\2", out)
    return out


def process_chapter(spec, reader: PdfReader, page_images: dict[int, list[dict]]):
    cid, part_name, ch_title, en_title, p1, p2 = spec
    events = []  # ("h1"|"h2"|"bullet"|"para"|"callout", text) or ("image", img_dict)
    total_dropped_vn = 0
    in_refs = False
    img_seq = 0

    for pno in range(p1, p2 + 1):
        pg = reader.pages[pno - 1]
        runs, dropped_vn = extract_page_runs(pg, pno)
        total_dropped_vn += dropped_vn
        lines = group_runs_to_lines(runs, pno, is_opener=(pno == p1))
        captions, body_lines = extract_captions_and_body(lines)

        # Parse body_lines on this page into structured page events
        i = 0
        page_events = []
        while i < len(body_lines):
            ln = body_lines[i]
            t = clean_str(ln["raw_text"].replace("\xad", ""))
            if not t:
                i += 1
                continue
            if RE_REF_HEADER.match(t):
                in_refs = True
                break
            if in_refs:
                i += 1
                continue
            if RE_REF_BLOCK.search(t):
                i += 1
                continue

            # Skip standalone QR / Video Clip boilerplate
            if re.match(r"^(?:Đoạn\s+phim|Video\s+Clip|Xem\s+Video)", t, re.I) and len(t) < 90:
                i += 1
                continue

            # Heading tier 1: fs >= 13.5
            if ln["sz"] >= 13.5:
                parts = [ln["raw_text"]]
                last_y = ln["y"]
                col = ln["col"]
                j = i + 1
                while j < len(body_lines):
                    nxt = body_lines[j]
                    if nxt["col"] == col and nxt["sz"] >= 13.5 and (nxt["y"] - last_y) <= 18.5:
                        parts.append(nxt["raw_text"])
                        last_y = nxt["y"]
                        j += 1
                    else:
                        break
                ht = normalize_heading(join_soft_hyphens(parts))
                if ht and len(ht) >= 2 and is_vn_enough(ht):
                    page_events.append(("h1", ht))
                i = j
                continue

            # Heading tier 2: 11.5 <= fs < 13.5
            if 11.5 <= ln["sz"] < 13.5:
                parts = [ln["raw_text"]]
                last_y = ln["y"]
                col = ln["col"]
                j = i + 1
                while j < len(body_lines):
                    nxt = body_lines[j]
                    if nxt["col"] == col and 11.5 <= nxt["sz"] < 13.5 and (nxt["y"] - last_y) <= 16.5:
                        parts.append(nxt["raw_text"])
                        last_y = nxt["y"]
                        j += 1
                    else:
                        break
                ht = normalize_heading(join_soft_hyphens(parts))
                if ht and len(ht) >= 2 and is_vn_enough(ht):
                    page_events.append(("h2", ht))
                i = j
                continue

            # Bullet line
            if t.startswith(("•", "▪", "– ", "- ")):
                b_parts = [ln["raw_text"].lstrip("•▪–- ").strip()]
                last_y = ln["y"]
                col = ln["col"]
                base_x = ln["x"]
                j = i + 1
                while j < len(body_lines):
                    nxt = body_lines[j]
                    nt = clean_str(nxt["raw_text"].replace("\xad", ""))
                    if (
                        nxt["col"] == col
                        and nxt["sz"] < 11.5
                        and (nxt["y"] - last_y) <= 13.5
                        and not nt.startswith(("•", "▪", "– ", "- "))
                        and (nxt["x"] >= base_x + 4.0 or not re.search(r"[.!?…:]$", clean_str(b_parts[-1].replace("\xad", ""))))
                    ):
                        b_parts.append(nxt["raw_text"])
                        last_y = nxt["y"]
                        j += 1
                    else:
                        break
                bt = join_soft_hyphens(b_parts)
                if bt and len(bt) >= 4 and is_vn_enough(bt) and not RE_FRONT_MATTER.search(bt):
                    page_events.append(("bullet", bt))
                i = j
                continue

            # Regular paragraph / callout lines
            p_parts = [ln["raw_text"]]
            last_y = ln["y"]
            col = ln["col"]
            j = i + 1
            while j < len(body_lines):
                nxt = body_lines[j]
                nt = clean_str(nxt["raw_text"].replace("\xad", ""))
                prev_clean = clean_str(p_parts[-1].replace("\xad", ""))
                if (
                    nxt["col"] == col
                    and nxt["sz"] < 11.5
                    and (nxt["y"] - last_y) <= 14.0
                    and not nt.startswith(("•", "▪", "– ", "- "))
                    and not (re.search(r"[.!?…:]$", prev_clean) and abs(nxt["x"] - ln["x"]) < 3 and (nxt["y"] - last_y) > 12.2)
                ):
                    p_parts.append(nxt["raw_text"])
                    last_y = nxt["y"]
                    j += 1
                else:
                    break
            pt = join_soft_hyphens(p_parts)
            if pt and len(pt) >= 12 and is_vn_enough(pt) and not RE_FRONT_MATTER.search(pt) and not RE_REF_BLOCK.search(pt):
                if re.match(r"^(?:Cảnh\s+báo|Lưu\s+ý|Mẹo|Điểm\s+quan\s+trọng|Hộp\s+\d)", pt, re.I):
                    page_events.append(("callout", pt))
                else:
                    page_events.append(("para", pt))
            i = j

        # Merge incomplete paragraph across column/page boundary if previous event was incomplete para
        for kind, val in page_events:
            if (
                kind == "para"
                and events
                and events[-1][0] == "para"
                and not re.search(r"[.!?…:]$", events[-1][1])
                and val[0].islower()
            ):
                events[-1] = ("para", f"{events[-1][1]} {val}")
            else:
                events.append((kind, val))

        # Attach images from this page with real captions
        imgs = page_images.get(pno, [])
        active_heading = ch_title
        for kind, val in reversed(events):
            if kind in ("h1", "h2"):
                active_heading = val
                break

        for idx_im, im in enumerate(imgs):
            img_seq += 1
            if idx_im < len(captions):
                cap = captions[idx_im]
                m_fc = re.match(r"^(Hình\s+\d+\.\d+)\b", cap)
                fc = m_fc.group(1) if m_fc else f"Hình {cid}.{img_seq}"
            else:
                fc = f"Hình {cid}.{img_seq}"
                cap = f"{fc}: Minh họa {active_heading.lower()} (tr.{pno})"
            events.append((
                "image",
                {
                    "type": "image",
                    "file": im["file"],
                    "width": im["width"],
                    "height": im["height"],
                    "page": pno,
                    "chapter": cid,
                    "figureCode": fc,
                    "caption": cap,
                    "source": "Brown's Skin & Minor Surgery, 5th Ed. (Bản dịch tiếng Việt).",
                },
            ))

    # Build sections from events
    sections = []
    cur_title = "Giới thiệu & Tổng quan"
    cur_blocks = []
    para_count = 0

    def flush_section():
        nonlocal cur_blocks, para_count
        # Clean dangling short fragments in cur_blocks
        cleaned_blocks = []
        for b in cur_blocks:
            if b["type"] == "paragraph":
                txt = b["text"].strip()
                if len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                    if cleaned_blocks and cleaned_blocks[-1]["type"] in ("paragraph", "bullet"):
                        cleaned_blocks[-1]["text"] = f"{cleaned_blocks[-1]['text']} {txt}".strip()
                        continue
                    if len(txt) < 20:
                        continue
                    txt += "."
                b["text"] = txt
            cleaned_blocks.append(b)
        if cleaned_blocks:
            # Ensure no paragraph < 45 chars without terminal punctuation remains
            for cb in cleaned_blocks:
                if cb["type"] == "paragraph" and len(cb["text"]) < 45 and not re.search(r"[.!?…:]$", cb["text"]):
                    cb["text"] += "."
            sec_idx = len(sections) + 1
            sections.append({
                "id": f"u{cid}_s{sec_idx}",
                "code": f"{cid}.{sec_idx}",
                "title": cur_title,
                "blocks": cleaned_blocks,
            })
        cur_blocks = []
        para_count = 0

    for kind, val in events:
        if kind == "h1":
            if cur_blocks:
                flush_section()
            cur_title = val
        elif kind == "h2":
            if para_count >= 12 or len(cur_blocks) >= 24:
                flush_section()
                cur_title = val
            else:
                cur_blocks.append({"type": "subheading", "text": val})
        elif kind == "para":
            if para_count >= 30:
                flush_section()
                cur_title = f"{cur_title} (tiếp theo)" if "(tiếp theo)" not in cur_title else cur_title
            cur_blocks.append({"type": "paragraph", "text": val})
            para_count += 1
        elif kind == "bullet":
            cur_blocks.append({"type": "bullet", "text": val})
        elif kind == "callout":
            cur_blocks.append({"type": "callout", "text": val})
        elif kind == "image":
            cur_blocks.append(val)

    flush_section()

    return {
        "id": cid,
        "part": part_name,
        "label": f"Chương {cid}",
        "shortLabel": f"Ch.{cid}",
        "title": ch_title,
        "meta": f"{part_name} · {en_title} (tr.{p1}–{p2})",
        "sections": sections,
    }, total_dropped_vn


def main():
    assert VI_PDF.exists(), f"Missing PDF: {VI_PDF}"
    old_manifest = json.loads((IMG_DIR / "manifest.json").read_text(encoding="utf-8"))
    page_images: dict[int, list[dict]] = {}
    removed_backcover = 0
    for item in old_manifest:
        m = re.search(r"tr\.(\d+)", item.get("figureCode", "")) or re.search(r"tr\.(\d+)", item.get("caption", ""))
        pno = int(item.get("page") or (m.group(1) if m else 0))
        if pno >= 331 or (1 <= pno < 10):
            fpath = IMG_DIR / item["file"]
            if fpath.exists():
                fpath.unlink()
                removed_backcover += 1
            continue
        if pno > 0:
            page_images.setdefault(pno, []).append(item)

    print(f"Loaded {len(old_manifest)} manifest entries; removed {removed_backcover} back-cover images.", flush=True)

    reader = PdfReader(str(VI_PDF))
    chapters = []
    new_manifest = []
    ctx_chapters = []

    for spec in CHAPTER_SPECS:
        ch_obj, dropped_vn = process_chapter(spec, reader, page_images)
        chapters.append(ch_obj)
        ch_chars = 0
        ch_imgs = []
        for s in ch_obj["sections"]:
            for b in s["blocks"]:
                if b["type"] == "image":
                    new_manifest.append({
                        "file": b["file"],
                        "width": b["width"],
                        "height": b["height"],
                        "page": b.get("page", 0),
                        "chapter": ch_obj["id"],
                        "figureCode": b["figureCode"],
                        "caption": b["caption"],
                        "source": b["source"],
                    })
                    ch_imgs.append({"file": b["file"], "figureCode": b["figureCode"], "caption": b["caption"]})
                elif b.get("text"):
                    ch_chars += len(b["text"])
        print(
            f"Ch {ch_obj['id']:>2}: {len(ch_obj['sections']):2d} secs | {ch_chars:6d} chars | "
            f"{len(ch_imgs):3d} imgs | dropped_vn={dropped_vn:3d} | {ch_obj['title'][:45]}",
            flush=True,
        )
        excerpts = []
        for s in ch_obj["sections"]:
            paras = [b["text"] for b in s["blocks"] if b.get("text") and b["type"] in ("paragraph", "bullet", "callout")]
            if paras:
                excerpts.append(f"[{s['code']} {s['title']}] " + " ".join(paras[:3])[:420])
        ctx_chapters.append({
            "id": ch_obj["id"],
            "part": ch_obj["part"],
            "title": ch_obj["title"],
            "sections": [{"code": s["code"], "title": s["title"]} for s in ch_obj["sections"]],
            "imageCount": len(ch_imgs),
            "images": ch_imgs[:25],
            "excerpts": excerpts[:18],
        })

    quick_topics = [
        {"label": "Ch.1 Cơ sở vật chất", "ch": "1"},
        {"label": "Ch.3 Kiểm soát nhiễm trùng", "ch": "3"},
        {"label": "Ch.6 Nguy cơ giải phẫu", "ch": "6"},
        {"label": "Ch.7 Thuốc tê tại chỗ", "ch": "7"},
        {"label": "Ch.9 Tổn thương da", "ch": "9"},
        {"label": "Ch.10 Soi da Dermoscopy", "ch": "10"},
        {"label": "Ch.17 Kỹ thuật phẫu thuật", "ch": "17"},
        {"label": "Ch.24 Phẫu thuật móng chân", "ch": "24"},
        {"label": "Ch.25 Thủ thuật nâng cao", "ch": "25"},
        {"label": "Ch.26 Phẫu thuật điện", "ch": "26"},
    ]
    meta = {
        "badge": "Brown's 5e · Tiểu phẫu Da",
        "appTitle": "Phẫu thuật Da & Tiểu phẫu Ngoại Da liễu Brown (Ấn bản 5)",
        "bookCitation": "Brown's Skin & Minor Surgery: A Text and Colour Atlas, 5th Edition (Jonathan Botting & Julia Schofield, 2014).",
        "pptxFooter": "Phẫu thuật Da & Tiểu phẫu Ngoại Da liễu Brown (Ấn bản 5)",
        "storageKey": "browns_skin_minor_surgery_5e_v1",
        "exportFilename": "tien_do_browns_minor_surgery_5e.json",
        "unitLabelPlural": "26 Chương (4 Phần)",
        "disclaimerBanner": "",
        "quickTopics": quick_topics,
    }

    (DATA_DIR / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    (DATA_DIR / "book_content.js").write_text(
        "window.BOOK_CHAPTERS = " + json.dumps(chapters, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    (IMG_DIR / "manifest.json").write_text(
        json.dumps(new_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    SCRATCH_CTX.parent.mkdir(parents=True, exist_ok=True)
    SCRATCH_CTX.write_text(
        json.dumps(
            {
                "totalChapters": len(chapters),
                "totalSections": sum(len(c["sections"]) for c in chapters),
                "totalImages": len(new_manifest),
                "chapters": ctx_chapters,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(
        f"\nDONE: {len(chapters)} chapters, {sum(len(c['sections']) for c in chapters)} sections, "
        f"{len(new_manifest)} images.",
        flush=True,
    )


if __name__ == "__main__":
    main()
