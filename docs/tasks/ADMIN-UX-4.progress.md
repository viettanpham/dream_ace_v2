# TASK ADMIN-UX-4 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/ADMIN-UX-4.md and create docs/tasks/ADMIN-UX-4.progress.md
- [x] ITEM 1: Trim `battle-size` to battle size override + `<BattleSizeAdminBlock>`; move enemy level offset field to TOP of `enemy-level`
- [x] ITEM 2: Create `skill-limits`, `inventory-capacity`, `notice-banner` (`vi.ts` + `en.ts`, `adminSectionMeta.ts` verified, `AdminPanel.tsx` sections & moved fields/IIFE)
- [x] ITEM 3: Update test navigation in `admUi1`, `adminCapacityAdmCap`, `noticeBannerU2b` + any grep matches for moved field testids
- [x] TESTS & CHECKS & REPORT: <= 2 tests in `adminUx4.test.tsx`, run specified tests + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/ADMIN-UX-4.report.md`
