# TASK UI-MAP-BASE Progress

- [x] STEP A: Create UI-MAP-BASE.md and UI-MAP-BASE.progress.md, read CODEMAP.md & locate MapView/MusterDialog anchors
- [x] ITEM 1: Battle rows in map-briefing-options (radio selectable, 2 lines, no inner button, default & reset & sourceId & running tag)
- [x] ITEM 2: Details directly under selected row only (map-option-preview-<kind>, tap-only auto-mission (i), no ready GEAR reason)
- [x] ITEM 3: One sticky footer (map-deploy-btn launches/joins selected row, secondary map-option-auto-<kind>, remove map-option-deploy-<kind>)
- [x] ITEM 4: STEP 0 audit MusterDialog vs map-option-escort-row; hide stepper when muster opens & covers it, else show in selected row details; 0-max shows one-line reason only
- [x] ITEM 5: Less text (remove header Ta/Địch pair & summary lines above battle list; keep map-enemy-estimate-value on selected row enemy count; 1-line readiness; fix MusterDialog stray "/")
- [x] TESTS & BASELINE & CHECKS & REPORT: uiMapBase.test.tsx, repair 11 baseline test files, keep uiPhoneMap green, tsc --noEmit, dot tests, CODEMAP, UI-MAP-BASE.report.md
