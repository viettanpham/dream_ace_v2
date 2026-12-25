# Báo cáo TASK GEAR-UI-2a
- Đã bỏ cột phải desktop (`lg:col-span-5`), sắp xếp full width từ trên xuống: hộp chọn GEAR -> Chỉ số -> khung tàu & slot -> vật tư/module -> kho đồ; ô slot desktop rộng hơn (`w-[132px] xl:w-[156px]`, tối đa 2 dòng).
- `GearChooserBar.tsx`: hộp thu gọn mặc định (lưu `dreamAce.gearChooserExpanded.v1`), tiêu đề `GEAR: <tên> Lv N · đang chọn (owned/4)` kèm nút `[Mở]`/`[Thu gọn]`, mở ra hiện 4 chip dưới đường chia.
- `src/components/gear/GearStatsBox.tsx` (mới): 1 hộp Chỉ số dùng chung desktop & điện thoại (lưu `dreamAce.gearStatsExpanded.v1`, mặc định thu gọn). Thu gọn hiện 6 chỉ số; mở rộng hiện đủ 13 chỉ số kèm icon lucide (gồm ST chí mạng = `critDamageMultiplier * 100 + critDamagePct`, luôn hiện giá trị `0`).
- `BottomSheet.tsx`: thêm `dock="bottom"` (`max-h-[50dvh]`, cuộn trong, không làm tối/mờ nền, đóng bằng `[X]` hoặc `Esc`). Chạm slot/đồ kho mở chi tiết + `GearItemCompareBlock.tsx` trong hộp thoại đáy này.
- Vòng radar & hào quang (`gear-radar-rings`, `gear-radar-glow`) đặt trọn trong `gear-ship-box`, căn giữa tàu.
- Kiểm tra: đã sửa lỗi import trong `GearItemCompareBlock.tsx` và kiểu `DerivedStats` trong `GearStatsBox.tsx`; cập nhật assertion các test GEAR cũ theo layout mới.
- Kết quả: 12 file test GEAR (47/47 test) PASS (`gearUi2a.test.tsx` 5/5 PASS), `npx tsc --noEmit` PASS, `lint_applet` PASS.
- Tuân thủ: không sửa `battleVfx.ts`, `BattleVfxOverlay.tsx`, engine/balance; `CURRENT_SAVE_VERSION = 16`; không bật Firebase; chuỗi đã thêm đủ `vi.ts` và `en.ts`.
NOT checked in a real browser
