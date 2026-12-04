# Báo cáo THREAT-1c
- Hoàn thành: ITEM 1 (`AdminSection id="threat"` + `ThreatAdminBlock`), ITEM 2 (`EventsAdminBlock` khoá phe địch + cảnh báo tắt), ITEM 3 (`+2 cấp GEAR địch` / `+20% tàu địch`), TESTS & REPORT.
- File mới/sửa: `src/components/admin/ThreatAdminBlock.tsx`, `src/components/admin/adminSectionMeta.ts`, `src/components/AdminPanel.tsx`, `src/components/admin/EventsAdminBlock.tsx`, `src/engine/events.ts`, `src/utils/eventUi.ts`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/{threat1c,adminUx3b}.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: `threat1c` (4/4 PASS), `threat1a` (5/5 PASS), `e1bEventsUi` (5/5 PASS), `adminUx3b` (2/2 PASS); `npx tsc --noEmit` & `lint_applet` PASS (16/16 tests, 0 lỗi).
- Vị trí từng rule:
  - Mục Admin & tìm kiếm `"Cảnh giác"`: `src/components/admin/adminSectionMeta.ts` (`ADMIN_SECTION_META.threat`) + `src/components/AdminPanel.tsx` (`<AdminSection id="threat">`).
  - Công tắc, dòng trạng thái, bảng tier tự sắp xếp, caps/loại trận/reset: `src/components/admin/ThreatAdminBlock.tsx` (`ThreatAdminBlock`, `handleTierChange`, `handleAddTier`, `handleReset`).
  - Khoá phe `"Địch"`, đơn vị `"cấp"`, cảnh báo tắt ở Sự kiện: `src/components/admin/EventsAdminBlock.tsx` (`EventsAdminBlock`).
  - Chuỗi hiển thị `"+2 cấp GEAR địch"` / `"+20% tàu địch"` trên chip, toast, log, preview: `src/engine/events.ts` (`formatEventModifierPhrase`, `formatEventPercent`, `formatSerializedEventModifiers`) + `src/utils/eventUi.ts` (`formatEventModifiersWords`).
- NOT checked in a real browser
