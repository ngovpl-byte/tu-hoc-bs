#!/usr/bin/env python3
"""
Rebuild E:/kiem tien/tu-hoc-bs/public/apps/browns-skin-minor-surgery-5e
from the Vietnamese translated PDF (Brown's Skin & Minor Surgery 5th Edition, 2014)
into its true 4-Part, 26-Chapter hierarchy with:
- Zero QR-code junk images
- Exact spatial image-to-caption matching via pdfplumber + pypdf coordinates
- Rich panel sub-captions (a)/(b)/(c)/(d)
- Zero duplicate or generic section titles across all 26 chapters
"""

import io
import json
import re
from pathlib import Path
from PIL import Image, ImageStat
import pdfplumber
import pypdfium2 as pdfium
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

QR_VIDEO_PAGES = {224, 229, 241, 259, 302}

EXPLICIT_PAGE_CAPTIONS = {
    47: ("Hình 2.4", "Hình 2.4: Mẫu phiếu yêu cầu xét nghiệm mô bệnh học và sơ đồ đánh số định vị các mẫu bệnh phẩm gửi giải phẫu bệnh."),
}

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
    return HEADING_FIXES.get(t, t)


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


def extract_page_runs(page, cropbox, mediabox):
    """Extract clean top-down Vietnamese runs with both visitor coords & pdfplumber coords."""
    crop_x0 = float(cropbox[0])
    crop_y0 = float(cropbox[1])
    mb_y1 = float(mediabox[3])
    runs = []
    dropped_vn = 0

    def visitor(text, cm, tm, font_dict, font_size):
        nonlocal dropped_vn
        if not text or not text.strip():
            return
        if cm[3] < 0 and cm[5] > 700:
            eff_sz = round(abs(tm[3]) * font_size if tm[3] else font_size, 1)
            raw = text.replace("\xa0", " ").replace("\u037e", ";")
            t = raw.strip()
            if not t:
                return
            y_pdf = cm[5] + cm[3] * tm[5]
            top_pl = round(mb_y1 - y_pdf - crop_y0, 1)
            x_pl = round(tm[4] + crop_x0, 1)
            runs.append({
                "x": round(tm[4], 1),
                "y": round(tm[5], 1),
                "x_pl": x_pl,
                "top_pl": top_pl,
                "sz": eff_sz,
                "text": t,
            })
        else:
            if re.search(r"[\u00C0-\u024F\u1E00-\u1EFF]", text) and len(text.strip()) > 12:
                dropped_vn += len(text.strip())

    page.extract_text(visitor_text=visitor)
    return runs, dropped_vn


def group_runs_to_lines(runs: list[dict], pno: int, is_opener: bool) -> list[dict]:
    gutter = 294.0 if (pno % 2 == 0) else 319.0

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
        if rn["sz"] <= 6.5 or rn["sz"] >= 20.0:
            continue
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
                    "x_pl": r["x_pl"],
                    "top_pl": r["top_pl"],
                    "sz": r["sz"],
                    "raw_text": r["text"],
                }
        if cur_line:
            lines.append(cur_line)
    return lines


def extract_captions_and_body(lines: list[dict]) -> tuple[list[dict], list[dict]]:
    """Extract figure captions with spatial coordinates and separate them from body lines."""
    captions = []
    body_lines = []
    i = 0
    while i < len(lines):
        ln = lines[i]
        t_clean = clean_str(ln["raw_text"].replace("\xad", ""))
        if re.match(r"^Hình\s+\d+\.\d+\b", t_clean) and ln["sz"] <= 10.2:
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
                    and (nxt["y"] - last_y) <= 13.5
                    and abs(nxt["x"] - ln["x"]) <= 45.0
                    and not re.match(r"^(?:Hình|Bảng|Hộp)\s+\d+\.\d+\b", nt)
                    and not nt.startswith(("•", "▪"))
                ):
                    cap_parts.append(nxt["raw_text"])
                    last_y = nxt["y"]
                    j += 1
                else:
                    break
            cap_joined = join_soft_hyphens(cap_parts)
            # Some pages place two short captions side-by-side on the same line (e.g. "Hình 1.3 ... Hình 1.4 ...")
            splits = list(re.finditer(r"\bHình\s+\d+\.\d+\b", cap_joined))
            if len(splits) > 1:
                for k_s, m_s in enumerate(splits):
                    s_idx = m_s.start()
                    e_idx = splits[k_s + 1].start() if k_s + 1 < len(splits) else len(cap_joined)
                    sub = cap_joined[s_idx:e_idx].strip()
                    if len(sub) >= 6:
                        fc_m = re.match(r"^(Hình\s+\d+\.\d+)\b", sub)
                        captions.append({
                            "figureCode": fc_m.group(1) if fc_m else "Hình",
                            "text": sub,
                            "x_pl": ln["x_pl"] + (110 * k_s),
                            "top_pl": ln["top_pl"],
                            "col": ln["col"],
                        })
            elif len(cap_joined) >= 6:
                fc_m = re.match(r"^(Hình\s+\d+\.\d+)\b", cap_joined)
                captions.append({
                    "figureCode": fc_m.group(1) if fc_m else "Hình",
                    "text": cap_joined,
                    "x_pl": ln["x_pl"],
                    "top_pl": ln["top_pl"],
                    "col": ln["col"],
                })
            i = j
            continue
        body_lines.append(ln)
        i += 1
    return captions, body_lines


def match_manifest_images_to_bboxes(mf_imgs: list[dict], vpg, ppg) -> list[dict]:
    """Match manifest images to pdfplumber bounding boxes."""
    if not mf_imgs:
        return []

    pl_boxes = []
    for im in ppg.images:
        sw, sh = im.get("srcsize", (0, 0)) or (0, 0)
        pl_boxes.append({
            "sw": sw, "sh": sh,
            "x0": float(im["x0"]), "top": float(im["top"]),
            "x1": float(im["x1"]), "bottom": float(im["bottom"]),
            "used": False,
        })

    # Align pypdf_sizes[idx] -> pl_boxes[idx] (usually identical 1:1 order)
    def size_matches(w, h, sw, sh):
        if sw == 0 or sh == 0 or w == 0 or h == 0:
            return False
        if w == sw and h == sh:
            return True
        # Handle max_dim=1200 downscale
        ar1 = w / max(h, 1)
        ar2 = sw / max(sh, 1)
        return abs(ar1 - ar2) < 0.03 and max(sw, sh) >= max(w, h)

    results = []
    pl_ptr = 0
    for m in mf_imgs:
        mw, mh = m["width"], m["height"]
        matched_box = None
        for idx in range(len(pl_boxes)):
            cand = pl_boxes[(pl_ptr + idx) % len(pl_boxes)]
            if not cand["used"] and size_matches(mw, mh, cand["sw"], cand["sh"]):
                cand["used"] = True
                matched_box = cand
                pl_ptr = (pl_ptr + idx + 1) % len(pl_boxes)
                break
        if matched_box is None:
            # Fallback to first unused large box
            for cand in pl_boxes:
                if not cand["used"] and cand["sw"] >= 150 and cand["sh"] >= 120:
                    cand["used"] = True
                    matched_box = cand
                    break
        if matched_box is None:
            matched_box = {"x0": 80.0, "top": 100.0, "x1": 300.0, "bottom": 260.0}
        results.append({**m, **matched_box})
    return results


def parse_panel_texts(full_cap: str) -> dict[str, str]:
    """Extract (a) ..., (b) ..., (c) ... sub-descriptions from a Vietnamese caption."""
    body = re.sub(r"^Hình\s+\d+\.\d+\s*", "", full_cap).strip()
    panels = {}
    # Find markers like (a), (b), (a,b), (c–e)
    markers = list(re.finditer(r"\(([a-z](?:\s*[,–\-]\s*[a-z])?)\)\s*", body))
    if not markers:
        return panels
    prefix = body[:markers[0].start()].strip(" .,:;–-")
    for i, m in enumerate(markers):
        tag = m.group(1).lower()
        start = m.end()
        end = markers[i + 1].start() if i + 1 < len(markers) else len(body)
        seg = body[start:end].strip(" .;")
        # Strip trailing copyright credit
        seg = re.sub(r"\((?:Bản quyền|©|Sử dụng với)[^)]*\)\s*\.?$", "", seg).strip(" .;")
        # Expand (a,b) or (a–c)
        letters = re.findall(r"[a-z]", tag)
        for lt in letters:
            panels[lt] = f"{prefix}: {seg}" if prefix and len(prefix) < 50 else seg
    return panels


def assign_spatial_captions(imgs_with_boxes: list[dict], captions: list[dict], pno: int, ch_id: str, fallback_heading: str) -> tuple[list[dict], set[str]]:
    """Spatially match every raster image (with vertical-stack clustering) to its exact Hình X.Y caption."""
    if not imgs_with_boxes:
        return [], set()

    if pno in EXPLICIT_PAGE_CAPTIONS and not captions:
        fc, txt = EXPLICIT_PAGE_CAPTIONS[pno]
        captions = [{"figureCode": fc, "text": txt, "x_pl": 80.0, "top_pl": 400.0, "col": 0}]

    # Cluster vertically adjacent same-column raster images into stacks before matching
    sorted_by_pos = sorted(imgs_with_boxes, key=lambda im: (im["x0"], im["top"]))
    clusters: list[list[dict]] = []
    for im in sorted_by_pos:
        placed = False
        for cl in clusters:
            last = cl[-1]
            if abs(im["x0"] - last["x0"]) <= 35.0 and -15.0 <= (im["top"] - last["bottom"]) <= 24.0:
                cl.append(im)
                placed = True
                break
        if not placed:
            clusters.append([im])

    assigned = []
    matched_fcs = set()
    for cl in clusters:
        cx0 = min(im["x0"] for im in cl)
        cx1 = max(im["x1"] for im in cl)
        ctop_box = min(im["top"] for im in cl)
        cbot = max(im["bottom"] for im in cl)
        cicy = (ctop_box + cbot) / 2.0

        best_cap = None
        best_score = 1e9
        for cap in captions:
            cx, ctop = cap["x_pl"], cap["top_pl"]
            dx = 0.0 if (cx0 - 35 <= cx <= cx1 + 35) else min(abs(cx - cx0), abs(cx - cx1))
            if cbot - 18 <= ctop <= cbot + 320:
                dy = max(0.0, ctop - cbot)
                score = dy + dx * 1.4
            elif ctop_box - 25 <= ctop <= cbot + 25 and dx <= 220:
                score = 35.0 + dx * 0.9 + abs(ctop - cicy) * 0.25
            elif ctop < ctop_box:
                score = (ctop_box - ctop) + dx * 1.5 + 900.0
            else:
                score = abs(ctop - cicy) + dx * 2.0 + 950.0

            if score < best_score:
                best_score = score
                best_cap = cap

        for im in cl:
            assigned.append((im, best_cap))
            if best_cap:
                matched_fcs.add(best_cap["figureCode"])

    groups: dict[str, list[dict]] = {}
    for im, cap in assigned:
        key = cap["figureCode"] if cap else f"__NONE_{pno}"
        groups.setdefault(key, []).append((im, cap))

    final_imgs = []
    for key, pair_list in groups.items():
        pair_list.sort(key=lambda pair: (round(pair[0]["top"] / 35.0), pair[0]["x0"]))
        k = len(pair_list)
        cap_obj = pair_list[0][1]
        if cap_obj is None:
            for im, _ in pair_list:
                final_imgs.append({
                    **im,
                    "figureCode": f"Hình tr.{pno}",
                    "caption": f"Minh họa {fallback_heading.lower()} (tr.{pno}).",
                })
            continue

        full_cap = cap_obj["text"]
        base_fc = cap_obj["figureCode"]
        if k == 1:
            final_imgs.append({
                **pair_list[0][0],
                "figureCode": base_fc,
                "caption": full_cap,
            })
        else:
            panel_map = parse_panel_texts(full_cap)
            body_only = re.sub(r"^Hình\s+\d+\.\d+\s*", "", full_cap).strip()
            for idx_p, (im, _) in enumerate(pair_list):
                lt = chr(ord("a") + idx_p) if idx_p < 26 else str(idx_p + 1)
                fc = f"{base_fc}{lt}"
                if lt in panel_map and panel_map[lt]:
                    p_desc = panel_map[lt]
                    if len(full_cap) <= 130:
                        rich_cap = f"{base_fc} ({lt}): {p_desc} — [{body_only}]"
                    else:
                        rich_cap = f"{base_fc} ({lt}): {p_desc}"
                else:
                    rich_cap = f"{base_fc} (Ảnh {idx_p + 1}/{k}): {body_only}"
                final_imgs.append({
                    **im,
                    "figureCode": fc,
                    "caption": rich_cap,
                })

    gutter = 310.0
    final_imgs.sort(key=lambda im: (0 if ((im["x0"] + im["x1"]) / 2.0) < gutter else 1, im["top"], im["x0"]))
    return final_imgs, matched_fcs


def render_missing_vector_figures(
    pno: int,
    ch_id: str,
    ppg,
    pdfium_doc,
    unmatched_caps: list[dict],
    kept_rasters: list[dict],
) -> list[dict]:
    """Detect outer figure border rects for unmatched Hình X.Y captions and crop via pypdfium2."""
    if not unmatched_caps:
        return []
    cx0, cy0, cx1, cy1 = [float(v) for v in ppg.cropbox]
    mb_y1 = float(ppg.mediabox[3])
    top_crop_offset = mb_y1 - float(ppg.cropbox[3])

    raw_rects = []
    for r in ppg.rects:
        w = float(r["x1"] - r["x0"])
        h = float(r["bottom"] - r["top"])
        if w >= 90 and h >= 70 and r["x0"] >= cx0 + 8 and r["x1"] <= cx1 - 8 and w < 560:
            raw_rects.append({
                "x0": float(r["x0"]),
                "top": float(r["top"]),
                "x1": float(r["x1"]),
                "bottom": float(r["bottom"]),
                "area": w * h,
            })

    # Keep only outer rects (not nested inside a larger candidate rect) and not overlapping kept rasters >45%
    outer_rects = []
    for i, r in enumerate(raw_rects):
        nested = False
        for j, o in enumerate(raw_rects):
            if i != j and o["area"] > r["area"] * 1.05:
                if o["x0"] - 3 <= r["x0"] and r["x1"] <= o["x1"] + 3 and o["top"] - 3 <= r["top"] and r["bottom"] <= o["bottom"] + 3:
                    nested = True
                    break
        if nested:
            continue
        overlaps_raster = False
        for kr in kept_rasters:
            ix0 = max(r["x0"], kr["x0"])
            iy0 = max(r["top"], kr["top"])
            ix1 = min(r["x1"], kr["x1"])
            iy1 = min(r["bottom"], kr["bottom"])
            if ix1 > ix0 and iy1 > iy0:
                inter = (ix1 - ix0) * (iy1 - iy0)
                if inter / max(r["area"], 1.0) > 0.45 or inter / max((kr["x1"] - kr["x0"]) * (kr["bottom"] - kr["top"]), 1.0) > 0.45:
                    overlaps_raster = True
                    break
        if not overlaps_raster:
            outer_rects.append({**r, "used": False})

    if not outer_rects:
        return []

    matches = []
    for cap in unmatched_caps:
        cx, ctop = cap["x_pl"], cap["top_pl"]
        best_r = None
        best_sc = 1e9
        for r in outer_rects:
            if r["used"]:
                continue
            dx = 0.0 if (r["x0"] - 35 <= cx <= r["x1"] + 35) else min(abs(cx - r["x0"]), abs(cx - r["x1"]))
            if r["bottom"] - 28 <= ctop <= r["bottom"] + 160:
                sc = max(0.0, ctop - r["bottom"]) + dx * 1.4
            elif r["top"] - 25 <= ctop <= r["bottom"] + 25 and dx <= 180:
                sc = 40.0 + dx * 0.9 + abs(ctop - (r["top"] + r["bottom"]) / 2.0) * 0.25
            else:
                continue
            if sc < best_sc:
                best_sc = sc
                best_r = r
        if best_r is not None:
            best_r["used"] = True
            matches.append((cap, best_r))

    if not matches:
        return []

    scale = 2.0
    bm = pdfium_doc[pno - 1].render(scale=scale)
    page_img = bm.to_pil().convert("RGB")
    W, H = page_img.size

    rendered = []
    for idx_m, (cap, r) in enumerate(matches, 1):
        px0 = max(0, int((r["x0"] - cx0) * scale) - 4)
        py0 = max(0, int((r["top"] - top_crop_offset) * scale) - 4)
        px1 = min(W, int((r["x1"] - cx0) * scale) + 4)
        py1 = min(H, int((r["bottom"] - top_crop_offset) * scale) + 4)
        if px1 - px0 < 160 or py1 - py0 < 120:
            continue
        crop = page_img.crop((px0, py0, px1, py1))
        st = ImageStat.Stat(crop.resize((80, 80)))
        if sum(st.stddev) / 3.0 < 14.0:
            continue
        cw, ch_px = crop.size
        if max(cw, ch_px) > 1200:
            s_ratio = 1200.0 / max(cw, ch_px)
            crop = crop.resize((int(cw * s_ratio), int(ch_px * s_ratio)), Image.Resampling.LANCZOS)
            cw, ch_px = crop.size
        fig_slug = re.sub(r"[^0-9]+", "_", cap["figureCode"]).strip("_")
        fname = f"vec_{fig_slug}.jpg"
        if (IMG_DIR / fname).exists():
            fname = f"vec_{fig_slug}_p{pno}_{idx_m}.jpg"
        crop.save(IMG_DIR / fname, "JPEG", quality=86, optimize=True)
        rendered.append({
            "file": fname,
            "width": cw,
            "height": ch_px,
            "x0": r["x0"],
            "top": r["top"],
            "x1": r["x1"],
            "bottom": r["bottom"],
            "figureCode": cap["figureCode"],
            "caption": cap["text"],
        })
    return rendered


def deduplicate_chapter_sections(cid: str, sections: list[dict]) -> list[dict]:
    """Ensure every section title within a chapter is distinct, descriptive, and free of '(tiếp theo)'."""
    if cid == "1":
        for s in sections:
            if s["title"] == "Dụng cụ phẫu thuật (tái sử dụng hay dùng một lần) (tiếp theo)":
                s["title"] = "Kẹp phẫu tích, kéo và cán dao mổ"
    elif cid == "2":
        for s in sections:
            if s["title"] == "Thủ thuật (tiếp theo)":
                s["title"] = "Ghi chép chi tiết thủ thuật và bệnh phẩm"
    elif cid == "9":
        in_histo = False
        for s in sections:
            if s["code"] == "9.4" and s["title"] == "Giới thiệu":
                s["title"] = "Da liễu cơ bản: Nhận diện tổn thương"
            elif s["title"] == "Tổn thương da lành tính (tiếp theo)":
                s["title"] = "Bớt hắc tố & tổn thương sắc tố lành tính"
            if "Báo cáo mô bệnh học" in s["title"]:
                in_histo = True
            elif in_histo and s["title"] in ("U hắc tố ác tính", "Bệnh Bowen", "Ung thư biểu mô tế bào đáy"):
                s["title"] = f"Mô bệnh học: {s['title']}"
    elif cid == "11":
        cur_cond = "Ống cổ tay"
        for s in sections:
            t = s["title"]
            tl = t.lower()
            if "ống cổ tay" in tl:
                cur_cond = "Ống cổ tay"
            elif "dupuytren" in tl:
                cur_cond = "Co rút Dupuytren"
                if "nguyên nhân" in tl:
                    s["title"] = "Co rút Dupuytren: Nguyên nhân"
                    continue
            elif "cò súng" in tl or "lò xo" in tl:
                cur_cond = "Ngón tay cò súng"
            elif "nang hoạt dịch" in tl:
                cur_cond = "Nang hoạt dịch"
                if "nguyên nhân" in tl:
                    s["title"] = "Nang hoạt dịch: Nguyên nhân"
                    continue
            elif t in ("Nguyên nhân", "Căn nguyên", "Dịch tễ học", "Đặc điểm lâm sàng", "Chẩn đoán", "Điều trị"):
                # Detect transition into Ngón tay cò súng when second/third Nguyên nhân appears
                if t == "Nguyên nhân" and cur_cond == "Co rút Dupuytren":
                    cur_cond = "Ngón tay cò súng"
                s["title"] = f"{cur_cond}: {t}"
    elif cid == "14":
        for s in sections:
            if s["code"] == "14.4" and s["title"] == "Giới thiệu":
                s["title"] = "Tiếp đón và tư vấn trước thủ thuật"
    elif cid == "16":
        seen_anaph = False
        for s in sections:
            if s["title"] == "Phản vệ":
                if not seen_anaph:
                    seen_anaph = True
                else:
                    s["title"] = "Xử trí cấp cứu phản vệ"
    elif cid == "22":
        cur_cond = "Ống cổ tay"
        for s in sections:
            t = s["title"]
            tl = t.lower()
            if "ống cổ tay" in tl:
                cur_cond = "Ống cổ tay"
            elif "dupuytren" in tl:
                cur_cond = "Co rút Dupuytren"
                if "phẫu thuật" in tl:
                    s["title"] = "Co rút Dupuytren: Chỉ định phẫu thuật"
                    continue
            elif "ngón tay cò súng" in tl:
                cur_cond = "Ngón tay cò súng"
            elif "nang hoạt dịch" in tl:
                cur_cond = "Nang hoạt dịch"
            elif t in ("Tiêm corticosteroid", "Phẫu thuật giải ép", "Xử trí phẫu thuật", "Quy trình", "Điều trị ngoại khoa", "Chăm sóc sau mổ"):
                s["title"] = f"{cur_cond}: {t}"

    # Final safety pass: guarantee zero duplicate titles within any chapter
    seen = {}
    for s in sections:
        t = s["title"]
        if t in seen:
            seen[t] += 1
            s["title"] = f"{t} ({seen[t]})"
        else:
            seen[t] = 1
    return sections


def process_chapter(spec, reader: PdfReader, pl_pdf, pdfium_doc, page_images: dict[int, list[dict]]):
    cid, part_name, ch_title, en_title, p1, p2 = spec
    events = []
    total_dropped_vn = 0
    in_refs = False

    for pno in range(p1, p2 + 1):
        vpg = reader.pages[pno - 1]
        ppg = pl_pdf.pages[pno - 1]
        runs, dropped_vn = extract_page_runs(vpg, ppg.cropbox, ppg.mediabox)
        total_dropped_vn += dropped_vn
        lines = group_runs_to_lines(runs, pno, is_opener=(pno == p1))
        captions, body_lines = extract_captions_and_body(lines)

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
            if in_refs or RE_REF_BLOCK.search(t):
                i += 1
                continue
            if re.match(r"^(?:Đoạn\s+phim|Video\s+Clip|Xem\s+Video|LIÊN\s+KẾT\s+ĐẾN\s+CÁC\s+VIDEO)", t, re.I):
                i += 1
                continue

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
                if ht and len(ht) >= 2 and is_vn_enough(ht) and "liên kết đến các video" not in ht.lower():
                    page_events.append(("h1", ht, ln["col"], ln["top_pl"]))
                i = j
                continue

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
                    page_events.append(("h2", ht, ln["col"], ln["top_pl"]))
                i = j
                continue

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
                    page_events.append(("bullet", bt, ln["col"], ln["top_pl"]))
                i = j
                continue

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
                kind = "callout" if re.match(r"^(?:Cảnh\s+báo|Lưu\s+ý|Mẹo|Điểm\s+quan\s+trọng|Hộp\s+\d)", pt, re.I) else "para"
                page_events.append((kind, pt, ln["col"], ln["top_pl"]))
            i = j

        # Spatially match images on this page and interleave at their visual (col, top_pl) position
        active_heading = ch_title
        for ev in reversed(events):
            if ev[0] in ("h1", "h2"):
                active_heading = ev[1]
                break
        raw_imgs = page_images.get(pno, [])
        imgs_boxed = match_manifest_images_to_bboxes(raw_imgs, vpg, ppg)
        matched_imgs, matched_fcs = assign_spatial_captions(imgs_boxed, captions, pno, cid, active_heading)
        unmatched_caps = [c for c in captions if c["figureCode"] not in matched_fcs]
        vec_imgs = render_missing_vector_figures(pno, cid, ppg, pdfium_doc, unmatched_caps, imgs_boxed)
        all_page_imgs = matched_imgs + vec_imgs

        gutter_pl = 310.0
        for im in all_page_imgs:
            im_col = 0 if ((im["x0"] + im["x1"]) / 2.0) < gutter_pl else 1
            im_obj = {
                "type": "image",
                "file": im["file"],
                "width": im["width"],
                "height": im["height"],
                "page": pno,
                "chapter": cid,
                "figureCode": im["figureCode"],
                "caption": im["caption"],
                "source": "Brown's Skin & Minor Surgery, 5th Ed. (Bản dịch tiếng Việt).",
            }
            page_events.append(("image", im_obj, im_col, im["top"]))

        page_events.sort(key=lambda ev: (ev[2], ev[3]))

        for kind, val, _, _ in page_events:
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

    # Build sections
    sections = []
    cur_title = "Giới thiệu & Tổng quan"
    cur_blocks = []
    para_count = 0

    def flush_section():
        nonlocal cur_blocks, para_count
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
            if para_count >= 32:
                flush_section()
                cur_title = f"{cur_title} — Chi tiết kỹ thuật"
            cur_blocks.append({"type": "paragraph", "text": val})
            para_count += 1
        elif kind == "bullet":
            cur_blocks.append({"type": "bullet", "text": val})
        elif kind == "callout":
            cur_blocks.append({"type": "callout", "text": val})
        elif kind == "image":
            cur_blocks.append(val)

    flush_section()
    sections = deduplicate_chapter_sections(cid, sections)
    for idx, s in enumerate(sections, 1):
        s["id"] = f"u{cid}_s{idx}"
        s["code"] = f"{cid}.{idx}"

    return {
        "id": cid,
        "part": part_name,
        "label": f"Chương {cid}",
        "shortLabel": f"Ch.{cid}",
        "title": ch_title,
        "meta": f"{part_name} · {en_title} (tr.{p1}–{p2})",
        "sections": sections,
    }, total_dropped_vn


def is_blank_grey_box(img_path: Path) -> bool:
    if not img_path.exists():
        return True
    try:
        with Image.open(img_path) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            crop = rgb.crop((int(w * 0.2), int(h * 0.2), int(w * 0.8), int(h * 0.8)))
            inner_std = sum(ImageStat.Stat(crop).stddev) / 3.0
            sm = rgb.resize((64, 64))
            px = list(sm.get_flattened_data()) if hasattr(sm, "get_flattened_data") else list(sm.getdata())
            sat = sum(1 for r, g, b in px if max(r, g, b) - min(r, g, b) > 18) / len(px)
            return inner_std < 8.0 or (sat < 0.02 and inner_std < 18.0)
    except Exception:
        return True


def main():
    assert VI_PDF.exists(), f"Missing PDF: {VI_PDF}"
    # Clean any previously rendered vec_*.jpg before regenerating
    for old_vec in IMG_DIR.glob("vec_*.jpg"):
        old_vec.unlink()

    old_manifest = json.loads((IMG_DIR / "manifest.json").read_text(encoding="utf-8"))
    page_images: dict[int, list[dict]] = {}
    removed_qr = 0
    removed_blank = []
    for item in old_manifest:
        if item["file"].startswith("vec_"):
            continue
        m = re.search(r"tr\.(\d+)", item.get("figureCode", "")) or re.search(r"tr\.(\d+)", item.get("caption", ""))
        pno = int(item.get("page") or (m.group(1) if m else 0))
        fp = IMG_DIR / item["file"]
        if pno >= 331 or (1 <= pno < 10):
            if fp.exists():
                fp.unlink()
            continue
        w, h = item.get("width", 0), item.get("height", 0)
        if pno in QR_VIDEO_PAGES and abs(w - h) <= 6 and 170 <= w <= 240:
            if fp.exists():
                fp.unlink()
                removed_qr += 1
            continue
        if is_blank_grey_box(fp):
            if fp.exists():
                fp.unlink()
            removed_blank.append((item["file"], pno))
            continue
        if pno > 0:
            page_images.setdefault(pno, []).append(item)

    print(
        f"Loaded {len(old_manifest)} manifest entries; removed {removed_qr} QR-code images and "
        f"{len(removed_blank)} blank grey boxes: {removed_blank}",
        flush=True,
    )

    reader = PdfReader(str(VI_PDF))
    pdfium_doc = pdfium.PdfDocument(str(VI_PDF))
    chapters = []
    new_manifest = []
    ctx_chapters = []

    with pdfplumber.open(str(VI_PDF)) as pl_pdf:
        for spec in CHAPTER_SPECS:
            ch_obj, dropped_vn = process_chapter(spec, reader, pl_pdf, pdfium_doc, page_images)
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
                            "page": b["page"],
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
                f"{len(ch_imgs):3d} imgs | {ch_obj['title'][:45]}",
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

    pdfium_doc.close()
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

    real_caps = sum(1 for m in new_manifest if "Minh họa " not in m["caption"])
    fallback_caps = [m for m in new_manifest if "Minh họa " in m["caption"]]
    print(f"\nDONE: {len(chapters)} chapters, {sum(len(c['sections']) for c in chapters)} sections, {len(new_manifest)} images.")
    print(f"Real PDF captions: {real_caps}/{len(new_manifest)} | Fallback: {len(fallback_caps)}")
    for fc in fallback_caps[:15]:
        print("  FALLBACK:", fc["file"], f"p.{fc['page']}", fc["caption"])


if __name__ == "__main__":
    main()
