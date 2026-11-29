# TASK F2b-2b Progress

- [x] STEP A: Save `docs/tasks/F2b-2b.md` & `docs/tasks/F2b-2b.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect target files (`radarSizeLayout.ts`, `BattleRadarView.tsx`, `battleDisplay.ts`, floating label queue)
- [x] ITEM 1: Medium-class compact ring tokens (split HP+shield ring only, no SP ring, no mini chip row, name plate only on player/actor/selected drawn above neighbours, 6px buff/debuff dots at top-right, desktop/phone radius & even spacing inside lane)
- [x] ITEM 2: Hit area = unit slot rect (min 28px, non-overlapping) instead of 44px square; floating labels only for player, selected, current actor, and actor's targets
- [x] TESTS: Add up to 4 tests with 20v20 + 8v8 fixtures verifying (1)-(4)
- [x] CHECKS & REPORT: Run related vitest + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2b.report.md`
