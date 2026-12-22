# CMDR-1c Report
- Items done: STEP A, STEP 0, ITEM 1, ITEM 2, ITEM 2b, ITEM 3, ITEM 4, ITEM 5, ITEM 6, 5 tests.
- Files changed: `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/commanderFleets.ts`, `src/engine/migration.ts`, `src/engine/forceCommit.ts`, `src/engine/combatInit.ts`, `src/store/useGameStore.ts`, `src/engine/__tests__/cmdr1c.test.ts`, `src/engine/__tests__/fleetsBr18a.test.ts`, `docs/CODEMAP.md`.
- Tests: 8 files / 40 tests PASS (`cmdr1c`, `cmdr1b`, `cmdr1a`, `fleetsBr18a`, `forceCommitBr10`, `muster1a`, `forceFix1`, `autoMissionsBr12`); `npx tsc --noEmit` PASS.
- Rule 1 (Who + order + royal after escort): `src/engine/fleets.ts:getEscortFleetsForBattle`, `src/engine/forceCommit.ts:buildSideCommitPlan`, `src/engine/combatInit.ts:createInitialBattleState` (`royalSpecs` `insertAt`).
- Rule 2 (Size rules: defend enemy cap w/o escorts, assault A/B/C, patrol/pirate/mission/event no-grow, Admin override test mode): `src/engine/forceCommit.ts:planBattleForceCommit`, `src/engine/combatInit.ts:createInitialBattleState`.
- Rule 2b (50-50 share, 30% `baseKeepHomePct`, `pilot.cmdrEscortShare`, manual `escortCount` + auto-repeat): `src/engine/fleets.ts:resolveCommanderEscortSharePct`, `src/engine/migration.ts`, `src/engine/forceCommit.ts:buildSideCommitPlan`, `src/store/useGameStore.ts:launchBattleForSector`/`startAutoRepeat`.
- Rule 3 + 4 (Empty roles generic fill + join-run escorts after fighting units): `src/engine/combatInit.ts:createInitialBattleState` (`autoJoinForcePlan`, `allyEscortOnlySpecsCount`).
- Rule 5 (Muster top escort rows + fill first): `src/engine/forceCommit.ts:getMusterView`/`buildMusterAllyPlan`/`distributeMusterTotal`.
- Rule 6 (Post-battle restore `'escort'`, battle sector log, view parity): `src/engine/fleets.ts:settlePostBattleFleetLosses`, `src/store/useGameStore.ts`, `src/engine/forceCommit.ts:getForceCommitView`.
- Save version: `CURRENT_SAVE_VERSION` stays 16 (`pilot.cmdrEscortShare` optional & sanitized).
NOT checked in a real browser
