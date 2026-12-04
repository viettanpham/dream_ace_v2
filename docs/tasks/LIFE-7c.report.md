# Báo cáo LIFE-7c — Tab "Công trình" của màn hình Căn cứ
- Đã xong: STEP A, ITEM 1 (nhân sự/ô xây + lưới thẻ đã xây/đang xây/trống + Huỷ hoàn 50%), ITEM 2 (hộp thoại "+ Xây" lọc theo tier/Thủ đô + quỹ/ví chỉ huy + kết quả 1 dòng), ITEM 3 (giá/danh mục theo cấu hình + khóa khi tắt switch), TESTS & DOCS.
- Files thay đổi: `src/components/base/BaseBuildingsTab.tsx`, `src/components/base/BaseScreen.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/life7c.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử PASS: `npx vitest run --reporter=dot src/components/__tests__/life7c.test.tsx src/engine/__tests__/life6.test.ts` (7/7 PASS) + `npx tsc --noEmit` & `lint_applet` (PASS).
- Tab "Công trình" & lưới ô xây/nâng cấp/huỷ: `src/components/base/BaseScreen.tsx` -> `BASE_SCREEN_TABS`; `src/components/base/BaseBuildingsTab.tsx` -> `BaseBuildingsTab` (gọi `getStaffUsage`, `getEffectiveBaseTier`, `canBuild`, `formatWorldDuration`).
- Hộp thoại "+ Xây" lọc quy tắc & chọn nguồn tiền: `src/components/base/BaseBuildingsTab.tsx` -> `BaseBuildingsTab` (`HIDDEN_DIALOG_REASONS`, `mapBuildingReason`, `startBuild`, `cancelBuild`).
- Chặn khi tắt `switches.buildings` & chuỗi hiệu ứng: `src/components/base/BaseBuildingsTab.tsx` -> `BaseBuildingsTab`, `formatBuildingEffectLine`.
- Giữ nguyên `CURRENT_SAVE_VERSION`, engine, battle, tab Tổng quan & Quân; không bật Firebase.
NOT checked in a real browser
