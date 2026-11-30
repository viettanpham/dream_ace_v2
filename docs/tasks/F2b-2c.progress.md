# TASK F2b-2c Progress

- [x] STEP A: Save `docs/tasks/F2b-2c.md` & `docs/tasks/F2b-2c.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect target ranges (`radarSizeLayout.ts`, `BattleRadarView.tsx`)
- [x] ITEM 1: Large-class layout (desktop 2 sub-cols x ceil(n/2) rows, phone 2 sub-rows x ceil(n/2), even lane body slots, `r = clamp(min(slotW, slotH)/2 - 3, 6, 12)`, order `formationCol` then `id`, dead ships keep slot as grey X at 50% opacity no tap)
- [x] ITEM 2: Create `src/components/RadarBlip.tsx` (memo, primitive props, no `foreignObject`) + integrate into `BattleRadarView.tsx` (class shape, HP% fill, 2px blue shield outline, 2px orange actor outline, white dashed selected ring, red corner brackets when targeted, player 1-line name tag, `<title>`, tap = select)
- [x] ITEM 3: Large-class lane header (desktop 2 lines: lane name + `"a/b"` & two 3px total HP%/Shield% bars; phone 1 line `"Tiền tuyến · 12/17 · HP 64% · Khiên 31%"`, localized vi/en)
- [x] TESTS: Add up to 4 tests with 50v50 fixture verifying (1)-(4)
- [x] CHECKS & REPORT: Run related vitest + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2c.report.md`
