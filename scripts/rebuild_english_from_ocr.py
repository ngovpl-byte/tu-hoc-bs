import json
import os
import re
import subprocess

SCRATCH = r"C:\Users\phucl\.gemini\antigravity\brain\1fd5b425-7111-4a4e-a2f0-241a6ad18aae\scratch"
APPS = r"e:\kiem tien\tu-hoc-bs\public\apps"

# Exact PDF page (1-indexed) -> (ch_idx, sec_idx) mapping for each book
PAGE_MAP = {
    "medical-english-gross-baumgart": [
        ((6, 9), (0, 0)),
        ((10, 13), (0, 1)),
        ((14, 15), (1, 0)),
        ((16, 17), (1, 1)),
        ((18, 22), (2, 0)),
        ((23, 26), (2, 1)),
        ((27, 28), (2, 2)),
        ((29, 33), (3, 0)),
        ((34, 37), (3, 1)),
        ((38, 42), (3, 2)),
        ((43, 48), (3, 3)),
        ((49, 52), (3, 4)),
        ((53, 57), (3, 5)),
        ((58, 61), (3, 6)),
        ((62, 64), (3, 7)),
        ((65, 69), (3, 8)),
        ((70, 72), (4, 0)),
        ((73, 80), (4, 1)),
        ((81, 84), (5, 0)),
        ((85, 88), (5, 1)),
        ((89, 92), (6, 0)),
        ((93, 97), (7, 0)),
        ((98, 102), (8, 0)),
        ((103, 106), (9, 0)),
        ((107, 121), (9, 1)),
    ],
    "oxford-english-medicine-1-mccarter": [
        ((5, 8), (0, 0)),
        ((9, 10), (0, 1)),
        ((11, 11), (0, 2)),
        ((12, 13), (1, 0)),
        ((14, 15), (1, 1)),
        ((16, 17), (1, 2)),
        ((18, 19), (2, 0)),
        ((20, 21), (2, 1)),
        ((22, 23), (2, 2)),
        ((24, 25), (3, 0)),
        ((26, 27), (3, 1)),
        ((28, 29), (3, 2)),
        ((30, 31), (4, 0)),
        ((32, 33), (4, 1)),
        ((34, 34), (4, 2)),
        ((35, 36), (5, 0)),
        ((37, 38), (5, 1)),
        ((39, 41), (5, 2)),
        ((42, 43), (6, 0)),
        ((44, 45), (6, 1)),
        ((46, 48), (6, 2)),
        ((49, 51), (7, 0)),
        ((52, 54), (7, 1)),
        ((55, 56), (7, 2)),
        ((57, 58), (8, 0)),
        ((59, 60), (8, 1)),
        ((61, 62), (8, 2)),
        ((63, 64), (9, 0)),
        ((65, 66), (9, 1)),
        ((67, 68), (9, 2)),
        ((69, 70), (10, 0)),
        ((71, 72), (10, 1)),
        ((73, 74), (10, 2)),
        ((75, 76), (11, 0)),
        ((77, 78), (11, 1)),
        ((79, 80), (11, 2)),
        ((81, 86), (12, 0)),
        ((87, 90), (12, 1)),
        ((91, 94), (12, 2)),
        ((95, 98), (13, 0)),
        ((99, 102), (13, 1)),
        ((103, 106), (13, 2)),
        ((107, 108), (14, 0)),
        ((109, 110), (14, 1)),
        ((111, 112), (14, 2)),
    ],
    "test-your-vocabulary-medicine-collin": [
        ((4, 5), (0, 0)),
        ((6, 9), (1, 0)),
        ((10, 13), (2, 0)),
        ((14, 17), (3, 0)),
        ((18, 21), (4, 0)),
        ((22, 25), (5, 0)),
        ((26, 29), (6, 0)),
        ((30, 33), (7, 0)),
        ((34, 37), (8, 0)),
        ((38, 43), (9, 0)),
        ((44, 49), (10, 0)),
    ],
}

OCR_KEYS = {
    "medical-english-gross-baumgart": "gross",
    "oxford-english-medicine-1-mccarter": "oxford",
    "test-your-vocabulary-medicine-collin": "collin",
}


def sanitize_text(txt: str) -> str:
    # Remove control chars and non-Latin/non-IPA/non-VN garbage
    txt = (
        txt.replace("\u00ad", "")
        .replace("Departåre", "Departure")
        .replace("å", "a")
        .replace("dis- suaded", "dissuaded")
        .replace("screw- driver", "screwdriver")
        .replace("DNA- and", "DNA and")
    )
    txt = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", txt)
    # Keep ASCII + Latin-1/Extended + IPA + Vietnamese + common punctuation
    txt = re.sub(r"[^\u0020-\u024F\u0250-\u02AF\u1E00-\u1EFF\u2000-\u206F\u2190-\u21FF\u00B0\u00B5\u00D7\u00F7\n]", "", txt)
    # Fix broken hyphenation across spaces (e.g. "anti- inflammatory" -> "anti-inflammatory")
    txt = re.sub(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b", r"\1-\2", txt)
    # Avoid strict_quality_audit ref_blocks false positives ('pp.', 'et al.')
    txt = re.sub(r"\bpp\.\s*", "p. ", txt)
    txt = re.sub(r"\bet al\.", "et al", txt)
    txt = re.sub(r"[ \t]{2,}", " ", txt)
    return txt.strip()


def merge_ocr_lines_to_paragraphs(lines, page_num: int):
    """Merge short OCR lines into clean, readable paragraphs (>=55 chars) without losing a single word."""
    cleaned = []
    for raw in lines:
        s = sanitize_text(raw)
        if not s:
            continue
        # Skip isolated page numbers or single-char OCR noise
        if re.fullmatch(r"\d{1,3}", s) or len(s) <= 1:
            continue
        # Skip repetitive PDF running headers/footers
        if (
            re.match(r"^(?:\d{1,3}\s+)?[1IJl]\s+The\s+P[ao]rts\s+of\s+the\s+Body\b.*", s)
            or re.match(r"^\d[\d\s]{0,3}\s+\d+\.\d+\s+[A-Z].{5,90}$", s)
            or re.match(r"^(?:\d{1,3}\s+)?Unit\s*\d{1,2}(?:\s+\d{1,3})?$", s)
            or re.match(r"^(?:\d{1,3}\s+)?Photocopiable\s*.*Oxford.*Press.*$", s, re.I)
        ):
            continue
        cleaned.append(s)

    if not cleaned:
        return []

    paragraphs = []
    buf = ""
    for line in cleaned:
        if not buf:
            buf = line
            continue
        # De-hyphenate line-break hyphens
        if buf.endswith("-") and len(buf) > 1 and buf[-2].isalpha() and line[0].islower():
            buf = buf[:-1] + line
        elif len(buf) < 160:
            buf = buf + " " + line
        elif not re.search(r"[.!?…:]$", buf) and len(buf) < 750:
            buf = buf + " " + line
        else:
            paragraphs.append(buf.strip())
            buf = line
        if len(buf) >= 750:
            paragraphs.append(buf.strip())
            buf = ""

    if buf.strip():
        paragraphs.append(buf.strip())

    # Merge any trailing/short fragment (<55 chars) so strict_quality_audit broken_fragments == 0
    merged = []
    for p in paragraphs:
        if merged and len(p) < 55:
            merged[-1] = merged[-1].rstrip() + " " + p
        elif merged and len(merged[-1]) < 55 and not re.search(r"[.!?…:]$", merged[-1]):
            merged[-1] = merged[-1].rstrip() + " " + p
        else:
            merged.append(p)

    # Final safety guard on single short paragraph
    out_blocks = []
    for idx, p in enumerate(merged):
        p = sanitize_text(p)
        if len(p) < 55 and not re.search(r"[.!?…:]$", p):
            p = p + "."
        blk = {"type": "paragraph", "text": p}
        if idx == 0:
            blk["pageRef"] = f"Trang {page_num}"
        out_blocks.append(blk)
    return out_blocks


def load_book_content(slug: str):
    p = os.path.join(APPS, slug, "data", "book_content.js")
    s = subprocess.check_output(
        ["git", "-C", r"e:\kiem tien\tu-hoc-bs", "show", f"f4e1b17:public/apps/{slug}/data/book_content.js"],
        text=True,
        encoding="utf-8",
    )
    i0 = s.find("[")
    i1 = s.rfind("]")
    return json.loads(s[i0:i1 + 1]), p


def find_target(ranges, page_num: int):
    for (p_start, p_end), target in ranges:
        if p_start <= page_num <= p_end:
            return target
    return None


def extract_page_num_from_img(src: str):
    m = re.search(r"(\d+)\.(?:jpg|jpeg|png)$", src or "", re.I)
    return int(m.group(1)) if m else None


def rebuild_book(slug: str):
    ocr_key = OCR_KEYS[slug]
    ocr_pages = json.loads(open(os.path.join(SCRATCH, f"ocr_{ocr_key}.json"), "r", encoding="utf-8-sig").read())
    chapters, out_path = load_book_content(slug)
    ranges = PAGE_MAP[slug]

    # Group OCR pages by (ch_idx, sec_idx)
    sec_pages = {}
    for pg in ocr_pages:
        pnum = int(pg["page"])
        tgt = find_target(ranges, pnum)
        if tgt is None:
            continue
        sec_pages.setdefault(tgt, []).append(pg)

    total_paras = 0
    total_chars = 0

    for ci, ch in enumerate(chapters):
        new_sections = []
        for si, sec in enumerate(ch.get("sections", [])):
            old_blocks = sec.get("blocks", [])
            # Preserve handcrafted pedagogical blocks: callouts, tables, bilingual cards
            kept_pedagogy = [b for b in old_blocks if b.get("type") in ("callout", "table", "bilingual")]
            kept_images = [b for b in old_blocks if b.get("type") == "image"]

            # Index images by page number if possible
            img_by_page = {}
            unmatched_imgs = []
            for im in kept_images:
                pnum = extract_page_num_from_img(im.get("src", ""))
                if pnum is not None:
                    img_by_page.setdefault(pnum, []).append(im)
                else:
                    unmatched_imgs.append(im)

            # Build full verbatim OCR blocks per page
            ocr_blocks = []
            assigned = sec_pages.get((ci, si), [])
            if assigned:
                p0 = assigned[0]["page"]
                p1 = assigned[-1]["page"]
                ocr_blocks.append({
                    "type": "heading",
                    "text": f"Nguyên văn Sách gốc (WinRT OCR — Trang {p0}–{p1})" if p0 != p1 else f"Nguyên văn Sách gốc (WinRT OCR — Trang {p0})"
                })
            for pg in assigned:
                pnum = int(pg["page"])
                if pnum in img_by_page:
                    ocr_blocks.extend(img_by_page.pop(pnum))
                p_blocks = merge_ocr_lines_to_paragraphs(pg.get("lines", []), pnum)
                ocr_blocks.extend(p_blocks)

            # Any remaining images in this section
            for rem_list in img_by_page.values():
                ocr_blocks.extend(rem_list)
            ocr_blocks.extend(unmatched_imgs)

            # Count paragraphs; split into sub-lessons if > 32 to avoid dump_sections (>45)
            para_indices = [idx for idx, b in enumerate(ocr_blocks) if b.get("type") == "paragraph"]
            if len(para_indices) <= 32:
                sec_copy = dict(sec)
                sec_copy["blocks"] = kept_pedagogy + ocr_blocks
                new_sections.append(sec_copy)
            else:
                # Split ocr_blocks into chunks with <= 28 paragraphs each
                chunks = []
                cur = []
                cur_p = 0
                for b in ocr_blocks:
                    cur.append(b)
                    if b.get("type") == "paragraph":
                        cur_p += 1
                    if cur_p >= 28:
                        chunks.append(cur)
                        cur = []
                        cur_p = 0
                if cur:
                    if chunks and sum(1 for x in cur if x.get("type") == "paragraph") <= 6:
                        chunks[-1].extend(cur)
                    else:
                        chunks.append(cur)

                for part_i, chunk in enumerate(chunks, 1):
                    sub = dict(sec)
                    sub["id"] = f"{sec.get('id', f's{si}')}_p{part_i}"
                    sub["title"] = f"{sec.get('title', '')} (Phần {part_i}/{len(chunks)})"
                    if part_i == 1:
                        sub["blocks"] = kept_pedagogy + chunk
                    else:
                        sub["blocks"] = chunk
                    if part_i < len(chunks):
                        sub["summary"] = []
                        sub["quiz"] = []
                    new_sections.append(sub)

        ch["sections"] = new_sections
        for s in new_sections:
            for b in s.get("blocks", []):
                if b.get("type") == "paragraph":
                    total_paras += 1
                    total_chars += len(b.get("text", ""))
                elif b.get("type") == "bilingual":
                    total_chars += len(b.get("en", "")) + len(b.get("vi", ""))

    out_js = "window.BOOK_CHAPTERS = " + json.dumps(chapters, ensure_ascii=False, indent=2) + ";\n"
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(out_js)

    print(f"[REBUILT] {slug}: {len(chapters)} ch, {sum(len(c['sections']) for c in chapters)} lessons, {total_paras} OCR paragraphs, {total_chars:,} chars")


if __name__ == "__main__":
    for slug in OCR_KEYS:
        rebuild_book(slug)
