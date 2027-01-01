# HANDOFF — Bàn giao dự án Web **Tự học BS**

> **Tài liệu này dùng để bàn giao dự án web cho một AI / lập trình viên khác tiếp quản ngay lập tức.**  
> **Cập nhật lần cuối:** 2027-01-01 · **Commit HEAD:** `7a3fa1bb` (`main`) · **Không chứa bất kỳ khóa bí mật nào.**

---

## 0. Prompt khởi động nhanh (copy gửi cho AI mới)

> Hãy đọc toàn bộ file `e:\kiem tien\tu-hoc-bs\HANDOFF.md` trước khi làm việc.  
> Bạn đang tiếp quản dự án web **Tự học BS** tại `e:\kiem tien\tu-hoc-bs` (Node.js/Express + EJS + SQLite/Turso + Render).  
> Trước khi sửa code hoặc commit: chạy `git status` để kiểm tra phần WIP đang chưa commit (mục 8), **không bao giờ đọc/in/commit giá trị trong `.env` hay `db/.app_secret`**, giữ nguyên cơ chế ẩn danh (`anonymizeText`), bảo mật CSRF/session/paywall 30%, và chạy `npm test` sau khi chỉnh sửa.

---

## 1. Tổng quan nhanh

| Hạng mục | Thông tin |
|---|---|
| Tên dự án | **Tự học BS** — Cổng Tự học Y khoa Tương tác |
| Thư mục gốc web | `e:\kiem tien\tu-hoc-bs` |
| Git repo | `git@github.com:ngovpl-byte/tu-hoc-bs.git` (nhánh `main`) |
| URL production | `https://tu-hoc-bs.onrender.com` (health: `/health`) |
| Stack chính | Node.js `22` (Render), Express `4.21`, EJS `3.1`, `sql.js` (SQLite local) / Turso HTTP API (Cloud), `express-session`, `multer`, `adm-zip`, `bcryptjs`, `nodemailer`, `compression` |
| Chế độ dữ liệu | Tự động chọn **Turso Cloud** nếu có `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, nếu không dùng **Local SQLite** (`db/tuhocbs.db`) |
| Số lượng hiện tại (2027-01-01) | **41** chuyên khoa (`categories`), **137** app trong DB (đều published, **125** app đánh dấu `is_paid=1`), **125** thư mục trong `public/apps/`, **1** thành viên trên Turso (0 local), **6** đơn hàng trên Turso (5 local) |
| Kiểm thử | `npm test` (chạy `node tests/verify.js`) |
| CI/CD GitHub Actions | `.github/workflows/auto-deploy-render.yml` (deploy hook + health check; bỏ qua `**.md`), `.github/workflows/keep-alive.yml` (ping `/health` mỗi 10 phút) |

> **Lưu ý 2 thư mục cùng workspace `e:\kiem tien\`:** `english-medicine-ump-hcmc` và `medical_english_compendium` là thư mục xử lý/biên soạn dữ liệu sách tiếng Anh y khoa riêng, **không phải** server web. Dự án web chính nằm hoàn toàn trong `e:\kiem tien\tu-hoc-bs`.

---

## 2. Cấu trúc thư mục chính

```text
e:\kiem tien\tu-hoc-bs\
├── server.js                    # Entry point Express, middleware, session, mount routers, reminder scheduler
├── package.json                 # Scripts npm & dependencies
├── render.yaml                  # Blueprint deploy Render (free plan, node 22, healthCheckPath: /health)
├── .env.example                 # Mẫu biến môi trường (CHỈ xem file này, không commit .env)
├── .gitignore                   # Bỏ qua .env, node_modules/, db/*.db, db/.app_secret, tools/, dist-static/, backups/
├── README.md                    # Hướng dẫn sử dụng cơ bản
├── *.bat                        # Script tiện ích Windows (start-local, deploy-cloud, sao-luu-ve-may, xuat-ban-web-tinh, auto-deploy, vieneu TTS)
│
├── db/
│   ├── database.js              # Wrapper LocalSqlJsWrapper & TursoHttpWrapper, meta cache, schema, migration, seed
│   ├── loadEnv.js               # Nạp biến từ .env vào process.env
│   ├── seedCatalog.js           # Danh mục nhóm chuyên khoa (SPECIALTY_GROUPS), SPECIALTIES, STUDY_APPS mẫu
│   ├── sessionStore.js          # Lưu express-session vào bảng `sessions`
│   ├── tuhocbs.db               # (gitignored) SQLite cục bộ
│   └── .app_secret              # (gitignored) Khóa bí mật app cục bộ
│
├── middleware/
│   ├── auth.js                  # Guard quyền Admin / Member
│   └── security.js              # securityHeaders, CSRF, getAppSecret, getSafeBaseUrl, rate limiter, login brute-force block
│
├── routes/
│   ├── public.js                # Trang chủ, chuyên mục, viewer /hoc/:slug, mua sách dịch, hướng dẫn, SEO (robots/sitemap), /health
│   ├── auth.js                  # Đăng nhập Admin + Đăng ký/đăng nhập/tài khoản/đổi & quên mật khẩu thành viên
│   ├── admin.js                 # Dashboard, CRUD app (upload HTML/ZIP/link ngoài), chuyên mục, cài đặt, backup, orders, duyệt yêu cầu, phễu paywall
│   ├── payments.js              # API paywall, đơn VietQR, webhook SePay, webhook Telegram Bot, nhạc tập trung, tiến độ học cloud
│   └── tts.js                   # API đọc văn bản TTS (/api/tts/voices, /download, /synthesize)
│
├── services/
│   ├── appStorage.js            # Quản lý lưu/giải nén app upload (.html / .zip, chặn Zip-Slip)
│   ├── assetProxy.js            # Proxy app/music từ kho ngoài ASSETS_BASE + lọc ẩn danh `anonymizeText()`
│   ├── previewGate.js           # Giới hạn học thử 30% cho app trả phí (gate HTML/JS/JSON/data arrays + LRU cache)
│   ├── paymentService.js        # Cấu hình VietQR/SePay, tính giá hiệu lực, giảm giá thành viên, cookie mở khóa, đối soát chuyển khoản
│   ├── memberService.js         # Thành viên, yêu cầu mở khóa, duyệt hàng loạt, reset mật khẩu, đồng bộ tiến độ học
│   ├── telegramBot.js           # Gửi thông báo đơn/yêu cầu cho Admin, xử lý callback Telegram webhook, nhắc duyệt hàng ngày
│   ├── emailService.js          # Nodemailer SMTP: email cảm ơn + link Drive sách dịch, email quên mật khẩu
│   ├── staticExporter.js        # Đóng gói web tĩnh sang `dist-static/` (và helper `buildAppUrl`, `parseHighlights`)
│   └── ttsService.js            # Điều phối VieNeu Nano local daemon / remote TTS bridge / Microsoft Edge / fallback
│
├── views/
│   ├── partials/                # header.ejs, footer.ejs
│   ├── public/                  # home, category, viewer, buy-books, guide
│   ├── auth/                    # login (admin), member-login, member-register, member-account, member-forgot, member-reset
│   ├── admin/                   # dashboard, apps, app-form, categories, orders, settings + partials/
│   └── error.ejs
│
├── public/
│   ├── css/                     # style.css, admin.css
│   ├── js/                      # catalog-filter, focus-music-player, book-tts-reader, gemini-study,
│   │                            # neuro-learning, paywall-preview-gate, member-progress-sync, snow-effect, unlock-request
│   ├── images/                  # Ảnh giao diện, hero, emblem, favicon
│   ├── music/                   # 3 file MP3 Ghibli + playlist.js
│   └── apps/                    # 125 thư mục app tương tác cục bộ (mỗi app có index.html + data/ [+ images/])
│
├── scripts/
│   ├── sync-to-turso.js         # Đồng bộ từ db/tuhocbs.db lên Turso Cloud
│   ├── pull-backup-from-turso.js# Tải backup từ Turso Cloud về máy (`backups/`)
│   ├── export-static.js         # Xuất bản tĩnh `dist-static/`
│   ├── auto-deploy-watch.js     # Watcher tự commit/push lên GitHub -> Render
│   ├── install-auto-deploy-task.ps1 / run-auto-deploy-hidden.vbs
│   ├── vieneu_tts_daemon.py / tts-tunnel-bridge.js / install-tts-bridge-task.ps1
│   ├── attach_drive_links.py    # (untracked) Map link PDF Google Drive vào `book_drive_url`
│   └── *.py / *.json            # Script build/polish/audit nội dung các app sách
│
├── tests/verify.js              # Bộ test tự động (`npm test`)
├── tools/                       # (gitignored) Model VieNeu Nano ONNX, cloudflared.exe, token/log TTS bridge
└── .github/workflows/           # auto-deploy-render.yml, keep-alive.yml
```

---

## 3. Cơ sở dữ liệu (Schema & Lưu ý đồng bộ)

Các bảng chính (định nghĩa trong `db/database.js`):
- `users` — tài khoản Admin (`admin` / mặc định `tuhocbs2026` khi khởi tạo lần đầu, cần đổi ngay trên production).
- `categories` — chuyên khoa (có `group_slug` trỏ tới `SPECIALTY_GROUPS`: `noi-khoa`, `ngoai-khoa`, `san-phu-khoa`, `nhi-khoa`, `cap-cuu-hoi-suc`, `chuyen-khoa-le`, `co-so-ky-nang`).
- `apps` — metadata ứng dụng học (slug, title, category_id, app_type, external_url, is_featured, is_published, is_paid, price_vnd, free_preview_note, book_drive_url, view_count...).
- `app_orders` — đơn hàng VietQR / unlock key (order_code, unlock_key, app_slug, amount_vnd, customer_contact, telegram_chat_id, status, payment_ref, email_sent_at, member_id, discount_percent...).
- `members` — tài khoản thành viên.
- `unlock_requests` — yêu cầu xin mở khóa miễn phí do thành viên gửi (`status`: pending/approved/rejected...).
- `member_unlocks` — quyền mở khóa đã cấp (`member_id`, `app_slug`; `*` = combo toàn bộ).
- `password_resets` — token đặt lại mật khẩu (lưu `token_hash` + `expires_at`).
- `paywall_events` — *(WIP mới)* thống kê phễu 30% (`lock_hit`, `tab_buy`, `tab_req`, `tab_key`, `qr_created`).
- `member_progress` — *(WIP mới)* đồng bộ tiến độ học cloud theo `(member_id, app_slug)`.
- `settings` — cặp `key`/`value` cấu hình site, thanh toán, Telegram, SMTP, TTS remote.
- `sessions` — lưu phiên đăng nhập.

### Lưu ý lệch dữ liệu giữa DB và ổ đĩa local (bình thường, đừng xóa nhầm!)
1. **14 app có trong DB nhưng KHÔNG nằm trong `public/apps/`** — được phục vụ qua proxy `ASSETS_BASE` (`services/assetProxy.js`):
   - `bolognia`, `rook`, `fitzpatrick`, `harrison`, `100-ca-lam-sang-da-lieu`, `phau-thuat-mong-richert`, `benh-ly-mong-nhi-khoa-baran`, `tang-sac-to-rigopoulos`, `giam-sac-to-nicolaidou`, `botulinum-toxin-benedetto` *(alias sang folder `botulinum-toxin` trên ASSETS_BASE)*, `chat-lam-day-filler`, `dieu-chinh-filler-chao-cotofana`, `laser-da-lieu`, `nckh`.
2. **2 thư mục nằm trong `public/apps/` nhưng CHƯA được đăng ký trong DB** (cần kiểm tra nếu định publish):
   - `color-atlas-dermatopathology-grant-kels`
   - `less-common-skin-tumors-longo` *(hiện đang có thay đổi ảnh/nội dung chưa commit trong git)*
3. **Quan trọng khi chạy script Node cục bộ:** `require('./db/loadEnv')` sẽ nạp `.env` → kết nối thẳng **Turso Cloud production**! Nếu chỉ muốn test/thử nghiệm an toàn trên local, đặt `DB_PATH` trỏ file test và **không** nạp `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`.

---

## 4. Bản đồ Route / API

### Public (`routes/public.js`)
- `GET /health` — JSON `{ ok, mode, appsCount }`
- `GET /robots.txt`, `GET /sitemap.xml`
- `GET /` — Trang chủ catalog ứng dụng
- `GET /chuyen-muc/:slug` — Nhóm chuyên khoa hoặc chuyên khoa con (có 301 redirect cho một số slug cũ)
- `GET /hoc/:slug` — Trang viewer nhúng app qua iframe (`/apps/:slug/`)
- `GET /mua-sach-dich`, `GET /huong-dan`
- Static app route (trong `server.js`): `GET /apps/:slug/...` — đi qua `previewGate` trước khi serve file tĩnh hoặc fallback `assetProxy('/apps')`. Header luôn có `X-Robots-Tag: noindex, nofollow`.

### Auth & Thành viên (`routes/auth.js`)
- Admin: `GET/POST /auth/login`, `POST /auth/logout`
- Member: `GET/POST /auth/dang-ky`, `GET/POST /auth/dang-nhap`, `GET /auth/tai-khoan`, `POST /auth/doi-mat-khau`, `GET/POST /auth/quen-mat-khau`, `GET/POST /auth/dat-lai-mat-khau`, `POST /auth/dang-xuat`

### Admin (`routes/admin.js`, yêu cầu quyền Admin + CSRF)
- `GET /admin` — Dashboard
- Apps: `GET /admin/apps`, `GET/POST /admin/apps/new`, `GET/POST /admin/apps/:id/edit`, `POST /admin/apps/:id/toggle-publish`, `POST /admin/apps/:id/delete`
- Categories: `GET /admin/categories`, `POST /admin/categories/new`, `POST /admin/categories/:id/edit`, `POST /admin/categories/:id/delete`
- Settings & Backup: `GET/POST /admin/settings`, `POST /admin/settings/password`, `POST /admin/export-static`, `GET /admin/backup/json`, `GET /admin/backup/sqlite`
- Orders & Paywall: `GET /admin/orders`, `POST /admin/orders/settings`, `POST /admin/orders/settings/gen-token`, `POST /admin/orders/create-key`, `POST /admin/orders/:id/approve`, `POST /admin/orders/:id/cancel`, `POST /admin/orders/:id/resend-email`, `POST /admin/orders/email/test`, `POST /admin/orders/telegram/setup-webhook`, `POST /admin/orders/telegram/test`
- Requests & Members: `POST /admin/requests/:code/approve`, `POST /admin/requests/approve-batch` *(WIP)*, `POST /admin/requests/remind` *(WIP)*, `POST /admin/requests/:code/reject`, `POST /admin/requests/:code/revoke`, `POST /admin/members/:id/reset-password`

### Payments, Paywall, Progress & Nhạc (`routes/payments.js`)
- `GET /api/paywall/status`
- `GET/POST /api/paywall/requests` — thành viên xin mở khóa & polling trạng thái
- `POST /api/paywall/event` *(WIP)* — ghi nhận phễu chuyển đổi 30%
- `GET/POST /api/member/progress` *(WIP)* — đọc/lưu tiến độ học cloud
- `POST /api/paywall/orders`, `GET /api/paywall/orders/:code`, `GET /api/paywall/magic/:key`, `POST /api/paywall/redeem`
- `POST /api/payments/webhook` — webhook SePay / biến động số dư
- `POST /api/telegram/webhook` — webhook Telegram Bot (duyệt/từ chối/giao tiếp)
- `GET /api/music`, `GET /api/focus-music`

### TTS (`routes/tts.js`)
- `GET /api/tts/voices` (`?probe=1` để autostart daemon)
- `POST /api/tts/download` (chỉ Admin hoặc loopback local)
- `POST /api/tts/synthesize` (giới hạn 1.200 ký tự/lượt, rate limit 45 lượt/phút/IP)

---

## 5. Biến môi trường (CHỈ liệt kê tên biến)

Các biến đang có trong `.env` local:
`PORT`, `MAX_UPLOAD_MB`, `ASSETS_BASE`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.

Các biến khác được tham chiếu trong code / `render.yaml`:
- Core / Security: `NODE_ENV`, `DB_PATH`, `APPS_DIR`, `SESSION_SECRET`, `ADMIN_PASSWORD`, `COOKIE_SECURE`, `PUBLIC_BASE_URL`, `ALLOWED_HOSTS`, `DISABLE_REMINDER_SCHEDULER`
- Payment / VietQR: `PAYMENT_BANK_CODE`, `PAYMENT_ACCOUNT_NO`, `PAYMENT_ACCOUNT_NAME`, `SEPAY_WEBHOOK_TOKEN`
- Telegram / Email: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_BOT_SECRET`, `TELEGRAM_ADMIN_CHAT_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `BONUS_DRIVE_URL`
- TTS: `TTS_REMOTE_URL`, `TTS_BRIDGE_TOKEN`, `TTS_DAEMON_PORT`, `VIENEU_NANO_DIR`, `PYTHON_BIN`
- Deploy: `RENDER_DEPLOY_HOOK_URL`

> Nhiều cấu hình thanh toán, Telegram, SMTP và TTS remote cũng có thể chỉnh trực tiếp trong `/admin/orders` (lưu trong bảng `settings`).

---

## 6. Cơ chế quan trọng không được làm hỏng

1. **Thứ tự middleware trong `server.js`:** Các folder tĩnh thuần (`/css`, `/js`, `/images`, `/music`) phục vụ trước `sessionMiddleware`. **Không được** mount `express.static('public')` lên trước `createPreviewGateMiddleware(db, appsRoot)` — nếu làm vậy sẽ bypass paywall 30% của `/apps/:slug`!
2. **Dấu `/` cuối URL `/apps/:slug/`:** `server.js` redirect 301 `/apps/:slug` → `/apps/:slug/` để đường dẫn tương đối `./data/*.js` trong app luôn tải đúng.
3. **Ẩn danh (`services/assetProxy.js`):** Hàm `anonymizeText()` lọc thông tin cá nhân/tên nhóm cũ ra khỏi HTML/JS proxied và local text được `previewGate` đọc. Không xóa hoặc làm lộ thông tin cá nhân.
4. **Preview Gate (`services/previewGate.js`):** Cắt dữ liệu học thử (mặc định 30%, có `CHAPTER_GATE_CONFIG` riêng cho `bolognia`, `rook`, `harrison`), cache LRU tối đa 80 entries / 45 MB. Nhớ gọi `clearPreviewGateCache(slug)` khi sửa app/cài đặt paywall.
5. **Cookie & CSRF:** Form POST của Admin và Auth đều đi qua `verifyCsrf`. Cookie session bật `secure` khi `NODE_ENV=production` và `COOKIE_SECURE !== '0'`.
6. **Meta cache trong `db/database.js`:** `settings`, `categories`, `apps` được cache 30s và tự invalidate khi có câu lệnh `INSERT/UPDATE/DELETE/REPLACE/ALTER` tương ứng. `view_count` được gộp ghi định kỳ mỗi 20s (`incrementAppView`).
7. **Scheduler nhắc duyệt (`server.js`):** `startPendingReminderScheduler` chạy mỗi 30 phút, sau 08:00 giờ VN sẽ gửi nhắc Telegram nếu có `unlock_requests` đang `pending` (1 lần/ngày). Có thể tắt khi test bằng `DISABLE_REMINDER_SCHEDULER=1`.

---

## 7. Lệnh thường dùng

```powershell
# Cài phụ thuộc
npm install

# Chạy local (mặc định http://localhost:3000 ; nhớ kiểm tra .env vì nếu có Turso sẽ nối DB Cloud!)
npm start

# Chạy kiểm thử tự động (LUÔN chạy trước khi commit/bàn giao)
npm test

# Xuất web tĩnh ra dist-static/
npm run export-static

# Đồng bộ local SQLite -> Turso Cloud (CẨN THẬN: ghi đè dữ liệu cloud!)
npm run sync-turso

# Tải backup từ Turso Cloud về thư mục backups/
npm run backup

# Xem / chạy auto-deploy 1 lần (lưu ý: hiện không có Scheduled Task auto-deploy đang chạy)
node scripts/auto-deploy-watch.js --dry-run --once
```

Các file `.bat` hỗ trợ nhanh trên Windows: `start-local.bat`, `start-online-tunnel.bat`, `xuat-ban-web-tinh.bat`, `deploy-cloud.bat`, `sao-luu-ve-may.bat`, `tu-dong-deploy-render.bat`, `tat-tu-dong-deploy-render.bat`, `bat-giong-doc-vieneu-247.bat`.

---

## 8. Trạng thái WIP chưa commit tại thời điểm bàn giao

Khi bàn giao (2027-01-01 21:11), `git status` có **227 dòng thay đổi chưa commit**, chia thành 3 nhóm riêng biệt. AI mới cần kiểm tra diff, chạy `npm test`, và hỏi chủ dự án trước khi commit/push (đặc biệt **không commit gộp** nếu chưa kiểm tra xong):

1. **Tính năng web mới (15 file tracked + 1 file mới):**
   - Bảng `paywall_events` + `POST /api/paywall/event` + thống kê phễu chuyển đổi 30% trong `/admin/orders`
   - Bảng `member_progress` + `GET/POST /api/member/progress` + `public/js/member-progress-sync.js` (untracked) + tích hợp trong `views/public/viewer.ejs` và `views/auth/member-account.ejs`
   - Duyệt hàng loạt yêu cầu mở khóa (`POST /admin/requests/approve-batch`) + nhắc duyệt hàng ngày qua Telegram (`POST /admin/requests/remind`, `startPendingReminderScheduler` trong `server.js`)
   - File đã sửa: `db/database.js`, `server.js`, `routes/admin.js`, `routes/auth.js`, `routes/payments.js`, `routes/public.js`, `services/memberService.js`, `services/previewGate.js`, `services/telegramBot.js`, `public/js/paywall-preview-gate.js`, `views/admin/orders.ejs`, `views/auth/member-account.ejs`, `views/public/viewer.ejs`, `scripts/pull-backup-from-turso.js`, `tests/verify.js`
2. **Dữ liệu app `less-common-skin-tumors-longo` (~208 file ảnh + 2 file JS):**
   - Sửa `data/book_content.js`, `data/book_meta.js`
   - Xóa ảnh cũ `images/img_*.jpg` và thêm ảnh mới `images/fig_001.jpg` … `fig_102.jpg`
   - *Chú ý:* thư mục này hiện **chưa** được đăng ký trong DB.
3. **Script phụ trợ untracked:**
   - `scripts/attach_drive_links.py` — ánh xạ PDF Google Drive vào `book_drive_url` (tham chiếu file JSON scratch của 1 hội thoại cũ trên máy, có thể cần chỉnh đường dẫn trước khi chạy lại).

---

## 9. Quy trình an toàn khi AI mới thay đổi & deploy

1. Kiểm tra `git status` và `git diff` trước khi sửa để tránh ghi đè WIP.
2. **Không bao giờ** đọc/in/commit giá trị trong `.env`, `db/.app_secret`, `tools/.tts-bridge-token`.
3. Chạy `npm test` sau mọi thay đổi ở backend, route, service, paywall hoặc auth.
4. Nếu thêm/sửa bảng hoặc cột DB: cập nhật cả `SCHEMA_SQL` và `ensureMigrations()` trong `db/database.js` (và cập nhật `scripts/pull-backup-from-turso.js` nếu cần backup bảng mới).
5. Khi push lên `main`, Render tự deploy qua Blueprint (`autoDeploy: true` trong `render.yaml`) và GitHub Actions kiểm tra `https://tu-hoc-bs.onrender.com/health`. Kiểm tra trạng thái `/health` sau khi push.
6. Log `auto-deploy.log` ngừng từ `2026-12-28 12:43:47` và hiện **không** có Windows Scheduled Task nào đang chạy tự động đẩy code — an toàn để chỉnh sửa cục bộ mà không bị tự động push.
