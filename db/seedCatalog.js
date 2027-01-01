const SPECIALTY_GROUPS = [
  {
    "name": "Nội khoa",
    "slug": "noi-khoa",
    "accent": "#0f4c81",
    "hero_subtitle": "Nội khoa Tổng quát, Tim mạch, Hô hấp, Tiêu hóa – Gan mật, Nội tiết, Thần kinh, Cơ xương khớp, Thận – Tiết niệu, Huyết học – Truyền nhiễm và Y học Gia đình.",
    "description": "Hệ thống học liệu Nội khoa toàn diện từ đại giáo trình Harrison đến các phân khoa sâu và Y học Gia đình.",
    "sort_order": 1
  },
  {
    "name": "Ngoại khoa",
    "slug": "ngoai-khoa",
    "accent": "#be123c",
    "hero_subtitle": "Ngoại Tổng quát & Tiểu phẫu, Phẫu thuật Tạo hình & Thẩm mỹ, Ngoại Thần kinh, Chấn thương Chỉnh hình, Ngoại Tiết niệu và Ngoại Lồng ngực – Mạch máu.",
    "description": "Nguyên lý ngoại khoa, phẫu thuật tạo hình Neligan, phẫu thuật mở sọ và kỹ thuật ngoại khoa thực hành.",
    "sort_order": 2
  },
  {
    "name": "Sản – Phụ khoa",
    "slug": "san-phu-khoa",
    "accent": "#db2777",
    "hero_subtitle": "Sản khoa, Phụ khoa và Vô sinh – Hỗ trợ sinh sản.",
    "description": "Chăm sóc thai kỳ, bệnh lý phụ khoa và hỗ trợ sinh sản dựa trên chứng cứ.",
    "sort_order": 3
  },
  {
    "name": "Nhi khoa",
    "slug": "nhi-khoa",
    "accent": "#0284c7",
    "hero_subtitle": "Nhi khoa Tổng quát, Sơ sinh, Nhi Chuyên sâu và Da liễu Nhi khoa.",
    "description": "Bệnh học và thực hành lâm sàng Nhi khoa từ sơ sinh đến thiếu niên.",
    "sort_order": 4
  },
  {
    "name": "Cấp cứu & Hồi sức",
    "slug": "cap-cuu-hoi-suc",
    "accent": "#b91c1c",
    "hero_subtitle": "Cấp cứu, Hồi sức Tích cực (ICU) và Gây mê Hồi sức.",
    "description": "Xử trí cấp cứu ban đầu, hồi sinh tim phổi nâng cao ACLS và hồi sức tích cực.",
    "sort_order": 5
  },
  {
    "name": "Chuyên khoa lẻ",
    "slug": "chuyen-khoa-le",
    "accent": "#0d7377",
    "hero_subtitle": "Da liễu Bệnh học (kèm Soi da & Tóc – Móng), Da liễu Thẩm mỹ & Laser, Phục hồi Chức năng, Dinh dưỡng, Tâm thần, Tai Mũi Họng, Nhãn khoa, Răng Hàm Mặt, Ung bướu và Chẩn đoán Hình ảnh.",
    "description": "Các chuyên khoa lâm sàng và cận lâm sàng chuyên sâu.",
    "sort_order": 6
  },
  {
    "name": "Y học Cơ sở & Kỹ năng",
    "slug": "co-so-ky-nang",
    "accent": "#4f46e5",
    "hero_subtitle": "Giải phẫu học, Dược lý & Miễn dịch học, Kỹ năng Lâm sàng & OSCE, Tiếng Anh Y khoa và Nghiên cứu Khoa học (NCKH).",
    "description": "Nền tảng khoa học cơ bản, kỹ năng khám lâm sàng OSCE, ngoại ngữ chuyên ngành và phương pháp nghiên cứu.",
    "sort_order": 7
  }
];

const SPECIALTIES = [
  {
    "group_slug": "noi-khoa",
    "name": "Nội khoa Tổng quát",
    "slug": "noi-tong-quat",
    "accent": "#0f4c81",
    "hero_subtitle": "Đại giáo trình Harrison 2025 (474 chương), Case Files, Kumar & Clark và NEJM.",
    "description": "Chẩn đoán và điều trị bệnh lý Nội khoa tổng quát.",
    "sort_order": 1
  },
  {
    "group_slug": "noi-khoa",
    "name": "Tim mạch",
    "slug": "tim-mach",
    "accent": "#b91c1c",
    "hero_subtitle": "Baltazar & Hampton ECG (150 ca lâm sàng), điện tâm đồ và bệnh lý tim mạch.",
    "description": "Đọc điện tâm đồ ECG và xử trí bệnh lý tim mạch.",
    "sort_order": 2
  },
  {
    "group_slug": "noi-khoa",
    "name": "Hô hấp",
    "slug": "ho-hap",
    "accent": "#0369a1",
    "hero_subtitle": "Bệnh học Phổi & Hô hấp Fishman 5e và chẩn đoán hô hấp lâm sàng.",
    "description": "Bệnh lý phổi, đường thở và thông khí lâm sàng.",
    "sort_order": 3
  },
  {
    "group_slug": "noi-khoa",
    "name": "Tiêu hóa – Gan mật",
    "slug": "tieu-hoa",
    "accent": "#0d9488",
    "hero_subtitle": "Bệnh lý ống tiêu hóa, gan mật, tụy và nội soi tiêu hóa.",
    "description": "Chẩn đoán và điều trị bệnh lý tiêu hóa – gan mật.",
    "sort_order": 4
  },
  {
    "group_slug": "noi-khoa",
    "name": "Nội tiết – Chuyển hóa",
    "slug": "noi-tiet",
    "accent": "#7c3aed",
    "hero_subtitle": "PassMedicine MRCP Part II Nội tiết học, đái tháo đường và bệnh lý tuyến nội tiết.",
    "description": "Rối loạn nội tiết và chuyển hóa lâm sàng.",
    "sort_order": 5
  },
  {
    "group_slug": "noi-khoa",
    "name": "Thần kinh",
    "slug": "than-kinh",
    "accent": "#4338ca",
    "hero_subtitle": "Đột quỵ, động kinh, bệnh lý thần kinh trung ương và ngoại biên.",
    "description": "Thần kinh học lâm sàng và định khu tổn thương.",
    "sort_order": 6
  },
  {
    "group_slug": "noi-khoa",
    "name": "Cơ xương khớp",
    "slug": "co-xuong-khop",
    "accent": "#b45309",
    "hero_subtitle": "Kỹ thuật tiêm khớp Saunders 3e, Atlas đau lưng & cột sống Haldeman.",
    "description": "Bệnh lý cơ xương khớp, cột sống và thủ thuật tiêm khớp.",
    "sort_order": 7
  },
  {
    "group_slug": "noi-khoa",
    "name": "Thận – Tiết niệu",
    "slug": "than-tiet-nieu",
    "accent": "#0e7490",
    "hero_subtitle": "Bệnh cầu thận, suy thận cấp/mạn và rối loạn điện giải – toan kiềm.",
    "description": "Nội khoa Thận học và cân bằng nội môi.",
    "sort_order": 8
  },
  {
    "group_slug": "noi-khoa",
    "name": "Huyết học – Truyền nhiễm",
    "slug": "huyet-hoc-truyen-nhiem",
    "accent": "#be123c",
    "hero_subtitle": "Thiếu máu, rối loạn đông máu, bệnh lý huyết học và truyền nhiễm.",
    "description": "Huyết học lâm sàng và bệnh truyền nhiễm.",
    "sort_order": 9
  },
  {
    "group_slug": "noi-khoa",
    "name": "Y học Gia đình",
    "slug": "y-hoc-gia-dinh",
    "accent": "#059669",
    "hero_subtitle": "Case Files Y học Gia đình, Chăm sóc Ngoại trú LANGE 5e và Step-Up Family Medicine.",
    "description": "Chăm sóc ban đầu, ngoại trú và y học dự phòng.",
    "sort_order": 10
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Ngoại Tổng quát & Tiểu phẫu",
    "slug": "ngoai-tong-quat",
    "accent": "#be123c",
    "hero_subtitle": "Phẫu thuật cắt bỏ & tạo hình da Lee, Tiểu phẫu Ngoại Da liễu Brown 5e.",
    "description": "Kỹ thuật tiểu phẫu, khâu vết thương và ngoại khoa tổng quát.",
    "sort_order": 11
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Phẫu thuật Tạo hình & Thẩm mỹ",
    "slug": "phau-thuat-tao-hinh",
    "accent": "#9f1239",
    "hero_subtitle": "Trọn bộ 6 tập Phẫu thuật Tạo hình Neligan (Nguyên lý, Thẩm mỹ, Sọ mặt, Bỏng, Vú, Bàn tay).",
    "description": "Phẫu thuật tạo hình, tái tạo và phẫu thuật thẩm mỹ.",
    "sort_order": 12
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Ngoại Thần kinh",
    "slug": "ngoai-than-kinh",
    "accent": "#7e22ce",
    "hero_subtitle": "Atlas Phẫu thuật Mở sọ Thieme (Andreas Raabe) và vi phẫu thần kinh.",
    "description": "Phẫu thuật sọ não, cột sống và ngoại thần kinh.",
    "sort_order": 13
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Chấn thương Chỉnh hình",
    "slug": "chan-thuong-chinh-hinh",
    "accent": "#c2410c",
    "hero_subtitle": "Gãy xương, trật khớp, chấn thương thể thao và chỉnh hình chi.",
    "description": "Cấp cứu chấn thương và phẫu thuật chỉnh hình.",
    "sort_order": 14
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Ngoại Tiết niệu",
    "slug": "ngoai-tiet-nieu",
    "accent": "#0f766e",
    "hero_subtitle": "Sỏi tiết niệu, phì đại tuyến tiền liệt và phẫu thuật tiết niệu.",
    "description": "Bệnh lý ngoại khoa hệ tiết niệu – sinh dục.",
    "sort_order": 15
  },
  {
    "group_slug": "ngoai-khoa",
    "name": "Ngoại Lồng ngực – Mạch máu",
    "slug": "ngoai-long-nguc-mach-mau",
    "accent": "#991b1b",
    "hero_subtitle": "Chấn thương ngực, bệnh lý mạch máu ngoại biên và lồng ngực.",
    "description": "Phẫu thuật lồng ngực, tim và mạch máu.",
    "sort_order": 16
  },
  {
    "group_slug": "san-phu-khoa",
    "name": "Sản khoa",
    "slug": "san-khoa",
    "accent": "#db2777",
    "hero_subtitle": "Quản lý thai kỳ, chuyển dạ, sản bệnh và cấp cứu sản khoa.",
    "description": "Chăm sóc trước sinh, trong sinh và hậu sản.",
    "sort_order": 17
  },
  {
    "group_slug": "san-phu-khoa",
    "name": "Phụ khoa",
    "slug": "phu-khoa",
    "accent": "#be185d",
    "hero_subtitle": "Viêm nhiễm phụ khoa, u xơ, lạc nội mạc tử cung và phụ khoa ngoại trú.",
    "description": "Chẩn đoán và điều trị bệnh lý phụ khoa.",
    "sort_order": 18
  },
  {
    "group_slug": "san-phu-khoa",
    "name": "Vô sinh – Hỗ trợ sinh sản",
    "slug": "ho-tro-sinh-san",
    "accent": "#9d174d",
    "hero_subtitle": "Nội tiết sinh sản, hiếm muộn và kỹ thuật hỗ trợ sinh sản (ART).",
    "description": "Đánh giá hiếm muộn và các phương pháp hỗ trợ sinh sản.",
    "sort_order": 19
  },
  {
    "group_slug": "nhi-khoa",
    "name": "Nhi khoa Tổng quát",
    "slug": "nhi-tong-quat",
    "accent": "#0284c7",
    "hero_subtitle": "Tăng trưởng, tiêm chủng, dinh dưỡng và bệnh lý nhi khoa thường gặp.",
    "description": "Tiếp cận và xử trí bệnh lý nhi khoa tổng quát.",
    "sort_order": 20
  },
  {
    "group_slug": "nhi-khoa",
    "name": "Sơ sinh",
    "slug": "nhi-so-sinh",
    "accent": "#0369a1",
    "hero_subtitle": "Hồi sức sơ sinh, vàng da, suy hô hấp và chăm sóc trẻ non tháng.",
    "description": "Bệnh lý và hồi sức sơ sinh.",
    "sort_order": 21
  },
  {
    "group_slug": "nhi-khoa",
    "name": "Nhi Chuyên sâu",
    "slug": "nhi-chuyen-sau",
    "accent": "#1d4ed8",
    "hero_subtitle": "Hô hấp nhi, tiêu hóa nhi, tim mạch nhi và cấp cứu nhi khoa.",
    "description": "Các phân khoa chuyên sâu trong Nhi khoa.",
    "sort_order": 22
  },
  {
    "group_slug": "nhi-khoa",
    "name": "Da liễu Nhi khoa",
    "slug": "da-lieu-nhi-khoa",
    "accent": "#0e7490",
    "hero_subtitle": "Đại giáo trình Da liễu Nhi khoa Harper's 4e và Bệnh lý Móng Nhi khoa Baran.",
    "description": "Bệnh lý da, móng và u máu trẻ em từ sơ sinh đến thiếu niên.",
    "sort_order": 23
  },
  {
    "group_slug": "cap-cuu-hoi-suc",
    "name": "Cấp cứu",
    "slug": "cap-cuu",
    "accent": "#b91c1c",
    "hero_subtitle": "First Aid Cấp cứu 3e, Giả lập Cấp cứu 115 (111 ca), Ca lâm sàng Cấp cứu và ACLS 2025–2026.",
    "description": "Xử trí cấp cứu ban đầu và hồi sinh tim phổi nâng cao.",
    "sort_order": 24
  },
  {
    "group_slug": "cap-cuu-hoi-suc",
    "name": "Hồi sức Tích cực — ICU",
    "slug": "hoi-suc-tich-cuc",
    "accent": "#991b1b",
    "hero_subtitle": "Textbook of Critical Care 8e (Vincent) và Sổ tay Thuốc Hồi sức A–Z (Paw 7e).",
    "description": "Hồi sức đa cơ quan, thở máy, sốc và dược lý hồi sức.",
    "sort_order": 25
  },
  {
    "group_slug": "cap-cuu-hoi-suc",
    "name": "Gây mê Hồi sức",
    "slug": "gay-me-hoi-suc",
    "accent": "#7f1d1d",
    "hero_subtitle": "Quản lý đường thở, gây mê toàn thân, gây tê vùng và theo dõi chu phẫu.",
    "description": "Thực hành gây mê, giảm đau và hồi sức sau mổ.",
    "sort_order": 26
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Da liễu Bệnh học",
    "slug": "da-lieu",
    "accent": "#0d7377",
    "hero_subtitle": "Bolognia 3e, Rook 2024, Fitzpatrick 9e, Ca lâm sàng, Soi da dermoscopy, Bệnh lý Móng – Tóc, Nhiễm trùng/STI và Sắc tố da.",
    "description": "Hệ thống đại giáo trình và ca lâm sàng Da liễu Bệnh học toàn diện.",
    "sort_order": 27
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Da liễu Thẩm mỹ & Laser",
    "slug": "tham-my-noi-khoa",
    "accent": "#6d28d9",
    "hero_subtitle": "Botulinum Toxin, Filler & Biến chứng, Laser & EBD, Peel hóa học, Mesotherapy, Cấy tóc và Tế bào gốc.",
    "description": "Thẩm mỹ nội khoa, tiêm an toàn và thiết bị năng lượng dựa trên chứng cứ.",
    "sort_order": 28
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Phục hồi Chức năng",
    "slug": "phuc-hoi-chuc-nang",
    "accent": "#059669",
    "hero_subtitle": "Vật lý trị liệu, phục hồi vận động sau đột quỵ, chấn thương và cơ xương khớp.",
    "description": "Đánh giá chức năng và lập chương trình phục hồi chức năng.",
    "sort_order": 29
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Dinh dưỡng Lâm sàng",
    "slug": "dinh-duong",
    "accent": "#16a34a",
    "hero_subtitle": "Đánh giá tình trạng dinh dưỡng, dinh dưỡng qua ống thông, tĩnh mạch và bệnh mạn tính.",
    "description": "Dinh dưỡng điều trị cho bệnh nhân nội trú và ngoại trú.",
    "sort_order": 30
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Tâm thần học",
    "slug": "tam-than",
    "accent": "#6366f1",
    "hero_subtitle": "Rối loạn trầm cảm, lo âu, loạn thần, nghiện chất và liệu pháp tâm lý – dược lý.",
    "description": "Chẩn đoán và điều trị rối loạn tâm thần theo DSM/ICD.",
    "sort_order": 31
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Tai Mũi Họng",
    "slug": "tai-mui-hong",
    "accent": "#0284c7",
    "hero_subtitle": "Bệnh lý tai, mũi xoang, họng – thanh quản và cấp cứu Tai Mũi Họng.",
    "description": "Khám và điều trị bệnh lý Tai Mũi Họng.",
    "sort_order": 32
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Nhãn khoa — Mắt",
    "slug": "nhan-khoa",
    "accent": "#2563eb",
    "hero_subtitle": "Tật khúc xạ, đục thủy tinh thể, glôcôm, bệnh võng mạc và cấp cứu mắt.",
    "description": "Nhãn khoa lâm sàng và xử trí cấp cứu mắt.",
    "sort_order": 33
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Răng Hàm Mặt",
    "slug": "rang-ham-mat",
    "accent": "#0891b2",
    "hero_subtitle": "Bệnh lý răng miệng, nha chu, phẫu thuật hàm mặt và nhiễm trùng vùng mặt.",
    "description": "Răng Hàm Mặt tổng quát và bệnh lý hàm mặt.",
    "sort_order": 34
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Ung bướu",
    "slug": "ung-buou",
    "accent": "#9333ea",
    "hero_subtitle": "Chẩn đoán giai đoạn, hóa trị, xạ trị, điều trị đích và chăm sóc giảm nhẹ.",
    "description": "Nguyên lý ung thư học lâm sàng và chăm sóc giảm nhẹ.",
    "sort_order": 35
  },
  {
    "group_slug": "chuyen-khoa-le",
    "name": "Chẩn đoán Hình ảnh",
    "slug": "chan-doan-hinh-anh",
    "accent": "#475569",
    "hero_subtitle": "X-quang, Siêu âm, CT-Scan và MRI trong thực hành lâm sàng.",
    "description": "Đọc và phân tích hình ảnh y khoa thường quy.",
    "sort_order": 36
  },
  {
    "group_slug": "co-so-ky-nang",
    "name": "Giải phẫu học",
    "slug": "giai-phau-hoc",
    "accent": "#0f766e",
    "hero_subtitle": "Atlas Netter, Sobotta 16e, McMinn Đầu & Cổ, Fehrenbach và Giải phẫu Biểu cảm Khuôn mặt.",
    "description": "Atlas giải phẫu người, đầu cổ, thần kinh và giải phẫu ứng dụng.",
    "sort_order": 37
  },
  {
    "group_slug": "co-so-ky-nang",
    "name": "Dược lý & Miễn dịch học",
    "slug": "duoc-ly-mien-dich",
    "accent": "#7c3aed",
    "hero_subtitle": "Miễn dịch học Tế bào & Phân tử Abbas 11e, Phân loại Thuốc Udaykumar và Nguyên lý Dược lý Moini 2026.",
    "description": "Cơ chế miễn dịch học và dược lý lâm sàng.",
    "sort_order": 38
  },
  {
    "group_slug": "co-so-ky-nang",
    "name": "Kỹ năng Lâm sàng & OSCE",
    "slug": "ky-nang-lam-sang",
    "accent": "#0369a1",
    "hero_subtitle": "Khám Lâm sàng & Hỏi Bệnh sử Bates 14e, OSCE McCollum 2e và Kỹ năng Giao tiếp Lâm sàng.",
    "description": "Kỹ năng hỏi bệnh, khám thực thể và thi chạy trạm OSCE.",
    "sort_order": 39
  },
  {
    "group_slug": "co-so-ky-nang",
    "name": "Tiếng Anh Bác sĩ & Điều dưỡng",
    "slug": "tieng-anh-y-khoa",
    "accent": "#4f46e5",
    "hero_subtitle": "2 Bộ tổng hợp thực chiến (Bác sĩ 10 giáo trình · Điều dưỡng 7 giáo trình), Oxford, UMP HCMC và Từ vựng.",
    "description": "Tiếng Anh Y khoa thực chiến cho Bác sĩ và Điều dưỡng.",
    "sort_order": 40
  },
  {
    "group_slug": "co-so-ky-nang",
    "name": "Nghiên cứu Khoa học — NCKH",
    "slug": "nghien-cuu-khoa-hoc",
    "accent": "#2563eb",
    "hero_subtitle": "NCKH Academy: Lộ trình 10 tuần làm trọn 1 đề tài nghiên cứu khoa học Y – Dược – Sinh học.",
    "description": "Thiết kế nghiên cứu, cỡ mẫu, thống kê Jamovi và viết bài báo khoa học.",
    "sort_order": 41
  }
];

const STUDY_APPS = [
  // 1. Đại giáo trình Nền tảng (5)
  {
    slug: 'bolognia',
    category_slug: 'da-lieu',
    title: 'Tự học Bolognia Dermatology (Ấn bản 3)',
    short_title: 'Học Bolognia 3e',
    subtitle: 'Bolognia Dermatology, 3rd ed. — 22 phần · 160 chương',
    badge: 'Đại giáo trình · Bolognia 3e',
    accent: '#3d3a9e',
    level: 'sau-dai-hoc',
    stats: '22 phần · 160 chương · 2.107 điểm cốt yếu · 1.858 MCQ · 551 câu nhìn hình',
    description: 'Ứng dụng tự học toàn bộ 22 phần (160 chương) đại giáo trình Bolognia Dermatology: điểm cốt yếu lặp lại ngắt quãng, trắc nghiệm MCQ, câu hỏi nhìn hình lâm sàng – mô bệnh học – dermoscopy và sổ tay chẩn đoán phân biệt.',
    highlights: [
      '2.107 điểm cốt yếu ôn tập theo lịch lặp lại ngắt quãng (1–90 ngày)',
      '1.858 câu MCQ + 551 câu nhìn hình chẩn đoán có phóng to ảnh',
      'Kèm xuất ghi chú Markdown và lưu tiến độ tự động trên trình duyệt'
    ],
    keywords: 'bolognia dermatology dai giao trinh nen tang da lieu srs mcq hinh anh',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 1
  },
  {
    slug: 'rook',
    category_slug: 'da-lieu',
    title: "Tự học Rook's Textbook of Dermatology (Ấn bản 10 — 2024)",
    short_title: "Học Rook's 10e (2024)",
    subtitle: "Rook's Textbook of Dermatology, 10th ed. (2024) — 14 phần · 160 chương",
    badge: 'Đại giáo trình · Rook 10e (2024)',
    accent: '#be185d',
    level: 'sau-dai-hoc',
    stats: '14 phần · 160 chương · Đọc bản dịch trực tiếp · 2.283 điểm cốt yếu · 2.310 MCQ · 513 câu nhìn hình',
    description: "Ứng dụng tự học toàn bộ 14 phần (160 chương) đại giáo trình Rook's Textbook of Dermatology 2024: đọc nội dung tiếng Việt kèm hình minh họa ngay trong app, tự kiểm tra điểm cốt yếu, trắc nghiệm và ôn hình.",
    highlights: [
      'Đọc trực tiếp nội dung tóm tắt tiếng Việt & hình minh họa từng chương',
      '2.283 điểm cốt yếu + 2.310 câu MCQ có trích dẫn chứng cứ từ sách',
      '513 câu nhìn hình phân loại theo lâm sàng, mô bệnh học, dermoscopy'
    ],
    keywords: 'rook textbook dermatology 2024 dai giao trinh nen tang da lieu ban dich',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 2
  },
  {
    slug: 'fitzpatrick',
    category_slug: 'da-lieu',
    title: "Tự học Fitzpatrick's Dermatology (Ấn bản 9)",
    short_title: "Học Fitzpatrick's 9e",
    subtitle: "Fitzpatrick's Dermatology, 9th ed. — 31 phần · 217 chương",
    badge: 'Đại giáo trình · Fitzpatrick 9e',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '31 phần · 217 chương · 2.251 điểm cốt yếu · 2.086 MCQ',
    description: "Ứng dụng tự học toàn bộ 31 phần (217 chương) đại giáo trình Fitzpatrick's Dermatology 9e: sắp xếp theo trình tự lâm sàng hoặc theo sách, tự kiểm tra điểm cốt yếu lặp lại ngắt quãng và post-test từng chương/phần.",
    highlights: [
      'Phủ đủ 217 chương đại giáo trình Fitzpatrick 9e',
      '2.251 điểm cốt yếu ôn tập ngắt quãng + 2.086 câu MCQ post-test',
      'Tùy chọn tách chương dài ≥ 30 trang thành 2 buổi học & sổ tay cá nhân'
    ],
    keywords: 'fitzpatrick dermatology 9e dai giao trinh nen tang da lieu srs mcq',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 3
  },
  {
    slug: 'harrison',
    category_slug: 'noi-tong-quat',
    title: "Tự học Harrison's Principles of Internal Medicine (2025)",
    short_title: 'Học Harrison 2025',
    subtitle: "Harrison's Principles of Internal Medicine — 20 phần · 474 chương",
    badge: 'Đại giáo trình · Harrison 2025',
    accent: '#1e3a8a',
    level: 'sau-dai-hoc',
    stats: '20 phần · 474 chương · 1.862 điểm cốt yếu · 2.466 MCQ · 108 câu nhìn hình · 1.610 hình minh họa',
    description: "Ứng dụng tự học trọn bộ 20 phần (474 chương) đại giáo trình Nội khoa Harrison 2025: đọc trực tiếp nội dung kèm hình minh họa, ôn tập lặp lại ngắt quãng (SRS), trắc nghiệm lâm sàng có trích dẫn sách và nhìn hình chẩn đoán.",
    highlights: [
      'Đủ 20 phần (474 chương) & 1.610 hình minh họa phóng to',
      '1.862 điểm cốt yếu SRS + 2.466 MCQ có trích dẫn sách + 108 câu nhìn hình',
      'Sổ tay chẩn đoán phân biệt, liều thuốc & xuất ghi chú Markdown'
    ],
    keywords: 'harrison internal medicine 2025 noi khoa dai giao trinh srs mcq',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 4
  },
  {
    slug: 'harper-da-lieu-nhi',
    category_slug: 'da-lieu-nhi-khoa',
    title: "Tự học Da Liễu Nhi Khoa (Harper's 4e)",
    short_title: "Harper's Da liễu Nhi 4e",
    subtitle: "Harper's Textbook of Pediatric Dermatology, 4th ed. — 40 phần · 177 chương",
    badge: 'Đại giáo trình · Harper 4e',
    accent: '#0e7490',
    level: 'chuyen-sau',
    stats: '40 phần · 177 chương · 141 slide · 267 MCQ · 60 Spot Test · 48 Tự luận · 91 Flashcards · 164 ảnh gốc',
    description: "Ứng dụng tự học toàn diện đại giáo trình Da liễu Nhi khoa Harper's 4th Edition (40 phần, 177 chương): bệnh lý da trẻ sơ sinh, viêm da cơ địa, nhiễm trùng da, ly thượng bì bọng nước, u máu trẻ nhũ nhi, rối loạn di truyền và điều trị nhi khoa.",
    highlights: [
      'Đọc tóm tắt tiếng Việt đủ 40 phần (177 chương) kèm 164 hình ảnh lâm sàng phóng to',
      '267 câu MCQ chuẩn Sau đại học & 60 ca Spot Test OSCE ẩn chú thích gốc',
      '141 Slide 16:9, 48 câu Tự luận Rubric 10 điểm và 91 Flashcards Anh–Việt'
    ],
    keywords: 'harper da lieu nhi khoa pediatric dermatology so sinh viem da co dia u mau',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 5
  },

  // 2. Ca lâm sàng & Giả lập Da liễu (3)
  {
    slug: 'gia-lap-lam-sang',
    category_slug: 'da-lieu',
    title: 'Giả lập lâm sàng Da liễu',
    short_title: 'Giả lập lâm sàng Da liễu',
    subtitle: 'Điều trị bệnh nhân giả lập qua từng quyết định trắc nghiệm nhiều nhánh',
    badge: 'Giả lập lâm sàng · Nổi bật',
    accent: '#7c2d12',
    level: 'sau-dai-hoc',
    stats: 'Ca giả lập nhiều bước · Bệnh nhân thay đổi theo lựa chọn · Phản hồi tức thì',
    description: 'Mô hình giả lập lâm sàng: bạn khám, chọn xét nghiệm và điều trị qua từng bước trắc nghiệm có hình ảnh bệnh nhân; mỗi lựa chọn làm tình trạng bệnh nhân thay đổi và dẫn tới kết cục khác nhau.',
    highlights: [
      'Ra quyết định từng bước: chẩn đoán, cận lâm sàng, xử trí, theo dõi biến chứng',
      'Tình trạng bệnh nhân và kết cục thay đổi theo lựa chọn có giải thích chi tiết',
      'Chạy mượt offline và lưu tiến độ từng ca ngay trên trình duyệt'
    ],
    keywords: 'gia lap lam sang clinical simulation ca benh da lieu 100 cases',
    app_type: 'zip',
    is_featured: 1,
    price_vnd: 10000,
    sort_order: 6
  },
  {
    slug: '100-ca-lam-sang-da-lieu',
    category_slug: 'da-lieu',
    title: 'Trắc nghiệm 100 Ca lâm sàng Da liễu (Morris-Jones)',
    short_title: '100 Ca Da liễu (Morris-Jones)',
    subtitle: '100 Cases in Dermatology — Rachael Morris-Jones (100 Ca · 200 MCQ)',
    badge: 'Ca lâm sàng · 100 Ca',
    accent: '#0d7377',
    level: 'co-ban',
    stats: '100 ca lâm sàng · 9 nhóm chuyên đề · 200 MCQ kèm 122 ảnh lâm sàng · Luyện tập & Thi thử',
    description: 'Ứng dụng trắc nghiệm hình ảnh lâm sàng trọn bộ 100 ca bệnh từ sách 100 Cases in Dermatology: 200 câu hỏi trắc nghiệm (Chẩn đoán & Xử trí/Cơ chế) đi kèm bệnh sử, thăm khám, bảng cận lâm sàng và 122 ảnh lâm sàng.',
    highlights: [
      'Đủ 100/100 ca lâm sàng Da liễu chia thành 9 nhóm chuyên đề kèm 122 ảnh phóng to',
      '200 câu hỏi trắc nghiệm cân bằng 4 đáp án với bệnh sử và cận lâm sàng đầy đủ',
      '2 chế độ Luyện tập chấm tức thì & Thi thử tính giờ (20/50/100/200 câu)'
    ],
    keywords: '100 ca lam sang da lieu morris jones cases in dermatology trac nghiem mcq',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 7
  },
  {
    slug: 'dermatology-diaries',
    category_slug: 'da-lieu',
    title: 'Tự học 100 Ca Lâm Sàng Da Liễu (Dermatology Diaries)',
    short_title: 'Dermatology Diaries (100 Ca)',
    subtitle: 'Dermatology Diaries: An Illustrated Guide to Common Skin Diseases — Jong Yeong Jeong',
    badge: '100 Ca lâm sàng · Jeong',
    accent: '#7c3aed',
    level: 'co-ban',
    stats: '10 phần · 100 ca lâm sàng · 101 slide · 200 MCQ · 100 Spot Test · 20 Tự luận · 250 Flashcards · 1.222 ảnh gốc',
    description: 'Ứng dụng tự học trọn bộ 100 ca lâm sàng da liễu thường gặp kèm 1.222 hình ảnh lâm sàng gốc đối chiếu trực tiếp, từ bệnh lý nang lông, nhiễm trùng, viêm da tiếp xúc đến u da và bệnh móng.',
    highlights: [
      'Đọc đủ 100 ca lâm sàng kèm 1.222 hình ảnh thật phóng to Lightbox',
      '100 câu Spot Test hình ảnh OSCE (1 câu/ca) ẩn chú thích gốc + 200 câu MCQ',
      '101 Slide bài giảng + 20 câu Tự luận Rubric 10đ + 250 Flashcards Anh–Việt'
    ],
    keywords: 'dermatology diaries 100 ca lam sang jeong hinh anh spot test osce',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 8
  },

  // 3. Bệnh lý Móng & Tóc (5)
  {
    slug: 'benh-ly-mong',
    category_slug: 'da-lieu',
    title: 'Tự học Bệnh Lý Móng (Baran 3e)',
    short_title: 'Bệnh Lý Móng (Baran 3e)',
    subtitle: "Baran's Textbook of Nail Disorders — Ấn bản 3",
    badge: 'Móng · Baran 3e',
    accent: '#0d7377',
    level: 'chuyen-sau',
    stats: '13 chương · 74 slide · 130 MCQ · 45 Spot Test · 26 Tự luận · 250 Flashcards · 75 ảnh gốc',
    description: 'Ứng dụng tự học toàn diện 13 chương Bệnh lý Móng (Baran 3e): Giải phẫu đơn vị móng, dấu hiệu thực thể, nhiễm nấm/vi khuẩn/virus, bệnh da viêm, u móng, sinh thiết và phẫu thuật móng.',
    highlights: [
      'Đọc sách tóm tắt kèm 75 hình ảnh lâm sàng gốc đối chiếu trực tiếp',
      '130 câu MCQ có giải thích chi tiết & chế độ thi thử tính giờ',
      '45 câu Spot Test hình ảnh OSCE ẩn chú thích gốc + 26 câu Tự luận Rubric 10đ'
    ],
    keywords: 'benh ly mong baran nail disorders onychomycosis sinh thiet phau thuat mong',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 9
  },
  {
    slug: 'nail-disorders-singal',
    category_slug: 'da-lieu',
    title: 'Tự học Bệnh Lý Móng: Tiếp Cận Toàn Diện (Singal)',
    short_title: 'Bệnh Lý Móng (Singal)',
    subtitle: 'Nail Disorders: A Comprehensive Approach — Singal, Neema & Kumar (12 Phần · 38 Chương)',
    badge: 'Móng · Singal',
    accent: '#0f766e',
    level: 'chuyen-sau',
    stats: '12 phần (38 chương) · 85 slide · 184 MCQ · 52 Spot Test · 24 Tự luận · 110 Flashcards · 102 ảnh gốc',
    description: 'Ứng dụng tự học toàn diện 12 phần (38 chương) sách Nail Disorders: A Comprehensive Approach: giải phẫu, onychoscopy, giải phẫu bệnh móng, vảy nến, lichen phẳng, nấm móng, bệnh toàn thân, u móng và phẫu thuật móng.',
    highlights: [
      '12 phần (38 chương) kèm 102 hình ảnh lâm sàng & onychoscopy phóng to Lightbox',
      '184 câu MCQ chuẩn Sau đại học & 52 câu Spot Test OSCE ẩn chú thích gốc',
      '85 Slide bài giảng 16:9, 24 câu Tự luận/Case Rubric 10đ và 110 Flashcards'
    ],
    keywords: 'nail disorders singal benh ly mong toan dien onychoscopy vay nen lichen',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 10
  },
  {
    slug: 'phau-thuat-mong-richert',
    category_slug: 'da-lieu',
    title: 'Tự học Phẫu Thuật Móng (Bertrand Richert)',
    short_title: 'Phẫu Thuật Móng (Richert)',
    subtitle: 'Nail Surgery — Bertrand Richert, Nilton Di Chiacchio & Eckart Haneke (15 Chương)',
    badge: 'Phẫu thuật Móng · Richert',
    accent: '#0369a1',
    level: 'chuyen-sau',
    stats: '15 chương · 73 slide · 135 MCQ · 42 Spot Test · 24 Tự luận · 91 Flashcards · 90 ảnh gốc',
    description: 'Ứng dụng tự học chuyên sâu 15 chương Phẫu thuật Móng: giải phẫu phẫu thuật, dụng cụ, vô cảm đơn vị móng, phẫu thuật bản móng, nếp móng, giường móng, mầm móng, xương đốt xa, chấn thương cấp và tạo hình thẩm mỹ.',
    highlights: [
      '15 chương kỹ thuật ngoại khoa móng kèm 90 hình ảnh minh họa phẫu thuật gốc',
      '135 câu MCQ phân tích chỉ định, đường mổ & biến chứng + 42 câu Spot Test OSCE',
      '73 Slide bài giảng 16:9, 24 câu Tự luận/Case Rubric 10đ và 91 Flashcards'
    ],
    keywords: 'phau thuat mong nail surgery richert haneke ngoai khoa mong vo cam',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 11
  },
  {
    slug: 'benh-ly-mong-nhi-khoa-baran',
    category_slug: 'da-lieu-nhi-khoa',
    title: 'Tự học Bệnh Lý Móng Nhi Khoa (Baran)',
    short_title: 'Móng Nhi Khoa (Baran)',
    subtitle: 'Pediatric Nail Disorders — Robert Baran, Smail Hadj-Rabia & Robert Silverman (21 Chương)',
    badge: 'Móng Nhi khoa · Baran',
    accent: '#0e7490',
    level: 'chuyen-sau',
    stats: '21 chương · 88 slide · 156 MCQ · 48 Spot Test · 24 Tự luận · 101 Flashcards · 100 ảnh gốc',
    description: 'Ứng dụng tự học chuyên sâu 21 chương Bệnh lý Móng Nhi khoa: phôi thai và rối loạn di truyền, nấm móng trẻ em, melanonychia dọc & soi da, u móng nhi, điều trị không xâm lấn móng chọc thịt, siêu âm & MRI móng.',
    highlights: [
      '21 chương bệnh lý móng trẻ em kèm 100 hình ảnh lâm sàng, dermoscopy, siêu âm & MRI',
      '156 câu MCQ chuẩn Sau đại học & 48 câu Spot Test hình ảnh OSCE ẩn chú thích gốc',
      '88 Slide bài giảng 16:9, 24 câu Tự luận/Case Rubric 10đ và 101 Flashcards'
    ],
    keywords: 'benh ly mong nhi khoa pediatric nail disorders baran tre em melanonychia',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 12
  },
  {
    slug: 'benh-ly-toc-da-dau',
    category_slug: 'da-lieu',
    title: 'Tự học Bệnh Lý Tóc & Da Đầu (Dawber & Van Neste)',
    short_title: 'Tóc & Da Đầu (Dawber)',
    subtitle: 'Hair and Scalp Disorders — Dawber & Van Neste',
    badge: 'Tóc & Da đầu · Dawber',
    accent: '#1d4ed8',
    level: 'chuyen-sau',
    stats: '8 chương · 63 slide · 96 MCQ · 40 Spot Test · 20 Tự luận · 183 Flashcards · 58 ảnh gốc',
    description: 'Ứng dụng tự học 8 chương Bệnh lý Tóc & Da đầu: Chu kỳ nang tóc, rụng tóc androgenetic, rụng tóc từng mảng, rụng tóc có sẹo/không sẹo, rậm lông, nấm tóc và bệnh lý da đầu.',
    highlights: [
      '8 chương hệ thống hóa từ giải phẫu nang tóc đến điều trị chuyên sâu',
      '96 câu MCQ + 63 Slide bài giảng tóm tắt trực quan',
      '40 câu Spot Test hình ảnh OSCE + 20 câu Tự luận kèm 183 Flashcards'
    ],
    keywords: 'benh ly toc da dau hair scalp dawber rung toc trichology nam toc',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 13
  },

  // 4. Nhiễm trùng Da & Bệnh STI (3)
  {
    slug: 'sti-clinic-pro',
    category_slug: 'da-lieu',
    title: 'STI Clinic Pro — Mô phỏng Phòng khám Da liễu & Hoa liễu',
    short_title: 'STI Clinic Pro (35 Ca)',
    subtitle: 'Mô phỏng phòng khám STI chuẩn thực chứng CDC 2024, WHO 2026 & Bộ Y tế VN (35 Ca · 10 Hội chứng)',
    badge: 'Mô phỏng STI · CDC/WHO/BYT',
    accent: '#115e59',
    level: 'sau-dai-hoc',
    stats: '35 ca lâm sàng · 10 nhóm hội chứng STI · Khai thác bệnh sử, xét nghiệm & kê đơn',
    description: 'Ứng dụng mô phỏng phòng khám Da liễu – Hoa liễu gồm 35 ca lâm sàng phủ đủ 10 nhóm hội chứng STI (Lậu, NGU, đau bìu cấp, Giang mai, loét sinh dục, tiết dịch âm đạo, PID & HPV...) theo CDC 2024, WHO 2026 & Bộ Y tế VN.',
    highlights: [
      '35 tình huống lâm sàng thực tế chia thành 10 nhóm hội chứng STI',
      'Thực hành trọn quy trình phòng khám: hỏi bệnh, thăm khám, xét nghiệm & kê phác đồ',
      'Đối chiếu chuẩn thực chứng CDC 2024, WHO 2026 & Bộ Y tế VN'
    ],
    keywords: 'sti clinic pro hoa lieu phong kham giang mai lau chlamydia hpv cdc who byt',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 14
  },
  {
    slug: 'nhiem-trung-da',
    category_slug: 'da-lieu',
    title: 'Tự học Nhiễm Trùng Da (Hall & Hall)',
    short_title: 'Nhiễm Trùng Da (Hall)',
    subtitle: 'Skin Infections: Diagnosis and Treatment — Hall & Hall',
    badge: 'Nhiễm trùng da · Hall',
    accent: '#b45309',
    level: 'sau-dai-hoc',
    stats: '27 đơn vị · 102 slide · 162 MCQ · 50 Spot Test · 27 Tự luận · 278 Flashcards · 110 ảnh gốc',
    description: 'Ứng dụng tự học 27 đơn vị (Mở đầu A–B & Chương 1–25) Nhiễm trùng Da: Vi khuẩn, nấm nông/sâu, virus, ký sinh trùng, STI, nhiễm trùng bàn chân đái tháo đường và tiếp cận chẩn đoán phân biệt.',
    highlights: [
      'Phủ trọn 27 đơn vị kiến thức kèm 110 ảnh lâm sàng & vi sinh gốc',
      '162 câu MCQ phân bổ đều đáp án + 102 Slide bài giảng',
      '50 câu Spot Test OSCE + 27 câu Tự luận Rubric 10đ + 278 Flashcards'
    ],
    keywords: 'nhiem trung da skin infections hall vi khuan nam virus ky sinh trung sti',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 15
  },
  {
    slug: 'da-lieu-std-sardana',
    category_slug: 'da-lieu',
    title: 'Tự học Da liễu & Bệnh lây truyền qua đường tình dục (Sardana)',
    short_title: 'Da liễu & STD (Sardana)',
    subtitle: 'Textbook of Dermatology and Sexually Transmitted Diseases — Kabir Sardana & Pooja Agarwal (2e · 32 Chương)',
    badge: 'Da liễu & STD · Sardana 2e',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '32 chương (9 phần) · 147 slide · 256 MCQ · 64 Spot Test · 32 Tự luận · 180 Flashcards · 160 ảnh gốc',
    description: 'Ứng dụng tự học toàn diện 32 chương (9 phần) Giáo trình Da liễu & Bệnh lây truyền qua đường tình dục: cấu trúc da, nhiễm trùng da (vi khuẩn, virus, nấm, lao, phong, ký sinh trùng), bệnh da viêm, bọng nước, sắc tố, u da, HIV và STI.',
    highlights: [
      '32 chương (9 phần) tiếng Việt chuẩn y khoa kèm 160 hình ảnh lâm sàng & sơ đồ',
      '256 câu MCQ chuẩn Sau đại học & 64 ca Spot Test OSCE ẩn chú thích gốc',
      '147 Slide bài giảng 16:9, 32 câu Tự luận/Case Rubric 10đ và 180 Flashcards'
    ],
    keywords: 'da lieu std sardana sexually transmitted diseases hiv sti nam phong lao da',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 16
  },

  // 5. Rối loạn Sắc tố Da (2)
  {
    slug: 'tang-sac-to-rigopoulos',
    category_slug: 'da-lieu',
    title: 'Tự học Tăng Sắc Tố Da (Rigopoulos & Katoulis)',
    short_title: 'Tăng Sắc Tố Da (Rigopoulos)',
    subtitle: 'Hyperpigmentation — Dimitris Rigopoulos & Alexander C. Katoulis (4 Phần · 35 Chương)',
    badge: 'Sắc tố · Rigopoulos',
    accent: '#9a3412',
    level: 'chuyen-sau',
    stats: '35 chương (4 phần) · 132 slide · 246 MCQ · 60 Spot Test · 37 Tự luận · 148 Flashcards · 136 ảnh gốc',
    description: 'Ứng dụng tự học toàn diện 35 chương (4 phần) sách Hyperpigmentation: sinh tổng hợp melanin, rám má, tăng sắc tố sau viêm, tăng sắc tố do thuốc, bớt sắc tố, đèn Wood, soi da, mô bệnh học, kính hiển vi đồng tiêu và điều trị nội khoa – lột da – laser/IPL.',
    highlights: [
      '35 chương tiếng Việt chuẩn Da liễu kèm 136 hình ảnh lâm sàng, soi da & mô bệnh học',
      '246 câu MCQ chuẩn Sau đại học & 60 ca Spot Test OSCE ẩn chú thích gốc',
      '132 Slide bài giảng 16:9, 37 câu Tự luận/Case Rubric 10đ và 148 Flashcards'
    ],
    keywords: 'tang sac to da hyperpigmentation rigopoulos ram ma nam melanin wood laser',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 17
  },
  {
    slug: 'giam-sac-to-nicolaidou',
    category_slug: 'da-lieu',
    title: 'Tự học Giảm Sắc Tố Da (Nicolaidou & Dessinioti)',
    short_title: 'Giảm Sắc Tố Da (Nicolaidou)',
    subtitle: 'Hypopigmentation — Electra Nicolaidou, Clio Dessinioti & Andreas D. Katsambas (25 Chương)',
    badge: 'Sắc tố · Nicolaidou',
    accent: '#0284c7',
    level: 'chuyen-sau',
    stats: '25 chương · 93 slide · 174 MCQ · 51 Spot Test · 29 Tự luận · 125 Flashcards · 69 ảnh gốc',
    description: 'Ứng dụng tự học chuyên sâu 25 chương sách Hypopigmentation: sinh học tế bào hắc tố, tiếp cận giảm sắc tố, bạch biến (nội khoa, ngoại khoa, quang trị liệu & liệu pháp mới), xơ cứng củ, bạch tạng, thể khảm, phong, bớt halo và giảm sắc tố do thuốc/hóa chất.',
    highlights: [
      '25 chương tiếng Việt chuẩn xác kèm 69 hình ảnh lâm sàng, đèn Wood & sơ đồ tiếp cận',
      '174 câu MCQ chuẩn Sau đại học & 51 ca Spot Test OSCE ẩn chú thích gốc',
      '93 Slide bài giảng 16:9, 29 câu Tự luận/Case Rubric 10đ và 125 Flashcards'
    ],
    keywords: 'giam sac to da hypopigmentation nicolaidou bach bien vitiligo bach tang phong',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 18
  },

  // 6. Cấp cứu · Hồi sức & Tim mạch (ECG) (3)
  {
    slug: 'cap-cuu-115',
    category_slug: 'cap-cuu',
    title: 'Cấp cứu 115 — Giả lập lâm sàng cấp cứu',
    short_title: 'Cấp cứu 115 (111 Ca)',
    subtitle: '111 ca cấp cứu · cây quyết định nhiều nhánh · nhiều kết cục',
    badge: 'Cấp cứu · Giả lập 111 Ca',
    accent: '#b91c1c',
    level: 'sau-dai-hoc',
    stats: '111 ca lâm sàng · Monitor ECG động · Dải ECG in giấy · Chấm điểm & sơ đồ cây',
    description: 'Giả lập lâm sàng 111 ca cấp cứu thường gặp (rối loạn nhịp, ngừng tim, đột quỵ, hen, suy tim, COPD, đa chấn thương, phản vệ, ngộ độc, STEMI, sốc, bóc tách động mạch chủ, sản phụ khoa, nhi khoa...): chọn phác đồ ở từng bước dẫn tới các kết cục khác nhau.',
    highlights: [
      'Monitor sinh hiệu và ECG động thay đổi theo từng quyết định; dải ECG in giấy để tập đọc',
      'Phản hồi từng lựa chọn kèm liều thuốc và hướng dẫn AHA, ESC, ADA, GINA, GOLD, ATLS',
      'Chấm điểm, checklist hành động then chốt, sơ đồ cây toàn ca và chế độ thi'
    ],
    keywords: 'cap cuu 115 emergency medicine ecg stemi soc phan ve dot quy gia lap',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 19
  },
  {
    slug: 'acls',
    category_slug: 'cap-cuu',
    title: 'Thực hành Hồi sinh tim phổi nâng cao (ACLS 2025–2026)',
    short_title: 'Thực hành ACLS 2025–2026',
    subtitle: 'ILCOR CoSTR 2025 · AHA 2025 · ERC 2025',
    badge: 'Cấp cứu · Hồi sức',
    accent: '#0f4c81',
    level: 'co-ban',
    stats: 'Cốt lõi ACLS · 12 ca lâm sàng thực chiến · Sổ tay tự suy ngẫm',
    description: 'Phần mềm tương tác học cốt lõi Hồi sinh tim phổi nâng cao (ACLS 2025–2026): lưu đồ phân nhánh nhịp sốc được/không sốc được, 5H–5T, thực chiến 12 ca lâm sàng mô phỏng và sổ tay tự suy ngẫm.',
    highlights: [
      'Hệ thống hóa cốt lõi ACLS 2025–2026 (BLS chất lượng cao, thuốc, lưu đồ & 5H–5T)',
      '12 ca lâm sàng thực chiến tương tác có phản hồi và giải thích chi tiết',
      'Sổ tay tự suy ngẫm lâm sàng lưu trên trình duyệt và xuất Markdown'
    ],
    keywords: 'acls 2025 2026 hoi sinh tim phoi cap cuu aha erc ilcor 5h 5t',
    app_type: 'html',
    is_paid: 0,
    price_vnd: 10000,
    sort_order: 20
  },
  {
    slug: 'baltazar-hampton-ecg',
    category_slug: 'tim-mach',
    title: 'Baltazar & Hampton ECG — Giáo trình Đầy đủ, 150 Ca ECG & Công cụ tính',
    short_title: 'Tự học ECG (Baltazar & Hampton)',
    subtitle: '26 chương + Phụ lục sách gốc Baltazar · 150 ca ECG Hampton · 22 ca lâm sàng',
    badge: 'Tim mạch · Điện tâm đồ',
    accent: '#0284c7',
    level: 'sau-dai-hoc',
    stats: '27 bài (151 tiểu mục chi tiết) · 110 bài tập · 22 ca Baltazar · 150 ca ECG Hampton · 257 hình · 4 công cụ tính',
    description: 'Ứng dụng tự học Điện tâm đồ toàn diện từ giáo trình Basic and Bedside Electrocardiography (Baltazar) và bộ 150 ca ECG Hampton: 27 bài chi tiết, 110 bài tập cuối chương, 22 ca lâm sàng, 150 ca ECG Hampton phóng to lưới 1mm và 4 công cụ tính ECG.',
    highlights: [
      '27 bài giáo trình Baltazar (151 tiểu mục + bảng tiêu chuẩn định lượng) & 110 câu thực hành',
      '150 ca ECG Hampton (lọc độ khó, nhóm bệnh; chế độ Trắc nghiệm & Tự đọc; zoom 100%–250%)',
      '22 ca lâm sàng Baltazar + 4 công cụ tính ECG (Tần số tim, QTc 4 công thức, Trục điện tim, LVH)'
    ],
    keywords: 'baltazar hampton ecg dien tam do tim mach 150 ca stemi loan nhip block qtc truc dien tim lvh',
    app_type: 'zip',
    is_paid: 0,
    price_vnd: 10000,
    sort_order: 21
  },

  // 7. Thẩm mỹ Nội khoa & Thủ thuật (4)
  {
    slug: 'botulinum-toxin-benedetto',
    category_slug: 'tham-my-noi-khoa',
    title: 'Botulinum Toxin Lâm Sàng (Benedetto 3E) — Tự học & Giả lập Tiêm',
    short_title: 'Botulinum Toxin (Benedetto 3E)',
    subtitle: 'Trọn bộ Tập 1 & Tập 2 · 22 chương/phụ lục · 18 ca Giả lập Khám–Tiêm Botox',
    badge: 'Thẩm mỹ nội khoa · Benedetto 3E',
    accent: '#6d28d9',
    level: 'sau-dai-hoc',
    stats: '22 chương/phụ lục · 18 ca Giả lập Khám–Tiêm · 172 MCQ · 60 Slide · 19 Tự luận · 107 Thuật ngữ',
    description: 'Ứng dụng tự học toàn diện 2 tập sách Botulinum Toxins in Clinical Aesthetic Practice 3E: hệ thống giả lập khám bệnh nhân, chọn vị trí & độ sâu trên bản đồ giải phẫu SVG tương tác, tính liều Ona/Abo/IncoBTX-A và phòng tránh vùng nguy hiểm.',
    highlights: [
      '18 ca Giả lập Khám & Tiêm Botox các vùng + Bảng tra nhanh phác đồ',
      '172 câu MCQ bám sát sách, gồm 24 câu Giải phẫu cơ & 24 câu Mẹo an toàn khi tiêm',
      '60 Slide bài giảng 16:9, 19 Case tự luận Rubric 10đ và 107 Flashcards 3D'
    ],
    keywords: 'botulinum toxin botox benedetto giai phau co gia lap tiem ona abo inco',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 22
  },
  {
    slug: 'chat-lam-day-filler',
    category_slug: 'tham-my-noi-khoa',
    title: 'Chất làm đầy (Dermal Fillers) — Giải phẫu vùng mặt & Kỹ thuật tiêm',
    short_title: 'Chất làm đầy (Dermal Fillers)',
    subtitle: 'Trọn bộ 19 chương · 16 ca Giả lập Khám–Chọn filler–Tiêm theo từng vùng mặt',
    badge: 'Thẩm mỹ nội khoa · Dermal Fillers',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '19 chương · 16 ca Giả lập Tiêm · 188 MCQ · 87 Slide · 55 Spot Test · 36 Tự luận · 81 Thuật ngữ · 515 hình',
    description: 'Ứng dụng tự học toàn diện sách Dermal Fillers – Facial Anatomy and Injection Techniques: giải phẫu vùng mặt, đặc tính HA, kỹ thuật tiêm từng vùng, biến chứng và vùng nguy hiểm, kèm hệ thống giả lập 4 bước.',
    highlights: [
      '16 ca Giả lập lâm sàng theo từng vùng mặt theo 4 bước Khám → Đánh giá → Chọn filler → Tiêm',
      '188 câu MCQ, 55 ca Spot Test OSCE và Atlas 515 hình giải phẫu & kỹ thuật tiêm',
      '87 Slide bài giảng, 36 câu Tự luận Rubric 10đ và 81 Flashcards Anh–Việt'
    ],
    keywords: 'dermal fillers chat lam day ha tiem filler giai phau vung mat bien chung',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 23
  },
  {
    slug: 'dieu-chinh-filler-chao-cotofana',
    category_slug: 'tham-my-noi-khoa',
    title: 'Điều chỉnh Chất làm đầy trong Thực hành Lâm sàng (Chao & Cotofana 2022)',
    short_title: 'Điều chỉnh Filler (Chao & Cotofana)',
    subtitle: 'Trọn bộ 14 chương (1–10, 11A–11C, 12) · Giải phẫu phân lớp, Kỹ thuật tiêm & Biến chứng',
    badge: 'Thẩm mỹ nội khoa · Chao & Cotofana',
    accent: '#0369a1',
    level: 'chuyen-sau',
    stats: '14 chương · 97 slide · 178 MCQ · 55 Spot Test · 29 Tự luận · 111 Thuật ngữ · 256 hình',
    description: 'Ứng dụng tự học toàn diện giáo trình Adapting Dermal Fillers in Clinical Practice: chuẩn bị vật liệu, kỹ thuật tiêm cơ bản–nâng cao–mới, điều chỉnh theo 26 vùng giải phẫu, giới tính, độ tuổi, dân tộc (Âu–Á–Phi–Ấn) và xử trí biến chứng.',
    highlights: [
      '14 chương tiếng Việt y khoa kèm 256 hình phẫu tích xác, sơ đồ phân lớp & ảnh lâm sàng',
      '178 câu MCQ chuẩn Sau đại học & 55 ca Spot Test OSCE ẩn chú thích gốc',
      '97 Slide bài giảng 16:9, 29 câu Tự luận/Case Rubric 10đ và 111 Flashcards'
    ],
    keywords: 'adapting dermal fillers chao cotofana 2022 phan lop da chau a bien chung',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 24
  },
  {
    slug: 'laser-da-lieu',
    category_slug: 'tham-my-noi-khoa',
    title: 'Nguyên lý & Lựa chọn Điều trị Laser trong Da liễu (Lee 2020)',
    short_title: 'Laser trong Da liễu (Lee 2020)',
    subtitle: 'Principles and Choice of Laser Treatment in Dermatology · 12 chương · Chú trọng da châu Á',
    badge: 'Thẩm mỹ nội khoa · Laser',
    accent: '#b45309',
    level: 'chuyen-sau',
    stats: '12 chương · 115 slide · 285 MCQ · 70 ca lâm sàng · 46 tự luận · 247 thuật ngữ · 161 hình',
    description: 'Ứng dụng tự học 12 chương về laser trong da liễu, chú trọng da châu Á: nguyên lý laser, quang nhiệt chọn lọc, tăng sắc tố sau viêm, da sẫm màu, laser mạch máu, sắc tố, triệt lông, trẻ hóa, vi điểm, sẹo và nám.',
    highlights: [
      'Tóm tắt có cấu trúc 12 chương, bảng thông số và lưu ý lâm sàng kèm 161 hình minh họa',
      '285 câu MCQ cân bằng 4 đáp án & 70 ca lâm sàng chọn laser/thông số',
      '115 slide, 46 câu tự luận kèm rubric 10 điểm và 247 flashcards Anh–Việt'
    ],
    keywords: 'laser dermatology lee 2020 da chau a pih nam seo quang nhiet chon loc',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 25
  },

  // 8. Nghiên cứu Khoa học (NCKH) (1)
  {
    slug: 'nckh',
    category_slug: 'nghien-cuu-khoa-hoc',
    title: 'NCKH Academy — Tự học Nghiên cứu Khoa học Y – Dược – Sinh học',
    short_title: 'NCKH Academy (10 Tuần)',
    subtitle: 'Lộ trình 10 tuần · 5 giai đoạn · làm trọn 1 đề tài thực tế',
    badge: 'Nghiên cứu khoa học · Y – Dược',
    accent: '#2563eb',
    level: 'co-ban',
    stats: '10 tuần · 5 giai đoạn · Quiz tự kiểm tra · 7 biểu mẫu · Từ điển thuật ngữ · Đề tài mẫu',
    description: 'Khóa tự học Nghiên cứu khoa học từ con số 0: câu hỏi PICO/FINER, tra cứu y văn, thiết kế nghiên cứu, cỡ mẫu & codebook, đạo đức & đề cương, thống kê với Jamovi, viết IMRaD, liêm chính học thuật và bảo vệ trước hội đồng.',
    highlights: [
      'Giáo trình 10 tuần kèm quiz cuối tuần và theo dõi tiến độ trên trình duyệt',
      '7 biểu mẫu sẵn dùng: PICO/FINER, ma trận y văn, codebook, đề cương, STROBE, CRF, slide bảo vệ',
      'Từ điển thuật ngữ, bảng tra nhanh thống kê, đề tài mẫu hoàn chỉnh, chạy offline'
    ],
    keywords: 'nckh academy nghien cuu khoa hoc pico finer jamovi imrad strobe',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 26
  },

  // === 11 APP MỚI TỪ BỘ SÁCH ĐÃ DỊCH ===
  {
    slug: 'dermatology-board-review-jain',
    category_slug: 'da-lieu',
    title: 'Ôn thi Da liễu Bằng Hình ảnh & Tổng hợp (Sima Jain)',
    short_title: 'Ôn thi Da liễu (Sima Jain)',
    subtitle: 'Dermatology: Illustrated Study Guide and Comprehensive Board Review (3e)',
    badge: 'Da liễu · Board Review',
    accent: '#3d3a9e',
    level: 'sau-dai-hoc',
    stats: '7 chương · 15 slide · 46 MCQ · 16 Spot Test · 10 Tự luận · 40 Flashcards · 769 ảnh',
    description: 'Hệ thống hóa toàn diện kiến thức thi chuyên khoa Da liễu của Sima Jain: khoa học cơ bản, vùng màng đáy BMZ, nhi khoa & di truyền, bọng nước tự miễn, nhiễm trùng da, ung thư da và cấp cứu phản ứng thuốc nặng.',
    highlights: [
      'Tổng hợp trọng tâm High-Yield kèm bảng đối chiếu DIF, tự kháng thể & bệnh di truyền',
      '46 câu MCQ tình huống lâm sàng cân bằng đáp án & 16 câu Spot Test hình ảnh gốc',
      '15 Slide bài giảng 16:9, 10 câu Tự luận Rubric 10đ và 40 Flashcards Anh–Việt'
    ],
    keywords: 'sima jain board review on thi da lieu bmz pemphigus melanoma scar',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 27
  },
  {
    slug: 'pbl-dermatology-chandy',
    category_slug: 'da-lieu',
    title: 'Học Da liễu theo Tình huống Vấn đề — PBL (Chandy & Ghamrawi)',
    short_title: 'PBL Da liễu (Chandy)',
    subtitle: 'Problem Based Learning in Dermatology — 15 chuyên đề ca bệnh thực hành',
    badge: 'Da liễu · PBL Ca bệnh',
    accent: '#0d7377',
    level: 'co-ban',
    stats: '15 chương · 32 slide · 60 MCQ · 15 Spot Test · 14 Tự luận · 52 Flashcards · 15 ảnh',
    description: 'Tiếp cận Da liễu theo phương pháp học dựa trên vấn đề (PBL): từ triệu chứng khởi đầu đến lập luận chẩn đoán phân biệt, chọn xét nghiệm và xử trí thực tế.',
    highlights: [
      '15 chuyên đề ca bệnh PBL bám sát thực hành lâm sàng da liễu',
      '60 câu MCQ lâm sàng cân bằng 4 đáp án & 15 câu Spot Test OSCE ẩn chú thích',
      '32 Slide tóm tắt, 14 câu Tự luận/Case Rubric 10đ và 52 Flashcards'
    ],
    keywords: 'pbl problem based learning dermatology chandy ghamrawi ca benh da lieu',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 28
  },
  {
    slug: 'first-aid-emergency-medicine-3e',
    category_slug: 'cap-cuu',
    title: 'First Aid Ôn thi Cấp cứu — Ấn bản 3 (Barbara K. Blok)',
    short_title: 'First Aid Cấp cứu 3e (Blok)',
    subtitle: 'First Aid for the Emergency Medicine Board, 3rd Edition',
    badge: 'Cấp cứu · First Aid 3e',
    accent: '#b91c1c',
    level: 'sau-dai-hoc',
    stats: '6 chương · 12 slide · 49 MCQ · 16 Spot Test · 10 Tự luận · 40 Flashcards · 283 ảnh',
    description: 'Cẩm nang ôn thi chuyên khoa Cấp cứu toàn diện: hồi sức đường thở RSI, sốc, tim mạch cấp cứu, chấn thương ATLS, hội chứng khoang, nhi – sản – thần kinh cấp cứu, độc chất học và siêu âm eFAST.',
    highlights: [
      'Hệ thống hóa phác đồ cấp cứu trọng tâm kèm bảng huyết động và thuốc giải độc',
      '49 câu MCQ tình huống cấp cứu cân bằng đáp án & 16 câu Spot Test hình ảnh ECG/X-quang',
      '12 Slide bài giảng, 10 câu Tự luận/Case Rubric 10đ và 40 Flashcards'
    ],
    keywords: 'first aid emergency medicine 3e blok cap cuu rsi atls doc chat efast',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 29
  },
  {
    slug: 'case-files-internal-medicine',
    category_slug: 'noi-tong-quat',
    title: 'Case Files: Nội khoa (Eugene C. Toy & John T. Patlan)',
    short_title: 'Case Files Nội khoa (Toy)',
    subtitle: '60 tình huống lâm sàng Nội khoa kinh điển theo phương pháp Case Files',
    badge: 'Nội khoa · Case Files',
    accent: '#0f4c81',
    level: 'sau-dai-hoc',
    stats: '11 chương · 38 slide · 56 MCQ · 10 Spot Test · 12 Tự luận · 54 Flashcards · 15 ảnh',
    description: 'Thực hành tư duy Nội khoa qua hệ thống ca bệnh mẫu chuẩn Case Files: tim mạch, hô hấp, tiêu hóa – gan mật, thận – điện giải, nội tiết, huyết học, thấp khớp và truyền nhiễm.',
    highlights: [
      '11 chuyên đề Nội khoa hệ thống hóa quy trình tiếp cận từ triệu chứng đến xử trí',
      '56 câu MCQ lâm sàng cân bằng đáp án & 12 câu Spot Test hình ảnh minh họa',
      '38 Slide bài giảng, 12 câu Tự luận/Case Rubric 10đ và 54 Flashcards'
    ],
    keywords: 'case files internal medicine eugene toy noi khoa lam sang ca benh',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 30
  },
  {
    slug: 'case-files-family-medicine',
    category_slug: 'y-hoc-gia-dinh',
    title: 'Case Files: Y học Gia đình (Eugene C. Toy & Donald Briscoe)',
    short_title: 'Case Files Y học Gia đình (Toy)',
    subtitle: 'Case Files Family Medicine 5e — Chăm sóc ban đầu, dự phòng & đa chuyên khoa',
    badge: 'Y học Gia đình · Case Files',
    accent: '#0369a1',
    level: 'co-ban',
    stats: '6 chương (60 Ca bệnh + Phần I & III) · 13 slide · 48 MCQ · 10 Spot Test · 10 Tự luận · 40 Flashcards · 10 ảnh',
    description: 'Ứng dụng tự học Y học Gia đình đầy đủ 100% nội dung và hình ảnh từ Case Files: Family Medicine 5e: Phần I tiếp cận lâm sàng, trọn vẹn 60 ca bệnh thực hành, Phần III câu hỏi ôn tập cùng 10 hình ảnh & sơ đồ chuẩn từ sách.',
    highlights: [
      'Đầy đủ 100% nội dung sách: Phần I, 60 Trường hợp lâm sàng và Phần III Ôn tập',
      '48 câu MCQ phòng khám cân bằng đáp án & 10 câu Spot Test hình ảnh/sơ đồ gốc',
      '13 Slide bài giảng, 10 câu Tự luận/Case Rubric 10đ và 40 Flashcards'
    ],
    keywords: 'case files family medicine y hoc gia dinh cham soc ban dau sang loc uspstf',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 31
  },
  {
    slug: 'filler-complications-van-loghem',
    category_slug: 'tham-my-noi-khoa',
    title: 'Biến chứng Chất làm đầy Mô mềm (Jani van Loghem)',
    short_title: 'Biến chứng Filler (van Loghem)',
    subtitle: 'Soft Tissue Filler Complications: Prevention and Management',
    badge: 'Thẩm mỹ · Biến chứng Filler',
    accent: '#be185d',
    level: 'chuyen-sau',
    stats: '12 chương · 37 slide · 60 MCQ · 18 Spot Test · 12 Tự luận · 50 Flashcards · 38 ảnh',
    description: 'Chuyên khảo phòng ngừa và xử trí biến chứng chất làm đầy mô mềm: tắc mạch, mù mắt, hoại tử da, biofilm, u hạt muộn, hiệu ứng Tyndall và phác đồ hyaluronidase khẩn cấp.',
    highlights: [
      '12 chương phân tích chi tiết cơ chế, dấu hiệu sớm và phác đồ xử trí từng biến chứng',
      '60 câu MCQ tình huống xử trí tai biến & 18 câu Spot Test hình ảnh gốc',
      '37 Slide bài giảng, 12 câu Tự luận/Case Rubric 10đ và 50 Flashcards'
    ],
    keywords: 'filler complications jani van loghem bien chung chat lam day tac mach hyaluronidase',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 32
  },
  {
    slug: 'decision-making-aesthetic-wong',
    category_slug: 'tham-my-noi-khoa',
    title: 'Ra quyết định trong Thực hành Thẩm mỹ (Vincent Wong)',
    short_title: 'Ra quyết định Thẩm mỹ (Wong)',
    subtitle: 'Decision Making in Aesthetic Practice: The Right Procedures for the Right Patients',
    badge: 'Thẩm mỹ · Thực hành',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '11 chương · 37 slide · 55 MCQ · 18 Spot Test · 12 Tự luận · 52 Flashcards · 108 ảnh',
    description: 'Hướng dẫn đánh giá khuôn mặt toàn diện, lựa chọn đúng thủ thuật cho từng nhóm bệnh nhân, thiết lập kỳ vọng thực tế và phối hợp liệu trình an toàn trong thực hành thẩm mỹ.',
    highlights: [
      '11 chương tư duy lâm sàng từ đánh giá tỷ lệ khuôn mặt đến lập phác đồ cá thể hóa',
      '55 câu MCQ tình huống tư vấn & chọn chỉ định + 18 câu Spot Test OSCE',
      '37 Slide bài giảng, 12 câu Tự luận/Case Rubric 10đ và 52 Flashcards'
    ],
    keywords: 'decision making aesthetic practice vincent wong tham my noi khoa tu van chi dinh',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 33
  },
  {
    slug: 'lasers-lights-energy-tanzi',
    category_slug: 'tham-my-noi-khoa',
    title: 'Laser, Ánh sáng & Thiết bị Năng lượng (Elizabeth L. Tanzi)',
    short_title: 'Laser & Thiết bị Năng lượng (Tanzi)',
    subtitle: 'Lasers, Lights, and Energy Devices (5e) — Cập nhật công nghệ & an toàn laser',
    badge: 'Thẩm mỹ · Laser & EBD',
    accent: '#b45309',
    level: 'sau-dai-hoc',
    stats: '7 chương · 15 slide · 48 MCQ · 16 Spot Test · 10 Tự luận · 40 Flashcards · 122 ảnh',
    description: 'Giáo trình chuẩn về laser mạch máu, sắc tố, xóa xăm pico-giây, triệt lông, IPL, laser vi điểm xâm lấn/không xâm lấn, RF vi điểm, MFU nâng cơ, PDT và phòng ngừa tai biến.',
    highlights: [
      '7 chuyên đề trọng tâm kèm bảng thông số sắc thể đích và làm mát biểu bì',
      '48 câu MCQ chọn bước sóng/thông số an toàn & 16 câu Spot Test hình ảnh gốc',
      '15 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 40 Flashcards Anh–Việt'
    ],
    keywords: 'lasers lights energy devices elizabeth tanzi ebd pdl pico rf hifu pdt',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 34
  },
  {
    slug: 'cosmetic-skin-of-color-alexis',
    category_slug: 'tham-my-noi-khoa',
    title: 'Thủ thuật Thẩm mỹ trên Da sẫm màu (Andrew F. Alexis)',
    short_title: 'Thẩm mỹ Da sẫm màu (Alexis)',
    subtitle: 'Cosmetic Procedures in Skin of Color — An toàn trên Fitzpatrick IV–VI & Da châu Á',
    badge: 'Thẩm mỹ · Da sẫm màu',
    accent: '#9a3412',
    level: 'chuyen-sau',
    stats: '14 chương · 32 slide · 56 MCQ · 18 Spot Test · 14 Tự luận · 52 Flashcards · 72 ảnh',
    description: 'Chuyên khảo thiết yếu về đặc điểm sinh học làn da giàu sắc tố, điều chỉnh thông số peel, laser, thiết bị năng lượng, tiêm botox/filler và xử trí PIH, sẹo lồi trên da sẫm màu.',
    highlights: [
      '14 chương chuyên sâu giúp giảm thiểu tối đa rủi ro PIH, mất sắc tố và sẹo lồi',
      '56 câu MCQ lâm sàng trên làn da Fitzpatrick III–VI & 18 câu Spot Test OSCE',
      '32 Slide bài giảng, 14 câu Tự luận Rubric 10đ và 52 Flashcards Anh–Việt'
    ],
    keywords: 'cosmetic procedures skin of color andrew alexis da sam mau da chau a pih seo loi',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 35
  },
  {
    slug: 'textbook-cosmetic-dermatology-baran',
    category_slug: 'tham-my-noi-khoa',
    title: 'Giáo trình Da liễu Thẩm mỹ (Robert Baran & Howard I. Maibach)',
    short_title: 'Da liễu Thẩm mỹ (Baran & Maibach)',
    subtitle: 'Textbook of Cosmetic Dermatology — Hàng rào da, dược mỹ phẩm & thủ thuật',
    badge: 'Thẩm mỹ · Baran & Maibach',
    accent: '#6d28d9',
    level: 'chuyen-sau',
    stats: '6 chương · 9 slide · 48 MCQ · 16 Spot Test · 10 Tự luận · 40 Flashcards · 264 ảnh',
    description: 'Kinh điển về sinh lý hàng rào da, TEWL, dược mỹ phẩm (AHA/BHA/PHA, retinoid, vitamin C), chống nắng UVA/UVB/HEV, thẩm mỹ móng – tóc, dị ứng mỹ phẩm và peel/laser.',
    highlights: [
      '6 chuyên đề cốt lõi về khoa học hàng rào da, hoạt chất chống lão hóa và chống nắng',
      '48 câu MCQ lâm sàng về dược mỹ phẩm, dị ứng tiếp xúc & thủ thuật + 16 Spot Test',
      '9 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 40 Flashcards Anh–Việt'
    ],
    keywords: 'textbook cosmetic dermatology baran maibach duoc my pham tewl chong nang peel',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 36
  },
  {
    slug: 'stem-cell-dermatology-ashique',
    category_slug: 'tham-my-noi-khoa',
    title: 'Liệu pháp Tế bào gốc trong Bệnh lý Da liễu (Ashique & Dey)',
    short_title: 'Tế bào gốc Da liễu (Ashique)',
    subtitle: 'Stem Cell Therapy in Dermatological Disorders — Y học tái tạo & ứng dụng lâm sàng',
    badge: 'NCKH · Tế bào gốc',
    accent: '#2563eb',
    level: 'chuyen-sau',
    stats: '13 chương · 40 slide · 52 MCQ · 10 Spot Test · 13 Tự luận · 52 Flashcards · 11 ảnh',
    description: 'Tổng quan chuyên sâu về tế bào gốc trung mô (MSC), tế bào gốc biểu bì/nang tóc, exosome và ứng dụng trong lành thương mạn tính, bạch biến, rụng tóc, sẹo và trẻ hóa da.',
    highlights: [
      '13 chương kết nối sinh học tế bào gốc với nghiên cứu chuyển dịch và thử nghiệm lâm sàng',
      '52 câu MCQ cơ chế & ứng dụng + 11 câu Spot Test hình ảnh minh họa',
      '40 Slide bài giảng, 13 câu Tự luận Rubric 10đ và 52 Flashcards'
    ],
    keywords: 'stem cell therapy dermatology ashique dey te bao goc exosome y hoc tai tao nckh',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 37
  },

  // === 12 APP MỚI TỪ BỘ SÁCH DỊCH RA LÒ ===
  {
    slug: 'craniotomy-atlas-raabe',
    category_slug: 'ngoai-than-kinh',
    title: 'Atlas Phẫu thuật Mở sọ (Thieme — Andreas Raabe)',
    short_title: 'Atlas Mở sọ (Thieme)',
    subtitle: 'The Craniotomy Atlas — Tư thế, đường rạch da, bộc lộ xương & bảo tồn mạch thần kinh',
    badge: 'Ngoại Thần kinh · Thieme',
    accent: '#1e3a8a',
    level: 'chuyen-sau',
    stats: '10 chương · 21 slide · 50 MCQ · 14 Spot Test · 10 Tự luận · 44 Flashcards · 449 ảnh',
    description: 'Atlas thực hành phẫu thuật mở sọ kinh điển của Thieme: nguyên tắc tư thế đầu, đường mở pterional, trán–thái dương, dưới chẩm, đường giữa và xử trí biến chứng xoang tĩnh mạch.',
    highlights: [
      '10 chương kỹ thuật mở sọ kèm 40 hình ảnh giải phẫu – phẫu thuật Thieme phóng to',
      '50 câu MCQ chuẩn Sau đại học cân bằng đáp án & 14 ca Spot Test OSCE ẩn chú thích',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 44 Flashcards Anh–Việt'
    ],
    keywords: 'thieme craniotomy atlas raabe ngoai than kinh mo so pterional duoi cham',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 38
  },
  {
    slug: 'handbook-drugs-intensive-care-paw',
    category_slug: 'hoi-suc-tich-cuc',
    title: 'Sổ tay Thuốc Hồi sức Tích cực A–Z (Paw 7e — 2025)',
    short_title: 'Thuốc Hồi sức A–Z (Paw 7e)',
    subtitle: 'Handbook of Drugs in Intensive Care: An A–Z Guide, 7th ed. (2025)',
    badge: 'Hồi sức · Thuốc A–Z 2025',
    accent: '#b91c1c',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 50 MCQ · 12 Spot Test · 10 Tự luận · 44 Flashcards · 15 ảnh',
    description: 'Tra cứu nhanh thuốc hồi sức tích cực cập nhật 2025: vận mạch, an thần – giảm đau, kháng sinh ICU, chống đông, điều chỉnh liều suy thận/CRRT và tương kỵ đường truyền.',
    highlights: [
      '10 chuyên đề thuốc ICU A–Z kèm bảng pha truyền và hiệu chỉnh liều CRRT/ECMO',
      '50 câu MCQ tình huống hồi sức cân bằng đáp án & 12 ca Spot Test bảng/lưu đồ',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 44 Flashcards Anh–Việt'
    ],
    keywords: 'handbook drugs intensive care paw 7e 2025 hoi suc tich cuc icu van mach crrt',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 39
  },
  {
    slug: 'case-studies-emergency-medicine',
    category_slug: 'cap-cuu',
    title: 'Ca lâm sàng Cấp cứu (Rebecca Jeanmonod & Michelle Tomassi)',
    short_title: 'Ca lâm sàng Cấp cứu (Jeanmonod)',
    subtitle: 'Case Studies in Emergency Medicine — Chẩn đoán & xử trí tình huống cấp cứu thực chiến',
    badge: 'Cấp cứu · Ca lâm sàng',
    accent: '#dc2626',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 48 MCQ · 14 Spot Test · 10 Tự luận · 44 Flashcards · 61 ảnh',
    description: 'Hệ thống ca lâm sàng cấp cứu đa chuyên khoa: đau ngực cấp, khó thở, sốc nhiễm khuẩn, chấn thương sọ não, cấp cứu sản – nhi và ngộ độc cấp.',
    highlights: [
      '10 chuyên đề ca bệnh cấp cứu kèm 40 hình ảnh ECG, X-quang, CT và siêu âm gốc',
      '48 câu MCQ lâm sàng cân bằng đáp án & 14 ca Spot Test OSCE ẩn chú thích',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 44 Flashcards Anh–Việt'
    ],
    keywords: 'case studies emergency medicine jeanmonod tomassi cap cuu ca lam sang ecg ct',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 40
  },
  {
    slug: 'cutaneous-excisions-repairs-lee',
    category_slug: 'ngoai-tong-quat',
    title: 'Atlas Màu Phẫu thuật Cắt bỏ & Tạo hình Da (Ken K. Lee & Neil Swanson)',
    short_title: 'Phẫu thuật & Tạo hình Da (Lee)',
    subtitle: 'Color Atlas of Cutaneous Excisions and Repairs — Đường rạch, vạt da & ghép da',
    badge: 'Da liễu · Phẫu thuật da',
    accent: '#0d7377',
    level: 'chuyen-sau',
    stats: '10 chương · 20 slide · 49 MCQ · 15 Spot Test · 10 Tự luận · 43 Flashcards · 142 ảnh',
    description: 'Atlas màu hướng dẫn từng bước phẫu thuật cắt bỏ tổn thương da và tạo hình đóng khuyết hổng: đường căng da RSTL, đóng trực tiếp, vạt trượt, vạt xoay, vạt chuyển vị và ghép da.',
    highlights: [
      '10 chương kỹ thuật phẫu thuật da kèm 40 ảnh minh họa phẫu thuật thực tế phóng to',
      '49 câu MCQ ngoại khoa da liễu cân bằng đáp án & 15 ca Spot Test OSCE ẩn chú thích',
      '20 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 43 Flashcards Anh–Việt'
    ],
    keywords: 'cutaneous excisions repairs ken lee neil swanson phau thuat da vat da rstl',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 41
  },
  {
    slug: 'chemical-peels-deprez',
    category_slug: 'tham-my-noi-khoa',
    title: 'Giáo trình Peel Da Hóa học: Nông, Trung bình & Sâu (Philippe Deprez)',
    short_title: 'Peel Da Hóa học (Deprez)',
    subtitle: 'Textbook of Chemical Peels: Superficial, Medium and Deep Peels in Cosmetic Practice',
    badge: 'Thẩm mỹ · Chemical Peels',
    accent: '#6d28d9',
    level: 'chuyen-sau',
    stats: '9 chương · 19 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 41 Flashcards · 484 ảnh',
    description: 'Kinh điển về thay da sinh học (peel hóa học): AHA, BHA, Jessner, TCA 15–50%, phenol, chuẩn bị da trước peel, điểm dừng lâm sàng (frosting) và xử trí tăng sắc tố sau viêm.',
    highlights: [
      '9 chương chuyên sâu từ peel nông đến trung bình/sâu kèm 40 ảnh lâm sàng gốc',
      '48 câu MCQ chọn nồng độ, trung hòa & xử trí tai biến + 15 ca Spot Test OSCE',
      '19 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 41 Flashcards Anh–Việt'
    ],
    keywords: 'chemical peels philippe deprez peel da hoa hoc tca aha bha jessner phenol frosting',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 42
  },
  {
    slug: 'cosmetics-in-dermatology-draelos',
    category_slug: 'tham-my-noi-khoa',
    title: 'Mỹ phẩm & Dược mỹ phẩm trong Da liễu (Zoe Diana Draelos)',
    short_title: 'Mỹ phẩm Da liễu (Draelos)',
    subtitle: 'Cosmetics in Dermatology: A Problem-Based Approach — Thành phần, bào chế & tư vấn da bệnh lý',
    badge: 'Thẩm mỹ · Dược mỹ phẩm',
    accent: '#9333ea',
    level: 'sau-dai-hoc',
    stats: '10 chương · 20 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 40 Flashcards · 238 ảnh',
    description: 'Tiếp cận theo vấn đề về mỹ phẩm và dược mỹ phẩm trong da liễu: làm sạch, dưỡng ẩm, chống nắng, trang điểm che khuyết điểm, sản phẩm cho da mụn, rosacea, da nhạy cảm và dị ứng mỹ phẩm.',
    highlights: [
      '10 chương ứng dụng dược mỹ phẩm trên từng tình trạng da kèm 40 hình ảnh minh họa',
      '48 câu MCQ tư vấn sản phẩm & xử trí kích ứng + 15 ca Spot Test OSCE ẩn chú thích',
      '20 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 40 Flashcards Anh–Việt'
    ],
    keywords: 'cosmetics dermatology zoe draelos duoc my pham duong am chong nang da nhay cam',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 43
  },
  {
    slug: 'art-science-filler-injection-hong',
    category_slug: 'tham-my-noi-khoa',
    title: 'Nghệ thuật & Khoa học Tiêm Filler theo Giải phẫu & Kỹ thuật Kẹp (Giwoong Hong)',
    short_title: 'Tiêm Filler Kỹ thuật Kẹp (Hong)',
    subtitle: 'The Art and Science of Filler Injection: Based on Clinical Anatomy and the Pinch Technique',
    badge: 'Thẩm mỹ · Filler Pinch Tech',
    accent: '#0369a1',
    level: 'chuyen-sau',
    stats: '10 chương · 21 slide · 48 MCQ · 14 Spot Test · 10 Tự luận · 42 Flashcards · 261 ảnh',
    description: 'Hướng dẫn tiêm chất làm đầy dựa trên giải phẫu phân lớp khuôn mặt và kỹ thuật kẹp da (Pinch Technique): vùng trán, thái dương, rãnh lệ, gò má, rãnh mũi má, môi và cằm.',
    highlights: [
      '10 chương kỹ thuật kẹp & giải phẫu mạch máu nguy hiểm kèm 40 ảnh giải phẫu – tiêm thật',
      '48 câu MCQ định lớp tiêm & phòng tránh tắc mạch + 14 ca Spot Test OSCE',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 42 Flashcards Anh–Việt'
    ],
    keywords: 'art science filler injection giwoong hong pinch technique ky thuat kep giai phau',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 44
  },
  {
    slug: 'illustrated-manual-injectable-fillers-sadick',
    category_slug: 'tham-my-noi-khoa',
    title: 'Cẩm nang Minh họa Tiêm Chất làm đầy (Neil S. Sadick)',
    short_title: 'Cẩm nang Tiêm Filler (Sadick)',
    subtitle: 'Illustrated Manual of Injectable Fillers — Chọn vật liệu, độ sâu tiêm & phối hợp liệu trình',
    badge: 'Thẩm mỹ · Injectable Fillers',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 48 MCQ · 13 Spot Test · 10 Tự luận · 42 Flashcards · 33 ảnh',
    description: 'Cẩm nang trực quan về các dòng chất làm đầy (HA, CaHA, PLLA, PMMA), đánh giá lão hóa thể tích, kỹ thuật kim nhọn/cannula và xử trí biến chứng thường gặp.',
    highlights: [
      '10 chương thực hành tiêm chất làm đầy kèm 35 hình ảnh minh họa lâm sàng',
      '48 câu MCQ chọn filler, kim/cannula & xử trí tai biến + 13 ca Spot Test OSCE',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 42 Flashcards Anh–Việt'
    ],
    keywords: 'illustrated manual injectable fillers neil sadick ha caha plla cannula',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 45
  },
  {
    slug: 'disorders-fat-cellulite-goldberg',
    category_slug: 'tham-my-noi-khoa',
    title: 'Rối loạn Mô mỡ & Cellulite: Chẩn đoán & Điều trị (David J. Goldberg)',
    short_title: 'Mô mỡ & Cellulite (Goldberg)',
    subtitle: 'Disorders of Fat and Cellulite: Advances in Diagnosis and Treatment',
    badge: 'Thẩm mỹ · Mô mỡ & Cellulite',
    accent: '#be185d',
    level: 'chuyen-sau',
    stats: '10 chương · 21 slide · 48 MCQ · 14 Spot Test · 10 Tự luận · 42 Flashcards · 109 ảnh',
    description: 'Chuyên khảo về sinh lý mô mỡ dưới da, phân độ cellulite, hủy mỡ lạnh (cryolipolysis), sóng siêu âm/RF, tiêm tan mỡ, cắt vách xơ (subcision) và tạo hình cơ thể không xâm lấn.',
    highlights: [
      '10 chương cơ chế & công nghệ điều trị mô mỡ – cellulite kèm 40 ảnh lâm sàng',
      '48 câu MCQ chọn công nghệ & phòng ngừa biến chứng + 14 ca Spot Test OSCE',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 42 Flashcards Anh–Việt'
    ],
    keywords: 'disorders fat cellulite david goldberg huy mo lanh cryolipolysis subcision rf',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 46
  },
  {
    slug: 'regenerative-medicine-aesthetic-khan',
    category_slug: 'tham-my-noi-khoa',
    title: 'Y học Tái tạo trong Thẩm mỹ: Tế bào gốc, SVF, PRP & PRF (Aamer Khan)',
    short_title: 'Y học Tái tạo Thẩm mỹ (Khan)',
    subtitle: 'Regenerative Medicine in Aesthetic Treatments: Stem Cells, SVF, PRP & PRF',
    badge: 'Thẩm mỹ · PRP & Tái tạo',
    accent: '#0f766e',
    level: 'chuyen-sau',
    stats: '10 chương · 21 slide · 50 MCQ · 14 Spot Test · 10 Tự luận · 44 Flashcards · 197 ảnh',
    description: 'Ứng dụng y học tái tạo trong thẩm mỹ: huyết tương giàu tiểu cầu (PRP), fibrin giàu tiểu cầu (PRF), phân đoạn mạch máu mô đệm (SVF), ghép mỡ tự thân và phục hồi nang tóc – sẹo.',
    highlights: [
      '10 chương quy trình tách chiết PRP/PRF/SVF & chỉ định lâm sàng kèm 40 ảnh gốc',
      '50 câu MCQ cơ chế sinh học & kỹ thuật thực hành + 14 ca Spot Test OSCE',
      '21 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 44 Flashcards Anh–Việt'
    ],
    keywords: 'regenerative medicine aesthetic aamer khan prp prf svf ghep mo te bao goc',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 47
  },
  {
    slug: 'stem-cell-therapeutics-madan',
    category_slug: 'tham-my-noi-khoa',
    title: 'Liệu pháp Tế bào gốc Toàn diện (Madan, Ashique & Arora)',
    short_title: 'Liệu pháp Tế bào gốc (Madan)',
    subtitle: 'Stem Cell Therapeutics — Sinh học tế bào gốc, kỹ thuật mô & ứng dụng lâm sàng chuyển dịch',
    badge: 'NCKH · Tế bào gốc',
    accent: '#2563eb',
    level: 'chuyen-sau',
    stats: '11 chương · 20 slide · 49 MCQ · 14 Spot Test · 10 Tự luận · 44 Flashcards · 43 ảnh',
    description: 'Tổng quan chuyên sâu về tế bào gốc phôi, iPSC, tế bào gốc trung mô (MSC), exosome, vật liệu sinh học scaffold và ứng dụng điều trị bệnh lý tim mạch, thần kinh, miễn dịch & da liễu.',
    highlights: [
      '11 chương kết nối sinh học phân tử tế bào gốc với thử nghiệm lâm sàng kèm 40 ảnh',
      '49 câu MCQ cơ chế, biệt hóa & an toàn sinh học + 14 ca Spot Test OSCE',
      '20 Slide bài giảng, 10 câu Tự luận Rubric 10đ và 44 Flashcards Anh–Việt'
    ],
    keywords: 'stem cell therapeutics ayush madan ashique arora ipsc msc exosome y hoc tai tao',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 48
  },
  {
    slug: 'medical-english-gross-baumgart',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Y khoa Lâm sàng (Peter Gross & Daniel C. Baumgart)',
    short_title: 'Tiếng Anh Y khoa (Gross)',
    subtitle: 'Medical English — Giao tiếp bệnh sử, thăm khám lâm sàng & thuật ngữ chuyên ngành',
    badge: 'Tiếng Anh Y khoa',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '10 chương · 21 slide · 50 MCQ · 0 Spot Test · 10 Tự luận · 45 Flashcards · 0 ảnh',
    description: 'Giáo trình thực hành tiếng Anh y khoa cho bác sĩ và sinh viên y: hỏi bệnh sử hệ thống, giải thích chẩn đoán – xét nghiệm cho bệnh nhân, trình bày ca bệnh và viết tóm tắt lâm sàng.',
    highlights: [
      '10 chuyên đề giao tiếp lâm sàng song ngữ Anh–Việt bám sát thực hành bệnh viện',
      '50 câu MCQ cấu trúc câu, thuật ngữ & tình huống giao tiếp chuẩn y khoa',
      '21 Slide bài giảng, 10 bài viết/tình huống Rubric 10đ và 45 Flashcards Anh–Việt'
    ],
    keywords: 'medical english peter gross baumgart tieng anh y khoa lam sang hoi benh su',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 49
  },
  {
    slug: 'mcminn-head-neck-anatomy',
    category_slug: 'giai-phau-hoc',
    title: 'Atlas Màu Giải phẫu Đầu & Cổ (McMinn — Logan & Reynolds)',
    short_title: 'Atlas Đầu & Cổ (McMinn)',
    subtitle: "McMinn's Color Atlas of Head and Neck Anatomy — Phẫu tích xác thật, hốc sọ & 12 dây sọ",
    badge: 'Giải phẫu · McMinn Atlas',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '11 chương · 24 slide · 50 MCQ · 15 Spot Test · 11 Tự luận · 46 Flashcards · 317 ảnh',
    description: 'Atlas màu giải phẫu đầu cổ kinh điển của McMinn dựa trên ảnh phẫu tích xác thật: xương sọ, hố chân bướm khẩu cái, tam giác cổ, tuyến giáp, xoang hang, 12 đôi dây thần kinh sọ và gây tê nha khoa.',
    highlights: [
      '11 chương giải phẫu định khu đầu – cổ kèm ảnh phẫu tích thật & bảng đối chiếu lâm sàng',
      '50 câu MCQ chuẩn Sau đại học cân bằng đáp án & 15 ca Spot Test OSCE ẩn chú thích',
      '24 Slide bài giảng, 11 câu Tự luận Rubric 10đ và 46 Flashcards Anh–Việt'
    ],
    keywords: 'mcminn color atlas head neck anatomy giai phau dau co 12 day so tam giac co',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 50
  },
  {
    slug: 'netter-head-neck-anatomy-norton',
    category_slug: 'giai-phau-hoc',
    title: 'Giải phẫu Đầu & Cổ Netter (Ấn bản 3 — Neil S. Norton)',
    short_title: 'Giải phẫu Đầu & Cổ (Netter 3e)',
    subtitle: "Netter's Head and Neck Anatomy for Dentistry, 3rd Edition",
    badge: 'Giải phẫu · Netter 3e',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '11 chương · 24 slide · 51 MCQ · 14 Spot Test · 11 Tự luận · 46 Flashcards · 1071 ảnh',
    description: 'Giáo trình Giải phẫu Đầu & Cổ Netter 3e: hộp sọ, cổ, hố thái dương – dưới thái dương, khớp thái dương hàm (TMJ), ổ mắt, mũi – xoang, khoang miệng, hầu – thanh quản và 12 dây thần kinh sọ.',
    highlights: [
      '11 chương minh họa Netter trực quan kèm 40 hình giải phẫu màu độ nét cao',
      '51 câu MCQ lâm sàng cân bằng đáp án & 14 ca Spot Test OSCE ẩn chú thích',
      '24 Slide bài giảng, 11 câu Tự luận Rubric 10đ và 46 Flashcards Anh–Việt'
    ],
    keywords: 'netter head neck anatomy norton 3e giai phau dau co tmj xoang hang day so',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 51
  },
  {
    slug: 'netter-atlas-human-anatomy',
    category_slug: 'giai-phau-hoc',
    title: 'Atlas Giải phẫu Người (Frank H. Netter)',
    short_title: 'Atlas Giải phẫu (Netter)',
    subtitle: 'Atlas of Human Anatomy — Đầu cổ, Thân mình, Ngực, Bụng, Chậu hông & Tứ chi',
    badge: 'Giải phẫu · Netter Atlas',
    accent: '#0f766e',
    level: 'co-ban',
    stats: '11 chương · 23 slide · 50 MCQ · 14 Spot Test · 11 Tự luận · 46 Flashcards · 603 ảnh',
    description: 'Đại atlas giải phẫu người kinh điển của Frank H. Netter bao quát toàn bộ 7 vùng cơ thể: Đầu & Cổ, Lưng & Tủy sống, Ngực, Bụng, Chậu & Đáy chậu, Chi trên và Chi dưới.',
    highlights: [
      '11 chương giải phẫu toàn thân kèm 40 hình vẽ Netter kinh điển phóng to',
      '50 câu MCQ giải phẫu lâm sàng cân bằng đáp án & 14 ca Spot Test OSCE',
      '23 Slide bài giảng, 11 câu Tự luận Rubric 10đ và 46 Flashcards Anh–Việt'
    ],
    keywords: 'netter atlas human anatomy giai phau nguoi dau co nguc bung chi tren chi duoi',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 52
  },
  {
    slug: 'botulinum-toxin-facial-harmony-flavio',
    category_slug: 'tham-my-noi-khoa',
    title: 'Botulinum Toxin cho Hài hòa Khuôn mặt (Altamiro Flávio)',
    short_title: 'Botox Hài hòa Mặt (Flávio)',
    subtitle: 'Botulinum Toxin for Facial Harmony — Cơ chế, điểm tiêm, liều lượng & cân bằng cơ mặt',
    badge: 'Thẩm mỹ · Botulinum Toxin',
    accent: '#6d28d9',
    level: 'sau-dai-hoc',
    stats: '11 chương · 24 slide · 49 MCQ · 14 Spot Test · 11 Tự luận · 45 Flashcards · 237 ảnh',
    description: 'Hướng dẫn ứng dụng Botulinum Toxin để tạo hài hòa khuôn mặt: giải phẫu cơ bám da mặt, liều chuẩn theo từng vùng, chỉnh bất đối xứng, cười hở lợi, phì đại cơ cắn và xử trí biến chứng.',
    highlights: [
      '11 chương lâm sàng kèm 40 hình minh họa điểm tiêm & giải phẫu cơ mặt',
      '49 câu MCQ cân bằng đáp án & 14 ca Spot Test OSCE ẩn chú thích gốc',
      '24 Slide bài giảng, 11 câu Tự luận Rubric 10đ và 45 Flashcards Anh–Việt'
    ],
    keywords: 'botulinum toxin facial harmony altamiro flavio botox hai hoa khuon mat co can cuoi ho loi',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 53
  },

  // === 3 APP DỰNG TỪ OCR SÁCH SCAN ===
  {
    slug: 'test-your-vocabulary-medicine-collin',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Luyện Từ vựng Tiếng Anh Y khoa (Peter Collin)',
    short_title: 'Từ vựng Y khoa (Peter Collin)',
    subtitle: 'Test Your Vocabulary for Medicine — Gốc từ Hy Lạp/Latin, chuyên khoa & giao tiếp bệnh viện',
    badge: 'Tiếng Anh Bác sĩ · Từ vựng Y khoa',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '11 chương · 23 slide · 50 MCQ · 14 Spot Test · 11 Tự luận · 48 Flashcards · 35 ảnh',
    description: 'Sách bài tập từ vựng tiếng Anh chuyên ngành Y khoa của Peter Collin (OCR & hệ thống hóa song ngữ Anh–Việt): tiền tố/hậu tố, giải phẫu, triệu chứng, khoa phòng, dụng cụ, thuốc và giao tiếp bệnh nhân.',
    highlights: [
      '11 chuyên đề luyện từ vựng y khoa song ngữ Anh–Việt bám sát bài tập gốc',
      '50 câu MCQ phân biệt thuật ngữ – cụm từ chuẩn & 14 ca Spot Test trang bài tập',
      '23 Slide bài giảng, 11 bài Tự luận Rubric 10đ và 48 Flashcards Anh–Việt'
    ],
    keywords: 'test your vocabulary medicine peter collin tieng anh bac si av chuyen nganh y khoa',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 54
  },
  {
    slug: 'illustrated-anatomy-head-neck-fehrenbach',
    category_slug: 'giai-phau-hoc',
    title: 'Giải phẫu Minh họa Đầu & Cổ (Margaret J. Fehrenbach)',
    short_title: 'Giải phẫu Đầu & Cổ (Fehrenbach)',
    subtitle: 'Illustrated Anatomy of the Head and Neck — Giải phẫu bề mặt, xương, cơ, mạch máu & thần kinh V/VII',
    badge: 'Giải phẫu · Fehrenbach',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '12 chương · 25 slide · 51 MCQ · 15 Spot Test · 12 Tự luận · 48 Flashcards · 290 ảnh',
    description: 'Giáo trình giải phẫu đầu cổ trực quan của Margaret J. Fehrenbach: vùng mặt, xương sọ, khớp thái dương hàm, tuyến nước bọt, dây thần kinh sọ, mạch máu, hạch bạch huyết và khoang cổ sâu.',
    highlights: [
      '12 chương giải phẫu đầu cổ chi tiết kèm 40 hình minh họa độ nét cao',
      '51 câu MCQ giải phẫu – gây tê vùng mặt & 15 ca Spot Test OSCE ẩn chú thích',
      '25 Slide bài giảng, 12 câu Tự luận Rubric 10đ và 48 Flashcards Anh–Việt'
    ],
    keywords: 'illustrated anatomy head neck fehrenbach giai phau dau co day v day vii tuyen nuoc bot',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 55
  },
  {
    slug: 'sobotta-head-neck-neuroanatomy-16e',
    category_slug: 'giai-phau-hoc',
    title: 'Atlas Sobotta: Đầu, Cổ & Giải phẫu Thần kinh (Ấn bản 16)',
    short_title: 'Atlas Sobotta 16e (Đầu & Cổ)',
    subtitle: 'Sobotta Atlas of Anatomy: Head, Neck and Neuroanatomy, 16th Edition',
    badge: 'Giải phẫu · Sobotta 16e',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '12 chương · 25 slide · 50 MCQ · 15 Spot Test · 11 Tự luận · 48 Flashcards · 901 ảnh',
    description: 'Đại atlas Sobotta ấn bản 16 về Đầu, Cổ & Giải phẫu Thần kinh: xương sọ, mặt, hốc mũi – miệng – hầu – thanh quản, ổ mắt – tai, não bộ, thân não, đường dẫn truyền và 12 dây sọ.',
    highlights: [
      '12 chương bao quát Giải phẫu Đầu Cổ & Thần kinh học kèm 40 bản vẽ Sobotta',
      '50 câu MCQ định khu thần kinh – mạch máu & 15 ca Spot Test OSCE ẩn chú thích',
      '25 Slide bài giảng, 11 câu Tự luận Rubric 10đ và 48 Flashcards Anh–Việt'
    ],
    keywords: 'sobotta 16e head neck neuroanatomy giai phau than kinh dau co nao bo day so',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 56
  },
  {
    slug: 'cosmetic-injectables-sarkar',
    category_slug: 'tham-my-noi-khoa',
    title: 'Thực hành Tiêm Thẩm mỹ: Filler & Botulinum Toxin (Sarkar & Nair)',
    short_title: 'Tiêm Thẩm mỹ (Sarkar & Nair)',
    subtitle: 'Cosmetic Injectables in Practice: Dermal Fillers and Botulinum Toxin — Giải phẫu, kỹ thuật & biến chứng',
    badge: 'Thẩm mỹ · Filler & Botulinum Toxin',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '12 chương · 25 slide · 48 MCQ · 18 Spot Test · 12 Tự luận · 36 Flashcards · 275 ảnh',
    description: 'Hướng dẫn thực hành tiêm thẩm mỹ toàn diện từ nhóm tác giả Rashmi Sarkar & Vivek Nair: phân loại – lưu biến học chất làm đầy, giải phẫu vùng nguy hiểm, tiêm vùng thái dương – má – rãnh lệ – môi – mũi – bàn tay, độc tố Botulinum theo từng vùng và xử trí biến chứng tắc mạch.',
    highlights: [
      '12 chương lâm sàng chuyên sâu (603.406 ký tự sạch) kèm 275 hình minh họa giải phẫu & kỹ thuật tiêm',
      '48 câu MCQ cân bằng đáp án & 18 ca Spot Test OSCE ẩn chú thích gốc',
      '25 Slide bài giảng, 12 câu Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'cosmetic injectables sarkar vivek nair dermal fillers botulinum toxin tiem tham my filler botox bien chung',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 57
  },
  {
    slug: 'acne-scars-tosti',
    category_slug: 'da-lieu',
    title: 'Phân loại & Điều trị Sẹo Mụn (Tosti & De Padova)',
    short_title: 'Sẹo Mụn (Tosti)',
    subtitle: 'Acne Scars: Classification and Treatment — Lăn kim, cắt đáy, TCA CROSS, laser & tái tạo',
    badge: 'Da liễu · Sẹo mụn',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '10 chương · 20 slide · 40 MCQ · 14 Spot Test · 10 Tự luận · 32 Flashcards · 87 ảnh',
    description: 'Giáo trình chuyên sâu phân loại sẹo mụn (ice-pick, boxcar, rolling, sẹo lồi) và phối hợp điều trị đa mô thức: cắt đáy sẹo, TCA CROSS, lăn kim, laser vi điểm, RF và chất làm đầy.',
    highlights: [
      '10 chương hệ thống hóa phân loại & phác đồ phối hợp từng loại sẹo mụn',
      '40 câu MCQ cân bằng & 14 ca Spot Test hình ảnh lâm sàng ẩn chú thích',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 32 Flashcards Anh–Việt'
    ],
    keywords: 'acne scars classification treatment tosti de padova seo mun cat day tca cross lan kim laser',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 58
  },
  {
    slug: 'atlas-genital-dermoscopy-micali',
    category_slug: 'da-lieu',
    title: 'Atlas Soi da Vùng Sinh dục (Micali & Lacarrubba)',
    short_title: 'Dermoscopy Sinh dục (Micali)',
    subtitle: 'Atlas of Genital Dermoscopy — Nhiễm trùng STI, tổn thương sắc tố & tiền ung thư sinh dục',
    badge: 'STI · Genital Dermoscopy',
    accent: '#be123c',
    level: 'sau-dai-hoc',
    stats: '10 chương · 20 slide · 40 MCQ · 14 Spot Test · 10 Tự luận · 32 Flashcards · 190 ảnh',
    description: 'Atlas soi da (dermoscopy) chuyên biệt cho bệnh lý vùng sinh dục: sùi mào gà, giang mai, molluscum, lichen sclerosus, Zoon balanitis, tiền ung thư và u hắc tố.',
    highlights: [
      '10 chương chẩn đoán hình ảnh soi da vùng sinh dục nam & nữ',
      '40 câu MCQ lâm sàng & 14 ca Spot Test dermoscopy chuẩn xác',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 32 Flashcards Anh–Việt'
    ],
    keywords: 'atlas genital dermoscopy micali lacarrubba soi da sinh duc sti sui mao ga lichen sclerosus',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 59
  },
  {
    slug: 'dermoscopy-essentials-soyer',
    category_slug: 'da-lieu',
    title: 'Soi da Cốt lõi — Dermoscopy: The Essentials (Soyer)',
    short_title: 'Dermoscopy Cốt lõi (Soyer)',
    subtitle: 'Dermoscopy: The Essentials — Quy tắc 2 bước, u hắc tố, BCC, SCC & da liễu tổng quát',
    badge: 'Da liễu · Dermoscopy',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '10 chương · 20 slide · 40 MCQ · 14 Spot Test · 10 Tự luận · 32 Flashcards · 371 ảnh',
    description: 'Giáo trình kinh điển về soi da (dermoscopy) của H. Peter Soyer: thuật toán 2 bước, cấu trúc mạch máu, melanoma, ung thư biểu mô tế bào đáy/gai, dày sừng ánh sáng và bệnh da viêm.',
    highlights: [
      '10 chương nền tảng đến nâng cao về phân tích hình ảnh dermoscopy',
      '40 câu MCQ chuẩn mực & 14 ca Spot Test soi da phân biệt lành – ác',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 32 Flashcards Anh–Việt'
    ],
    keywords: 'dermoscopy essentials soyer soi da melanoma bcc scc thuat toan 2 buoc da lieu',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 60
  },
  {
    slug: 'goodheart-same-site-ddx',
    category_slug: 'da-lieu',
    title: 'Chẩn đoán Phân biệt Da liễu Theo Vị trí (Goodheart)',
    short_title: 'Chẩn đoán Da Theo Vị trí (Goodheart)',
    subtitle: 'Goodheart’s Same-Site Differential Diagnosis — Tiếp cận nhanh theo vùng giải phẫu da',
    badge: 'Da liễu · Chẩn đoán Phân biệt',
    accent: '#0f766e',
    level: 'chuyen-khoa',
    stats: '10 chương · 22 slide · 44 MCQ · 10 Tự luận · 34 Flashcards',
    description: 'Phương pháp chẩn đoán phân biệt nhanh các bệnh da liễu theo từng vị trí giải phẫu: da đầu, mặt, mi mắt, môi, thân mình, bàn tay, bàn chân, móng và vùng sinh dục kèm hướng điều trị.',
    highlights: [
      '10 chương hệ thống hóa bệnh da theo từng vùng cơ thể',
      '44 câu MCQ tình huống chẩn đoán phân biệt & phác đồ điều trị',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'goodheart same site differential diagnosis chan doan phan biet da lieu theo vi tri',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 61
  },
  {
    slug: 'aesthetic-mesotherapy-madhere',
    category_slug: 'tham-my-noi-khoa',
    title: 'Mesotherapy Thẩm mỹ & Tiêu mỡ Tiêm (Shirley Madhere)',
    short_title: 'Mesotherapy & Tiêu mỡ (Madhere)',
    subtitle: 'Aesthetic Mesotherapy and Injection Lipolysis — Dược lý, kỹ thuật tiêm & xử trí biến chứng',
    badge: 'Thẩm mỹ · Mesotherapy',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '10 chương · 22 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 0 ảnh',
    description: 'Hướng dẫn thực hành Mesotherapy thẩm mỹ và tiêm tiêu mỡ (PC/DC): cơ chế dược lý, lựa chọn hoạt chất, kỹ thuật tiêm vi điểm trẻ hóa – rụng tóc – cellulite và kiểm soát biến chứng.',
    highlights: [
      '10 chương lâm sàng Mesotherapy & Injection Lipolysis chuẩn hóa',
      '44 câu MCQ & 14 ca Spot Test kỹ thuật – giải phẫu vùng tiêm',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'aesthetic mesotherapy injection lipolysis shirley madhere tiem meso tieu mo cellulite',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 62
  },
  {
    slug: 'augmentation-fillers-sadick',
    category_slug: 'tham-my-noi-khoa',
    title: 'Chất làm đầy Tạo hình Nâng thể tích (Neil S. Sadick)',
    short_title: 'Augmentation Fillers (Sadick)',
    subtitle: 'Augmentation Fillers — Lựa chọn HA, CaHA, PLLA và kỹ thuật tạo hình từng vùng mặt',
    badge: 'Thẩm mỹ · Augmentation Fillers',
    accent: '#6d28d9',
    level: 'sau-dai-hoc',
    stats: '10 chương · 20 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 113 ảnh',
    description: 'Giáo trình chuyên sâu về chất làm đầy tạo hình (Augmentation Fillers): đặc tính lưu biến học, kỹ thuật tiêm đa lớp phục hồi thể tích vùng má, thái dương, rãnh mũi má, môi và xử trí biến chứng.',
    highlights: [
      '10 chương thực hành tiêm tạo hình & trẻ hóa toàn khuôn mặt',
      '44 câu MCQ & 14 ca Spot Test hình ảnh lâm sàng đối chiếu',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'augmentation fillers neil sadick chat lam day tao hinh ha caha plla tham my',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 63
  },
  {
    slug: 'botulinum-toxin-guide-odderson',
    category_slug: 'tham-my-noi-khoa',
    title: 'Hướng dẫn Tiêm Botulinum Toxin (Odderson)',
    short_title: 'Botox Injection Guide (Odderson)',
    subtitle: 'Botulinum Toxin Injection Guide — Điểm mốc giải phẫu, liều đơn vị & kỹ thuật tiêm an toàn',
    badge: 'Thẩm mỹ · Botulinum Toxin',
    accent: '#4f46e5',
    level: 'sau-dai-hoc',
    stats: '9 chương · 20 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 101 ảnh',
    description: 'Cẩm nang thực hành tiêm Botulinum Toxin: giải phẫu từng nhóm cơ mục tiêu, cách pha loãng, liều đơn vị chuẩn, vùng tránh tiêm ngừa sụp mí/bất đối xứng và ứng dụng điều trị tăng tiết mồ hôi.',
    highlights: [
      '9 chương bản đồ điểm tiêm & liều chuẩn từng nhóm cơ',
      '44 câu MCQ & 14 ca Spot Test giải phẫu điểm tiêm',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'botulinum toxin injection guide odderson botox diem tiem lieu luong giai phau co',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 64
  },
  {
    slug: 'non-surgical-rhinoplasty-bertossi',
    category_slug: 'tham-my-noi-khoa',
    title: 'Nâng mũi Không Phẫu thuật (Bertossi & Nocini)',
    short_title: 'Nâng mũi Filler (Bertossi)',
    subtitle: 'Non-Surgical Rhinoplasty — Giải phẫu mạch máu mũi, vùng nguy hiểm & kỹ thuật tiêm an toàn',
    badge: 'Thẩm mỹ · Nâng mũi Nội khoa',
    accent: '#9333ea',
    level: 'sau-dai-hoc',
    stats: '10 chương · 22 slide · 44 MCQ · 15 Spot Test · 10 Tự luận · 34 Flashcards · 202 ảnh',
    description: 'Chuyên khảo nâng mũi bằng chất làm đầy: giải phẫu mạch máu mũi và thông nối động mạch mắt, lớp tiêm sát màng xương/màng sụn an toàn, chỉnh gồ sống mũi – nâng đầu mũi và xử trí tắc mạch cấp cứu.',
    highlights: [
      '10 chương chuyên sâu giải phẫu mạch máu mũi & kỹ thuật tiêm an toàn',
      '44 câu MCQ & 15 ca Spot Test hình ảnh giải phẫu – lâm sàng',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'non surgical rhinoplasty dario bertossi nang mui khong phau thuat filler mui tac mach',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 65
  },
  {
    slug: 'male-patient-aesthetic-de-maio',
    category_slug: 'tham-my-noi-khoa',
    title: 'Thẩm mỹ Nội khoa ở Nam giới (De Maio & Rzany)',
    short_title: 'Thẩm mỹ Nam giới (De Maio)',
    subtitle: 'The Male Patient in Aesthetic Medicine — Tỷ lệ vàng nam tính, đường hàm, cằm & trẻ hóa nam',
    badge: 'Thẩm mỹ · Nam giới',
    accent: '#1d4ed8',
    level: 'sau-dai-hoc',
    stats: '12 chương · 22 slide · 44 MCQ · 15 Spot Test · 10 Tự luận · 34 Flashcards · 131 ảnh',
    description: 'Hướng dẫn tiếp cận thẩm mỹ riêng biệt cho bệnh nhân nam từ Mauricio de Maio & Berthold Rzany: tránh nữ tính hóa khuôn mặt, tạo đường hàm góc cạnh, tiêm Botulinum/Filler theo giải phẫu nam giới.',
    highlights: [
      '12 chương phân tích cấu trúc khuôn mặt nam giới & phác đồ tiêm chuẩn',
      '44 câu MCQ & 15 ca Spot Test hình ảnh lâm sàng nam giới',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'male patient aesthetic medicine mauricio de maio rzany tham my nam gioi duong ham filler botox',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 66
  },
  {
    slug: 'minimally-invasive-aesthetic-council',
    category_slug: 'tham-my-noi-khoa',
    title: 'Thủ thuật Thẩm mỹ Xâm lấn Tối thiểu (M. Laurin Council)',
    short_title: 'Thẩm mỹ Xâm lấn Tối thiểu',
    subtitle: 'Guide to Minimally Invasive Aesthetic Procedures — Peel, laser, căng chỉ, filler & botox',
    badge: 'Thẩm mỹ · Thủ thuật Tổng hợp',
    accent: '#0d9488',
    level: 'sau-dai-hoc',
    stats: '11 chương · 22 slide · 44 MCQ · 15 Spot Test · 10 Tự luận · 34 Flashcards · 121 ảnh',
    description: 'Cẩm nang thực hành tổng hợp các thủ thuật thẩm mỹ ít xâm lấn: peel da hóa học, độc tố Botulinum, chất làm đầy, laser – ánh sáng, lăn kim, PRP và xử trí tai biến thường gặp.',
    highlights: [
      '11 chương bao quát toàn bộ thủ thuật thẩm mỹ nội khoa hiện đại',
      '44 câu MCQ & 15 ca Spot Test hình ảnh thực hành lâm sàng',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'minimally invasive aesthetic procedures laurin council tham my xam lan toi thieu peel laser filler',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 67
  },
  {
    slug: 'orthopaedic-injection-saunders',
    category_slug: 'co-xuong-khop',
    title: 'Kỹ thuật Tiêm Khớp & Y học Thể thao (Saunders 3e)',
    short_title: 'Tiêm Khớp & Thể thao (Saunders)',
    subtitle: 'Injection Techniques in Orthopaedics and Sports Medicine — Mốc giải phẫu, đường tiêm & vô khuẩn',
    badge: 'Nội khoa · Cơ Xương Khớp',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '10 chương · 22 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 76 ảnh',
    description: 'Cẩm nang thực hành tiêm khớp và mô mềm (ấn bản 3 — Stephanie Saunders): nguyên tắc vô khuẩn, liều corticosteroid/gây tê, mốc giải phẫu và đường kim chuẩn cho khớp vai, khuỷu, cổ tay, háng, gối và cổ chân.',
    highlights: [
      '10 chương chi tiết mốc giải phẫu & kỹ thuật tiêm khớp ngoại biên – cột sống',
      '44 câu MCQ & 14 ca Spot Test xác định đường vào khớp an toàn',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'injection techniques orthopaedics sports medicine saunders tiem khop co xuong khop vai goi co tay',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 68
  },
  {
    slug: 'medical-student-survival-skills',
    category_slug: 'ky-nang-lam-sang',
    title: 'Kỹ năng Khai thác Bệnh sử & Giao tiếp Lâm sàng',
    short_title: 'Khai thác Bệnh sử & Giao tiếp',
    subtitle: 'Medical Student Survival Skills: History Taking and Communication Skills — Khám bệnh & OSCE',
    badge: 'Nội khoa · Kỹ năng Lâm sàng',
    accent: '#0f766e',
    level: 'co-ban',
    stats: '10 chương · 20 slide · 44 MCQ · 10 Tự luận · 36 Flashcards',
    description: 'Cẩm nang kỹ năng lâm sàng cốt lõi cho sinh viên y khoa và bác sĩ trẻ: cấu trúc hỏi bệnh sử SOCRATES, giao tiếp bệnh nhân khó, thông báo tin xấu SPIKES, khai thác tiền sử và trình bày bệnh án OSCE.',
    highlights: [
      '10 chương hệ thống hóa quy trình hỏi bệnh & giao tiếp chuẩn OSCE',
      '44 câu MCQ tình huống giao tiếp – khai thác triệu chứng lâm sàng',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'medical student survival skills history taking communication skills khai thac benh su giao tiep osce',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 69
  },
  {
    slug: 'oxford-english-medicine-1-mccarter',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Chuyên ngành Y khoa Oxford 1 (Sam McCarter)',
    short_title: 'Oxford English Medicine 1',
    subtitle: 'Oxford English for Careers: Medicine 1 — Thuật ngữ, giao tiếp bệnh viện & bệnh án song ngữ',
    badge: 'Tiếng Anh Bác sĩ · Oxford',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '12 chương · 20 slide · 48 MCQ · 1 Spot Test · 10 Tự luận · 36 Flashcards',
    description: 'Giáo trình Tiếng Anh Y khoa chuẩn Oxford của Sam McCarter (song ngữ Anh–Việt): làm việc tại bệnh viện, khai thác triệu chứng, kê đơn thuốc, giao tiếp đồng nghiệp, cấp cứu và đọc hiểu hồ sơ y khoa.',
    highlights: [
      '12 chuyên đề Tiếng Anh lâm sàng Oxford (song ngữ Anh–Việt rõ ràng)',
      '48 câu MCQ từ vựng – ngữ cảnh giao tiếp bệnh viện chuẩn xác',
      '20 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards thuật ngữ'
    ],
    keywords: 'oxford english for careers medicine 1 sam mccarter tieng anh y khoa bac si giao tiep benh vien',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 70
  },
  {
    slug: 'cellulite-pathophysiology-goldman',
    category_slug: 'tham-my-noi-khoa',
    title: 'Cellulite: Sinh lý bệnh và Điều trị (Goldman & Leibaschoff)',
    short_title: 'Cellulite: Sinh lý bệnh & ĐT (Goldman)',
    subtitle: 'Cellulite: Pathophysiology and Treatment — Mô học, phân độ, công nghệ năng lượng, cắt vách xơ & meso',
    badge: 'Thẩm mỹ · Cellulite',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '12 chương · 22 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 2 ảnh',
    description: 'Chuyên khảo toàn diện về Cellulite (Mitchel P. Goldman, Gustavo Leibaschoff, Doris Hexsel): giải phẫu vách xơ mô mỡ dưới da, vi tuần hoàn, thang điểm phân độ, siêu âm – MRI đánh giá, hoạt chất bôi, mesotherapy, cắt vách xơ (subcision), laser/RF/sóng xung kích và hút mỡ.',
    highlights: [
      '12 chương lâm sàng chuyên sâu kèm 55 hình minh họa mô học, siêu âm & kỹ thuật',
      '44 câu MCQ cân bằng & 14 ca Spot Test hình ảnh lâm sàng đối chiếu',
      '22 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'cellulite pathophysiology treatment mitchel goldman leibaschoff hexsel vach xo subcision rf song xung kich',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 71
  },
  {
    slug: 'atlas-back-pain-haldeman',
    category_slug: 'co-xuong-khop',
    title: 'Atlas Bệnh lý Đau lưng & Cột sống (Scott D. Haldeman)',
    short_title: 'Atlas Đau lưng (Haldeman)',
    subtitle: 'An Atlas of Back Pain — Giải phẫu cột sống, thoát vị đĩa đệm, hẹp ống sống & chẩn đoán MRI/CT',
    badge: 'Nội khoa · Cơ Xương Khớp',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 137 ảnh',
    description: 'Atlas lâm sàng và hình ảnh học về đau lưng – bệnh lý cột sống (Scott D. Haldeman): giải phẫu chức năng cột sống thắt lưng, thoát vị đĩa đệm, đau rễ thần kinh, trượt đốt sống, gãy lún loãng xương và dấu hiệu cờ đỏ.',
    highlights: [
      '10 chương hệ thống hóa giải phẫu, khám lâm sàng & chẩn đoán MRI/CT cột sống',
      '44 câu MCQ cân bằng & 14 ca Spot Test hình ảnh X-quang/MRI/giải phẫu',
      '21 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'atlas of back pain scott haldeman dau lung cot song thoat vi dia dem mri ct co do',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 72
  },
  {
    slug: 'atlas-dermoscopy-marghoob',
    category_slug: 'da-lieu',
    title: 'Đại Atlas Soi da — Atlas of Dermoscopy (Marghoob & Braun)',
    short_title: 'Atlas Dermoscopy (Marghoob)',
    subtitle: 'Atlas of Dermoscopy — Phân tích cấu trúc sắc tố, mạch máu, melanoma, BCC, SCC & tổn thương đặc biệt',
    badge: 'Da liễu · Dermoscopy',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 871 ảnh',
    description: 'Đại atlas soi da kinh điển của Ashfaq A. Marghoob & Ralph P. Braun: tiêu chuẩn mô học tương ứng soi da, mạng lưới sắc tố, mẫu mạch máu, melanoma mặt – lòng bàn tay chân – móng, BCC, SCC và trichoscopy.',
    highlights: [
      '10 chương đối chiếu trực tiếp hình ảnh dermoscopy và giải phẫu bệnh',
      '44 câu MCQ chuyên sâu & 14 ca Spot Test soi da chuẩn mực',
      '21 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'atlas of dermoscopy marghoob braun soi da melanoma bcc scc trichoscopy long ban tay chan',
    app_type: 'zip',
    price_vnd: 20000,
    sort_order: 73
  },
  {
    slug: 'dermatoscopy-a-z',
    category_slug: 'da-lieu',
    title: 'Soi da Từ A đến Z — Dermatoscopy A–Z',
    short_title: 'Dermatoscopy A–Z',
    subtitle: 'Dermatoscopy A-Z — Từ điển hình ảnh soi da, dấu hiệu đặc trưng & chẩn đoán phân biệt nhanh',
    badge: 'Da liễu · Dermatoscopy',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '9 chương · 22 slide · 48 MCQ · 15 Spot Test · 9 Tự luận · 36 Flashcards · 528 ảnh',
    description: 'Cẩm nang tra cứu nhanh hình ảnh soi da theo hệ thống A–Z: các dấu hiệu kinh điển của nốt ruồi lành tính, dày sừng tiết bã, u mạch, BCC, bệnh Bowen, melanoma và bệnh da viêm.',
    highlights: [
      '9 chương tổng hợp các dấu hiệu soi da đặc trưng dễ tra cứu khi khám bệnh',
      '48 câu MCQ cân bằng & 15 ca Spot Test nhận diện dấu hiệu soi da',
      '22 Slide bài giảng, 9 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'dermatoscopy a z soi da dau hieu dac trung not ruoi u mach bcc melanoma da lieu',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 74
  },
  {
    slug: 'handbook-dermoscopy-malvehy',
    category_slug: 'da-lieu',
    title: 'Sổ tay Thực hành Soi da (Malvehy, Braun & Puig)',
    short_title: 'Sổ tay Soi da (Malvehy)',
    subtitle: 'Handbook of Dermoscopy — Quy tắc ABCD, danh sách 7 điểm, thuật toán Menzies & theo dõi kỹ thuật số',
    badge: 'Da liễu · Dermoscopy',
    accent: '#1d4ed8',
    level: 'chuyen-khoa',
    stats: '9 chương · 20 slide · 48 MCQ · 15 Spot Test · 9 Tự luận · 36 Flashcards · 42 ảnh',
    description: 'Sổ tay thực hành soi da bỏ túi (Josep Malvehy, Ralph P. Braun, Susana Puig): nguyên lý quang học phân cực/không phân cực, thuật toán 2 bước, quy tắc ABCD, 7-point checklist, Menzies và theo dõi bệnh nhân nguy cơ cao.',
    highlights: [
      '9 chương thực hành chuẩn hóa các thuật toán chẩn đoán soi da quốc tế',
      '48 câu MCQ & 15 ca Spot Test phân tích hình ảnh lâm sàng',
      '20 Slide bài giảng, 9 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'handbook of dermoscopy malvehy braun puig so tay soi da abcd 7 point menzies melanoma',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 75
  },
  {
    slug: 'dermatoscopy-beyond-pigmented-micali',
    category_slug: 'da-lieu',
    title: 'Soi da Tổn thương Không Sắc tố & Viêm nhiễm (Micali)',
    short_title: 'Soi da Không Sắc tố (Micali)',
    subtitle: 'Dermatoscopy in Clinical Practice: Beyond Pigmented Lesions — Ký sinh trùng, nhiễm trùng, vảy nến & mô liên kết',
    badge: 'Da liễu · Inflammoscopy',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 267 ảnh',
    description: 'Ứng dụng soi da ngoài tổn thương sắc tố (Giuseppe Micali & Francesco Lacarrubba): entodermoscopy ký sinh trùng (ghẻ, chấy rận), nhiễm trùng (molluscum, HPV), bệnh da viêm (vảy nến, lichen phẳng, eczema), lupus, bệnh lý tóc và móng.',
    highlights: [
      '10 chương ứng dụng soi da thực hành trong bệnh da viêm, nhiễm trùng & ký sinh trùng',
      '44 câu MCQ cân bằng & 14 ca Spot Test soi da chuẩn xác',
      '21 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'dermatoscopy beyond pigmented lesions micali lacarrubba inflammoscopy entodermoscopy vay nen ghe',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 76
  },
  {
    slug: 'ethnic-dermatology-archer',
    category_slug: 'da-lieu',
    title: 'Da liễu Da màu & Rối loạn Sắc tố Da (Clive B. Archer)',
    short_title: 'Da liễu Da màu & Sắc tố (Archer)',
    subtitle: 'Ethnic Dermatology: Clinical Problems and Skin Pigmentation — Sinh học sắc tố, nám, bạch biến & sẹo lồi',
    badge: 'Sắc tố Da · Ethnic Dermatology',
    accent: '#b45309',
    level: 'sau-dai-hoc',
    stats: '10 chương · 21 slide · 44 MCQ · 14 Spot Test · 10 Tự luận · 34 Flashcards · 457 ảnh',
    description: 'Giáo trình chuyên sâu về da liễu ở người da màu (Fitzpatrick IV–VI): sinh học melanosome, tăng sắc tố sau viêm, nám má, bạch biến, bệnh lý tóc da đầu (CCCA, giả viêm nang lông vùng râu), sẹo lồi và an toàn laser trên da sẫm màu.',
    highlights: [
      '10 chương bệnh học sắc tố, tóc, sẹo lồi & điều trị an toàn trên da sẫm màu',
      '44 câu MCQ cân bằng & 14 ca Spot Test hình ảnh lâm sàng đối chiếu',
      '21 Slide bài giảng, 10 Tự luận Rubric 10đ và 34 Flashcards Anh–Việt'
    ],
    keywords: 'ethnic dermatology clinical problems skin pigmentation clive archer sac to da bach bien nam da sam mau',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 77
  },
  {
    slug: 'dermatology-skin-of-color-kelly',
    category_slug: 'da-lieu',
    title: 'Da liễu học cho Làn da Sắc tố (Kelly & Taylor)',
    short_title: 'Da liễu Da Sắc tố (Kelly & Taylor)',
    subtitle: 'Dermatology for Skin of Color — Sinh học melanin, bệnh da viêm, sắc tố, tóc, sẹo lồi & thẩm mỹ an toàn',
    badge: 'Sắc tố Da · Skin of Color',
    accent: '#9a3412',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 904 ảnh',
    description: 'Đại giáo trình kinh điển về da liễu ở người da màu (A. Paul Kelly & Susan C. Taylor): giải phẫu – sinh học melanosome, tăng/giảm sắc tố, mụn và PIH, bệnh da viêm (eczema, vảy nến, lichen phẳng), rụng tóc CCCA/giả viêm nang lông, sẹo lồi và điều trị thủ thuật an toàn.',
    highlights: [
      '12 chương hệ thống hóa toàn diện bệnh học & điều trị trên làn da Fitzpatrick IV–VI',
      '48 câu MCQ cân bằng & 15 ca Spot Test hình ảnh lâm sàng đối chiếu',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'dermatology skin of color paul kelly susan taylor sac to da melanosome pih bach bien nam ccca seo loi',
    app_type: 'zip',
    price_vnd: 20000,
    sort_order: 78
  },
  {
    slug: 'plastic-surgery-vol1-principles',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 1: Nguyên lý Cơ bản (Neligan & Gurtner)',
    short_title: 'Plastic Surgery Vol.1: Principles',
    subtitle: 'Plastic Surgery Volume 1: Principles — Lành thương, vạt da, vi phẫu, ghép da, giãn da & công nghệ tế bào',
    badge: 'Tạo hình · Neligan Vol.1',
    accent: '#be185d',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 54 ảnh',
    description: 'Tập 1 bộ đại giáo trình Plastic Surgery (Peter C. Neligan & Geoffrey C. Gurtner): nguyên lý lành thương, sẹo bất thường, ghép da – mô, vạt da ngẫu nhiên/cuống mạch/tự do, vi phẫu thuật, giãn mô, kỹ thuật mô học và an toàn phẫu thuật.',
    highlights: [
      '12 chương nền tảng Phẫu thuật Tạo hình & Tái tạo kèm 54 hình ảnh minh họa chọn lọc',
      '48 câu MCQ cân bằng & 15 ca Spot Test hình ảnh lâm sàng đối chiếu',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 1 principles neligan gurtner phau thuat tao hinh nguyen ly vat da vi phau lanh thuong',
    app_type: 'zip',
    is_paid: 0,
    price_vnd: 30000,
    sort_order: 79
  },
  {
    slug: 'plastic-surgery-vol2-aesthetic',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 2: Phẫu thuật Thẩm mỹ (Neligan)',
    short_title: 'Plastic Surgery Vol.2: Aesthetic',
    subtitle: 'Plastic Surgery Volume 2: Aesthetic — Căng da mặt, mi mắt, nâng mũi, hút mỡ & tạo hình thành bụng',
    badge: 'Tạo hình · Neligan Vol.2',
    accent: '#9d174d',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 54 ảnh',
    description: 'Tập 2 bộ Plastic Surgery (Peter C. Neligan): phẫu thuật thẩm mỹ toàn diện gồm căng da mặt SMAS/deep-plane, thẩm mỹ mi mắt – chân mày, nâng mũi cấu trúc, tạo hình tai, trẻ hóa không xâm lấn, hút mỡ và tạo hình thành bụng.',
    highlights: [
      '12 chương phẫu thuật thẩm mỹ mặt & vóc dáng kèm 54 hình minh họa phẫu thuật',
      '48 câu MCQ cân bằng & 15 ca Spot Test hình ảnh lâm sàng',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 2 aesthetic neligan phau thuat tham my cang da mat nang mui hut mo thanh bung',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 80
  },
  {
    slug: 'plastic-surgery-vol3-craniofacial',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 3: Sọ mặt, Đầu & Cổ (Neligan)',
    short_title: 'Plastic Surgery Vol.3: Craniofacial',
    subtitle: 'Plastic Surgery Volume 3: Craniofacial, Head and Neck — Khe hở môi vòm, sọ mặt, chấn thương & tái tạo đầu cổ',
    badge: 'Tạo hình · Neligan Vol.3',
    accent: '#831843',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 54 ảnh',
    description: 'Tập 3 bộ Plastic Surgery (Peter C. Neligan): tạo hình khe hở môi – vòm miệng, dị tật sọ mặt bẩm sinh, phẫu thuật chỉnh hàm, gãy xương hàm mặt, tái tạo mũi – môi – mí mắt – tai – da đầu và ung thư đầu cổ.',
    highlights: [
      '12 chương phẫu thuật sọ mặt, đầu & cổ kèm 54 hình phẫu thuật & sơ đồ kinh điển',
      '48 câu MCQ chuyên sâu & 15 ca Spot Test lâm sàng',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 3 craniofacial head neck neligan so mat dau co khe ho moi vom chinh ham',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 81
  },
  {
    slug: 'plastic-surgery-vol4-lower-trunk-burns',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 4: Chi dưới, Thân mình & Bỏng (Neligan)',
    short_title: 'Plastic Surgery Vol.4: Lower/Trunk/Burns',
    subtitle: 'Plastic Surgery Volume 4: Lower Extremity, Trunk and Burns — Tái tạo chi dưới, loét tì đè, thành bụng & bỏng',
    badge: 'Tạo hình · Neligan Vol.4',
    accent: '#b45309',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 43 ảnh',
    description: 'Tập 4 bộ Plastic Surgery (Peter C. Neligan): tái tạo khuyết hổng chi dưới và bàn chân, phòng chống & điều trị loét tì đè, tái tạo thành ngực/thành bụng/tầng sinh môn, hồi sức và phẫu thuật bỏng cấp – di chứng bỏng.',
    highlights: [
      '12 chương tái tạo chi dưới, thân mình & xử trí bỏng kèm 43 hình minh họa chọn lọc',
      '48 câu MCQ cân bằng & 15 ca Spot Test lâm sàng',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 4 lower extremity trunk burns neligan chi duoi than minh bong loet ti de',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 82
  },
  {
    slug: 'plastic-surgery-vol5-breast',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 5: Phẫu thuật Vú (Neligan 3e)',
    short_title: 'Plastic Surgery Vol.5: Breast',
    subtitle: 'Plastic Surgery Volume 5: Breast — Nâng ngực, thu gọn, treo sa trễ, tái tạo vú tự thân & túi ngực',
    badge: 'Tạo hình · Neligan Vol.5',
    accent: '#db2777',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 43 ảnh',
    description: 'Tập 5 bộ Plastic Surgery ấn bản 3 (Peter C. Neligan): giải phẫu – thẩm mỹ tuyến vú, nâng ngực túi độn và biến chứng (co thắt bao, vỡ túi), thu gọn & treo vú sa trễ, tái tạo vú sau ung thư bằng vạt DIEP/TRAM/LD, cấy mỡ tự thân và tạo hình quầng – núm vú.',
    highlights: [
      '12 chương phẫu thuật thẩm mỹ & tái tạo vú kèm 43 hình phẫu thuật/MRI/CTA',
      '48 câu MCQ cân bằng & 15 ca Spot Test hình ảnh lâm sàng',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 5 breast neligan phau thuat vu nang nguc diep tram thu gon vu tai tao vu',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 83
  },
  {
    slug: 'plastic-surgery-vol6-hand',
    category_slug: 'phau-thuat-tao-hinh',
    title: 'Phẫu thuật Tạo hình Tập 6: Phẫu thuật Bàn tay (Neligan & Chang)',
    short_title: 'Plastic Surgery Vol.6: Hand',
    subtitle: 'Plastic Surgery Volume 6: Hand — Gân gấp/duỗi, gãy xương, nối chi, thần kinh ngoại biên & dị tật bẩm sinh',
    badge: 'Tạo hình · Neligan Vol.6',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '12 chương · 24 slide · 48 MCQ · 15 Spot Test · 10 Tự luận · 36 Flashcards · 54 ảnh',
    description: 'Tập 6 bộ Plastic Surgery (Peter C. Neligan & James Chang): giải phẫu chức năng bàn tay, tổn thương gân gấp/duỗi, gãy xương bàn – ngón, nối chi thể bằng vi phẫu, hội chứng chèn ép thần kinh (ống cổ tay), bỏng/nhiễm trùng bàn tay, Dupuytren và dị tật bẩm sinh.',
    highlights: [
      '12 chương chuyên sâu Phẫu thuật Bàn tay & Vi phẫu kèm 54 hình ảnh chọn lọc',
      '48 câu MCQ cân bằng & 15 ca Spot Test lâm sàng',
      '24 Slide bài giảng, 10 Tự luận Rubric 10đ và 36 Flashcards Anh–Việt'
    ],
    keywords: 'plastic surgery volume 6 hand neligan james chang phau thuat ban tay gan gap noi chi ong co tay dupuytren',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 84
  },
  {
    slug: 'english-in-medicine-ump-hcmc',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Chuyên ngành Y khoa ĐH Y Dược TP.HCM (UMP HCMC)',
    short_title: 'English in Medicine (UMP HCMC)',
    subtitle: 'English in Medicine for Medical Specialists — 16 chương Giải phẫu – Sinh lý hệ cơ quan & Thuật ngữ Y khoa',
    badge: 'Tiếng Anh Bác sĩ · UMP HCMC',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '16 chương · 49 slide · 148 MCQ · 32 Spot Test · 16 Tự luận · 480 Flashcards · 59 ảnh',
    description: 'Giáo trình Tiếng Anh Y khoa chuẩn ĐH Y Dược TP.HCM (English in Medicine for Medical Specialists, 2015) bản song ngữ Anh–Việt bám sát 100% sách gốc: 15 chương Giải phẫu – Sinh lý các hệ cơ quan, Word Bank, Comprehension Check và Chương 16 Thuật ngữ Y khoa (A–M).',
    highlights: [
      'Đủ 16 chương (58 bài học) song ngữ Anh–Việt bám sát 100% nội dung, bảng biểu & bài tập sách gốc',
      '148 câu MCQ chuẩn hóa từ Comprehension Check / Chapter Review + 32 Spot Test hình ảnh giải phẫu',
      '49 Slide tóm tắt, 16 Tự luận Rubric 10 điểm và 480 Flashcards thuật ngữ – gốc từ y khoa'
    ],
    keywords: 'english in medicine for medical specialists ump hcmc dai hoc y duoc tphcm tieng anh y khoa giai phau sinh ly thuat ngu',
    app_type: 'zip',
    is_paid: 0,
    price_vnd: 10000,
    sort_order: 85
  },
  {
    slug: 'dermatoscopy-non-pigmented-pink-think-blink',
    category_slug: 'da-lieu',
    title: 'Soi da Tổn thương Không Sắc tố: Pink – Think – Blink (Zalaudek & Argenziano)',
    short_title: 'Pink – Think – Blink (Dermoscopy)',
    subtitle: 'Dermatoscopy of Non-Pigmented Skin Tumors — Tiếp cận mạch máu & mô hình chẩn đoán khối u da hồng',
    badge: 'Da liễu · Dermoscopy',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '34 chương · 69 slide · 48 MCQ · 32 Spot Test · 12 Tự luận · 42 Flashcards · 152 ảnh',
    description: 'Chuyên khảo chuyên sâu về soi da các tổn thương da không sắc tố (Pink – Think – Blink): hình thái và phân bố mạch máu, dấu hiệu đặc hiệu của BCC, SCC, u hắc tố không sắc tố, dày sừng ánh sáng và các khối u hiếm gặp.',
    highlights: [
      'Đủ 34 chương theo 3 phần kinh điển (Kỹ thuật, Nguyên tắc chung, Mô hình bệnh học) kèm 148 ảnh soi da chọn lọc',
      '48 câu MCQ cân bằng, 32 ca Spot Test ẩn chú thích & 12 Tự luận Rubric 10 điểm',
      '69 Slide tóm tắt & 42 Flashcards thuật ngữ soi da mạch máu Anh–Việt'
    ],
    keywords: 'dermatoscopy non pigmented skin tumors pink think blink zalaudek argenziano giacomel soi da khong sac to mach mau',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 86
  },
  {
    slug: 'dermoscopy-criteria-review-johr-stolz',
    category_slug: 'da-lieu',
    title: 'Soi da Thực hành: Dermoscopy Criteria Review (Johr & Stolz)',
    short_title: 'Dermoscopy Criteria Review',
    subtitle: 'Dermoscopy Criteria Review — Hệ thống hóa tiêu chí soi da A–Z, tổn thương hắc tố, không hắc tố & da đầu',
    badge: 'Da liễu · Dermoscopy',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '6 chương · 25 slide · 48 MCQ · 30 Spot Test · 12 Tự luận · 49 Flashcards · 536 ảnh',
    description: 'Cẩm nang đối chiếu nhanh các tiêu chí soi da (Robert Johr & Wilhelm Stolz): từ bảng thuật ngữ A–Z, tiêu chí toàn thể và cục bộ đến phân biệt tổn thương hắc tố lành/ác, bệnh da liễu viêm (Inflammoscopy) và soi da đầu – tóc (Trichoscopy).',
    highlights: [
      '6 chương hệ thống hóa toàn bộ tiêu chí soi da & trichoscopy kèm 60 hình minh họa sắc nét',
      '48 câu MCQ lâm sàng cân bằng & 30 ca Spot Test soi da chuẩn xác',
      '25 Slide bài giảng, 12 Tự luận Rubric 10 điểm & 49 Flashcards Anh–Việt'
    ],
    keywords: 'dermoscopy criteria review robert johr wilhelm stolz soi da tieu chi trichoscopy inflammoscopy',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 87
  },
  {
    slug: 'foot-problems-older-people-menz',
    category_slug: 'noi-tong-quat',
    title: 'Các Vấn đề Bàn chân ở Người cao tuổi: Đánh giá & Xử trí (Hylton B. Menz)',
    short_title: 'Foot Problems in Older People',
    subtitle: 'Foot Problems in Older People: Assessment and Management — Dịch tễ, lão hóa, đánh giá lâm sàng & chỉnh hình',
    badge: 'Nội khoa · Lão khoa & Bàn chân',
    accent: '#0f4c81',
    level: 'sau-dai-hoc',
    stats: '12 chương · 37 slide · 60 MCQ · 30 Spot Test · 12 Tự luận · 48 Flashcards · 126 ảnh',
    description: 'Giáo trình toàn diện về chăm sóc bàn chân ở người cao tuổi (Hylton B. Menz): dịch tễ học, biến đổi sinh lý khi lão hóa, thăm khám bàn chân, bệnh lý da – móng, biến dạng bàn chân, đái tháo đường, viêm khớp, té ngã, giày dép và dụng cụ chỉnh hình.',
    highlights: [
      '12 chương đầy đủ từ giải phẫu – sinh lý lão hóa đến bệnh lý da, móng, cơ xương khớp & phòng ngừa té ngã',
      '60 câu MCQ cân bằng, 30 ca Spot Test lâm sàng (74 ảnh) & 12 Tự luận Rubric 10 điểm',
      '37 Slide bài giảng & 48 Flashcards thuật ngữ Lão khoa – Bàn chân Anh–Việt'
    ],
    keywords: 'foot problems older people assessment management hylton menz ban chan nguoi cao tuoi lao khoa chinh hinh giay dep',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 88
  },
  {
    slug: 'anatomy-facial-expression-zarins',
    category_slug: 'giai-phau-hoc',
    title: 'Giải phẫu Biểu cảm Khuôn mặt (Uldis Zarins)',
    short_title: 'Anatomy of Facial Expression',
    subtitle: 'Anatomy of Facial Expression — Giải phẫu 3D sọ mặt, cơ bám da mặt, mô mỡ, dây chằng & hệ thống biểu cảm FACS',
    badge: 'Giải phẫu · Biểu cảm Khuôn mặt',
    accent: '#0f766e',
    level: 'co-ban',
    stats: '8 chương · 33 slide · 44 MCQ · 30 Spot Test · 10 Tự luận · 48 Flashcards · 210 ảnh',
    description: 'Atlas giải phẫu trực quan về biểu cảm khuôn mặt (Uldis Zarins): mốc xương sọ – hàm dưới, hệ cơ vùng trán – mắt – mũi – miệng – cổ, túi mỡ và dây chằng giữ, ứng dụng trong thẩm mỹ nội khoa và tạo hình gương mặt.',
    highlights: [
      '8 chương giải phẫu định khu & cơ chế biểu cảm kèm 54 bản vẽ 3D độ phân giải cao',
      '44 câu MCQ cân bằng, 30 câu Spot Test nhận diện mốc giải phẫu & 10 Tự luận Rubric 10 điểm',
      '33 Slide bài giảng & 48 Flashcards thuật ngữ Giải phẫu khuôn mặt Anh–Việt'
    ],
    keywords: 'anatomy facial expression uldis zarins giai phau bieu cam khuon mat co bam da mat facs tham my',
    app_type: 'zip',
    price_vnd: 20000,
    sort_order: 89
  },
  {
    slug: 'oxford-english-nursing-1-grice',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Oxford English for Careers: Nursing 1 (Tony Grice)',
    short_title: 'Oxford Nursing 1 (Grice)',
    subtitle: 'Oxford English for Careers: Nursing 1 — 15 Units Tiếng Anh Điều dưỡng & Giao tiếp Bệnh viện Song ngữ Anh–Việt',
    badge: 'Tiếng Anh Bác sĩ · Oxford Nursing',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '15 Units · 46 slide · 75 MCQ · 20 Spot Test · 15 Tự luận · 90 Flashcards · 20 ảnh',
    description: 'Giáo trình Tiếng Anh chuyên ngành Điều dưỡng Oxford Nursing 1 (Tony Grice) bản song ngữ Anh–Việt trọn bộ 15 Units: đội ngũ bệnh viện, tiếp nhận bệnh nhân, cấp cứu, đau, triệu chứng, lão khoa, dinh dưỡng, thuốc, vệ sinh kiểm soát nhiễm khuẩn và Reading Bank.',
    highlights: [
      'Trọn bộ 15 Units song ngữ Anh–Việt kèm bảng ngữ pháp Language Spot & Reading Bank',
      '75 câu MCQ chuẩn hóa, 20 Spot Test trang sách gốc & 15 bài Tự luận giao tiếp Rubric 10 điểm',
      '46 Slide tổng hợp & 90 Flashcards từ vựng Điều dưỡng Anh–Việt có phiên âm IPA'
    ],
    keywords: 'oxford english for careers nursing 1 tony grice tieng anh dieu duong benh vien song ngu',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 90
  },
  {
    slug: 'tieng-anh-y-khoa-bac-si',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Y Khoa Thực Chiến — Bác sĩ (10 giáo trình lõi)',
    short_title: 'Tiếng Anh Y Khoa — Bác sĩ (10 sách)',
    subtitle: '10 giáo trình chuẩn hóa (giữ 100% nội dung lõi sau lọc râu ria) · 63 hội thoại · 270 Flashcards · 160 MCQ · 22 Case Rubric 10đ',
    badge: 'Tiếng Anh Bác sĩ · 10 Giáo trình',
    accent: '#0f2942',
    level: 'co-ban',
    stats: '10 giáo trình · 63 hội thoại lâm sàng · 135 mẫu câu · 270 Flashcards SRS · 160 MCQ · 22 Case & OET Writing',
    description: 'Ứng dụng tự học Tiếng Anh Y khoa thực chiến dành cho bác sĩ từ 10 giáo trình lõi đã lọc bỏ phần râu ria: Khai thác bệnh sử, Thuật ngữ chuyên khoa, Giao tiếp phòng khám, Viết Plain English & luyện thi OET Medicine (kèm phát âm TTS, che lời tự nói và Rubric 10 điểm).',
    highlights: [
      'Đọc trọn bộ 10 giáo trình lõi (Language of Medicine, Health Sciences, Professional English in Use, UMP HCMC, Medicine 2, EMHES, Plain English, OET Medicine & Support Pack, Medical English Dialogues)',
      '63 hội thoại lâm sàng có chế độ che lời bác sĩ để tự phản xạ + phát âm TTS tiếng Anh & 135 mẫu câu phòng khám',
      '160 MCQ cân bằng 4 đáp án, 270 Flashcards 3D lặp lại ngắt quãng SM-2 và 22 Case lâm sàng / OET Writing Rubric 10 điểm'
    ],
    keywords: 'tieng anh y khoa bac si medical english oet medicine plain english terminology dialogues ump hcmc',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 1
  },
  {
    slug: 'tieng-anh-y-khoa-dieu-duong',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Y Khoa Thực Chiến — Điều dưỡng (7 giáo trình lõi)',
    short_title: 'Tiếng Anh Y Khoa — Điều dưỡng (7 sách)',
    subtitle: '7 giáo trình chuẩn hóa (giữ 100% nội dung lõi sau lọc râu ria) · 59 hội thoại buồng bệnh & ISBAR · 175 Flashcards · 100 MCQ · 16 Case',
    badge: 'Tiếng Anh Điều dưỡng · 7 Giáo trình',
    accent: '#0f4c5c',
    level: 'co-ban',
    stats: '7 giáo trình · 59 hội thoại buồng bệnh · 90 mẫu câu · 175 Flashcards SRS · 100 MCQ · 16 Case ISBAR & Chăm sóc',
    description: 'Ứng dụng tự học Tiếng Anh Y khoa thực chiến dành cho điều dưỡng từ 7 giáo trình lõi đã lọc bỏ phần râu ria: Tiếp nhận người bệnh, Sinh hiệu & triệu chứng, Đường dùng thuốc – truyền dịch IV, Giáo dục sức khỏe, Bàn giao ca ISBAR và chuẩn bị OET.',
    highlights: [
      'Đọc trọn bộ 7 giáo trình lõi (English for Nursing 1, Cambridge English for Nursing, Language of Medicine, Health Sciences, Medicine 2, Medical English Dialogues, OET Support Pack)',
      '59 hội thoại buồng bệnh & bàn giao ISBAR có chế độ che lời điều dưỡng để tự luyện nói + phát âm TTS & 90 mẫu câu thực chiến',
      '100 MCQ cân bằng 4 đáp án, 175 Flashcards 3D lặp lại ngắt quãng SM-2 và 16 Case chăm sóc / bàn giao Rubric 10 điểm'
    ],
    keywords: 'tieng anh y khoa dieu duong nursing english cambridge isbar handover dialogues oet',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 2
  },
  {
    slug: 'dermatoscopy-clinical-practice-2e-micali',
    category_slug: 'da-lieu',
    title: 'Soi da trong Thực hành Lâm sàng (Micali 2e)',
    short_title: 'Dermatoscopy 2e (Micali)',
    subtitle: 'Dermatoscopy in Clinical Practice: Beyond Pigmented Lesions, 2nd Ed. — 32 chương',
    badge: 'Soi da · Micali 2e',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '32 chương · 65 slide · 96 MCQ · 40 Spot Test · 16 Tự luận · 70 Flashcards · 273 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 273 hình ảnh ấn bản thứ 2 của Giuseppe Micali & Francesco Lacarrubba về soi da không sắc tố: ký sinh trùng, nhiễm trùng, bệnh tóc, bệnh viêm, dày sừng quang hóa, Bowen, SCC và dị tật mao mạch.',
    highlights: [
      'Trọn bộ 32 chương 100% nội dung tiếng Việt kèm 273 ảnh soi da & lâm sàng sắc nét',
      '96 câu MCQ cân bằng 4 đáp án, 40 Spot Test soi da ẩn đáp án & 16 bài Tự luận Rubric 10 điểm',
      '65 Slide bài giảng & 70 Flashcards thuật ngữ Soi da lâm sàng Anh–Việt'
    ],
    keywords: 'dermatoscopy clinical practice micali lacarrubba 2e soi da khong sac to trichoscopy entomodermoscopy',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 91
  },
  {
    slug: 'dermoscopy-hair-nails-2e-tosti',
    category_slug: 'da-lieu',
    title: 'Soi da của Tóc và Móng tay (Antonella Tosti 2e)',
    short_title: 'Soi da Tóc & Móng (Tosti 2e)',
    subtitle: 'Dermoscopy of the Hair and Nails, 2nd Ed. — 29 chương',
    badge: 'Tóc & Móng · Tosti 2e',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '29 chương · 59 slide · 87 MCQ · 40 Spot Test · 15 Tự luận · 70 Flashcards · 388 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 388 hình ảnh ấn bản thứ 2 của Antonella Tosti về trichoscopy và onychoscopy: rụng tóc không sẹo/sẹo, bất thường thân tóc, da đầu trẻ em & người da màu, sinh thiết dưới soi da, nấm móng, u móng và melanonychia.',
    highlights: [
      'Trọn bộ 29 chương 100% nội dung tiếng Việt kèm 388 ảnh trichoscopy & onychoscopy gốc',
      '87 câu MCQ chuẩn sau đại học, 40 Spot Test nhận diện dấu hiệu soi tóc/móng & 15 Tự luận Rubric 10 điểm',
      '59 Slide bài giảng & 70 Flashcards thuật ngữ Trichoscopy & Onychoscopy Anh–Việt'
    ],
    keywords: 'dermoscopy hair nails antonella tosti 2e trichoscopy onychoscopy soi da toc mong melanonychia',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 92
  },
  {
    slug: 'hair-loss-principles-shapiro',
    category_slug: 'da-lieu',
    title: 'Nguyên tắc Chẩn đoán & Quản lý Rụng tóc (Jerry Shapiro)',
    short_title: 'Rụng tóc (Shapiro)',
    subtitle: 'Hair Loss: Principles of Diagnosis and Management of Alopecia — 7 chương',
    badge: 'Rụng tóc · Shapiro',
    accent: '#115e59',
    level: 'sau-dai-hoc',
    stats: '7 chương · 36 slide · 70 MCQ · 35 Spot Test · 14 Tự luận · 60 Flashcards · 143 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 143 hình ảnh từ cẩm nang rụng tóc của Jerry Shapiro: đánh giá bệnh nhân rụng tóc, rụng tóc từng mảng (AA), rụng tóc androgen (AGA), phẫu thuật cấy tóc, rụng tóc do thuốc, telogen effluvium và rụng tóc gây sẹo.',
    highlights: [
      'Trọn bộ 7 chương 100% nội dung tiếng Việt kèm 143 hình ảnh lâm sàng & mô bệnh học',
      '70 câu MCQ tình huống lâm sàng, 35 Spot Test hình ảnh & 14 bài Tự luận Rubric 10 điểm',
      '36 Slide bài giảng & 60 Flashcards thuật ngữ Bệnh học Tóc Anh–Việt'
    ],
    keywords: 'hair loss jerry shapiro alopecia areata androgenetic telogen effluvium cicatricial rung toc',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 93
  },
  {
    slug: 'alopecias-diagnosis-treatments-bouhanna',
    category_slug: 'da-lieu',
    title: 'Alopecias: Chẩn đoán và Điều trị (Pierre & Eric Bouhanna)',
    short_title: 'Alopecias (Bouhanna)',
    subtitle: 'Alopecias: Diagnosis and Treatments — 19 chương',
    badge: 'Rụng tóc & Cấy tóc · Bouhanna',
    accent: '#0d9488',
    level: 'sau-dai-hoc',
    stats: '19 chương · 58 slide · 95 MCQ · 38 Spot Test · 19 Tự luận · 70 Flashcards · 335 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 335 hình ảnh sách chuyên khảo của Pierre & Eric Bouhanna: sinh học nang tóc, khám & soi da đầu, rụng tóc ở người châu Á & gốc Phi, điều trị nội khoa, cấy tóc FUE/FUT/FUL, PRP và tế bào gốc nang tóc.',
    highlights: [
      'Trọn bộ 19 chương 100% nội dung tiếng Việt kèm 335 hình ảnh lâm sàng & phẫu thuật cấy tóc',
      '95 câu MCQ chuyên sâu, 38 Spot Test hình ảnh & 19 bài Tự luận Rubric 10 điểm',
      '58 Slide bài giảng & 70 Flashcards thuật ngữ Rụng tóc & Cấy tóc Anh–Việt'
    ],
    keywords: 'alopecias bouhanna cay toc fue fut prp te bao goc rung toc chan doan dieu tri',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 94
  },
  {
    slug: 'clinical-cases-internal-medicine-azer',
    category_slug: 'noi-tong-quat',
    title: 'Các Trường hợp Lâm sàng trong Nội khoa (Samy Azer)',
    short_title: 'Ca Lâm sàng Nội khoa (Azer)',
    subtitle: 'Clinical Cases in Internal Medicine — 7 Phần · 83 mục ca bệnh',
    badge: 'Ca lâm sàng · Samy Azer',
    accent: '#0f4c81',
    level: 'sau-dai-hoc',
    stats: '7 phần · 36 slide · 70 MCQ · 18 Spot Test · 14 Tự luận · 60 Flashcards · 18 ảnh',
    description: 'Ứng dụng tự học 100% nội dung sách Ca lâm sàng Nội khoa của Samy Azer qua 7 hệ cơ quan: Tiêu hóa & Gan mật, Tim mạch & Hô hấp, Thần kinh, Nội tiết, Huyết học & Miễn dịch, Cơ xương khớp và Thận – Tiết niệu.',
    highlights: [
      'Trọn bộ 7 phần 100% nội dung ca lâm sàng, chẩn đoán phân biệt & xử trí tiếng Việt',
      '70 câu MCQ tình huống lâm sàng, 18 Spot Test X-quang/lâm sàng & 14 Tự luận Rubric 10 điểm',
      '36 Slide tóm tắt & 60 Flashcards thuật ngữ Nội khoa Anh–Việt'
    ],
    keywords: 'clinical cases internal medicine samy azer ca lam sang noi khoa chan doan phan biet',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 95
  },
  {
    slug: 'passmedicine-mrcp2-endocrine-2025',
    category_slug: 'noi-tiet',
    title: 'PassMedicine MRCP Part II 2025 — Nội tiết học (Endocrinology)',
    short_title: 'MRCP Part II Nội tiết 2025',
    subtitle: 'PassMedicine MRCP Part II 2025 Endocrinology (Dr. Jamil Alrajhi) — 12 phần',
    badge: 'MRCP Part II 2025 · Endocrine',
    accent: '#1e40af',
    level: 'sau-dai-hoc',
    stats: '12 phần · 61 slide · 120 MCQ · 40 Spot Test · 18 Tự luận · 80 Flashcards · 341 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 341 hình ảnh từ bộ PassMedicine MRCP Part II 2025 chuyên ngành Nội tiết: bệnh lý tuyến giáp, thượng thận, tuyến yên, đái tháo đường, rối loạn canxi – cận giáp, hạ đường huyết và hội chứng MEN.',
    highlights: [
      'Trọn bộ 12 phần (254 mục) 100% nội dung câu hỏi & giải thích MRCP 2025 kèm 341 hình ảnh',
      '120 câu MCQ tình huống lâm sàng chuẩn MRCP Part II, 40 Spot Test & 18 Tự luận Rubric 10 điểm',
      '61 Slide tổng hợp phác đồ NICE/MRCP & 80 Flashcards thuật ngữ Nội tiết học Anh–Việt'
    ],
    keywords: 'passmedicine mrcp part ii 2025 endocrine noi tiet tuyen giap thuong than tuyen yen dai thao duong',
    app_type: 'zip',
    price_vnd: 20000,
    sort_order: 96
  },
  {
    slug: 'fishman-pulmonary-diseases-5e',
    category_slug: 'ho-hap',
    title: 'Bệnh học Phổi & Hô hấp Fishman (Ấn bản 5)',
    short_title: 'Fishman Hô hấp 5e',
    subtitle: "Fishman's Pulmonary Diseases and Disorders, 5th Ed. — 20 phần · 153 chương",
    badge: 'Đại giáo trình · Fishman 5e',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '20 phần · 401 mục · 81 slide · 140 MCQ · 50 Spot Test · 20 Tự luận · 100 Flashcards · 1.577 ảnh',
    description: 'Đại giáo trình Hô hấp kinh điển Fishman Ấn bản 5 trích xuất 100% nội dung tiếng Việt và 1.577 hình ảnh X-quang, CT ngực, giải phẫu bệnh & biểu đồ: sinh lý hô hấp, COPD, hen, bệnh phổi kẽ (ILD), tăng áp phổi, ung thư phổi, nhiễm trùng phổi và hồi sức thông khí cơ học.',
    highlights: [
      'Đọc trọn bộ 20 phần (401 mục) 100% nội dung tiếng Việt kèm 1.577 hình ảnh minh họa chất lượng cao',
      '140 câu MCQ chuyên khoa Hô hấp, 50 Spot Test hình ảnh ngực/bệnh học & 20 Tự luận Rubric 10 điểm',
      '81 Slide bài giảng trọng tâm & 100 Flashcards thuật ngữ Hô hấp – Hồi sức Anh–Việt'
    ],
    keywords: 'fishman pulmonary diseases disorders 5e benh hoc phoi ho hap copd hen ild tang ap phoi tho may',
    app_type: 'zip',
    is_featured: true,
    price_vnd: 30000,
    sort_order: 97
  },
  {
    slug: 'techniques-evaluation-hair-diseases',
    category_slug: 'da-lieu',
    title: 'Kỹ thuật Đánh giá và Xử trí Bệnh lý Tóc',
    short_title: 'Kỹ thuật Đánh giá Bệnh Tóc',
    subtitle: 'Techniques in the Evaluation and Management of Hair Diseases — 12 chương',
    badge: 'Bệnh lý Tóc · Kỹ thuật & Điều trị',
    accent: '#0d7377',
    level: 'sau-dai-hoc',
    stats: '12 chương · 49 slide · 72 MCQ · 36 Spot Test · 12 Tự luận · 70 Flashcards · 173 ảnh',
    description: 'Ứng dụng tự học 100% nội dung và 173 hình ảnh về các kỹ thuật thăm khám, đánh giá và điều trị bệnh lý tóc: trichoscopy, trichogram, sinh thiết da đầu, laser, lăn kim, PRP, ức chế JAK và mỹ phẩm tóc.',
    highlights: [
      'Trọn bộ 12 chương 100% nội dung tiếng Việt kèm 173 ảnh lâm sàng & trichoscopy sắc nét',
      '72 câu MCQ chuẩn sau đại học, 36 Spot Test hình ảnh & 12 Tự luận Rubric 10 điểm',
      '49 Slide bài giảng & 70 Flashcards thuật ngữ Bệnh lý Tóc Anh–Việt'
    ],
    keywords: 'techniques evaluation management hair diseases trichoscopy trichogram prp jak microneedling rung toc',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 98
  },
  {
    slug: 'minimally-invasive-aesthetic-da-costa',
    category_slug: 'tham-my-noi-khoa',
    title: 'Thủ thuật Thẩm mỹ Xâm lấn Tối thiểu (Adilson Da Costa)',
    short_title: 'Thẩm mỹ Xâm lấn Tối thiểu (Da Costa)',
    subtitle: 'Minimally Invasive Aesthetic Procedures: A Guide for Dermatologists and Plastic Surgeons — 18 chương',
    badge: 'Adilson Da Costa · Thẩm mỹ',
    accent: '#6d28d9',
    level: 'sau-dai-hoc',
    stats: '18 chương · 171 mục · 73 slide · 108 MCQ · 45 Spot Test · 18 Tự luận · 90 Flashcards · 1.154 ảnh',
    description: 'Cẩm nang toàn diện 100% nội dung và 1.154 hình ảnh về các thủ thuật thẩm mỹ nội khoa xâm lấn tối thiểu cho bác sĩ Da liễu & Phẫu thuật Tạo hình: peel hóa học, botulinum toxin, chất làm đầy, căng chỉ, laser, PRP và mesotherapy.',
    highlights: [
      'Trọn bộ 18 chương (171 mục) 100% nội dung tiếng Việt kèm 1.154 hình ảnh lâm sàng & kỹ thuật tiêm',
      '108 câu MCQ thực hành thẩm mỹ, 45 Spot Test nhận diện mốc giải phẫu/kỹ thuật & 18 Tự luận Rubric 10 điểm',
      '73 Slide bài giảng & 90 Flashcards thuật ngữ Da liễu Thẩm mỹ Anh–Việt'
    ],
    keywords: 'minimally invasive aesthetic procedures adilson da costa filler botox peel cang chi laser mesotherapy tham my',
    app_type: 'zip',
    is_featured: true,
    is_paid: 0,
    price_vnd: 25000,
    sort_order: 99
  },
  {
    slug: 'browns-skin-minor-surgery-5e',
    category_slug: 'ngoai-tong-quat',
    title: "Phẫu thuật Da & Tiểu phẫu Ngoại Da liễu Brown (Ấn bản 5)",
    short_title: "Brown's Tiểu phẫu Da 5e",
    subtitle: "Brown's Skin & Minor Surgery: A Text and Colour Atlas, 5th Ed. — 4 Phần · 26 chương",
    badge: "Brown's 5e · Tiểu phẫu Da",
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '26 chương · 390 mục · 74 slide · 112 MCQ · 50 Spot Test · 28 Tự luận · 93 Flashcards · 724 ảnh',
    description: 'Atlas thực hành tiểu phẫu da kinh điển Ấn bản 5 trích xuất 100% nội dung 4 phần (26 chương) và 724 hình ảnh: cơ sở vật chất, kiểm soát nhiễm trùng, gây tê tại chỗ, đường rạch – khâu da, sinh thiết – cắt u da, phẫu thuật bàn tay, thắt ống dẫn tinh, phẫu thuật móng và phẫu thuật điện.',
    highlights: [
      'Trọn bộ 4 phần – 26 chương (390 mục) 100% nội dung tiếng Việt kèm 724 hình ảnh & sơ đồ minh họa từng bước phẫu thuật',
      '112 câu MCQ ngoại da liễu, 50 Spot Test nhận diện kỹ thuật/dụng cụ & 28 Tự luận Rubric 10 điểm',
      '74 Slide bài giảng & 93 Flashcards thuật ngữ Phẫu thuật Da Anh–Việt'
    ],
    keywords: 'brown skin minor surgery 5e jonathan botting tieu phau da khau da gay te sinh thiet u da',
    app_type: 'zip',
    price_vnd: 20000,
    sort_order: 100
  },
  {
    slug: 'dermoscopy-hair-scalp-tosti-1e',
    category_slug: 'da-lieu',
    title: 'Soi da Bệnh lý Tóc & Da đầu: Đối chiếu Lâm sàng – GPB (Tosti 1e)',
    short_title: 'Soi da Tóc & Da đầu (Tosti 1e)',
    subtitle: 'Dermoscopy of Hair and Scalp Disorders with Clinical and Pathological Correlations — 17 chương',
    badge: 'Antonella Tosti · Hair & Scalp',
    accent: '#115e59',
    level: 'sau-dai-hoc',
    stats: '17 chương · 52 slide · 85 MCQ · 36 Spot Test · 17 Tự luận · 65 Flashcards · 231 ảnh',
    description: 'Atlas kinh điển của Antonella Tosti đối chiếu soi da (trichoscopy), lâm sàng và giải phẫu bệnh các rối loạn tóc – da đầu: rụng tóc từng mảng, AGA, rụng tóc sẹo, nấm da đầu và bất thường thân tóc.',
    highlights: [
      'Trọn bộ 17 chương 100% nội dung tiếng Việt kèm 231 ảnh trichoscopy & mô bệnh học đối chiếu',
      '85 câu MCQ chuyên khoa, 36 Spot Test soi da đầu & 17 Tự luận Rubric 10 điểm',
      '52 Slide bài giảng & 65 Flashcards thuật ngữ Trichoscopy Anh–Việt'
    ],
    keywords: 'dermoscopy hair scalp disorders antonella tosti 1e trichoscopy mo benh hoc soi da dau toc',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 101
  },
  {
    slug: 'hair-transplantation-avram-rogers',
    category_slug: 'tham-my-noi-khoa',
    title: 'Phẫu thuật Cấy tóc (Marc R. Avram & Nicole E. Rogers)',
    short_title: 'Phẫu thuật Cấy tóc (Avram)',
    subtitle: 'Hair Transplantation (Marc R. Avram, Nicole E. Rogers) — 10 chương',
    badge: 'Avram & Rogers · Cấy tóc',
    accent: '#7c3aed',
    level: 'sau-dai-hoc',
    stats: '10 chương · 41 slide · 60 MCQ · 30 Spot Test · 12 Tự luận · 60 Flashcards · 121 ảnh',
    description: 'Sách chuyên khảo Phẫu thuật Cấy tóc của Marc R. Avram & Nicole E. Rogers trích xuất 100% nội dung và 121 hình ảnh: đánh giá vùng cho, thiết kế đường chân tóc, kỹ thuật FUT/FUE, cấy lông mày/mi và xử trí biến chứng.',
    highlights: [
      'Trọn bộ 10 chương 100% nội dung tiếng Việt kèm 121 ảnh phẫu thuật cấy tóc thực tế',
      '60 câu MCQ phẫu thuật cấy tóc, 30 Spot Test hình ảnh & 12 Tự luận Rubric 10 điểm',
      '41 Slide bài giảng & 60 Flashcards thuật ngữ Cấy tóc FUT/FUE Anh–Việt'
    ],
    keywords: 'hair transplantation marc avram nicole rogers cay toc fut fue duong chan toc vung cho',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 102
  },
  {
    slug: 'systemic-drug-treatment-dermatology-2e',
    category_slug: 'da-lieu',
    title: 'Sổ tay Điều trị Thuốc Toàn thân trong Da liễu (Ấn bản 2)',
    short_title: 'Thuốc Toàn thân Da liễu 2e (Wakelin)',
    subtitle: 'Handbook of Systemic Drug Treatment in Dermatology, 2nd Ed. — 16 chương',
    badge: 'Wakelin & Maibach · 2nd Ed.',
    accent: '#0f766e',
    level: 'sau-dai-hoc',
    stats: '16 chương · 72 mục · 49 slide · 96 MCQ · 16 Tự luận · 80 Flashcards',
    description: 'Cẩm nang kê đơn thuốc toàn thân trong da liễu Ấn bản 2 (Sarah H. Wakelin, Howard I. Maibach, Clive B. Archer) trích xuất 100% nội dung: chỉ định, liều dùng, chống chỉ định, tương tác thuốc và phác đồ theo dõi xét nghiệm.',
    highlights: [
      'Trọn bộ 16 chương (72 mục) 100% nội dung chi tiết từng nhóm thuốc toàn thân da liễu',
      '96 câu MCQ thực hành kê đơn an toàn & 16 Case tự luận xử trí độc tính Rubric 10 điểm',
      '49 Slide bảng tổng hợp liều/theo dõi & 80 Flashcards hoạt chất – cơ chế Anh–Việt'
    ],
    keywords: 'handbook systemic drug treatment dermatology 2e wakelin maibach methotrexate isotretinoin cyclosporin biologics',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 103
  },
  {
    slug: 'textbook-critical-care-8e-vincent',
    category_slug: 'hoi-suc-tich-cuc',
    title: 'Bệnh học Hồi sức Tích cực (Textbook of Critical Care 8e)',
    short_title: 'Critical Care 8e (Vincent)',
    subtitle: 'Textbook of Critical Care, 8th Ed. (2024) — 15 phần · 360 mục',
    badge: 'Đại giáo trình · Critical Care 8e',
    accent: '#b91c1c',
    level: 'sau-dai-hoc',
    stats: '15 phần · 360 mục · 76 slide · 150 MCQ · 45 Spot Test · 15 Tự luận · 103 Flashcards · 225 ảnh',
    description: 'Đại giáo trình Hồi sức Tích cực kinh điển Ấn bản 8 (2024) của Jean-Louis Vincent, Frederick A. Moore, Rinaldo Bellomo & John J. Marini trích xuất 100% nội dung tiếng Việt và 225 hình ảnh: suy hô hấp, ECMO, sốc, hồi sức tim mạch, thận, thần kinh, nhiễm khuẩn ICU và đạo đức cuối đời.',
    highlights: [
      'Đọc trọn bộ 15 phần (360 mục) 100% nội dung tiếng Việt kèm 225 hình ảnh & biểu đồ ICU sắc nét',
      '150 câu MCQ tình huống hồi sức chuyên sâu, 45 Spot Test hình ảnh & 15 Tự luận Rubric 10 điểm',
      '76 Slide bài giảng trọng tâm & 103 Flashcards thuật ngữ Hồi sức Tích cực Anh–Việt'
    ],
    keywords: 'textbook critical care 8e vincent moore bellomo marini hoi suc tich cuc icu ecmo soc nhiem khuan tho may',
    app_type: 'zip',
    is_featured: true,
    is_paid: 0,
    price_vnd: 30000,
    sort_order: 104
  },
  {
    slug: 'medical-english-clear-simple-hull',
    category_slug: 'tieng-anh-y-khoa',
    title: 'Tiếng Anh Y khoa Rõ ràng & Đơn giản (Melodie Hull)',
    short_title: 'Medical English Clear & Simple',
    subtitle: 'Medical English Clear and Simple (Melodie Hull) — 8 Units · 142 bài học song ngữ',
    badge: 'Melodie Hull · Medical English',
    accent: '#4f46e5',
    level: 'co-ban',
    stats: '8 Units · 142 bài học song ngữ · 88 MCQ · 24 Spot Test · 8 Tự luận · 126 Từ vựng IPA · 43 ảnh',
    description: 'Giáo trình Tiếng Anh Y khoa giao tiếp và lâm sàng Bắc Mỹ (Melodie Hull, F.A. Davis) trích xuất 100% nội dung song ngữ Anh–Việt, phát âm chuẩn Web Speech, thẻ từ vựng IPA, 43 hình minh họa giải phẫu và bài tập trắc nghiệm từng bài học.',
    highlights: [
      'Đọc song ngữ Anh–Việt 8 Units (142 bài học) kèm nút phát âm chuẩn và chế độ ẩn tiếng Việt luyện đọc',
      '88 câu MCQ giao tiếp lâm sàng & an toàn dùng thuốc, 24 Spot Test hình ảnh & 8 Tự luận Rubric 10 điểm',
      '126 từ vựng y khoa kèm phiên âm IPA, giải thích tiếng Việt và bài tập kiểm tra cuối mỗi bài'
    ],
    keywords: 'medical english clear simple melodie hull tieng anh y khoa giao tiep dieu duong bac si song ngu ipa',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 105
  },
  {
    slug: 'bates-physical-examination-14e',
    category_slug: 'ky-nang-lam-sang',
    title: 'Cẩm nang Khám Lâm sàng & Hỏi Bệnh sử Bates (Ấn bản 14)',
    short_title: 'Bates Khám Lâm sàng 14e',
    subtitle: "Bates' Guide to Physical Examination and History Taking, 14th Ed. (2026) — 30 chương",
    badge: 'Đại giáo trình · Bates 14e',
    accent: '#0f4c81',
    level: 'sau-dai-hoc',
    stats: '30 chương · 361 mục · 76 slide · 120 MCQ · 45 Spot Test · 15 Tự luận · 105 Flashcards · 1.309 ảnh',
    description: 'Giáo trình kinh điển hàng đầu về kỹ năng hỏi bệnh sử, khám thực thể theo vùng và khám các nhóm dân số đặc biệt (Ấn bản 14 năm 2026, bổ sung Siêu âm tại chỗ POCUS) với 100% nội dung tiếng Việt và 1.309 hình ảnh sắc nét.',
    highlights: [
      'Đọc trọn bộ 30 chương (361 mục) 100% nội dung tiếng Việt kèm 1.309 hình ảnh hướng dẫn khám thực thể',
      '120 câu MCQ lâm sàng, 45 ca Spot Test OSCE & 15 câu Tự luận Rubric 10 điểm',
      '76 Slide bài giảng trọng tâm & 105 Flashcards thuật ngữ Khám Lâm sàng Anh–Việt'
    ],
    keywords: 'bates guide physical examination history taking 14e soriano kham lam sang hoi benh su pocus osce',
    app_type: 'zip',
    is_featured: true,
    is_paid: 0,
    price_vnd: 30000,
    sort_order: 106
  },
  {
    slug: 'bedside-clinics-medicine-part2-kundu',
    category_slug: 'noi-tong-quat',
    title: 'Thực hành Lâm sàng Tại giường trong Nội khoa — Phần II (Kundu 9e)',
    short_title: 'Bedside Clinics Part II (Kundu)',
    subtitle: 'Bedside Clinics in Medicine Part II, 9th Ed. (2024) — 7 chương · 345 ảnh',
    badge: 'Arup Kumar Kundu · 9e Part II',
    accent: '#0e7490',
    level: 'sau-dai-hoc',
    stats: '7 chương · 129 mục · 41 slide · 70 MCQ · 35 Spot Test · 10 Tự luận · 70 Flashcards · 345 ảnh',
    description: 'Cẩm nang tích hợp lâm sàng – cận lâm sàng tại giường nổi tiếng của Arup Kumar Kundu (Ấn bản 9): dụng cụ thủ thuật, mẫu bệnh phẩm, X-quang ngực – bụng – sọ, ECG, cấp cứu nội khoa, thuốc thiết yếu và phân tích biểu đồ xét nghiệm.',
    highlights: [
      'Trọn bộ 7 chương (129 mục) 100% nội dung tiếng Việt kèm 345 hình ảnh X-quang, ECG, dụng cụ và bệnh phẩm',
      '70 câu MCQ thực hành tại giường, 35 ca Spot Test hình ảnh & 10 Tự luận Rubric 10 điểm',
      '41 Slide bài giảng & 70 Flashcards thuật ngữ Lâm sàng – Cận lâm sàng Anh–Việt'
    ],
    keywords: 'bedside clinics medicine kundu 9e part 2 x-quang ecg dung cu thu thuat cap cuu noi khoa',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 107
  },
  {
    slug: 'cases-clinical-medicine-nejm-taichman',
    category_slug: 'noi-tong-quat',
    title: 'Ca Lâm sàng Y học Nội khoa NEJM (Darren Taichman)',
    short_title: 'NEJM Cases (Taichman 2024)',
    subtitle: 'Cases in Clinical Medicine (NEJM Group, 2024) — 11 chuyên đề & ca bệnh',
    badge: 'NEJM · Darren Taichman (2024)',
    accent: '#1d4ed8',
    level: 'sau-dai-hoc',
    stats: '11 ca/chuyên đề · 21 mục · 31 slide · 55 MCQ · 16 Spot Test · 10 Tự luận · 55 Flashcards · 18 ảnh',
    description: 'Tuyển tập các ca lâm sàng kinh điển và hồ sơ bệnh án Bệnh viện Đa khoa Massachusetts (MGH) trên Tạp chí Y học New England (NEJM): SIAD, hen phế quản, ngừng tim – sốc tim, kháng insulin, rung nhĩ, bệnh thận mạn và hình ảnh lâm sàng.',
    highlights: [
      'Đọc trọn bộ 11 chuyên đề & ca bệnh NEJM 2024 bằng tiếng Việt kèm 18 hình ảnh lâm sàng – giải phẫu bệnh',
      '55 câu MCQ lập luận chẩn đoán, 16 ca Spot Test hình ảnh & 10 Tự luận Rubric 10 điểm',
      '31 Slide phân tích ca bệnh & 55 Flashcards thuật ngữ Nội khoa NEJM Anh–Việt'
    ],
    keywords: 'cases clinical medicine nejm darren taichman mgh ca lam sang noi khoa siad',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 108
  },
  {
    slug: 'cellular-molecular-immunology-abbas',
    category_slug: 'duoc-ly-mien-dich',
    title: 'Miễn dịch học Tế bào và Phân tử (Abbas 11e)',
    short_title: 'Miễn dịch học Abbas 11e',
    subtitle: 'Cellular and Molecular Immunology, 11th Ed. (2026) — 22 chương · 342 ảnh',
    badge: 'Đại giáo trình · Abbas 11e',
    accent: '#0369a1',
    level: 'sau-dai-hoc',
    stats: '22 chương · 253 mục · 67 slide · 110 MCQ · 40 Spot Test · 14 Tự luận · 86 Flashcards · 342 ảnh',
    description: 'Đại giáo trình Miễn dịch học kinh điển của Abul K. Abbas (Ấn bản 11 năm 2026): miễn dịch bẩm sinh, MHC, thụ thể tế bào T/B, miễn dịch dịch thể – tế bào, dung nạp miễn dịch, tự miễn, ghép tạng, miễn dịch khối u, dị ứng và suy giảm miễn dịch.',
    highlights: [
      'Đọc trọn bộ 22 chương (253 mục) 100% nội dung tiếng Việt kèm 342 sơ đồ cơ chế miễn dịch sắc nét',
      '110 câu MCQ chuẩn Sau đại học, 40 Spot Test sơ đồ cơ chế & 14 Tự luận Rubric 10 điểm',
      '67 Slide bài giảng chuyên sâu & 86 Flashcards thuật ngữ Miễn dịch học Anh–Việt'
    ],
    keywords: 'cellular molecular immunology abbas 11e mien dich hoc te bao phan tu mhc khang the',
    app_type: 'zip',
    is_featured: true,
    price_vnd: 30000,
    sort_order: 109
  },
  {
    slug: 'classification-drugs-pharmacology-udaykumar',
    category_slug: 'duoc-ly-mien-dich',
    title: 'Phân loại Thuốc trong Dược lý học (Padmaja Udaykumar)',
    short_title: 'Phân loại Thuốc (Udaykumar)',
    subtitle: 'Classification of Drugs in Pharmacology (2026) — 11 chương · 200 ảnh',
    badge: 'Padmaja Udaykumar · 2026',
    accent: '#0d7377',
    level: 'co-ban',
    stats: '11 chương · 56 mục · 39 slide · 75 MCQ · 30 Spot Test · 11 Tự luận · 75 Flashcards · 200 ảnh',
    description: 'Sổ tay hệ thống hóa phân loại thuốc theo cơ chế tác dụng và hệ cơ quan (Padmaja Udaykumar 2026): thần kinh tự chủ, tim mạch, thần kinh trung ương, hô hấp, tiêu hóa, huyết học, hóa trị kháng khuẩn – ung thư và nội tiết.',
    highlights: [
      'Trọn bộ 11 chương (56 mục) 100% nội dung tiếng Việt kèm 200 sơ đồ phân loại & cơ chế thuốc',
      '75 câu MCQ phân loại – chỉ định thuốc, 30 Spot Test sơ đồ & 11 Tự luận Rubric 10 điểm',
      '39 Slide tổng hợp & 75 Flashcards thuật ngữ Dược lý học Anh–Việt'
    ],
    keywords: 'classification drugs pharmacology padmaja udaykumar phan loai thuoc duoc ly hoc',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 110
  },
  {
    slug: 'family-medicine-ambulatory-mengel',
    category_slug: 'y-hoc-gia-dinh',
    title: 'Y học Gia đình: Chăm sóc Ngoại trú & Dự phòng (LANGE 5e)',
    short_title: 'Y học Gia đình (Mengel LANGE)',
    subtitle: 'Family Medicine: Ambulatory Care and Prevention, 5th Ed. — 10 phần · 394 mục',
    badge: 'LANGE 5e · Mengel & Schwiebert',
    accent: '#1e40af',
    level: 'sau-dai-hoc',
    stats: '10 phần · 394 mục · 61 slide · 100 MCQ · 16 Spot Test · 12 Tự luận · 89 Flashcards · 69 ảnh',
    description: 'Cẩm nang Y học Gia đình LANGE Ấn bản 5 bao phủ toàn diện tiếp cận triệu chứng ngoại trú thường gặp, quản lý bệnh mạn tính, rối loạn tâm thần, sức khỏe sinh sản và y học dự phòng.',
    highlights: [
      'Đọc trọn bộ 10 phần (394 mục) 100% nội dung tiếng Việt kèm 69 hình ảnh – bảng biểu lâm sàng',
      '100 câu MCQ ngoại trú, 16 ca Spot Test & 12 câu Tự luận/Case lâm sàng Rubric 10 điểm',
      '61 Slide trọng tâm & 89 Flashcards thuật ngữ Y học Gia đình Anh–Việt'
    ],
    keywords: 'family medicine ambulatory care prevention lange 5e mengel y hoc gia dinh ngoai tru du phong',
    app_type: 'zip',
    price_vnd: 30000,
    sort_order: 111
  },
  {
    slug: 'kumar-clark-cases-clinical-medicine',
    category_slug: 'noi-tong-quat',
    title: 'Ca Lâm sàng Nội khoa Kumar & Clark (Ấn bản 5)',
    short_title: 'Kumar & Clark Cases 5e',
    subtitle: "Kumar & Clark's Cases in Clinical Medicine, 5th Ed. (2026) — 15 chương · 120 ảnh",
    badge: 'Kumar & Clark · 5th Ed. (2026)',
    accent: '#0f4c81',
    level: 'sau-dai-hoc',
    stats: '15 chương · 276 mục · 46 slide · 80 MCQ · 30 Spot Test · 12 Tự luận · 70 Flashcards · 120 ảnh',
    description: 'Bộ ca lâm sàng Nội khoa kinh điển Kumar & Clark Ấn bản 5 (2026): cấp cứu – độc chất, tim mạch, hô hấp, tiêu hóa – gan mật, thận – tiết niệu, thần kinh, nội tiết, huyết học, nhiễm khuẩn, da liễu và lão khoa.',
    highlights: [
      'Trọn bộ 15 chương (276 mục) 100% nội dung tiếng Việt kèm 120 hình ảnh X-quang, ECG và lâm sàng',
      '80 câu MCQ tình huống lâm sàng, 30 Spot Test hình ảnh & 12 Tự luận Rubric 10 điểm',
      '46 Slide tổng kết ca bệnh & 70 Flashcards thuật ngữ Nội khoa Anh–Việt'
    ],
    keywords: 'kumar clark cases clinical medicine 5e 2026 ca lam sang noi khoa',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 112
  },
  {
    slug: 'principles-pharmacology-moini',
    category_slug: 'duoc-ly-mien-dich',
    title: 'Nguyên lý Dược lý học Lâm sàng (Jahangir Moini 2026)',
    short_title: 'Nguyên lý Dược lý (Moini 2026)',
    subtitle: 'Principles of Pharmacology (Jahangir Moini, 2026) — 37 chương · 73 ảnh',
    badge: 'Jahangir Moini · Dược lý (2026)',
    accent: '#0f766e',
    level: 'co-ban',
    stats: '37 chương · 156 mục · 49 slide · 90 MCQ · 28 Spot Test · 10 Tự luận · 79 Flashcards · 73 ảnh',
    description: 'Giáo trình Nguyên lý Dược lý học hiện đại (2026) gồm 37 chương: dược động học, dược lực học, tương tác thuốc, an toàn dùng thuốc và dược lý lâm sàng đầy đủ các hệ cơ quan.',
    highlights: [
      'Đọc trọn bộ 37 chương (156 mục) 100% nội dung tiếng Việt kèm 73 sơ đồ cơ chế dược lý',
      '90 câu MCQ cơ chế & chỉ định thuốc, 28 Spot Test hình ảnh & 10 Tự luận Rubric 10 điểm',
      '49 Slide hệ thống hóa & 79 Flashcards thuật ngữ Dược lý Anh–Việt'
    ],
    keywords: 'principles pharmacology jahangir moini 2026 nguyen ly duoc ly hoc lam sang',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 113
  },
  {
    slug: 'step-up-family-medicine-ellis',
    category_slug: 'y-hoc-gia-dinh',
    title: 'Step-Up to Family Medicine (Robert V. Ellis)',
    short_title: 'Step-Up Family Medicine',
    subtitle: 'Step-Up to Family Medicine (Wolters Kluwer) — 18 chương · 101 ảnh',
    badge: 'Step-Up Series · Robert V. Ellis',
    accent: '#2563eb',
    level: 'sau-dai-hoc',
    stats: '18 chương · 140 mục · 55 slide · 90 MCQ · 30 Spot Test · 12 Tự luận · 80 Flashcards · 101 ảnh',
    description: 'Giáo trình ôn thi Y học Gia đình súc tích theo hệ thống Step-Up: chăm sóc dự phòng, tiếp cận triệu chứng thường gặp, bệnh lý các hệ cơ quan, sản phụ khoa, nhi khoa, da liễu và lão khoa.',
    highlights: [
      'Trọn bộ 18 chương (140 mục) 100% nội dung tiếng Việt kèm 101 hình ảnh – lưu đồ lâm sàng',
      '90 câu MCQ ôn thi Y học Gia đình, 30 Spot Test hình ảnh & 12 Tự luận Rubric 10 điểm',
      '55 Slide tóm tắt nhanh & 80 Flashcards thuật ngữ Y học Gia đình Anh–Việt'
    ],
    keywords: 'step up family medicine robert ellis y hoc gia dinh on thi noi tru',
    app_type: 'zip',
    price_vnd: 15000,
    sort_order: 114
  },
  {
    slug: 'step-up-medicine-6e-agabegi',
    category_slug: 'noi-tong-quat',
    title: 'Step-Up to Medicine — Nội khoa Tổng hợp (Ấn bản 6)',
    short_title: 'Step-Up to Medicine 6e',
    subtitle: 'Step-Up to Medicine, 6th Ed. (Agabegi, 2024) — 13 chương · 163 ảnh',
    badge: 'Step-Up 6e · Agabegi (2024)',
    accent: '#1e3a8a',
    level: 'sau-dai-hoc',
    stats: '13 chương · 190 mục · 66 slide · 110 MCQ · 36 Spot Test · 13 Tự luận · 100 Flashcards · 163 ảnh',
    description: 'Cẩm nang ôn thi Nội khoa nổi tiếng Step-Up to Medicine Ấn bản 6 (2024): tim mạch, hô hấp, tiêu hóa, nội tiết, thần kinh, cơ xương khớp, thận – điện giải, huyết học, nhiễm khuẩn, ngoại trú và phụ lục X-quang/ECG.',
    highlights: [
      'Đọc trọn bộ 13 chương (190 mục) 100% nội dung tiếng Việt kèm 163 sơ đồ & hình ảnh X-quang/ECG',
      '110 câu MCQ chuẩn Nội khoa, 36 Spot Test hình ảnh & 13 Tự luận Rubric 10 điểm',
      '66 Slide bài giảng trọng tâm & 100 Flashcards thuật ngữ Nội khoa Anh–Việt'
    ],
    keywords: 'step up to medicine 6e agabegi 2024 noi khoa tong hop on thi',
    app_type: 'zip',
    is_featured: true,
    is_paid: 0,
    price_vnd: 30000,
    sort_order: 115
  },
  {
    slug: 'focused-history-taking-osce-mccollum',
    category_slug: 'ky-nang-lam-sang',
    title: 'Hướng dẫn Khai thác Bệnh sử Tập trung cho Kỳ thi OSCE (McCollum 2e)',
    short_title: 'Bệnh sử Tập trung OSCE (McCollum)',
    subtitle: 'The Easy Guide to Focused History Taking for OSCEs, 2nd Ed. — 12 chương',
    badge: 'David McCollum · OSCE 2e',
    accent: '#0369a1',
    level: 'co-ban',
    stats: '12 chương · 31 mục · 37 slide · 60 MCQ · 1 Spot Test · 12 Tự luận · 60 Flashcards',
    description: 'Cẩm nang thực chiến khai thác bệnh sử có trọng tâm và nhận diện dấu hiệu cờ đỏ cho các trạm thi OSCE thuộc 12 chuyên khoa: nội khoa, tim mạch, hô hấp, tiêu hóa, thần kinh, ngoại khoa, sản phụ khoa, nhi và tâm thần.',
    highlights: [
      'Trọn bộ 12 chương (31 mục) 100% nội dung tiếng Việt hệ thống hóa câu hỏi khai thác bệnh sử theo triệu chứng',
      '60 câu MCQ nhận diện cờ đỏ & lập luận bệnh sử, 12 tình huống Tự luận đóng vai OSCE Rubric 10 điểm',
      '37 Slide tóm tắt trạm thi OSCE & 60 Flashcards thuật ngữ Khai thác Bệnh sử Anh–Việt'
    ],
    keywords: 'easy guide focused history taking osce david mccollum 2e hoi benh su co do',
    app_type: 'zip',
    price_vnd: 10000,
    sort_order: 116
  }
];

const MAJOR_TEXTBOOK_SLUGS = new Set([
  'bolognia',
  'rook',
  'fitzpatrick',
  'harrison',
  'harper-da-lieu-nhi',
  'fishman-pulmonary-diseases-5e',
  'textbook-critical-care-8e-vincent',
  'cellular-molecular-immunology-abbas',
  'bates-physical-examination-14e'
]);

const NON_MAJOR_TEXTBOOK_SLUGS = new Set([
  'dermatology-board-review-jain'
]);

function isMajorTextbook(app) {
  if (!app) return false;
  const slug = String(app.slug || '').trim().toLowerCase();
  if (NON_MAJOR_TEXTBOOK_SLUGS.has(slug)) return false;
  if (MAJOR_TEXTBOOK_SLUGS.has(slug)) return true;
  const badge = String(app.badge || '').trim().toLowerCase();
  return badge.startsWith('đại giáo trình');
}

function sortAppsWithMajorFirst(apps) {
  if (!Array.isArray(apps)) return [];
  return apps.slice().sort((a, b) => {
    const am = isMajorTextbook(a) ? 1 : 0;
    const bm = isMajorTextbook(b) ? 1 : 0;
    if (am !== bm) return bm - am;
    const af = Number(a.is_featured || 0) ? 1 : 0;
    const bf = Number(b.is_featured || 0) ? 1 : 0;
    if (af !== bf) return bf - af;
    const as = Number.isFinite(Number(a.sort_order)) ? Number(a.sort_order) : 9999;
    const bs = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 9999;
    if (as !== bs) return as - bs;
    return Number(b.id || 0) - Number(a.id || 0);
  });
}

module.exports = {
  SPECIALTY_GROUPS,
  SPECIALTIES,
  STUDY_APPS,
  MAJOR_TEXTBOOK_SLUGS,
  isMajorTextbook,
  sortAppsWithMajorFirst
};
