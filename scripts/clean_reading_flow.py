#!/usr/bin/env python3
"""
Clean reading-flow content disruptions across 23 recently deployed Vietnamese study apps.
Only modifies public/apps/<slug>/data/book_content.js (never touches images, MCQs, slides, etc.).
Supports --dry-run, --apply, and --audit.
"""

import argparse
import json
import re
from collections import Counter
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

TARGET_SLUGS = [
    # Dec 30 batch (12 apps)
    "cases-clinical-medicine-nejm-taichman",
    "bates-physical-examination-14e",
    "bedside-clinics-medicine-part2-kundu",
    "cellular-molecular-immunology-abbas",
    "classification-drugs-pharmacology-udaykumar",
    "family-medicine-ambulatory-mengel",
    "focused-history-taking-osce-mccollum",
    "kumar-clark-cases-clinical-medicine",
    "principles-pharmacology-moini",
    "step-up-family-medicine-ellis",
    "step-up-medicine-6e-agabegi",
    "textbook-critical-care-8e-vincent",
    # Dec 28-29 batch (11 apps)
    "fishman-pulmonary-diseases-5e",
    "minimally-invasive-aesthetic-da-costa",
    "passmedicine-mrcp2-endocrine-2025",
    "dermatoscopy-clinical-practice-2e-micali",
    "clinical-cases-internal-medicine-azer",
    "dermoscopy-hair-nails-2e-tosti",
    "alopecias-diagnosis-treatments-bouhanna",
    "hair-loss-principles-shapiro",
    "systemic-drug-treatment-dermatology-2e",
    "techniques-evaluation-hair-diseases",
    "browns-skin-minor-surgery-5e",
]

# ---------------------------------------------------------------------------
# Regex definitions
# ---------------------------------------------------------------------------
RE_REF_HEADER = re.compile(
    r"^\s*(?:TÀI\s+LIỆU\s+THAM\s+KHẢO(?:\s+CÓ\s+CHÚ\s+THÍCH)?|"
    r"CÁC\s+TÀI\s+LIỆU\s+ĐỌC\s+CHỌN\s+LỌC|"
    r"TÀI\s+LIỆU\s+ĐỌC\s+THÊM|ĐỌC\s+THÊM|THAM\s+KHẢO|"
    r"SELECTED\s+READINGS?|ANNOTATED\s+REFERENCES?|REFERENCES?|"
    r"BIBLIOGRAPHY|SUGGESTED\s+READINGS?|FURTHER\s+READING)\s*[:：]?\s*$",
    re.IGNORECASE,
)

RE_BIB_CITATION = re.compile(
    r"(?:^\d+\.\s+[A-Z][a-zA-Z\-]+,\s*[A-Z]{1,3}[.,].*(?:\(\d{4}\)|;\s*\d+:\d+)|"
    r"^[A-Z][a-zA-Z\-]+\s+[A-Z]{1,3},\s+[A-Z][a-zA-Z\-]+\s+[A-Z]{1,3}.*\b\d{4};\d+:\d+|"
    r"\b(?:PMID|doi:\s*10\.|et\s+al\.\s+\d{4};)\b)",
)

RE_AFFILIATION = re.compile(
    r"^(?:Đến\s+từ|Từ)\s+(?:Khoa|Bộ\s+môn|Viện|Trường|Bệnh\s+viện|Trung\s+tâm)\b|"
    r"Có\s+thể\s+liên\s+hệ\s+với\s+(?:Tiến\s+sĩ|Bác\s+sĩ|GS\.|TS\.|BS\.)",
    re.IGNORECASE,
)

RE_STANDALONE_COPYRIGHT = re.compile(
    r"^(?:Bản\s+quyền\s*©|Copyright\s*©|All\s+rights\s+reserved|"
    r"©\s*\d{4}\s+Hội\s+Y\s+khoa|Tái\s+bản\s+với\s+sự\s+cho\s+phép|"
    r"Được\s+in\s+lại\s+với\s+sự\s+cho\s+phép|"
    r"Downloaded\s+from|TẢI\s+XUỐNG\s+TỪ)",
    re.IGNORECASE,
)

RE_NEJM_STANDALONE = re.compile(r"^N\s*Engl\s*J\s*Med\s+\d{4}\s*;\s*\d+", re.IGNORECASE)

RE_KNOWN_RUNNING_HEADER = re.compile(
    r"^(?:\d{1,4}\s+Y\s+HỌC\s+GIA\s+ĐÌNH\.?|"
    r"\d{1,3}:\s+[A-ZĐÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ\s&/\-–,]+\s+\d{1,4}|"
    r"\d{1,4}\s+(?:Dược\s+lý\s+đại\s+cương|Phân\s+loại\s+thuốc\s+trong\s+dược\s+lý\s+học|Hệ\s+thần\s+kinh\s+tự\s+chủ|Dược\s+động\s+học|Dược\s+lực\s+học)\.?|"
    r"\d{1,4}\s+[^\d]{5,40}\s+\d{1,4}\s+[^\d]{5,40}\s+\d{1,4})$",
    re.IGNORECASE,
)

RE_GARBAGE_SUBHEADING = re.compile(
    r"^(?:KHÔNG|CÓ|HÌNH|NHÂN\s+VÂ?T(?:\s+\d+[\-–.]\d+)?|\d+\s+CHƯƠNG|"
    r"[a-z]\.\s+BẢNG\s+\d+[\-–]\d+|V\d\s+V\d.*)$",
    re.IGNORECASE,
)

RE_VN_DIACRITIC = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")

RE_REAL_HEADING_PREFIX = re.compile(
    r"^(?:Chương|Phần|Mục|Bài|Bảng|Hình|Hộp|Ca\s+bệnh|Bước|Đơn\s+vị|Tóm\s+tắt|Kết\s+luận|Giới\s+thiệu)\b",
    re.IGNORECASE,
)

# Inline surgical regexes
RE_NEJM_GLUED_PREFIX = re.compile(
    r"^(?:N\s*Engl\s*J\s*Med\s+\d{4}[^.]*\.?\s*)?"
    r"(?:DOI:\s*10\.\d+/[^\s]+\s*)?"
    r"(?:Bản\s+quyền\s*©\s*\d{4}\s*Hội\s+Y\s+khoa\s+Massachusetts\.?\s*)?"
    r"(?:CME\s+Đọc\s+bài\s+viết\s+tại\s*(?:trên|NEJM\.org)?\s*)?",
    re.IGNORECASE,
)

RE_NEJM_RUNNING_PREFIX = re.compile(
    r"^(?:Giải\s+quyết\s+vấn\s+đề\s+lâm\s+sàng|Thực\s+hành\s+lâm\s+sàng|"
    r"Hồ\s+sơ\s+bệnh\s+án\s+của\s+Bệnh\s+viện\s+Đa\s+khoa\s+Massachusetts|"
    r"Tạp\s+chí\s+Y\s+học\s+New\s+England|"
    r"Hội\s+chứng\s+tiết\s+hormone\s+chống\s+bài\s+niệu\s+không\s+phù\s+hợp\s*\(SIAD\)|"
    r"Bệnh\s+hen\s+suyễn\s+ở\s+người\s+lớn)\s+(?=[A-ZĐÀÁẢÃẠ(])",
)

RE_INLINE_COPYRIGHT_PAREN = re.compile(
    r"\(\s*(?:Tái\s+bản|Trích\s+từ|Hình\s*[A-Z]?\s*được\s+in\s+lại|Reprinted|Reproduced|Adapted|Modified|From)\s+"
    r"[^()]{15,350}"
    r"(?:©|Elsevier|Lippincott|Wolters\s+Kluwer|McGraw|Springer|Wiley|Saunders|Circulation|NEJM|"
    r"Hội\s+Y\s+khoa|Hiệp\s+hội|Ấn\s+bản|Philadelphia|London|New\s+York)[^()]*\)",
    re.IGNORECASE,
)

RE_PASSMED_FOOTER = re.compile(
    r"(?:\s*(?:Điểm\s+số:\s*\d+%\s*(?:\d+\s*){1,6}-?\s*)?"
    r"Tất\s+cả\s+nội\s+dung\s+trên\s+trang\s+web\s+này\s+đều\s+thuộc\s+bản\s+quyền\s*©\s*\d{4}\s*của\s*Passmedicine\s+Limited\.?\s*"
    r"(?:Trở\s+lại\s+đầu\s+trang\.?)?|"
    r"\s*Q\s+Sách\s+giáo\s+khoa\s+Sách\s+giáo\s+khoa\s+năng\s+suất\s+cao\s+Sách\s+giáo\s+khoa\s+mở\s+rộng.*$)",
    re.IGNORECASE,
)

RE_TRAILING_PANEL_LETTERS = re.compile(r"(?<=[.!?])\s+(?:[A-F]\s+){1,4}[A-F]$")
RE_TRAILING_ORPHAN_NUM = re.compile(r"(?<=[.!?)\"”])\s+(\d{1,2}\.)$")

RE_POLLUTED_SEC_TITLE = re.compile(
    r"(?:Y\s+Học\s+Gia\s+Đình|:\s*\d{1,4}\s+|CHƯƠNG$|MỤC$|KHÔNG$|"
    r"Tài\s+Liệu\s+Tham\s+Khảo|Các\s+Tài\s+Liệu\s+Đọc|Nhân\s+V[aâ]t)",
    re.IGNORECASE,
)


def parse_book_content(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*(window\.BOOK_CHAPTERS\s*=\s*)", raw)
    if not m:
        raise ValueError(f"{path}: missing window.BOOK_CHAPTERS =")
    payload = raw[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def normalize_for_header_scan(txt: str) -> str | None:
    s = txt.strip()
    if not s or len(s) > 85:
        return None
    if RE_REAL_HEADING_PREFIX.match(s):
        return None
    # Do not confuse 4-digit years (1800-2099) in timelines with page numbers
    m1 = re.match(r"^(\d{1,4})\s+(.+)$", s)
    if m1:
        num = int(m1.group(1))
        if not (1800 <= num <= 2099):
            return f"# {m1.group(2).strip()}"
    m2 = re.match(r"^(.+?)\s+(\d{1,4})$", s)
    if m2:
        num = int(m2.group(2))
        if not (1800 <= num <= 2099):
            return f"{m2.group(1).strip()} #"
    return None


def detect_dynamic_running_headers(data: list) -> set[str]:
    counts = Counter()
    distinct_nums = {}
    for ch in data:
        for sec in ch.get("sections", []):
            for b in sec.get("blocks", []):
                if b.get("type") not in ("subheading", "paragraph"):
                    continue
                txt = b.get("text", "").strip()
                norm = normalize_for_header_scan(txt)
                if norm:
                    counts[norm] += 1
                    nums = tuple(re.findall(r"\b\d{1,4}\b", txt))
                    distinct_nums.setdefault(norm, set()).add(nums)
    return {
        norm
        for norm, cnt in counts.items()
        if cnt >= 3 and len(distinct_nums.get(norm, set())) >= 2
    }


def is_diagram_label_subheading(txt: str) -> bool:
    s = txt.strip()
    if len(s) > 50 or RE_VN_DIACRITIC.search(s):
        return False
    # Allow legitimate short medical English subheadings if they look like normal prose headings
    # Drop pure gene/marker/ECG-lead/number-range labels
    if re.search(r"(?:\b\d+[–-]\d+\b|/|CD\d|IL-\d|CTLA-\d|RAG\s*\d|Notch\s*\d|V\d\s+V\d|×)", s):
        return True
    if s in ("ITAM", "Adipose Or Muscle Tissue"):
        return True
    return False


def is_standalone_noise(b: dict, dynamic_headers: set[str], slug: str) -> bool:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if not txt:
        return True

    if t == "subheading":
        if RE_GARBAGE_SUBHEADING.match(txt):
            return True
        if is_diagram_label_subheading(txt):
            return True

    if t in ("subheading", "paragraph"):
        norm = normalize_for_header_scan(txt)
        if norm and norm in dynamic_headers:
            return True
        if RE_KNOWN_RUNNING_HEADER.match(txt):
            return True

    if t in ("paragraph", "bullet"):
        if RE_AFFILIATION.match(txt) and len(txt) < 1200:
            return True
        if RE_AFFILIATION.search(txt) and len(txt) < 420:
            return True
        if re.search(r"@[\w.\-]+\.\w+", txt) and len(txt) < 260 and ("Đọc bài viết" in txt or "MD" in txt or "Khoa" in txt or "Bệnh viện" in txt):
            return True
        if RE_STANDALONE_COPYRIGHT.match(txt) and len(txt) < 260:
            return True
        if ("DOI:" in txt or "Hội Y khoa Massachusetts" in txt) and len(txt) < 200:
            return True
        if RE_NEJM_STANDALONE.match(txt) and len(txt) < 240:
            return True
        if re.fullmatch(r"(?:\d{1,2}\.\s*|[A-F]\.\s*){3,}", txt):
            return True
        if RE_BIB_CITATION.search(txt) and len(txt) < 420:
            # Avoid dropping long clinical paragraphs that merely mention a PMID/DOI in passing
            if re.match(r"^(?:\d+\.\s+)?[A-Z][a-zA-Z\-]+", txt):
                return True
        # Drop leaked numbered journal citations (e.g. "22. Liamis G, Megapanou E... 2019;52:167-77.")
        if (
            re.match(r"^\d+\.\s+[A-Z][a-zA-Z\-]+\s+[A-Z]{1,3}[,.]", txt)
            and ("et al." in txt or re.search(r"\b\d{4};\d+:\d+", txt) or re.search(r"\(\d{4}\)", txt))
        ):
            return True
        if re.match(r"^\d{4};\d+(?:\([^)]+\))?:", txt):
            return True
        # Drop untranslated foreign/English blocks (< 5% Vietnamese diacritics when >= 150 chars, or < 2% when >= 80 chars)
        if len(txt) >= 80:
            letters = len(RE_LETTERS.findall(txt))
            vn = len(RE_VN_DIACRITIC.findall(txt))
            if letters >= 50 and ((vn / letters) < 0.02 or (len(txt) >= 150 and (vn / letters) < 0.05)):
                return True

    return False


def clean_inline_text(txt: str, slug: str, is_first_case_block: bool = False) -> str:
    s = txt
    # NEJM glued footer/copyright/CME prefix
    if "Engl J Med" in s or "Hội Y khoa Massachusetts" in s or "CME Đọc" in s:
        s = RE_NEJM_GLUED_PREFIX.sub("", s).strip()

    if slug == "cases-clinical-medicine-nejm-taichman":
        if not is_first_case_block:
            s = RE_NEJM_RUNNING_PREFIX.sub("", s).strip()
        else:
            s = re.sub(r"\s+and\s+Allan\s+C\.\s+Gelber,\s*M\.D\.?$", ".", s).strip()
        # Strip glued Renji / author-email + publish-date prefix
        s = re.sub(
            r"^.{0,220}@[\w.\-]+\.\w+\s+Bài\s+viết\s+này\s+được\s+đăng\s+tải\s+vào\s+ngày\s+[^.]+\.\s*",
            "",
            s,
            flags=re.IGNORECASE,
        ).strip()

    if slug == "family-medicine-ambulatory-mengel":
        s = re.sub(r"^\d{1,4}\s+Y\s+HỌC\s+GIA\s+ĐÌNH\s+", "", s).strip()

    # Inline parenthetical copyright/reprint notices
    s = RE_INLINE_COPYRIGHT_PAREN.sub("", s)

    # PassMedicine web UI footers/nav
    if slug == "passmedicine-mrcp2-endocrine-2025":
        s = RE_PASSMED_FOOTER.sub("", s)

    # Trailing stray figure panel letters like ". A C"
    s = RE_TRAILING_PANEL_LETTERS.sub("", s)

    # Mistranslated "NHÂN VÂT" / "NHÂN VẬT"
    s = re.sub(r"\bNHÂN\s+VÂ?T\s+(\d+)", r"Hình \1", s)

    # Clean whitespace & punctuation spacing
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def split_inline_bullets(b: dict) -> list[dict]:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if t not in ("paragraph", "bullet"):
        return [b]

    # Count bullet delimiters used outside parentheses
    markers = list(re.finditer(r"(?:^|\s)([•▪■●])\s+", txt))
    if not markers:
        return [b]

    # Only split if >= 2 markers OR block starts with ■/●/▪
    starts_with_marker = bool(re.match(r"^[•▪■●]\s+", txt))
    if len(markers) < 2 and not starts_with_marker:
        return [b]

    parts = re.split(r"(?:^|\s)[•▪■●]\s+", txt)
    lead = parts[0].strip()
    items = [p.strip() for p in parts[1:] if p.strip()]
    if not items:
        return [b]

    out = []
    if lead:
        if len(lead) < 45 and not re.search(r"[.!?…:]$", lead):
            lead += ":"
        out.append({"type": "paragraph", "text": lead})
    for it in items:
        out.append({"type": "bullet", "text": it})
    return out


def clean_book(slug: str, apply_changes: bool = False) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book_content(path)
    dynamic_headers = detect_dynamic_running_headers(data)

    orig_blocks = 0
    kept_blocks = 0
    dropped_refs = 0
    dropped_noise = 0
    split_bullets_cnt = 0
    merged_sents = 0
    fixed_sec_titles = 0

    for ch in data:
        in_refs = False
        new_sections = []

        for sec_idx, sec in enumerate(ch.get("sections", [])):
            blocks = sec.get("blocks", [])
            orig_blocks += len(blocks)

            cleaned_blocks = []
            removed_between = False

            for b_idx, b in enumerate(blocks):
                t = b.get("type", "")
                if t not in ("paragraph", "bullet", "subheading"):
                    # Keep images, tables, etc. untouched (unless in_refs)
                    if in_refs:
                        dropped_refs += 1
                        continue
                    cleaned_blocks.append(b)
                    removed_between = False
                    continue

                txt = b.get("text", "").strip()

                # Check reference section start
                if t in ("subheading", "paragraph") and len(txt) < 120 and RE_REF_HEADER.match(txt):
                    in_refs = True
                    dropped_refs += 1
                    removed_between = True
                    continue

                if in_refs:
                    # Exit refs only if a real non-ref subheading appears (rare within same chapter)
                    if t == "subheading" and not RE_GARBAGE_SUBHEADING.match(txt) and not is_diagram_label_subheading(txt):
                        if not re.match(r"^(?:\d+|[A-Z]\.?)$", txt):
                            in_refs = False
                        else:
                            dropped_refs += 1
                            continue
                    else:
                        dropped_refs += 1
                        continue

                # Drop standalone noise
                if is_standalone_noise(b, dynamic_headers, slug):
                    dropped_noise += 1
                    removed_between = True
                    continue

                # Inline surgical cleaning
                if t in ("paragraph", "bullet"):
                    is_first = (sec_idx == 0 and b_idx == 0)
                    txt = clean_inline_text(txt, slug, is_first_case_block=is_first)
                    if not txt:
                        dropped_noise += 1
                        removed_between = True
                        continue

                new_b = dict(b)
                new_b["text"] = txt

                # Repair broken sentence across removed noise block
                if (
                    removed_between
                    and t == "paragraph"
                    and cleaned_blocks
                    and cleaned_blocks[-1].get("type") == "paragraph"
                ):
                    prev_txt = cleaned_blocks[-1]["text"]
                    if (not re.search(r'[.!?…:)"”»]$', prev_txt)) or (txt and txt[0].islower()):
                        cleaned_blocks[-1]["text"] = f"{prev_txt} {txt}".strip()
                        merged_sents += 1
                        removed_between = False
                        continue

                removed_between = False

                # Split inline multi-bullet blobs
                expanded = split_inline_bullets(new_b)
                if len(expanded) > 1:
                    split_bullets_cnt += 1

                for eb in expanded:
                    # Deduplicate consecutive identical blocks
                    if (
                        cleaned_blocks
                        and cleaned_blocks[-1].get("type") == eb.get("type")
                        and cleaned_blocks[-1].get("text") == eb.get("text")
                    ):
                        continue
                    cleaned_blocks.append(eb)

            # Re-attach trailing orphan list numbers ("...trang 64). 2." -> move "2." to next paragraph)
            for i in range(len(cleaned_blocks) - 1):
                cur_b = cleaned_blocks[i]
                nxt_b = cleaned_blocks[i + 1]
                if cur_b.get("type") in ("paragraph", "bullet") and nxt_b.get("type") == "paragraph":
                    m_num = RE_TRAILING_ORPHAN_NUM.search(cur_b["text"])
                    if m_num:
                        num_tok = m_num.group(1)
                        cur_b["text"] = cur_b["text"][: m_num.start()].strip()
                        if not re.match(r"^(?:\d{1,2}\.|\(\d{1,2}\))\s", nxt_b["text"]):
                            candidate = f"{num_tok} {nxt_b['text']}".strip()
                            if re.match(r"^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.]", candidate):
                                candidate = f"({num_tok[:-1]}) {nxt_b['text']}".strip()
                            nxt_b["text"] = candidate

            # Fix already-written "3. Trong ATN," false-positive ref pattern in step-up-medicine-6e-agabegi
            for b in cleaned_blocks:
                if b.get("type") in ("paragraph", "bullet"):
                    b["text"] = re.sub(r"^(\d{1,2})\.\s+(Trong\s+ATN,)", r"(\1) \2", b["text"])

            # Fix low-VN-ratio (< 0.05) blocks after merging: drop pure foreign/ref fragments, or merge short VN drug lists
            merged_en_fixed = []
            for b in cleaned_blocks:
                txt = b.get("text", "").strip()
                if b.get("type") in ("paragraph", "bullet") and len(txt) >= 80:
                    letters = len(RE_LETTERS.findall(txt))
                    vn = len(RE_VN_DIACRITIC.findall(txt))
                    if letters >= 50 and (vn / letters) < 0.05:
                        # Drop if it's a leaked reference/foreign fragment (or has our earlier fallback suffix)
                        if "(xem chi tiết thuốc trong bảng)." in txt or (vn / letters) < 0.04:
                            continue
                        if merged_en_fixed and merged_en_fixed[-1].get("type") in ("paragraph", "bullet"):
                            merged_en_fixed[-1]["text"] = f"{merged_en_fixed[-1]['text']} {txt}".strip()
                            continue
                merged_en_fixed.append(b)
            cleaned_blocks = merged_en_fixed

            # Final pass: normalize short dangling paragraph fragments (< 45 chars without terminal punctuation)
            norm_blocks = []
            for idx_b, b in enumerate(cleaned_blocks):
                if b.get("type") == "paragraph":
                    txt = b.get("text", "").strip()
                    if len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                        nxt_b = cleaned_blocks[idx_b + 1] if idx_b + 1 < len(cleaned_blocks) else None
                        if nxt_b and nxt_b.get("type") == "bullet":
                            b["text"] = txt + ":"
                        elif norm_blocks and norm_blocks[-1].get("type") == "paragraph" and txt and txt[0].islower():
                            norm_blocks[-1]["text"] = f"{norm_blocks[-1]['text']} {txt}".strip()
                            continue
                        else:
                            b["text"] = txt + "."
                norm_blocks.append(b)
            cleaned_blocks = norm_blocks

            if not cleaned_blocks:
                continue

            # Repair polluted section title
            st = sec.get("title", "")
            needs_title_fix = bool(
                RE_POLLUTED_SEC_TITLE.search(st)
                or (":" in st and not RE_VN_DIACRITIC.search(st.split(":", 1)[1]))
            )
            if needs_title_fix:
                ch_title = ch.get("title", "").strip()
                first_sub = next(
                    (
                        x["text"]
                        for x in cleaned_blocks
                        if x.get("type") == "subheading"
                        and len(x["text"]) <= 75
                        and RE_VN_DIACRITIC.search(x["text"])
                    ),
                    None,
                )
                if len(new_sections) == 0:
                    sec["title"] = ch_title
                elif first_sub:
                    sub_fmt = first_sub.title() if first_sub.isupper() else first_sub
                    sec["title"] = f"{ch_title}: {sub_fmt}"
                else:
                    sec["title"] = f"{ch_title} — Phần {len(new_sections) + 1}"
                fixed_sec_titles += 1

            sec["blocks"] = cleaned_blocks
            kept_blocks += len(cleaned_blocks)

            # Split oversized sections (> 40 paragraphs) into <= 30-paragraph chunks
            para_cnt = sum(1 for x in cleaned_blocks if x.get("type") == "paragraph")
            if para_cnt > 40:
                ch_title = ch.get("title", "").strip()
                base_title = sec.get("title", ch_title)
                sub_chunks = []
                cur_chunk = []
                cur_paras = 0
                for x in cleaned_blocks:
                    if x.get("type") == "paragraph" and cur_paras >= 30:
                        sub_chunks.append(cur_chunk)
                        cur_chunk = []
                        cur_paras = 0
                    cur_chunk.append(x)
                    if x.get("type") == "paragraph":
                        cur_paras += 1
                if cur_chunk:
                    sub_chunks.append(cur_chunk)
                for k, chunk in enumerate(sub_chunks, 1):
                    new_sec = dict(sec)
                    ch_id = ch["id"]
                    fallback_id = f"u{ch_id}_s{len(new_sections) + 1}"
                    new_sec["id"] = f"{sec.get('id', fallback_id)}_p{k}" if k > 1 else sec.get("id", fallback_id)
                    new_sec["title"] = base_title if k == 1 else f"{ch_title} — Phần {len(new_sections) + 1}"
                    new_sec["blocks"] = chunk
                    new_sections.append(new_sec)
            else:
                new_sections.append(sec)

        # Re-number section codes cleanly
        for idx, sec in enumerate(new_sections, 1):
            sec["code"] = f"{ch['id']}.{idx}"
        ch["sections"] = new_sections

    if apply_changes:
        out_str = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
        path.write_text(out_str, encoding="utf-8")

    drop_pct = round((orig_blocks - kept_blocks) * 100.0 / max(orig_blocks, 1), 1)
    return {
        "slug": slug,
        "orig_blocks": orig_blocks,
        "kept_blocks": kept_blocks,
        "drop_pct": drop_pct,
        "dropped_refs": dropped_refs,
        "dropped_noise": dropped_noise,
        "split_bullets": split_bullets_cnt,
        "merged_sents": merged_sents,
        "fixed_sec_titles": fixed_sec_titles,
    }


def audit_book(slug: str) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book_content(path)
    rx_doi_copy = re.compile(r"(?:DOI:\s*10\.|Bản\s+quyền\s*©|CME\s+Đọc|Hội\s+Y\s+khoa\s+Massachusetts)", re.I)
    rx_affil = re.compile(r"(?:Đến\s+từ\s+Khoa|Có\s+thể\s+liên\s+hệ\s+với|@[\w.\-]+\.\w+)", re.I)
    rx_hdr = re.compile(r"(?:Y\s+HỌC\s+GIA\s+ĐÌNH|TÀI\s+LIỆU\s+THAM\s+KHẢO\s+CÓ\s+CHÚ\s+THÍCH|NHÂN\s+VÂT|^KHÔNG$)", re.I)

    doi_copy = affil = hdr = multi_b = trail_n = split_s = 0
    for ch in data:
        for sec in ch.get("sections", []):
            prev_t = ""
            prev_type = ""
            for b in sec.get("blocks", []):
                t = b.get("type", "")
                if t not in ("paragraph", "bullet", "subheading"):
                    prev_type = t
                    prev_t = ""
                    continue
                txt = b.get("text", "").strip()
                if rx_doi_copy.search(txt):
                    doi_copy += 1
                if rx_affil.search(txt):
                    affil += 1
                if rx_hdr.search(txt):
                    hdr += 1
                if len(re.findall(r"(?:^|\s)[•▪■●]\s+", txt)) >= 2:
                    multi_b += 1
                if RE_TRAILING_ORPHAN_NUM.search(txt):
                    trail_n += 1
                if prev_type == "paragraph" and t == "paragraph" and prev_t:
                    if not re.search(r'[.!?…:)"”»]$', prev_t) and txt and txt[0].islower():
                        split_s += 1
                prev_type = t
                prev_t = txt
    return {
        "slug": slug,
        "doi_copy": doi_copy,
        "affil": affil,
        "hdr": hdr,
        "multi_b": multi_b,
        "trail_n": trail_n,
        "split_s": split_s,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--audit", action="store_true")
    args = parser.parse_args()

    if args.audit:
        for slug in TARGET_SLUGS:
            res = audit_book(slug)
            nonzero = {k: v for k, v in res.items() if k != "slug" and v > 0}
            print(f"{slug}: {nonzero if nonzero else 'CLEAN'}")
        return

    apply_mode = bool(args.apply and not args.dry_run)
    mode_lbl = "APPLY" if apply_mode else "DRY-RUN"
    print(f"=== clean_reading_flow.py ({mode_lbl}) ===")
    for slug in TARGET_SLUGS:
        st = clean_book(slug, apply_changes=apply_mode)
        print(
            f"{st['slug']}: {st['orig_blocks']} -> {st['kept_blocks']} ({st['drop_pct']}% drop) | "
            f"refs={st['dropped_refs']} noise={st['dropped_noise']} split_b={st['split_bullets']} "
            f"merged={st['merged_sents']} titles={st['fixed_sec_titles']}"
        )


if __name__ == "__main__":
    main()
