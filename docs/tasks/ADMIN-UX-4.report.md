# TASK ADMIN-UX-4 Report
- Hoàn thành:
  - ITEM 1: Giữ lại duy nhất `battleSizeOverride` + `<BattleSizeAdminBlock>` trong `battle-size`; chuyển trường độ lệch cấp địch lên đầu phần thân `enemy-level`.
  - ITEM 2: Tạo 3 mục mới đóng mặc định (cùng chuỗi `vi.ts`/`en.ts` và thứ tự `ADMIN_SECTION_META`): `inventory-capacity` (đầu tab `items`, sức chứa Hòm & Kho), `skill-limits` (sau `skill-tiers` trong `skills`/`skill-slots`, kèm nguyên khối IIFE 3 trường kỹ năng), và `notice-banner` (sau `log-rounds` trong `display`, thời gian đóng banner).
  - ITEM 3: Cập nhật đường dẫn mở tab/mục trong `admUi1`, `adminCapacityAdmCap`, `noticeBannerU2b` (và cập nhật số mục tab `display`/`skills` trong `adminUx3a`, `adminUx3b`).
  - TESTS: Tạo `src/components/__tests__/adminUx4.test.tsx` (2 tests kiểm tra `battle-size` đã tách gọn, độ lệch cấp địch nằm đầu `enemy-level`, và mỗi trường đã chuyển chỉ xuất hiện 1 lần trong mục mới đóng mặc định).
- File thay đổi: `src/components/AdminPanel.tsx`, `src/components/admin/adminSectionMeta.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/admUi1.test.tsx`, `src/components/__tests__/adminCapacityAdmCap.test.tsx`, `src/components/__tests__/noticeBannerU2b.test.tsx`, `src/components/__tests__/adminUx3a.test.tsx`, `src/components/__tests__/adminUx3b.test.tsx`, `src/components/__tests__/adminUx4.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/ADMIN-UX-4.progress.md`, `docs/tasks/ADMIN-UX-4.report.md`.
- Kiểm thử: PASS `adminUx1`, `adminUx3a`, `adminUx3b`, `adminUx4`, `admUi1`, `adminCapacityAdmCap`, `noticeBannerU2b` (7 files, 23/23 tests PASS) + `npx tsc --noEmit` (PASS).
- Bước tiếp theo: Kiểm tra trực quan trên trình duyệt (kể cả độ rộng 360px) và tiếp tục nhiệm vụ tiếp theo.
NOT checked in a real browser
