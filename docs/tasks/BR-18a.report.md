# TASK BR-18a Report
Items done: STEP A, STEP 0, ITEM 1, ITEM 2, ITEM 3, ITEM 4, TESTS & CHECKS, CODEMAP.
Files changed: NEW src/engine/fleets.ts, NEW src/engine/__tests__/fleetsBr18a.test.ts, src/types/game.ts, src/engine/migration.ts, src/engine/baseLife.ts, src/engine/forceCommit.ts, src/engine/combatInit.ts, src/engine/chiVien.ts, src/store/useGameStore.ts, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
Tests: 2/2 files, 10/10 tests passed (fleetsBr18a.test.ts 5/5 + forceCommitBr10.test.ts 5/5); npx tsc --noEmit 0 errors.
Rule 1 (Config/State/Init/Sanitizer): src/engine/fleets.ts (DEFAULT_FLEETS_CONFIG, createInitialPilotFleets, sanitizePilotFleets) + src/engine/migration.ts (createDefaultAdminConfig, createFreshCampaignState, migrateSaveData; save version 16).
Rule 2 (Capital pool MK growth & Actions): src/engine/fleets.ts (getCapitalPoolCap, syncCapitalFleetPoolForCapGrowth, createFleet, moveGear, renameFleet, setRole, setMissionPct, setAutoOrders, changeFlagship, orderMove, tickFleetsForDay) + src/engine/baseLife.ts (runLifeUpdate, getFleetGearAt).
Rule 3 (Force commit 'fleet' row & own missionPct): src/engine/forceCommit.ts (hasBaseForcePool, buildSideCommitPlan, planBattleForceCommit) + src/engine/fleets.ts (getEligibleFleetsForSector).
Rule 4 (Unit spawn, names & flagship mods): src/engine/combatInit.ts (createInitialBattleState: "<fleet>_<pilot>", forceGroup 'fleet', fleetId, flagship hpPct/defPct).
Rule 5 (in_battle & BR-11 loss settlement): src/engine/fleets.ts (markFleetsInBattle, settlePostBattleFleetLosses w/ carrier repairSpeedPct) + src/engine/chiVien.ts (applyPostBattleGarrisonConsequences skips fleet) + src/store/useGameStore.ts (launch, finalize, cancelPrestage, returnToHangar).
Rule 6 (UI read helpers & i18n): src/engine/fleets.ts (getFleetView, getCapitalPoolView) + src/i18n/vi.ts + src/i18n/en.ts (fleets.*).
NOT checked in a real browser
