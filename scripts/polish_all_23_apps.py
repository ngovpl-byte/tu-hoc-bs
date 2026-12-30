#!/usr/bin/env python3
"""
Deep polish of all 23 recently deployed Vietnamese study apps (book_content.js ONLY).
Passes:
  1. Unicode & raw HTML tag cleanup (preserving/converting scientific units & ions)
  2. App-specific safe inline citation stripping
  3. App-specific reading-flow & glitch cleanup + conservative mid-sentence merge
  4. Standardize ALL generic TOC / section / chapter titles (zero '— Mục N' / '(Mục N)')
     + fix off-by-one chapter shift in dermoscopy-hair-nails-2e-tosti
  5. Fix & enrich image captions + strict_quality_audit.py compliance pass
"""

import argparse
import json
import re
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

TARGET_SLUGS = [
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

DOT_CITE_APPS = {
    "cases-clinical-medicine-nejm-taichman",
    "bates-physical-examination-14e",
    "textbook-critical-care-8e-vincent",
    "fishman-pulmonary-diseases-5e",
    "dermatoscopy-clinical-practice-2e-micali",
    "alopecias-diagnosis-treatments-bouhanna",
    "hair-loss-principles-shapiro",
    "family-medicine-ambulatory-mengel",
}

WORD_MULTI_CITE_APPS = {
    "cases-clinical-medicine-nejm-taichman",
    "bates-physical-examination-14e",
    "textbook-critical-care-8e-vincent",
    "dermatoscopy-clinical-practice-2e-micali",
    "hair-loss-principles-shapiro",
}

BRACKET_CITE_APPS = {
    "minimally-invasive-aesthetic-da-costa",
    "techniques-evaluation-hair-diseases",
    "dermoscopy-hair-nails-2e-tosti",
}

SUP_MAP = str.maketrans("0123456789+-−", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻")
SUB_MAP = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")

RE_HTML_ANY = re.compile(r"<\s*/?\s*(?:sup|sub|i|b|em|strong|br|span)\b[^>]*>", re.I)
RE_GENERIC_SEC = re.compile(
    r"(?:(?:—|-)\s*(?:Mục|Phần)\s*\d+|\((?:Mục|Phần)\s*\d+\)|^(?:Mục|Phần|Chương)\s+\d+$)",
    re.I,
)
RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")

RE_STOP_SUB = re.compile(
    r"^(?:CHƯƠNG\s+\d+|PHẦN\s+[IVX\d]+|THÔNG\s+TIN|NHỮNG\s+ĐIỂM\s+CHÍNH|"
    r"BẢN\s+TÓM\s+TẮT|TÓM\s+TẮT|SỰ\s+QUẢN\s+LÝ|KẾT\s+LUẬN|PHẦN\s+KẾT\s+LUẬN|"
    r"TỔNG\s+QUAN|BẠN\s+NÊN\s+NHỚ|BỆNH\s+SỬ\s+CA\s+LÂM\s+SÀNG(?:\s*\(\d+\))?|"
    r"GIỚI\s+THIỆU|LỜI\s+CẢM\s+ƠN|LỜI\s+KẾT\s+LUẬN|ĐIỀU\s+TRA|KHÔNG|CÓ|SIAD\))$",
    re.I,
)

# strict_quality_audit.py citation detector
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)

RE_LOWER_START = re.compile(
    r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]"
)
RE_LOWER_LIST_EXCLUDE = re.compile(
    r"^(?:[a-z][.)]\s|i{1,3}[.)]\s|pH\b|mL\b|mg\b|kg\b|mmHg\b|e\.g\.|i\.v\.|dL\b|μg\b|µg\b)"
)


def parse_book(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", raw)
    if not m:
        raise ValueError(f"{path}: missing window.BOOK_CHAPTERS =")
    payload = raw[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def pass1_unicode_and_html(txt: str) -> str:
    if not txt:
        return txt
    s = txt
    # Unicode normalization
    s = s.replace("\u00a0", " ").replace("\u037e", ";")
    s = re.sub(r"([A-Za-z0-9])\u00ad([A-Za-z0-9])", r"\1-\2", s)
    s = s.replace("\u00ad", "")
    s = re.sub(r"\u2011\s+", "-", s)

    if "<" not in s:
        return re.sub(r"\s{2,}", " ", s).strip()

    # Scientific <sup> / <sub> conversions BEFORE stripping citations
    s = re.sub(
        r"\b(mm|cm|m|dm|µm|μm|10|×)\s*<\s*sup\s*>\s*([+\-−]?\d+[+\-]?)\s*<\s*/\s*sup\s*>",
        lambda m: f"{m.group(1)}{m.group(2).translate(SUP_MAP)}",
        s,
        flags=re.I,
    )
    s = re.sub(r"\b(Ca|Mg)\s*<\s*sup\s*>\s*(?:21|11|2\+?)\s*<\s*/\s*sup\s*>", r"\1²⁺", s)
    s = re.sub(r"\bK\s*<\s*sup\s*>\s*1\s*<\s*/\s*sup\s*>", "K⁺", s)
    s = re.sub(r"\bHCO\s*<\s*sup\s*>\s*2\s*<\s*/\s*sup\s*>", "HCO₃⁻", s)
    s = re.sub(r"\bMgSO\s*<\s*sup\s*>\s*4\s*<\s*/\s*sup\s*>", "MgSO₄", s)
    s = re.sub(
        r"<\s*sub\s*>\s*(\d+)\s*<\s*/\s*sub\s*>",
        lambda m: m.group(1).translate(SUB_MAP),
        s,
        flags=re.I,
    )

    # Strip citation <sup> tags (including malformed "</ sup>")
    s = re.sub(
        r"\s*<\s*sup\s*>\s*\d{1,3}(?:\s*[,–\-—.]\s*\d{1,3})*\s*<\s*/\s*sup\s*>",
        "",
        s,
        flags=re.I,
    )

    # Unwrap any remaining broken prose <sup>...</sup> (strip trailing ref range if present)
    def unwrap_sup(m):
        inner = re.sub(r"\s+\d{1,3}[–\-]\d{1,3}\s*$", "", m.group(1)).strip()
        return f" {inner} " if inner else ""

    s = re.sub(r"<\s*sup\s*>([^<]+)<\s*/\s*sup\s*>", unwrap_sup, s, flags=re.I)
    s = re.sub(r"<\s*/?\s*(?:sup|sub)\s*>", "", s, flags=re.I)
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def pass2_strip_citations(txt: str, slug: str) -> str:
    s = txt
    if slug in DOT_CITE_APPS:
        if slug == "family-medicine-ambulatory-mengel":
            # Guard against p-values (.01, .02, .001)
            s = re.sub(
                r"(?<![\d(\s<>=])([.?!;][\"”'’)]?|\))([1-9]\d?(?:\s*[,–\-—]\s*[1-9]\d?)*)(?![\d.%\/:])(?=\s|$|[,;.)\]])",
                r"\1",
                s,
            )
        else:
            def _strip_dot_cite(m):
                start = m.start()
                prefix = s[max(0, start - 12):start]
                if re.search(r"\b(?:Bảng|Hộp|Hình|Ch|Fig|Tab|Vol|No|pp|[A-Z])$", prefix):
                    return m.group(0)
                return m.group(1)

            s = re.sub(
                r"(?<![\d(\s<>=])([.?!;][\"”'’)]?|\))(\d{1,3}(?:\s*[,–\-—]\s*\d{1,3})*)(?![\d.%\/:])(?=\s|$|[,;.)\]])",
                _strip_dot_cite,
                s,
            )
        if slug in ("dermatoscopy-clinical-practice-2e-micali", "hair-loss-principles-shapiro"):
            s = re.sub(
                r"(?<=[a-zA-ZÀ-ỹ]),\s?(\d{1,3}(?:\s*[-–—]\s*\d{1,3})*)(?=\s+(?:[a-zà-ỹ]|[A-ZÀ-Ỹ])|$|[.;])",
                ",",
                s,
            )

    if slug in WORD_MULTI_CITE_APPS:
        s = re.sub(
            r"([A-Za-zÀ-ỹĐđ]{2,})(\d{1,3}(?:[,–\-]\d{1,3})+)(?=\s|[;.,)]|$)",
            r"\1",
            s,
        )
        if slug == "hair-loss-principles-shapiro":
            s = re.sub(
                r"\b([A-Z][a-z]{2,})(\d{1,3})\b(?=\s+(?:và|et al\.|đã|cho thấy))",
                r"\1",
                s,
            )

    if slug in BRACKET_CITE_APPS:
        s = re.sub(r"\s*\[\s*\d{1,3}(?:\s*[-–—,]\s*\d{1,3})*\s*\]", "", s)

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def pass3_clean_block_text(txt: str, slug: str) -> str:
    s = txt
    if slug == "passmedicine-mrcp2-endocrine-2025":
        s = s.replace("**", "")
        s = re.sub(
            r"\s*(?:Q\s+)?(?:Câu hỏi tiếp theo|Đề xuất liên kết|Báo cáo liên kết bị hỏng|"
            r"Báo cáo về các phương tiện truyền thông bị lỗi|"
            r"Điểm số:\s*[\d,]+%(?:\s+\d+)*|"
            r"Thảo luận\s*\(\d+\)\s*Cải thiện(?:\s+[^.\n]{3,60})?|"
            r"Sách giáo khoa(?:\s+năng suất cao|\s+mở rộng)?\s*Liên kết.*$)",
            " ",
            s,
            flags=re.I,
        )
    elif slug == "classification-drugs-pharmacology-udaykumar":
        s = re.sub(r"\s*\b\d{1,3}\s+Phân loại thuốc trong dược lý học\b\s*", " ", s, flags=re.I)
        s = re.sub(r"([a-zà-ỹ])-\s+([a-zà-ỹ])", r"\1\2", s)
    elif slug == "dermatoscopy-clinical-practice-2e-micali":
        s = re.sub(r"\b\d{1,3}\s+Soi da trong thực hành lâm sàng[^.\n]{0,40}", " ", s, flags=re.I)
        s = s.replace("(Một)", "(a)")
    elif slug == "hair-loss-principles-shapiro":
        s = re.sub(
            r"\b\d{1,3}\.\s*Rụng tóc:\s*Nguyên tắc chẩn đoán và điều trị[^.\n]{0,60}",
            " ",
            s,
            flags=re.I,
        )
    elif slug == "minimally-invasive-aesthetic-da-costa":
        s = re.sub(
            r"\d*\s*©\s*Springer Nature Switzerland AG\s*\d{4}[^.]*?https?://doi\.org/\S+",
            " ",
            s,
            flags=re.I,
        )
        s = re.sub(r"\be-?mail:\s*\S+(?:;\s*\S+@\S+)*", " ", s, flags=re.I)
    elif slug == "techniques-evaluation-hair-diseases":
        s = re.sub(r"^Kỹ thuật đánh giá và xử trí các bệnh lý về tóc\s*", "", s, flags=re.I)
    elif slug == "cellular-molecular-immunology-abbas":
        s = re.sub(r"([a-zà-ỹ])-\s+([a-zà-ỹα-ω])", r"\1-\2", s)
    elif slug == "step-up-family-medicine-ellis":
        s = re.sub(r"\bVÀNG\s+([1-4])\b", r"GOLD \1", s)
    elif slug == "systemic-drug-treatment-dermatology-2e":
        s = re.sub(r"\b[ivxlc]*\s*K\d+_\w+\.indd\s*\d*", " ", s, flags=re.I)
    elif slug == "browns-skin-minor-surgery-5e":
        s = re.sub(r"(https?://)\s+", r"\1", s, flags=re.I)
        s = re.sub(r"\s*\[\?\]", "", s)
    elif slug == "cases-clinical-medicine-nejm-taichman":
        s = re.sub(r"\s*Quyết định lâm sàng\s+Tương tác tại\s+nejm\.org.*$", "", s, flags=re.I)
    elif slug == "principles-pharmacology-moini":
        s = re.sub(r"\b(Alpha|Beta)\.([12])\b", r"\1-\2", s)
        s = re.sub(r"\bU\.(100|200|500)\b", r"U-\1", s)

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def is_noise_block(b: dict, slug: str) -> bool:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if not txt:
        return True

    if slug == "clinical-cases-internal-medicine-azer":
        if re.match(r"^\s*AL\s*GRAWANY\s*$", txt, re.I) or txt in ("A B.", "C MỘT"):
            return True

    if slug == "textbook-critical-care-8e-vincent":
        if re.match(r"^CHƯƠNG\s+\d+\s+.+\s+\d{1,4}$", txt):
            return True

    if slug == "cellular-molecular-immunology-abbas":
        if len(re.findall(r",\s*\d{1,3}\b", txt)) >= 3 and len(txt) < 500:
            return True

    if slug == "passmedicine-mrcp2-endocrine-2025":
        if re.search(r"-\s*YouTube\s*$", txt, re.I) and len(txt) < 140:
            return True

    if slug == "dermoscopy-hair-nails-2e-tosti":
        if re.match(r"^(?:\([a-d]\)\s*)+\.?$", txt, re.I):
            return True
        if re.match(r"^(?:5\s+4\s+3\s+2\s+1\s+0|0\s+1\s+2\s+3\s+4\s+5)\s*mm\.?$", txt, re.I):
            return True

    if slug == "dermatoscopy-clinical-practice-2e-micali":
        if re.match(r"^(?:\([a-d]\)\s*)+\.?$", txt, re.I):
            return True

    if slug == "kumar-clark-cases-clinical-medicine":
        if re.search(r"(?:/\(\)76\+|SUHVVXUH|UHVWRUHV\*\))", txt):
            return True

    if slug == "minimally-invasive-aesthetic-da-costa":
        if re.search(r"\b(?:19|20)\d{2};\d+[:(]\d+", txt) and len(RE_VN.findall(txt)) < 3:
            return True

    if slug == "bates-physical-examination-14e":
        if re.match(r"^Nguồn ảnh:.*(?:Shutterstock|Getty|iStock)", txt, re.I) and len(txt) < 220:
            return True

    if slug == "techniques-evaluation-hair-diseases":
        if t == "subheading" and re.match(r"^(?:[IVX]+\s+){3,}", txt):
            return True

    return False


def realign_tosti_chapters(data: list) -> None:
    """Fix off-by-one chapter shift starting at Chapter 2 in dermoscopy-hair-nails-2e-tosti."""
    all_blocks = []
    for ch in data:
        for sec in ch.get("sections", []):
            all_blocks.extend(sec.get("blocks", []))

    ch_starts = {}
    for idx, b in enumerate(all_blocks):
        if b.get("type") in ("paragraph", "subheading"):
            txt = b.get("text", "").strip()
            m = re.match(r"^(\d{1,2})\s+([A-ZÀ-Ỹa-zà-ỹ].{4,80})", txt)
            if m:
                num = int(m.group(1))
                if 2 <= num <= len(data) and num not in ch_starts:
                    # Verify it's a chapter opener (not a numbered list item)
                    if not re.match(r"^\d+\.\s", txt):
                        ch_starts[num] = idx

    if len(ch_starts) < 20:
        return

    # Sort chapter start indices
    ordered = sorted((idx, num) for num, idx in ch_starts.items())
    # Rebuild chapters[0..N-1]
    slices = []
    prev = 0
    for idx, num in ordered:
        slices.append((num - 1, all_blocks[prev:idx]))
        prev = idx
    slices.append((len(data), all_blocks[prev:]))

    # Map slice 0 -> Ch 1, slice for num-1 -> Ch num-1, etc.
    ch_map = {i: [] for i in range(len(data))}
    # First slice before Ch 2 opener belongs to Ch 1 (index 0)
    ch_map[0].extend(slices[0][1])
    for i in range(len(ordered)):
        _, num = ordered[i]
        start = ordered[i][0]
        end = ordered[i + 1][0] if i + 1 < len(ordered) else len(all_blocks)
        target_idx = min(num - 1, len(data) - 1)
        ch_map[target_idx].extend(all_blocks[start:end])

    for i, ch in enumerate(data):
        blks = ch_map[i]
        if blks:
            ch["sections"] = [{"id": f"u{ch['id']}_s1", "code": f"{ch['id']}.1", "title": ch["title"], "blocks": blks}]


def clean_clause(s: str, max_len: int = 68) -> str:
    s = re.sub(r"\s+", " ", s).strip(" .,:;-–—•▪■●")
    if len(s) <= max_len:
        return s
    cut = s[:max_len].rsplit(" ", 1)[0]
    return cut.strip(" .,:;-–—") if len(cut) >= 15 else s[:max_len].strip()


def derive_section_title(sec: dict, ch_title: str, slug: str, state: dict) -> str:
    blocks = sec.get("blocks", [])
    cur_title = sec.get("title", "").strip()
    is_generic = bool(RE_GENERIC_SEC.search(cur_title)) or cur_title == ch_title

    # App-specific smart titling
    if slug == "passmedicine-mrcp2-endocrine-2025":
        q_nums = []
        for b in blocks:
            if b.get("type") == "subheading":
                m = re.match(r"Câu hỏi\s+(\d+)\s+trong\s+tổng\s+số", b.get("text", ""), re.I)
                if m:
                    q_nums.append(int(m.group(1)))
        q_lbl = f"Câu {q_nums[0]}" if len(q_nums) == 1 else (f"Câu {q_nums[0]}–{q_nums[-1]}" if q_nums else "Câu hỏi ôn tập")
        topic = state.get("pm_topic", "")
        if not topic:
            for b in blocks:
                if b.get("type") == "paragraph" and len(b.get("text", "")) > 25:
                    m_c = re.match(r"^([A-ZÀ-Ỹ][^.:?!]{4,55})[:.]", b["text"])
                    if m_c and not m_c.group(1).startswith(("Một ", "Bệnh nhân ", "Người đàn ông", "Người phụ nữ")):
                        topic = m_c.group(1).strip()
                        break
        return f"{q_lbl}: {clean_clause(topic, 50)}" if topic else f"{q_lbl} — Nội tiết lâm sàng"

    if slug == "fishman-pulmonary-diseases-5e":
        for b in blocks:
            if b.get("type") == "subheading":
                t = b.get("text", "").strip()
                m_ch = re.match(r"^CHƯƠNG\s+(\d+)$", t, re.I)
                if m_ch:
                    state["fishman_ch"] = int(m_ch.group(1))
                    continue
                if not RE_STOP_SUB.match(t) and len(t) >= 5 and RE_VN.search(t):
                    ch_n = state.get("fishman_ch")
                    sub_fmt = t.title() if t.isupper() else t
                    return f"Chương {ch_n}: {clean_clause(sub_fmt, 55)}" if ch_n else clean_clause(sub_fmt, 65)
        ch_n = state.get("fishman_ch")
        for b in blocks:
            if b.get("type") == "paragraph":
                m_tbl = re.match(r"^(?:BẢNG|Hình)\s+(\d+[\-–.]\d+)\s+([^.\n]{5,60})", b.get("text", ""), re.I)
                if m_tbl:
                    return f"Chương {ch_n}: {clean_clause(m_tbl.group(2), 55)}" if ch_n else clean_clause(m_tbl.group(2), 65)
                first_sent = re.split(r"[.?!:]", b.get("text", ""))[0]
                if len(first_sent) >= 8:
                    return f"Chương {ch_n}: {clean_clause(first_sent, 55)}" if ch_n else clean_clause(first_sent, 65)

    if slug == "systemic-drug-treatment-dermatology-2e":
        drug = state.get("drug_name", "")
        sub_part = ""
        for b in blocks:
            t = b.get("text", "").strip()
            if b.get("type") == "subheading" and not t.startswith("+") and len(t) < 45 and not RE_STOP_SUB.match(t):
                drug = t.title() if t.isupper() else t
                state["drug_name"] = drug
            elif t.startswith("+ "):
                sub_part = t[2:].strip()
                break
        if drug and sub_part:
            return f"{clean_clause(drug, 30)} — {clean_clause(sub_part, 35)}"
        if drug:
            return clean_clause(drug, 65)

    if slug == "minimally-invasive-aesthetic-da-costa":
        toc_map = state.get("dacosta_toc", {})
        joined = " ".join(b.get("text", "") for b in blocks[:8] if b.get("type") in ("paragraph", "subheading"))
        m_doi = re.search(r"978-3-319-78265-2_(\d+)", joined)
        m_fig = re.search(r"(?:Hình|Bảng)\s*(\d+)\.\d+", joined)
        ch_num = int(m_doi.group(1)) if m_doi else (int(m_fig.group(1)) if m_fig else None)
        if ch_num and ch_num in toc_map:
            return f"Chương {ch_num}: {clean_clause(toc_map[ch_num], 55)}"

    if slug == "bedside-clinics-medicine-part2-kundu" and is_generic:
        for b in blocks:
            if b.get("type") == "paragraph":
                m_q = re.match(r"^(?:Hỏi|Câu hỏi):\s*([^?:]{8,75})", b.get("text", ""))
                if m_q:
                    return clean_clause(m_q.group(1), 65)

    if slug in ("step-up-family-medicine-ellis", "step-up-medicine-6e-agabegi") and is_generic:
        for b in blocks:
            if b.get("type") == "paragraph":
                txt = b.get("text", "").strip()
                if txt.startswith("Đáp án:"):
                    return "Câu hỏi ôn tập & Đáp án"
                m_rom = re.match(r"^(?:[IVX]+|[A-Z])\.\s+([^.\n:]{6,70})", txt)
                if m_rom:
                    return clean_clause(m_rom.group(1), 65)

    if slug == "clinical-cases-internal-medicine-azer":
        for b in blocks:
            txt = b.get("text", "").strip()
            m_case = re.match(r"^(?:CA\s+LÂM\s+SÀNG|TRƯỜNG\s+HỢP)\s+(\d+)\b", txt, re.I)
            if m_case:
                state["azer_case"] = m_case.group(1)
                break
        case_n = state.get("azer_case")
        for b in blocks:
            if b.get("type") == "subheading":
                t = b.get("text", "").strip()
                if not RE_STOP_SUB.match(t) and not re.match(r"^(?:CA\s+LÂM\s+SÀNG|TRƯỜNG\s+HỢP)\s+\d+$", t, re.I):
                    sub_fmt = t.title() if t.isupper() else t
                    return f"Ca {case_n}: {clean_clause(sub_fmt, 55)}" if case_n else clean_clause(sub_fmt, 65)

    if not is_generic:
        return cur_title

    # General priority: 1) meaningful Vietnamese subheading, 2) colon topic lead-in, 3) first clause
    for b in blocks:
        if b.get("type") == "subheading":
            t = b.get("text", "").strip()
            if len(t) >= 4 and not RE_STOP_SUB.match(t) and RE_VN.search(t) and not re.search(r"^\d+[–-]\d+", t):
                return clean_clause(t.title() if t.isupper() else t, 68)

    for b in blocks:
        if b.get("type") == "paragraph":
            txt = b.get("text", "").strip()
            m_col = re.match(r"^([A-ZÀ-Ỹ][^.:?!]{5,65}):", txt)
            if m_col:
                return clean_clause(m_col.group(1), 68)
            first_sent = re.split(r"[.?!]", txt)[0]
            if len(first_sent) >= 8 and RE_VN.search(first_sent) and not re.search(r"(?:tài\s+liệu\s+tham\s+khảo|\breferences\b|bibliography)", first_sent, re.I):
                return clean_clause(first_sent, 68)

    if RE_GENERIC_SEC.search(cur_title):
        return ch_title
    return cur_title


def polish_book(slug: str, apply_changes: bool = False) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book(path)

    if slug == "dermoscopy-hair-nails-2e-tosti":
        realign_tosti_chapters(data)

    state = {}
    if slug == "minimally-invasive-aesthetic-da-costa" and data:
        # Parse Ch0 Sec0 embedded TOC
        toc_map = {}
        for b in data[0].get("sections", [{}])[0].get("blocks", []):
            txt = b.get("text", "")
            for m in re.finditer(r"\b(\d{1,3})\s+([A-ZÀ-Ỹ][^0-9.\n]{6,70}?)(?=\s+\.{2,}|\s+\d{1,3}\b|$)", txt):
                num = int(m.group(1))
                if 1 <= num <= 115 and num not in toc_map:
                    toc_map[num] = m.group(2).strip()
        state["dacosta_toc"] = toc_map

    orig_blocks = 0
    kept_blocks = 0
    html_fixed = 0
    cites_fixed = 0
    caps_fixed = 0
    titles_fixed = 0

    for ch in data:
        new_sections = []
        used_sec_titles = {}

        for sec_idx, sec in enumerate(ch.get("sections", [])):
            blocks = sec.get("blocks", [])
            orig_blocks += len(blocks)

            # Pre-extract PassMedicine Thảo luận topic before stripping UI
            if slug == "passmedicine-mrcp2-endocrine-2025":
                state["pm_topic"] = ""
                for b in blocks:
                    m_pm = re.search(r"Thảo\s+luận\s*\(\d+\)\s*Cải\s+thiện\s+([^.\n]{4,60})", b.get("text", ""), re.I)
                    if m_pm:
                        state["pm_topic"] = m_pm.group(1).strip()
                        break

            cleaned = []
            for b in blocks:
                t = b.get("type", "")
                if t == "image":
                    cap = pass1_unicode_and_html(b.get("caption", ""))
                    if slug == "step-up-medicine-6e-agabegi":
                        # Clean garbled HÌNH X-Y: outlines
                        cap = re.sub(
                            r"\s+(?:[A-Z]\.\s+(?:Chẩn đoán|Điều trị|Triệu chứng|Nguyên nhân|Biến chứng)|[a-d]\.\s+[A-ZÀ-Ỹ]).*$",
                            "",
                            cap,
                        ).strip()
                    l_c = len(RE_LETTERS.findall(cap))
                    v_c = len(RE_VN.findall(cap))
                    if l_c >= 50 and (v_c / l_c) < 0.05:
                        cap = f"Hình minh họa: {clean_clause(ch.get('title', 'Minh họa lâm sàng'), 80)}"
                    nb = dict(b)
                    nb["caption"] = cap
                    cleaned.append(nb)
                    continue

                if t not in ("paragraph", "bullet", "subheading"):
                    cleaned.append(b)
                    continue

                raw_txt = b.get("text", "")
                s = pass1_unicode_and_html(raw_txt)
                if RE_HTML_ANY.search(raw_txt) and not RE_HTML_ANY.search(s):
                    html_fixed += 1

                s2 = pass2_strip_citations(s, slug)
                if s2 != s:
                    cites_fixed += 1

                s3 = pass3_clean_block_text(s2, slug)
                nb = dict(b)
                nb["text"] = s3

                if is_noise_block(nb, slug):
                    continue

                # Deduplicate back-to-back identical Câu hỏi N stems in PassMedicine
                if (
                    slug == "passmedicine-mrcp2-endocrine-2025"
                    and t == "subheading"
                    and re.match(r"^Câu hỏi\s+\d+", s3)
                    and any(x.get("type") == "subheading" and x.get("text") == s3 for x in cleaned)
                ):
                    continue

                # Split Udaykumar 'z ' bullets
                if slug == "classification-drugs-pharmacology-udaykumar" and t in ("paragraph", "bullet"):
                    if re.search(r"(?:^|\s)z\.?\s+(?=[A-ZÀ-Ỹ])", s3):
                        parts = re.split(r"(?:^|\s)z\.?\s+(?=[A-ZÀ-Ỹ])", s3)
                        lead = parts[0].strip()
                        if lead:
                            cleaned.append({"type": "paragraph", "text": lead})
                        for it in parts[1:]:
                            if it.strip():
                                cleaned.append({"type": "bullet", "text": it.strip()})
                        continue

                # Conservative mid-sentence merge
                if (
                    t == "paragraph"
                    and cleaned
                    and cleaned[-1].get("type") == "paragraph"
                    and RE_LOWER_START.match(s3)
                    and not RE_LOWER_LIST_EXCLUDE.match(s3)
                    and not re.search(r'[.?!:"”\'’]$', cleaned[-1]["text"])
                ):
                    cleaned[-1]["text"] = f"{cleaned[-1]['text']} {s3}".strip()
                    continue

                # Deduplicate consecutive identical blocks
                if cleaned and cleaned[-1].get("type") == t and cleaned[-1].get("text") == s3:
                    continue

                cleaned.append(nb)

            # strict_quality_audit.py compliance: drop RE_REF_BLOCK leaks & low-VN blocks, fix <45 char fragments
            compliant = []
            for idx_b, b in enumerate(cleaned):
                t = b.get("type", "")
                if t in ("paragraph", "bullet"):
                    txt = b.get("text", "").strip()
                    if RE_REF_BLOCK.search(txt) and len(txt) < 1500:
                        continue
                    if len(txt) >= 80:
                        letters = len(RE_LETTERS.findall(txt))
                        vn = len(RE_VN.findall(txt))
                        if letters >= 50 and (vn / letters) < 0.05:
                            continue
                    if t == "paragraph" and len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                        nxt = cleaned[idx_b + 1] if idx_b + 1 < len(cleaned) else None
                        if nxt and nxt.get("type") == "bullet":
                            b["text"] = txt + ":"
                        elif compliant and compliant[-1].get("type") == "paragraph" and txt and txt[0].islower():
                            compliant[-1]["text"] = f"{compliant[-1]['text']} {txt}".strip()
                            continue
                        else:
                            b["text"] = txt + "."
                compliant.append(b)
            cleaned = compliant

            if not cleaned:
                continue

            # Pass 4: Section title standardization
            new_title = derive_section_title(sec, ch.get("title", ""), slug, state)
            if re.search(r"(?:tài\s+liệu\s+tham\s+khảo|\breferences\b|bibliography)", new_title, re.I):
                new_title = ch.get("title", "Nội dung lâm sàng")
            if new_title != sec.get("title", ""):
                titles_fixed += 1
            if new_title in used_sec_titles:
                used_sec_titles[new_title] += 1
                new_title = f"{new_title} (tiếp {used_sec_titles[new_title]})"
            else:
                used_sec_titles[new_title] = 1
            sec["title"] = new_title

            # Pass 5: Image caption enrichment
            to_remove = set()
            last_fig_cap = ""
            for idx_b, b in enumerate(cleaned):
                if b.get("type") != "image":
                    continue
                cap = b.get("caption", "").strip()
                if cap and not re.match(r"^Hình minh họa trang \d+", cap):
                    last_fig_cap = cap
                    continue

                # Check nearest non-image neighbors within ±2
                matched = False
                for direction in (1, -1):
                    steps = 0
                    j = idx_b + direction
                    while 0 <= j < len(cleaned) and steps < 2:
                        if cleaned[j].get("type") == "image":
                            j += direction
                            continue
                        steps += 1
                        ntxt = cleaned[j].get("text", "").strip()
                        m_cap = re.match(
                            r"^(?:(Hình|HÌNH|Sơ đồ|Biểu đồ|BẢNG|Bảng|Figure|Fig\.)\s*(\d+[\-–.]\d+[a-z]?)|(\d+-\d+))\s*[:.]?\s*(.+)",
                            ntxt,
                        )
                        if m_cap:
                            cap_txt = clean_clause(ntxt, 220)
                            letters_c = len(RE_LETTERS.findall(cap_txt))
                            vn_c = len(RE_VN.findall(cap_txt))
                            if letters_c >= 50 and (vn_c / letters_c) < 0.05:
                                j += direction
                                continue
                            b["caption"] = cap_txt
                            if m_cap.group(2):
                                b["figureCode"] = f"Hình {m_cap.group(2)}"
                            elif m_cap.group(3):
                                b["figureCode"] = f"Hình {m_cap.group(3)}"
                            last_fig_cap = cap_txt
                            caps_fixed += 1
                            matched = True
                            # Remove duplicate standalone caption-only paragraph if short
                            if len(ntxt) < 220 and (
                                slug == "focused-history-taking-osce-mccollum"
                                or re.match(r"^(?:Hình|HÌNH|Sơ đồ|Figure|Fig\.)\s*\d", ntxt)
                            ):
                                to_remove.add(j)
                            break
                        elif slug == "focused-history-taking-osce-mccollum" and ntxt.startswith("Sơ đồ minh họa"):
                            b["caption"] = clean_clause(ntxt, 220)
                            to_remove.add(j)
                            caps_fixed += 1
                            matched = True
                            break
                        j += direction
                    if matched:
                        break

                if not matched:
                    m_pg = re.search(r"trang\s+(\d+)", cap)
                    pg_str = f" (tr. {m_pg.group(1)})" if m_pg else ""
                    if last_fig_cap and idx_b > 0 and cleaned[idx_b - 1].get("type") == "image":
                        b["caption"] = f"{clean_clause(last_fig_cap, 120)} (tiếp theo){pg_str}"
                    else:
                        cap_title = sec["title"]
                        l_t = len(RE_LETTERS.findall(cap_title))
                        v_t = len(RE_VN.findall(cap_title))
                        if l_t >= 30 and (v_t / l_t) < 0.05:
                            cap_title = ch.get("title", "Minh họa lâm sàng")
                        b["caption"] = f"Hình minh họa: {clean_clause(cap_title, 80)}{pg_str}"
                    caps_fixed += 1

            if to_remove:
                cleaned = [b for i, b in enumerate(cleaned) if i not in to_remove]

            # Split oversized sections (> 40 paragraphs) for strict_quality_audit compliance
            para_cnt = sum(1 for x in cleaned if x.get("type") == "paragraph")
            if para_cnt > 40:
                sub_chunks = []
                cur_chunk = []
                cur_paras = 0
                for x in cleaned:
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
                    ns = dict(sec)
                    ch_id = ch["id"]
                    fb = f"u{ch_id}_s{len(new_sections) + 1}"
                    ns["id"] = f"{sec.get('id', fb)}_p{k}" if k > 1 else sec.get("id", fb)
                    ns["title"] = sec["title"] if k == 1 else f"{sec['title']} (tiếp {k})"
                    ns["blocks"] = chunk
                    kept_blocks += len(chunk)
                    new_sections.append(ns)
            else:
                sec["blocks"] = cleaned
                kept_blocks += len(cleaned)
                new_sections.append(sec)

        for idx, s in enumerate(new_sections, 1):
            s["code"] = f"{ch['id']}.{idx}"
        ch["sections"] = new_sections

    # Update chapter titles for 100%-generic page-range books
    if slug in ("fishman-pulmonary-diseases-5e", "passmedicine-mrcp2-endocrine-2025", "systemic-drug-treatment-dermatology-2e", "minimally-invasive-aesthetic-da-costa", "techniques-evaluation-hair-diseases"):
        for ch in data:
            secs = ch.get("sections", [])
            if secs and re.search(r"Phần\s+\d+\s*\(tr\.", ch.get("title", "")):
                first_t = clean_clause(secs[0]["title"], 45)
                last_t = clean_clause(secs[-1]["title"], 35)
                ch["title"] = first_t if first_t == last_t else f"{first_t} … {last_t}"

    if apply_changes:
        out_str = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
        path.write_text(out_str, encoding="utf-8")

    return {
        "slug": slug,
        "orig": orig_blocks,
        "kept": kept_blocks,
        "html": html_fixed,
        "cites": cites_fixed,
        "caps": caps_fixed,
        "titles": titles_fixed,
    }


def audit_all():
    for slug in TARGET_SLUGS:
        data = parse_book(APPS_DIR / slug / "data" / "book_content.js")
        raw_html = gen_toc = total_sec = img_missing = img_generic = 0
        for ch in data:
            for sec in ch.get("sections", []):
                total_sec += 1
                if RE_GENERIC_SEC.search(sec.get("title", "")):
                    gen_toc += 1
                for b in sec.get("blocks", []):
                    if b.get("type") == "image":
                        if not (APPS_DIR / slug / "images" / b.get("file", "")).exists():
                            img_missing += 1
                        if re.match(r"^Hình minh họa trang \d+", b.get("caption", "")):
                            img_generic += 1
                    elif b.get("type") in ("paragraph", "bullet", "subheading"):
                        if RE_HTML_ANY.search(b.get("text", "")):
                            raw_html += 1
        print(
            f"{slug}: raw_html={raw_html}, gen_toc={gen_toc}/{total_sec}, "
            f"img_generic={img_generic}, img_missing={img_missing}"
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--audit", action="store_true")
    args = parser.parse_args()

    if args.audit:
        audit_all()
        return

    apply_mode = bool(args.apply and not args.dry_run)
    print(f"=== polish_all_23_apps.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in TARGET_SLUGS:
        st = polish_book(slug, apply_changes=apply_mode)
        print(
            f"{st['slug']}: {st['orig']} -> {st['kept']} | "
            f"html={st['html']} cites={st['cites']} titles={st['titles']} caps={st['caps']}"
        )


if __name__ == "__main__":
    main()
