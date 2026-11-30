# TASK REINF-1b Progress

- [x] STEP A: Save `docs/tasks/REINF-1b.md` & `docs/tasks/REINF-1b.progress.md`
- [x] ITEM 1: Inspect & fix `src/engine/__tests__/battleSizeF2b1.test.tsx` (~465) by disabling reinforcements in that test's `adminConfig` (keep expected `4` unchanged)
- [x] ITEM 2: Find matching `size`/`battle` test files under `src/engine/__tests__` using `createInitialBattleState` (max 6 files), run them + `battleSizeF2b1.test.tsx` + `reinforcementsReinf1.test.ts`, fix only reinforcement-caused fixed-size failures, leave unrelated failures untouched
- [x] CHECKS & REPORT: Run targeted vitest `--reporter=dot` + `tsc --noEmit`, tick items, write & print `docs/tasks/REINF-1b.report.md` (max 8 lines)
