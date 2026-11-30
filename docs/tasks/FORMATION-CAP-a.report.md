# TASK FORMATION-CAP-a Report
- Status: DONE (CURRENT_SAVE_VERSION unchanged; FormationEditor & battle screens untouched).
- ITEM 1: Added `FormationConfig.rowMinimums` (`0/0/0` default), updated `DEFAULT_FORMATION_CONFIG` to `rowCapacities` `50/50/50` & `maxUnitsPerSide` `50`, sanitized `rowMinimums` (`int >= 0`, `<= rowMax`, missing -> `0`), updated old 5/5/5 & 8 test assertions.
- ITEM 2: 2-pass `autoPlaceFormation()` (Pass 1 fills `front`/`middle`/`back` mins preferring class row prefs then fallback, Pass 2 places remaining by class preference within max; identical with 0-0-0); `canMoveUnitToRow`/`enforceFormationCapacities` never reject/move for min; added `getRowMinimumShortfalls()`.
- ITEM 3: Updated Admin CP `formation-capacities` block with per-row `Tối đa` & `Tối thiểu` + total field (no `(0–8)`), live example under every number field, block summary `"3 hàng chứa tối đa {sumMax} tàu; tổng cho phép {total}"` & non-clamping sum warnings (`vi.ts` + `en.ts`).
- TESTS: Added 4 tests in `src/engine/__tests__/formationCapA.test.ts` (1-1-1 w/ 6 units, 1-1-1 w/ 2 units + shortfalls, `canMoveUnitToRow` leaving min row, sanitize & 50/50/50 defaults).
- Files: `src/types/game.ts`, `src/data/formationConfig.ts`, `src/engine/{formation,battleSize}.ts`, `src/components/AdminPanel.tsx`, `src/i18n/{vi,en}.ts`, `src/engine/__tests__/{formationCapA,formation,formRow1,admTune1}.test.ts`, `src/components/__tests__/formationEditor.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/FORMATION-CAP-a.{md,progress,report}.md`.
- Checks: `vitest run` (8 related files, 36/36 passed, `--reporter=dot`) & `tsc --noEmit` (0 errors).
- Browser check: NOT checked in a real browser.
