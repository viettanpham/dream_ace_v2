# BATCH-5 Report
- Items done: PART A (Items 1–5 + 3 tests), PART B (Items 6–7 + 1 test), PART C (2 test files fixed, no engine/UI changes).
- Rule — Config (Item 1): NationConfig.baseAid ({ maxPctOfFund: 30 }, 0–100) in src/types/game.ts, DEFAULT_NATION_CONFIG & sanitizeNationConfig() in src/engine/nationConfig.ts.
- Rule — Engine & Store (Item 2): transferNationToBase() in src/engine/baseEconomy.ts ('aid_base' in VALID_LEDGER_KINDS in src/engine/nationInbox.ts + formatWorldNewsEvent() in src/utils/worldNewsFormat.ts) & store action transferNationToBase() in src/store/useGameStore.ts.
- Rule — UI & Ledger (Items 3 & 5): BaseAidDialog in src/components/command/BaseAidDialog.tsx + CR/WP fund, chips & danger aid button in CommandBasesTab (src/components/command/CommandBasesTab.tsx); command.fund.kind.aid_base in src/i18n/{vi,en}.ts.
- Rule — Admin (Item 4): 'nation-base-aid' in src/components/admin/adminSectionMeta.ts, NationBaseAidBlock in src/components/admin/NationAdminBlocks.tsx, mounted in nation-fund (src/components/AdminPanel.tsx).
- Rule — Enemy Capital 🎲 (Items 6–7): getEnemyBaseNamePool() in src/engine/mapGenerator.ts; world-gen-enemy-capital-random (handleRollEnemyCapitalName) in src/components/admin/WorldGenAdminBlock.tsx.
- Part C (TEST-FIX-2): battleLayoutG4aL1.test.tsx (activeEventIds: [] default + document.body portal query); prestageDialog.test.tsx test 4 (baseStates: {}, 'iron_citadel', PREP-3 non-(ẩn) assertion).
- Files changed: game.ts, nationConfig.ts, nationInbox.ts, baseEconomy.ts, worldNewsFormat.ts, useGameStore.ts, BaseAidDialog.tsx, CommandBasesTab.tsx, adminSectionMeta.ts, NationAdminBlocks.tsx, AdminPanel.tsx, mapGenerator.ts, WorldGenAdminBlock.tsx, vi.ts, en.ts, 5 test files, CODEMAP.md.
- Tests & TSC: 8 files / 30 tests passed (batch5a.test.ts, batch5a.test.tsx, batch5b.test.tsx, cmd2, bfundc, startLayers1, battleLayoutG4aL1, prestageDialog); npx tsc --noEmit OK.
NOT checked in a real browser
