# CMDR-UI-1d Report
Đã hoàn thành:
- ITEM 1 & 2: Bước 1 chọn căn cứ đích (nhận preselect từ thẻ căn cứ), khung trạng thái có tiêu đề chữ theo `getBaseDispatchStatus`, danh sách hạm có ô tích, `x/cap GEAR`, tướng rảnh, ETA, `kịp`/`trễ hạn`, ô sửa số GEAR, trạng thái bận mặc định `'after'`, lý do từ chối, chân trang tổng GEAR + `[Tiếp]`.
- ITEM 3: Bước 2 xác nhận sửa tên đội, thành viên + chậm nhất + ngày chờ, chọn lãnh đạo/nhiệm vụ/số ngày, "Tới trước đánh trước" mặc định tắt, cảnh báo kết thúc cho mượn GEAR, `[Quay lại]` giữ lựa chọn, `[Điều quân]` gọi `createTaskForce`, báo lỗi khi từ chối.
- ITEM 4 & 5: Mục "Đội đang hoạt động" (ẩn khi rỗng, `[Đổi tên]` và `[Gọi về]` kèm xác nhận); chữ `"thủ đô"` trong `"Chờ ở thủ đô"` là `BaseLinkChip`.
File thay đổi: `CommandCmdrDispatch.tsx` (mới), `CommandCmdrTab.tsx`, `CommandCmdrByFleet.tsx`, `vi.ts`, `en.ts`, `cmdrUi1d.test.tsx` (mới), `cmdr2a1.test.tsx`, `CODEMAP.md`.
Kiểm thử:
- `vitest` (`cmdrUi1d`, `cmdrUi1c`, `cmdr2a1`): PASS (3 files, 15/15 tests).
- `npx tsc --noEmit` & `lint_applet`: PASS (0 lỗi). Không chạy full vitest/production build; save version giữ 16.
Thiếu từ engine view:
- `TaskForceMemberPreview` chưa có cờ `isBusy: boolean` (UI suy ra từ trạng thái/căn cứ hạm), chưa có `travelDays` tách khỏi `arriveDays`, và trả `null` cho `leaderName`/`arriveDays`/`waitDays` khi bị từ chối.
NOT checked in a real browser
