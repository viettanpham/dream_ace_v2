# TASK THREAT-1b Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/THREAT-1b.md and create docs/tasks/THREAT-1b.progress.md
- [x] ITEM 1: Update `src/engine/events.ts` (`EventEvalContext.battleKind` / `baseStates` / `threat`, `getActiveEvents` appending `buildAlertEvent`, `getActiveModifiers` gating `enemyCount`/`enemyGear`, skip/decrement ignoring `sys_threat_alert*`)
- [x] ITEM 2: Update `src/engine/combat.ts` (`battleKind` in `eventCtx`, `applyEnemyCountBonus`, `applyEnemyGearBonus`, `log.enemyThreat`) and `src/i18n/{vi,en,index}.ts`
- [x] ITEM 3: Pass `battleKind` in `applyEventModifiersToBattleRewards` call in `src/store/useGameStore.ts`
- [x] TESTS & CHECKS & REPORT: <= 5 tests in `src/engine/__tests__/threat1b.test.ts`, run specified tests + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/THREAT-1b.report.md`
