# TASK F2b-2d Report
- Status: DONE (guards passed; all F2b-2d items & tests verified).
- ITEM 1: Large-class lane zoom in `BattleRadarView.tsx` & `radarSizeLayout.ts` — tap lane header to zoom desktop half-width (24px `"a/b"` strips on same side) or phone remaining height (20px count lines on same side), other side unchanged, MEDIUM tokens in <=3 sub-cols/sub-rows, exit via `"Tất cả"` chip, re-tap, `Esc`, 0 alive ships, or battle end.
- ITEM 2: Status board priority in `RadarStatusBoard.tsx` (+ `BattleScreen.tsx` actorTargetIds) — medium & large classes show top 8 rows (selected, player, actor, targets, most debuffs allies-first) + `"Xem tất cả (N)"` toggle; small class unchanged.
- TESTS: `src/components/__tests__/radarZoomStatusF2b2d.test.tsx` (4 tests covering header zoom/strips, `"Tất cả"` exit, 0-alive auto-exit, 8-row priority + expand/collapse vs small).
- Files: `src/utils/radarSizeLayout.ts`, `src/components/BattleRadarView.tsx`, `src/components/RadarStatusBoard.tsx`, `src/components/BattleScreen.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/radarZoomStatusF2b2d.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/F2b-2d.{progress,report}.md`.
- Checks: `vitest run` (6 related files, 26/26 passed, `--reporter=dot`) & `tsc --noEmit` (0 errors).
- Browser check: NOT checked in a real browser.
