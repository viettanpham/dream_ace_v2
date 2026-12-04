# Báo cáo TASK LIFE-10a — Admin tab "Căn cứ" (phần 1)
- Hoàn thành: STEP A, ITEM 1 (tab `'baselife'` `"Căn cứ"` sau `'campaign'`, icon `Castle` `#2dd4bf`, 4 nhóm, i18n `vi`/`en`), ITEM 2 (5 khối `<AdminSection>` thu gọn mặc định + bảng `overflow-x-auto` + ví dụ động tiếng Việt), ITEM 3 (`"Khôi phục mặc định"` từng khối qua `sanitizeBaseLifeConfig`).
- Files sửa/tạo: `src/components/admin/BaseLifeAdminBlocks.tsx`, `src/components/AdminPanel.tsx`, `src/components/admin/adminSectionMeta.ts`, `src/data/adminTheme.json`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/life10a.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/LIFE-10a.{md,progress.md,report.md}`.
- Kiểm thử: `npx vitest run --reporter=dot life10a.test.tsx adminUx1.test.tsx adminUx5.test.tsx admUi1.test.tsx` PASS (4 file, 14 test); `npx tsc --noEmit` PASS.
- Tab `'baselife'` & 4 nhóm / 5 mục thu gọn: `src/components/AdminPanel.tsx` (`AdminTab`, `tabs`, khối `tab === 'baselife'`), `src/data/adminTheme.json`, `src/components/admin/adminSectionMeta.ts` (`ADMIN_TAB_META.baselife`, `ADMIN_GROUPS`, `ADMIN_SECTION_META`).
- Khối Công tắc tổng & nhịp cập nhật: `src/components/admin/BaseLifeAdminBlocks.tsx` (`BaseLifeSwitchesBlock`).
- Khối Cấp căn cứ (5 cấp + khởi điểm): `src/components/admin/BaseLifeAdminBlocks.tsx` (`BaseLifeTiersBlock`).
- Khối Dân cư: `src/components/admin/BaseLifeAdminBlocks.tsx` (`BaseLifePopulationBlock`).
- Khối An ninh (8 dải, trôi điểm, 7 bước nhảy): `src/components/admin/BaseLifeAdminBlocks.tsx` (`BaseLifeSecurityBlock`).
- Khối Giao tranh: `src/components/admin/BaseLifeAdminBlocks.tsx` (`BaseLifeClashesBlock`).
- Chuỗi song ngữ & tìm kiếm `"An ninh"` / `"Dân cư"`: `src/i18n/vi.ts`, `src/i18n/en.ts` (`admin.tab.baselife`, `admin.group.baselife-*`, `admin.baselifeSection.*`).
NOT checked in a real browser
