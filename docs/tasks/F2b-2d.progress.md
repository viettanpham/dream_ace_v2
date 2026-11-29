# TASK F2b-2d Progress

- [x] STEP A: Save `docs/tasks/F2b-2d.md` & `docs/tasks/F2b-2d.progress.md`
- [ ] Read `docs/CODEMAP.md` + grep symbols + inspect `BattleRadarView.tsx` ranges, `RadarBlip.tsx`, `radarSizeLayout.ts`, `RadarStatusBoard.tsx`
- [ ] ITEM 1: Large-class lane zoom (tap header -> desktop half-width + 24px `"a/b"` strips on same side / other side unchanged; phone remaining height + 20px count lines; zoomed lane uses MEDIUM tokens in up to 3 sub-cols/sub-rows; exit via `"Tất cả"` chip, header re-tap, Esc, 0 alive ships in zoomed lane, or battle end)
- [ ] ITEM 2: Status board priority for medium & large classes (top 8 rows: selected, player, current actor, actor's targets, most debuffs allies-first; `"Xem tất cả (N)"` expand/collapse; small class unchanged)
- [ ] TESTS: Add up to 4 tests (`1` tap header zoom + strips, `2` exit `"Tất cả"`, `3` auto-exit 0 alive, `4` board 8 rows + `"Xem tất cả"` in large vs all rows in small)
- [ ] CHECKS & REPORT: Run related vitest + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2d.report.md`
