# TASK POPUP-LANE-3 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/POPUP-LANE-3.md and create docs/tasks/POPUP-LANE-3.progress.md
- [x] ITEM 1: Real outward flight (`pickCardPopupEndPoint` outer half + >= 25% half-width travel for `'out'`, launch loop wires `flightDir` & `startPoint`)
- [x] ITEM 2: Smaller boxes (`capCardPopupFontToBox` capping width <= 45% cardWidth at end scale, min 9 px, used by launch loop)
- [x] ITEM 3: Calmer defaults (DEFAULT end scale 110% wherever defined; `BattleUnitCard` faded icon <= 1.4x font size, opacity <= 0.25, never wider than text box / never over HP/shield bars)
- [x] TESTS & CHECKS & REPORT: <= 4 tests, run `cardPopup*` w/ `--reporter=dot` + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/POPUP-LANE-3.report.md`
