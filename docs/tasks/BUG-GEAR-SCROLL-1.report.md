TASK BUG-GEAR-SCROLL-1 — COMPLETE
Done: STEP A, STEP 0, ITEM 1, TESTS & CHECKS, CODEMAP & REPORT
Cause elements & classes changed:
- Sticky desktop detail panel (`src/components/GearView.tsx` `section.hidden.lg:flex.lg:col-span-5`): `max-h-[calc(100dvh-2rem)] overflow-y-auto` -> `lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto`
- Trailing `<div className="lg:hidden">` wrapper around portaled `<BottomSheet>` in `GearView` removed (eliminates dead bottom `space-y-*` gap below grid)
Files changed: `src/components/GearView.tsx`, `src/components/__tests__/gearScrollFix1.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/BUG-GEAR-SCROLL-1.{md,progress.md,report.md}`
Where each rule lives: `GearView` (`src/components/GearView.tsx`) single outer scroller + bounded sticky height + direct `<BottomSheet>`; regression assertions in `src/components/__tests__/gearScrollFix1.test.tsx`
Existing tests updated: none (all 4 related suites passed unchanged)
Checks: 5 test files, 19 tests passed (`vitest --reporter=dot`); `npx tsc --noEmit` 0 errors
NOT checked in a real browser
