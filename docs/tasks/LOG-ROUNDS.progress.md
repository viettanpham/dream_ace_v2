# TASK LOG-ROUNDS Progress

- [x] STEP A: Save `docs/tasks/LOG-ROUNDS.md` & `docs/tasks/LOG-ROUNDS.progress.md`
- [x] Read `docs/CODEMAP.md` + grep by symbol + inspect named ranges in `CombatLogList.tsx`, `types/game.ts`, `migration.ts`, `useGameStore.ts`, `AdminPanel.tsx`, `vi.ts`/`en.ts`
- [x] ITEM 0: Audit collapsed rounds DOM rendering in `CombatLogList.tsx` (fix if collapsed entries still mount in DOM)
- [x] ITEM 1: Remove `"Hiện thêm 40 vòng cũ hơn"` button, `roundWindowLimit`, window slice, `DEFAULT_ROUND_WINDOW_SIZE`, and `log.showMoreOlderRounds`; fix old test querying removed button
- [x] ITEM 2: Add `adminConfig.logExpandedRecentRounds` (default 3, sanitizer `<1/NaN/empty -> 1`, `Math.floor`, no max) and wire `CombatLogList` to use it
- [x] ITEM 3: Add `AdminSection` `"Log trận"` in `AdminPanel.tsx` (`"Số vòng gần nhất mở sẵn"`, live example, blur/leave `0/empty/invalid -> 1`) + `vi.ts`/`en.ts` strings
- [x] TESTS: Add at most 3 small tests (10 rounds + setting 3, sanitizer edge cases, Admin field 0 on blur -> 1)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/LOG-ROUNDS.report.md`
