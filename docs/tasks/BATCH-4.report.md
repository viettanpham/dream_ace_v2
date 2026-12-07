# BATCH-4 Report
Done: ITEM 1 (v2 intel defaults + one-time upgrade), ITEM 2 (Admin "Tình báo theo cấp" + prestage redirect note), ITEM 3 (hostile base intel lines), 4 tests, CODEMAP (13 lines), progress checklist.
Files: src/types/game.ts, src/engine/{nationConfig,migration,enemyBaseIntel}.ts, src/store/useGameStore.ts, src/components/{admin/adminSectionMeta.ts,admin/NationAdminBlocks.tsx,AdminPanel.tsx,MapView.tsx,command/CommandIntelTab.tsx}, src/i18n/{vi,en}.ts, src/components/__tests__/batch4.test.tsx.
Checks: vitest (batch4, batch3, nat10b, baseSiegeUiB, foe2, life8b) 6 files / 24 passed; tsc --noEmit TSC_OK.
- ITEM 1 defaults & upgrade: nationConfig.ts (DEFAULT_INTEL_FEATURES, sanitizeNationConfig -> intelDefaultsV2); migration.ts (applyIntelDefaultsV2Migration, migrateV15ToV16, migrateSaveData); useGameStore.ts (onRehydrateStorage).
- ITEM 2 Admin UI: adminSectionMeta.ts ('nation-enemy-intel'); NationAdminBlocks.tsx (NationEnemyIntelBlock); AdminPanel.tsx (<AdminSection id="nation-enemy-intel">, admin-prestage-intel-moved-note).
- ITEM 3 hostile base lines: enemyBaseIntel.ts (buildHostileBaseIntelLines); MapView.tsx (map-briefing-hostile-intel-lines, baseSiege gate on map-briefing-siege-block); CommandIntelTab.tsx (intel-base-details-* & EnemyLeaderCard showDoctrine).
- Scope & invariants: CURRENT_SAVE_VERSION=16; no new switch; computed live per render; Firebase disabled; battle VFX & existing tests untouched.
NOT checked in a real browser
