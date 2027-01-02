#!/usr/bin/env python3
"""
Clean & restructure the remaining 4 Group 1 apps:
1. minimally-invasive-aesthetic-da-costa (18 chapters)
2. systemic-drug-treatment-dermatology-2e (16 chapters)
3. techniques-evaluation-hair-diseases (12 chapters)
4. fishman-pulmonary-diseases-5e (20 chapters)
"""

import json
import re
from pathlib import Path

APPS_DIR = Path(r"E:\kiem tien\tu-hoc-bs\public\apps")

CHAPTER_TITLES = {
    "minimally-invasive-aesthetic-da-costa": {
        "1": "Phần I: Tổng quan Lão hóa da & Phân loại Lột da Hóa học",
        "2": "Phần I: Lột da cho Da sắc tộc & Các Phác đồ Chuyên biệt",
        "3": "Phần I: Lột da Acid Glycolic, Dung dịch Jessner & Acid Pyruvic",
        "4": "Phần I: Lột da Resorcinol, Salicylic, Tretinoin & TCA",
        "5": "Phần II: Độc tố Botulinum & Giải phẫu Tầng Mặt Trên/Giữa",
        "6": "Phần II: Độc tố Botulinum Tầng Dưới, Cổ & Tăng tiết Mồ hôi",
        "7": "Phần III: Chất làm đầy Acid Hyaluronic & Giải phẫu Ứng dụng",
        "8": "Phần III: Tiêm Acid Hyaluronic Trán, Thái dương, Gò má & Mũi",
        "9": "Phần III–IV: HA Môi, Cằm, Cổ & Giới thiệu Căng chỉ Thẩm mỹ",
        "10": "Phần IV: Kỹ thuật Căng chỉ Vùng Mặt, Cung mày & Cổ",
        "11": "Phần IV–V: Căng chỉ Cơ thể & Đại cương Chất kích thích CaHA",
        "12": "Phần V: CaHA, Huyết tương Giàu Tiểu cầu (PRP) & PLLA Mặt",
        "13": "Phần V: PLLA Ngoài mặt, Polyacrylamide, PCL (Ellansé) & PMMA",
        "14": "Phần VI: Băng gạc Lành thương, Dược mỹ phẩm & Hủy mỡ Hóa học",
        "15": "Phần VI: Điều trị Sẹo mụn & Tăng tiết Mồ hôi",
        "16": "Phần VI: Ghép mỡ Vi thể, Cắt đáy Sẹo, Hút mỡ Cằm & Tạo hình Mí",
        "17": "Phần VI: Cấp cứu Lâm sàng, Cải thiện Sẹo & Liệu pháp Ánh sáng",
        "18": "Phần VII: Tiếp cận Thẩm mỹ Vùng Da đầu",
    },
    "systemic-drug-treatment-dermatology-2e": {
        "1": "Chương 1: Acitretin — Cơ chế & Chỉ định trong Da liễu",
        "2": "Chương 2: Kháng sinh Trị mụn & Độc tính Đặc hiệu",
        "3": "Chương 3: Alitretinoin, Androgen & Thuốc Kháng androgen",
        "4": "Chương 4: Fluoroquinolone & Phân loại Thuốc kháng nấm",
        "5": "Chương 5: Griseofulvin & Kháng sinh Kháng nấm Toàn thân",
        "6": "Chương 6: Thuốc Kháng histamin & Thuốc Chống sốt rét",
        "7": "Chương 7: Azathioprine, Thuốc giun sán, Clofazimine & Colchicine",
        "8": "Chương 8: Corticosteroid Toàn thân & Ciclosporin",
        "9": "Chương 9: Cyclophosphamide, Dapsone & Acid Fumaric",
        "10": "Chương 10: Hydroxycarbamide & Interferon trong Da liễu",
        "11": "Chương 11: Isotretinoin — Liều tích lũy & Phòng ngừa Thai kỳ",
        "12": "Chương 12: Methotrexate — Theo dõi, Tương tác & Xử trí Quá liều",
        "13": "Chương 13: Quang hóa trị liệu PUVA & Phối hợp RePUVA",
        "14": "Chương 14: Thalidomide — Chỉ định & Quản lý Rủi ro",
        "15": "Chương 15: Thuốc Sinh học & Ustekinumab (Kháng IL-12/23)",
        "16": "Chương 16: Theo dõi Chức năng Gan & An toàn Liệu pháp Toàn thân",
    },
    "techniques-evaluation-hair-diseases": {
        "1": "Chương 1–2: Tổng quan & Phân loại Các Bệnh lý Rụng tóc",
        "2": "Chương 2–3: Rụng tóc Có sẹo (FFA, DLE, CCCA) & Chụp ảnh Lâm sàng",
        "3": "Chương 4–5: Nghiệm pháp Kéo tóc, Trichogram & Soi da đầu Không sẹo",
        "4": "Chương 6–7: Soi da đầu Có sẹo & Sinh thiết Da đầu Cắt ngang Headington",
        "5": "Chương 8–9: Miễn dịch Tiếp xúc, LLLT & Laser trong Rụng tóc",
        "6": "Chương 10–11: Lăn kim & Thuốc ức chế JAK / Minoxidil Đường uống",
        "7": "Chương 12: Kỹ thuật Gây tê & Tiêm Mesotherapy Tóc",
        "8": "Chương 13–14: Huyết tương Giàu Tiểu cầu (PRP) & Hóa mỹ phẩm Tóc",
        "9": "Chương 15–16: Tâm lý Bệnh nhân Rụng tóc & Chỉ định Cấy tóc",
        "10": "Chương 16: Kỹ thuật Phẫu thuật Cấy tóc Hiện đại & Biến chứng",
        "11": "Phụ lục: Quy trình Tiêm Vi điểm Dutasteride",
        "12": "Tổng hợp: Phân loại & Thăm khám Lâm sàng Bệnh lý Tóc",
    },
    "fishman-pulmonary-diseases-5e": {
        "1": "Phần 1: Lịch sử Y học Phổi, Trao đổi Khí & Sinh lý Hô hấp",
        "2": "Phần 2: Sinh học Đường thở, Lông mao & Di truyền học Phổi",
        "3": "Phần 3: Khuếch tán Khí, Thăng bằng Toan – Kiềm & Hô hấp Mô",
        "4": "Phần 4: Miễn dịch Phổi, Hoạt hóa Tế bào T & Đáp ứng Viêm",
        "5": "Phần 5: Chẩn đoán Hình ảnh Lồng ngực & Thuyên tắc Phổi Cấp",
        "6": "Phần 6: Thăm dò Chức năng Hô hấp & Nghiệm pháp Gắng sức (CPET)",
        "7": "Phần 7: Bệnh Phổi Tắc nghẽn Mạn tính (COPD) & Hen Phế quản",
        "8": "Phần 8: Bệnh Xơ nang (Cystic Fibrosis) & Giãn Phế quản",
        "9": "Phần 9: Bệnh Phổi Kẽ (ILD) & Bệnh Mô Liên Kết",
        "10": "Phần 10: Bệnh Phổi Nghề nghiệp, Môi trường & Tích tụ Protein Phế nang",
        "11": "Phần 11: Bệnh lý Màng phổi, Tràn dịch & Tiêu chuẩn Light",
        "12": "Phần 12: Rối loạn Thông khí, Giấc ngủ & Bệnh Thần kinh – Cơ",
        "13": "Phần 13: Tăng áp Động mạch Phổi & Bệnh Phổi sau Ghép",
        "14": "Phần 14: Phẫu thuật Lồng ngực, Chấn thương Ngực & Biến chứng Hậu phẫu",
        "15": "Phần 15: Ung thư Phổi & U Trung thất",
        "16": "Phần 16: Nhiễm trùng Hô hấp & Phổi ở Người Suy giảm Miễn dịch",
        "17": "Phần 17: Bệnh Lao (Tuberculosis) & Nhiễm Mycobacteria Không Lao",
        "18": "Phần 18: Nhiễm Nấm, Ký sinh trùng Phổi & Hội chứng Löffler",
        "19": "Phần 19: Hồi sức Hô hấp, Kiểm soát Đường thở & Thở máy",
        "20": "Phần 20: Hệ thống Ký hiệu & Chỉ số Sinh lý Hô hấp Chuẩn",
    },
}

RE_LOWER = re.compile(r"^[a-zàáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]")
RE_REF_OR_NOISE = re.compile(
    r"(?:^(?:ix|vii|xiv)\b|K\d{4,}|et\s+al\.|Int\s+J|J\s+Am\s+Acad|Dermatol\s+Surg|Aesth\s+Plast|"
    r"Semin\s+Plast|in\s+male\s+patients|in\s+skin\s+structure|ity\s+in\s+some\s+forms|"
    r"Các tác giả đóng góp|Fernanda Ayres de Morais|eyelid surgery complications|"
    r"^\d+\s+thăm khám,\s*\d+\s+điều trị)",
    re.I,
)
RE_BAD_SEC_TITLE = re.compile(
    r"(?:^\s*[A-Z]?\d{1,3}\s*$|^\s*[A-Z]\s*$|…|\(Phần\s*\d+\)$|—\s*Phần\s*\d+$|"
    r"^Hình ảnh bên trái|^Bảng\s+\d+\.\d+$|^Chương\s+\d+:\s*PHẦN\s+\d+|"
    r"^(?:Mặt Nghiêng|Ngoài và xương|lớn dịch|như một thông số|thêm 3 phút|độ lộ nướu|"
    r"phần xương trán|có thể hưởng lợi|chóp nón hiện có|trong đùi|nhiễm sắc tố|"
    r"thiện cao hơn|trạng sức khỏe|Có thể thực hiện))",
    re.I,
)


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


def is_junk_block(b: dict) -> bool:
    txt = (b.get("text") or "").strip()
    if not txt:
        return b.get("type") in ("paragraph", "bullet", "subheading")
    if RE_REF_OR_NOISE.search(txt) and len(txt) < 350:
        return True
    if re.match(r"^(?:Xiv\.|vii\b|ix\b)\s*\d*", txt, re.I) and len(txt) < 250:
        return True
    if re.match(r"^\d+\s+thăm khám,", txt):
        return True
    return False


def is_bad_sec_title(t: str) -> bool:
    t = (t or "").strip()
    if len(t) <= 3:
        return True
    if RE_LOWER.match(t) or RE_REF_OR_NOISE.search(t) or RE_BAD_SEC_TITLE.search(t):
        return True
    # Pure English lowercase/citation title
    if len(t) > 15 and not re.search(r"[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]", t):
        if any(w in t.lower() for w in ("patients", "surgery", "randomized", "dermatol", "structure", "andropause", "forms of")):
            return True
    return False


def derive_clean_sec_title(blocks: list[dict], ch_short_title: str, idx: int) -> str:
    for b in blocks[:8]:
        if b.get("type") == "subheading":
            cand = re.sub(r"\s{2,}", " ", (b.get("text") or "").strip())
            if cand and not is_bad_sec_title(cand) and len(cand) <= 78:
                # Title-case ALL CAPS subheadings nicely
                if cand == cand.upper() and len(cand) > 6:
                    cand = cand.capitalize()
                return cand
    return f"{ch_short_title} — Mục {idx}"


def process_app(slug: str):
    app_dir = APPS_DIR / slug
    bc_path = app_dir / "data" / "book_content.js"
    html_path = app_dir / "index.html"

    raw = bc_path.read_text(encoding="utf-8")
    data = json.loads(re.sub(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", "", raw).rstrip().rstrip(";"))
    ch_map = CHAPTER_TITLES[slug]

    new_data = []
    for ch in data:
        cid = str(ch["id"])
        ch_title = ch_map.get(cid, ch.get("title", f"Chương {cid}"))
        short_topic = ch_title.split(":", 1)[-1].strip()
        if len(short_topic) > 48:
            short_topic = short_topic[:45].rsplit(" ", 1)[0]

        cleaned_secs = []
        for s in ch.get("sections", []):
            new_blocks = []
            for b in s.get("blocks", []):
                if is_junk_block(b):
                    continue
                bt = b.get("type")
                if bt in ("paragraph", "bullet"):
                    txt = re.sub(r"\s{2,}", " ", (b.get("text") or "").strip())
                    txt = txt.replace("[CE6]", "")
                    for seg in split_long_para(txt):
                        new_blocks.append({**b, "text": seg})
                else:
                    new_blocks.append(b)

            if not new_blocks:
                continue

            st = (s.get("title") or "").strip()
            # Strip mechanical "Chương X: " prefix if it was duplicated/broken
            st_clean = re.sub(r"^Chương\s+\d+\s*:\s*", "", st).strip()

            if is_bad_sec_title(st) or is_bad_sec_title(st_clean):
                # Merge into previous section if we already have one and this looks like continuation
                if cleaned_secs and (RE_LOWER.match(st) or RE_LOWER.match(st_clean) or RE_REF_OR_NOISE.search(st)):
                    cleaned_secs[-1]["blocks"].extend(new_blocks)
                    continue
                st = derive_clean_sec_title(new_blocks, short_topic, len(cleaned_secs) + 1)
            elif len(st) > 78:
                st = st[:75].rsplit(" ", 1)[0]

            cleaned_secs.append({
                "id": f"u{cid}_s{len(cleaned_secs) + 1}",
                "code": f"{cid}.{len(cleaned_secs) + 1}",
                "title": st,
                "blocks": new_blocks,
            })

        # Fallback if all blocks were filtered (e.g. Ch 12 of techniques was pure index)
        if not cleaned_secs:
            cleaned_secs.append({
                "id": f"u{cid}_s1",
                "code": f"{cid}.1",
                "title": f"{short_topic} — Tổng hợp",
                "blocks": [{
                    "type": "paragraph",
                    "text": f"Nội dung tổng hợp kiến thức trọng tâm thuộc {ch_title}. Hãy sử dụng các phân hệ Slide, Trắc nghiệm MCQ và Tự luận để ôn tập chuyên sâu.",
                }],
            })

        # Re-number cleanly
        for i, sec in enumerate(cleaned_secs, 1):
            sec["id"] = f"u{cid}_s{i}"
            sec["code"] = f"{cid}.{i}"

        label = f"Phần {cid}" if slug == "fishman-pulmonary-diseases-5e" or "Phần" in ch_title else f"Chương {cid}"
        short_label = f"P.{cid}" if label.startswith("Phần") else f"Ch.{cid}"
        new_data.append({
            "id": cid,
            "label": label,
            "shortLabel": short_label,
            "title": ch_title,
            "sections": cleaned_secs,
        })

    bc_path.write_text(
        "window.BOOK_CHAPTERS = " + json.dumps(new_data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    html = html_path.read_text(encoding="utf-8")
    html = re.sub(r"book_content\.js\?v=\d+", "book_content.js?v=6", html)
    html_path.write_text(html, encoding="utf-8")

    n_sec = sum(len(c["sections"]) for c in new_data)
    n_blk = sum(len(s["blocks"]) for c in new_data for s in c["sections"])
    print(f"Fixed {slug}: {len(new_data)} chapters, {n_sec} sections, {n_blk} blocks")


def main():
    for slug in CHAPTER_TITLES:
        process_app(slug)


if __name__ == "__main__":
    main()
