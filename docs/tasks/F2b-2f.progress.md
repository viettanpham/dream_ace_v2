# TASK F2b-2f Progress

- [x] STEP A: Save `docs/tasks/F2b-2f.md` & `docs/tasks/F2b-2f.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect `src/components/CombatLogList.tsx` target ranges + i18n keys
- [x] ITEM 1: Render only newest 40 round groups; above them add `"Hiện thêm 40 vòng cũ hơn (N)"` (and EN translation) adding 40 more per tap; `<= 40` rounds unchanged
- [x] ITEM 2: Keep Dòng/Mở rộng, popup, newest-first, 3 newest rounds open, jump pill, expand/collapse all (applies to rendered groups only), reset window to 40 on battle restart
- [x] TESTS: Add up to 3 tests (`200` rounds -> `40` + show more row, tap -> `80`, `30` rounds -> no row & same group count)
- [x] CHECKS & REPORT: Run related vitest + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2f.report.md`
