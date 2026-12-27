# CMDR-AUTO-2 Report
Items done: STEP A, ITEM 0, STEP 0, ITEM 1 (mission/list/assignedBy on TaskForce, save 16), ITEM 2 (mission targeting & spread/split), ITEM 3 (days end/recall, battle deferral, rest/return, lost base log), ITEM 4 (border help-call auto TF & no-free-fleet flag), ITEM 5 (UI views, 1-line logs, vi/en), TESTS & CHECKS.
Files deleted: 51 (in docs/tasks/, kept only CMDR-AUTO-1.* and CMDR-AUTO-2.*).
Files changed: src/types/game.ts, src/engine/fleets.ts, src/engine/taskForces.ts, src/engine/commanderSmartAuto.ts, src/engine/fleetCommand.ts, src/engine/fleetSupport.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/cmdrAuto2.test.ts, docs/CODEMAP.md.
Missing: None (UI untouched per hard limits; cmdr1d2.test.ts has 3 pre-existing P2-5 autoMissions failures unrelated to CMDR-AUTO-2).
Tests: cmdrAuto2 (6/6), cmdrAuto1, cmdr1g, cmdr1f -> 4/4 files, 25/25 tests passed; npx tsc --noEmit -> 0 errors.
NOT checked in a real browser
