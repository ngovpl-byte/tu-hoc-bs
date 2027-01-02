#!/usr/bin/env python3
"""
Fix Group 2 apps (11 apps with localized bad section titles like lowercase-start,
"— Phần 2", "B C Một", English citations, or oversized paragraphs).
"""

import json
import re
from pathlib import Path

APPS_DIR = Path(r"E:\kiem tien\tu-hoc-bs\public\apps")

GROUP2_SLUGS = [
    "plastic-surgery-vol2-aesthetic",
    "plastic-surgery-vol3-craniofacial",
    "plastic-surgery-vol6-hand",
    "plastic-surgery-vol5-breast",
    "hair-transplantation-avram-rogers",
    "step-up-family-medicine-ellis",
    "cellular-molecular-immunology-abbas",
    "step-up-medicine-6e-agabegi",
    "bates-physical-examination-14e",
    "textbook-critical-care-8e-vincent",
    "alopecias-diagnosis-treatments-bouhanna",
]

RE_LOWER = re.compile(r"^[a-zàáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]")
RE_MECH = re.compile(r"(?:\s*[—–-]\s*Phần\s*\d+\s*$|\s*\(Phần\s*\d+\)\s*$|^\s*B\s+C\s+Một\b|^\s*[A-Z]?\d{1,2}\s*$|^\s*[A-Z]\s*$)", re.I)
RE_CIT = re.compile(r"\b(?:et\s+al\.|J\s+Am\s+Acad|Plast\s+Reconstr|Dermatol\s+Surg)\b", re.I)


def split_long_para(text: str, max_len: int = 1200) -> list[str]:
    if len(text) <= max_len:
        return [text]
    sents = re.split(
        r"(?<=[.!?])\s+(?=[A-ZĐÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ0-9(])",
        text,
    )
    out, buf = [], ""
    for s in sents:
        if buf and len(buf) + 1 + len(s) > max_len:
            out.append(buf.strip())
            buf = s
        else:
            buf = f"{buf} {s}".strip() if buf else s
    if buf:
        out.append(buf.strip())
    return out


def is_bad_title(t: str) -> bool:
    t = (t or "").strip()
    if len(t) <= 3:
        return True
    if RE_LOWER.match(t) or RE_MECH.search(t) or RE_CIT.search(t):
        return True
    return False


def clean_or_derive_title(blocks: list[dict], ch_title: str, idx: int) -> str:
    for b in blocks[:6]:
        if b.get("type") == "subheading":
            cand = re.sub(r"\s{2,}", " ", (b.get("text") or "").strip())
            if cand and not is_bad_title(cand) and len(cand) <= 78:
                if cand == cand.upper() and len(cand) > 6:
                    cand = cand.capitalize()
                return cand
    short_ch = ch_title.split(":", 1)[-1].strip()
    if len(short_ch) > 45:
        short_ch = short_ch[:42].rsplit(" ", 1)[0]
    return f"{short_ch} — Mục {idx}"


def fix_app(slug: str):
    app_dir = APPS_DIR / slug
    bc_path = app_dir / "data" / "book_content.js"
    html_path = app_dir / "index.html"

    raw = bc_path.read_text(encoding="utf-8")
    data = json.loads(re.sub(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", "", raw).rstrip().rstrip(";"))

    merged_count = 0
    renamed_count = 0

    for ch in data:
        cid = str(ch["id"])
        ch_title = ch.get("title") or f"Chương {cid}"
        new_secs = []
        for s in ch.get("sections", []):
            new_blocks = []
            for b in s.get("blocks", []):
                bt = b.get("type")
                if bt in ("paragraph", "bullet"):
                    txt = re.sub(r"\s{2,}", " ", (b.get("text") or "").strip())
                    if not txt:
                        continue
                    for seg in split_long_para(txt):
                        new_blocks.append({**b, "text": seg})
                else:
                    new_blocks.append(b)
            if not new_blocks:
                continue

            st = (s.get("title") or "").strip()
            if is_bad_title(st):
                # If continuation ("— Phần 2" or starts with lowercase), merge into previous section
                if new_secs and (RE_LOWER.match(st) or RE_MECH.search(st) or RE_CIT.search(st)):
                    new_secs[-1]["blocks"].extend(new_blocks)
                    merged_count += 1
                    continue
                st = clean_or_derive_title(new_blocks, ch_title, len(new_secs) + 1)
                renamed_count += 1

            new_secs.append({
                "id": f"u{cid}_s{len(new_secs) + 1}",
                "code": f"{cid}.{len(new_secs) + 1}",
                "title": st,
                "blocks": new_blocks,
            })

        for i, sec in enumerate(new_secs, 1):
            sec["id"] = f"u{cid}_s{i}"
            sec["code"] = f"{cid}.{i}"
        ch["sections"] = new_secs

    bc_path.write_text(
        "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    html = html_path.read_text(encoding="utf-8")
    html = re.sub(r"book_content\.js\?v=\d+", "book_content.js?v=6", html)
    html_path.write_text(html, encoding="utf-8")

    print(f"Patched {slug:45s} | merged={merged_count:2d}, renamed={renamed_count:2d}")


def main():
    for slug in GROUP2_SLUGS:
        fix_app(slug)


if __name__ == "__main__":
    main()
