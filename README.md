# Tự học BS — Cổng Tự học Y khoa Tương tác (0đ/tháng)

Website dạy học và quản lý kho ứng dụng tự học tương tác (file `.html` đơn lẻ hoặc gói `.zip` nhiều file), ẩn danh hoàn toàn, tích hợp nhạc tập trung offline, tùy chọn thu phí VietQR + Webhook tự động và hỗ trợ 3 phương án vận hành miễn phí 0đ/tháng.

---

## 1. Khởi chạy trên máy tính (Local)
1. Nhấp đúp **`start-local.bat`** (hoặc chạy `npm start`).
2. Trình duyệt mở tại: `http://localhost:3000`
3. Trang quản trị & upload app: `http://localhost:3000/admin`
   - Tài khoản mặc định: `admin`
   - Mật khẩu mặc định: `tuhocbs2026` *(đổi ngay trong **Cài đặt & Mật khẩu** trước khi đưa lên mạng)*

---

## 2. Cách Upload App học & Thu phí (Tùy chọn)
1. Đăng nhập `/admin` → chọn **Upload App mới**.
2. Chọn 1 trong 3 hình thức:
   - **File `.html` / `.htm` đơn lẻ:** Tự động lưu thành `index.html`.
   - **Gói `.zip` nhiều file:** Chứa `index.html` kèm `data/`, `images/`, `assets/`... Hệ thống tự động bóc 1 lớp thư mục bọc ngoài nếu có, chặn Zip-Slip và lọc phần mở rộng nguy hiểm.
   - **Link ngoài:** Gắn trực tiếp URL tới app lưu ở nơi khác (`https://...`).
3. Nếu muốn bán/mở khóa app qua **VietQR**: vào **Đơn hàng & Thu phí** để nhập thông tin ngân hàng, bật thu phí và đánh dấu app thu phí.

---

## 3. Ba cách đưa Web lên mạng miễn phí (0đ/tháng)

### Cách 1: Mở link ngay từ máy tính này (Cloudflare Tunnel)
- Nhấp đúp **`start-online-tunnel.bat`** để tự tạo đường dẫn công khai dạng `https://...trycloudflare.com`.

### Cách 2: Xuất bản Web Tĩnh chạy 24/7 (Cloudflare Pages / GitHub Pages)
- Bấm nút **Xuất bản Web Tĩnh** trong Admin (hoặc nhấp đúp **`xuat-ban-web-tinh.bat`**) để đóng gói toàn bộ ra thư mục **`dist-static/`**, sau đó kéo thả lên Cloudflare Pages hoặc đẩy lên GitHub Pages.

### Cách 3: Chạy Node.js 24/7 trên Cloud (GitHub + Turso + Render)
1. Tạo 1 repo trống trên tài khoản GitHub ẩn danh/mới của bạn và 1 database miễn phí trên `turso.tech`.
2. Nhấp đúp **`deploy-cloud.bat`** để đẩy mã nguồn lên GitHub và đồng bộ dữ liệu lên Turso Cloud.
3. Trên Render.com chọn **New → Blueprint** trỏ vào repo GitHub vừa đẩy, điền `TURSO_DATABASE_URL` và `TURSO_AUTH_TOKEN`.
4. Khi cần sao lưu từ cloud về máy: nhấp đúp **`sao-luu-ve-may.bat`**.

---

## 4. Kiểm thử hệ thống
```cmd
npm test
```
