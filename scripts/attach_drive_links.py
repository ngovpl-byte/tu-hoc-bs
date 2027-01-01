#!/usr/bin/env python3
"""
Map Google Drive PDFs in 'Sách dịch Tự học BS' (drive_ngovpl_after.json)
to app slugs in db/tuhocbs.db and populate book_drive_url.
"""

import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(r"e:\kiem tien\tu-hoc-bs")
sys.path.insert(0, str(ROOT / "scripts"))

import upgrade_app_100pct as u
import build_new_7_books as b7
import build_new_6_pdfs as b6

DRIVE_JSON = Path(r"C:\Users\phucl\.gemini\antigravity\brain\b84892ae-1279-4d65-b00e-0b501d12f913\scratch\drive_ngovpl_after.json")
DB_PATH = ROOT / "db" / "tuhocbs.db"

EXTRA_MAP = {
    "bolognia": "Bolognia_Dermatology_Toan_Tap_Section_01-22.pdf",
    "harrison": "Harrison_2025_Toan_Tap_Phan_001-181.pdf",
    "harper-da-lieu-nhi": "Harper’s Textbook of Pediatric Dermatology [2 Volume Set] (Peter H. Hoeger, Veronica Kinsler etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "100-ca-lam-sang-da-lieu": "100 Cases in Dermatology (Powell, Ann-Marie, Benton, Emma etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "nail-disorders-singal": "Nail Disorders A Comprehensive Approach (Archana Singal, Shekhar Neema, Piyush Kumar) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "phau-thuat-mong-richert": "Nail Surgery (Bertrand Richert, Nilton Di Chiacchio etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "benh-ly-mong-nhi-khoa-baran": "Pediatric nail disorders (Baran, Robert Hadj-Rabia, Smail Silverman etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "tang-sac-to-rigopoulos": "Hyperpigmentation (Dimitris Rigopoulos, Alexander C. Katoulis) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "giam-sac-to-nicolaidou": "Hypopigmentation (Electra Nicolaidou, Clio Dessinioti etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "botulinum-toxin-benedetto": "Botulinum Toxins in Clinical Aesthetic Practice 3E, Volume One Clinical Adaptations (Anthony V Benedetto) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "chat-lam-day-filler": "Chất làm đầy- Giải phẫu vùng mặt và Kỹ thuật tiêm- Bs. Trương Tấn Minh Vũ.pdf",
    "dieu-chinh-filler-chao-cotofana": "Adapting Dermal Fillers in Clinical Practice_VI.pdf",
    "case-files-family-medicine": "Case Files Family Medicine (Eugene C. Toy, Donald Briscoe etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "oxford-english-medicine-1-mccarter": "Oxford English for Careers Medicine 1, Teachers Resource Book, Volume 1 (Sam McCarter) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "oxford-english-nursing-1-grice": "Oxford English for Careers Nursing 1 Oxford English for Careers Nursing ELT Level 1 Pre-Intermediate Students Book (Tony Grice) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "medical-english-gross-baumgart": "Medical English (Gross P., Baumgart D.C.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
    "test-your-vocabulary-medicine-collin": "Test Your Vocabulary for Medicine (Peter Collin) (z-library.sk, 1lib.sk, z-lib.sk)_VI.pdf",
}


def main():
    raw = DRIVE_JSON.read_text(encoding="utf-8-sig")
    data = json.loads(raw)
    items = data if isinstance(data, list) else data.get("files", data.get("items", []))
    by_name = {it["name"]: it["id"] for it in items}

    slug_to_pdf = {}
    for slug, docx in u.BOOK_MAP.items():
        slug_to_pdf[slug] = docx[:-5] + ".pdf" if docx.endswith(".docx") else docx
    for slug, cfg in b7.BOOKS.items():
        docx = cfg["docx"]
        slug_to_pdf[slug] = docx[:-5] + ".pdf" if docx.endswith(".docx") else docx
    for slug, cfg in b6.BOOKS.items():
        slug_to_pdf[slug] = cfg["pdf"]
    slug_to_pdf.update(EXTRA_MAP)

    conn = sqlite3.connect(str(DB_PATH))
    cur = conn.cursor()
    # Ensure column exists
    cols = [r[1] for r in cur.execute("PRAGMA table_info(apps)").fetchall()]
    if "book_drive_url" not in cols:
        cur.execute("ALTER TABLE apps ADD COLUMN book_drive_url TEXT DEFAULT ''")

    updated = 0
    missing_on_drive = []
    for slug, pdf_name in sorted(slug_to_pdf.items()):
        fid = by_name.get(pdf_name)
        if not fid:
            missing_on_drive.append((slug, pdf_name))
            continue
        url = f"https://drive.google.com/file/d/{fid}/view?usp=drive_link"
        cur.execute("UPDATE apps SET book_drive_url = ?, updated_at = CURRENT_TIMESTAMP WHERE slug = ?", (url, slug))
        if cur.rowcount > 0:
            updated += 1

    conn.commit()
    tot, with_url = cur.execute(
        "SELECT COUNT(*), SUM(CASE WHEN book_drive_url IS NOT NULL AND book_drive_url != '' THEN 1 ELSE 0 END) FROM apps WHERE is_published = 1"
    ).fetchone()
    print(f"Updated book_drive_url for {updated} apps. DB summary: {with_url}/{tot} published apps now have book_drive_url.")
    if missing_on_drive:
        print(f"Mapped PDFs not found on Drive ({len(missing_on_drive)}):")
        for sl, pn in missing_on_drive:
            print(f"  - {sl}: {pn}")

    print("\n=== DRIVE LINKS FOR ALL 13 NEWLY BUILT APPS ===")
    new_13 = list(b7.BOOKS.keys()) + list(b6.BOOKS.keys())
    for sl in new_13:
        row = cur.execute("SELECT title, book_drive_url FROM apps WHERE slug = ?", (sl,)).fetchone()
        print(f"  {sl:42s} | {row[1] if row else 'MISSING'}")
    conn.close()


if __name__ == "__main__":
    main()
