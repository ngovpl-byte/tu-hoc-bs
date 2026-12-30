#!/usr/bin/env python3
"""Strict automated quality audit for all local apps in public/apps/."""

import argparse
import json
import os
import re
import sys
from pathlib import Path
from PIL import Image, ImageStat

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
ENGLISH_APPS = {
    "medical-english-gross-baumgart",
    "test-your-vocabulary-medicine-collin",
    "oxford-english-medicine-1-mccarter",
    "oxford-english-nursing-1-grice",
    "english-in-medicine-ump-hcmc",
    "medical-english-clear-simple-hull",
}

DATA_VARS = [
    ("book_meta.js", "BOOK_META"),
    ("book_content.js", "BOOK_CHAPTERS"),
    ("slides_data.js", "SLIDES_DATA"),
    ("mcq_data.js", "MCQ_DATA"),
    ("image_quiz_data.js", "IMAGE_QUIZ_DATA"),
    ("essay_data.js", "ESSAY_DATA"),
    ("glossary_data.js", "GLOSSARY_DATA"),
]

# Regexes
RE_MOJIBAKE = re.compile(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ä[\x80-\xbf]|Æ[\x80-\xbf]|á»|áº|â€|â€“|â€”|â€™")
RE_FOREIGN = re.compile(
    r"[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]"
)
RE_PUA = re.compile(r"[\uE000-\uF8FF]")
RE_CTRL = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")
RE_OCR_JUNK = re.compile(
    r"(?:[|~`^\\]{3,}|[?]{3,}|[!]{3,}|[_]{5,})"
)
# Broken OCR single-letter words like "t p hal a ilitate a av rable"
RE_BROKEN_OCR = re.compile(
    r"(?:\b[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\s+){3,}[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\b"
)
# Broken hyphenation across spaces like "ace- tonide"
RE_BROKEN_HYPHEN = re.compile(r"\b[a-zA-Z]{2,}-\s+[a-z]{3,}\b")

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

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")


def parse_js_data(path: Path):
    text = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.[A-Z0-9_]+\s*=\s*", text)
    if not m:
        raise ValueError(f"{path.name}: missing window.XXX = prefix")
    payload = text[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def iter_strings(obj, prefix=""):
    if isinstance(obj, str):
        yield prefix, obj
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            yield from iter_strings(item, f"{prefix}[{i}]")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from iter_strings(v, f"{prefix}.{k}" if prefix else k)


def is_exempt_english(field_path: str, s: str, slug: str) -> bool:
    if slug in ENGLISH_APPS:
        return True
    if field_path.startswith("book_meta.") and (
        "bookCitation" in field_path or "appTitle" in field_path or "badge" in field_path
    ):
        return True
    if ".en" in field_path or field_path.endswith("en"):
        return True
    # Pure image/URL paths
    if s.startswith(("http://", "https://", "images/", "assets/", "data:")):
        return True
    # Chemical formulas or short code-like identifiers
    if "COOH" in s or "pKa" in s or re.fullmatch(r"[A-Z0-9\s,./+\-–—()=%]+", s):
        return True
    return False


def audit_app(app_dir: Path) -> dict:
    slug = app_dir.name
    issues = []
    stats = {
        "syntax_errors": 0,
        "encoding_errors": 0,
        "foreign_chars": 0,
        "ocr_junk": 0,
        "front_matter": 0,
        "ref_blocks": 0,
        "broken_fragments": 0,
        "dump_sections": 0,
        "untranslated_en": 0,
        "img_missing": 0,
        "img_corrupt": 0,
        "img_blank": 0,
        "img_tiny": 0,
        "img_extreme_ar": 0,
        "img_duplicate_quiz": 0,
        "img_unreferenced_bad": 0,
        "empty_tables": 0,
        "table_renderer_bug": 0,
    }

    def add_issue(kind: str, detail: str):
        stats[kind] += 1
        if len(issues) < 40:
            issues.append({"kind": kind, "detail": detail})

    index_path = app_dir / "index.html"
    if not index_path.exists():
        add_issue("syntax_errors", "Missing index.html")
        return {"slug": slug, "total_issues": sum(stats.values()), "stats": stats, "samples": issues}

    data_dir = app_dir / "data"
    is_study_suite = data_dir.is_dir() and (data_dir / "book_content.js").exists()

    parsed_data = {}
    referenced_imgs = set()

    if is_study_suite:
        idx_html = index_path.read_text(encoding="utf-8", errors="replace")
        if 'b.type === "table"' in idx_html and "getCellText" not in idx_html:
            add_issue(
                "table_renderer_bug",
                "index.html: table renderer does not support plain string cells / headers",
            )
        for fname, varname in DATA_VARS:
            fpath = data_dir / fname
            if not fpath.exists():
                add_issue("syntax_errors", f"Missing data/{fname}")
                continue
            raw_text = fpath.read_text(encoding="utf-8", errors="replace")
            # Encoding checks on raw file
            if "\ufffd" in raw_text or RE_MOJIBAKE.search(raw_text) or RE_PUA.search(raw_text) or RE_CTRL.search(raw_text):
                add_issue("encoding_errors", f"{fname}: replacement/mojibake/PUA/ctrl char detected")
            try:
                parsed = parse_js_data(fpath)
                parsed_data[fname] = parsed
            except Exception as exc:
                add_issue("syntax_errors", f"{fname}: JSON/JS parse error: {exc}")
                continue

            # Walk strings in parsed data
            for fpath_str, s in iter_strings(parsed, fname.replace(".js", "")):
                if RE_FOREIGN.search(s):
                    m = RE_FOREIGN.search(s)
                    add_issue("foreign_chars", f"{fpath_str}: foreign char '{m.group(0)}' in {s[:80]!r}")
                if RE_OCR_JUNK.search(s) or RE_BROKEN_OCR.search(s) or RE_BROKEN_HYPHEN.search(s):
                    add_issue("ocr_junk", f"{fpath_str}: OCR artifact in {s[:90]!r}")
                if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
                    add_issue("front_matter", f"{fpath_str}: front-matter/copyright/TOC leak in {s[:90]!r}")

                # Vietnamese check on prose >= 80 chars (excluding glossary_data.js term definitions/meta)
                if fname != "glossary_data.js" and fname != "book_meta.js":
                    if len(s) >= 80 and not is_exempt_english(fpath_str, s, slug):
                        letters = len(RE_LETTERS.findall(s))
                        vn = len(RE_VN_CHARS.findall(s))
                        if letters >= 50 and (vn / letters) < 0.05:
                            add_issue("untranslated_en", f"{fpath_str}: low VN ratio ({vn}/{letters}) in {s[:90]!r}")

                # Collect image references
                for img_m in re.findall(r"(?:images|assets)/[A-Za-z0-9_.\-]+\.(?:png|jpe?g|webp|gif)", s, re.I):
                    referenced_imgs.add(img_m)
                if fpath_str.endswith(".imageFile") and s:
                    referenced_imgs.add(f"images/{s}" if not s.startswith(("images/", "assets/")) else s)

        # Check book_content.js medical textbook structure (no ref dumps, no fragments, no oversized dump sections)
        bc_list = parsed_data.get("book_content.js", [])
        if isinstance(bc_list, list):
            for ch_idx, ch in enumerate(bc_list):
                if not isinstance(ch, dict):
                    continue
                for sec_idx, sec in enumerate(ch.get("sections", [])):
                    if not isinstance(sec, dict):
                        continue
                    stitle = str(sec.get("title") or "")
                    if re.search(r"(?:tài\s+liệu\s+tham\s+khảo|\breferences\b|bibliography)", stitle, re.I):
                        add_issue("ref_blocks", f"book_content[{ch_idx}].sections[{sec_idx}]: reference section {stitle!r}")
                    blks = sec.get("blocks") or []
                    para_count = 0
                    for b_idx, b in enumerate(blks):
                        if not isinstance(b, dict):
                            continue
                        btype = b.get("type")
                        btxt = str(b.get("text") or "").strip()
                        if not btxt:
                            continue
                        if RE_REF_BLOCK.search(btxt):
                            add_issue("ref_blocks", f"book_content[{ch_idx}].sections[{sec_idx}].blocks[{b_idx}]: citation/ref leak {btxt[:85]!r}")
                        if btype == "paragraph":
                            para_count += 1
                            if len(btxt) < 45 and not re.search(r"[.!?…:]$", btxt):
                                add_issue("broken_fragments", f"book_content[{ch_idx}].sections[{sec_idx}].blocks[{b_idx}]: short dangling fragment {btxt!r}")
                    if para_count > 45:
                        add_issue("dump_sections", f"book_content[{ch_idx}].sections[{sec_idx}] ({stitle!r}): {para_count} raw paragraphs (>45)")

        # Check image_quiz_data.js schema & duplicates
        iq = parsed_data.get("image_quiz_data.js", [])
        chapters = {str(c.get("id")) for c in parsed_data.get("book_content.js", []) if isinstance(c, dict)}
        seen_quiz_imgs = {}
        for idx, q in enumerate(iq):
            if not isinstance(q, dict):
                continue
            img_file = (q.get("imageFile") or "").strip()
            stem = (q.get("clinicalStem") or "").strip()
            ans = (q.get("correctAnswer") or "").strip()
            has_mcq_ans = (
                isinstance(q.get("options"), list)
                and len(q["options"]) >= 2
                and isinstance(q.get("correctIndex"), int)
                and 0 <= q["correctIndex"] < len(q["options"])
            )
            ch = str(q.get("chapter") or "").strip()
            if not img_file:
                add_issue("img_missing", f"image_quiz_data[{idx}]: empty imageFile")
            else:
                if img_file in seen_quiz_imgs:
                    add_issue("img_duplicate_quiz", f"image_quiz_data[{idx}]: duplicate imageFile {img_file} (same as [{seen_quiz_imgs[img_file]}])")
                else:
                    seen_quiz_imgs[img_file] = idx
            if not stem or (not ans and not has_mcq_ans):
                add_issue("syntax_errors", f"image_quiz_data[{idx}]: empty clinicalStem or answer/options")
            if chapters and ch not in chapters:
                add_issue("syntax_errors", f"image_quiz_data[{idx}]: invalid chapter '{ch}'")
        # Check book_content.js table blocks for empty tables
        def _cell_has_text(c):
            if isinstance(c, dict):
                return bool(str(c.get("text") or c.get("value") or "").strip())
            return bool(str(c or "").strip()) if c is not None else False
        for ch_obj in parsed_data.get("book_content.js", []) or []:
            if not isinstance(ch_obj, dict):
                continue
            for sec_obj in ch_obj.get("sections", []) or []:
                for bi, blk in enumerate(sec_obj.get("blocks", []) or []):
                    if isinstance(blk, dict) and blk.get("type") == "table":
                        hdrs = blk.get("headers") if isinstance(blk.get("headers"), list) else []
                        rows = blk.get("rows") if isinstance(blk.get("rows"), list) else []
                        has_any = any(_cell_has_text(h) for h in hdrs) or any(
                            isinstance(r, list) and any(_cell_has_text(c) for c in r) for r in rows
                        )
                        if not has_any:
                            add_issue(
                                "empty_tables",
                                f"book_content.js {ch_obj.get('id')}/{sec_obj.get('id')}[{bi}]: empty table block",
                            )
    else:
        # Custom app: check HTML and JS visible strings, not SVG/CSS syntax
        html = index_path.read_text(encoding="utf-8", errors="replace")
        if "\ufffd" in html or RE_MOJIBAKE.search(html) or RE_PUA.search(html) or RE_CTRL.search(html):
            add_issue("encoding_errors", "index.html: replacement/mojibake/PUA/ctrl char detected")
        if RE_FOREIGN.search(html):
            add_issue("foreign_chars", "index.html: foreign script char detected")
        for img_m in re.findall(r"['\"]((?:images|assets)/[^'\"]+\.(?:png|jpe?g|webp|gif))['\"]", html, re.I):
            referenced_imgs.add(img_m)

    # Validate all referenced images
    for ref in sorted(referenced_imgs):
        p = app_dir / ref
        if not p.exists():
            add_issue("img_missing", f"Missing referenced image: {ref}")
            continue
        try:
            with Image.open(p) as im:
                w, h = im.size
                ar = max(w / max(h, 1), h / max(w, 1))
                if w < 150 or h < 120:
                    add_issue("img_tiny", f"Tiny referenced image {ref}: {w}x{h}")
                if ar > 4.0:
                    add_issue("img_extreme_ar", f"Extreme aspect ratio {ref}: {w}x{h} (AR={ar:.1f})")
                rgb = im.convert("RGB").resize((160, 160))
                stat = ImageStat.Stat(rgb)
                avg_std = sum(stat.stddev) / 3.0
                px = list(rgb.getdata())
                white_pct = sum(1 for r, g, b in px if r > 242 and g > 242 and b > 242) / len(px)
                black_pct = sum(1 for r, g, b in px if r < 15 and g < 15 and b < 15) / len(px)
                if avg_std < 18.0 or white_pct > 0.90 or black_pct > 0.90:
                    add_issue(
                        "img_blank",
                        f"Blank/near-blank referenced image {ref}: std={avg_std:.1f}, white={white_pct:.2f}, black={black_pct:.2f}",
                    )
        except Exception as exc:
            add_issue("img_corrupt", f"Corrupt referenced image {ref}: {exc}")

    # Also check any blank/corrupt files sitting in images/ or assets/
    for sub in ("images", "assets"):
        sdir = app_dir / sub
        if not sdir.is_dir():
            continue
        for f in sorted(sdir.iterdir()):
            if f.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
                continue
            rel = f"{sub}/{f.name}"
            if rel in referenced_imgs:
                continue
            try:
                with Image.open(f) as im:
                    rgb = im.convert("RGB").resize((120, 120))
                    stat = ImageStat.Stat(rgb)
                    avg_std = sum(stat.stddev) / 3.0
                    px = list(rgb.getdata())
                    white_pct = sum(1 for r, g, b in px if r > 242 and g > 242 and b > 242) / len(px)
                    black_pct = sum(1 for r, g, b in px if r < 15 and g < 15 and b < 15) / len(px)
                    if avg_std < 18.0 or white_pct > 0.90 or black_pct > 0.90:
                        add_issue("img_unreferenced_bad", f"Unreferenced blank image still on disk: {rel}")
            except Exception:
                add_issue("img_unreferenced_bad", f"Unreferenced corrupt image still on disk: {rel}")

    return {
        "slug": slug,
        "total_issues": sum(stats.values()),
        "stats": stats,
        "samples": issues,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--round", type=int, default=1)
    parser.add_argument("--out", type=str, default="")
    parser.add_argument("--slugs", type=str, default="")
    args = parser.parse_args()

    if args.slugs:
        target_slugs = [s.strip() for s in args.slugs.split(",") if s.strip()]
        dirs = [APPS_DIR / s for s in target_slugs]
    else:
        dirs = sorted([p for p in APPS_DIR.iterdir() if p.is_dir()], key=lambda p: p.name)

    results = [audit_app(d) for d in dirs]
    failing = [r for r in results if r["total_issues"] > 0]
    total_issues = sum(r["total_issues"] for r in results)

    summary = {
        "round": args.round,
        "apps_checked": len(results),
        "apps_passing": len(results) - len(failing),
        "apps_failing": len(failing),
        "total_issues": total_issues,
        "results": results,
    }

    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    print(
        f"ROUND_{args.round}: checked={len(results)} | passing={len(results)-len(failing)} | failing={len(failing)} | total_issues={total_issues}"
    )
    for r in failing:
        nonzero = {k: v for k, v in r["stats"].items() if v > 0}
        print(f"  FAIL {r['slug']} ({r['total_issues']}): {json.dumps(nonzero)}")

    sys.exit(0 if total_issues == 0 else 1)


if __name__ == "__main__":
    main()
