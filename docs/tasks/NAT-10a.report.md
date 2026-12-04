# Báo cáo TASK NAT-10a
- Hoàn thành: ITEM 1 (Tab 'nation' Quốc gia, 2 nhóm), ITEM 2 (3 mục Công tắc / Ghế & nhân sự / Hiệu lực trưởng căn cứ), ITEM 3 (Khôi phục mặc định + sanitizeNationConfig), 3 tests.
- File thay đổi: src/data/adminTheme.json, src/components/admin/adminSectionMeta.ts, src/components/admin/NationAdminBlocks.tsx, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/nat10a.test.tsx, docs/CODEMAP.md.
- Kiểm thử: PASS 7/7 (nat10a 3, admUi1 4) + adminUx1 4 + adminUx3b 2 + threat1c 4 + npx tsc --noEmit + lint_applet PASS.
- Tab & màu Quốc gia: src/data/adminTheme.json (`tabs.nation`) + src/components/admin/adminSectionMeta.ts (`ADMIN_TAB_META.nation`, `ADMIN_GROUPS`, `ADMIN_SECTION_META`) + src/components/AdminPanel.tsx (`AdminTab`, `tabs`).
- Công tắc Quốc gia: src/components/admin/NationAdminBlocks.tsx — `NationSwitchesBlock` (8 switch + `ResetSectionButton`).
- Ghế & nhân sự: src/components/admin/NationAdminBlocks.tsx — `NationHrBlock` (`seatsByTier` theo cấp `baseLife`, `candidatesPerMonth`, `reserveSalaryPct`, `transferDays`, `unpaidMonthsToLeave`, `autoAssign`, `autoHireKeepFundPct`, `needWeights`, ví dụ trực tiếp).
- Hiệu lực trưởng căn cứ: src/components/admin/NationAdminBlocks.tsx — `NationManagerEffectsBlock` (`EFFECT_KEYS`, nhãn `chờ PHẦN 2`, `formatEffectRow`, 20 thẻ VSS cuộn 2 cột desktop / 1 cột mobile, chú thích E01 = M01).
- Chuẩn hoá & lưu: src/components/admin/NationAdminBlocks.tsx (`useNationConfigEditor` gọi `adminUpdateConfig({ nation: sanitizeNationConfig(next) })`).
NOT checked in a real browser
