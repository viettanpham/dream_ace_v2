TASK MUSTER-1a — Final Report
- Items done: STEP 0, ITEM 1 (`forceCommit.muster` config + sanitizer), ITEM 2 (assault/defend size rule A/B/C), ITEM 3 (`MusterOrder` battle init + autoRepeatSession + spares OFF trim), ITEM 4 (`getMusterView` + `distributeMusterTotal`), TESTS (5), CODEMAP.
- Files changed: `src/types/game.ts`, `src/engine/forceCommit.ts`, `src/engine/combatInit.ts`, `src/store/useGameStore.ts`, `src/engine/__tests__/muster1a.test.ts`, `docs/CODEMAP.md`.
- Tests & typecheck: `5 test files passed (24 tests: muster1a 5/5, forceCommitBr10 5/5, forceFix1 5/5, gearRecoveryBr11 4/4, forceCommitUiBr13 5/5); npx tsc --noEmit OK`.
- Muster config & sanitizer: `src/engine/forceCommit.ts` (`DEFAULT_FORCE_COMMIT_MUSTER_CONFIG`, `sanitizeForceCommitMusterConfig`).
- Assault/defend attacker cap rule A/B/C: `src/engine/forceCommit.ts` (`getAssaultAttackerCap`, `planBattleForceCommit`, `getForceCommitView`).
- Muster order planning & battle wiring: `src/engine/forceCommit.ts` (`buildMusterAllyPlan`), `src/engine/combatInit.ts` (`createInitialBattleState`), `src/store/useGameStore.ts` (`launchBattleForSector`, `startAutoRepeat`), `src/engine/gearRecovery.ts` (`togglePrestageSpareGear`).
- Pure MUSTER-1b helpers: `src/engine/forceCommit.ts` (`getMusterView`, `distributeMusterTotal`).
- Save version: `CURRENT_SAVE_VERSION` unchanged (`16`); no UI file changes; patrol/pirate/mission/defender rules unchanged.
NOT checked in a real browser
