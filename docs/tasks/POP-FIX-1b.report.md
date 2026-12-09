# TASK POP-FIX-1b Report
- Done: STEP 0 + ITEM 1 (monthly rates 9/3/12 + *PerDay*30 sanitizer) + ITEM 2 (situation multipliers + lowSupplyBelow 20 + split popGrowthPct/deathPct) + ITEM 3 (popMonth/lastPopMonth + nation monthly report, no daily news) + ITEM 4 (supply 40/+2 + supplyPassiveV2Applied) + ITEM 5 (Admin monthly fields/hints/situation table/live examples).
- Files changed: src/types/game.ts, src/engine/{baseLifeConfig,baseLife,mapWorld,migration}.ts, src/store/useGameStore.ts, src/components/base/BaseOverviewTab.tsx, src/components/command/CommandBasesTab.tsx, src/components/admin/BaseLifeAdminBlocks.tsx, src/utils/worldNewsFormat.ts, src/i18n/{vi,en}.ts, src/engine/__tests__/{popFix1b,popFix1,nat3b,life5}.test.ts, docs/CODEMAP.md.
- Tests & tsc: popFix1b.test.ts 4/4 passed, popFix1.test.ts 5/5 passed, life2.test.ts 3/5 passed (tests 1-2 pre-existing worldClock/traits drift); npx tsc --noEmit 0 errors.
- Rule locations:
  - Monthly rates & sanitizer fallback: src/engine/baseLifeConfig.ts (`DEFAULT_BASE_LIFE_CONFIG`, `sanitizeBaseLifeConfig`), src/engine/baseLife.ts (`computePopulationStep`).
  - Situation multipliers & split buffs/debuffs: src/engine/baseLife.ts (`getPopulationSituationMultipliers`, `computePopulationStep`), src/components/base/BaseOverviewTab.tsx (`computeProjectedDailyPopGrowthPct`).
  - Monthly report & tooltip: src/engine/baseLife.ts (`applyMonthlyPopReportRollover`, `runLifeUpdate`), src/engine/mapWorld.ts (`advanceCampaignMonth`), src/utils/worldNewsFormat.ts, src/components/command/CommandBasesTab.tsx.
  - Supply 40/+2 & one-time migration: src/engine/baseLifeConfig.ts (`DEFAULT_BASE_LIFE_CONFIG.supply`), src/engine/migration.ts (`applySupplyPassiveV2Migration`), src/store/useGameStore.ts (`onRehydrateStorage`).
  - Admin UI & hints: src/components/admin/BaseLifeAdminBlocks.tsx (`BaseLifePopulationBlock`, `BaseLifeSupplyBlock`), src/i18n/{vi,en}.ts.
NOT checked in a real browser
