# Hướng dẫn đưa Dream Ace lên mạng (Firebase + Cloudflare Pages)

Tài liệu ngắn gọn dành cho người mới, hướng dẫn từng bước thiết lập quản trị **Config online** trên Firebase và đưa game lên Cloudflare Pages.

---

## Phần A — Cấu hình trên Firebase Console

Mở [Firebase Console](https://console.firebase.google.com/) và chọn đúng dự án Firebase đang dùng trong `firebase-applet-config.json`.

### 1. Bật đăng nhập Google (cho Admin)
1. Ở thanh bên trái, chọn **Build → Authentication** → tab **Sign-in method**.
2. Nhấn **Add new provider** (hoặc chọn **Google** nếu đã có).
3. Bật **Enable**, chọn email hỗ trợ dự án (Project support email) rồi nhấn **Save**.
4. (Giữ nguyên **Anonymous** đang bật để tính năng Cloud Save của người chơi tiếp tục hoạt động.)

### 2. Thêm tên miền web vào Authorized domains
1. Vẫn trong **Authentication**, mở tab **Settings → Authorized domains**.
2. Nhấn **Add domain** và nhập tên miền web Cloudflare Pages của bạn (ví dụ: `ten-du-an.pages.dev` hoặc tên miền riêng nếu có).
3. Nhấn **Add**. Nếu thiếu bước này, nút **Đăng nhập Google** sẽ báo lỗi tên miền chưa được cấp quyền.

### 3. Xuất bản Firestore Security Rules
1. Ở thanh bên trái, chọn **Build → Firestore Database**.
2. Kiểm tra đúng database đang dùng (nếu có nhiều database, chọn đúng `firestoreDatabaseId` trong `firebase-applet-config.json`).
3. Mở tab **Rules**.
4. Mở file `firestore.rules` trong mã nguồn, sao chép toàn bộ nội dung dán vào ô soạn thảo trên Firebase Console rồi nhấn **Publish**.
5. Nên đọc lại quy tắc trước khi chia sẻ công khai để chắc chắn chỉ admin mới có quyền sửa `gameConfig`.

### 4. Tạo tài khoản Admin (`admins/<uid>`)
1. Mở game (trên bản dev hoặc bản public với `?admin=1` ở cuối địa chỉ web, ví dụ `https://ten-du-an.pages.dev/?admin=1`).
2. Nhấn **Admin** (hoặc mở **Admin CP → Hệ thống → Config online**), rồi nhấn **Đăng nhập Google**.
3. Lần đầu đăng nhập, game sẽ báo *"Tài khoản này chưa có quyền admin"* và hiển thị mã **UID** cùng nút **Sao chép**. Nhấn **Sao chép**.
4. Quay lại Firebase Console → **Firestore Database → Data**.
5. Nhấn **Start collection** → đặt Collection ID là `admins` → **Next**.
6. Ở ô **Document ID**, dán mã **UID** vừa sao chép.
7. Thêm một trường tùy chọn (ví dụ `role` kiểu `string`, giá trị `admin`) rồi nhấn **Save**.
8. Tải lại trang game: từ giờ tài khoản Google của bạn đã có quyền đưa **Config online** lên mạng và xem lịch sử 20 phiên bản.

---

## Phần B — Đưa game lên Cloudflare Pages

1. Đẩy mã nguồn mới nhất lên kho **GitHub** của bạn.
2. Đăng nhập [Cloudflare Dashboard](https://dash.cloudflare.com/) → chọn **Workers & Pages** → **Create** → tab **Pages** → **Connect to Git**.
3. Chọn kho GitHub chứa dự án và nhấn **Begin setup**.
4. Điền thông số build:
   - **Production branch**: `main` (hoặc nhánh chính bạn đang dùng)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
5. Mở mục **Environment variables (advanced)** → nhấn **Add variable**:
   - **Variable name**: `VITE_PUBLIC_BUILD`
   - **Value**: `true`
   *(Biến này khóa Admin CP với người chơi thường và ẩn gợi ý phím tắt `Ctrl+Shift+A Admin`. Trên bản public, chỉ khi thêm `?admin=1` vào URL và đăng nhập đúng tài khoản Google có trong `admins/<uid>` mới mở được Admin CP.)*
6. Nhấn **Save and Deploy** và chờ khoảng 1–2 phút để Cloudflare build xong.
7. Lấy đường dẫn `.pages.dev` vừa tạo và thêm vào **Authorized domains** ở Phần A bước 2.

### Cập nhật game về sau
- **Cập nhật code**: mỗi lần bạn `git push` lên nhánh chính trên GitHub, Cloudflare Pages sẽ **tự động build và phát hành lại**.
- **Cập nhật cân bằng / sự kiện / cấu hình**: mở trang web với `?admin=1`, đăng nhập Google, chỉnh trong **Admin CP → Hệ thống → Config online** rồi nhấn **Đưa config lên online** — không cần build lại code, mọi người chơi sẽ tự động nhận bản mới.
- File `public/_headers` đi kèm giúp Cloudflare cache lâu các file tĩnh trong `/assets/*` và luôn kiểm tra mới `/index.html` sau mỗi lần build.


---

## Phần C — Server và database (bản web công khai)

Bản web công khai không dùng Firebase. Trình duyệt chỉ gọi `/api/...`; server (`functions/api`, `server/`) chạy trên Cloudflare Pages kiểm phiên đăng nhập và quyền rồi mới đọc ghi database D1. Firebase (Phần A) chỉ còn dùng khi chạy thử trong AI Studio.

### Cài đặt một lần

1. Cloudflare → **D1 SQL database** → **Create Database** → tên `dreamace`.
2. Mở database → **Console** → dán và chạy (đổi tên và mật khẩu):

```sql
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, new_password TEXT, is_admin INTEGER NOT NULL DEFAULT 0, is_mod INTEGER NOT NULL DEFAULT 0, is_locked INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', password_hash TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, last_login_at TEXT);
INSERT INTO users (username, new_password, is_admin) VALUES ('ten_cua_ban', 'mat_khau_cua_ban', 1);
```

3. **Workers & Pages** → dự án `dreamace` → **Settings** → **Bindings** → **Add** → **D1 database**: Variable name `DB`, chọn `dreamace`. Làm cho cả Production và Preview.
4. **Deployments** → bản mới nhất → **Retry deployment** để nhận binding.

Các bảng còn lại server tự tạo.

### Bảng `users`

| Cột | Ý nghĩa |
|---|---|
| `username` | chữ thường, số, gạch dưới |
| `new_password` | gõ mật khẩu vào đây khi tạo tay hoặc đặt lại; lần đăng nhập kế tiếp server mã hóa rồi xóa ô này |
| `is_admin`, `is_mod`, `is_locked` | 1 = có, 0 = không; có hiệu lực ngay |
| `password_hash` | mật khẩu đã mã hóa, không sửa tay |

Tài khoản **chỉ tạo và sửa được trong database** (Console hoặc bảng `users`). Game và server không có đường nào để tạo tài khoản hay đổi cờ. `is_mod` hiện chỉ được lưu, chưa gắn quyền nào.

```sql
-- Tạo 1 người
INSERT INTO users (username, new_password) VALUES ('nam', 'mat_khau');
-- Tạo 20 người tester01..tester20, mật khẩu tự sinh
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20) INSERT OR IGNORE INTO users (username, new_password) SELECT 'tester' || substr('0' || i, -2), lower(hex(randomblob(5))) FROM n;
-- Lấy danh sách để gửi (mật khẩu biến mất sau lần đăng nhập đầu)
SELECT username, new_password FROM users WHERE new_password IS NOT NULL;
-- Khóa, đặt lại mật khẩu, cấp admin
UPDATE users SET is_locked = 1 WHERE username = 'nam';
UPDATE users SET new_password = 'mat_khau_moi' WHERE username = 'nam';
UPDATE users SET is_admin = 1 WHERE username = 'nam';
```

### Xem người chơi: bảng `player_stats`

Mỗi tài khoản một dòng, tự cập nhật mỗi lần save lên server. Cột: `username`, `pilot_name`, `gear` (phi cơ đang dùng), `level`, `credits`, `war_points`, `month`, `bases` (số căn cứ), `wins` (số trận thắng), `last_saved_at` (giờ UTC).

Bảng này chỉ để xem: số do máy người chơi gửi lên, sửa ở đây không đổi gì trong game.

```sql
-- Người chơi cấp cao nhất trước, giờ Việt Nam
SELECT username, pilot_name, gear, level, credits, war_points, month, bases, wins, datetime(last_saved_at, '+7 hours') AS luu_lan_cuoi FROM player_stats ORDER BY level DESC;
```

### Lưu cấu hình Admin CP

Sửa trong Admin CP xong, bấm **Lưu lên server** ở thanh trên cùng. Chỉ khi đó cả server mới dùng; người chơi nhận khi mở lại game. Bản cũ xem ở **Hệ thống → Config online**.

Bảng khác: `sessions` (phiên đăng nhập), `saves` + `save_chunks` + `save_links` (save), `game_config` (mỗi lần đưa config lên là một dòng), `audit_log` (ai đã đưa config lên), `login_attempts` (chặn dò mật khẩu).

### Chạy thử trên máy

`vite build` rồi `npx wrangler pages dev dist --d1 DB`.
