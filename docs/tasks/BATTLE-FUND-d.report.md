# BATTLE-FUND-d Report
- Items done: ITEM 0 (battleFund/wpExchange default true + sanitizer fallback), ITEM 1 (NationSwitchesBlock + economy hint), ITEM 2 (NationBattleFundBlock + nation-fund group + live sample + jump to battle-size + reset), ITEM 3 (NationWpExchangeBlock + totalCapRatio + autoCoverDeficit + live examples + reset).
- Files changed: src/engine/nationConfig.ts, src/data/adminTheme.json, src/components/admin/adminSectionMeta.ts, src/components/admin/NationAdminBlocks.tsx, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/nat1a.test.ts, src/engine/__tests__/bfundb.test.ts, src/components/__tests__/bfundd.test.tsx.
- Tests: npx vitest run --reporter=dot src/components/__tests__/bfundd.test.tsx src/engine/__tests__/nat1a.test.ts src/engine/__tests__/bfunda.test.ts src/engine/__tests__/bfundb.test.ts src/engine/__tests__/bfundfix.test.ts src/components/__tests__/nat10b.test.tsx src/components/__tests__/bfundc.test.tsx && npx tsc --noEmit -> 7 files, 28 passed, tsc exit 0.
- Where blocks live:
  - Switches: src/components/admin/NationAdminBlocks.tsx -> NationSwitchesBlock (SWITCH_KEYS)
  - Battle fund section: src/components/admin/NationAdminBlocks.tsx -> NationBattleFundBlock (mounted in src/components/AdminPanel.tsx under AdminGroup nation-fund)
  - WP exchange section: src/components/admin/NationAdminBlocks.tsx -> NationWpExchangeBlock (mounted in src/components/AdminPanel.tsx under AdminGroup nation-fund)
  - Search & theme metadata: src/components/admin/adminSectionMeta.ts -> ADMIN_GROUP_META, ADMIN_SECTION_META; src/data/adminTheme.json -> groups["nation-fund"]
NOT checked in a real browser
