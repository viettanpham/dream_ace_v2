# WORLD LIFE — Thiết kế đời sống căn cứ (PHẦN 1 & V1.2 later)

## 1. Tổng quan PHẦN 1 (MVP)
Mọi thông số nằm trong `adminConfig.baseLife` (`src/engine/baseLifeConfig.ts`), chia 9 switch độc lập mặc định **OFF** (`life`, `security`, `clashes`, `garrison`, `chiVien`, `economy`, `buildings`, `missions`, `traits`). Khi tất cả tắt, game vận hành y hệt bản trước. Mọi tính toán chạy theo nhịp world tick (`updateEveryDays` = `1 | 3`, `maxCatchUpDays = 30`, danh sách tin tức giới hạn `newsSize = 100`), dùng phép tính đơn giản trên từng căn cứ/tuyến nối — không chạy trong render và không gọi combat engine cho giao tranh nhỏ.

- **Cấp căn cứ (5 tiers)**: Tiền đồn (2 slot, đồn trú 2/4, dân 2.000, thu 80%, siege HP 80%), Trạm (3, 4/6, 5.000, 100%, 100%), Căn cứ (4, 6/8, 12.000, 120%, 120%), Pháo đài (6, 8/10, 25.000, 140%, 150%), Thủ đô (8, 10/12, 60.000, 200%, 200%). Gán khởi điểm theo `startTierByType`.
- **Dân số**: Sinh `0.3%/ngày`, tử `0.1%/ngày`, di cư `0.4%/ngày`, tổn thất khi bị raid `3%`, `50 dân / 1 GEAR`, khởi điểm `50%` sức chứa.
- **An ninh (8 dải 0–100)**: `rat_an_toan` (0, `#34d399`, +2 tàu ta, −20% địch), `an_toan` (10, `#4ade80`, +1, −10%), `binh_thuong` (25, `#facc15`, 0, 0%), `nguy_co_thap` (40, `#fde047`, 0, +10%), `nguy_co_cao` (55, `#fb923c`, 0, +20%, +1 GEAR), `cang_thang_cao` (70, `#f97316`, −1, +30%, +1), `bi_de_doa` (80, `#f87171`, −1, +40%, +2), `nguy_hiem_cao` (90, `#ef4444`, −2, +50%, +2). Thủ đô địch gắn nhãn `"Cực kỳ nguy hiểm"`. Điểm thay đổi theo hàng xóm thù địch (`+3`, nhân `2` nếu pháo đài/thủ đô), đồn trú (`−0.5/GEAR`), tiếp tế tốt (`>=70` giảm `2`) hay thiếu (`<30` tăng `3`), và các bước nhảy sự kiện (`lostBattle +15`, `unansweredRaid +20`, `wonDefend −20`, `patrolWin −15`, `supplyDelivered −10`, `skirmishWon −8`, `skirmishLost +10`).
- **Giao tranh & Raid**: Xảy ra từ mức `nguy_co_thap` (`clashChanceAtMaxPct 60%`), tối đa `12` trận nhỏ/lượt (gây `100` sát thương Khiên siege, `0` HP). Từ `cang_thang_cao` có thể phát động raid (`25%`, 1–8 tàu, tập kết `2` ngày).
- **Đồn trú & Chi viện**: Bảo trì `200 CR/GEAR/tháng`, tuyển `1500 CR`, tự bù sau `5` ngày, sửa `400 CR / 3 ngày`, tham chiến thủ tối đa `4` tàu; hỗ trợ thuê theo cấp Doanh trại (`2/cấp`, thuê `1000 CR`, duy trì `150 CR/tháng`). Chi viện gửi `30%`, giữ `50%`, tỉ lệ cơ bản `70%` (`−15%/hop`, `+10%/mức nguy`, `+15%` qua trạm tiếp sóng, tầm thủ đô `2` hop).
- **Tiếp tế & Quỹ**: Tiếp tế khởi điểm `70`, tụt `2/ngày` (`5/ngày` khi bị tấn công), mua `300 CR / 10 đơn vị`, giao hàng cộng `40`. Thuế/thu nhập chia mặc định `70% Căn cứ / 25% Quốc gia / 5% Chỉ huy`, trần trợ cấp `2000 CR/tháng`.
- **Công trình (`src/data/baseBuildings.ts`)**: `khu_dan_cu` (+20% sức chứa dân/cấp), `ben_tau` (−20% phí & −1 ngày sửa/cấp), `kho_tiep_te` (−20% hao tiếp tế/cấp), `mo_rong` (+1 cấp tối đa cấp 4, trừ Thủ đô), `doanh_trai` (+ô lính thuê). Thời gian xây gốc `30` ngày (giảm `50%` cho `2` công trình đầu), cần `200 nhân lực/cấp` (`min(1, staffAvailable / staffNeeded)`). Tiền xây dựng mặc định có sẵn theo tier (`prebuiltByTier`).
- **Đặc điểm địa hình (`src/data/baseTraits.ts`)**: 20 trait (13 tích cực, 7 tiêu cực, weight 10), `chanceNonePct 30%`, tối đa `2` trait/căn cứ; Thủ đô chỉ nhận trait tích cực.
- **Admin CP**: Toàn bộ cấu hình đặt trong tab `'baselife'` (mỗi khối là `AdminSection` thu gọn có mô tả 1 dòng, ví dụ trực tiếp tiếng Việt và khai báo `ADMIN_SECTION_META`).

## 2. V1.2 later
- **Việc làm theo từng công trình**: chia nhân lực theo nhóm ngành y tế, tài chính, công nghiệp, khai thác, sửa chữa, dịch vụ và freelancer.
- **Thuế theo loại công trình**: biểu thuế riêng cho thương mại, khai thác, công nghiệp và dịch vụ.
- **Đại tổ hợp (Mega)**: kho tổng hợp, khu mua sắm và cảng du lịch liên sao.
- **Thất nghiệp & Tinh thần (Morale)**: ảnh hưởng trực tiếp tới năng suất, thu nhập và mức độ bất ổn.
- **Di cư liên căn cứ & Người tị nạn**: dòng dân chuyển từ vùng chiến sự sang vùng an toàn.
- **Chế tạo / bán GEAR**: nguồn thu công nghiệp từ xưởng đóng tàu và bán trang bị.
- **Tuyến thương mại (Trade routes)**: đoàn vận tải giữa các căn cứ tạo thu nhập và mục tiêu hộ tống/đánh chặn.
- **Quản lý căn cứ kèm chân dung (CDN)**: hệ thống NPC quản lý riêng cho từng căn cứ tải ảnh từ CDN.
