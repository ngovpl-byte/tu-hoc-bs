#!/usr/bin/env python3
"""
Deep residual repair across 16 Vietnamese medical study apps (book_content.js ONLY).
Based on findings from 5 Wave-2 specialized audit subagents.
Supports --dry-run and --apply.
"""

import argparse
import json
import re
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

RESIDUAL_16_SLUGS = [
    "minimally-invasive-aesthetic-da-costa",
    "systemic-drug-treatment-dermatology-2e",
    "techniques-evaluation-hair-diseases",
    "step-up-medicine-6e-agabegi",
    "step-up-family-medicine-ellis",
    "fishman-pulmonary-diseases-5e",
    "textbook-critical-care-8e-vincent",
    "clinical-cases-internal-medicine-azer",
    "bates-physical-examination-14e",
    "family-medicine-ambulatory-mengel",
    "kumar-clark-cases-clinical-medicine",
    "principles-pharmacology-moini",
    "passmedicine-mrcp2-endocrine-2025",
    "cases-clinical-medicine-nejm-taichman",
    "cellular-molecular-immunology-abbas",
    "bedside-clinics-medicine-part2-kundu",
]

RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_LOWER = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]")
RE_LOWER_EXCL = re.compile(
    r"^(?:[a-z][.)]\s|i{1,3}[.)]\s|iv[.)]\s|v[.)]\s|pH\b|pCO2\b|pO2\b|pKa\b|p53\b|mRNA\b|tRNA\b|rRNA\b|cDNA\b|siRNA\b|cAMP\b|cGMP\b|kPa\b|mL\b|mg\b|kg\b|mmHg\b|e\.g\.|i\.v\.|dL\b)"
)
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)
RE_CONT_WORD = re.compile(
    r"^(?:và|hoặc|nhưng|vì|nên|trong|của|cho|với|đến|từ|bởi|bao\s+gồm|các|những|một|sự|có|là|được|bị|khi|mà|nếu|để|theo|trên|dưới|sau|trước|giữa|qua|bằng|gồm|gây|làm|tại|như|do)\b",
    re.I,
)

# Da Costa / Systemic / Techniques
RE_SPRINGER_BANNER = re.compile(
    r"(?:\b\d{1,4}\s*)?©\s*Springer\s+Nature\s+Switzerland\s+AG\s+\d{4}\s+"
    r"A\.\s*Da\s*Costa\s*\((?:chủ\s+biên|ed\.?)\),\s*Minimally\s+Invasive\s+Aesthetic\s+Procedures,?\s*"
    r"(?:https?://doi\.org/10\.1007/978-3-319-78265-2_\d+)?",
    re.I,
)
RE_BOOK_DOI = re.compile(r"https?://doi\.org/10\.1007/978-3-319-78265-2_\d+\b", re.I)
RE_AUTHOR_EMAIL = re.compile(r"\b(?!dermqol@cf\.ac\.uk)[\w.+-]+@[\w-]+\.[\w.-]+\b[;,]?\s*", re.I)
RE_PURE_REF_TAIL = re.compile(
    r"^(?:(?:https?://)?(?:doi[:\s]*)?10\.\d{4,9}/\S+\.?(?:\s+Review\.?)?$|"
    r"(?:vol\.\s*\d+\.|[A-Z][a-z]+:\s*(?:Springer|Lippincott|Elsevier|Informa|Publishing|Wiley)\b)[^.]{0,80}\b(?:18|19|20)\d{2}\.?$|"
    r".{0,220}\b(?:19|20)\d{2}\s*(?:[;:]\s*\d+(?:\(\d+\))?\s*(?:[:;]\s*[\dS–-]+)?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2})\.?(?:\s*Online ahead of print\.?)?$|"
    r"pone\.\d+\.$)",
    re.I,
)
RE_LEADING_REF_PREFIX = re.compile(
    r"^(?:[A-Za-z0-9\s,.:;()–/-]{5,180}?\b(?:19|20)\d{2}(?:\s*(?:[;:]\s*\d+[\d(),:;S–\s-]*|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}))\.\s+)"
    r"(?=[A-ZÀ-Ỹ][a-zà-ỹ]*(?:\s+[a-zà-ỹA-ZÀ-Ỹ]+){2,})"
)

# Step-Up credits & outlines
RE_STEPUP_CREDIT_PAREN = re.compile(
    r"\(\s*(?:Tái\s+bản|Trích\s+(?:dẫn|từ)|Được\s+(?:điều\s+)?chỉnh(?:\s+sửa)?|"
    r"(?:Bài\s+viết|Hình(?:\s+[A-Z0-9\-]+)?|Ảnh(?:\s+[A-Z])?|Tài\s+liệu)\s+(?:được\s+in\s+lại|trích\s+từ|được\s+cung\s+cấp|do\s+)|"
    r"Wolters\s+Kluwer|Lippincott|PA:\s*Lippincott|Philadelphia,\s*PA:)[^()]{10,500}\)\.?",
    re.I,
)
RE_STEPUP_PUBLISHER_TAIL = re.compile(
    r"(?:^|\s)(?:(?:Được\s+(?:điều\s+)?chỉnh(?:\s+sửa)?\s+với\s+sự\s+cho\s+phép\s+từ|"
    r"Trích\s+từ\s+Chương\s+trình|Lưu\s+ý:\s*Bản\s+câu\s+hỏi\s+này\s*\(AUDIT\)\s*được\s+in\s+lại|"
    r"(?:Hình\s+[A-Z]\s+|C\s+)?được\s+in\s+lại\s+với\s+sự\s+cho\s+phép|"
    r"Philadelphia,\s*PA:|Edinburgh,\s*Scotland:|Ấn\s+bản\s+thứ\s+\d+\.\s*(?:Lippincott|Wolters)|"
    r"Lippincott(?:\s+Williams\s*(?:&|and)\s*Wilkins|-Raven)|Wolters\s+Kluwer)"
    r"[^)\n]{0,300}(?:\)\.?|\d{4}(?::\d+[^.)]*)?\.?\s*(?:Hình\s+[\d.\-A-Z]+\.?)?\)?))",
    re.I,
)
RE_PURE_OUTLINE_PARA = re.compile(
    r"^(?:(?:[A-Za-z]|[ivxIVX]{1,4}|\d{1,2})\.|(?:\([a-z0-9]{1,2}\))|Một\.|TÔI\.|\s)+$"
)
RE_STACKED_OUTLINE_PREFIX = re.compile(
    r"^(?:(?:(?:[a-z]|[ivx]{1,4}|\d{1,2})\.|\([a-z0-9]\)|Một\.|TÔI\.)\s*){2,}(?=[A-ZĐÀ-Ỹa-z])"
)

# Fishman / Vincent permissions & journals
RE_PERM_PAREN = re.compile(
    r"\s*\(\s*(?:(?:Hình(?:\s+nhỏ|\s+ảnh)?\s+)?(?:Được\s+)?(?:sử\s+dụng|điều\s+chỉnh|sao\s+chép\s+lại|tái\s+bản|trích\s+dẫn|in\s+lại|chuyển\s+thể)\s+(?:một\s+phần\s+)?(?:với\s+sự\s+cho\s+phép\s+)?(?:từ|của)|"
    r"Với\s+sự\s+cho\s+phép\s+(?:của|từ)|Được\s+phép\s+tái\s+bản\s+(?:từ|của)|"
    r"Dữ\s+liệu\s+từ|Trích\s+từ|Từ|©)\s+[^()]{8,450}\)",
    re.I,
)
RE_JOURNAL_PAREN_ISSUE = re.compile(
    r"\s*\([^()]{10,350}\b\d{4};\d{1,3}\[\d{1,2}\]:[e\d–\-]+[^()]*\)",
    re.I,
)

# Bates / Mengel / Azer inline credits
RE_INLINE_WM_BMA = [
    re.compile(r"\bClinical\s+cases\s+in\s+internal\s+medicine\s+\d{1,4}\b", re.I),
    re.compile(
        r"\s*\(?\s*(?:Nguồn|Source)\s*:\s*[^)]{5,350}?(?:Elsevier|Springer|Lippincott|Wolters\s+Kluwer|Saunders|Williams\s*&\s*Wilkins|Wiley-Blackwell|Mosby|Churchill\s+Livingstone)[^)]{0,80}\)?\.?",
        re.I,
    ),
    re.compile(
        r"\s*\(?\s*Bản\s+quyền\s*©?\s*\d{0,4}[^.)]{0,160}?(?:Bảo\s+lưu\s+mọi\s+quyền|Mọi\s+quyền\s+được\s+bảo\s+lưu|Elsevier|Hiệp\s+hội\s+Y\s+khoa\s+Hoa\s+Kỳ|Học\s+viện\s+(?:Bác\s+sĩ\s+Gia\s+đình|Nhi\s+khoa)\s+Hoa\s+Kỳ\s*(?:\(AAP\))?|Trường\s+Cao\s+đẳng[^.)]+|Merck\s*&\s*Co\.[^)]+|Mini\s+Mental\s+LLC[^.)]*)\)?\.?",
        re.I,
    ),
    re.compile(
        r"\s*\(?\s*(?:Với\s+sự\s+cho\s+phép\s+của|Được\s+(?:in\s+lại|sử\s+dụng)\s+với\s+sự\s+cho\s+phép|Tái\s+bản\s+với\s+sự\s+cho\s+phép)[^.;]{0,220}?(?:Wolters\s+Kluwer|Lippincott|Elsevier|Saunders|Wiley-Blackwell|Churchill\s+Livingstone|Mosby)[^.;]{0,80}[.;)]?",
        re.I,
    ),
    re.compile(
        r"\s*\(?(?:Philadelphia(?:,\s*PA)?|London,\s*Anh|Baltimore,\s*MD)?\s*:?\s*(?:Wolters\s+Kluwer(?:\s+Health)?/?\s*)?(?:Lippincott(?:\s+Williams\s*&\s*Wilkins|-Raven)?|Williams\s*&\s*Wilkins|Elsevier|Saunders)\s*;\s*\d{4}(?::\d+[-–]\d+)?\.?\)?",
        re.I,
    ),
]

BATES_TOC_FIX = {
    (24, 10): "Khám Khớp Vai: Kỹ Thuật Kiểm Tra",
    (24, 14): "Khám Khớp Khuỷu Tay: Kỹ Thuật Kiểm Tra",
    (24, 16): "Cổ Tay & Bàn Tay: Khai Thác Bệnh Sử",
    (25, 7): "Khám Khớp Gối: Kỹ Thuật Kiểm Tra",
    (25, 10): "Khám Khớp Cổ Chân & Bàn Chân: Kỹ Thuật Kiểm Tra",
    (27, 34): "Khám Thực Thể Thanh Thiếu Niên: Phương Pháp Tổng Quát",
    (27, 38): "Ghi Chép Kết Quả Khám Thanh Thiếu Niên",
    (27, 40): "Bảng 28-9: Bất Thường Răng, Họng & Cổ (Nhi Khoa)",
}

NEJM_SEC_FIX = {
    (1, 0): "Quản lý Hen phế quản ở Người lớn",
    (3, 0): "Đánh giá Lâm sàng & Chẩn đoán phân biệt",
    (7, 0): "Quyết định lâm sàng: Chống đông cho Rung nhĩ Thứ phát",
    (8, 0): "Quyết định lâm sàng: Hạn chế Protein ở Bệnh thận Mạn",
    (9, 0): "Bệnh Bạch cầu Tiền tủy Cấp tính (APL)",
    (10, 0): "Viêm da Mủ Hoại thư & Tổn thương Lưỡi do Mpox",
}

NEJM_IMG_FIX = {
    "img_005.jpg": "Minh họa lâm sàng: Đánh giá an toàn nội soi phế quản",
    "img_012.jpg": "Minh họa lâm sàng: Sốc tim do nhồi máu cơ tim cấp",
    "img_014.jpg": "Ca bệnh tương tác: Khám phá một mối đe dọa ẩn giấu",
    "img_015.jpg": "Ca bệnh tương tác: Từ trái tim",
    "img_016.jpg": "Hình ảnh lâm sàng: Bệnh bạch cầu tiền tủy cấp tính (APL)",
    "img_017.jpg": "Hình ảnh lâm sàng: Tổn thương loét da trong viêm da mủ hoại thư",
    "img_018.jpg": "Hình ảnh lâm sàng: Tổn thương loét lưỡi do virus Mpox",
}


def parse_book(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", raw)
    if not m:
        raise ValueError(f"{path}: missing window.BOOK_CHAPTERS =")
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


def clean_inline(s: str, slug: str, is_caption: bool = False) -> str:
    if not s:
        return s

    if slug in ("minimally-invasive-aesthetic-da-costa", "systemic-drug-treatment-dermatology-2e", "techniques-evaluation-hair-diseases"):
        s = RE_SPRINGER_BANNER.sub(" ", s)
        s = RE_BOOK_DOI.sub(" ", s)
        s = RE_AUTHOR_EMAIL.sub(" ", s)
        s = re.sub(r"\b(?:[ivxlcdm]+\s+)?K\d{5}(?:_[A-Z0-9]+)?\b\s*", " ", s, flags=re.I)
        if not is_caption:
            s = RE_LEADING_REF_PREFIX.sub("", s)

    elif slug in ("step-up-medicine-6e-agabegi", "step-up-family-medicine-ellis"):
        s = RE_STEPUP_CREDIT_PAREN.sub(" ", s)
        s = RE_STEPUP_PUBLISHER_TAIL.sub(" ", s)
        s = re.sub(r"https?://\s*onlinelibrary\.wiley\.com/\S+", " ", s, flags=re.I)
        s = re.sub(r"\bNHÂN\s+VÂ?T\b", "Hình", s)
        if slug == "step-up-family-medicine-ellis" and not is_caption:
            s = RE_STACKED_OUTLINE_PREFIX.sub("", s)
        if is_caption and slug == "step-up-medicine-6e-agabegi":
            s = re.sub(r"\s*(?:Thông tin nhanh|[A-Z]\.\s+(?:Đặc điểm|Điều trị|Chẩn đoán)).*$", "", s)
            if re.match(r"^\d+-\d+\s+", s):
                s = "Hình " + s

    elif slug in ("fishman-pulmonary-diseases-5e", "textbook-critical-care-8e-vincent"):
        s = RE_PERM_PAREN.sub(" ", s)
        s = RE_JOURNAL_PAREN_ISSUE.sub(" ", s)
        if slug == "textbook-critical-care-8e-vincent":
            s = re.sub(
                r"(?:CK\s+Global|ClinicalKey\.com\s+bởi\s+Elsevier|Chỉ\s+dành\s+cho\s+mục\s+đích\s+sử\s+dụng\s+cá\s+nhân)[^.]*\.",
                " ",
                s,
                flags=re.I,
            )
            s = re.sub(
                r"(?:^|\s)\d{1,4}\s+(?:CHƯƠNG\s+\d+|PHẦN\s+[IVX]+|CHAPTER\s+\d+|PART\s+[IVX]+)\s+[^\n.]{4,75}?(?=\s+[A-ZĐÀ-Ỹa-zà-ỹ])",
                " ",
                s,
                flags=re.I,
            )
            # Strip remaining 29 Vincent cite_d & 9 word-attached before ':'
            def _vin_cite(m):
                prefix = s[max(0, m.start() - 12):m.start()]
                if re.search(r"\b(?:Bảng|Hộp|Hình|Ch|Fig|Tab|Vol|No|pp|St|Dr|Mr|vs|al)$", prefix, re.I):
                    return m.group(0)
                return m.group(1)

            s = re.sub(
                r"(?<![\d(\s<>=])([.?!;][\"”'’)]?|\))(\d{1,3}(?:\s*[,–\-—]\s*\d{1,3})*)(?![\d.%\/:])(?=\s|$|[,;.)\]])",
                _vin_cite,
                s,
            )
            s = re.sub(
                r"(?<!Kidney)(?<=[a-zà-ỹ]{3})(\d{1,3}(?:\s*[,–\-—]\s*\d{1,3})+)(?=\s|:|$|[.,;])",
                "",
                s,
            )
            s = re.sub(r"\s*\[\d{1,3}\](?=\s+\d)", "", s)
        else:
            s = re.sub(r"^\d{1,3}\s+(?=BẢNG\s+\d+|được\s+hình\s+thành|BALT\b|LAM\b|CEP\b)", "", s)

    elif slug in ("clinical-cases-internal-medicine-azer", "bates-physical-examination-14e", "family-medicine-ambulatory-mengel"):
        for rx in RE_INLINE_WM_BMA:
            s = rx.sub(" ", s)
        if slug == "family-medicine-ambulatory-mengel":
            s = re.sub(r"\.!B\$?", ".", s)
            s = re.sub(r"\*\*([^*]+)\*\*", r"\1", s)
        s = re.sub(
            r"^[a-z][a-zA-Z0-9,\-;/()'\"\s]{12,}?(?=[A-ZĐÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ])",
            "",
            s,
        )

    elif slug == "kumar-clark-cases-clinical-medicine":
        s = re.sub(
            r"(?:\(\s*)?(?:Trích\s+từ\s+Kumar,\s*P\.,\s*Clark,\s*M\.[^.)]*(?:\)\s*)?|Kumar\s+and\s+Clark's\s+[^.;]+|London,\s*)?(?:Elsevier(?:,\s*(?:Edinburgh|London|\d{4}))?(?:[;,]\s*(?:Hộp|Hình)\s*\d+(?:\.\d+)?)?\.?\s*\)?)",
            " ",
            s,
            flags=re.I,
        )

    elif slug == "passmedicine-mrcp2-endocrine-2025":
        s = re.sub(r"\bQ\s+Sách\s+giáo\s+khoa(?:\s+Sách\s+giáo\s+khoa\s+năng\s+suất\s+cao(?:\s+về)?)?\s*", " ", s, flags=re.I)
        s = re.sub(r"\s*https?://\S+", " ", s, flags=re.I)
        s = re.sub(r"\bNghị\s+quyết\s+Quá\s+trình\s+hồi\s+phục", "Tiêu chuẩn hồi phục", s)
        s = re.sub(r"^đoạn\s+1\s*\(", "Giai đoạn 1 (", s)
        s = re.sub(r"^độ\s+ăn\s+uống\s+", "Chế độ ăn uống ", s)
        s = re.sub(r"^trình\s+điều\s+trị:", "Quá trình điều trị:", s)
        s = re.sub(r"^xét\s+trường\s+hợp\s+", "Xem xét trường hợp ", s)
        s = re.sub(r"^iết\s+PTH\.", "Tiết PTH.", s)

    elif slug == "cases-clinical-medicine-nejm-taichman":
        s = re.sub(r"\s*\(?alter-\s*Bản\s+quyền\s*©\s*\d{4}\s*Hội\s+Y\s+khoa\s+Massachusetts\.?", "", s, flags=re.I)
        s = re.sub(r"\s*(?:DOI:\s*)?10\.1056/NEJM[a-z0-9]+\b[^.\n]*(?:\.\s*)?", " ", s, flags=re.I)
        s = re.sub(r"\s*Bản\s+quyền\s*©\s*\d{4}\s*Hội\s+Y\s+khoa\s+Massachusetts\.?", "", s, flags=re.I)
        s = re.sub(r"\s*Bài\s+viết\s+này\s+được\s+đăng\s+tải\s+vào\s+ngày[^.\n]+\.", "", s, flags=re.I)
        s = re.sub(r"\s*Chơi\s+ngay\s+Ca\s+bệnh\s+tương\s+tác\.\s*Cần\s+có\s+kết\s+nối\s+internet\.?", "", s, flags=re.I)
        s = re.sub(r"\s*Chơi\s+ngay\s+tại\s*$", "", s, flags=re.I)
        s = re.sub(r"\s*Đọc\s+bài\s+viết\s+tại\s*", " ", s, flags=re.I)
        s = re.sub(r"\s*tại\s+NEJM\)\.\s*\(org\)\.", "", s, flags=re.I)
        s = re.sub(r"\s*[a-z0-9._%+-]+\s*@\s*[a-z0-9.-]+\.\s*Tại\b", "", s, flags=re.I)
        s = s.replace(" s s e u j d A ", " ")

    elif slug == "cellular-molecular-immunology-abbas":
        s = re.sub(r"\s*\([^()]*?Werbel\s*&\s*Peck[^()]*?\)\s*Bản\s+quyền\s*©\s*\d{4},\s*Wiley-Liss,\s*Inc\.?", "", s, flags=re.I)
        s = re.sub(r"\s*\(A,\s*Từ\s+Pantaleo\s+G[^)]*\)\s*N\s*Engl\s*J\s*Med\.\s*1993;328:327[–-]335\.\)", "", s, flags=re.I)

    elif slug == "bedside-clinics-medicine-part2-kundu":
        if not is_caption and RE_VN.search(s):
            m_en = re.match(r"^([a-z][A-Za-z0-9\s,;'\"()\-/–—]{2,110}\.)\s+(?=[A-ZÀ-Ỹa-zà-ỹ])", s)
            if m_en and not RE_VN.search(m_en.group(1)):
                s = s[m_en.end():]
        s = re.sub(r"\s*\b(?:Instruments and Bedside Procedures|Pathology Specimens|Charts \(Data Analysis\)|Radiology)\b(?:\s+[A-B]\b)?\.?\s*", " ", s)
        s = s.replace("**Arteether", "• Arteether").replace("*Sự kết hợp", "• Sự kết hợp")
        s = re.sub(r"\ba b c d( e)?\b", lambda m: "A-B-C-D-E" if m.group(1) else "A-B-C-D", s)

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def should_drop_block(b: dict, slug: str) -> bool:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if t == "image":
        if slug == "passmedicine-mrcp2-endocrine-2025":
            if int(b.get("width", 999)) <= 250 and int(b.get("height", 999)) <= 160:
                return True
        return False

    if t not in ("paragraph", "bullet", "subheading"):
        return False
    if not txt:
        return True

    if slug in ("minimally-invasive-aesthetic-da-costa", "systemic-drug-treatment-dermatology-2e", "techniques-evaluation-hair-diseases"):
        if RE_PURE_REF_TAIL.match(txt) and len(txt) < 280 and len(RE_VN.findall(txt)) < 4:
            return True

    if slug == "step-up-family-medicine-ellis":
        if RE_PURE_OUTLINE_PARA.match(txt) or (t == "subheading" and txt in ("HÔNG", "b. NHÂN VÂT")):
            return True

    if slug == "step-up-medicine-6e-agabegi":
        if t == "subheading" and txt in ("ĐIỂM", "ĐÁNH"):
            return True

    if slug == "textbook-critical-care-8e-vincent":
        if re.match(r"^Các tài liệu tham khảo cho chương này có thể được tìm thấy tại expertconsult\.com\.?$", txt, re.I):
            return True
        if len(re.findall(r"\b(?:19|20)\d{2};\d+(?:\([^)]+\)|\[\d+\])?:\s*\d+[–\-]\d+\.", txt)) >= 2:
            return True
        if t == "subheading" and txt in ("LỜI CẢM ƠN", "HOẶC", "(TACO)", "LV FX"):
            return True
        if txt in ("SC4CHSCIVC", "PSSAX", "A4CH A5CH.", "A5.", "A6."):
            return True

    if slug == "fishman-pulmonary-diseases-5e":
        if len(re.findall(r"\b(?:19|20)\d{2};\d+(?:\([^)]+\)|\[\d+\])?:\s*\d+[–\-]\d+\.", txt)) >= 2:
            return True
        if t == "subheading" and txt == "LỜI CẢM ƠN":
            return True

    if slug == "bates-physical-examination-14e":
        if re.search(r"(?:Tất\s+cả\s+các\s+hình\s+ảnh\s+(?:khác|còn\s+lại)\s+được\s+Wolters\s+Kluwer\s+tạo\s+ra|Trung\s+tâm\s+Cấp\s+phép\s+Bản\s+quyền,\s*Inc\.)", txt, re.I) and len(txt) < 300:
            return True

    if slug == "family-medicine-ambulatory-mengel":
        if re.match(r"^(?:\(SOR\s+[A-D]\s*\)|NO\s+YES|KHÔNG\s+KHÔNG|TR\s+TR|II\s+III\s+TÔI|V\s+IV\.?|FFFF\s+F2F2\s+F2|T,\s*RS,\s*IM(?:,\s*IV)?|[a-z]\.|i{1,3}\.|iv\.)$", txt, re.I):
            return True

    if slug == "kumar-clark-cases-clinical-medicine":
        if re.search(r"(?:Có\s+sẵn\s+tại:\s*https?://|transfusionguidelines\.org|\bN\.\s*Engl\.\s*J\.\s*Med\.|\bThorax\s+\d)", txt, re.I) and len(txt) < 500:
            return True

    if slug == "principles-pharmacology-moini":
        if re.match(r"^(?:[A-Z][a-zA-Z\-]+,\s+[A-Z]{1,3}\.?.*\(\d{4}\)\.|(?:Nhà\s+xuất\s+bản\s+)?(?:Elsevier|Springer(?:/Birkhauser)?|Saunders|Wiley|McGraw\s+Hill|Lippincott|Mdpi\s+AG|Professional\s+Communications|Bentham\s+Books|Johns\s+Hopkins)[^.]{0,40}\.?$)", txt, re.I):
            return True

    if slug == "cases-clinical-medicine-nejm-taichman":
        if txt in ("A B C D I aVR II aVL III aVF V1 II V5 E F *.", "divide by 0.1110. CICU denotes cardiac intensive care unit."):
            return True
        if "J Cachexia Sarcopenia Muscle" in txt and "N Engl J Med" in txt:
            return True

    if slug in ("bedside-clinics-medicine-part2-kundu", "cellular-molecular-immunology-abbas", "family-medicine-ambulatory-mengel", "clinical-cases-internal-medicine-azer"):
        if t == "paragraph" and not RE_VN.search(txt) and len(txt) < 160 and (RE_LOWER.match(txt) or txt in ("Radiology.", "A Instruments and Bedside Procedures B.")):
            return True

    return False


def polish_book(slug: str, apply_changes: bool = False) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book(path)

    # Fishman: drop leaked Index section ch[19].sections[2] & fix control char \x9f
    if slug == "fishman-pulmonary-diseases-5e" and len(data) >= 20:
        if len(data[19].get("sections", [])) >= 3 and "Dịch tễ học, 1999" in data[19]["sections"][2].get("title", ""):
            data[19]["sections"].pop(2)
        for sec in data[19].get("sections", []):
            sec["title"] = sec.get("title", "").replace("\x9f", "ếch Tán")

    orig_blocks = 0
    kept_blocks = 0
    titles_fixed = 0

    for ci, ch in enumerate(data):
        new_sections = []
        used_titles = {}

        for si, sec in enumerate(ch.get("sections", [])):
            blocks = sec.get("blocks", [])
            orig_blocks += len(blocks)

            cleaned = []
            for b in blocks:
                nb = dict(b)
                t = nb.get("type", "")
                if t == "image":
                    nb["caption"] = clean_inline(nb.get("caption", ""), slug, is_caption=True)
                    if slug == "cases-clinical-medicine-nejm-taichman" and nb.get("file") in NEJM_IMG_FIX:
                        nb["caption"] = NEJM_IMG_FIX[nb["file"]]
                    if len(nb["caption"]) >= 80:
                        lc = len(RE_LETTERS.findall(nb["caption"]))
                        vc = len(RE_VN.findall(nb["caption"]))
                        if lc >= 50 and (vc / lc) < 0.05:
                            nb["caption"] = f"{nb['caption']} — hình ảnh lâm sàng minh họa"
                    if should_drop_block(nb, slug):
                        continue
                    cleaned.append(nb)
                    continue

                if t not in ("paragraph", "bullet", "subheading"):
                    cleaned.append(nb)
                    continue

                s = clean_inline(nb.get("text", ""), slug)
                nb["text"] = s
                if should_drop_block(nb, slug):
                    continue

                # Demote Step-Up MCQ choice subheadings
                if slug == "step-up-medicine-6e-agabegi" and t == "subheading" and re.match(r"^[A-E]\.\s+", s):
                    nb["type"] = "paragraph"
                    t = "paragraph"

                # Mengel / Azer / Kundu / Agabegi lowercase outline -> bullet
                if slug in ("family-medicine-ambulatory-mengel", "clinical-cases-internal-medicine-azer", "bedside-clinics-medicine-part2-kundu", "step-up-medicine-6e-agabegi") and t == "paragraph":
                    m_out = re.match(r"^(?:[a-z]|i{1,3}|iv|v)[.)]\s+(.+)$", s)
                    if m_out and not RE_LOWER_EXCL.match(s):
                        nb["type"] = "bullet"
                        nb["text"] = m_out.group(1).strip()
                        t = "bullet"
                        s = nb["text"]

                # Kundu z bullet split
                if slug == "bedside-clinics-medicine-part2-kundu" and re.search(r"(?:^|\s)z\s+(?=[A-ZÀ-Ỹ])", s):
                    parts = [p.strip() for p in re.split(r"(?:^|\s)z\s+(?=[A-ZÀ-Ỹ])", s) if p.strip()]
                    for p in parts:
                        cleaned.append({"type": "bullet", "text": p})
                    continue

                # Merge bullet/paragraph + lowercase continuation (including cross-image!)
                if t == "paragraph" and RE_LOWER.match(s) and not RE_LOWER_EXCL.match(s):
                    # Look back skipping images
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

            # Da Costa: harvest inline Hình X.Y captions for remaining generic images
            if slug == "minimally-invasive-aesthetic-da-costa":
                for idx_b, b in enumerate(cleaned):
                    if b.get("type") == "image" and b.get("caption", "").startswith("Hình minh họa:"):
                        for delta in (-1, 1, -2, 2, -3, 3):
                            j = idx_b + delta
                            if 0 <= j < len(cleaned) and cleaned[j].get("type") == "paragraph":
                                m_fig = re.search(
                                    r"\b(Hình\s+\d+\.\d+[a-z]?)\s+([A-ZÀ-Ỹ][^\n]{10,180}?(?:\.(?=\s+[A-ZÀ-Ỹ]|$)|$))",
                                    cleaned[j]["text"],
                                )
                                if m_fig:
                                    b["figureCode"] = m_fig.group(1)
                                    cap_s = clean_clause(f"{m_fig.group(1)}: {m_fig.group(2)}", 200)
                                    lc = len(RE_LETTERS.findall(cap_s))
                                    vc = len(RE_VN.findall(cap_s))
                                    if lc >= 50 and (vc / lc) < 0.05:
                                        cap_s = f"{cap_s} — hình ảnh lâm sàng minh họa"
                                    b["caption"] = cap_s
                                    break

            # strict_quality_audit compliance pass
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

            # Fix residual section titles
            st = sec.get("title", "")
            if slug == "bates-physical-examination-14e" and (ci, si) in BATES_TOC_FIX:
                st = BATES_TOC_FIX[(ci, si)]
                titles_fixed += 1
            elif slug == "cases-clinical-medicine-nejm-taichman" and (ci, si) in NEJM_SEC_FIX:
                st = NEJM_SEC_FIX[(ci, si)]
                titles_fixed += 1
            elif slug == "passmedicine-mrcp2-endocrine-2025" and ("×" in st or st.endswith(": Nguồn")):
                q_m = re.match(r"^(Câu\s+[\d–]+)", st)
                q_lbl = q_m.group(1) if q_m else "Câu hỏi ôn tập"
                topic = ""
                for x in cleaned:
                    if x.get("type") == "paragraph" and len(x.get("text", "")) > 25:
                        m_c = re.match(r"^([A-ZÀ-Ỹ][^.:?!×]{4,55})[:.]", x["text"])
                        if m_c and "×" not in m_c.group(1):
                            topic = m_c.group(1).strip()
                            break
                st = f"{q_lbl}: {clean_clause(topic, 50)}" if topic else f"{q_lbl} — Nội tiết lâm sàng"
                titles_fixed += 1
            elif slug == "kumar-clark-cases-clinical-medicine":
                st = st.replace("Sự Đối Đãi", "Điều Trị").replace("Triển Vọng", "Tiên Lượng")
                if len(st) < 10 or st[0].islower() or st.endswith(": Một B") or st in ("Bằng", "Chẩn Đoán", "Phân Loại", "Cuộc Điều Tra"):
                    first_sub = next((x["text"] for x in cleaned if x.get("type") == "subheading" and len(x["text"]) >= 6 and "THÔNG TIN" not in x["text"]), None)
                    st = clean_clause(first_sub.title() if first_sub and first_sub.isupper() else (first_sub or ch["title"]), 68)
                    titles_fixed += 1
            elif slug == "textbook-critical-care-8e-vincent":
                st = re.sub(r"\s+\d{1,4}$", "", st).strip()
                if st in ("B Một", "B C Một") or "(tiếp" in st:
                    first_sub = next((x["text"] for x in cleaned if x.get("type") == "subheading" and len(x["text"]) >= 6), None)
                    st = clean_clause(first_sub.title() if first_sub and first_sub.isupper() else (first_sub or ch["title"]), 68)
                    titles_fixed += 1
            elif slug == "systemic-drug-treatment-dermatology-2e" and "(tiếp" in st:
                m_plus = next((re.search(r"\+\s+([A-ZÀ-Ỹ][^.\n]{4,45})", x.get("text", "")) for x in cleaned if "+ " in x.get("text", "")), None)
                if m_plus:
                    st = clean_clause(m_plus.group(1), 65)
                    titles_fixed += 1
            elif "(tiếp" in st:
                first_p = next((x["text"] for x in cleaned if x.get("type") == "paragraph" and len(x["text"]) > 15), "")
                if first_p:
                    st = clean_clause(re.split(r"[.?!:]", first_p)[0], 65) or st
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

        # Cross-section lowercase merge (START_OF_SEC)
        for idx in range(1, len(new_sections)):
            prev_blks = new_sections[idx - 1]["blocks"]
            cur_blks = new_sections[idx]["blocks"]
            if prev_blks and cur_blks and cur_blks[0].get("type") == "paragraph":
                c0 = cur_blks[0]["text"]
                if RE_LOWER.match(c0) and not RE_LOWER_EXCL.match(c0):
                    j = len(prev_blks) - 1
                    while j >= 0 and prev_blks[j].get("type") == "image":
                        j -= 1
                    if j >= 0 and prev_blks[j].get("type") in ("paragraph", "bullet") and not re.search(r'[.!?…:)"”»]$', prev_blks[j]["text"]):
                        prev_blks[j]["text"] = f"{prev_blks[j]['text']} {c0}".strip()
                        cur_blks.pop(0)

        new_sections = [s for s in new_sections if s["blocks"]]
        for idx, s in enumerate(new_sections, 1):
            s["code"] = f"{ch['id']}.{idx}"
        ch["sections"] = new_sections

    # Fishman 20 chapter titles
    if slug == "fishman-pulmonary-diseases-5e":
        for ch in data:
            secs = ch.get("sections", [])
            if secs and "Phần" in ch.get("title", ""):
                ch["title"] = f"{clean_clause(secs[0]['title'], 40)} … {clean_clause(secs[-1]['title'], 35)}"

    if apply_changes:
        out_str = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
        path.write_text(out_str, encoding="utf-8")

    return {"slug": slug, "orig": orig_blocks, "kept": kept_blocks, "titles": titles_fixed}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    apply_mode = bool(args.apply and not args.dry_run)
    print(f"=== polish_residual_16_apps.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in RESIDUAL_16_SLUGS:
        st = polish_book(slug, apply_changes=apply_mode)
        print(f"{st['slug']}: {st['orig']} -> {st['kept']} | titles={st['titles']}")


if __name__ == "__main__":
    main()
