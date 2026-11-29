# TASK F2b-2c Report
- Done: ITEM 1 — large-class layout (`2` sub-columns x `ceil(n/2)` desktop, `2` sub-rows x `ceil(n/2)` phone, `r = clamp(min(slotW, slotH)/2 - 3, 6, 12)`, `formationCol` then `id`, dead ships keep fixed slot as 50% grey `X` without tap, `x >= 8`).
- Done: ITEM 2 — new `RadarBlip` (`memo`, primitive props, no `foreignObject`) with class shape, HP% fill (green/amber/red), 2px blue shield outline, 2px orange actor ring (static under reduced motion), white dashed selected ring, red target brackets, player 1-line name tag, `<title>`, tap-to-select.
- Done: ITEM 3 — large lane headers (desktop 2 lines: lane name + `alive/total` + two 3px HP%/Shield% bars; phone 1 line `"{row} · {alive}/{total} · HP {hp}% · {shieldLabel} {shield}%"`); small and medium classes unchanged.
- Files changed: `src/components/RadarBlip.tsx`, `src/utils/radarSizeLayout.ts`, `src/components/BattleRadarView.tsx`, `src/components/__tests__/radarLargeF2b2c.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/F2b-2c.progress.md`, `docs/tasks/F2b-2c.report.md`.
- Tests: 5 passed (5 files), 28 passed (28 tests) via `npx vitest run --reporter=dot` (`radarLargeF2b2c`, `radarMediumF2b2b`, `radarSizeLayoutF2b2a`, `battleG3b`, `battleRadarDeclutterG4a3a`) + `npx tsc --noEmit` (0 errors).
- Browser check: NOT checked in a real browser.
