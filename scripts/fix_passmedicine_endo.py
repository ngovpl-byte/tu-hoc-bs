#!/usr/bin/env python3
"""
Fix `passmedicine-mrcp2-endocrine-2025/data/book_content.js` so that:
- Questions are NEVER split mid-explanation across sections.
- Each section groups 4-6 complete questions ("Câu X–Y: ..."), with clean titles.
- Long paragraphs (>1400 chars) are split at sentence boundaries.
- Cache-busting ?v= in index.html is bumped.
"""

import json
import re
from pathlib import Path

APP_DIR = Path(r"E:\kiem tien\tu-hoc-bs\public\apps\passmedicine-mrcp2-endocrine-2025")
BC_PATH = APP_DIR / "data" / "book_content.js"
HTML_PATH = APP_DIR / "index.html"

CH_TITLES = {
    "1": "Phần 1: Cấp cứu Nội tiết, Tuyến yên & Thượng thận",
    "2": "Phần 2: Thượng thận, Cường aldosteron & Tăng sản thượng thận",
    "3": "Phần 3: Hội chứng Cushing, U tủy thượng thận & Đái tháo nhạt",
    "4": "Phần 4: Đái tháo đường cấp tính (DKA, HHS) & Hạ đường huyết",
    "5": "Phần 5: Bệnh lý Tuyến giáp & Cường giáp (Graves, Amiodarone)",
    "6": "Phần 6: Suy giáp, Viêm tuyến giáp & Ung thư tuyến giáp",
    "7": "Phần 7: Rối loạn Tuyến giáp Đặc biệt & Thai kỳ",
    "8": "Phần 8: Điều trị Cường giáp, Bão giáp & Phẫu thuật",
    "9": "Phần 9: Canxi, Tuyến cận giáp & Chuyển hóa Xương",
    "10": "Phần 10: Chẩn đoán, Phân loại & Điều trị Đái tháo đường",
    "11": "Phần 11: Biến chứng Đái tháo đường, Lipid máu & Béo phì",
    "12": "Phần 12: Nội tiết Sinh sản, MEN & Hội chứng Đa tuyến",
}

RE_Q_START = re.compile(r"^Câu hỏi\s+(\d+)\s+trong tổng số\s+\d+\s+câu hỏi", re.I)


def split_long_para(text: str, max_len: int = 1350) -> list[str]:
    if len(text) <= max_len:
        return [text]
    sents = re.split(r"(?<=[.!?])\s+(?=[A-ZĐÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ0-9(])", text)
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


def extract_topic(blocks: list[dict]) -> str:
    for b in blocks:
        if b.get("type") == "subheading":
            t = (b.get("text") or "").strip()
            if t and len(t) <= 70 and not RE_Q_START.match(t) and "đáp án" not in t.lower():
                return t
    return ""


def main():
    raw = BC_PATH.read_text(encoding="utf-8")
    data = json.loads(re.sub(r"^\s*window\.BOOK_CHAPTERS\s*=\s*", "", raw).rstrip().rstrip(";"))

    new_chapters = []
    for ch in data:
        cid = str(ch["id"])
        # Flatten all blocks in this chapter
        all_blocks = []
        for s in ch.get("sections", []):
            for b in s.get("blocks", []):
                bt = b.get("type")
                if bt in ("paragraph", "bullet"):
                    txt = re.sub(r"\s{2,}", " ", (b.get("text") or "").strip())
                    if not txt:
                        continue
                    for seg in split_long_para(txt):
                        all_blocks.append({**b, "text": seg})
                else:
                    all_blocks.append(b)

        # Group blocks into complete question units
        units = []
        cur_q_num = None
        cur_blocks = []
        for b in all_blocks:
            txt = (b.get("text") or "").strip()
            m = RE_Q_START.match(txt) if b.get("type") in ("paragraph", "subheading") else None
            if m:
                if cur_blocks:
                    units.append((cur_q_num, cur_blocks))
                cur_q_num = int(m.group(1))
                cur_blocks = [{"type": "subheading", "text": f"Câu hỏi {cur_q_num}"}]
            else:
                cur_blocks.append(b)
        if cur_blocks:
            units.append((cur_q_num, cur_blocks))

        # Pack 4-6 question units per section
        sections = []
        batch_size = 5
        for i in range(0, len(units), batch_size):
            chunk = units[i : i + batch_size]
            q_nums = [u[0] for u in chunk if u[0] is not None]
            if q_nums:
                q_range = f"Câu {q_nums[0]}–{q_nums[-1]}" if len(q_nums) > 1 else f"Câu {q_nums[0]}"
            else:
                q_range = f"Mục {len(sections) + 1}"

            merged_blocks = []
            topic = ""
            for _, blks in chunk:
                if not topic:
                    topic = extract_topic(blks)
                merged_blocks.extend(blks)

            sec_title = f"{q_range}: {topic}" if topic else f"{q_range} — Ôn tập Nội tiết"
            sec_idx = len(sections) + 1
            sections.append({
                "id": f"u{cid}_s{sec_idx}",
                "code": f"{cid}.{sec_idx}",
                "title": sec_title[:85],
                "blocks": merged_blocks,
            })

        new_chapters.append({
            "id": cid,
            "label": f"Phần {cid}",
            "shortLabel": f"P.{cid}",
            "title": CH_TITLES.get(cid, ch.get("title", f"Phần {cid}")),
            "sections": sections,
        })

    BC_PATH.write_text(
        "window.BOOK_CHAPTERS = " + json.dumps(new_chapters, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    html = HTML_PATH.read_text(encoding="utf-8")
    html = re.sub(r"book_content\.js\?v=\d+", "book_content.js?v=6", html)
    HTML_PATH.write_text(html, encoding="utf-8")

    total_secs = sum(len(c["sections"]) for c in new_chapters)
    print(f"Fixed PassMedicine Endocrine: {len(new_chapters)} parts, {total_secs} clean sections.")


if __name__ == "__main__":
    main()
