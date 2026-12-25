# CMDR-2a1 Report
Done: STEP A, STEP 0, ITEM 1 (header + funding box), ITEM 2 (escort + share steppers), ITEM 3 (waiting + dispatch + moving + posted), ITEM 4 (create + buy GEAR dialogs + `cmdr` tab), i18n vi/en parity, 4 tests, CODEMAP.
Files changed: `CommandView.tsx`, `CommandCmdrTab.tsx` (new), `CommandCmdrDialogs.tsx` (new), `vi.ts`, `en.ts`, `cmdr2a1.test.tsx` (new), `docs/CODEMAP.md`, `docs/tasks/CMDR-2a1.*`.
No engine rule change; `CURRENT_SAVE_VERSION` stays 16; `battleVfx.ts` and `BattleVfxOverlay.tsx` untouched.
Test result: `cmdr2a1.test.tsx` 4/4 PASS; `npx tsc --noEmit` PASS (exit 0); vi/en key parity PASS.
Pre-existing failure noted (untouched): `commandFleetTabBr21.test.tsx` test (a) expects 10 ally fleets, receives 15 due to 5 starter commander fleets from earlier CMDR-1a.
View gaps: `getCommanderPosition` returns only `sectorId` (UI compares vs `lastBattleSectorId` & capital); `getCommanderFleetsView` omits `escortMin`, `upkeepPerGearMonth`, `nationMonthlyCapCr`, and moving origin (UI reads config & `fleet.locationId`).
More gaps: `getCommanderUpkeepView` exposes `openProposal.deadlineDay` not `daysLeft` (UI computes `max(0, deadlineDay - worldDay)`); no `setCmdrEscortShare` store action (UI commits via `commitFleetPilotUpdate`); free admirals read from `getAlliedAdmiralList`.
Note: in `CommandCmdrTab.tsx`, `BuyCmdrGearDialog` now receives `poolUsed`/`poolCap`/`poolFree` directly; `fleetById` Map type narrowed to remove undefined TS error.
NOT checked in a real browser
