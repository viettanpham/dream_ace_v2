# CMDR-UI-1a Report
- Đã hoàn thành: STEP 0, ITEM 1 (tóm tắt 1 danh sách hạm đội, `[Điều nhiều hạm]`, mục `"Đi cùng chỉ huy"` mặc định thu gọn), ITEM 2 (header/HQ/định hướng + `[Quay lại]`), ITEM 3 (bảng GEAR chỉ hiện mục khác 0, bỏ `"Lính"`, mọi tên căn cứ là `BaseLinkChip`), ITEM 4 (dòng sĩ quan `Hạm trưởng`/`Hạm phó`/`Sĩ quan` không bấm được, buff kèm mũi tên ↑/↓ + màu hoặc `"Trống"`), ITEM 5 (các nút hành động đúng trạng thái, đổi `"Thu hồi"` thành `"Gọi về"`).
- File mới: `CommandCmdrFundingBox.tsx`, `CommandCmdrEscortSection.tsx`, `CommandCmdrFleetDetail.tsx`, `src/components/__tests__/cmdrUi1a.test.tsx`.
- File sửa: `CommandCmdrTab.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/cmdr2a1.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: 3/3 file test PASS (`cmdrUi1a`, `cmdr2a1`, `cmdr2a2` — 13/13 tests), `npx tsc --noEmit` PASS.
- Giới hạn dữ liệu view: `CommanderFleetViewRow` không chứa chi tiết hỏng/nghỉ/cho mượn/trong trận hay danh sách sĩ quan nên trang chi tiết đọc thêm từ `Fleet` gốc, `getGearAllocationView`, và `getFleetCommandSeatInfo`.
- Hạm đội không phải biệt đội không có trường `"trực thuộc Y"` (chỉ biệt đội có `detachedFrom.fleetId`), nên UI tự bỏ phần `", trực thuộc Y"` khi thiếu.
- Không đổi luật engine, không đụng Admin/map/inbox/`battleVfx`, giữ nguyên `CURRENT_SAVE_VERSION = 16`, không bật Firebase.
- NOT checked in a real browser
