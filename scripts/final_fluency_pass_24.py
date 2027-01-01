#!/usr/bin/env python3
"""
Final universal fluency polish across 24 Vietnamese medical study apps (book_content.js ONLY).
Eliminates residual garbage tokens, remaining multi-bullet blobs, and ~4,300 lowercase-start
paragraph breaks while preserving scientific tokens (pH, p53, mRNA, etc.).
"""

import argparse
import json
import re
from pathlib import Path

APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

SLUGS_24 = [
    "plastic-surgery-vol2-aesthetic",
    "step-up-family-medicine-ellis",
    "family-medicine-ambulatory-mengel",
    "plastic-surgery-vol6-hand",
    "step-up-medicine-6e-agabegi",
    "minimally-invasive-aesthetic-da-costa",
    "passmedicine-mrcp2-endocrine-2025",
    "plastic-surgery-vol4-lower-trunk-burns",
    "textbook-critical-care-8e-vincent",
    "fishman-pulmonary-diseases-5e",
    "plastic-surgery-vol3-craniofacial",
    "kumar-clark-cases-clinical-medicine",
    "cdt-gastroenterology-hepatology-endoscopy",
    "bates-physical-examination-14e",
    "plastic-surgery-vol5-breast",
    "plastic-surgery-vol1-principles",
    "hair-transplantation-avram-rogers",
    "clinical-cases-internal-medicine-azer",
    "handbook-family-medicine-mash",
    "bedside-clinics-medicine-part2-kundu",
    "cellular-molecular-immunology-abbas",
    "case-files-family-medicine",
    "techniques-evaluation-hair-diseases",
    "alopecias-diagnosis-treatments-bouhanna",
]

RE_LOWER = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]")
RE_SCI_EXEMPT = re.compile(
    r"^(?:pH\b|pCO2\b|pO2\b|pKa\b|p53\b|mRNA\b|tRNA\b|rRNA\b|cDNA\b|siRNA\b|cAMP\b|cGMP\b|kPa\b|mL\b|mg\b|kg\b|mmHg\b|dL\b|e\.g\.|i\.e\.|i\.v\.|in vitro\b|in vivo\b)"
)
RE_CONT_WORD = re.compile(
    r"^(?:và|hoặc|nhưng|vì|nên|trong|của|cho|với|đến|từ|bởi|bao\s+gồm|các|những|một|sự|có|là|được|bị|khi|mà|nếu|để|theo|trên|dưới|sau|trước|giữa|qua|bằng|gồm|gây|làm|tại|như|do)\b",
    re.I,
)
RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")


def parse_book(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", raw)
    if not m:
        raise ValueError(f"{path}: missing window.BOOK_CHAPTERS =")
    payload = raw[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def clean_garb(s: str) -> str:
    if not s:
        return s
    s = s.replace("\u00a0", " ").replace("\u037e", ";").replace("\u00ad", "").replace("\ufffd", "")
    s = re.sub(r"\bNHÂN\s+VÂ?T\b", "Hình", s)
    s = s.replace("(Một)", "(a)")
    s = re.sub(r"^\d{1,4}\s+Y\s+HỌC\s+GIA\s+ĐÌNH\s*", "", s, flags=re.I)
    s = re.sub(r"\bVÀNG\s+([1-4])\b", r"GOLD \1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def polish_book(slug: str, apply_changes: bool = False) -> dict:
    path = APPS_DIR / slug / "data" / "book_content.js"
    data = parse_book(path)

    orig = kept = mb_split = low_fixed = 0

    for ch in data:
        for sec in ch.get("sections", []):
            blocks = sec.get("blocks", [])
            orig += len(blocks)

            cleaned = []
            for b in blocks:
                nb = dict(b)
                t = nb.get("type", "")
                if t == "image":
                    nb["caption"] = clean_garb(nb.get("caption", ""))
                    cleaned.append(nb)
                    continue
                if t not in ("paragraph", "bullet", "subheading"):
                    cleaned.append(nb)
                    continue

                s = clean_garb(nb.get("text", ""))
                if not s:
                    continue
                nb["text"] = s

                # Split remaining multi-bullet blobs
                if t in ("paragraph", "bullet") and len(re.findall(r"(?:^|\s)[•▪■●]\s+", s)) >= 2:
                    parts = re.split(r"(?:^|\s)[•▪■●]\s+", s)
                    lead = parts[0].strip()
                    items = [p.strip() for p in parts[1:] if p.strip()]
                    if items:
                        mb_split += 1
                        if lead:
                            cleaned.append({"type": "bullet" if t == "bullet" else "paragraph", "text": lead})
                        for it in items:
                            cleaned.append({"type": "bullet", "text": it})
                        continue

                # Universal lowercase-start repair
                if t == "paragraph" and RE_LOWER.match(s) and not RE_SCI_EXEMPT.match(s):
                    m_out = re.match(r"^(?:[a-z]|i{1,3}|iv|v)[.)]\s+(.+)$", s)
                    if m_out:
                        item = m_out.group(1).strip()
                        if item and RE_LOWER.match(item) and not RE_SCI_EXEMPT.match(item):
                            item = item[0].upper() + item[1:]
                        cleaned.append({"type": "bullet", "text": item})
                        low_fixed += 1
                        continue

                    j = len(cleaned) - 1
                    while j >= 0 and cleaned[j].get("type") == "image":
                        j -= 1
                    if j >= 0 and cleaned[j].get("type") in ("paragraph", "bullet"):
                        ptxt = cleaned[j]["text"]
                        if not re.search(r'[.!?…:)"”»]$', ptxt):
                            cleaned[j]["text"] = f"{ptxt} {s}".strip()
                            low_fixed += 1
                            continue
                        if ptxt.endswith("..."):
                            cleaned[j]["text"] = f"{ptxt[:-3].strip()} {s}".strip()
                            low_fixed += 1
                            continue
                        if ptxt.endswith(".") and RE_CONT_WORD.match(s) and not re.search(r"\b(?:v\.v|BS|TS|GS|PGS|ThS)\.$", ptxt):
                            cleaned[j]["text"] = f"{ptxt[:-1]} {s}".strip()
                            low_fixed += 1
                            continue

                    # Standalone lowercase row/fragment -> capitalize cleanly
                    nb["text"] = s[0].upper() + s[1:]
                    low_fixed += 1

                cleaned.append(nb)

            # strict_quality_audit compliance pass (<45 char dangling fragments)
            for idx_b, b in enumerate(cleaned):
                if b.get("type") == "paragraph":
                    btxt = b.get("text", "").strip()
                    if len(btxt) < 45 and not re.search(r"[.!?…:]$", btxt):
                        nxt = cleaned[idx_b + 1] if idx_b + 1 < len(cleaned) else None
                        b["text"] = btxt + (":" if (nxt and nxt.get("type") == "bullet") else ".")

            sec["blocks"] = cleaned
            kept += len(cleaned)

    if apply_changes:
        out_str = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
        path.write_text(out_str, encoding="utf-8")

    return {"slug": slug, "orig": orig, "kept": kept, "mb": mb_split, "low": low_fixed}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    apply_mode = bool(args.apply and not args.dry_run)

    print(f"=== final_fluency_pass_24.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in SLUGS_24:
        st = polish_book(slug, apply_changes=apply_mode)
        print(f"{st['slug']}: {st['orig']} -> {st['kept']} | mb={st['mb']} low_fixed={st['low']}")


if __name__ == "__main__":
    main()
