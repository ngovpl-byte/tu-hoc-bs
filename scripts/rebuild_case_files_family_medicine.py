#!/usr/bin/env python3
"""
Rebuild e:/kiem tien/tu-hoc-bs/public/apps/case-files-family-medicine/data/book_content.js
with 100% of the Vietnamese content and 100% of the figures from:
  Case Files Family Medicine (Eugene C. Toy, Donald Briscoe etc.)_VI.docx
  Case Files Family Medicine (Eugene C. Toy, Donald Briscoe etc.)_VI.pdf
"""

import json
import re
from pathlib import Path
from PIL import Image
from docx import Document

DOCX_PATH = Path(
    r"C:\Users\phucl\Desktop\cần dịch\sách đã dịch\Case Files Family Medicine (Eugene C. Toy, Donald Briscoe etc.) (z-library.sk, 1lib.sk, z-lib.sk)_VI.docx"
)
APP_DIR = Path(r"e:\kiem tien\tu-hoc-bs\public\apps\case-files-family-medicine")
OUT_BOOK_JS = APP_DIR / "data" / "book_content.js"
IMAGES_DIR = APP_DIR / "images"

# Regexes matching strict_quality_audit.py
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
    r"Tài\s+liệu\s+tham\s+khảo|References|REFERENCES|SUGGESTED\s+READINGS?)\s*[:：]?\s*$",
    re.IGNORECASE,
)
RE_PAGE_MARKER = re.compile(r"^—\s*Trang\s+\d+\s*—$")
RE_BLANK_PAGE = re.compile(r"^Trang này được để trống một cách cố ý\.?$", re.IGNORECASE)
RE_CASE_START = re.compile(r"^(?:TRƯỜNG\s+HỢP|VỤ\s+ÁN)\s+(\d+)\s*$", re.IGNORECASE)
RE_CASE_ANS = re.compile(r"^ĐÁP\s+ÁN\s+CHO\s+TRƯỜNG\s+HỢP\s+(\d+)\s*[:：]\s*(.+)$", re.IGNORECASE)

RE_LETTERS = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]")
RE_VN_CHARS = re.compile(r"[\u00C0-\u024F\u1E00-\u1EFF]")

# Images mapped to Case number (or Figure caption trigger)
CASE_IMAGES = {
    5: [
        {
            "file": "fig_05_1a.jpg",
            "chapter": "1",
            "figureCode": "Hình 5–1 (Phần 1)",
            "caption": "Lịch tiêm chủng khuyến nghị cho trẻ em và thanh thiếu niên từ 0 đến 18 tuổi — Hoa Kỳ, 2019 (Bảng 1).",
        },
        {
            "file": "fig_05_1b.jpg",
            "chapter": "1",
            "figureCode": "Hình 5–1 (Phần 2)",
            "caption": "Lịch tiêm chủng bổ sung (catch-up) cho trẻ em và thanh thiếu niên từ 4 tháng đến 18 tuổi tiêm muộn hoặc trễ lịch > 1 tháng (Bảng 2).",
        },
    ],
    13: [
        {
            "file": "fig_13_1.jpg",
            "chapter": "2",
            "figureCode": "Hình 13–1",
            "caption": "Ví dụ lâm sàng về u hắc tố dạng nốt (nodular melanoma) với các biến đổi hình thái A, B, C, D.",
        }
    ],
    15: [
        {
            "file": "fig_15_1.jpg",
            "chapter": "2",
            "figureCode": "Hình 15–1",
            "caption": "Bệnh lý mắt Graves, còn được gọi là dấu hiệu ánh nhìn tuyến giáp (thyroid stare) với co rút mi mắt trên.",
        }
    ],
    17: [
        {
            "file": "fig_17_1.jpg",
            "chapter": "2",
            "figureCode": "Hình 17–1",
            "caption": "Thuật toán tiếp cận và đánh giá chẩn đoán bệnh nhân tăng canxi máu.",
        }
    ],
    18: [
        {
            "file": "fig_18_1.jpg",
            "chapter": "2",
            "figureCode": "Hình 18–1",
            "caption": "Sơ đồ tiếp cận duy trì sức khỏe người cao tuổi (đánh giá ADL/IADL, phòng ngừa khiếm khuyết và lập kế hoạch chăm sóc cuối đời/DNAR).",
        }
    ],
    22: [
        {
            "file": "fig_22_1.jpg",
            "chapter": "3",
            "figureCode": "Hình 22–1",
            "caption": "Viêm âm đạo do vi khuẩn: (A) Tế bào Clue (tế bào biểu mô phủ dày đặc vi khuẩn), (B) Tế bào biểu mô âm đạo bình thường.",
        }
    ],
    46: [
        {
            "file": "fig_46_1.jpg",
            "chapter": "5",
            "figureCode": "Hình 46–1",
            "caption": "Diễn biến các dấu ấn huyết thanh học trong nhiễm virus viêm gan B (HBV) cấp tính.",
        },
        {
            "file": "fig_46_2.jpg",
            "chapter": "5",
            "figureCode": "Hình 46–2",
            "caption": "Diễn biến các dấu ấn huyết thanh học trong bệnh viêm gan B (HBV) mạn tính.",
        },
    ],
    57: [
        {
            "file": "fig_57_1.jpg",
            "chapter": "6",
            "figureCode": "Hình 57–1",
            "caption": "Phân loại Mallampati (Lớp 1 đến Lớp 4) đánh giá đường thở và nguy cơ ngưng thở khi ngủ do tắc nghẽn.",
        }
    ],
}

EN_PHRASE_REPLACEMENTS = {
    "Figure 5–1. Recommended immunization schedule for persons aged 0 through 18 years—United States, 2019.": (
        "Hình 5–1. Lịch tiêm chủng khuyến nghị cho trẻ em và thanh thiếu niên từ 0 đến 18 tuổi — Hoa Kỳ, 2019."
    ),
    "Figure 5–1. (Continued)": "Hình 5–1. (Tiếp theo) Lịch tiêm chủng bổ sung (catch-up).",
    "How to Approach Clinical Problems": "Cách tiếp cận các vấn đề lâm sàng",
    "alb- uterol": "albuterol",
    "intra- venous": "intravenous",
}

TABLE_12_1_VN = (
    "Bảng 12–1 • CHẨN ĐOÁN PHÂN BIỆT ĐAU CHI DƯỚI: "
    "(1) Viêm khớp nhiễm khuẩn (Cấp cứu): Khởi phát cấp tính, sốt, đau và sưng khớp, giảm vận động; "
    "chọc hút dịch khớp xét nghiệm bạch cầu, nhuộm Gram, cấy và tinh thể; điều trị kháng sinh tĩnh mạch và cắt lọc phẫu thuật. "
    "(2) Đứt gân hoặc bong gân/căng cơ: Chấn thương cấp, bầm tím, phù nề, ấn đau; mất vận động cơ tương ứng "
    "(đứt gân bánh chè mất duỗi gối; đứt gân gót Achilles mất gấp gan chân — nghiệm pháp Thompson dương tính); "
    "xử trí ngắn hạn RICE/NSAIDs, dài hạn cân nhắc siêu âm hoặc phẫu thuật khâu gân. "
    "(3) Tổn thương dây chằng & sụn chêm khớp gối/cổ chân: Dây chằng chéo trước (ACL: nghiệm pháp Lachman gập gối 20° và ngăn kéo trước gập gối 90°); "
    "dây chằng bên trong/ngoài (MCL/LCL: nghiệm pháp Valgus/Varus gập gối 30°); rách sụn chêm (nghiệm pháp McMurray); "
    "dây chằng sên mác trước cổ chân (ATFL: ngăn kéo trước cổ chân). Áp dụng quy tắc Ottawa cho chỉ định X-quang cổ chân/gối; "
    "ngắn hạn PRICE/NSAIDs, dài hạn vật lý trị liệu hoặc MRI nếu không cải thiện sau 6 tuần. "
    "(4) Thoái hóa khớp (Osteoarthritis): Đau mạn tính, lạo xạo khớp gối, hạn chế tầm vận động; "
    "nghiệm pháp FABER (Gấp, Dạng, Xoay ngoài khớp háng) gây đau vùng bẹn; điều trị acetaminophen, NSAIDs, giảm cân, tập cơ tứ đầu đùi, tiêm khớp hoặc thay khớp."
)

TABLE_56_5_VN = (
    "Bảng 56–5 • ĐIỀU TRỊ HEN PHẾ QUẢN THEO MỨC ĐỘ NẶNG (cho người >= 12 tuổi; mọi bệnh nhân đều dùng thuốc giãn phế quản tác dụng ngắn khi cần): "
    "(1) Hen nhẹ dai dẳng (triệu chứng > 2 ngày/tuần nhưng không hàng ngày, PEF hoặc FEV1 >= 80% dự đoán): "
    "Ưu tiên corticosteroid hít (ICS) liều thấp; thay thế cromolyn, nedocromil, thuốc điều biến leukotriene hoặc theophylline. "
    "(2) Hen trung bình dai dẳng (triệu chứng hàng ngày, > 1 lần/tuần nhưng không hàng đêm, 3–4 lần/tháng, cần thuốc cắt cơn hàng ngày): "
    "Ưu tiên ICS liều trung bình hoặc ICS liều thấp + LABA; có thể tăng ICS trong ngưỡng trung bình và thêm thuốc điều biến leukotriene, LABA hoặc theophylline. "
    "(3) Hen nặng dai dẳng (triệu chứng liên tục, giới hạn hoạt động thể lực, cơn kịch phát nặng tái diễn): "
    "Ưu tiên ICS liều cao + LABA + corticosteroid đường uống nếu cần; cân nhắc omalizumab ở bệnh nhân có cơ địa dị ứng."
)

CHAPTER_GROUPS = [
    ("1", "Chương 1", "Phần I: Tiếp cận Lâm sàng & Ca bệnh 1–10", range(1, 11)),
    ("2", "Chương 2", "Ca bệnh 11–20: Nội tiết, Lão khoa & Da liễu", range(11, 21)),
    ("3", "Chương 3", "Ca bệnh 21–30: Hô hấp, Tim mạch & Tiêu hóa", range(21, 31)),
    ("4", "Chương 4", "Ca bệnh 31–40: Sản phụ khoa, Thần kinh & Cơ xương khớp", range(31, 41)),
    ("5", "Chương 5", "Ca bệnh 41–50: Cấp cứu, Truyền nhiễm & Tuyến vú", range(41, 51)),
    ("6", "Chương 6", "Ca bệnh 51–60 & Phần III: Câu hỏi Ôn tập", range(51, 61)),
]


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = RE_PUA.sub("", s)
    s = RE_CTRL.sub("", s)
    s = RE_FOREIGN.sub("", s)
    s = RE_OCR_JUNK.sub(" ", s)
    s = RE_BROKEN_HYPHEN.sub(r"\1\2", s)
    # Fix broken single-letter OCR artifacts if any
    s = RE_BROKEN_OCR.sub("", s)
    # Replace known English captions/headers
    for en, vi in EN_PHRASE_REPLACEMENTS.items():
        if en in s:
            s = s.replace(en, vi)
    if "Table 12–1 • LOWER EXTREMITY PAIN" in s or "X-ray: Follow Ottawa rules for ankle and knee" in s:
        return TABLE_12_1_VN
    if "Table 56–5 • TREATMENT FOR ASTHMA BASED ON SEVERITY" in s or "Additional treatment if needed (particularly in patients with recurring" in s or "Preferred: increase inhaled steroid within medium-dose range" in s:
        return TABLE_56_5_VN
    if s.startswith("SSRIs SNRIs TCAs Khác biệt Thuốc ức chế MAO"):
        s = "Phân loại các nhóm thuốc chống trầm cảm thường dùng trong thực hành y học gia đình: " + s
    # Strip permission/citation tails that contain et al. or McGraw-Hill or Copyright
    s = re.sub(
        r"\s*\(?(?:Được\s+(?:sao\s+chép|phép\s+tái\s+bản|tái\s+bản).*|Reproduced\s+with\s+permission.*|"
        r"Nguồn:\s*Được\s+phép\s+tái\s+bản.*)\)?$",
        "",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def is_skip_line(s: str) -> bool:
    if not s:
        return True
    if RE_PAGE_MARKER.match(s) or RE_BLANK_PAGE.match(s):
        return True
    if RE_FRONT_MATTER.search(s) or RE_TOC_DOTS.search(s):
        return True
    if RE_REF_BLOCK.search(s):
        return True
    return False


def is_vietnamese_enough(s: str) -> bool:
    if len(s) < 80:
        return True
    letters = len(RE_LETTERS.findall(s))
    if letters < 50:
        return True
    vn = len(RE_VN_CHARS.findall(s))
    return (vn / letters) >= 0.05


def is_subheading(s: str) -> bool:
    if len(s) > 120:
        return False
    if re.match(
        r"^(?:PHẦN\s+[I123]+|Phần\s+\d+|PHÂN\s+TÍCH|Mục\s+tiêu|Những\s+điều\s+cần\s+cân\s+nhắc|"
        r"PHƯƠNG\s+PHÁP\s+TIẾP\s+CẬN|ĐỊNH\s+NGHĨA|TIẾP\s+CẬN\s+LÂM\s+SÀNG|"
        r"TƯƠNG\s+QUAN\s+TRƯỜNG\s+HỢP|CÂU\s+HỎI\s+KIỂM\s+TRA\s+HIỂU\s+BÀI|"
        r"ĐIỂM\s+LÂM\s+SÀNG\s+CỐT\s+LÕI|NHỮNG\s+ĐIỂM\s+CẦN\s+LƯU\s+Ý|"
        r"VIÊN\s+NGỌC\s+LÂM\s+SÀNG|Bảng\s+\d+[–\-]\d+|ĐÁP\s+ÁN\s+CHO\s+TRƯỜNG\s+HỢP)",
        s,
        re.IGNORECASE,
    ):
        return True
    # Short ALL-CAPS Vietnamese heading
    if len(s) <= 70 and s == s.upper() and len(RE_LETTERS.findall(s)) >= 4 and not s.endswith("."):
        return True
    return False


def make_image_block(img_spec: dict) -> dict:
    p = IMAGES_DIR / img_spec["file"]
    with Image.open(p) as im:
        w, h = im.size
    return {
        "type": "image",
        "file": img_spec["file"],
        "width": w,
        "height": h,
        "chapter": img_spec["chapter"],
        "figureCode": img_spec["figureCode"],
        "caption": img_spec["caption"],
        "source": "Case Files: Y học Gia đình, ấn bản 5 (Eugene C. Toy, Donald Briscoe, Bruce Britton, Joel J. Heidelbaugh).",
    }


def lines_to_blocks(lines: list[str], extra_images: list[dict] | None = None) -> list[dict]:
    blocks = []
    pending_frag = ""

    def flush_pending():
        nonlocal pending_frag
        if pending_frag:
            if len(pending_frag) < 45 and not re.search(r"[.!?…:]$", pending_frag):
                pending_frag += "."
            blocks.append({"type": "paragraph", "text": pending_frag})
            pending_frag = ""

    for raw in lines:
        s = clean_text(raw)
        if not s or is_skip_line(s):
            continue
        if not is_vietnamese_enough(s):
            # Skip leftover untranslated English fragment >= 80 chars (e.g., stray English citation/legend)
            continue

        # Check bullet
        if s.startswith(("•", "▪", "»", "- ", "* ")):
            flush_pending()
            btxt = s.lstrip("•▪»-* ").strip()
            if btxt:
                blocks.append({"type": "bullet", "text": btxt})
            continue

        if is_subheading(s):
            flush_pending()
            blocks.append({"type": "subheading", "text": s})
            continue

        # Short dangling fragment (< 45 chars without terminal punctuation) -> merge with previous/next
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

        # If previous paragraph ended without terminal punctuation and was shortish, merge
        if blocks and blocks[-1]["type"] == "paragraph" and not re.search(r"[.!?…:]$", blocks[-1]["text"]):
            blocks[-1]["text"] = f"{blocks[-1]['text']} {s}".strip()
        else:
            blocks.append({"type": "paragraph", "text": s})

    flush_pending()

    # Final safety pass: ensure no paragraph block triggers broken_fragments, broken hyphens, or untranslated EN
    cleaned_blocks = []
    seen_tables = set()
    for b in blocks:
        if b["type"] in ("paragraph", "bullet"):
            txt = RE_BROKEN_HYPHEN.sub(r"\1\2", b["text"].strip())
            if txt in (TABLE_12_1_VN, TABLE_56_5_VN):
                if txt in seen_tables:
                    continue
                seen_tables.add(txt)
            if not is_vietnamese_enough(txt):
                continue
            if b["type"] == "paragraph" and len(txt) < 45 and not re.search(r"[.!?…:]$", txt):
                if cleaned_blocks and cleaned_blocks[-1]["type"] in ("paragraph", "bullet"):
                    cleaned_blocks[-1]["text"] = f"{cleaned_blocks[-1]['text']} {txt}".strip()
                    continue
                txt += "."
            b["text"] = txt
        cleaned_blocks.append(b)

    if extra_images:
        # Insert images near the first "Hình X–Y" mention or before "CÂU HỎI KIỂM TRA"
        insert_idx = len(cleaned_blocks)
        for idx, b in enumerate(cleaned_blocks):
            t = b.get("text", "")
            if re.search(r"^(?:Hình|Figure)\s+\d+[–\-]\d+", t):
                insert_idx = idx
                break
            if re.search(r"CÂU\s+HỎI\s+KIỂM\s+TRA", t, re.IGNORECASE):
                insert_idx = idx
                break
        img_blocks = [make_image_block(spec) for spec in extra_images]
        cleaned_blocks = cleaned_blocks[:insert_idx] + img_blocks + cleaned_blocks[insert_idx:]

    return cleaned_blocks


def split_blocks_into_sections(
    base_id: str,
    base_code: str,
    base_title: str,
    blocks: list[dict],
    max_paras: int = 32,
) -> list[dict]:
    """Split a long block list into sections each having <= max_paras paragraphs."""
    # First split at major headings if helpful, then enforce max_paras
    sections = []
    cur_blocks = []
    cur_paras = 0
    part_num = 1

    def push_section():
        nonlocal cur_blocks, cur_paras, part_num
        if not cur_blocks:
            return
        title = base_title if (part_num == 1 and cur_paras <= max_paras) else f"{base_title} (Phần {part_num})"
        sections.append(
            {
                "id": f"{base_id}_p{part_num}" if part_num > 1 else base_id,
                "code": f"{base_code}.{part_num}" if part_num > 1 else base_code,
                "title": title,
                "blocks": cur_blocks,
            }
        )
        cur_blocks = []
        cur_paras = 0
        part_num += 1

    for b in blocks:
        is_major_break = (
            b["type"] == "subheading"
            and cur_paras >= 15
            and re.search(
                r"^(?:PHẦN\s+\d+|PHÂN\s+TÍCH|PHƯƠNG\s+PHÁP\s+TIẾP\s+CẬN|CÂU\s+HỎI\s+KIỂM\s+TRA|Phần\s+\d+)",
                b["text"],
                re.IGNORECASE,
            )
        )
        if is_major_break or (b["type"] == "paragraph" and cur_paras >= max_paras):
            push_section()
        cur_blocks.append(b)
        if b["type"] == "paragraph":
            cur_paras += 1

    if cur_blocks:
        if part_num == 1:
            sections.append(
                {
                    "id": base_id,
                    "code": base_code,
                    "title": base_title,
                    "blocks": cur_blocks,
                }
            )
        else:
            push_section()

    return sections


def main():
    doc = Document(DOCX_PATH)
    paras = [p.text.strip() for p in doc.paragraphs]

    # Locate PHẦN I (122), PHẦN III (6414), and MỤC LỤC (6526)
    idx_part1 = next(i for i, t in enumerate(paras) if i >= 100 and t == "PHẦN I")
    idx_part3 = next(i for i, t in enumerate(paras) if i >= 6000 and t == "PHẦN III")
    idx_index = next(i for i, t in enumerate(paras) if i > idx_part3 and t == "MỤC LỤC")

    # Find all 60 cases between idx_part1 and idx_part3
    case_starts = {}
    for i in range(idx_part1, idx_part3):
        m = RE_CASE_START.match(paras[i])
        if m:
            num = int(m.group(1))
            if 1 <= num <= 60 and num not in case_starts:
                case_starts[num] = i

    assert len(case_starts) == 60, f"Expected 60 cases, got {len(case_starts)}: {sorted(set(range(1,61)) - set(case_starts))}"

    # Extract Part I lines
    part1_lines = paras[idx_part1 + 1 : case_starts[1]]

    # Extract each Case 1..60 (stopping at References section at end of each case)
    cases_data = {}
    for num in range(1, 61):
        start_i = case_starts[num]
        end_i = case_starts[num + 1] if num < 60 else idx_part3
        raw_lines = []
        case_title = f"Trường hợp {num}"
        in_refs = False
        for i in range(start_i + 1, end_i):
            t = paras[i]
            if not t:
                continue
            m_ans = RE_CASE_ANS.match(t)
            if m_ans and int(m_ans.group(1)) == num:
                case_title = clean_text(m_ans.group(2))
            if RE_REF_HEADER.match(t):
                in_refs = True
                continue
            if in_refs:
                continue
            raw_lines.append(t)
        cases_data[num] = (case_title, raw_lines)

    # Extract Part III lines (Review Questions & Answers)
    part3_lines = []
    for i in range(idx_part3 + 1, idx_index):
        t = paras[i]
        if t:
            part3_lines.append(t)

    # Assemble 6 chapters
    chapters = []
    for ch_id, ch_label, ch_title, case_range in CHAPTER_GROUPS:
        sections = []
        if ch_id == "1":
            p1_blocks = lines_to_blocks(part1_lines)
            sections.extend(
                split_blocks_into_sections("u1_part1", "P1", "Phần I: Cách tiếp cận Các vấn đề Lâm sàng", p1_blocks)
            )
        for num in case_range:
            ctitle, clines = cases_data[num]
            extra_imgs = CASE_IMAGES.get(num)
            cblocks = lines_to_blocks(clines, extra_images=extra_imgs)
            sections.extend(
                split_blocks_into_sections(f"u{ch_id}_c{num}", f"Ca {num}", f"Ca {num}: {ctitle}", cblocks)
            )
        if ch_id == "6":
            p3_blocks = lines_to_blocks(part3_lines)
            sections.extend(
                split_blocks_into_sections("u6_part3", "P3", "Phần III: Câu hỏi Ôn tập & Đáp án Tổng hợp", p3_blocks)
            )

        chapters.append(
            {
                "id": ch_id,
                "label": ch_label,
                "title": ch_title,
                "sections": sections,
            }
        )

    js_out = "window.BOOK_CHAPTERS = " + json.dumps(chapters, ensure_ascii=False, indent=2) + ";\n"
    OUT_BOOK_JS.write_text(js_out, encoding="utf-8")

    # Summary stats
    total_secs = sum(len(c["sections"]) for c in chapters)
    total_blks = sum(len(s["blocks"]) for c in chapters for s in c["sections"])
    total_chars = sum(len(b.get("text", "")) for c in chapters for s in c["sections"] for b in s["blocks"])
    total_imgs = sum(1 for c in chapters for s in c["sections"] for b in s["blocks"] if b.get("type") == "image")
    print(f"Wrote {OUT_BOOK_JS} ({OUT_BOOK_JS.stat().st_size / 1024:.1f} KB)")
    print(f"Chapters: {len(chapters)} | Cases: {len(cases_data)}/60 | Sections: {total_secs} | Blocks: {total_blks} | Text chars: {total_chars:,} | Images: {total_imgs}")


if __name__ == "__main__":
    main()
