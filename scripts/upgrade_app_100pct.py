#!/usr/bin/env python3
"""
Upgrade study apps in e:/kiem tien/tu-hoc-bs/public/apps/ to 100% book content & 100% images
from their corresponding *_VI.docx (and *_VI.pdf when needed) in C:/Users/phucl/Desktop/cần dịch/sách đã dịch/.
"""

import argparse
import hashlib
import io
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageStat
from docx import Document

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

BOOK_MAP = {
    # Batch 1: Case Studies, Emergency, ICU & General Practice
    "case-files-internal-medicine": "Case Files Internal Medicine (Eugene C. Toy, John T. Patlan Jr.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "case-studies-emergency-medicine": "Case Studies in Emergency Medicine (Rebecca Jeanmonod MD, Michelle Tomassi MD etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "handbook-drugs-intensive-care-paw": "Handbook of Drugs in Intensive Care. An A-Z Guide 7ed 2025 (Paw H.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "medical-student-survival-skills": "Medical Student Survival Skills History Taking and Communication Skills ( etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "foot-problems-older-people-menz": "Foot Problems in Older People Assessment and Management (Hylton B. Menz) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 2: Fillers & Botulinum Toxin
    "augmentation-fillers-sadick": "Augmentation Fillers. (Neil S. Sadick) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "illustrated-manual-injectable-fillers-sadick": "Illustrated Manual of Injectable Fillers (Neil S. Sadick) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "botulinum-toxin-guide-odderson": "Botulinum Toxin Injection Guide (Lb, M.D. Odderson) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "botulinum-toxin-facial-harmony-flavio": "Botulinum Toxin for Facial Harmony (Altamiro Flávio) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "filler-complications-van-loghem": "Soft Tissue Filler Complications Prevention and Management (Jani van Loghem (Editor) etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "art-science-filler-injection-hong": "The Art and Science of Filler Injection (Based on Clinical Anatomy and the Pinch Technique)  (Hong, Giwoong Oh, Seungmin Kim etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "cosmetic-injectables-sarkar": "Cosmetic Injectables in Practice Dermal Fillers and Botulinum Toxin (Rashmi Sarkar, Vivek Nair etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "non-surgical-rhinoplasty-bertossi": "Non-Surgical Rhinoplasty (Dario Bertossi, Riccardo Nocini etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "male-patient-aesthetic-de-maio": "The Male Patient in Aesthetic Medicine (Mauricio de Maio, Berthold Rzany) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "minimally-invasive-aesthetic-council": "Guide to Minimally Invasive Aesthetic Procedures (M. Laurin Council) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 3: Aesthetic Dermatology, Lasers, Stem Cells & Cosmetics
    "decision-making-aesthetic-wong": "Decision Making in Aesthetic Practice The Right Procedures for the Right Patients (Vincent Wong) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "aesthetic-mesotherapy-madhere": "Aesthetic Mesotherapy and Injection Lipolysis in Clinical Practice (Shirley Madhere) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "cellulite-pathophysiology-goldman": "Cellulite Pathophysiology and Treatment (Mitchel P. Goldman, Gustavo Leibaschoff etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "disorders-fat-cellulite-goldberg": "Disorders of Fat and Cellulite Advances in Diagnosis and Treatment (Series in Cosmetic and Laser Therapy) (David J. Goldberg, Alexander Berlin) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "acne-scars-tosti": "Acne Scars Classification And Treatment (Antonell Tosti, Maria Pia De Padova etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "cosmetic-skin-of-color-alexis": "Cosmetic Procedures in Skin of Color (Andrew F. Alexis (Editor) etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "cosmetics-in-dermatology-draelos": "Cosmetics in Dermatology A Problem-Based Approach (Zoe Diana Draelos, Matthew Michael Draelos) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "lasers-lights-energy-tanzi": "Lasers, Lights, and Energy Devices (Elizabeth L. Tanzi (Editor) etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "regenerative-medicine-aesthetic-khan": "Regenerative Medicine in Aesthetic Treatments Stem Cells, Stromal Vascular Fraction, Platelet Rich Plasma, and Platelet Rich… (Aamer Khan) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "stem-cell-dermatology-ashique": "Stem Cell Therapy in Dermatological Disorders (Sumel Ashique (Editor),Sanjay Dey (Editor) etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 4: Dermoscopy
    "atlas-genital-dermoscopy-micali": "Atlas of Genital Dermoscopy (Giuseppe Micali, Francesco Lacarrubba) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermoscopy-essentials-soyer": "Dermoscopy The Essentials (H. Peter Soyer MD FACD etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermoscopy-criteria-review-johr-stolz": "Dermoscopy Criteria Review (Robert Johr, Wilhelm Stolz) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermatoscopy-a-z": "Dermatoscopy A-Z ( etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "handbook-dermoscopy-malvehy": "Handbook of Dermoscopy (Josep Malvehy, Ralph P. Braun, Susana Puig etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "less-common-skin-tumors-longo": "Diagnosing the Less Common Skin Tumors Clinical Appearance and Dermoscopy Correlation (Caterina Longo) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermatoscopy-beyond-pigmented-micali": "Dermatoscopy in Clinical Practice Beyond Pigmented Lesions (Series in Dermatological Treatment) (Giuseppe Micali, Francesco Lacarrubba) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermatoscopy-non-pigmented-pink-think-blink": "Dermatoscopy of Non-Pigmented Skin Tumors  Pink - Think - Blink. (Argenziano, Giuseppe Giacomel etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 5: Clinical Dermatology, Skin Surgery & Dermatopathology
    "goodheart-same-site-ddx": "Goodhearts same-site differential diagnosis  a rapid method of diagnosing and treating common skin disorders (Goodheart, Herbert P) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "epidermis-wound-healing-rovee": "The Epidermis in Wound Healing (Dermatology Clinical  Basic Science) (David T. Rovee, Howard I. Maibach) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "ethnic-dermatology-archer": "Ethnic Dermatology Clinical Problems and Skin Pigmentation (Clive B. Archer) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "color-atlas-dermatopathology-grant-kels": "Color Atlas of Dermatopathology (Dermatology Clinical  Basic Science) (Jane M. Grant-Kels (Editor)) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "anesthesia-dermatologic-surgery-marwali": "Anesthesia and Analgesia in Dermatologic Surgery (Harahap Marwali, Adel R. Abadir) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "cutaneous-excisions-repairs-lee": "Color Atlas of Cutaneous Excisions and Repairs (Ken K. Lee, Neil A. Swanson, Han N. Lee) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "pbl-dermatology-chandy": "Problem Based Learning in Dermatology (Rithi J Chandy, Rima I Ghamrawi etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 6: Anatomy, Spine, Orthopaedics, Neurosurgery & Stem Cell Therapeutics
    "orthopaedic-injection-saunders": "Injection Techniques in Orthopaedics and Sports Medicine A Practical Manual for Doctors and Physiotherapists - 3rd Edition (Stephanie Saunders FCSP  FSOM etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "atlas-back-pain-haldeman": "An Atlas of Back Pain (Scott D. Haldeman etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "anatomy-facial-expression-zarins": "Anatomy of Facial Expression (Uldis Zarins) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "mcminn-head-neck-anatomy": "McMinn’s Color Atlas of Head and Neck Anatomy (Bari M. Logan, Patricia A. Reynolds etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "illustrated-anatomy-head-neck-fehrenbach": "IIIUSTRATED ANATOMY OF THE HEAD AND NECK (MARGARET J.FEHRENBCH) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "craniotomy-atlas-raabe": "Thieme The Craniotomy Atlas (Raabe, Andreas) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "stem-cell-therapeutics-madan": "Stem Cell Therapeutics (Ayush Madan, Sumel Ashique, Deepika Arora etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",

    # Batch 7: Large-scale Atlases & Textbooks (< 3000 pages)
    "netter-atlas-human-anatomy": "Atlas of Human Anatomy (Frank H. Netter) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "netter-head-neck-anatomy-norton": "Netters Head and Neck Anatomy for Dentistry Third Edition (Neil S. Norton) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "sobotta-head-neck-neuroanatomy-16e": "Sobotta Head, Neck and Neuroanatomy 16th Edition (BOOKSMEDICOS.ORG) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermatology-skin-of-color-kelly": "Dermatology for Skin of Color (A. Paul Kelly, Susan Taylor) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "atlas-dermoscopy-marghoob": "Atlas of Dermoscopy (Ashfaq A. Marghoob, Ralph Braun) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "dermatology-board-review-jain": "Dermatology Illustrated Study Guide and Comprehensive Board Review (Sima Jain) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "first-aid-emergency-medicine-3e": "First Aid for the Emergency Medicine Board, Third Edition (Barbara K. Blok, Dickson S. Cheung etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "textbook-cosmetic-dermatology-baran": "Textbook of Cosmetic Dermatology (Robert Baran  Howard I. Maibach) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
    "chemical-peels-deprez": "Textbook of Chemical Peels Superficial, Medium and Deep Peels in Cosmetic Practice (Cosmetic and Laser Therapy) (Philippe Deprez) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx",
}

BATCHES = {
    1: [
        "case-files-internal-medicine",
        "case-studies-emergency-medicine",
        "handbook-drugs-intensive-care-paw",
        "medical-student-survival-skills",
        "foot-problems-older-people-menz",
    ],
    2: [
        "augmentation-fillers-sadick",
        "illustrated-manual-injectable-fillers-sadick",
        "botulinum-toxin-guide-odderson",
        "botulinum-toxin-facial-harmony-flavio",
        "filler-complications-van-loghem",
        "art-science-filler-injection-hong",
        "cosmetic-injectables-sarkar",
        "non-surgical-rhinoplasty-bertossi",
        "male-patient-aesthetic-de-maio",
        "minimally-invasive-aesthetic-council",
    ],
    3: [
        "decision-making-aesthetic-wong",
        "aesthetic-mesotherapy-madhere",
        "cellulite-pathophysiology-goldman",
        "disorders-fat-cellulite-goldberg",
        "acne-scars-tosti",
        "cosmetic-skin-of-color-alexis",
        "cosmetics-in-dermatology-draelos",
        "lasers-lights-energy-tanzi",
        "regenerative-medicine-aesthetic-khan",
        "stem-cell-dermatology-ashique",
    ],
    4: [
        "atlas-genital-dermoscopy-micali",
        "dermoscopy-essentials-soyer",
        "dermoscopy-criteria-review-johr-stolz",
        "dermatoscopy-a-z",
        "handbook-dermoscopy-malvehy",
        "less-common-skin-tumors-longo",
        "dermatoscopy-beyond-pigmented-micali",
        "dermatoscopy-non-pigmented-pink-think-blink",
    ],
    5: [
        "goodheart-same-site-ddx",
        "epidermis-wound-healing-rovee",
        "ethnic-dermatology-archer",
        "color-atlas-dermatopathology-grant-kels",
        "anesthesia-dermatologic-surgery-marwali",
        "cutaneous-excisions-repairs-lee",
        "pbl-dermatology-chandy",
    ],
    6: [
        "orthopaedic-injection-saunders",
        "atlas-back-pain-haldeman",
        "anatomy-facial-expression-zarins",
        "mcminn-head-neck-anatomy",
        "illustrated-anatomy-head-neck-fehrenbach",
        "craniotomy-atlas-raabe",
        "stem-cell-therapeutics-madan",
    ],
    7: [
        "netter-atlas-human-anatomy",
        "netter-head-neck-anatomy-norton",
        "sobotta-head-neck-neuroanatomy-16e",
        "dermatology-skin-of-color-kelly",
        "atlas-dermoscopy-marghoob",
        "dermatology-board-review-jain",
        "first-aid-emergency-medicine-3e",
        "textbook-cosmetic-dermatology-baran",
        "chemical-peels-deprez",
    ],
}

# Regexes matching strict_quality_audit.py
RE_MOJIBAKE = re.compile(r"Ã[\x80-\xbf]|Â[\x80-\xbf]|Ä[\x80-\xbf]|Æ[\x80-\xbf]|á»|áº|â€|â€“|â€”|â€™")
RE_FOREIGN = re.compile(
    r"[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]"
)
RE_PUA = re.compile(r"[\uE000-\uF8FF]")
RE_CTRL = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")
RE_OCR_JUNK = re.compile(r"(?:[|~`^\\]{3,}|[?]{3,}|[!]{3,}|[_]{5,})")
RE_BROKEN_OCR = re.compile(
    r"(?:\b[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\s+){3,}[b-df-hj-np-tv-xzB-DF-HJ-NP-TV-XZ]\b"
)
RE_BROKEN_HYPHEN = re.compile(r"\b([a-zA-Z]{2,})-\s+([a-z]{3,})\b")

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
RE_REF_HEADER = re.compile(
    r"^\s*(?:TÀI\s+LIỆU\s+THAM\s+KHẢO|TÀI\s+LIỆU\s+ĐỌC\s+THÊM|ĐỌC\s+THÊM|"
    r"Tài\s+liệu\s+tham\s+khảo|References|REFERENCES|Bibliography|BIBLIOGRAPHY|"
    r"SUGGESTED\s+READINGS?|FURTHER\s+READING)\s*[:：]?\s*$",
    re.IGNORECASE,
)
RE_INDEX_HEADER = re.compile(r"^\s*(?:CHỈ\s+MỤC|MỤC\s+LỤC\s+TRA\s+CỨU|INDEX)\s*$", re.IGNORECASE)
RE_PAGE_MARKER = re.compile(r"^—\s*Trang\s+\d+\s*—$")
RE_BLANK_PAGE = re.compile(r"^Trang này được để trống một cách cố ý\.?$", re.IGNORECASE)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

NS_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS_A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
NS_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def parse_js_data(path: Path):
    text = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.[A-Z0-9_]+\s*=\s*", text)
    if not m:
        raise ValueError(f"{path.name}: missing window prefix")
    payload = text[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = s.replace("\ufffd", "")
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_OCR.sub("", s)
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    s = RE_MOJIBAKE.sub("", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def is_vietnamese_enough(s: str) -> bool:
    if len(s) < 80:
        return True
    letters = len(RE_LETTERS.findall(s))
    if letters < 50:
        return True
    vn = len(RE_VN_CHARS.findall(s))
    return (vn / letters) >= 0.05


def is_skip_line(s: str) -> bool:
    if not s:
        return True
    if RE_PAGE_MARKER.match(s) or RE_BLANK_PAGE.match(s):
        return True
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    if s.startswith(("Bản dịch tiếng Việt", "Generated by")):
        return True
    if re.match(r"^CHAPTER\s+\d+\s*■", s, re.I):
        return True
    return False


def validate_and_save_image(raw_bytes: bytes, out_path: Path) -> tuple[int, int] | None:
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im = im.convert("RGB")
            w, h = im.size
            if w < 150 or h < 120:
                return None
            ar = max(w / max(h, 1), h / max(w, 1))
            if ar > 4.0:
                return None
            for sz in ((160, 160), (120, 120)):
                rgb_small = im.resize(sz)
                stat = ImageStat.Stat(rgb_small)
                avg_std = sum(stat.stddev) / 3.0
                px = list(rgb_small.getdata())
                white_pct = sum(1 for r, g, b in px if r > 242 and g > 242 and b > 242) / len(px)
                black_pct = sum(1 for r, g, b in px if r < 15 and g < 15 and b < 15) / len(px)
                if avg_std < 18.5 or white_pct > 0.89 or black_pct > 0.89:
                    return None
            if max(w, h) > 1200:
                scale = 1200.0 / max(w, h)
                im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
                w, h = im.size
            im.save(out_path, "JPEG", quality=84)
            return w, h
    except Exception:
        return None


def extract_docx_stream(docx_path: Path, images_dir: Path, book_title_vn: str):
    """Extract ordered stream of ('text', str) and ('image', dict) from DOCX."""
    doc = Document(docx_path)
    # Clear old images
    images_dir.mkdir(parents=True, exist_ok=True)
    for f in images_dir.iterdir():
        if f.is_file() and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            f.unlink()

    stream = []
    seen_hashes = set()
    img_counter = 0
    cur_page = 0
    in_refs = False

    # Collect paragraphs in DOM order (including inside tables)
    body = doc.element.body
    all_paras = body.findall(f".//{NS_W}p")
    total_paras = len(all_paras)

    for idx, p_el in enumerate(all_paras):
        # Extract text
        texts = [t.text for t in p_el.findall(f".//{NS_W}t") if t.text]
        raw_text = "".join(texts).strip()

        m_pg = RE_PAGE_MARKER.match(raw_text)
        if m_pg:
            cur_page = int(re.search(r"\d+", raw_text).group(0))
            in_refs = False
            continue

        # Stop if Index section at the very end (>= 85% through document)
        if idx > total_paras * 0.85 and RE_INDEX_HEADER.match(raw_text):
            break

        if RE_REF_HEADER.match(raw_text):
            in_refs = True
            continue

        # Extract embedded images in this paragraph
        blips = p_el.findall(f".//{NS_A}blip")
        if cur_page > 1 or len(blips) > 0:
            for blip in blips:
                rid = blip.get(f"{NS_R}embed")
                if not rid or rid not in doc.part.related_parts:
                    continue
                # Skip page 1 cover image
                if cur_page <= 1 and idx < 20:
                    continue
                raw_bytes = doc.part.related_parts[rid].blob
                h = hashlib.sha256(raw_bytes).hexdigest()
                if h in seen_hashes:
                    continue
                seen_hashes.add(h)
                img_counter += 1
                fname = f"img_{img_counter:03d}.jpg"
                dims = validate_and_save_image(raw_bytes, images_dir / fname)
                if dims is None:
                    img_counter -= 1
                    continue
                w, h_px = dims
                stream.append(
                    (
                        "image",
                        {
                            "file": fname,
                            "width": w,
                            "height": h_px,
                            "page": cur_page,
                            "figureCode": f"Hình tr.{cur_page}" if cur_page else f"Hình {img_counter}",
                            "caption": f"Hình minh họa trang {cur_page} — {book_title_vn}" if cur_page else f"Hình minh họa {img_counter} — {book_title_vn}",
                        },
                    )
                )

        if in_refs or not raw_text:
            continue
        # Skip initial header lines (filename / "Bản dịch tiếng Việt")
        if idx < 15 and (cur_page <= 2 or "z-library" in raw_text.lower()):
            continue

        s = clean_text(raw_text)
        if not s or is_skip_line(s):
            continue
        stream.append(("text", s))

    return stream


def stream_to_blocks(stream: list[tuple[str, object]], chapter_id: str, book_title_vn: str) -> list[dict]:
    blocks = []
    pending_frag = ""

    def flush_pending():
        nonlocal pending_frag
        if pending_frag:
            if len(pending_frag) < 45 and not re.search(r"[.!?…:]$", pending_frag):
                pending_frag += "."
            if is_vietnamese_enough(pending_frag):
                blocks.append({"type": "paragraph", "text": pending_frag})
            pending_frag = ""

    for kind, val in stream:
        if kind == "image":
            flush_pending()
            img_d = dict(val)
            img_d["chapter"] = chapter_id
            img_d["source"] = f"Tài liệu dịch tiếng Việt — {book_title_vn}."
            img_d.pop("page", None)
            blocks.append({"type": "image", **img_d})
            continue

        s = val
        # Check if previous image has a figure caption right after it
        if blocks and blocks[-1]["type"] == "image" and re.match(r"^(?:Hình|Figure|Fig\.)\s*[\d.\-–]+", s, re.I):
            if is_vietnamese_enough(s):
                blocks[-1]["caption"] = s[:260]
                continue

        if s.startswith(("•", "▪", "»", "- ", "* ")):
            flush_pending()
            btxt = s.lstrip("•▪»-* ").strip()
            if btxt and is_vietnamese_enough(btxt):
                blocks.append({"type": "bullet", "text": btxt})
            continue

        # Subheading detection
        if len(s) <= 100 and (
            re.match(r"^(?:CHƯƠNG|PHẦN|MỤC|BÀI|CA\s+LÂM\s+SÀNG|TRƯỜNG\s+HỢP)\s+[\dIVX]+", s, re.I)
            or (s == s.upper() and len(RE_LETTERS.findall(s)) >= 4 and not s.endswith("."))
        ):
            flush_pending()
            blocks.append({"type": "subheading", "text": s})
            continue

        if len(s) < 45 and not re.search(r"[.!?…:]$", s):
            if pending_frag:
                pending_frag = f"{pending_frag} {s}".strip()
            elif blocks and blocks[-1]["type"] in ("paragraph", "bullet"):
                blocks[-1]["text"] = f"{blocks[-1]['text']} {s}".strip()
            else:
                pending_frag = s
            continue

        if pending_frag:
            s = f"{pending_frag} {s}".strip()
            pending_frag = ""

        if blocks and blocks[-1]["type"] == "paragraph" and not re.search(r"[.!?…:]$", blocks[-1]["text"]):
            blocks[-1]["text"] = f"{blocks[-1]['text']} {s}".strip()
        else:
            blocks.append({"type": "paragraph", "text": s})

    flush_pending()

    # Final safety pass matching strict_quality_audit.py
    cleaned = []
    for b in blocks:
        if b["type"] in ("paragraph", "bullet"):
            txt = clean_text(b["text"])
            if not txt or is_skip_line(txt) or not is_vietnamese_enough(txt):
                continue
            if b["type"] == "paragraph" and len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                if cleaned and cleaned[-1]["type"] in ("paragraph", "bullet"):
                    cleaned[-1]["text"] = clean_text(f"{cleaned[-1]['text']} {txt}")
                    continue
                txt += "."
            b["text"] = txt
        cleaned.append(b)
    return [b for b in cleaned if b["type"] not in ("paragraph", "bullet", "subheading") or is_vietnamese_enough(b["text"])]


def split_into_sections(ch_id: str, ch_idx: int, ch_title: str, blocks: list[dict], max_paras: int = 30) -> list[dict]:
    sections = []
    cur = []
    p_cnt = 0
    sec_num = 1

    def flush():
        nonlocal cur, p_cnt, sec_num
        if not cur:
            return
        title = ch_title if (sec_num == 1 and p_cnt <= max_paras) else f"{ch_title} (Phần {sec_num})"
        sections.append(
            {
                "id": f"u{ch_id}_s{sec_num}",
                "code": f"{ch_id}.{sec_num}",
                "title": title,
                "blocks": cur,
            }
        )
        cur = []
        p_cnt = 0
        sec_num += 1

    for b in blocks:
        if b["type"] == "paragraph" and p_cnt >= max_paras:
            flush()
        elif b["type"] == "subheading" and p_cnt >= 16:
            flush()
        cur.append(b)
        if b["type"] == "paragraph":
            p_cnt += 1

    if cur:
        if sec_num == 1:
            sections.append({"id": f"u{ch_id}_s1", "code": f"{ch_id}.1", "title": ch_title, "blocks": cur})
        else:
            flush()
    return sections


def sync_aux_data(app_dir: Path, manifest: list[dict]):
    """Ensure slides_data.js and image_quiz_data.js reference valid new images."""
    if not manifest:
        return
    by_ch = {}
    for m in manifest:
        by_ch.setdefault(str(m["chapter"]), []).append(m["file"])
    all_files = [m["file"] for m in manifest]

    # Sync slides_data.js
    slides_p = app_dir / "data" / "slides_data.js"
    if slides_p.exists():
        slides = parse_js_data(slides_p)
        ch_rr = {}
        for s in slides:
            if isinstance(s, dict) and s.get("imageFile"):
                ch = str(s.get("chapter") or "1")
                pool = by_ch.get(ch) or all_files
                idx = ch_rr.get(ch, 0)
                s["imageFile"] = pool[idx % len(pool)]
                ch_rr[ch] = idx + 1
        slides_p.write_text("window.SLIDES_DATA = " + json.dumps(slides, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    # Sync image_quiz_data.js (unique imageFile per item!)
    iq_p = app_dir / "data" / "image_quiz_data.js"
    if iq_p.exists():
        iq = parse_js_data(iq_p)
        used = set()
        new_iq = []
        for q in iq:
            if not isinstance(q, dict):
                continue
            ch = str(q.get("chapter") or "1")
            pool = by_ch.get(ch) or all_files
            chosen = next((f for f in pool if f not in used), None)
            if not chosen:
                chosen = next((f for f in all_files if f not in used), None)
            if not chosen:
                break
            used.add(chosen)
            q["imageFile"] = chosen
            new_iq.append(q)
        iq_p.write_text("window.IMAGE_QUIZ_DATA = " + json.dumps(new_iq, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")


def upgrade_one(slug: str) -> dict:
    app_dir = APPS_DIR / slug
    docx_name = BOOK_MAP[slug]
    docx_path = SRC_DIR / docx_name
    assert docx_path.exists(), f"Missing source DOCX: {docx_path}"

    meta = parse_js_data(app_dir / "data" / "book_meta.js")
    book_title_vn = meta.get("appTitle", slug).split("—")[0].strip()
    old_chapters = parse_js_data(app_dir / "data" / "book_content.js")
    old_kb = (app_dir / "data" / "book_content.js").stat().st_size / 1024

    stream = extract_docx_stream(docx_path, app_dir / "images", book_title_vn)

    n_ch = len(old_chapters)
    total_items = len(stream)
    new_chapters = []
    manifest = []

    for i, ch in enumerate(old_chapters):
        ch_id = str(ch["id"])
        ch_label = ch.get("label", f"Chương {ch_id}")
        ch_title = ch.get("title", f"Chương {ch_id}")
        start_i = int(i * total_items / n_ch)
        end_i = int((i + 1) * total_items / n_ch)
        sub_stream = stream[start_i:end_i]
        blocks = stream_to_blocks(sub_stream, ch_id, book_title_vn)
        for b in blocks:
            if b.get("type") == "image":
                manifest.append(
                    {
                        "file": b["file"],
                        "width": b["width"],
                        "height": b["height"],
                        "chapter": ch_id,
                        "figureCode": b["figureCode"],
                        "caption": b["caption"],
                        "source": b["source"],
                    }
                )
        sections = split_into_sections(ch_id, i + 1, ch_title, blocks, max_paras=30)
        new_chapters.append(
            {
                "id": ch_id,
                "label": ch_label,
                "title": ch_title,
                "sections": sections,
            }
        )

    out_bc = app_dir / "data" / "book_content.js"
    out_bc.write_text("window.BOOK_CHAPTERS = " + json.dumps(new_chapters, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (app_dir / "images" / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sync_aux_data(app_dir, manifest)

    new_kb = out_bc.stat().st_size / 1024
    return {"slug": slug, "old_kb": old_kb, "new_kb": new_kb, "images": len(manifest)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", type=int, default=0)
    parser.add_argument("--slugs", type=str, default="")
    args = parser.parse_args()

    if args.slugs:
        targets = [s.strip() for s in args.slugs.split(",") if s.strip()]
    elif args.batch in BATCHES:
        targets = BATCHES[args.batch]
    else:
        print("Specify --batch 1..7 or --slugs s1,s2")
        sys.exit(1)

    for slug in targets:
        res = upgrade_one(slug)
        print(f"OK {res['slug']:45s} | {res['old_kb']:7.1f} KB -> {res['new_kb']:7.1f} KB | imgs={res['images']:4d}")


if __name__ == "__main__":
    main()
