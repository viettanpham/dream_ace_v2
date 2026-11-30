# TASK FORMATION-CAP-b Report
- Status: DONE (FormationEditor only; engine, Admin CP, battle screens & save version untouched).
- ITEM 1: Kept `"count/max"` in `row-capacity-{row}`, added `"tối thiểu {min}"` (`row-min-{row}`) when `min > 0`, and turned badge amber while `count < min`.
- ITEM 2: Added amber notice banner (`formation-min-shortfall-banner`) below header and above feedback line via `getRowMinimumShortfalls()`, with `"Tự xếp đội hình"` (`min-h-[44px]`, hidden when `autoPlaceFormation` keeps identical row counts) and under-squad note `"Đội chỉ có {n} tàu..."`.
- ITEM 3: Dropped class-name text on unit chips when `squadUnits.length > 12` (class icon, name, lead tag stay); <= 12 unchanged.
- TESTS: Added 3 tests in `src/components/__tests__/formationCapB.test.tsx` (1-1-1 all-front -> Middle+Back shortfalls + button, 2 ships front 1 + middle 1 -> info line & no button, 0-0-0 -> no banner & no `"tối thiểu"`).
- Files: `src/components/FormationEditor.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/formationCapB.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/FORMATION-CAP-b.{md,progress,report}.md`.
- Checks: `vitest run` (4 related files, 23/23 passed, `--reporter=dot`) & `tsc --noEmit` (0 errors).
- Browser check: NOT checked in a real browser.
