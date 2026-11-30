# TASK REINF-1 Progress

- [x] STEP A: Save `docs/tasks/REINF-1.md` & `docs/tasks/REINF-1.progress.md`
- [x] Read `docs/CODEMAP.md` + grep & inspect named ranges (`combat.ts`, `battleSize.ts`, `types/game.ts`, `migration.ts`, `BattleSizeAdminBlock.tsx`, `AdminPanel.tsx`, `combatLogFormat.ts`)
- [x] ITEM 1: `ReinforcementsConfig` in `types/game.ts` + sanitizer/default in `migration.ts`/`battleSize.ts` + `rollReinforcements()` in `battleSize.ts` + `createInitialBattleState` defender size boost in `combat.ts` + verify `pickEnemyArchetypesForSize` fallback
- [x] ITEM 2: Battle start SYSTEM log line (`vi.ts` + `en.ts` + `combatLogFormat.ts`/`combat.ts`) + `ReinforcementsAdminBlock.tsx` collapsed `AdminSection id="reinforcements"` mounted next to `BattleSizeAdminBlock`
- [x] TESTS & CHECKS: Add at most 5 tests + update `docs/CODEMAP.md` + run related vitest `--reporter=dot` + `tsc --noEmit`, tick items, write & print `docs/tasks/REINF-1.report.md`
