TASK GEAR-UX-1 — COMPLETE
Done: STEP A, ITEM 0, ITEM 1, ITEM 2, ITEM 3, TESTS & CHECKS, CODEMAP & REPORT
Files changed: `src/utils/gearCompare.ts`, `src/components/GearView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/utils/__tests__/gearCompare.test.ts`, `src/components/__tests__/gearUx1.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/GEAR-UX-1.{md,progress.md,report.md}`
Helpers reused (ITEM 0):
- Item Power: `calculateItemPowerScore` (`src/engine/inventory.ts`)
- Shop reference price: `computeItemPrice` + `countNonZeroTraits` (`src/engine/itemPrice.ts`)
Where rules live: `compareItemStats` in `src/utils/gearCompare.ts`; bottom compare & right-panel cleanup in `GearView` (`src/components/GearView.tsx`); strings `gear.compare.*` in `src/i18n/{vi,en}.ts`
Old test assertions updated: none
Checks: 7 test files, 23 tests passed (`vitest --reporter=dot`); `npx tsc --noEmit` 0 errors
NOT checked in a real browser
