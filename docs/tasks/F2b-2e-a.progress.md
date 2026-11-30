# TASK F2b-2e-a Progress

- [x] STEP A: Save `docs/tasks/F2b-2e-a.md` & `docs/tasks/F2b-2e-a.progress.md`
- [x] Read `docs/CODEMAP.md` + inspect named files/ranges (`BattleScreen.tsx`, `BattleUnitCard.tsx`, `radarSizeLayout.ts`, `migration.ts`, `AdminPanel.tsx`, `battleFixes.test.tsx`)
- [x] ITEM 0: Fix `battleFixes.test.tsx` ~586 so all 95 entries are expanded without weakening assertions
- [x] ITEM 1: Create `src/components/BattleUnitFrame.tsx` (`memo`, primitive props, 3 lines, stacked HP+Shield bar, SP+status line, actor/selected/dead styles, tap/popover)
- [x] ITEM 2: Update `renderCardLaneCell` in `BattleScreen.tsx` for `'medium'` / `'large'` CSS grid (`N` columns) while keeping `'small'` identical
- [x] ITEM 3: Add `cardFramesPerRowDesktop` (default 3) & `cardFramesPerRowPhone` (default 2) to `AdminConfig`, `migration.ts`, `useGameStore.ts`, `AdminPanel.tsx` (`AdminSection` `"Khung tàu (trận vừa và lớn)"` + live examples + <110px warning), and `vi.ts`/`en.ts`
- [x] TESTS: Add at most 4 small tests (`9v9` frame+grid, `8v8` card unchanged, frame bar percentages/color, sanitizer+Admin fields)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2e-a.report.md`
