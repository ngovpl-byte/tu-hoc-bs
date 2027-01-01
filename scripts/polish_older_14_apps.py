#!/usr/bin/env python3
"""
Deep repair of 14 previously untouched Vietnamese medical study apps (book_content.js ONLY).
Based on findings from 6 specialized audit subagents.
Supports --dry-run and --apply.
"""

import argparse
import json
import re
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

OLDER_14_SLUGS = [
    "plastic-surgery-vol1-principles",
    "plastic-surgery-vol2-aesthetic",
    "plastic-surgery-vol3-craniofacial",
    "plastic-surgery-vol4-lower-trunk-burns",
    "plastic-surgery-vol5-breast",
    "plastic-surgery-vol6-hand",
    "hair-transplantation-avram-rogers",
    "dermoscopy-hair-scalp-tosti-1e",
    "osces-medical-finals-khan",
    "emergency-medicine-notes",
    "case-files-family-medicine",
    "100-cases-acute-medicine-layne",
    "cdt-gastroenterology-hepatology-endoscopy",
    "handbook-family-medicine-mash",
]

RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_LOWER = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]")
RE_LOWER_EXCL = re.compile(
    r"^(?:[a-z][.)]\s|i{1,3}[.)]\s|iv[.)]\s|v[.)]\s|pH\b|mL\b|mg\b|kg\b|mmHg\b|e\.g\.|i\.v\.|dL\b|pO2\b|pCO2\b|p53\b|mRNA\b|tRNA\b)"
)
RE_REF_BLOCK = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)
RE_GENERIC_SEC = re.compile(
    r"(?:\((?:Phần|Mục|phần|mục)\s*\d+(?:/\d+)?\)|(?:—|-)\s*(?:Mục|Phần)\s*\d+|\(tiếp\s+\d+\))",
    re.I,
)
RE_STOP_SUB = re.compile(
    r"^(?:TỔNG\s+QUAN|GIỚI\s+THIỆU|KẾT\s+LUẬN|LỜI\s+CẢM\s+ƠN|THÔNG\s+TIN|"
    r"CÂU\s+HỎI\s+KIỂM\s+TRA\s+HIỂU\s+BÀI|CÂU\s+TRẢ\s+LỜI|NHỮNG\s+KINH\s+NGHIỆM\s+LÂM\s+SÀNG|"
    r"HÌNH|CHỈ\s+MỤC|ĐIỂM\s+CHÍNH|NHỮNG\s+ĐIỂM\s+CHÍNH)$",
    re.I,
)

AVRAM_FULL_CHAPTERS = {
    "1": "Tư vấn, giai đoạn trước phẫu thuật, chuẩn bị dụng cụ và gây tê, và giai đoạn sau phẫu thuật",
    "2": "Thuốc và Phẫu thuật Cấy tóc",
    "3": "Vùng cho",
    "4": "Chiết cụm nang tóc (FUE)",
    "5": "Thiết kế đường chân tóc trán",
    "6": "Phẫu thuật cấy tóc chỉnh sửa",
    "7": "Rụng tóc có sẹo",
    "8": "Cấy lông mi",
    "9": "Chuẩn bị cấp cứu trong phẫu thuật phục hồi tóc",
    "10": "Công nghệ trong phẫu thuật cấy tóc",
}

KHAN_GENERIC_TITLES = {
    "u1_s2": "Khám Hệ Tim mạch: Diễn giải Dấu hiệu & Hỏi–Đáp Lâm sàng",
    "u4_s3": "Khám Hệ Thần kinh Ngoại biên: Lưu ý Đau & Chức năng Cơ vòng",
    "u19_s2": "Khám Khớp háng: Phân loại & Điều trị Gãy cổ Xương đùi",
    "u20_s3": "Khám Khớp gối: Hỏi–Đáp Lâm sàng & Bệnh Paget",
    "u41_s2": "Đau lưng: Hỏi–Đáp Chẩn đoán Phân biệt & Chẩn đoán Hình ảnh",
    "u50_s2": "Tìm hiểu Lý do Không Tuân thủ Điều trị: Xử lý Tiêm thuốc & Tư vấn",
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


def normalize_unicode_and_ocr(s: str, slug: str) -> str:
    if not s:
        return s
    s = s.replace("\u00a0", " ").replace("\u037e", ";").replace("\ufb01", "fi").replace("\ufb02", "fl")
    s = s.replace("e\u00b4", "é")
    s = re.sub(r"(?<=[0-9α])\u00ad\s+", "-", s)
    s = re.sub(r"(?<=[A-Za-z])\u00ad\s+(?=[a-z])", "", s)
    s = s.replace("\u00ad", "-")

    if slug == "plastic-surgery-vol1-principles":
        s = re.sub(
            r"\(\$\\text\{Ca\}_\{10\}\(\\text\{PO\}_4\)_6\(\\text\{OH\}\)_2\$\)",
            "(Ca₁₀(PO₄)₆(OH)₂)",
            s,
        )
        s = re.sub(r"\*([^*\n]{2,80})\*", r"\1", s)
    elif slug in ("plastic-surgery-vol2-aesthetic", "plastic-surgery-vol3-craniofacial"):
        s = s.replace("**", "")
    elif slug == "hair-transplantation-avram-rogers":
        s = s.replace("3.53 đến 6.53 [?]", "3.5× đến 6.5×")
        s = re.sub(r"(\d+(?:\.\d+)?\s*cm)\s+3\s+(\d+(?:\.\d+)?\s*cm)\s*\[\?\]", r"\1 × \2", s)
        s = s.replace("103 [?]", "10×").replace("ALCS[?]", "ACLS")
        s = s.replace("2.46/3.58 3 100 ¼ 70 [?]", "2.46/3.58 × 100 = 70%")
        s = s.replace("mm2/cm2 3 100 [?]", "mm²/cm² × 100")
        s = s.replace("vuông da 3 100 [?]", "vuông da × 100")
    elif slug == "dermoscopy-hair-scalp-tosti-1e":
        s = re.sub(r"(?<=\S)(Hình\s+\d+\.\d+)\s+", r" \1 ", s)

    return re.sub(r"\s{2,}", " ", s).strip()


def strip_citations(s: str, slug: str) -> str:
    if slug in (
        "plastic-surgery-vol2-aesthetic",
        "plastic-surgery-vol3-craniofacial",
        "plastic-surgery-vol4-lower-trunk-burns",
        "plastic-surgery-vol5-breast",
        "plastic-surgery-vol6-hand",
    ):
        def _repl(m):
            prefix = s[max(0, m.start() - 14):m.start()]
            if re.search(r"(?:Hình|Bảng|Khung|Chương|Mục|Fig|Table|Case|study)\s*\d*$", prefix, re.I):
                return m.group(0)
            return m.group(1)

        s = re.sub(
            r"(?<!\d)([.,;?!)\"”])(\d{1,3}(?:[,–\-]\d{1,3})*)(?=(?:[\s.,;?!)\"”]|$))(?!:)",
            _repl,
            s,
        )
        if slug == "plastic-surgery-vol4-lower-trunk-burns":
            s = re.sub(r"(?<=\s)\[\d{1,3}(?:[,–\-]\s*\d{1,3})*\](?=[\s.,;])", "", s)
    elif slug in ("hair-transplantation-avram-rogers", "dermoscopy-hair-scalp-tosti-1e"):
        def _repl_at(m):
            prefix = s[max(0, m.start() - 14):m.start()]
            if re.search(r"(?:Hình|HÌNH|Bảng|BẢNG|H\.)\s*\d+\.$", prefix):
                return m.group(0)
            return ""

        s = re.sub(
            r"(?<!\d)(?<=[\.\,\;\)\'’”])\d{1,2}(?:[\,\-–]\d{1,2})*(?=\s|$|[\,\.\;\)\(])",
            _repl_at,
            s,
        )
        def _repl_word(m):
            prefix = s[max(0, m.start() - 6):m.start() + 3]
            if re.search(r"\b(?:hHb|cm|mm|CO|IL|CD|TGF|FGF|IGF|VEGF|TNF|IFN|EGF|BMP|Wnt)$", prefix):
                return m.group(0)
            return m.group(1)

        s = re.sub(
            r"([a-zà-ỹ]{3})\d{1,2}(?:[\,\-–]\d{1,2})*(?=\s+[a-zà-ỹ\(]|[\,\.]|$)",
            _repl_word,
            s,
        )

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def clean_watermarks_and_headers(s: str, slug: str) -> str:
    if slug in ("plastic-surgery-vol1-principles", "plastic-surgery-vol2-aesthetic", "plastic-surgery-vol3-craniofacial"):
        s = re.sub(
            r"(?:\b\d+\.e\d+\s*)+•\s*\d+\s+[^\n.•]{3,60}?(?=\s+\d+\.e\d+|\s+[a-zà-ỹ]|\s*$)",
            " ",
            s,
        )
        s = re.sub(r"\b\d+\.e\d+\b", "", s)
        s = re.sub(r"^Peter C\. Neligan\s+", "", s)
        s = re.sub(
            r"\s*\((?:©|Reproduced from|Trích lại từ|In lại với sự cho phép từ|Chỉnh sửa từ|Available online at:)[^)]{5,300}\)",
            "",
            s,
            flags=re.I,
        )
    elif slug in ("plastic-surgery-vol4-lower-trunk-burns", "plastic-surgery-vol5-breast", "plastic-surgery-vol6-hand"):
        s = re.sub(
            r"\s*Truy cập\s+(?:phần|các mục|tài liệu tham khảo|danh sách tài liệu tham khảo đầy đủ|nội dung bổ sung của chương này)[^.\n]{0,70}?trực tuyến(?:\s+tại)?\s*",
            " ",
            s,
            flags=re.I,
        )
        s = re.sub(r"\s*\(©[^)]*?(?:cho phép|được phép sử dụng)[^)]*\)\.?", "", s, flags=re.I)
        s = re.sub(r"\s*\((?:Reproduced|Adapted|From|Courtesy|Reprinted)[^)]{15,350}?\)\.?", "", s, flags=re.I)
    elif slug == "osces-medical-finals-khan":
        s = re.sub(r"OSCE cho kỳ thi cuối kỳ y khoa[\s\S]*?John Wiley & Sons, Ltd\.", "", s, flags=re.I)
    elif slug == "case-files-family-medicine":
        s = re.sub(
            r"(?:(?:Dữ liệu|Trích dẫn|Được chuyển thể)[^.]*\.\s*)?[^.]*Bản quyền\s*©[^.]*\.(?:\s*(?:Mọi quyền được bảo lưu|Bảo lưu mọi quyền)\.)?",
            "",
            s,
            flags=re.I,
        )
        s = re.sub(r"\s*Clinical Cases\s*$", "", s)
    elif slug == "handbook-family-medicine-mash":
        # Separate glued Nguồn: citation from body prose
        s = re.sub(
            r"^(Nguồn:\s*.+?(?:\(\d{4}[a-z]?\).*?(?:\d+[–-]\d+|\d{3,6}|phép\.)))\s+([A-ZÀ-Ỹ].+)$",
            r"\1 — \2",
            s,
        )

    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def is_noise_block(b: dict, slug: str) -> bool:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if not txt:
        return True

    if slug in ("plastic-surgery-vol1-principles", "plastic-surgery-vol2-aesthetic", "plastic-surgery-vol3-craniofacial"):
        if txt in ("* *", "* Trung gian Cao *"):
            return True
        if re.match(r"^In lại với sự cho phép từ .*©", txt, re.I) and len(txt) < 300:
            return True

    if slug in ("hair-transplantation-avram-rogers", "dermoscopy-hair-scalp-tosti-1e"):
        if t == "subheading" and re.match(
            r"^(?:Chương\s+\d+(?:\s+.+)?|CHƯƠNG\s+\d+\s*:.*|SOI DA (?:TRONG )?CÁC (?:RỐI LOẠN|BỆNH LÝ) TÓC VÀ DA ĐẦU|CHỈ MỤC)$",
            txt,
        ):
            return True
        if slug == "dermoscopy-hair-scalp-tosti-1e":
            if re.match(r"^(?:\d+\.\s*)?(?:\([a-e](?:[,\-–][a-e])?\)\s*){1,4}\.?$|^\d+\.\d+[a-e]\)\.?$", txt, re.I):
                return True

    if slug in ("osces-medical-finals-khan", "emergency-medicine-notes", "case-files-family-medicine"):
        if t == "paragraph" and not RE_VN.search(txt) and len(txt) < 120 and RE_LOWER.match(txt):
            if not re.search(r"https?://", txt):
                return True

    return False


def split_bullets_block(b: dict, slug: str) -> list[dict]:
    t = b.get("type", "")
    txt = b.get("text", "").strip()
    if t not in ("paragraph", "bullet"):
        return [b]

    if slug == "100-cases-acute-medicine-layne":
        m_hdr = re.match(
            r"^(ĐIỀU TRA|CUỘC ĐIỀU TRA|NHỮNG ĐIỂM CHÍNH|ĐIỂM QUAN TRỌNG|CÂU HỎI|CÂU TRẢ LỜI)\s*[•●]\s*(.+)$",
            txt,
        )
        if m_hdr:
            out = [{"type": "subheading", "text": m_hdr.group(1)}]
            for p in re.split(r"\s*[•●▪■]\s*", m_hdr.group(2)):
                if p.strip():
                    out.append({"type": "bullet", "text": p.strip()})
            return out
        m_intro = re.match(r"^(.+?:)\s*[•●]\s*(.+)$", txt)
        if m_intro:
            out = [{"type": "paragraph", "text": m_intro.group(1)}]
            for p in re.split(r"\s*[•●▪■]\s*", m_intro.group(2)):
                if p.strip():
                    out.append({"type": "bullet", "text": p.strip()})
            return out

    if slug == "emergency-medicine-notes":
        if re.match(r"^o\s+", txt):
            txt = "• " + txt[2:].strip()
            t = "bullet"
        if re.search(r"(?:^|\s)(?:•|§\s|o\s+(?=[A-ZÀ-Ỹ0-9(“\"\[=@–-]))", txt):
            parts = re.split(r"\s*(?:•|§\s+|(?<=[\s:])o\s+(?=[A-ZÀ-Ỹ0-9(“\"\[=@–-]))", txt)
            parts = [p.strip() for p in parts if p.strip()]
            if len(parts) >= 2:
                out = []
                if t == "paragraph" and not re.match(r"^(?:•|§|o\s)", b["text"].strip()):
                    out.append({"type": "paragraph", "text": parts[0]})
                    items = parts[1:]
                else:
                    items = parts
                for it in items:
                    out.append({"type": "bullet", "text": it})
                return out

    if slug == "case-files-family-medicine" and re.match(r"^Bảng\s+\d+[–-]\d+\s*•\s*", txt, re.I):
        return [b]

    # Standard • splitting across Plastic, Khan, Case Files, Layne, Mash
    if "•" in txt and (t == "bullet" or len(re.findall(r"\s*•\s+", txt)) >= 2 or re.match(r"^.+?:\s*•\s+", txt)):
        parts = re.split(r"\s*•\s+", txt)
        lead = parts[0].strip()
        items = [p.strip() for p in parts[1:] if p.strip()]
        if items:
            out = []
            if lead:
                out.append({"type": "bullet" if t == "bullet" else "paragraph", "text": lead})
            for it in items:
                out.append({"type": "bullet", "text": it})
            return out

    return [b]


def derive_section_title(sec: dict, ch_title: str, slug: str, blocks: list) -> str:
    cur = sec.get("title", "").strip()

    if slug == "osces-medical-finals-khan" and sec.get("id") in KHAN_GENERIC_TITLES:
        return KHAN_GENERIC_TITLES[sec["id"]]

    if slug == "case-files-family-medicine" and re.search(r"\(Phần\s+[23]\)", cur, re.I):
        base = re.sub(r"\s*\(Phần\s+[23]\)\s*$", "", cur, flags=re.I).strip()
        subs = [b.get("text", "").strip() for b in blocks if b.get("type") == "subheading"]
        if sec.get("id") == "u1_part1_p2":
            return "Phần I: Giải quyết Vấn đề Lâm sàng & Phương pháp Đọc"
        if any("TƯƠNG QUAN TRƯỜNG HỢP" in s for s in subs):
            return f"{base} — Tương quan Ca bệnh & Lượng giá"
        if any("PHƯƠNG PHÁP TIẾP CẬN" in s for s in subs):
            return f"{base} — Tiếp cận Lâm sàng & Lượng giá"
        if any("CÂU HỎI KIỂM TRA HIỂU BÀI" in s for s in subs):
            return f"{base} — Câu hỏi Lượng giá & Kinh nghiệm"

    is_gen = bool(RE_GENERIC_SEC.search(cur)) or cur == ch_title
    if not is_gen and slug != "plastic-surgery-vol6-hand":
        return cur

    # Plastic Vol 6 had round-robin mismatched titles -> always re-derive!
    for b in blocks:
        if b.get("type") == "subheading":
            t = b.get("text", "").strip()
            if len(t) >= 4 and not RE_STOP_SUB.match(t) and RE_VN.search(t) and not re.search(r"\(mục\s+\d+\)$", t, re.I):
                return clean_clause(t.title() if t.isupper() else t, 68)

    for b in blocks:
        if b.get("type") == "paragraph":
            txt = b.get("text", "").strip()
            m_col = re.match(r"^(?:o\s+)?([A-ZÀ-Ỹ“\"][^.:?!]{4,65}):", txt)
            if m_col:
                return clean_clause(m_col.group(1).strip("“\" "), 68)
            first_sent = re.split(r"[.?!]", txt)[0]
            if len(first_sent) >= 8 and RE_VN.search(first_sent):
                return clean_clause(first_sent, 68)

    return re.sub(r"\s*\((?:Phần|Mục)\s*\d+(?:/\d+)?\)\s*$", "", cur, flags=re.I).strip() or ch_title


def polish_book(slug: str, apply_changes: bool = False) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book(path)

    # Pre-chapter structural fixes
    if slug == "hair-transplantation-avram-rogers":
        for ch in data:
            cid = str(ch.get("id"))
            if cid in AVRAM_FULL_CHAPTERS:
                ch["title"] = AVRAM_FULL_CHAPTERS[cid]
    elif slug == "dermoscopy-hair-scalp-tosti-1e":
        # Move u1_s4 (Ch 2 opener) to Ch 2 and trim Index in u17_s2
        if len(data) >= 2 and len(data[0].get("sections", [])) >= 4:
            moved = data[0]["sections"].pop(3)
            data[1]["sections"].insert(0, moved)
        for sec in data[-1].get("sections", []):
            blks = sec.get("blocks", [])
            for i, b in enumerate(blks):
                if "Lưu ý: Số trang in nghiêng" in b.get("text", "") or (b.get("type") == "subheading" and b.get("text", "").strip() == "CHỈ MỤC"):
                    sec["blocks"] = blks[:i]
                    break

    orig_blocks = 0
    kept_blocks = 0
    titles_fixed = 0
    caps_fixed = 0

    for ch in data:
        new_sections = []
        used_titles = {}

        for sec_idx, sec in enumerate(ch.get("sections", [])):
            blocks = sec.get("blocks", [])
            orig_blocks += len(blocks)

            # Drop redundant first subheading in Vol 2 & Vol 6
            if slug in ("plastic-surgery-vol2-aesthetic", "plastic-surgery-vol6-hand") and blocks:
                b0 = blocks[0]
                if b0.get("type") == "subheading" and (
                    b0.get("text", "").strip() == sec.get("title", "").strip()
                    or b0.get("text", "").strip().startswith("Nội dung chuyên sâu –")
                ):
                    blocks = blocks[1:]

            cleaned = []
            for b in blocks:
                t = b.get("type", "")
                if t == "image":
                    nb = dict(b)
                    nb["caption"] = clean_watermarks_and_headers(
                        strip_citations(normalize_unicode_and_ocr(b.get("caption", ""), slug), slug),
                        slug,
                    )
                    cleaned.append(nb)
                    continue

                if t not in ("paragraph", "bullet", "subheading"):
                    cleaned.append(b)
                    continue

                s = normalize_unicode_and_ocr(b.get("text", ""), slug)
                s = strip_citations(s, slug)
                s = clean_watermarks_and_headers(s, slug)
                nb = dict(b)
                nb["text"] = s

                if is_noise_block(nb, slug):
                    continue

                # Layne broken subheading "23 APTT" -> paragraph
                if slug == "100-cases-acute-medicine-layne" and t == "subheading" and re.match(r"^\d+\s+[A-Z]{2,}$", s):
                    nb["type"] = "paragraph"
                    t = "paragraph"

                # Khan subheading with bullets -> split
                if slug == "osces-medical-finals-khan" and t == "subheading" and "•" in s:
                    parts = [p.strip() for p in re.split(r"\s*•\s+", s) if p.strip()]
                    cleaned.append({"type": "subheading", "text": parts[0]})
                    for it in parts[1:]:
                        cleaned.append({"type": "bullet", "text": it})
                    continue

                # Vol 3 broken subheading merge (581 fixes)
                if slug == "plastic-surgery-vol3-craniofacial" and t == "paragraph" and RE_LOWER.match(s) and cleaned and cleaned[-1].get("type") == "subheading":
                    cleaned[-1] = {"type": "paragraph", "text": f"{cleaned[-1]['text']} {s}".strip()}
                    continue

                # CDT Gastro & Mash truncated subheading tail re-attachment
                if slug in ("cdt-gastroenterology-hepatology-endoscopy", "handbook-family-medicine-mash") and t == "paragraph" and RE_LOWER.match(s) and cleaned and cleaned[-1].get("type") == "subheading":
                    if "—" in cleaned[-1]["text"]:
                        left, right = cleaned[-1]["text"].split("—", 1)
                        cleaned[-1]["text"] = left.strip()
                        s = f"{right.strip()} {s}".strip()
                        nb["text"] = s
                    else:
                        m_tail = re.match(r"^([a-zà-ỹ0-9,\-\(\)/\s]{1,75}?[.?]?)\s+([A-ZÀ-Ỹ].*)$", s)
                        if m_tail:
                            old_sub = cleaned[-1]["text"]
                            cleaned[-1]["text"] = f"{old_sub} {m_tail.group(1)}".strip()
                            if sec.get("title", "").strip() == old_sub:
                                sec["title"] = cleaned[-1]["text"]
                            nb["text"] = m_tail.group(2).strip()
                            s = nb["text"]

                # Split multi-bullet blobs
                expanded = split_bullets_block(nb, slug)
                for eb in expanded:
                    et = eb.get("type", "")
                    es = eb.get("text", "").strip()
                    if not es:
                        continue
                    # Merge unterminated bullet/paragraph + lowercase continuation
                    if (
                        et == "paragraph"
                        and cleaned
                        and cleaned[-1].get("type") in ("paragraph", "bullet")
                        and RE_LOWER.match(es)
                        and not RE_LOWER_EXCL.match(es)
                    ):
                        prev_txt = cleaned[-1]["text"]
                        if (not re.search(r'[.!?…:)"”»]$', prev_txt)) or re.search(r"\b(?:[A-Z]|ĐM|TM|TK|Dr|St|Fig)\.$", prev_txt):
                            cleaned[-1]["text"] = f"{prev_txt} {es}".strip()
                            continue
                    if cleaned and cleaned[-1].get("type") == et and cleaned[-1].get("text") == es:
                        continue
                    cleaned.append(eb)

            # Tosti 1e: propagate Hình X.Y captions to following images
            if slug == "dermoscopy-hair-scalp-tosti-1e":
                to_drop = set()
                for i, b in enumerate(cleaned):
                    if b.get("type") == "image" and re.match(r"^Hình minh họa trang \d+", b.get("caption", "")):
                        for back in (1, 2):
                            if i - back >= 0 and cleaned[i - back].get("type") == "paragraph":
                                ptxt = cleaned[i - back].get("text", "").strip()
                                m_fig = re.match(r"^(Hình\s+\d+\.\d+(?:\s*\([a-e,\-]+\))?)\s*(.*)", ptxt, re.I)
                                if m_fig:
                                    b["figureCode"] = m_fig.group(1)
                                    b["caption"] = clean_clause(ptxt, 220)
                                    caps_fixed += 1
                                    to_drop.add(i - back)
                                    break
                if to_drop:
                    cleaned = [b for i, b in enumerate(cleaned) if i not in to_drop]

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

            # Standardize section title
            new_title = derive_section_title(sec, ch.get("title", ""), slug, cleaned)
            if new_title != sec.get("title", ""):
                titles_fixed += 1
            if new_title in used_titles:
                used_titles[new_title] += 1
                new_title = f"{new_title} — Phần {used_titles[new_title]}"
            else:
                used_titles[new_title] = 1
            sec["title"] = new_title

            # Split > 40 para sections for strict_quality_audit compliance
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
                    ns["title"] = sec["title"] if k == 1 else f"{sec['title']} (phần tiếp {k})"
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
    print(f"=== polish_older_14_apps.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in OLDER_14_SLUGS:
        st = polish_book(slug, apply_changes=apply_mode)
        print(f"{st['slug']}: {st['orig']} -> {st['kept']} | titles={st['titles']} caps={st['caps']}")


if __name__ == "__main__":
    main()
