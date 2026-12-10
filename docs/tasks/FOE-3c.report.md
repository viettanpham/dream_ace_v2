# FOE-3c Report
- Items done: ITEM 1 (switch intelMerchant + collapsed AdminSection "Thương nhân tình báo" với đủ mục a/b/c/d, hint + ví dụ sống, cảnh báo tổng trọng số != 100, nút Khôi phục mặc định, ghi chú Sự kiện) + 3 tests.
- Files changed: src/components/admin/NationIntelMerchantAdminBlock.tsx (NEW), src/components/admin/NationAdminBlocks.tsx, src/components/admin/adminSectionMeta.ts, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/foe3c.test.tsx (NEW), docs/CODEMAP.md.
- Tests: vitest src/components/__tests__/foe3c.test.tsx 3/3 PASS; npx tsc --noEmit 0 errors (no full vitest, no build).
- Rule — Switch intelMerchant: src/components/admin/NationAdminBlocks.tsx (SWITCH_KEYS, NationSwitchesBlock) + src/i18n/{vi,en}.ts.
- Rule — Admin search meta & section mount: src/components/admin/adminSectionMeta.ts (ADMIN_SECTION_META['nation-intel-merchant']) + src/components/AdminPanel.tsx (<AdminSection id="nation-intel-merchant">).
- Rule — Section (a)-(d) fields, live examples (useMemo), reset & events note: src/components/admin/NationIntelMerchantAdminBlock.tsx (NationIntelMerchantAdminBlock, DecimalNumberInput).
- Rule — Weight draft kept as typed w/ amber warning (engine repair untouched): src/components/admin/NationIntelMerchantAdminBlock.tsx (weightDraft, updateWeight, liveExamples.weightsWarn).
NOT checked in a real browser
