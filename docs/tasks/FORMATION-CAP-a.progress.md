# TASK FORMATION-CAP-a Progress

- [x] STEP A: Save `docs/tasks/FORMATION-CAP-a.md` & `docs/tasks/FORMATION-CAP-a.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect `formationConfig.ts`, `formation.ts`, `AdminPanel.tsx` (~4235-4310), `DEFAULT_FORMATION_CONFIG` sites
- [x] ITEM 1: `FormationConfig.rowMinimums` (`0/0/0`), `rowCapacities` `50/50/50`, `maxUnitsPerSide` `50`, `sanitizeFormationConfig` (`min >= 0`, `min <= max`, missing -> `0`), fix old tests checking `5/5/5` or `8`
- [x] ITEM 2: `autoPlaceFormation` 2-pass placement, `canMoveUnitToRow` & `enforceFormationCapacities` never reject/move due to min, add `getRowMinimumShortfalls(rows, config)`
- [x] ITEM 3: Admin CP formation block (`AdminSection` title + description, per-row `Tối thiểu` + `Tối đa` + total field, remove `(0–8)`, live example line under EVERY number field + block summary/warnings, `vi.ts` & `en.ts`)
- [x] TESTS: Add up to 4 small tests (`1` mins 1-1-1 + 6 units, `2` mins 1-1-1 + 2 units, `3` `canMoveUnitToRow` last unit leaves min row, `4` sanitize & defaults 50/50/50 total 50)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/FORMATION-CAP-a.report.md`
