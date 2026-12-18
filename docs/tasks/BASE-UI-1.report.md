# TASK BASE-UI-1 Report
- Items done: STEP A, STEP 0, ITEM 1 (Tổng quan Vị trí + 3 summary lines), ITEM 2 (Nhiệm vụ auto strip + card states), ITEM 3 (Auto-run ~X giờ + [i] info + running H giờ + briefing auto-order chip), ITEM 4 (Enter-base closes mobileBriefingOpen + dialog audit), ITEM 5 (Allied/non-allied prebattle-intro + baseType Vietnamese fallback), TESTS & CHECKS, CODEMAP & REPORT.
- Files changed: src/components/base/BaseOverviewTab.tsx, src/components/base/BaseMissionsTab.tsx, src/components/MapView.tsx, src/i18n/index.ts, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/baseUi1.test.tsx, docs/CODEMAP.md.
- Checks: 6 test files / 26 tests passed (`baseUi1.test.tsx` 7/7, `life7a.test.tsx`, `life8b.test.tsx`, `mapBox2.test.tsx`, `bfundc.test.tsx`, `takeoverBr8.test.tsx`) + `npx tsc --noEmit` passed (0 errors); note pre-existing `forceCommitUiBr13.test.tsx` test (c) checks pre-countdown row text without `còn 50 giờ`.
- Location card & 3 summary lines: `BaseOverviewTab.tsx` (`BaseOverviewTab`, `locationCardEl`, `handleViewOnMap`, `summaryForcesText`, `summaryAutoText`, `summaryBuildingsText`).
- Missions auto strip & card state: `BaseMissionsTab.tsx` (`BaseMissionsTab`, `base-missions-auto-strip`, `auto-order-state-*`, `auto-order-running-*`, `auto-order-lastrun-*`).
- Auto-run hours, [i] info & briefing chip: `MapView.tsx` (`MapView`, `autoTotalHours`, `hoursLeft`, `map-option-auto-info-*`, `map-briefing-auto-order-chip`).
- Enter-base modal fix: `MapView.tsx` (`map-enter-base-btn` calls `setMobileBriefingOpen(false)` & closes popovers before `openBaseScreen`); `BaseLinkChip`, `BaseInfoDialog`, `CaptureBannerWatcher` verified clean.
- Intro & localized desc: `MapView.tsx` (`getCleanBaseTypeLabel`, `prebattle-intro` branch on `isAllied` & `defaultForceDisplay.hasForceCommit`) + `src/i18n/index.ts` (`getSectorDesc` fallback to `map.baseTypeDesc.*`).
- NOT checked in a real browser
