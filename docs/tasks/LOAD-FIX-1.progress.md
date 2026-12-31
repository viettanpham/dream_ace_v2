# TASK LOAD-FIX-1 Progress

- [x] STEP A: Save LOAD-FIX-1.md, progress file, grep CODEMAP.md, benchmark tickWorldClock 30 days before changes (3264.8 ms; top sanitizers: BaseLife 9066, Nation 2187, Fleets 1221, BaseTypes 758, CommanderFleets 449, EventSystem 291, ForceCommit 86, BaseSiege 61, AutoMissions 31)
- [x] ITEM 1: Audit callers for mutation + WeakMap cache for sanitizeBaseLifeConfig and other repeated sanitizers in tickWorldClock (17 sanitizers cached via src/engine/configCache.ts; tsc --noEmit PASS)
- [x] ITEM 2: Stepped non-blocking catch-up when missed > 5 world days (src/engine/worldCatchUp.ts + useGameStore.runWorldCatchUp/maxMonthsBudget + WorldClockTicker guard)
- [x] ITEM 3: Full-screen flying-ship loading screen on Continue & New Game + subtle top banner on tab return catch-up (CampaignLoadingOverlay.tsx + index.css transform/opacity keyframes + vi/en strings + App.tsx + TitleScreen.tsx)
- [x] ITEM 4: Handle cmdr_help inbox letters without a valid Commander fleet (hasValidCmdrHelpFleet + closeCmdrHelpInboxAsApproved in fleetSupport.ts, CmdrHelpInboxCard.tsx, CommandCmdrDispatch.tsx, useGameStore.ts)
- [x] ITEM 5: command.inbox.kind.* vi/en labels for all 9 NationInboxKind, TitleScreen 360px top row fit with aria-label icon buttons & safe top padding, updated cardShopCard2 test 4 & cratePrice1 test 2 selectors
- [x] TESTS & CHECKS & REPORT: loadFix1.test.ts (5/5), loadFix1Ui.test.tsx (5/5), 39 related test files (189/189 PASS), benchmark after (717.9 ms / 557.7 ms vs 3264.8 ms / 3883.1 ms before), tsc --noEmit PASS, CODEMAP updated, LOAD-FIX-1.report.md written
