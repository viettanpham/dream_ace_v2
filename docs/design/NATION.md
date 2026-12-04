# NATION — Thiết kế Quốc gia, Hội đồng VSS & Phe địch (PHẦN 3, PHẦN 4 & Later)

## 1. Tổng quan & Quy tắc bất biến
Mọi thông số nằm trong `adminConfig.nation` (`src/engine/nationConfig.ts`, `DEFAULT_NATION_CONFIG`, `sanitizeNationConfig`), mặc định **tắt toàn bộ 8 switch** (`managers`, `hr`, `subsidyInbox`, `withdraw`, `policies`, `council`, `enemyLeaders`, `enemyManagers`). Khi tất cả tắt, kinh tế, raid, chiến đấu và đời sống căn cứ chạy y hệt trước; `CURRENT_SAVE_VERSION` giữ nguyên `16`. Mọi xử lý chạy theo nhịp thế giới/tháng hoặc store action (không chạy trong render), danh sách lịch sử đều giới hạn kích thước. Dữ liệu nhân vật lấy từ `src/data/characterRoster.ts` (`ROSTER`, `getRosterById`, `getMirror`).

## 2. PHẦN 3 — Quản trị Quốc gia & Bộ chỉ huy VSS
- **20 Trưởng căn cứ & Ghế theo cấp**: 20 nhân vật `M01`–`M20` thuộc 5 lĩnh vực (`military`, `economy`, `logistics`, `civil`, `intel`). Số ghế mỗi căn cứ theo tier (`seatsByTier = [1, 1, 1, 1, 3]` tương ứng tier 1→5).
- **Nguồn nhân sự (HR pools)**: 3 nhóm — **Ứng viên** (ra `3` người/tháng), **Dự bị** (hưởng `50%` lương), **Đang nhiệm** (`100%` lương). Lương trả từ **quỹ quốc gia**; nợ lương `1` tháng (`unpaidMonthsToLeave`) sẽ tự rời vị trí.
- **Tự bổ nhiệm & Điều động**: Khi `autoAssign` bật, hệ thống tự tuyển/xếp theo `needWeights` trong khi vẫn giữ lại ít nhất `20%` quỹ (`autoHireKeepFundPct`). Chỉ huy luôn có thể ghi đè điều chuyển (`transferDays = 3` ngày nhận nhiệm sở).
- **Hộp thư phê duyệt (`subsidyInbox`)**: Cấp căn cứ có thể tự chi phần nhỏ (tối đa `10%` quỹ, chừa dự phòng `20%`). Vượt ngưỡng hoặc quyết định lớn vào Hộp thư với hạn xử lý (`subsidy: 3 ngày`, `council_policy: 3 ngày`) và **3 mức rủi ro** (`safe`, `medium`, `danger`); lịch sử giữ tối đa `50` mục (`historySize`).
- **Rút quỹ quốc gia (`withdraw`)**: Tối đa `3%/tháng`, trần `1.000.000 CR/tháng`; mọi thu/chi ghi sổ cái tối đa `50` dòng (`ledgerSize`). **WP không bao giờ được rút** từ quỹ quốc gia.
- **Chính sách & Hội đồng (`policies`, `council`)**: Có `2` ô chính sách quốc gia (`tong_dong_vien`, `uu_tien_kinh_te`, `tang_cuong_tuan_tra`, `mo_cua_nhap_cu`); hiệu lực mở rộng theo `{ key, value }`. Hội đồng đề xuất mỗi `3` tháng (`proposeEveryMonths`), các quản lý bỏ phiếu theo `domainLikes` trong `3` ngày (`voteDays`), và Chỉ huy có quyền phủ quyết.
- **Giao diện Bộ chỉ huy VSS**: Gồm các tab Tổng quan, Nhân sự, Hộp thư, Chính sách và Tình báo.

## 3. PHẦN 4 — Lãnh đạo & Quản trị Phe địch
- **Tên phe địch & Vùng lõi**: Chọn ngẫu nhiên mỗi thế giới từ `namePool` (`Đế quốc Umbra`, `Đế quốc Karthos`, `Đế quốc Valdros`), kèm biệt danh chung `The Void`.
- **4 Lãnh đạo & Học thuyết (`doctrines`)**: `l1-varnus` (tăng raid/căng thẳng), `l2-seraphine` (tăng hồi Khiên siege, +1 đồn trú, giảm raid), `l3-morgana` (tăng thu nhập, giảm thời gian xây & raid), `l4-evangeline` (+5% thu nhập & +5% phòng thủ).
- **Nhiệm kỳ & Bầu cử Lòng dân**: Mỗi nhiệm kỳ dài `12` tháng (`termMonths`), tối đa `3` nhiệm kỳ liên tiếp (`maxTerms`). Điểm Lòng dân (`0–100`) tính theo trọng số `calm 60 / war 30 / fund 10` (mốc quỹ khoẻ `50.000 CR`), đạt ngưỡng `50%` (`approvalThreshold`) sẽ tái cử. Lưu ý: `calm = 100 − trung bình đe dọa phía chủ sở hữu (owner threat) của các căn cứ phe đó` là **proxy tạm cho đến PHẦN 2** (khi có chỉ số hài lòng / gắn bó).
- **20 Quản lý phe địch & Sương mù tình báo**: 20 nhân vật phe địch đối ứng `M01`–`M20` qua `getMirror`; thông tin phía địch ẩn sau cấp độ **sương mù tình báo (intel fog `0–3`)** mở dần bằng trinh sát.

## 4. Later (PHẦN 2)
- Các cơ chế mở rộng sau PHẦN 1–4 gồm: chỉ số **hài lòng**, độ **Gắn bó**, hệ thống **NM**, **thuế thị trường (market tax)**, **kho chứa (storage)**, **người tị nạn (refugees)** và **ghế phụ tại Trung tâm chỉ huy (extra seat)**.
