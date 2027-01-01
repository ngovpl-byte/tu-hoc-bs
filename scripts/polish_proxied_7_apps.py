#!/usr/bin/env python3
"""
Deep repair of Harper's 4e (harper-da-lieu-nhi) and 6 other flagged drphuclam-assets apps.
Reads downloaded sources from scratch/proxied_7/<slug>/ and writes cleaned local overrides
into public/apps/<slug>/data/book_content.js and public/apps/<slug>/index.html.
"""

import argparse
import json
import re
from pathlib import Path

SCRATCH_DIR = Path(
    r"C:\Users\phucl\.gemini\antigravity\brain\7d0ee93a-a5ca-43b6-a5fc-614c7a93e642\scratch\proxied_7"
)
APPS_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps")

PROXIED_7 = [
    "harper-da-lieu-nhi",
    "da-lieu-std-sardana",
    "benh-ly-mong",
    "benh-ly-toc-da-dau",
    "dermatology-diaries",
    "nail-disorders-singal",
    "nhiem-trung-da",
]

RE_LOWER = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]")
RE_VN = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]"
)

# =============================================================================
# 1. HARPER'S 4E (harper-da-lieu-nhi)
# =============================================================================
HARPER_WM_RE = re.compile(
    r"(?:(?:Harper['’]s\s+Textbook\s+of\s+Pediatric\s+Dermatology|Giáo\s+trình\s+Da\s+liễu\s+Nhi\s+khoa\s+Harper)"
    r",\s*(?:Ấn\s+bản\s+(?:lần\s+)?(?:thứ\s+tư|4)|Fourth\s+Edition)\.?\s*"
    r"(?:(?:Chủ\s+biên|Biên\s+tập|Edited\s+by):?\s*Peter\s+Hoeger,\s*Veronica\s+Kinsler\s+(?:và|and)\s+Albert\s+Yan\.?\s*)?)?"
    r"(?:©\s*2020\s*John\s+Wiley\s*&\s*Sons\s+Ltd\.?\s*)?"
    r"(?:(?:Xuất\s+bản(?:\s+năm)?\s+2020\s+bởi|Published\s+2020\s+by)\s+John\s+Wiley\s*&\s*Sons\s+Ltd\.?)?",
    re.I,
)
HARPER_EN_REF = re.compile(r"(?:19|20)\d{2};\s*\d+(?:\(\d+\))?:\s*\d+[–\-]\d+\.?$")
HARPER_RUN_HDR = re.compile(r"^P\.?\s*\d+[:\s][^\n]{1,20}$")
HARPER_MINI_TOC = re.compile(r"^.{2,90},\s*\d{1,4}(?:\s+.{2,60},\s*\d{1,4})*\.?$")
HARPER_AUTHOR_BYLINE = re.compile(r"^(?:[A-ZÀ-Ỹ][a-zà-ỹ\.\-\' ]+\d+(?:,\d+)*(?:\s*(?:&|,)\s*)?)+$")
HARPER_AFFIL = re.compile(
    r"^(?:\d+\s+)?(?:Khoa|Viện|Bệnh viện|Đại học|Trường|Trung tâm|Department|Institute|Hospital|University|Ormond Street|Washington, St\.)\b"
)
HARPER_CITE_RE = re.compile(r"\s*\[\s*\d+(?:\s*[,–\-]\s*\d+)*\s*\]")

HARPER_REAL_HEADS = {
    "Tóm tắt", "Giới thiệu", "Các điểm then chốt", "Điểm then chốt",
    "Dịch tễ học", "Bệnh sinh", "Sinh bệnh học", "Cơ chế bệnh sinh",
    "Biểu hiện lâm sàng", "Chẩn đoán", "Chẩn đoán phân biệt",
    "Điều trị", "Xử trí", "Tiên lượng", "Kết luận", "Định nghĩa", "Lịch sử",
}

HARPER_TITLE_FIX = {
    "Ch.37": "Viêm da mủ và Hội chứng liên quan",
    "Ch.38": "Các biểu hiện ở da của nhiễm khuẩn toàn thân",
    "Ch.72": "Các biểu hiện ở da của bệnh lý tiêu hóa",
    "Ch.91": "U vàng hạt ở thiếu nhi và các bệnh mô bào không Langerhans",
    "Ch.95": "Hội chứng Buschke–Ollendorff và các bệnh mô liên kết",
    "Ch.97": "Các bệnh thoái hóa kính, Hội chứng da cứng và xơ cứng",
    "Ch.108": "Hội chứng Proteus và các rối loạn phát triển quá mức",
    "Ch.140": "Hội chứng Rothmund–Thomson và các rối loạn nhạy cảm ánh sáng",
    "Ch.170": "Các phương pháp di truyền mới điều trị bệnh da",
}


def clean_harper_text(s: str) -> str:
    if not s:
        return s
    s = s.replace("\u037e", ";").replace("\u2010", "-")
    s = HARPER_WM_RE.sub(lambda m: " " if len(m.group(0).strip()) >= 15 else m.group(0), s)
    s = HARPER_CITE_RE.sub("", s)
    s = re.sub(r"\bCHƯƠNG\s+(\d+)([A-ZÀ-Ỹ])", r"CHƯƠNG \1: \2", s)
    s = re.sub(r"([A-Za-zÀ-Ỹ])(Giới thiệu,\s*\d+)", r"\1 — \2", s)
    s = re.sub(r"\(\s*\)", "", s)
    s = re.sub(r"\s+([.,;:])", r"\1", s)
    return re.sub(r"[ \t]{2,}", " ", s).strip()


def polish_harper(data: list) -> list:
    for ch in data:
        for sec in ch.get("sections", []):
            sec["title"] = sec.get("title", "").replace("\u037e", ";").replace("\u2010", "-")
            for k, v in HARPER_TITLE_FIX.items():
                if sec.get("code") == k or sec.get("title", "").startswith(
                    ("Viêm da mủ và Hội chứng", "Các biểu hiện ở da của", "U vàng hạt ở thiếu nhi và các",
                     "Hội chứng Buschke–Ollendorff, Hội chứng", "Các bệnh thoái hóa kính, Hội chứng da cứng và",
                     "Hội chứng Proteus và các rối loạn", "Hội chứng Rothmund–Thomson, Hội chứng",
                     "Các phương pháp di truyền mới điều trị bệnh")
                ):
                    if k in str(sec.get("code", "")) or (k == "Ch.38" and sec.get("code") == "Ch.38"):
                        sec["title"] = v
                    elif k == "Ch.72" and sec.get("code") == "Ch.72":
                        sec["title"] = v
                    elif k != "Ch.38" and k != "Ch.72" and sec.get("code") == k:
                        sec["title"] = v

            blocks = sec.get("blocks", [])
            pre_cleaned = []
            for idx, b in enumerate(blocks):
                nb = dict(b)
                t = nb.get("type", "")
                if t == "image":
                    cap = clean_harper_text(nb.get("caption", ""))
                    cap = re.sub(r"\s*\(?\s*(?:Nguồn:|In lại với sự cho phép của John Wiley)[^)]*\)?\.?$", "", cap, flags=re.I).strip()
                    if cap and not re.search(r"[.!?…]$", cap):
                        last_dot = cap.rfind(".")
                        if last_dot >= 60:
                            cap = cap[: last_dot + 1]
                        else:
                            cap = cap.rstrip(" ,;:-") + "…"
                    nb["caption"] = cap
                    pre_cleaned.append(nb)
                    continue

                if t not in ("paragraph", "bullet", "subheading"):
                    pre_cleaned.append(nb)
                    continue

                txt = clean_harper_text(nb.get("text", ""))
                if not txt:
                    continue
                if HARPER_EN_REF.search(txt) or HARPER_RUN_HDR.match(txt):
                    continue
                if HARPER_MINI_TOC.match(txt):
                    continue
                if idx <= 4 and (
                    HARPER_AUTHOR_BYLINE.match(txt)
                    or HARPER_AFFIL.match(txt)
                    or (t == "subheading" and txt not in HARPER_REAL_HEADS and len(txt) < 65 and re.search(r"[A-Z]\.\s*[A-Z]|&", txt))
                ):
                    continue
                if t == "subheading" and txt not in HARPER_REAL_HEADS and len(txt) <= 8:
                    continue

                if idx <= 4:
                    txt = re.sub(
                        r"^.{0,120}?(?:Khoa\s+Da\s+liễu|Khoa\s+Dịch\s+tễ|Bệnh\s+viện\s+Nhi|Bệnh\s+viện\s+Đại\s+học|Trường\s+Vệ\s+sinh)[^.]{0,220}?(?:Đức|Vương\s+quốc\s+Anh|Anh|Hoa\s+Kỳ|Mỹ|Pháp|Ý|Thụy\s+Sĩ|Úc|Canada|Nhật\s+Bản|London|New\s+York|Boston)\s+(?:2\s+Trung\s+tâm[^—]+?Anh\s+)?(?=[A-ZĐÀ-Ỹ])",
                        "",
                        txt,
                    )
                # Strip inline leading mini-TOC fragment like "sơ sinh, 133 phụ thuộc..."
                txt = re.sub(r"^.{3,55},\s*\d{1,4}\s+(?=[a-zà-ỹ])", "", txt)
                nb["text"] = txt
                pre_cleaned.append(nb)

            # Merge split subheading + lowercase paragraph (fixes ~838 blocks!)
            merged = []
            i = 0
            while i < len(pre_cleaned):
                cur = pre_cleaned[i]
                if (
                    cur.get("type") == "subheading"
                    and cur.get("text", "") not in HARPER_REAL_HEADS
                    and i + 1 < len(pre_cleaned)
                    and pre_cleaned[i + 1].get("type") == "paragraph"
                    and pre_cleaned[i + 1].get("text", "")
                    and (RE_LOWER.match(pre_cleaned[i + 1]["text"]) or pre_cleaned[i + 1]["text"][0] in "([,")
                ):
                    merged.append({"type": "paragraph", "text": f"{cur['text']} {pre_cleaned[i + 1]['text']}".strip()})
                    i += 2
                    continue
                if cur.get("type") == "subheading" and cur.get("text", "") not in HARPER_REAL_HEADS:
                    if "." in cur["text"] or len(cur["text"]) > 65:
                        cur = {"type": "paragraph", "text": cur["text"]}
                merged.append(cur)
                i += 1

            # Merge bullet/paragraph + lowercase paragraph
            final_blks = []
            for b in merged:
                bt = b.get("type", "")
                btxt = b.get("text", "").strip()
                if bt == "subheading" and btxt not in HARPER_REAL_HEADS and len(btxt) <= 8:
                    continue
                if bt == "paragraph" and btxt and RE_LOWER.match(btxt):
                    if final_blks and final_blks[-1].get("type") == "bullet" and not re.search(r"[.!?]$", final_blks[-1]["text"]):
                        final_blks[-1]["text"] = f"{final_blks[-1]['text']} {btxt}".strip()
                        continue
                    if final_blks and final_blks[-1].get("type") == "paragraph" and not re.search(r"[.!?…:]$", final_blks[-1]["text"]):
                        final_blks[-1]["text"] = f"{final_blks[-1]['text']} {btxt}".strip()
                        continue
                    if final_blks and final_blks[-1].get("type") == "paragraph" and final_blks[-1]["text"].endswith("."):
                        if re.match(r"^(?:và|hoặc|nhưng|của|cho|với|trong|từ|bởi|do|để|như|khi|mà|nếu|phụ thuộc)\b", btxt, re.I):
                            final_blks[-1]["text"] = f"{final_blks[-1]['text'][:-1]} {btxt}".strip()
                            continue
                final_blks.append(b)

            # Fix dangling last non-image block
            last_txt_idx = next((idx for idx in range(len(final_blks) - 1, -1, -1) if final_blks[idx].get("type") != "image"), None)
            if last_txt_idx is not None:
                lb = final_blks[last_txt_idx]
                if lb.get("type") == "subheading" and lb.get("text", "") not in HARPER_REAL_HEADS:
                    final_blks.pop(last_txt_idx)
                elif lb.get("type") == "paragraph" and not re.search(r"[.!?…:]$", lb.get("text", "")):
                    lb["text"] = lb["text"].rstrip(" ,;:-") + "…"

            for b in final_blks:
                if b.get("type") == "paragraph" and b.get("text") and RE_LOWER.match(b["text"]):
                    if not re.match(r"^(?:pH|mL|mg|kg|p53|mRNA|tRNA)\b", b["text"]):
                        b["text"] = b["text"][0].upper() + b["text"][1:]

            sec["blocks"] = final_blks
    return data


# =============================================================================
# 2. SARDANA STD (da-lieu-std-sardana)
# =============================================================================
SARDANA_GREEK_CID = [
    (r"integrin \(cid:0\)6\(cid:0\)4", "integrin α6β4"),
    (r"Đơn vị melanin biểu bì \(cid:0\) 1:36", "Đơn vị melanin biểu bì = 1:36"),
    (r"IFN-\(cid:0\)", "IFN-γ"),
    (r"interferon-\(cid:0\), TNF-\(cid:0\)", "interferon-γ, TNF-α"),
    (r"TNF-\(cid:0\)", "TNF-α"),
    (r"interferon-\(cid:0\)-2b", "interferon-α-2b"),
]
SARDANA_DR_CODE = re.compile(r"\s*(?:\(cid:0\))?\s*(?:\bQ\b\s*)?\bDR[a-z]?\d*\.\d+(?:\s*,\s*DR[a-z]?\d*\.\d+)*\s*$", re.I)
SARDANA_ACRONYMS = {
    "Hiv": "HIV", "Std": "STD", "Dress": "DRESS", "Sjs": "SJS", "Ten": "TEN",
    "Aga": "AGA", "Uva": "UVA", "Uvb": "UVB", "Puva": "PUVA", "Dlqi": "DLQI",
    "Pasi": "PASI", "Gpa": "GPA", "Epp": "EPP", "Irs": "IRS", "Sle": "SLE",
    "Ra": "RA", "Hsv": "HSV", "Hpv": "HPV", "Nb": "NB", "Em": "EM",
}
SARDANA_FIG_SH = re.compile(r"^(?:[A-L](?:\s+[A-L]){0,2}|[1-4](?:\s+[1-4])?|I{1,3}|IV)$")


def clean_sardana_text(t: str) -> str:
    if not t:
        return t
    t = t.replace("\u037e", ";").replace("\uf0b3", "≥")
    for pat, rep in SARDANA_GREEK_CID:
        t = re.sub(pat, rep, t)
    t = re.sub(r"\s*\(cid:127\)\s*", " • ", t)
    t = re.sub(r"\(cid:0\)\s*(?=(?:DR[a-z]?\d*\.\d+|:))", " ", t)
    t = re.sub(r"\(cid:0\)\s*", " • ", t)
    t = re.sub(r"(?:(?<=[\s.,;:)\]\"'’”])|^)Q(?=\s|[.,;:!?]|$)", "", t)
    t = re.sub(r"\s*và Lisa Dunkley\.\s*©\s*2018 John Wiley & Sons Ltd\.\s*Xuất bản 2018\.?", "", t)
    t = re.sub(r"\b([A-Za-z]{3,})-\s+([a-z]{2,})\b", r"\1\2", t)
    t = re.sub(r"(?:\s*/?\*?)?(?:Dành\s+cho\s+học\s+nâng\s+cao|cho\s+kiến\s+thức\s+nâng\s+cao)(?:\s*[-–—]\s*)?", " ", t, flags=re.I)
    t = re.sub(r"(Hình\s+\d+\.\d+[A-Z]?)\s+and\s+([A-Z]\b)", r"\1 và \2", t)
    t = re.sub(r"\s+([.,;:])", r"\1", t)
    return re.sub(r"\s{2,}", " ", t).strip()


def polish_sardana(data: list) -> list:
    for ch in data:
        new_secs = []
        for sec in ch.get("sections", []):
            st = clean_sardana_text(sec.get("title", ""))
            st = SARDANA_DR_CODE.sub("", st).strip(" •-")
            for k, v in SARDANA_ACRONYMS.items():
                st = re.sub(rf"\b{k}\b", v, st)

            blks = sec.get("blocks", [])
            if not blks:
                continue

            # Merge bogus fragment sections back into previous section
            if new_secs and (re.match(r"^[•▪(]|[:.,)]$", st) or st in ("HIV.", "Ii Iii", "Redd)", "Tha,", "Azt +")):
                target_sec = new_secs[-1]
            else:
                sec["title"] = st or ch.get("title", "")
                sec["blocks"] = []
                new_secs.append(sec)
                target_sec = sec

            out = target_sec["blocks"]
            for b in blks:
                nb = dict(b)
                bt = nb.get("type", "")
                if bt == "image":
                    cap = clean_sardana_text(nb.get("caption", ""))
                    if len(cap) > 300:
                        m_cut = re.search(r"^(.{40,260}?\.)\s+", cap)
                        if m_cut:
                            cap = m_cut.group(1)
                    nb["caption"] = cap
                    out.append(nb)
                    continue

                if bt not in ("paragraph", "bullet", "subheading"):
                    out.append(nb)
                    continue

                txt = clean_sardana_text(nb.get("text", ""))
                if not txt:
                    continue
                if bt == "subheading" and SARDANA_FIG_SH.match(txt):
                    continue
                if bt == "subheading" and RE_LOWER.match(txt) and out and out[-1].get("type") in ("paragraph", "bullet"):
                    out[-1]["text"] = f"{out[-1]['text']} {txt}".strip()
                    continue

                # Split multi-bullet paragraphs AND bullets
                if bt in ("paragraph", "bullet") and ("•" in txt or "▪" in txt):
                    parts = [p.strip() for p in re.split(r"\s*[•▪]\s+", txt) if p.strip()]
                    if len(parts) >= 2:
                        if bt == "paragraph" and not re.match(r"^\s*[•▪]", txt):
                            out.append({"type": "paragraph", "text": parts[0]})
                            parts = parts[1:]
                        for p in parts:
                            out.append({"type": "bullet", "level": 1, "text": p})
                        continue

                # Lettered list paragraphs -> bullet
                if bt == "paragraph" and re.match(r"^(?:[a-f]|i)\.\s+(.+)$", txt):
                    m_l = re.match(r"^(?:[a-f]|i)\.\s+(.+)$", txt)
                    out.append({"type": "bullet", "text": m_l.group(1).strip()})
                    continue

                # Merge lowercase paragraph continuation
                if bt == "paragraph" and RE_LOWER.match(txt) and out and out[-1].get("type") in ("paragraph", "bullet") and not re.search(r"[.!?]$", out[-1]["text"]):
                    out[-1]["text"] = f"{out[-1]['text']} {txt}".strip()
                    continue

                nb["text"] = txt
                out.append(nb)

            for b in out:
                if b.get("type") == "paragraph" and b.get("text") and RE_LOWER.match(b["text"]):
                    if not re.match(r"^(?:pH|mL|mg|kg|p53|mRNA|tRNA)\b", b["text"]):
                        b["text"] = b["text"][0].upper() + b["text"][1:]

        ch["sections"] = [s for s in new_secs if s.get("blocks")]
    return data


# =============================================================================
# 3. OTHER 5 PROXIED APPS
# =============================================================================
def polish_other_5(slug: str, data: list) -> list:
    if slug == "benh-ly-mong":
        drop_sec = re.compile(r"^Tài liệu đọc thêm\b", re.I)
        drop_meta = re.compile(
            r"^(?:Lưu ý (?:về nguồn|văn bản):|Lỗi in(?: có thể)?:|Tr\.\d+:\s*chú thích Hình .* lớp chữ PDF|"
            r"Mục \d+ \(tr\.\d+\) bị lớp chữ PDF|Câu \"[^\"]+\" trong sách có vẻ là lỗi in|Sách viết \"mixed pseudocyst)",
            re.I,
        )
        inline_meta = re.compile(r"\s*\((?:Câu này (?:bị lỗi chính tả|nằm xen)[^)]*|sách dẫn \"xem tr\.[^)]*)\)", re.I)
        prefix_meta = re.compile(r"^Ở Hình \d+\.\d+ \(tr\.\d+\) lớp chữ PDF[^.]+\.\s*", re.I)

        for ch in data:
            new_secs = []
            for sec in ch.get("sections", []):
                blks = sec.get("blocks", [])
                if not blks:
                    continue
                st = re.sub(r"\s*\[tr\.[\d–\-,\s]+\]\s*$", "", sec.get("title", "")).strip()
                if drop_sec.match(st) and any(k in b.get("text", "") for b in blks for k in ("không chép lại", "lớp chữ", "Lỗi in")):
                    continue
                sec["title"] = st
                out = []
                for b in blks:
                    nb = dict(b)
                    if nb.get("type") in ("paragraph", "bullet", "subheading"):
                        t = inline_meta.sub("", prefix_meta.sub("", nb.get("text", ""))).strip()
                        if not t or drop_meta.match(t):
                            continue
                        if nb["type"] == "paragraph" and RE_LOWER.match(t) and out and out[-1].get("text", "").rstrip().endswith((":", ";")):
                            nb["type"] = "bullet"
                        nb["text"] = t
                    out.append(nb)
                if out:
                    sec["blocks"] = out
                    new_secs.append(sec)
            ch["sections"] = new_secs

    elif slug == "benh-ly-toc-da-dau":
        drop_th = re.compile(r"^Tổng hợp từ sách gốc tr\.[\d–\-,\s]+(?:\s*\([^)]*(?:lược bớt|lỗi bố cục|cần đối chiếu)[^)]*\))?\.?$", re.I)
        hybrid_th = re.compile(r"^Tổng hợp từ sách gốc tr\.[\d–\-,\s]+[.;]\s*", re.I)
        inline_cd = re.compile(r"\s*\([^)]*(?:cần đối chiếu sách gốc|câu gốc bị lỗi)[^)]*\)", re.I)
        for ch in data:
            for sec in ch.get("sections", []):
                sec["title"] = re.sub(r"\s*\[tr\.[\d–\-,\s]+\]\s*$", "", sec.get("title", "")).strip()
                out = []
                for b in sec.get("blocks", []):
                    nb = dict(b)
                    if nb.get("type") in ("paragraph", "bullet", "subheading"):
                        t = nb.get("text", "").strip()
                        if drop_th.match(t):
                            continue
                        t = hybrid_th.sub("", inline_cd.sub("", t)).strip()
                        if t:
                            if t[0].islower() and nb["type"] == "paragraph":
                                t = t[0].upper() + t[1:]
                            nb["text"] = t
                            out.append(nb)
                    else:
                        out.append(nb)
                for b in out:
                    if b.get("type") == "paragraph" and b.get("text") and RE_LOWER.match(b["text"]):
                        if not re.match(r"^(?:pH|mL|mg|kg|p53|mRNA|tRNA)\b", b["text"]):
                            b["text"] = b["text"][0].upper() + b["text"][1:]
                sec["blocks"] = out

    elif slug == "dermatology-diaries":
        sec_dup_en = re.compile(r"(\([A-Za-z][^)]+\))\s*—\s*[A-Za-z0-9\s\-\'’/,]+$")
        for ch in data:
            for sec in ch.get("sections", []):
                sec["title"] = sec_dup_en.sub(r"\1", sec.get("title", "")).strip()
                out = []
                for b in sec.get("blocks", []):
                    if b.get("type") == "paragraph" and b.get("text", "").strip() == "***":
                        continue
                    nb = dict(b)
                    t = (nb.get("text") or "").strip()
                    if nb.get("type") == "paragraph" and t and RE_LOWER.match(t):
                        idx = next((i for i in range(len(out) - 1, -1, -1) if out[i].get("type") in ("paragraph", "bullet")), None)
                        if idx is not None and not out[idx]["text"].rstrip().endswith((".", "?", "!")):
                            out[idx]["text"] = out[idx]["text"].rstrip() + " " + t
                            continue
                    out.append(nb)
                for b in out:
                    if b.get("type") == "paragraph" and b.get("text") and RE_LOWER.match(b["text"]):
                        if not re.match(r"^(?:pH|mL|mg|kg|p53|mRNA|tRNA)\b", b["text"]):
                            b["text"] = b["text"][0].upper() + b["text"][1:]
                sec["blocks"] = out

    elif slug == "nail-disorders-singal":
        junk_img = re.compile(r"^Hình \(tr\.\d+\):\s*(?:Lớp nền|Ảnh nền mờ tách từ PDF|Mảnh đồ họa)", re.I)
        for ch in data:
            for sec in ch.get("sections", []):
                out = []
                for b in sec.get("blocks", []):
                    if b.get("type") == "image" and junk_img.match(b.get("caption", "")):
                        continue
                    if b.get("type") == "paragraph" and "•" in b.get("text", ""):
                        lines = [ln.strip() for ln in b["text"].split("\n") if ln.strip()]
                        if len(lines) >= 2:
                            for ln in lines:
                                if ln.startswith("•"):
                                    out.append({"type": "bullet", "text": re.sub(r"^•\s*", "", ln)})
                                else:
                                    out.append({"type": "paragraph", "text": ln})
                            continue
                    out.append(b)
                sec["blocks"] = out

    elif slug == "nhiem-trung-da":
        md_italic = re.compile(r"(?<!\*)\*([^*\n]+?)\*(?!\*)")
        unmatched_star = re.compile(r"(?<!\w)\*(?=[A-Z])")
        debris_paren = re.compile(r"\s*\([^)]*(?:cần đối chiếu sách gốc|chữ gốc(?: bị)? vỡ|bố cục gốc vỡ|cột gốc xáo trộn)[^)]*\)", re.I)
        debris_semi = re.compile(r";\s*(?:phần còn lại |bảng gốc bị vỡ cột nên [^.;]+|chữ gốc vỡ,\s*|bố cục gốc vỡ,\s*[^)]*)cần đối chiếu sách gốc[^.;)]*", re.I)
        debris_dash = re.compile(r"\s*-\s*cần đối chiếu sách gốc tr\.\d+", re.I)
        broken_src = re.compile(r"^Nguồn bị lỗi:.*?Chỉ có phác đồ trong ", re.I)
        for ch in data:
            for sec in ch.get("sections", []):
                sec["title"] = re.sub(r"\s*\[tr\.[\d–\-,\s]+\]\s*$", "", sec.get("title", "")).strip()
                for b in sec.get("blocks", []):
                    if b.get("type") in ("paragraph", "bullet", "subheading"):
                        t = b.get("text", "")
                        t = md_italic.sub(r"\1", t)
                        t = unmatched_star.sub("", t)
                        t = debris_paren.sub("", debris_semi.sub("", debris_dash.sub("", t)))
                        t = broken_src.sub("Phác đồ điều trị xem trong ", t)
                        t = t.replace(" -> ", " → ").replace("<=", "≤")
                        t = re.sub(r"\s*\[tr\.[\d–\-,\s]+\]\s*$", "", t)
                        b["text"] = re.sub(r"\s{2,}", " ", t).strip()
            ch["sections"] = [s for s in ch.get("sections", []) if s.get("blocks")]
    return data


def parse_book_js(path: Path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", raw)
    if not m:
        raise ValueError(f"{path}: missing window.BOOK_CHAPTERS =")
    payload = raw[m.end():].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def count_blocks(data: list) -> int:
    return sum(len(sec.get("blocks", [])) for ch in data for sec in ch.get("sections", []))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    apply_mode = bool(args.apply and not args.dry_run)

    print(f"=== polish_proxied_7_apps.py ({'APPLY' if apply_mode else 'DRY-RUN'}) ===")
    for slug in PROXIED_7:
        src_dir = SCRATCH_DIR / slug
        data = parse_book_js(src_dir / "data" / "book_content.js")
        orig = count_blocks(data)

        if slug == "harper-da-lieu-nhi":
            data = polish_harper(data)
        elif slug == "da-lieu-std-sardana":
            data = polish_sardana(data)
        else:
            data = polish_other_5(slug, data)

        kept = count_blocks(data)
        print(f"{slug}: {orig} -> {kept} blocks")

        if apply_mode:
            dst_dir = APPS_DIR / slug
            (dst_dir / "data").mkdir(parents=True, exist_ok=True)
            out_js = "window.BOOK_CHAPTERS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
            (dst_dir / "data" / "book_content.js").write_text(out_js, encoding="utf-8")

            html = (src_dir / "index.html").read_text(encoding="utf-8", errors="replace")
            if slug == "harper-da-lieu-nhi":
                html = html.replace('.replace(/>/g,"&gt;")', '.replace(/>/g,"&gt;").replace(/"/g,"&quot;")')
            html, n = re.subn(
                r"\./data/book_content\.js(?:\?v=(\d+))?",
                lambda m: f"./data/book_content.js?v={int(m.group(1)) + 1 if m.group(1) else 2}",
                html,
            )
            if n == 0:
                html = html.replace("./data/book_content.js", "./data/book_content.js?v=2")
            (dst_dir / "index.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
