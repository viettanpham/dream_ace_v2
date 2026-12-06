# BATCH-3 Report
Done: PART A (BASE-WP-1), PART B (INTEL-CFG), PART C (PREP-3b), 5 tests, CODEMAP (15 lines), progress checklist.
Files: src/types/game.ts, src/engine/{nationConfig,baseEconomy,mapWorld,enemyFaction,migration,prestage}.ts, src/store/useGameStore.ts, src/components/{admin/NationAdminBlocks,command/CommandIntelTab,MapView,PrestageDialog}.tsx, src/i18n/{vi,en}.ts, src/engine/__tests__/batch3.test.ts.
Checks: vitest (batch3, bfundc, foe2, prestageDialog, eventShow1) 5 files / 24 passed; tsc --noEmit TSC_OK.
- PART A config & UI: nationConfig.ts (DEFAULT_NATION_CONFIG.battleFund.baseWpMonthlyMult=10, sanitizeNationConfig); NationAdminBlocks.tsx (NationBattleFundBlock admin-nation-bf-baseWpMonthlyMult + admin-nation-bf-basewp-ex).
- PART A monthly WP: baseEconomy.ts (computeBaseLifeMonthlyWarPoints, applyMonthlyBaseEconomy -> life.fundWp, nationWpEarned, 'income'/'wp' ledger); mapWorld.ts (pilot.nationWp += nationWpEarned).
- PART B intel engine: nationConfig.ts (INTEL_FEATURE_KEYS, DEFAULT_INTEL_FEATURES, sanitizeNationConfig); enemyFaction.ts (canSeeIntel, describeIntel + showDoctrine); CommandIntelTab.tsx & MapView.tsx callers.
- PART B migration: migration.ts (applyIntelBagMigration, migrateSaveData, migrateV15ToV16) & useGameStore.ts (onRehydrateStorage, cloneAdminConfig) migrate prestage bag levels once.
- PART C enemy bag: prestage.ts (buildEnemySupplyBagSummary, countEnemySupplyUses); PrestageDialog.tsx (canSeeIntel('bagFull'/'bagRecovery'), full family+tier / recovery+Khác / no-intel line).
- Version & scope: CURRENT_SAVE_VERSION stays 16; Firebase disabled; battle VFX untouched; existing tests unrefactored.
NOT checked in a real browser
