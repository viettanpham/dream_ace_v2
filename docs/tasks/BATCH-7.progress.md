# BATCH-7 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only analysis of GarageView, GearView, store actions, i18n, and tests (GarageView order: money row :527-565, character-summary :568-657, total-stats-section :660-793, roster :796-955 using selectActiveGear/buyGear + garage.* vi.ts:101-105, FormationEditor :958, allocation :961-1216, total-stat-sheet :1235; GearView root :1601 above paper-doll/rail :1605; roster refs in tests: 0 for rosterTitle/Chọn Gear/gear-roster; stat detail refs in garageCharacterU2a.test.tsx:167-235)
- [x] ITEM 1 — Extract shared GearChooserBar component
- [x] ITEM 2 — Mount GearChooserBar at top of GearView
- [x] ITEM 3 — Slim down GarageView (Nhân vật tab)
- [x] ITEM 4 — i18n keys & overflow/clipping checks
- [x] ITEM 5 — Archive non-kept task files in docs/tasks to docs/_archive/tasks-archive-2026-12-08.zip
- [x] TESTS — Write 4 small tests and update impacted tests where stat detail rows / roster moved
- [x] FINAL — Run related tests + tsc --noEmit, update CODEMAP, write & print BATCH-7.report.md
