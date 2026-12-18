# TASK MUSTER-1a Progress Checklist

- [x] STEP A: Save prompt, create checklist, read CODEMAP, grep named symbols
- [x] STEP 0: Read-only map of combatInit, gearRecovery, useGameStore autoRepeatSession
- [x] ITEM 1: Config `forceCommit.muster` in DEFAULT_FORCE_COMMIT_CONFIG + sanitizer + types
- [x] ITEM 2: Assault size rule A/B/C (`getAssaultAttackerCap`, `planBattleForceCommit`, `getForceCommitView`)
- [x] ITEM 3: Muster order (`MusterRow`, `MusterOrder`, `createInitialBattleState`, `launchBattleForSector`, `autoRepeatSession`, `togglePrestageSpareGear`)
- [x] ITEM 4: Pure helpers for MUSTER-1b (`getMusterView`, `distributeMusterTotal`)
- [x] TESTS & CHECKS: 5 tests in `src/engine/__tests__/muster1a.test.ts` + related tests + `npx tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print `docs/tasks/MUSTER-1a.report.md`
