#!/usr/bin/env python3
"""
Offline OCR + Vietnamese PDF generator + Study-App data builder for scanned or
untranslated English medical PDFs in C:/Users/phucl/Desktop/cần dịch/sách đã dịch.

Subcommands:
  scan      Classify all PDFs in source dir (READY_VI | NEEDS_OCR | NEEDS_TRANSLATE_EN)
  ocr       Extract text from scanned PDF using pypdfium2 + RapidOCR (resumable checkpoints)
  make-pdf  Render translated Vietnamese JSON into a clean searchable UTF-8 PDF (fpdf2)
  build-app Write book_meta.js, book_content.js, images/manifest.json & context_<slug>.json
"""

import argparse
import json
import logging
import re
from pathlib import Path

import docx
from docx.shared import Pt as DocxPt, RGBColor as DocxRGB
import numpy as np
import pdfplumber
import pypdfium2 as pdfium
from fpdf import FPDF
from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.CRITICAL)

SRC_DIR = Path(r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch")
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")
FONT_REGULAR = Path(r"C:\Windows\Fonts\arial.ttf")
FONT_BOLD = Path(r"C:\Windows\Fonts\arialbd.ttf")

RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")
RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")


def classify_pdf(pdf_path: Path) -> dict:
    try:
        r = PdfReader(str(pdf_path))
        n = len(r.pages)
    except Exception as exc:
        return {
            "name": pdf_path.name,
            "pages": 0,
            "size_mb": round(pdf_path.stat().st_size / 1048576, 2),
            "status": "CORRUPT",
            "avg_chars": 0,
            "vn_ratio": 0.0,
            "error": str(exc)[:120],
        }
    if n == 0:
        return {"name": pdf_path.name, "pages": 0, "size_mb": round(pdf_path.stat().st_size / 1048576, 2), "status": "EMPTY", "avg_chars": 0, "vn_ratio": 0.0}
    idxs = sorted({min(n - 1, max(0, int(n * f))) for f in (0.12, 0.25, 0.4, 0.55, 0.7, 0.85)})
    total_chars = 0
    letters = 0
    vn = 0
    for i in idxs:
        t = (r.pages[i].extract_text() or "").strip()
        total_chars += len(t)
        letters += len(RE_LETTERS.findall(t))
        vn += len(RE_VN_CHARS.findall(t))
    avg_chars = total_chars / max(len(idxs), 1)
    vn_ratio = (vn / letters) if letters > 0 else 0.0
    if avg_chars < 150:
        status = "NEEDS_OCR"
    elif vn_ratio < 0.04:
        status = "NEEDS_TRANSLATE_EN"
    else:
        status = "READY_VI"
    return {
        "name": pdf_path.name,
        "pages": n,
        "size_mb": round(pdf_path.stat().st_size / 1048576, 2),
        "status": status,
        "avg_chars": round(avg_chars, 1),
        "vn_ratio": round(vn_ratio, 4),
    }


def cmd_scan(args):
    src = Path(args.src_dir)
    pdfs = sorted([p for p in src.glob("*.pdf") if not p.name.startswith("~$")])
    rows = [classify_pdf(p) for p in pdfs]
    needs = [r for r in rows if r["status"] != "READY_VI"]
    print(f"Scanned {len(rows)} PDFs in {src}: READY_VI={len(rows)-len(needs)}, NEEDS_ACTION={len(needs)}")
    for r in needs:
        print(f"  [{r['status']:18s}] {r['pages']:4d}p | {r['size_mb']:6.2f} MB | avg={r['avg_chars']:6.1f} | vn={r['vn_ratio']:.3f} | {r['name']}")
    if args.json_out:
        out_p = Path(args.json_out)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")


def cmd_ocr(args):
    from rapidocr_onnxruntime import RapidOCR

    pdf_path = Path(args.pdf)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    info = classify_pdf(pdf_path)
    total_pages = info["pages"]
    start_p = max(1, args.start_page)
    end_p = total_pages if args.max_pages <= 0 else min(total_pages, start_p + args.max_pages - 1)

    # Resume from checkpoint if present
    pages_map = {}
    if out_path.exists() and not args.fresh:
        try:
            prev = json.loads(out_path.read_text(encoding="utf-8"))
            for item in prev.get("pages", []):
                pages_map[item["page"]] = item["text"]
        except Exception:
            pass

    # Check if text layer already has clean English spacing (unless --force-ocr)
    use_text_layer = False
    if not args.force_ocr and info["avg_chars"] >= 150:
        with pdfplumber.open(str(pdf_path)) as pdf:
            sample_t = pdf.pages[min(total_pages - 1, 20)].extract_text(x_tolerance=1.2) or ""
            space_ratio = sample_t.count(" ") / max(len(sample_t), 1)
            if space_ratio >= 0.12:
                use_text_layer = True

    engine_name = "pdfplumber_text" if use_text_layer else "rapidocr_onnxruntime"
    print(f"OCR/Extract {pdf_path.name}: pages {start_p}..{end_p}/{total_pages} using {engine_name}", flush=True)

    def save_ckpt():
        ordered = [{"page": p, "text": pages_map[p]} for p in sorted(pages_map)]
        payload = {
            "pdf": pdf_path.name,
            "total_pages": total_pages,
            "ocr_engine": engine_name,
            "pages": ordered,
        }
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    if use_text_layer:
        with pdfplumber.open(str(pdf_path)) as pdf:
            for pnum in range(start_p, end_p + 1):
                if pnum in pages_map:
                    continue
                txt = (pdf.pages[pnum - 1].extract_text(x_tolerance=1.2) or "").strip()
                pages_map[pnum] = txt
                if len(pages_map) % args.checkpoint_every == 0:
                    save_ckpt()
    else:
        ocr = RapidOCR()
        doc = pdfium.PdfDocument(str(pdf_path))
        scale = args.dpi / 72.0
        for pnum in range(start_p, end_p + 1):
            if pnum in pages_map:
                continue
            page = doc[pnum - 1]
            bitmap = page.render(scale=scale)
            pil_img = bitmap.to_pil().convert("RGB")
            arr = np.array(pil_img)
            res, _ = ocr(arr)
            lines = []
            if res:
                # Sort top-to-bottom, then left-to-right
                res_sorted = sorted(res, key=lambda item: (min(pt[1] for pt in item[0]), min(pt[0] for pt in item[0])))
                for _box, text, score in res_sorted:
                    if float(score) >= 0.45 and text.strip():
                        lines.append(text.strip())
            pages_map[pnum] = "\n".join(lines)
            page.close()
            if pnum % args.checkpoint_every == 0 or pnum == end_p:
                save_ckpt()
                print(f"  checkpoint p.{pnum}/{end_p}", flush=True)
        doc.close()

    save_ckpt()
    print(f"DONE OCR: {len(pages_map)} pages saved to {out_path}", flush=True)


def merge_lines_to_paragraphs(raw_text: str) -> str:
    """Gop cac dong bi ngat cung trong OCR/PDF thanh doan van lien mach."""
    lines = [ln.strip() for ln in (raw_text or "").splitlines()]
    paras = []
    cur = ""
    for ln in lines:
        if not ln:
            if cur:
                paras.append(cur)
                cur = ""
            continue
        if ln.startswith(("•", "▪", "-", "*")) or (len(ln) <= 85 and ln.isupper() and not ln.endswith(".")):
            if cur:
                paras.append(cur)
                cur = ""
            paras.append(ln)
            continue
        if not cur:
            cur = ln
        elif not re.search(r"[.!?…:]$", cur):
            cur = f"{cur} {ln}".strip()
        else:
            paras.append(cur)
            cur = ln
    if cur:
        paras.append(cur)
    return "\n\n".join(paras)


def cmd_make_docx(args):
    """Xuat file Word (.docx) chuan cau truc Heading + doan van lien mach tu JSON da dich."""
    data = json.loads(Path(args.input).read_text(encoding="utf-8-sig"))
    title = args.title or data.get("title", "Sách Y khoa Dịch Tiếng Việt")

    doc = docx.Document()
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = DocxPt(11)

    p_title = doc.add_heading(title, level=0)
    p_sub = doc.add_paragraph("Bản dịch Tiếng Việt — Tự học BS")
    p_sub.runs[0].italic = True
    p_sub.runs[0].font.color.rgb = DocxRGB(71, 85, 105)

    for ch in data.get("chapters", []):
        ch_hdr = f"{ch.get('label', 'Chương ' + str(ch.get('id', '')))}: {ch.get('title', '')}".strip(": ")
        doc.add_heading(ch_hdr, level=1)
        for sec in ch.get("sections", []):
            sec_title = (sec.get("title") or "").strip()
            if sec_title:
                doc.add_heading(sec_title, level=2)
            for blk in sec.get("blocks", []):
                btype = blk.get("type", "paragraph")
                txt = (blk.get("text") or "").strip()
                if not txt:
                    continue
                if btype == "subheading":
                    doc.add_heading(txt, level=3)
                elif btype == "bullet":
                    doc.add_paragraph(txt, style="List Bullet")
                else:
                    doc.add_paragraph(txt)

    out_docx = Path(args.out)
    out_docx.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out_docx))
    print(f"DOCX_CREATED: {out_docx} ({out_docx.stat().st_size:,} bytes)", flush=True)


def cmd_make_pdf(args):
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    title = args.title or data.get("title", "Sách Y khoa Dịch Tiếng Việt")

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_font("ArialVN", "", str(FONT_REGULAR), uni=True)
    pdf.add_font("ArialVN", "B", str(FONT_BOLD), uni=True)

    # Title page
    pdf.add_page()
    pdf.set_font("ArialVN", "B", 18)
    pdf.ln(30)
    pdf.multi_cell(0, 10, title, align="C")
    pdf.ln(8)
    pdf.set_font("ArialVN", "", 11)
    pdf.multi_cell(0, 7, "Bản dịch Tiếng Việt — Tự học BS", align="C")

    for ch in data.get("chapters", []):
        pdf.add_page()
        pdf.set_font("ArialVN", "B", 14)
        ch_hdr = f"{ch.get('label', 'Chương ' + str(ch.get('id', '')))}: {ch.get('title', '')}".strip(": ")
        pdf.multi_cell(0, 8, ch_hdr)
        pdf.ln(3)

        for sec in ch.get("sections", []):
            pdf.set_font("ArialVN", "B", 11.5)
            pdf.multi_cell(0, 7, sec.get("title", ""))
            pdf.ln(1.5)
            for blk in sec.get("blocks", []):
                btype = blk.get("type", "paragraph")
                txt = (blk.get("text") or "").strip()
                if not txt:
                    continue
                if btype == "subheading":
                    pdf.set_font("ArialVN", "B", 10.5)
                    pdf.multi_cell(0, 6.5, txt)
                    pdf.ln(1)
                elif btype == "bullet":
                    pdf.set_font("ArialVN", "", 10)
                    pdf.multi_cell(0, 6, f"• {txt}")
                    pdf.ln(0.5)
                else:
                    pdf.set_font("ArialVN", "", 10)
                    pdf.multi_cell(0, 6, txt)
                    pdf.ln(1.5)

    out_pdf = Path(args.out)
    out_pdf.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(out_pdf))
    print(f"PDF_CREATED: {out_pdf} ({out_pdf.stat().st_size:,} bytes)", flush=True)


def cmd_build_app(args):
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    slug = args.slug
    app_dir = APPS_DIR / slug
    data_dir = app_dir / "data"
    img_dir = app_dir / "images"
    data_dir.mkdir(parents=True, exist_ok=True)
    img_dir.mkdir(parents=True, exist_ok=True)

    chapters = []
    context_chapters = []
    for ch in data.get("chapters", []):
        ch_id = str(ch["id"])
        secs = []
        sample_paras = []
        for si, sec in enumerate(ch.get("sections", []), 1):
            blocks = [b for b in sec.get("blocks", []) if b.get("text")]
            if not blocks:
                continue
            secs.append({
                "id": sec.get("id") or f"u{ch_id}_s{si}",
                "code": sec.get("code") or f"{ch_id}.{si}",
                "title": sec.get("title") or f"Mục {si}",
                "blocks": blocks,
            })
            for b in blocks:
                if len(sample_paras) < 14 and b.get("type") in ("paragraph", "subheading", "bullet"):
                    sample_paras.append(b["text"][:320])
        if not secs:
            continue
        chapters.append({
            "id": ch_id,
            "part": ch.get("part") or "Nội dung chính",
            "label": ch.get("label") or f"Chương {ch_id}",
            "shortLabel": ch.get("shortLabel") or f"Ch.{ch_id}",
            "title": ch.get("title") or f"Chương {ch_id}",
            "sections": secs,
        })
        context_chapters.append({
            "id": ch_id,
            "part": ch.get("part") or "Nội dung chính",
            "title": ch.get("title") or f"Chương {ch_id}",
            "sectionCount": len(secs),
            "imageCount": 0,
            "images": [],
            "excerpts": sample_paras,
        })

    quick_topics = [{"label": f"{c['shortLabel']}: {c['title'][:28]}", "ch": c["id"]} for c in chapters[:6]]
    meta = {
        "badge": args.badge,
        "appTitle": args.app_title,
        "bookCitation": args.citation,
        "pptxFooter": args.title,
        "storageKey": args.storage_key,
        "exportFilename": f"tien_do_{slug.replace('-', '_')}.json",
        "unitLabelPlural": f"{len(chapters)} Chương",
        "disclaimerBanner": "",
        "quickTopics": quick_topics,
    }
    (data_dir / "book_meta.js").write_text(
        "window.BOOK_META = " + json.dumps(meta, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    bc_json = json.dumps(chapters, ensure_ascii=False, separators=(",", ":"))
    (data_dir / "book_content.js").write_text(f"window.BOOK_CHAPTERS = {bc_json};\n", encoding="utf-8")
    (img_dir / "manifest.json").write_text("[]\n", encoding="utf-8")

    ctx = {
        "slug": slug,
        "title": args.title,
        "totalChapters": len(chapters),
        "totalImages": 0,
        "chapters": context_chapters,
    }
    ctx_out = Path(args.context_out)
    ctx_out.parent.mkdir(parents=True, exist_ok=True)
    ctx_out.write_text(json.dumps(ctx, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"APP_SCAFFOLD_OK {slug}: {len(chapters)} chapters, {sum(len(c['sections']) for c in chapters)} sections", flush=True)


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_scan = sub.add_parser("scan")
    p_scan.add_argument("--src-dir", default=str(SRC_DIR))
    p_scan.add_argument("--json-out", default="")

    p_ocr = sub.add_parser("ocr")
    p_ocr.add_argument("--pdf", required=True)
    p_ocr.add_argument("--out", required=True)
    p_ocr.add_argument("--start-page", type=int, default=1)
    p_ocr.add_argument("--max-pages", type=int, default=0)
    p_ocr.add_argument("--dpi", type=int, default=180)
    p_ocr.add_argument("--checkpoint-every", type=int, default=20)
    p_ocr.add_argument("--force-ocr", action="store_true")
    p_ocr.add_argument("--fresh", action="store_true")

    p_docx = sub.add_parser("make-docx")
    p_docx.add_argument("--input", required=True)
    p_docx.add_argument("--out", required=True)
    p_docx.add_argument("--title", default="")

    p_pdf = sub.add_parser("make-pdf")
    p_pdf.add_argument("--input", required=True)
    p_pdf.add_argument("--out", required=True)
    p_pdf.add_argument("--title", default="")

    p_app = sub.add_parser("build-app")
    p_app.add_argument("--input", required=True)
    p_app.add_argument("--slug", required=True)
    p_app.add_argument("--title", required=True)
    p_app.add_argument("--app-title", required=True)
    p_app.add_argument("--badge", required=True)
    p_app.add_argument("--citation", required=True)
    p_app.add_argument("--storage-key", required=True)
    p_app.add_argument("--context-out", required=True)

    args = parser.parse_args()
    if args.cmd == "scan":
        cmd_scan(args)
    elif args.cmd == "ocr":
        cmd_ocr(args)
    elif args.cmd == "make-docx":
        cmd_make_docx(args)
    elif args.cmd == "make-pdf":
        cmd_make_pdf(args)
    elif args.cmd == "build-app":
        cmd_build_app(args)


if __name__ == "__main__":
    main()
