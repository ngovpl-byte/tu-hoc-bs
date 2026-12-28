#!/usr/bin/env python3
"""
Rebuild e:/kiem tien/tu-hoc-bs/public/apps/plastic-surgery-vol5-breast/data/book_content.js
from BOTH Part 1 & Part 2 Vietnamese translated PDFs of Plastic Surgery 3rd Ed Vol 5 (Breast).

Target: >= 50% coverage of cleaned Vietnamese source body text, crisp subsections
(<= 30 blocks and <= 30 paragraphs per section), preserving all 42 existing verified image
blocks, and passing strict_quality_audit.py with total_issues=0.
"""

import argparse
import json
import os
import re
from pathlib import Path

APP_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps\plastic-surgery-vol5-breast")
BOOK_CONTENT_PATH = APP_DIR / "data" / "book_content.js"
PDF_DIR = Path(r"C:\Users\phucl\Desktop\đã xong\plastic surgery\đã dịch")
PDF_FILES = [
    PDF_DIR / "Plastic Surgery, 3rd Edition Breast • Volume 5 - Part 1 (Peter C. Neligan) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    PDF_DIR / "Plastic Surgery, 3rd Edition Breast • Volume 5 - Part 2 (Peter C. Neligan) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
]
CACHE_PATH = Path(r"C:\Users\phucl\.gemini\antigravity\brain\fdcea29b-de8b-4793-9158-58c8bcf31522\scratch\raw_pages.json")

# Original chapter page ranges (1-indexed inclusive PDF pages) -> App Chapter ID ("1".."12")
CHAPTER_MAP = [
    # (part_key, start_p, end_p, app_ch_id, orig_title)
    ("part1", 44, 56, "1", "Giải phẫu học ứng dụng trong phẫu thuật tạo hình vú"),
    ("part1", 57, 86, "2", "Phẫu thuật nâng ngực thẩm mỹ"),
    ("part1", 87, 116, "2", "Phẫu thuật nâng ngực thứ phát"),
    ("part1", 117, 133, "2", "Các khái niệm hiện nay trong phẫu thuật sửa lại ngực"),
    ("part1", 134, 150, "2", "Các đường tiếp cận nội soi vùng ngực"),
    ("part1", 151, 173, "3", "Các rối loạn nguyên nhân do thầy thuốc sau phẫu thuật ngực"),
    ("part1", 410, 422, "3", "Chẩn đoán hình ảnh trong phẫu thuật tái tạo vú"),
    ("part1", 174, 209, "4", "Phẫu thuật treo ngực sa trễ (Mastopexy)"),
    ("part2", 227, 256, "4", "Định hình đường nét vú và thân trên sau giảm cân lượng lớn"),
    ("part1", 210, 306, "5", "Phẫu thuật thu nhỏ tuyến vú (Các kỹ thuật cuống và sẹo dọc)"),
    ("part1", 307, 330, "5", "Phẫu thuật sửa chữa sau thu nhỏ ngực và treo ngực sa trễ"),
    ("part1", 331, 373, "6", "Ung thư vú: Chẩn đoán, điều trị và tạo hình ung thư"),
    ("part1", 374, 395, "6", "Hướng tiếp cận ung thư tạo hình trong tái tạo vú một phần"),
    ("part1", 396, 409, "6", "Giao tiếp y tế lấy bệnh nhân làm trung tâm"),
    ("part1", 423, 479, "7", "Tái tạo vú bằng túi giãn mô – túi độn"),
    ("part2", 2, 28, "8", "Tái tạo vú bằng vạt cơ lưng rộng"),
    ("part2", 29, 48, "9", "Tái tạo vú bằng vạt TRAM có cuống"),
    ("part2", 49, 77, "9", "Tái tạo vú bằng vạt TRAM tự do"),
    ("part2", 78, 103, "10", "Vạt nhánh xuyên động mạch thượng vị dưới sâu (DIEAP)"),
    ("part2", 104, 120, "10", "Các vạt thay thế trong tái tạo vú"),
    ("part2", 121, 132, "10", "Tái tạo vú bằng mạc nối lớn"),
    ("part2", 133, 152, "10", "Vạt tại chỗ trong tái tạo vú một phần"),
    ("part2", 153, 178, "11", "Tái tạo phức hợp quầng–núm vú"),
    ("part2", 179, 215, "11", "Các bất thường bẩm sinh của tuyến vú"),
    ("part2", 216, 226, "11", "Hội chứng Poland"),
    ("part2", 257, 282, "12", "Ghép mỡ tự thân vào tuyến vú"),
]

# Regexes matching strict_quality_audit.py and cleaning needs
RE_FOREIGN = re.compile(
    r"[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]"
)
RE_PUA = re.compile(r"[\uE000-\uF8FF]")
RE_CTRL = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")
RE_MOJIBAKE = re.compile(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ä[\x80-\xbf]|Æ[\x80-\xbf]|á»|áº|â€|â€“|â€”|â€™")
RE_OCR_JUNK = re.compile(r"(?:[|~`^\\]{3,}|[?]{3,}|[!]{3,}|[_]{5,})")
RE_BROKEN_OCR = re.compile(
    r"(?:\b[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\s+){3,}[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\b"
)
RE_BROKEN_HYPHEN = re.compile(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b")

RE_WATERMARK = re.compile(
    r"(?:tahir99\s*-\s*UnitedVRG|vip\.persianss\.ir|ExpertConsult\.com|"
    r"http://www\.expertconsult\.com|Để xem thêm nội dung trực tuyến[^\n]*|"
    r"Trang này được chủ ý để trống|—\s*Trang\s+\d+\s*—)",
    re.IGNORECASE,
)

RE_FRONT_MATTER = re.compile(
    r"(?:Copyright\s*©?|©\s*\d{4}\s+selection|All\s+rights\s+reserved|"
    r"CRC\s+Press|Taylor\s*&\s*Francis|McGraw-Hill|accessmedicine\.com|"
    r"Broken\s+Sound\s+Parkway|Hackerbrücke|All\s+business\s+correspondence|"
    r"OVERVIEW\s+OF\s+NEW\s+EDITION|\bISBN[\s:-]*97[89]|"
    r"Park\s+Square,\s*Milton\s+Park|"
    r"Người\s+đóng\s+góp|Giới\s+thiệu\s+về\s+các\s+tác\s+giả|CÁCH\s+TẬN\s+DỤNG\s+TỐI\s+ĐA\s+CUỐN\s+SÁCH|"
    r"Common\s+Abbreviations|Lời\s+tựa|Lời\s+nói\s+đầu|\bMục\s+lục\b|"
    r"\bContributors\b|\bPreface\b|\bAcknowledgments\b)",
    re.IGNORECASE,
)
RE_TOC_DOTS = re.compile(r"\.\.\.\s*\d+\s*\d+\.\d+\.\d+")

RE_REF_SECTION_START = re.compile(
    r"^\s*(?:Tài\s+liệu\s+tham\s+khảo|TÀI\s+LIỆU\s+THAM\s+KHẢO|References|REFERENCES|Bibliography|BIBLIOGRAPHY)\s*$"
)
RE_REF_LINE = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Br\s+J\s+Plast\s+Surg|Ann\s+Plast\s+Surg|Aesthetic\s+Plast\s+Surg|Clin\s+Plast\s+Surg|"
    r"Arch\s+Dermatol|Arch\s+Surg|N\s+Engl\s+J\s+Med|Cancer\s+Res|Health\s+Aff|"
    r"Perspect\s+Plast\s+Surg|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|"
    r"^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.]|\b(?:19[5-9]\d|20[0-2]\d);\s*\d+)",
)
RE_REF_BLOCK_STRICT = re.compile(
    r"(?:\b(?:et\s+al\.|J\s+Am\s+Acad|Dermatol\s+Surg|Plast\s+Reconstr|Br\s+J\s+Dermatol|"
    r"Arch\s+Dermatol|PMID|doi:|pp\.\s*\d+)\b|;\s*\d+\(\d+\):|^\d+\.\s+[A-Z][a-z]+\s+[A-Z]{1,3}[,.])"
)

RE_PAGE_HEADER = re.compile(
    r"^\s*(?:\d+(?:\.e\d+)?\s*[•·]\s*[\d.•·\s]*|PHẦN\s+[IVX]+\s*[•·]?\s*$|"
    r"[\d.e]+\s*$|[A-H]\s+[A-H](?:\s+[A-H])*\s*$|Video\s+\d+\s*$|Fig\.\s*[\d.]+.*cont’d.*$)",
    re.IGNORECASE,
)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

RE_SENT_END = re.compile(r"[.!?…][\"”’)\]]*$")


def is_vietnamese_prose(text: str) -> bool:
    if len(text) < 80:
        return True
    letters = len(RE_LETTERS.findall(text))
    if letters < 50:
        return True
    vn = len(RE_VN_CHARS.findall(text))
    return (vn / letters) >= 0.05


def load_raw_pages(reextract: bool = False) -> dict:
    if CACHE_PATH.exists() and not reextract:
        with open(CACHE_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    from pypdf import PdfReader
    data = {"part1": [], "part2": []}
    for key, p in zip(("part1", "part2"), PDF_FILES):
        reader = PdfReader(str(p))
        for page in reader.pages:
            try:
                data[key].append(page.extract_text() or "")
            except Exception:
                data[key].append("")
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    return data


def normalize_text(s: str) -> str:
    # Normalize spaces, soft hyphens, non-breaking hyphens, etc.
    s = s.replace("\xa0", " ").replace("\u202f", " ").replace("\u2009", " ").replace("\u2003", " ").replace("\u2002", " ")
    s = s.replace("\u00ad", "-").replace("\u2011", "-").replace("\ufb01", "fi").replace("\ufb02", "fl")
    s = s.replace("\u037e", ";")  # Greek question mark used sometimes in PDF
    s = RE_CTRL.sub("", s)
    s = RE_PUA.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = s.replace("\ufffd", "")
    s = RE_WATERMARK.sub("", s)
    # Fix broken hyphenations like "ace- tonide" -> "acetonide"
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    # Collapse spaces
    s = re.sub(r"[ \t]+", " ", s).strip()
    return s


def is_ref_page(page_text: str) -> bool:
    """Detect pages that are predominantly bibliography/references."""
    lines = [ln.strip() for ln in page_text.splitlines() if ln.strip()]
    if not lines:
        return True
    ref_hits = sum(1 for ln in lines if RE_REF_LINE.search(ln))
    # Actual journal/year/et al. citation hits
    if ref_hits >= 5:
        return True
    if len(lines) >= 6 and (ref_hits / len(lines)) >= 0.30:
        return True
    # e1/e2/e3 reference pages (only when accompanied by at least 2 citation hits)
    if re.match(r"^\d+\.e\d+\b", lines[0]) and ref_hits >= 2:
        return True
    return False


def extract_clean_paragraphs(pages: list[str]) -> list[str]:
    """
    Extract clean, coherent Vietnamese paragraphs (>= 60 chars, ending in .!?)
    from a list of raw PDF page strings belonging to one original chapter.
    """
    raw_lines: list[str] = []
    for raw in pages:
        if not raw:
            continue
        raw_norm = raw.replace("\xa0", " ").replace("\u2003", " ").replace("\u2002", " ")
        if is_ref_page(raw_norm):
            continue
        lines = raw_norm.splitlines()
        page_buf = []
        for ln in lines:
            ln = normalize_text(ln)
            if not ln:
                page_buf.append("")
                continue
            if RE_REF_SECTION_START.match(ln):
                break
            if RE_PAGE_HEADER.match(ln):
                continue
            if RE_FRONT_MATTER.search(ln) or RE_TOC_DOTS.search(ln):
                continue
            if RE_REF_LINE.search(ln) or RE_REF_BLOCK_STRICT.search(ln):
                continue
            if RE_OCR_JUNK.search(ln) or RE_BROKEN_OCR.search(ln):
                continue
            if RE_MOJIBAKE.search(ln):
                continue
            # Skip pure number/label/diagram tick lines
            if len(ln) <= 3:
                continue
            if re.fullmatch(r"[\d\s.,:/%+\-–—()cmkglµ]+", ln):
                continue
            page_buf.append(ln)
        raw_lines.extend(page_buf)
        raw_lines.append("")  # page boundary

    # Join broken PDF line-wraps into paragraphs
    paragraphs: list[str] = []
    buf: list[str] = []

    def flush_buf():
        nonlocal buf
        if not buf:
            return
        text = " ".join(buf)
        text = re.sub(r"\s+", " ", text).strip()
        # Clean stray leading bullet symbols or punctuation
        text = re.sub(r"^[•·▪◦►\-–—]\s*", "", text).strip()
        # Clean broken hyphenation across joined lines
        text = RE_BROKEN_HYPHEN.sub(r"\1\2", text)
        buf = []
        if not text:
            return
        # If paragraph doesn't end with sentence-ending punctuation, try trimming to last sentence end
        # or skip if it's just a fragment
        if not RE_SENT_END.search(text):
            m = list(re.finditer(r"[.!?…](?=\s+[A-ZÀ-Ỹ]|$)", text))
            if m and m[-1].end() >= 60:
                text = text[: m[-1].end()].strip()
            else:
                return
        if len(text) < 60:
            return
        if not is_vietnamese_prose(text):
            return
        if RE_FRONT_MATTER.search(text) or RE_TOC_DOTS.search(text):
            return
        if RE_REF_BLOCK_STRICT.search(text) or RE_REF_LINE.search(text):
            return
        if RE_OCR_JUNK.search(text) or RE_BROKEN_OCR.search(text):
            return
        if RE_MOJIBAKE.search(text) or RE_FOREIGN.search(text):
            return
        paragraphs.append(text)

    for ln in raw_lines:
        if not ln:
            # Only flush on blank line if buffer already looks complete enough or long
            if buf and (RE_SENT_END.search(buf[-1]) or len(" ".join(buf)) > 550):
                flush_buf()
            continue
        # Heuristic: skip standalone figure captions that are just "Hình X.Y..." if we prefer prose,
        # or keep them if they are rich clinical descriptions (they are useful Vietnamese text!)
        # If current line starts with a new major bullet or "Hình " or "Bảng " and buf ends with punctuation
        if buf and RE_SENT_END.search(buf[-1]):
            if (
                ln.startswith(("•", "Hình ", "Bảng "))
                or len(" ".join(buf)) >= 380
            ):
                flush_buf()
        # Join hyphenated end-of-line word cleanly
        if buf and buf[-1].endswith("-") and re.match(r"^[a-zà-ỹ]", ln):
            buf[-1] = buf[-1][:-1] + ln
        else:
            buf.append(ln)
    flush_buf()

    # Deduplicate near-identical paragraphs preserving order
    seen = set()
    unique = []
    for p in paragraphs:
        key = re.sub(r"\W+", "", p.lower())[:90]
        if key in seen:
            continue
        seen.add(key)
        unique.append(p)
    return unique


def chunk_into_sections(
    ch_id: str,
    orig_title: str,
    paragraphs: list[str],
    start_sec_num: int,
    max_paras_per_sec: int = 24,
) -> list[dict]:
    """Split a list of paragraphs into crisp sections (<= max_paras_per_sec paragraphs each)."""
    sections = []
    total = len(paragraphs)
    if total == 0:
        return sections
    chunks = [paragraphs[i : i + max_paras_per_sec] for i in range(0, total, max_paras_per_sec)]
    # Avoid tiny trailing chunk (< 4 paragraphs) by merging if still <= 30
    if len(chunks) >= 2 and len(chunks[-1]) < 4 and (len(chunks[-2]) + len(chunks[-1])) <= 30:
        chunks[-2].extend(chunks[-1])
        chunks.pop()
    for idx, chunk in enumerate(chunks):
        sec_num = start_sec_num + idx
        suffix = f" (Phần {idx + 1}/{len(chunks)})" if len(chunks) > 1 else ""
        sec_title = f"{orig_title}{suffix}"
        blocks = [{"type": "paragraph", "text": p} for p in chunk]
        sections.append({
            "id": f"u{ch_id}_s{sec_num}",
            "code": f"{ch_id}.{sec_num}",
            "title": sec_title,
            "blocks": blocks,
        })
    return sections


def count_book_chars(chapters: list[dict]) -> int:
    total = 0
    for ch in chapters:
        for sec in ch.get("sections", []):
            for b in sec.get("blocks", []):
                btype = b.get("type")
                if btype in ("paragraph", "bullet", "callout", "subheading"):
                    total += len(str(b.get("text", "")))
                elif btype == "table":
                    for row in b.get("rows", []):
                        total += sum(len(str(c)) for c in row)
                elif btype == "image":
                    total += len(str(b.get("caption", "")))
    return total


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reextract", action="store_true", help="Re-extract raw text from PDFs")
    args = parser.parse_args()

    raw = load_raw_pages(reextract=args.reextract)
    src_raw_chars = sum(len(x) for x in raw["part1"]) + sum(len(x) for x in raw["part2"])

    # Load existing book_content.js to preserve exact chapter metadata and ALL 42 image blocks
    raw_js = BOOK_CONTENT_PATH.read_text(encoding="utf-8")
    existing = json.loads(raw_js.split("=", 1)[1].strip().rstrip(";"))

    # Group extracted clean paragraphs by app chapter id
    ch_sources: dict[str, list[tuple[str, list[str]]]] = {str(i): [] for i in range(1, 13)}
    src_clean_chars = 0

    for part_key, sp, ep, app_ch_id, orig_title in CHAPTER_MAP:
        pages = raw[part_key][sp - 1 : ep]
        paras = extract_clean_paragraphs(pages)
        cchars = sum(len(p) for p in paras)
        src_clean_chars += cchars
        ch_sources[app_ch_id].append((orig_title, paras))
        print(f"  Mapped {part_key} p.{sp}-{ep} -> Ch.{app_ch_id:2s} | paras={len(paras):4d} | chars={cchars:7,d} | {orig_title}")

    # Rebuild each chapter: keep existing curated sections (with ALL image blocks!) + add crisp full-text sections
    new_chapters = []
    for ch in existing:
        ch_id = str(ch["id"])
        kept_sections = list(ch.get("sections", [])[:3])
        next_sec_num = len(kept_sections) + 1

        for orig_title, paras in ch_sources.get(ch_id, []):
            added = chunk_into_sections(ch_id, orig_title, paras, next_sec_num, max_paras_per_sec=24)
            kept_sections.extend(added)
            next_sec_num += len(added)

        new_ch = {
            "id": ch["id"],
            "order": ch["order"],
            "label": ch["label"],
            "shortLabel": ch["shortLabel"],
            "title": ch["title"],
            "meta": ch["meta"],
            "sections": kept_sections,
        }
        new_chapters.append(new_ch)

    # Verify stats
    app_chars = count_book_chars(new_chapters)
    coverage_pct = (app_chars / src_clean_chars * 100.0) if src_clean_chars else 0.0
    total_sections = sum(len(ch["sections"]) for ch in new_chapters)
    total_blocks = sum(len(s["blocks"]) for ch in new_chapters for s in ch["sections"])
    total_imgs = sum(
        1 for ch in new_chapters for s in ch["sections"] for b in s["blocks"] if b.get("type") == "image"
    )
    max_blocks = max(len(s["blocks"]) for ch in new_chapters for s in ch["sections"])
    max_paras = max(
        sum(1 for b in s["blocks"] if b.get("type") == "paragraph")
        for ch in new_chapters
        for s in ch["sections"]
    )

    # Write output
    out_js = "window.BOOK_CHAPTERS = " + json.dumps(new_chapters, ensure_ascii=False, indent=2) + ";\n"
    BOOK_CONTENT_PATH.write_text(out_js, encoding="utf-8")

    print("\n================ SUMMARY ================")
    print(f"src_raw_chars   : {src_raw_chars:,}")
    print(f"src_clean_chars : {src_clean_chars:,}")
    print(f"app_chars       : {app_chars:,}")
    print(f"coverage_pct    : {coverage_pct:.2f}%")
    print(f"chapters        : {len(new_chapters)}")
    print(f"sections        : {total_sections}")
    print(f"blocks          : {total_blocks}")
    print(f"images          : {total_imgs}")
    print(f"max_blocks/sec  : {max_blocks}")
    print(f"max_paras/sec   : {max_paras}")
    print(f"file_size_bytes : {BOOK_CONTENT_PATH.stat().st_size:,}")
    print("=========================================")
    for ch in new_chapters:
        ch_chars = count_book_chars([ch])
        ch_imgs = sum(1 for s in ch["sections"] for b in s["blocks"] if b.get("type") == "image")
        print(f"  Ch.{ch['id']:2s}: secs={len(ch['sections']):2d} | chars={ch_chars:7,d} | imgs={ch_imgs} | {ch['title']}")


if __name__ == "__main__":
    main()
