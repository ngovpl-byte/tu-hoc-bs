window.BOOK_CHAPTERS = [
  {
    "id": "1",
    "label": "Chương 1",
    "shortLabel": "Ch.1",
    "title": "Nguyên lý Laser, Nguồn sáng & Tương tác Mô",
    "sections": [
      {
        "id": "sec-1-1",
        "code": "1.1",
        "title": "Ba đặc tính của ánh sáng Laser và Thuyết Quang nhiệt Chọn lọc",
        "blocks": [
          {
            "type": "subheading",
            "text": "Đơn sắc, Kết hợp, Định hướng và Thời gian thư giãn nhiệt (TRT)"
          },
          {
            "type": "paragraph",
            "text": "Ánh sáng Laser khác ánh sáng thường ở 3 tính chất: đơn sắc (một bước sóng xác định), kết hợp (đồng pha) và định hướng song song ít phân kỳ."
          },
          {
            "type": "paragraph",
            "text": "Thuyết quang nhiệt chọn lọc (Selective Photothermolysis - Anderson & Parrish) đòi hỏi: (1) bước sóng được chất màu đích (chromophore: hemoglobin, melanin, nước) hấp thu mạnh hơn mô xung quanh, (2) độ rộng xung ngắn hơn hoặc bằng thời gian thư giãn nhiệt (TRT) của đích, và (3) mật độ năng lượng (fluence) đủ phá hủy đích."
          },
          {
            "type": "image",
            "file": "img_001.jpg",
            "width": 695,
            "height": 406,
            "figureCode": "Hình 1.1",
            "caption": "Phổ hấp thu của 3 chất màu đích chính tại da: Melanin, Hemoglobin và Nước.",
            "chapter": "1",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-1-2",
        "code": "1.2",
        "title": "Thông số Laser cốt lõi và Vai trò của Làm mát Thượng bì",
        "blocks": [
          {
            "type": "subheading",
            "text": "Bước sóng, Spot size, Fluence, Pulse width và Tần số"
          },
          {
            "type": "paragraph",
            "text": "Kích thước điểm bắn (Spot size) càng lớn thì tia laser tán xạ càng ít và xuyên càng sâu xuống trung bì."
          },
          {
            "type": "paragraph",
            "text": "Làm mát thượng bì (bằng xịt lạnh cryogen DCD, đầu sapphire tiếp xúc hoặc khí lạnh thổi liên tục) giúp bảo vệ lớp đáy giàu melanin khỏi bỏng nhiệt trong khi vẫn đưa năng lượng cao xuống mạch máu hoặc nang lông sâu."
          },
          {
            "type": "table",
            "headers": [
              "Thông số Laser",
              "Đơn vị",
              "Ảnh hưởng lâm sàng chính"
            ],
            "rows": [
              [
                "Bước sóng (Wavelength)",
                "nm",
                "Quyết định chất màu đích (Chromophore) và độ xuyên sâu"
              ],
              [
                "Kích thước điểm (Spot size)",
                "mm",
                "Spot lớn -> xuyên sâu hơn, giảm tán xạ, cần giảm nhẹ fluence"
              ],
              [
                "Độ rộng xung (Pulse width)",
                "ns / ps / ms",
                "Đích nhỏ (hạt xăm) cần xung cực ngắn (ns/ps); đích lớn (nang lông) cần xung ms"
              ],
              [
                "Mật độ năng lượng (Fluence)",
                "J/cm²",
                "Quyết định tổng nhiệt năng phá hủy đích"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_002.jpg",
            "width": 901,
            "height": 406,
            "figureCode": "Hình 1.2",
            "caption": "Ảnh hưởng của kích thước điểm bắn (Spot size) đến độ xuyên sâu của chùm tia laser.",
            "chapter": "1",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-1-3",
        "code": "1.3",
        "title": "An toàn Laser trong phòng thủ thuật",
        "blocks": [
          {
            "type": "subheading",
            "text": "Kính bảo hộ đúng bước sóng và phòng ngừa cháy nổ"
          },
          {
            "type": "paragraph",
            "text": "Mỗi bước sóng laser yêu cầu kính bảo hộ riêng có chỉ số mật độ quang học (OD) phù hợp cho cả bác sĩ và bệnh nhân (dùng tấm che mắt kim loại nội nhãn nếu bắn vùng mí mắt). Tránh dùng cồn sát khuẩn dễ cháy hoặc oxy thở tự do sát vùng bắn laser."
          },
          {
            "type": "callout",
            "style": "pearl",
            "text": "Ghi nhớ quy tắc TRT: Mục tiêu kích thước càng nhỏ thì thời gian thư giãn nhiệt càng ngắn (hạt mực xăm ~10 ns -> dùng Q-switched/Pico; mạch máu nhỏ ~1–10 ms -> dùng PDL; nang lông ~40–100 ms -> dùng xung dài)."
          }
        ]
      }
    ]
  },
  {
    "id": "2",
    "label": "Chương 2",
    "shortLabel": "Ch.2",
    "title": "Điều trị Tổn thương Mạch máu bằng Laser",
    "sections": [
      {
        "id": "sec-2-1",
        "code": "2.1",
        "title": "Nguyên lý nhắm đích Oxyhemoglobin và Chuyển hóa Methemoglobin",
        "blocks": [
          {
            "type": "subheading",
            "text": "Các đỉnh hấp thu 418 nm, 542 nm, 577 nm và 1064 nm"
          },
          {
            "type": "paragraph",
            "text": "Oxyhemoglobin có đỉnh hấp thu mạnh ở vùng ánh sáng xanh – vàng (542 nm và 577 nm) và một đỉnh nhỏ hơn ở vùng cận hồng ngoại (800–1064 nm)."
          },
          {
            "type": "paragraph",
            "text": "Laser nhuộm xung (PDL 585–595 nm) là tiêu chuẩn vàng cho hầu hết tổn thương mạch máu nông (bớt rượu vang, giãn mao mạch mặt, u máu trẻ em), trong khi Nd:YAG 1064 nm xung dài xuyên sâu hơn phù hợp cho tĩnh mạch chân xanh tím và hồ tĩnh mạch môi."
          },
          {
            "type": "image",
            "file": "img_018.jpg",
            "width": 922,
            "height": 309,
            "figureCode": "Hình 2.1",
            "caption": "Độ xuyên sâu và chọn lọc mạch máu của laser KTP 532 nm, PDL 595 nm và Nd:YAG 1064 nm.",
            "chapter": "2",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-2-2",
        "code": "2.2",
        "title": "Ứng dụng lâm sàng: Bớt rượu vang (PWS), Trứng cá đỏ và Giãn tĩnh mạch chân",
        "blocks": [
          {
            "type": "subheading",
            "text": "Điểm cuối lâm sàng: Xuất huyết (Purpura) vs Co mạch tức thì"
          },
          {
            "type": "paragraph",
            "text": "Trong điều trị bớt rượu vang (Port-wine stain), bắn PDL ở độ rộng xung ngắn (0,45–1,5 ms) tạo vết bầm tím xuất huyết (purpura) tức thì mang lại hiệu quả làm nhạt màu mạnh nhất."
          },
          {
            "type": "paragraph",
            "text": "Ngược lại, khi điều trị giãn mao mạch mặt hoặc trứng cá đỏ cho bệnh nhân ngại bầm tím, kéo dài độ rộng xung PDL (6–10 ms) hoặc xếp xung (pulse-stacking) làm co mạch từ từ mà không gây xuất huyết."
          },
          {
            "type": "table",
            "headers": [
              "Tổn thương mạch máu",
              "Laser / Thiết bị ưu tiên",
              "Điểm cuối lâm sàng mong muốn"
            ],
            "rows": [
              [
                "Bớt rượu vang (PWS) / U máu nông",
                "PDL 595 nm (xung 0,45–3 ms)",
                "Xuất huyết tím xám nhẹ tức thì (Purpura)"
              ],
              [
                "Giãn mao mạch mặt / Rosacea",
                "PDL 595 nm (xung dài 6–10 ms), KTP 532 nm, IPL",
                "Co mạch mờ đi hoặc sẫm màu nhẹ thoáng qua (không cần purpura)"
              ],
              [
                "Hồ tĩnh mạch môi / Giãn tĩnh mạch chân",
                "Nd:YAG 1064 nm xung dài (10–40 ms)",
                "Co thắt biến mất mạch máu hoặc sẫm màu huyết khối nhẹ"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_019.jpg",
            "width": 757,
            "height": 518,
            "figureCode": "Hình 2.2",
            "caption": "So sánh điểm cuối xuất huyết (purpura) và không xuất huyết khi điều chỉnh độ rộng xung PDL.",
            "chapter": "2",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-2-3",
        "code": "2.3",
        "title": "Phòng ngừa sẹo lõm khi bắn Nd:YAG 1064 nm tĩnh mạch chân",
        "blocks": [
          {
            "type": "subheading",
            "text": "Tránh chồng xung và làm mát kỹ vì cửa sổ an toàn hẹp"
          },
          {
            "type": "paragraph",
            "text": "Laser Nd:YAG 1064 nm chuyển đổi oxyhemoglobin thành methemoglobin có độ hấp thu tăng gấp 3 lần; do đó tuyệt đối không bắn chồng xung lặp lại ngay tại một điểm để tránh bỏng sâu tạo sẹo lõm."
          },
          {
            "type": "callout",
            "style": "warning",
            "text": "Khi điều trị bớt rượu vang bằng PDL ở trẻ em hoặc người lớn vùng mặt, vết bầm tím (purpura) kéo dài 7–10 ngày là biểu hiện bình thường; cần dặn kỹ bệnh nhân trước khi bắn."
          }
        ]
      }
    ]
  },
  {
    "id": "3",
    "label": "Chương 3",
    "shortLabel": "Ch.3",
    "title": "Điều trị Tổn thương Sắc tố & Xóa Xăm",
    "sections": [
      {
        "id": "sec-3-1",
        "code": "3.1",
        "title": "Laser Q-Switched (Nanosecond) và Picosecond trong tổn thương sắc tố",
        "blocks": [
          {
            "type": "subheading",
            "text": "Cơ chế quang cơ (Photoacoustic) phá vỡ hạt sắc tố siêu nhỏ"
          },
          {
            "type": "paragraph",
            "text": "Melanosome và hạt mực xăm có đường kính cực nhỏ (< 1 µm) với TRT tính bằng nanosecond. Laser xung dài truyền thống làm lan nhiệt gây bỏng và sẹo; do đó phải dùng laser Q-switched (nanosecond) hoặc Picosecond để tạo sóng âm quang cơ làm vỡ vụn hạt sắc tố."
          },
          {
            "type": "paragraph",
            "text": "Tàn nhang và đồi mồi nông đáp ứng nhanh sau 1–2 buổi với 532 nm hoặc 755 nm; Bớt Ota, Bớt Hori cần 1064 nm nhiều buổi."
          },
          {
            "type": "image",
            "file": "img_035.jpg",
            "width": 922,
            "height": 503,
            "figureCode": "Hình 3.1",
            "caption": "Cơ chế sóng quang cơ của laser xung cực ngắn làm vỡ vụn hạt sắc tố và mực xăm.",
            "chapter": "3",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-3-2",
        "code": "3.2",
        "title": "Nguyên tắc Xóa xăm theo màu mực và Hiện tượng Sậm màu Nghịch thường",
        "blocks": [
          {
            "type": "subheading",
            "text": "Chọn bước sóng đối xứng màu mực và Cảnh giác mực trắng/màu da"
          },
          {
            "type": "paragraph",
            "text": "Mỗi màu mực xăm hấp thu bước sóng khác nhau: mực đen – xanh đậm đáp ứng tốt nhất với 1064 nm (an toàn cho mọi typ da) hoặc 755 nm; mực đỏ – cam cần 532 nm; mực xanh lá – xanh dương cần 755 nm (Alexandrite) hoặc 694 nm (Ruby)."
          },
          {
            "type": "paragraph",
            "text": "Cảnh giác với mực xăm màu trắng, hồng, màu da hoặc xăm thẩm mỹ môi/chân mày chứa Titanium dioxide và Ferric oxide: tia laser có thể khử hóa chất này làm mực chuyển ngay lập tức sang màu ĐEN XÁM không thể tẩy dễ dàng."
          },
          {
            "type": "table",
            "headers": [
              "Màu mực xăm / Tổn thương",
              "Bước sóng Laser lựa chọn",
              "Lưu ý biến chứng"
            ],
            "rows": [
              [
                "Mực đen / Xanh đen",
                "QS / Pico Nd:YAG 1064 nm",
                "An toàn nhất cho da sẫm màu; điểm cuối trắng sương nhẹ (frosting)"
              ],
              [
                "Mực đỏ / Nâu đỏ",
                "QS / Pico 532 nm (KTP)",
                "Nguy cơ giảm sắc tố cao trên typ da IV–VI; test điểm trước"
              ],
              [
                "Mực xanh lá / Xanh trời",
                "QS / Pico 755 nm hoặc 694 nm",
                "Tránh trên da quá sẫm màu"
              ],
              [
                "Mực màu da / Trắng / Môi",
                "Cẩn trọng tối đa (Test spot)",
                "Nguy cơ chuyển màu đen sậm vĩnh viễn do oxit sắt / titan dioxit"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_036.jpg",
            "width": 757,
            "height": 504,
            "figureCode": "Hình 3.2",
            "caption": "Bảng đối chiếu lựa chọn bước sóng laser xóa xăm theo màu sắc mực xăm.",
            "chapter": "3",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-3-3",
        "code": "3.3",
        "title": "Quy trình chăm sóc sau bắn laser sắc tố và xóa xăm",
        "blocks": [
          {
            "type": "subheading",
            "text": "Khoảng cách giữa các buổi xóa xăm tối thiểu 6–8 tuần"
          },
          {
            "type": "paragraph",
            "text": "Sau bắn laser xóa xăm, đại thực bào cần nhiều tuần để dọn dẹp mảnh mực vỡ; bắn quá dày (mỗi 2–3 tuần) không làm mực mờ nhanh hơn mà chỉ tăng nguy cơ sẹo và mất sắc tố."
          },
          {
            "type": "callout",
            "style": "pearl",
            "text": "Khi thấy đốm trắng bọt khí tức thì (frosting) sau xung laser xóa xăm, không bắn lặp lại vào vùng đó ngay vì bọt khí trong thượng bì sẽ tán xạ tia laser và gây bỏng phồng rộp."
          }
        ]
      }
    ]
  },
  {
    "id": "4",
    "label": "Chương 4",
    "shortLabel": "Ch.4",
    "title": "Triệt lông bằng Laser & Ánh sáng Xung (IPL)",
    "sections": [
      {
        "id": "sec-4-1",
        "code": "4.1",
        "title": "Chu kỳ nang lông và Đích phá hủy tế bào gốc vùng phình (Bulge)",
        "blocks": [
          {
            "type": "subheading",
            "text": "Tại sao cần nhiều buổi triệt lông cách nhau 4–8 tuần"
          },
          {
            "type": "paragraph",
            "text": "Ánh sáng laser/IPL nhắm vào melanin trong thân sợi lông, dẫn nhiệt từ thân lông sang phá hủy tế bào gốc ở vùng phình (bulge) và nhú bì nang lông."
          },
          {
            "type": "paragraph",
            "text": "Chỉ những nang lông đang ở pha tăng trưởng (Anagen) mới giàu melanin và gắn chặt với nhú bì để dẫn nhiệt hiệu quả; vì vậy cần 6–8+ buổi cách nhau 4–8 tuần tùy vùng cơ thể."
          },
          {
            "type": "image",
            "file": "img_052.jpg",
            "width": 948,
            "height": 437,
            "figureCode": "Hình 4.1",
            "caption": "Truyền nhiệt chọn lọc từ melanin thân lông sang tế bào gốc vùng phình và nhú bì.",
            "chapter": "4",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-4-2",
        "code": "4.2",
        "title": "Lựa chọn thiết bị triệt lông theo Typ da Fitzpatrick I–VI",
        "blocks": [
          {
            "type": "subheading",
            "text": "Cân bằng giữa hiệu quả phá nang lông và an toàn thượng bì"
          },
          {
            "type": "paragraph",
            "text": "Da sáng màu (Typ I–III) với lông đen dày có thể dùng Alexandrite 755 nm, Diode 810 nm hoặc IPL với năng lượng hiệu quả cao."
          },
          {
            "type": "paragraph",
            "text": "Da sẫm màu (Typ IV–VI) bắt buộc dùng bước sóng dài (Diode 810 nm xung dài cho typ IV hoặc Nd:YAG 1064 nm cho typ V–VI) kết hợp làm mát bề mặt tích cực."
          },
          {
            "type": "table",
            "headers": [
              "Typ da Fitzpatrick",
              "Thiết bị ưu tiên",
              "Thông số cần điều chỉnh"
            ],
            "rows": [
              [
                "Typ I – II (Da trắng)",
                "Alexandrite 755 nm, Diode 810 nm, IPL",
                "Xung ngắn–vừa (10–20 ms), fluence cao"
              ],
              [
                "Typ III – IV (Châu Á)",
                "Diode 810 nm, Nd:YAG 1064 nm",
                "Kéo dài độ rộng xung (20–30 ms), làm mát tiếp xúc tốt"
              ],
              [
                "Typ V – VI (Da sẫm)",
                "Nd:YAG 1064 nm xung dài",
                "Pulse width 30–50 ms, tuyệt đối không dùng Alexandrite/IPL"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_053.jpg",
            "width": 942,
            "height": 410,
            "figureCode": "Hình 4.2",
            "caption": "Điểm cuối lâm sàng chuẩn khi triệt lông: đỏ và phù nhẹ quanh lỗ chân lông (perifollicular edema).",
            "chapter": "4",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-4-3",
        "code": "4.3",
        "title": "Điểm cuối lâm sàng và Biến chứng mọc lông nghịch thường",
        "blocks": [
          {
            "type": "subheading",
            "text": "Đỏ phù quanh nang lông và cạo sạch lông trước khi bắn"
          },
          {
            "type": "paragraph",
            "text": "Yêu cầu bệnh nhân cạo sát lông (không nhổ hay wax trong 4 tuần trước đó) để tránh sợi lông dài cháy trên mặt da gây bỏng. Điểm cuối lý tưởng là quầng đỏ và phù nhẹ quanh lỗ chân lông sau 2–5 phút."
          },
          {
            "type": "callout",
            "style": "info",
            "text": "Không bắn laser triệt lông ở vùng lông tơ mảnh không có sắc tố (lông bạc, vàng nhạt, lông tơ má) vì vừa không hiệu quả vừa có nguy cơ kích thích mọc lông rậm đen nghịch thường."
          }
        ]
      }
    ]
  },
  {
    "id": "5",
    "label": "Chương 5",
    "shortLabel": "Ch.5",
    "title": "Tái tạo Bề mặt Vi điểm (NAFR) & Xâm lấn (AFR)",
    "sections": [
      {
        "id": "sec-5-1",
        "code": "5.1",
        "title": "Cơ chế Tái tạo bề mặt Phân đoạn (Fractional Resurfacing)",
        "blocks": [
          {
            "type": "subheading",
            "text": "Không bóc tách (NAFR: 1540/1550/1927 nm) vs Bóc tách (AFR: CO2 10.600 nm, Er:YAG 2940 nm)"
          },
          {
            "type": "paragraph",
            "text": "Laser phân đoạn thay thế kỹ thuật mài bóc tách toàn bề mặt cổ điển bằng cách tạo các cột tổn thương vi nhiệt (MTZ) sâu xuống trung bì, giữ lại 70–90% mô da lành xung quanh để rút ngắn thời gian lành thương xuống còn vài ngày và giảm mạnh biến chứng sẹo – mất sắc tố."
          },
          {
            "type": "paragraph",
            "text": "Laser không bóc tách (1550 nm) giữ nguyên lớp sừng giúp bệnh nhân đi làm lại ngay sau 1–2 ngày; Laser CO2/Er:YAG phân đoạn bóc tách tạo hốc bay hơi mô thực sự mang lại hiệu quả tái tạo sẹo lõm và nếp nhăn sâu mạnh nhất."
          },
          {
            "type": "image",
            "file": "img_069.jpg",
            "width": 968,
            "height": 342,
            "figureCode": "Hình 5.1",
            "caption": "So sánh mô học cột vi nhiệt của laser phân đoạn không bóc tách (NAFR) và bóc tách (AFR).",
            "chapter": "5",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-5-2",
        "code": "5.2",
        "title": "Lựa chọn thông số Năng lượng (Energy) và Mật độ (Density)",
        "blocks": [
          {
            "type": "subheading",
            "text": "Năng lượng quyết định độ sâu, Mật độ quyết định mức độ phủ nhiệt"
          },
          {
            "type": "paragraph",
            "text": "Để điều trị sẹo mụn lõm sâu hoặc sẹo bỏng dày, cần tăng Năng lượng mỗi vi điểm để tia laser đi sâu xuống trung bì lưới, nhưng đồng thời giảm Mật độ điểm bắn (Density) để tránh tích tụ nhiệt gây bỏng khối."
          },
          {
            "type": "paragraph",
            "text": "Laser Thulium 1927 nm tác động nông ở ranh giới thượng bì – trung bì nhú rất hiệu quả trong làm sáng da, se lỗ chân lông và điều trị dày sừng quang hóa."
          },
          {
            "type": "table",
            "headers": [
              "Loại Laser phân đoạn",
              "Bước sóng",
              "Chỉ định lâm sàng tối ưu"
            ],
            "rows": [
              [
                "Thulium phân đoạn",
                "1.927 nm (NAFR nông)",
                "Nám thượng bì, tàn nhang, lỗ chân lông, bề mặt da xỉn"
              ],
              [
                "Er:Glass phân đoạn",
                "1.540 / 1.550 nm (NAFR sâu)",
                "Sẹo mụn nhẹ–vừa, rạn da, trẻ hóa ít nghỉ dưỡng, an toàn da sẫm"
              ],
              [
                "Er:YAG phân đoạn",
                "2.940 nm (AFR ít nhiệt dư)",
                "Tái tạo bề mặt tinh tế, ít hồng ban kéo dài, ít PIH hơn CO2"
              ],
              [
                "CO2 phân đoạn",
                "10.600 nm (AFR)",
                "Sẹo mụn trung bình–nặng, nếp nhăn sâu, sẹo phẫu thuật/bỏng"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_070.jpg",
            "width": 468,
            "height": 707,
            "figureCode": "Hình 5.2",
            "caption": "Điều chỉnh thông số năng lượng (độ sâu) và mật độ phủ theo từng loại sẹo và typ da.",
            "chapter": "5",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-5-3",
        "code": "5.3",
        "title": "Dự phòng Herpes và Chăm sóc sau tái tạo bề mặt",
        "blocks": [
          {
            "type": "subheading",
            "text": "Uống Valacyclovir với AFR toàn mặt và giữ ẩm sạch vô khuẩn"
          },
          {
            "type": "paragraph",
            "text": "Khi thực hiện laser bóc tách toàn mặt (CO2/Er:YAG), cần uống dự phòng Valacyclovir 500 mg x 2 lần/ngày trong 5–7 ngày để tránh nhiễm Herpes lan tỏa lên vùng da đang mất lớp sừng bảo vệ."
          },
          {
            "type": "callout",
            "style": "warning",
            "text": "Vùng cổ và ngực có ít đơn vị nang lông tuyến bã nên tốc độ lành thương rất chậm; luôn giảm 30–50% năng lượng và mật độ khi bắn laser phân đoạn ở cổ ngực so với vùng mặt."
          }
        ]
      }
    ]
  },
  {
    "id": "6",
    "label": "Chương 6",
    "shortLabel": "Ch.6",
    "title": "Làm săn chắc Da, Quang động (PDT) & Tạo hình Cơ thể",
    "sections": [
      {
        "id": "sec-6-1",
        "code": "6.1",
        "title": "Săn chắc da không phẫu thuật bằng RF và Siêu âm hội tụ vi điểm (MFU-V)",
        "blocks": [
          {
            "type": "subheading",
            "text": "Biến tính collagen tức thì và Tân sinh collagen – elastin muộn"
          },
          {
            "type": "paragraph",
            "text": "Sóng cao tần (RF đơn cực, lưỡng cực, đa cực) làm nóng đều trung bì và vách sợi hạ bì lên 60–65°C, gây co rút các sợi collagen hiện hữu ngay lập tức và kích thích tân sinh collagen mới trong 3–6 tháng."
          },
          {
            "type": "paragraph",
            "text": "Siêu âm hội tụ vi điểm (MFU-V / Ultherapy) tập trung điểm nhiệt chính xác ở độ sâu 1,5 mm, 3,0 mm và 4,5 mm (lớp cân cơ nông SMAS) dưới màn hình siêu âm dẫn đường mà không ảnh hưởng bề mặt da."
          },
          {
            "type": "image",
            "file": "img_086.jpg",
            "width": 695,
            "height": 400,
            "figureCode": "Hình 6.1",
            "caption": "Độ sâu điểm hội tụ nhiệt của MFU-V tại trung bì sâu (3,0 mm) và lớp cân SMAS (4,5 mm).",
            "chapter": "6",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-6-2",
        "code": "6.2",
        "title": "Liệu pháp Quang động (PDT) và Tạo hình cơ thể không xâm lấn",
        "blocks": [
          {
            "type": "subheading",
            "text": "ALA / MAL + Ánh sáng xanh/đỏ trong dày sừng quang hóa và mụn nặng"
          },
          {
            "type": "paragraph",
            "text": "Trong PDT, thuốc nhạy cảm ánh sáng (5-ALA hoặc MAL) được thoa ủ để tế bào loạn sản và tuyến bã hấp thu chọn lọc chuyển hóa thành Protoporphyrin IX (PpIX), sau đó chiếu ánh sáng xanh (417 nm) hoặc đỏ (630 nm) tạo oxy đơn bội phá hủy tế bào đích."
          },
          {
            "type": "paragraph",
            "text": "Tạo hình cơ thể kết hợp giảm mỡ (Cryolipolysis, Laser 1060 nm, HIFU) và tăng cơ điện từ trường (HIFEM)."
          },
          {
            "type": "table",
            "headers": [
              "Công nghệ",
              "Cơ chế tác động",
              "Ứng dụng chính"
            ],
            "rows": [
              [
                "MFU-V (Ultherapy)",
                "Điểm đông nhiệt vi điểm 65°C tại lớp SMAS 4,5 mm",
                "Nâng cung mày, săn chắc viền hàm và vùng dưới cằm"
              ],
              [
                "RF đơn cực (Thermage)",
                "Nhiệt thể tích đồng nhất trung bì sâu – vách mỡ",
                "Săn chắc da mặt, mí mắt, bụng sau sinh"
              ],
              [
                "Quang động (PDT)",
                "ALA/MAL -> PpIX + Ánh sáng xanh/đỏ/IPL",
                "Dày sừng quang hóa lan tỏa (field cancerization), mụn trứng cá nặng"
              ],
              [
                "Cryolipolysis / HIFEM",
                "Đông hủy mỡ chọn lọc / Kích thích co cơ siêu tối đa",
                "Giảm mỡ cục bộ & tăng trương lực cơ bụng, mông"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_087.jpg",
            "width": 881,
            "height": 476,
            "figureCode": "Hình 6.2",
            "caption": "Cơ chế liệu pháp quang động (PDT) và điểm hội tụ nhiệt làm săn chắc da.",
            "chapter": "6",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-6-3",
        "code": "6.3",
        "title": "Phòng ngừa đau và tổn thương thần kinh khi làm MFU-V",
        "blocks": [
          {
            "type": "subheading",
            "text": "Tránh bắn trực tiếp lên dây thần kinh trên ổ mắt và bờ hàm dưới"
          },
          {
            "type": "paragraph",
            "text": "Luôn đánh dấu và tránh bắn MFU-V đầu sâu 4,5 mm trực tiếp lên đường đi dây thần kinh trên ổ mắt, nhánh thái dương và nhánh bờ hàm dưới dây VII (vùng góc miệng – hàm) để tránh tê bì hoặc yếu cơ mặt thoáng qua."
          },
          {
            "type": "callout",
            "style": "pearl",
            "text": "Khi làm PDT điều trị dày sừng quang hóa, dặn bệnh nhân tránh nắng tuyệt đối trong 48 giờ đầu vì Protoporphyrin IX còn tồn dư trong da vẫn tiếp tục phản ứng mạnh với ánh sáng mặt trời."
          }
        ]
      }
    ]
  },
  {
    "id": "7",
    "label": "Chương 7",
    "shortLabel": "Ch.7",
    "title": "Lăn kim RF Vi điểm, Da Châu Á, Mụn trứng cá & Biến chứng",
    "sections": [
      {
        "id": "sec-7-1",
        "code": "7.1",
        "title": "RF Vi điểm (Microneedling RF) và Ứng dụng trên Da Châu Á",
        "blocks": [
          {
            "type": "subheading",
            "text": "Đưa năng lượng nhiệt trực tiếp vào trung bì, bảo vệ thượng bì giàu melanin"
          },
          {
            "type": "paragraph",
            "text": "RF vi điểm kết hợp tác động cơ học của vi kim (độ sâu 0,5–3,5 mm) với năng lượng nhiệt sóng cao tần phát tại đầu kim giúp điều trị xuất sắc sẹo mụn lõm, da chùng nhão, lỗ chân lông to và tăng tiết mồ hôi nách."
          },
          {
            "type": "paragraph",
            "text": "Nhờ bỏ qua sự hấp thu của melanin ở thượng bì, RF vi điểm có tỷ lệ tăng sắc tố sau viêm (PIH) cực thấp trên typ da châu Á III–V."
          },
          {
            "type": "image",
            "file": "img_103.jpg",
            "width": 963,
            "height": 385,
            "figureCode": "Hình 7.1",
            "caption": "Cơ chế đầu kim cách điện và không cách điện trong công nghệ RF vi điểm.",
            "chapter": "7",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-7-2",
        "code": "7.2",
        "title": "Thiết bị năng lượng trong Mụn trứng cá & Xử trí Biến chứng Laser",
        "blocks": [
          {
            "type": "subheading",
            "text": "Từ Laser 1450/1726 nm đánh vào tuyến bã đến xử trí bỏng và PIH"
          },
          {
            "type": "paragraph",
            "text": "Laser bước sóng 1726 nm mới nhắm chọn lọc vào bã nhờn tuyến bã giúp kiểm soát mụn trứng cá trung bình – nặng mà không cần thuốc uống toàn thân."
          },
          {
            "type": "paragraph",
            "text": "Khi xảy ra biến chứng laser (bỏng phồng rộp, PIH, giảm sắc tố đốm, sẹo), xử trí sớm bằng làm mát tức thì, băng ẩm phục hồi và bôi corticoid nhẹ ngắn ngày để dập phản ứng viêm."
          },
          {
            "type": "table",
            "headers": [
              "Biến chứng Laser / EBD",
              "Nguyên nhân thường gặp",
              "Xử trí kịp thời"
            ],
            "rows": [
              [
                "Bỏng phồng rộp thượng bì",
                "Năng lượng quá cao, làm mát hỏng, da mới rám nắng",
                "Làm mát ngay, bôi mỡ phục hồi / corticoid nhẹ 3–5 ngày, tránh vỡ bọng nước"
              ],
              [
                "Tăng sắc tố sau viêm (PIH)",
                "Viêm nhiệt kéo dài trên da sẫm màu + thiếu chống nắng",
                "Chống nắng có màu (Iron Oxide) + Hydroquinone / Azelaic / Thiamidol"
              ],
              [
                "Giảm sắc tố đốm (Hypopigmentation)",
                "Lạm dụng laser toning 1064 nm quá dày hoặc bỏng sâu",
                "Ngưng ngay laser sắc tố; cân nhắc Excimer 308 nm hoặc NB-UVB kích thích melanocyte"
              ],
              [
                "Vết sọc ngựa (Zebra striping)",
                "Đầu típ IPL/Laser đi không đều khoảng cách",
                "Đều tay, chồng mí 10–15% chuẩn kỹ thuật"
              ]
            ]
          },
          {
            "type": "image",
            "file": "img_104.jpg",
            "width": 508,
            "height": 500,
            "figureCode": "Hình 7.2",
            "caption": "Nhận diện và xử trí các biến chứng thường gặp của thiết bị năng lượng.",
            "chapter": "7",
            "source": "Laser, Ánh sáng & Thiết bị Năng lượng — Elizabeth L. Tanzi"
          }
        ]
      },
      {
        "id": "sec-7-3",
        "code": "7.3",
        "title": "Sàng lọc tiền sử rám nắng (Recent Tan) trước mọi buổi Laser",
        "blocks": [
          {
            "type": "subheading",
            "text": "Hoãn thủ thuật nếu bệnh nhân vừa đi biển hoặc tắm nắng trong 2–4 tuần"
          },
          {
            "type": "paragraph",
            "text": "Da mới rám nắng chứa lượng melanin thượng bì tăng vọt và hoạt động mạnh, làm tăng gấp nhiều lần nguy cơ bỏng rộp và rối loạn sắc tố ngay cả với thông số an toàn thường ngày."
          },
          {
            "type": "callout",
            "style": "warning",
            "text": "Luôn kiểm tra kỹ vết rám nắng (tan line) bằng cách đối chiếu vùng mặt/cánh tay với vùng da kín; nếu bệnh nhân mới phơi nắng nhiều trong 2–4 tuần qua, hãy hoãn bắn laser sắc tố hoặc triệt lông."
          }
        ]
      }
    ]
  }
];
