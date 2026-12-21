TASK CV-MID-a REPORT — DONE
Items: STEP A, STEP 0, ITEM 0 (home reserve), ITEM 1 (late roll + enemy mirror), ITEM 2 (pending + reserve), ITEM 3 (round-wrap arrival + trim/log/banner), ITEM 4 (post-battle losses), ITEM 5 (Admin + i18n), TESTS & CHECKS.
Files: src/types/game.ts, src/engine/baseLifeConfig.ts, src/engine/baseLife.ts, src/engine/chiVien.ts, src/engine/combatInit.ts, src/engine/combat.ts, src/store/useGameStore.ts, src/utils/combatLogFormat.ts, src/i18n/{index,vi,en}.ts, src/components/admin/BaseLifeAdminBlocks.tsx, src/engine/__tests__/cvMid1.test.ts.
Checks: cvMid1.test.ts 5/5 PASS, capitalScale1a.test.ts 6/6 PASS, npx tsc --noEmit 0 errors; life4.test.ts 4/5 (test #2 line 202 expects 16 vs 18 because default-ON enemyChiVien sends 2 hostile GEAR on hostile assault; old test left untouched).
Rule — Home reserve: src/engine/baseLife.ts computeDailyChiVienKeepPct + daily loop -> life.chiVienKeepPct (sanitized in sanitizeBaseLifeState, save v16); src/engine/chiVien.ts computeChiVienPatrolMinGear + getChiVienCandidates.
Rule — Late roll & enemy mirror: src/engine/baseLifeConfig.ts DEFAULT_BASE_LIFE_CONFIG.chiVien / sanitizeBaseLifeConfig; src/engine/chiVien.ts rollChiVienForBattle (side, arriveRound, lateBySender); src/engine/combatInit.ts initBattle.
Rule — Pending & reservation: src/engine/combatInit.ts buildChiVienUnits + BattleState.pendingChiVien; src/store/useGameStore.ts reserveBaseGear on pendingChiVien under battle.forceRef.
Rule — Round-wrap arrival: src/engine/combatInit.ts applyChiVienArrivals (ceiling trim, log.chiVienTrimmed/log.chiVienArrived, chiVienBanner) called before sortTurnOrder at all 4 round-wrap sites in src/store/useGameStore.ts.
Rule — Post-battle losses: src/engine/chiVien.ts applyPostBattleGarrisonConsequences (releases forceRef first so unarrived pending = 0 loss; deducts ally & enemy late-arrival losses by garrisonFrom/sourceId).
Rule — Admin & logs: src/components/admin/BaseLifeAdminBlocks.tsx BaseLifeChiVienBlock (live examples + enemyChiVien toggle); src/utils/combatLogFormat.ts + src/i18n/{index,vi,en}.ts.
NOT checked in a real browser
