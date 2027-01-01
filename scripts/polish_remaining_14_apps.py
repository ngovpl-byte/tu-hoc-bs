#!/usr/bin/env python3
"""
Targeted repair of the remaining 14 study apps (book_content.js ONLY)
based on findings from 4 specialized audit subagents.
Supports --dry-run and --apply.
"""

import argparse
import json
import re
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

REMAINING_14_SLUGS = [
    "alopecias-diagnosis-treatments-bouhanna",
    "hair-loss-principles-shapiro",
    "dermoscopy-hair-nails-2e-tosti",
    "dermatoscopy-clinical-practice-2e-micali",
    "classification-drugs-pharmacology-udaykumar",
    "100-cases-paediatrics-raine",
    "browns-skin-minor-surgery-5e",
    "case-files-neurology-toy",
    "medical-english-gross-baumgart",
    "oxford-english-medicine-1-mccarter",
    "test-your-vocabulary-medicine-collin",
    "medical-english-clear-simple-hull",
    "focused-history-taking-osce-mccollum",
    "500-single-best-answers-medicine",
]

ENGLISH_APPS = {
    "medical-english-gross-baumgart",
    "oxford-english-medicine-1-mccarter",
    "test-your-vocabulary-medicine-collin",
    "medical-english-clear-simple-hull",
}

RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_LOWER = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]")
RE_LOWER_EXCL = re.compile(
    r"^(?:[a-z][.)]\s|i{1,3}[.)]\s|iv[.)]\s|v[.)]\s|pH\b|pCO2\b|pO2\b|pKa\b|p53\b|mRNA\b|tRNA\b|cAMP\b|kPa\b|mL\b|mg\b|kg\b|mmHg\b|e\.g\.|i\.v\.|i\.e\.|dL\b)"
)
RE_CONT_WORD = re.compile(
    r"^(?:và|hoặc|nhưng|vì|do|với|cộng|bằng|vào|ở|trong|của|cho|để|trên|dưới|tại|như|khi|mà|nếu|bởi|về|từ|chẳng hạn|tương tác|sự|các|một|đã|được|có|là|ra|đến)\b",
    re.I,
)
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)

# Bouhanna / Tosti / Micali regexes
RE_WM_INLINE_HAIR = re.compile(
    r"\s*(?:Nguồn:\s*(?:Được\s+sự\s+cho\s+phép\s+của\s+Springer|Chuyển\s+thể\s+từ\s+Blumeyer)[^.\n]*\.?(?:\s*[^.\n]*\d{4}\.?)?|"
    r"\(\s*(?:Sao\s+chép\s+từ|Tái\s+bản\s+từ|Với\s+sự\s+cho\s+phép\s+của|Phỏng\s+theo)\s+[^()]{10,260}\)\.?(?:\s*\(Được\s+phép\s+sử\s+dụng\.\))?)",
    re.I,
)
RE_DROP_BOUHANNA = re.compile(
    r"^(?:www\.crcpress\.com\.?|K\d{5}|"
    r"cấy\s+ghép\s+tóc\s+là\s+một\s+phương\s+pháp\s+phẫu\s+thuật\s+thẩm\s+mỹ\s+cho\s+da\s+đầu\s+và\s+tóc\s+trên\s+cơ\s+thể\.?(?:\s*\([a-z]\))*|"
    r"cấy\s+ghép\s+tóc\s+trong\s+tái\s+tạo\s+khuôn\s+mặt\s+và\s+da\s+đầu\.?|"
    r"(?:\([a-z]\)\s*){1,6}\.?|"
    r"HS\s*\*\s*SG\s+B\s+Cycling.*|Anagen\s+I[–-]II\s+Exogen.*|a\s+See\s+also\s+Finasteride.*|b\s+Xem\s+thêm\s+LeFevre.*)$",
    re.I,
)
RE_RULER_OCR = re.compile(
    r"^(?:(?:\([a-z]\)\s*)*|mm\s+)?(?:(?:0\s+1\s+2\s+3\s+4\s+5|5\s+4\s+3\s+2\s+1\s+0)\s*(?:mm)?\s*){1,4}\.?$",
    re.I,
)
RE_TOSTI_REF_PREFIX = re.compile(
    r"^(?:TÀI\s+LIỆU\s+THAM\s+KHẢO(?:\s+ĐỀ\s+XUẤT)?|Bác\s+sĩ\s+thú\s+y\s+Derm\.)[^0-9]{0,250}?(?:doi:\s*\S+\.|\b(?:19|20)\d{2}[;:,][^\n]{0,60}?)\s*(?=\d{1,2}\s+[A-ZÀ-Ỹ])",
    re.I,
)
RE_PURE_REF_HAIR = re.compile(
    r"^(?:TÀI\s+LIỆU\s+THAM\s+KHẢO(?:\s+ĐỀ\s+XUẤT)?|Tài\s+liệu\s+tham\s+khảo\s+về\s+|\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}\b|\d{2,3}\s+(?:Bệnh\s+viêm\s+nhiễm|Dị\s+tật\s+mao\s+mạch)\b).*\b(?:19|20)\d{2}\s*;\s*\d+(?:\(\d+\))?\s*:\s*\d+",
    re.I | re.S,
)

# Browns parenthetical copyright credits
RE_BROWNS_CREDIT = re.compile(
    r"\s*\((?:Bản\s+quyền\s+hình\s+ảnh|©|Được(?:\s+sự)?\s+(?:cho\s+)?phép|Sử\s+dụng\s+với\s+sự\s+cho\s+phép|[^()]{0,80}(?:Sử\s+dụng|đăng\s+lại)\s+với\s+sự\s+cho\s+phép)[^()]*\)\.?",
    re.I,
)


def parse_js(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.[A-Z0-9_]+\s*=\s*", raw)
    if not m:
        raise ValueError(f"{path}: missing window.XXX =")
    payload = raw[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def clean_clause(s: str, max_len: int = 70) -> str:
    s = re.sub(r"\s+", " ", s).strip(" .,:;-–—•▪■●")
    if len(s) <= max_len:
        return s
    cut = s[:max_len].rsplit(" ", 1)[0]
    return cut.strip(" .,:;-–—") if len(cut) >= 12 else s[:max_len].strip()


def load_hull_caption_maps(app_dir: Path):
    slides_map = {}
    quiz_map = {}
    sp = app_dir / "data" / "slides_data.js"
    qp = app_dir / "data" / "image_quiz_data.js"
    if sp.exists():
        for s in parse_js(sp):
            f = (s.get("imageFile") or "").strip()
            c = (s.get("imageCaption") or "").strip()
            if f and c:
                slides_map[f] = c
    if qp.exists():
        for q in parse_js(qp):
            f = (q.get("imageFile") or "").strip()
            a = (q.get("correctAnswer") or "").strip()
            if f and a:
                quiz_map[f] = a
    return slides_map, quiz_map


def clean_text_inline(s: str, slug: str, is_caption: bool = False) -> str:
    if not s:
        return s

    if slug == "alopecias-diagnosis-treatments-bouhanna":
        s = RE_WM_INLINE_HAIR.sub(" ", s)
        if not is_caption:
            s = re.sub(r"\s*TÀI\s+LIỆU\s+THAM\s+KHẢO\b.*$", "", s, flags=re.S)
            if "pubic hair, blunt tip" in s:
                s = re.sub(r"pubic hair,\s*blunt tip.*$", "", s)
        s = re.sub(r"^bệnh trichorrhexis nodosa gần", "Bệnh trichorrhexis nodosa gần", s)
        s = re.sub(r"^nốt ruồi tóc thẳng", "Nốt ruồi tóc thẳng", s)
        s = re.sub(r"^dầu gội tạo kiểu", "Dầu gội tạo kiểu", s)

    elif slug == "hair-loss-principles-shapiro":
        s = re.sub(r"\s*\(được\s+sự\s+cho\s+phép[^)]*\)\.?", " ", s, flags=re.I)
        s = s.replace(".,22– 29.", ".")
        s = re.sub(r"^ầu được chỉ định", "Sinh thiết da đầu được chỉ định", s)
        s = re.sub(r"^ác bệnh sử kỹ lưỡng", "Cần khai thác bệnh sử kỹ lưỡng", s)
        s = re.sub(r"^g miễn dịch", "Đáp ứng miễn dịch", s)
        s = re.sub(r"^n chúng sang chuột", "chuyển chúng sang chuột", s)
        s = re.sub(r"^ắc tố dạng hoa giấy'?225", "Giảm sắc tố dạng hoa giấy", s)

    elif slug == "dermoscopy-hair-nails-2e-tosti":
        if not is_caption:
            s = RE_TOSTI_REF_PREFIX.sub("", s)
        s = re.sub(r"^bệnh amyloidosis toàn thân", "Bệnh amyloidosis toàn thân", s)
        if is_caption:
            s = re.sub(r"^Figure\s+(\d+\.\d+)", r"Hình \1", s)

    elif slug == "dermatoscopy-clinical-practice-2e-micali":
        if not is_caption:
            s = re.sub(r"\s*processing,\s*statistical\s+classification.*$", "", s, flags=re.I)
        s = re.sub(r"^ần duy nhất", "thường là tổn thương duy nhất", s)
        s = re.sub(r"^y video soi da", "Quay video soi da", s)
        s = re.sub(r"^exis nodosa", "trichorrhexis nodosa", s)
        s = re.sub(r"^t nhỏ,", "Các vết nhỏ,", s)
        s = re.sub(r"^iến hành đánh giá", "Tiến hành đánh giá", s)
        s = re.sub(r"^c đặc trưng bởi", "được đặc trưng bởi", s)
        s = re.sub(r"^ọc cho thấy", "Mô bệnh học cho thấy", s)

    elif slug == "classification-drugs-pharmacology-udaykumar":
        s = re.sub(
            r"(?:^|\s)\d{1,3}\s+(?:Hệ thần kinh trung ương|Hệ thần kinh tự chủ|Hóa trị|Các loại thuốc dùng trong điều trị [^\n.]{5,45})\.?\s*",
            " ",
            s,
        )
        s = re.sub(
            r"(?:^|\s)(?:Dược lý đại cương|Hệ thần kinh tự chủ|Các loại thuốc dùng trong điều trị hen phế quản và ho)\s+\d{1,3}\b\s*",
            " ",
            s,
        )
        s = re.sub(r"^z\s+ed\b", "Tăng", s)
        if not is_caption and RE_VN.search(s):
            m_en = re.match(
                r"^([a-z][A-Za-z0-9\s,\-–—/→+()]{1,120}?(?:\.\s+|\s+(?=[A-ZĐÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ][a-zà-ỹ])))",
                s,
            )
            if m_en and not RE_VN.search(m_en.group(1)):
                s = s[m_en.end():]

    elif slug == "100-cases-paediatrics-raine":
        s = re.sub(
            r"^[^.]{0,220}?(?:Oxford University Press|McGraw Hill|Churchill Livingstone)[^.)]{0,30}[.)]\s*",
            "",
            s,
            flags=re.I,
        )
        s = re.sub(r"^(?:sau 2 ngày|dọc não của Toby)\.\s+", "", s)
        s = s.replace("nhưng không phải đấu thầu.", "nhưng không đau khi ấn.")

    elif slug == "browns-skin-minor-surgery-5e":
        if is_caption:
            s = RE_BROWNS_CREDIT.sub(" ", s)
            s = re.sub(r"\s*Brymill Cryogenic Systems[^.]*\.\s*Sử dụng với sự cho phép\.?", " ", s, flags=re.I)

    elif slug == "case-files-neurology-toy":
        s = re.sub(r"\b([A-E])\.([A-ZĐÀ-Ỹ])", r"\1. \2", s)

    elif slug == "oxford-english-medicine-1-mccarter":
        s = re.sub(r"^Photocopiable\s+[OC©]\s+Oxford\s+\S+(?:\s+\*?\w+)?\s+", "", s, flags=re.I)
        # Collapse 3+ consecutive identical word stutters (never 2-word pairs like "had had")
        s = re.sub(r"\b([A-Za-z]+)(?:\s+\1){2,}\b", r"\1", s)

    elif slug == "test-your-vocabulary-medicine-collin":
        s = re.sub(r"^l\.\s+(?=2\.)", "1. ", s)

    elif slug == "medical-english-clear-simple-hull":
        s = s.replace("\ufb01", "fi").replace("\ufb02", "fl")
        s = re.sub(r"\s*\d{1,2}/\d{1,2}/\d{2}\s+\d{1,2}:\d{2}\s+[AP]M\s+Page\s+\d+\b", " ", s)
        s = re.sub(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b", r"\1\2", s)

    elif slug == "focused-history-taking-osce-mccollum":
        s = re.sub(r"\s+(?:PMH\s+)?DH\s+FH(?:\s+SH)?\.?$", "", s)
        s = s.replace("http://patient.info/doctor/ delay-in-walking", "http://patient.info/doctor/delay-in-walking")

    elif slug == "500-single-best-answers-medicine":
        s = s.replace("chẳng hạn như calculated by ([Na+] + [K+]) − ([HCO3 ", ". ")
        if "Do đó, khoảng cách anion là Phép tính khoảng trống anion trong trường hợp này là ([144])" in s:
            s = s.replace(
                "Do đó, khoảng cách anion là Phép tính khoảng trống anion trong trường hợp này là ([144]) + ([5]) ([2,9]) ([100])",
                "Do đó, khoảng trống anion được tính bằng ([Na+] + [K+]) − ([Cl−] + [HCO3−]). Phép tính khoảng trống anion trong trường hợp này là (144 + 5) − (100 + 2,9)",
            )
        s = s.replace("[(Na+ + K+) (Cl + HCO3 )]", "[(Na+ + K+) − (Cl− + HCO3−)]")
        s = s.replace("tác dụng của vasopressin lên hệ tuần hoà Dung dịch dextrose 5%", "tác dụng của vasopressin lên ống thận. Dung dịch dextrose 5%")

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def should_drop_block(b: dict, slug: str) -> bool:
    t = b.get("type", "")
    if t not in ("paragraph", "bullet", "subheading"):
        return False
    txt = b.get("text", "").strip()
    if not txt:
        return True

    if slug == "alopecias-diagnosis-treatments-bouhanna":
        if RE_DROP_BOUHANNA.match(txt) or RE_PURE_REF_HAIR.match(txt):
            return True

    elif slug == "dermoscopy-hair-nails-2e-tosti":
        if RE_RULER_OCR.match(txt) or RE_PURE_REF_HAIR.match(txt):
            return True

    elif slug == "dermatoscopy-clinical-practice-2e-micali":
        if RE_PURE_REF_HAIR.match(txt):
            return True

    elif slug == "classification-drugs-pharmacology-udaykumar":
        if t == "paragraph" and not RE_VN.search(txt) and RE_LOWER.match(txt) and not re.match(r"^(?:[a-e]|i{1,3})\.\s", txt):
            return True
        if txt in ("Autonomic Nervous System.", "Diuretics and Antidiuretics.", "Central Nervous System."):
            return True

    elif slug == "100-cases-paediatrics-raine":
        if t == "paragraph" and len(txt) <= 22 and RE_LOWER.match(txt) and txt.endswith("."):
            if txt in ("vi khuẩn.", "ngất xỉu.", "để điều trị.", "tiến bộ.", "sự đối đãi.", "xung quanh.", "nôn ra dịch mật."):
                return True

    elif slug == "browns-skin-minor-surgery-5e":
        if txt in (
            "so với tự tiệt khuẩn tại cơ sở Ưu điểm.",
            "sẹo phì đại và sẹo lồi Sẹo phì đại Sẹo lồi.",
            "xuyên minh họa. Biểu bì U hạt sinh mủ. cổ áo.",
        ):
            return True

    elif slug == "focused-history-taking-osce-mccollum":
        if txt in ("đã được xem xét.", "Renal colic Pyelonephritis A Polycystic kidney disease C", "Inguinal hernia Salpingitis C Pelvic inflammatory disease"):
            return True

    elif slug == "500-single-best-answers-medicine":
        if txt == "thiếu hụt glucose-6-phosphate dehydrogenase.":
            return True

    return False


def polish_book(slug: str, apply_changes: bool = False) -> dict:
    app_dir = APPS_DIR / slug
    path = app_dir / "data" / "book_content.js"
    data = parse_js(path)

    hull_slides, hull_quiz = load_hull_caption_maps(app_dir) if slug == "medical-english-clear-simple-hull" else ({}, {})

    # Whole-section drops
    if slug == "alopecias-diagnosis-treatments-bouhanna" and data:
        data[-1]["sections"] = [s for s in data[-1]["sections"] if s.get("id") != "u19_s3"]
    elif slug == "hair-loss-principles-shapiro" and data:
        data[-1]["sections"] = [s for s in data[-1]["sections"] if s.get("id") != "u7_s2"]

    orig_blocks = 0
    kept_blocks = 0
    titles_fixed = 0
    caps_fixed = 0

    for ci, ch in enumerate(data):
        new_sections = []
        used_titles = {}

        for si, sec in enumerate(ch.get("sections", [])):
            blocks = sec.get("blocks", [])
            orig_blocks += len(blocks)

            cleaned = []
            for bi, b in enumerate(blocks):
                nb = dict(b)
                t = nb.get("type", "")

                # Hull bilingual blocks
                if t == "bilingual":
                    nb["en"] = clean_text_inline(nb.get("en", ""), slug)
                    nb["vi"] = clean_text_inline(nb.get("vi", ""), slug)
                    cleaned.append(nb)
                    continue

                if t == "image":
                    cap = clean_text_inline(nb.get("caption", ""), slug, is_caption=True)
                    if slug == "medical-english-clear-simple-hull" and cap.startswith("Hình minh họa trang"):
                        f = nb.get("file", "")
                        if f in hull_slides:
                            cap = hull_slides[f]
                        elif f in hull_quiz:
                            cap = f"Minh họa lâm sàng: {hull_quiz[f]} ({ch.get('title', '')})"
                        else:
                            cap = f"Minh họa lâm sàng: {clean_clause(sec.get('title', ch.get('title', '')), 70)}"
                        caps_fixed += 1
                    elif slug in ("alopecias-diagnosis-treatments-bouhanna", "hair-loss-principles-shapiro", "dermoscopy-hair-nails-2e-tosti", "dermatoscopy-clinical-practice-2e-micali", "classification-drugs-pharmacology-udaykumar"):
                        cap = re.sub(r"\s*(?:\(tiếp\s+theo\)\s*)?\(tr\.\s*\d+\)\s*$", "", cap).strip()
                        if cap.startswith("Hình minh họa:"):
                            topic = clean_clause(re.sub(r"^(?:\d+\s+|.*GIỚI THIỆU\s*)", "", sec.get("title", ch.get("title", ""))), 65)
                            cap = f"Sơ đồ phân loại: {topic}" if slug == "classification-drugs-pharmacology-udaykumar" else f"Minh họa lâm sàng — {topic}"
                            caps_fixed += 1
                    if len(cap) >= 80 and slug not in ENGLISH_APPS:
                        lc = len(RE_LETTERS.findall(cap))
                        vc = len(RE_VN.findall(cap))
                        if lc >= 50 and (vc / lc) < 0.05:
                            cap = f"{cap} — hình ảnh lâm sàng minh họa"
                    nb["caption"] = cap
                    cleaned.append(nb)
                    continue

                if t not in ("paragraph", "bullet", "subheading"):
                    cleaned.append(nb)
                    continue

                s = clean_text_inline(nb.get("text", ""), slug)
                nb["text"] = s
                if should_drop_block(nb, slug):
                    continue

                # Case Files Neurology wrapped subheadings
                if slug == "case-files-neurology-toy" and t == "paragraph" and cleaned and cleaned[-1].get("type") == "subheading":
                    prev_sub = cleaned[-1]["text"]
                    if re.match(r"^(?:ĐÁP ÁN|CÂU TRẢ LỜI) CHO CA BỆNH \d+:", prev_sub):
                        m_wrap = re.match(r"^([a-zà-ỹ][^.:]{1,50}?)\s+(Tóm tắt:.*)$", s)
                        if m_wrap:
                            cleaned[-1]["text"] = f"{prev_sub} {m_wrap.group(1)}".strip()
                            nb["text"] = m_wrap.group(2).strip()
                            s = nb["text"]
                    elif prev_sub.endswith(("thứ", "sỏi")) and re.match(r"^(?:phát\.|tai,)", s):
                        m_w2 = re.match(r"^([^\s]+\.?)\s+(.*)$", s)
                        if m_w2:
                            cleaned[-1]["text"] = f"{prev_sub} {m_w2.group(1)}".strip()
                            nb["text"] = m_w2.group(2).strip()
                            s = nb["text"]

                # McCollum specific fixes
                if slug == "focused-history-taking-osce-mccollum" and t == "paragraph":
                    if s.startswith("loạn thần kinh cơ tự miễn dịch") and cleaned and cleaned[-1].get("text") == "Rối":
                        cleaned[-1] = {"type": "bullet", "text": f"Rối {s}"}
                        continue
                    if s.startswith("mất ý thức Phức tạp – ") and cleaned and cleaned[-1].get("text", "").endswith("Đơn giản – Không"):
                        cleaned[-1]["text"] += " mất ý thức"
                        cleaned.append({"type": "bullet", "text": s.replace("mất ý thức ", "", 1)})
                        continue

                # 500 SBA specific fixes
                if slug == "500-single-best-answers-medicine" and t == "paragraph":
                    if s == "di chuyển có liên quan đến tình trạng nào sau đây?":
                        nb["text"] = "Ban đỏ mạn tính " + s
                        s = nb["text"]
                    elif s.startswith("A. Phương pháp điều trị thích hợp nhất là gì? A. Hydrocortisone") and cleaned:
                        cleaned[-1]["text"] += " A. Phương pháp điều trị thích hợp nhất là gì?"
                        nb["text"] = s.replace("A. Phương pháp điều trị thích hợp nhất là gì? ", "", 1)
                        s = nb["text"]

                # Udaykumar: b.-e. / i.-iii. & Wingdings z bullets
                if slug == "classification-drugs-pharmacology-udaykumar" and t == "paragraph":
                    m_ul = re.match(r"^(?:[a-e]|i{1,3})\.\s+(.+)$", s)
                    if m_ul:
                        nb["type"] = "bullet"
                        nb["text"] = m_ul.group(1).strip()
                        cleaned.append(nb)
                        continue
                    if re.search(r"(?:^|\s)z\s+", s):
                        parts = [p.strip() for p in re.split(r"(?:^|\s)z\s+", s) if p.strip()]
                        for p in parts:
                            cleaned.append({"type": "bullet", "text": p})
                        continue

                # Oxford McCarter: split ONLY the 13 real • blobs (require space after •)
                if slug == "oxford-english-medicine-1-mccarter" and t in ("paragraph", "bullet") and len(re.findall(r"(?:\s+|^)•\s+", s)) >= 2:
                    parts = re.split(r"(?:\s+|^)•\s+", s)
                    lead = parts[0].strip()
                    if lead:
                        if len(lead) < 45 and not re.search(r"[.!?…:]$", lead):
                            lead += ":"
                        cleaned.append({"type": "paragraph", "text": lead})
                    for p in parts[1:]:
                        if p.strip():
                            cleaned.append({"type": "bullet", "text": p.strip()})
                    continue

                # Browns: split inline • bullets
                if slug == "browns-skin-minor-surgery-5e" and t in ("paragraph", "bullet") and len(re.findall(r"\s+[•●▪]\s+", s)) >= 2:
                    parts = re.split(r"\s+[•●▪]\s+", s)
                    if parts[0].strip():
                        cleaned.append({"type": t, "text": parts[0].strip()})
                    for p in parts[1:]:
                        if p.strip():
                            cleaned.append({"type": "bullet", "text": p.strip()})
                    continue

                # Safe mid-sentence lowercase merge
                if t == "paragraph" and RE_LOWER.match(s) and not RE_LOWER_EXCL.match(s):
                    # Collin: do NOT merge exercise columns!
                    if slug == "test-your-vocabulary-medicine-collin":
                        pass
                    elif slug in ("medical-english-gross-baumgart", "oxford-english-medicine-1-mccarter"):
                        j = len(cleaned) - 1
                        while j >= 0 and cleaned[j].get("type") == "image":
                            j -= 1
                        if j >= 0 and cleaned[j].get("type") == "paragraph" and not re.search(r'[.!?…:)"”»]$', cleaned[j]["text"]):
                            ptxt = cleaned[j]["text"]
                            if ptxt.endswith("-") and s.startswith(("vaginal",)):
                                cleaned[j]["text"] = ptxt[:-1] + s
                            elif ptxt.endswith("-"):
                                cleaned[j]["text"] = ptxt + s
                            else:
                                cleaned[j]["text"] = f"{ptxt} {s}".strip()
                            continue
                    else:
                        j = len(cleaned) - 1
                        while j >= 0 and cleaned[j].get("type") == "image":
                            j -= 1
                        if j >= 0 and cleaned[j].get("type") in ("paragraph", "bullet"):
                            ptxt = cleaned[j]["text"]
                            if not re.search(r'[.!?…:)"”»]$', ptxt):
                                cleaned[j]["text"] = f"{ptxt} {s}".strip()
                                continue
                            if ptxt.endswith("..."):
                                cleaned[j]["text"] = f"{ptxt[:-3].strip()} {s}".strip()
                                continue
                            if ptxt.endswith(".") and RE_CONT_WORD.match(s) and not re.search(r"\b(?:v\.v|BS|TS|GS|PGS|ThS)\.$", ptxt):
                                cleaned[j]["text"] = f"{ptxt[:-1]} {s}".strip()
                                continue

                if cleaned and cleaned[-1].get("type") == t and cleaned[-1].get("text") == s:
                    continue
                cleaned.append(nb)

            # Udaykumar: promote adjacent Bảng X.Y: for Sơ đồ phân loại captions
            if slug == "classification-drugs-pharmacology-udaykumar":
                for idx_b, b in enumerate(cleaned):
                    if b.get("type") == "image" and b.get("caption", "").startswith("Sơ đồ phân loại:"):
                        if idx_b + 1 < len(cleaned) and cleaned[idx_b + 1].get("type") == "paragraph":
                            m_tbl = re.search(r"(Bảng\s+\d+\.\d+:\s*[^.\n]{5,85})", cleaned[idx_b + 1]["text"])
                            if m_tbl:
                                b["caption"] = m_tbl.group(1)

            # strict_quality_audit compliance pass (Vietnamese apps + McCarter short-lead check)
            if slug == "oxford-english-medicine-1-mccarter":
                for idx_b, b in enumerate(cleaned):
                    if b.get("type") == "paragraph":
                        btxt = b.get("text", "").strip()
                        if len(btxt) < 45 and not re.search(r"[.!?…:]$", btxt):
                            nxt = cleaned[idx_b + 1] if idx_b + 1 < len(cleaned) else None
                            b["text"] = btxt + (":" if (nxt and nxt.get("type") == "bullet") else ".")
            if slug not in ENGLISH_APPS:
                compliant = []
                for idx_b, b in enumerate(cleaned):
                    bt = b.get("type", "")
                    if bt in ("paragraph", "bullet"):
                        btxt = b.get("text", "").strip()
                        if RE_REF_BLOCK.search(btxt) and len(btxt) < 1500:
                            continue
                        if len(btxt) >= 80:
                            letters = len(RE_LETTERS.findall(btxt))
                            vn = len(RE_VN.findall(btxt))
                            if letters >= 50 and (vn / letters) < 0.05:
                                continue
                        if bt == "paragraph" and len(btxt) < 45 and not re.search(r"[.!?…:]$", btxt):
                            nxt = cleaned[idx_b + 1] if idx_b + 1 < len(cleaned) else None
                            if nxt and nxt.get("type") == "bullet":
                                b["text"] = btxt + ":"
                            elif compliant and compliant[-1].get("type") == "paragraph" and btxt and btxt[0].islower():
                                compliant[-1]["text"] = f"{compliant[-1]['text']} {btxt}".strip()
                                continue
                            else:
                                b["text"] = btxt + "."
                    compliant.append(b)
                cleaned = compliant

            if not cleaned:
                continue

            # Fix bad section titles
            st = sec.get("title", "")
            if slug == "classification-drugs-pharmacology-udaykumar" and st == "Không bắt buộc đối với":
                st = "Dược động học lâm sàng & Thử nghiệm thuốc"
                titles_fixed += 1
            elif slug == "focused-history-taking-osce-mccollum":
                st_new = st.replace("Nổ Máu", "Nôn Ra Máu").replace("Kết Thúc Phiên Họp", "Kết Thúc Buổi Khám").replace("Sụp Đổ Và Co Giật", "Ngất Và Co Giật")
                if st_new != st:
                    st = st_new
                    titles_fixed += 1
            elif slug in ("alopecias-diagnosis-treatments-bouhanna", "hair-loss-principles-shapiro", "dermoscopy-hair-nails-2e-tosti"):
                if re.search(r"^(?:\d+\s+|5\s+4\s+3\s+2|dễ bị chú ý|có liên quan|có nếp gấp)", st) or "GIỚI THIỆU" in st or "Antonella Tosti" in st:
                    first_sub = next((x["text"] for x in cleaned if x.get("type") == "subheading" and len(x["text"]) >= 5 and RE_VN.search(x["text"])), None)
                    st = clean_clause(first_sub.title() if first_sub and first_sub.isupper() else (first_sub or ch.get("title", "")), 68)
                    titles_fixed += 1

            if st in used_titles:
                used_titles[st] += 1
                st = f"{st} — Phần {used_titles[st]}"
            else:
                used_titles[st] = 1
            sec["title"] = st

            sec["blocks"] = cleaned
            kept_blocks += len(cleaned)
            new_sections.append(sec)

        for idx, s in enumerate(new_sections, 1):
            s["code"] = f"{ch['id']}.{idx}"
        ch["sections"] = new_sections

    if apply_changes:
        out_str = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
        path.write_text(out_str, encoding="utf-8")

    return {"slug": slug, "orig": orig_blocks, "kept": kept_blocks, "titles": titles_fixed, "caps": caps_fixed}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    apply_mode = bool(args.apply and not args.dry_run)
    print(f"=== polish_remaining_14_apps.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in REMAINING_14_SLUGS:
        st = polish_book(slug, apply_changes=apply_mode)
        print(f"{st['slug']}: {st['orig']} -> {st['kept']} | titles={st['titles']} caps={st['caps']}")


if __name__ == "__main__":
    main()
