CMDR-1b REPORT — PASS
- Done: STEP 0, ITEM 1 (speedMult x1/x2/x4 fractional Dijkstra + ceil), ITEM 2 (escort/joining, escortMin/joinDays, cmdrEscortOrder, getCommanderPosition), ITEM 3 (joinEscort/leaveEscort/recallFleet/setEscortOrder/setEscortCount/dispatchCommanderFleets + daily refill + tick arrival), ITEM 4 (new world & old save init; Cận vệ national-only), ITEM 5 (getCommanderFleetsView, getDispatchPreview), 5 tests.
- Files: src/types/game.ts, src/engine/travel.ts, src/engine/fleets.ts, src/engine/commanderFleets.ts, src/engine/fleetCommand.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/components/command/CommandFleetTab.tsx, src/engine/__tests__/cmdr1b.test.ts.
- Old x1/start test fixtures updated: src/engine/__tests__/travelBr19.test.ts, src/engine/__tests__/fleetsBr18a.test.ts, src/engine/__tests__/admiralsBr20.test.ts (x1 speedMult); src/engine/__tests__/cmdr1a.test.ts (test 4 starting escort status).
- Tests: 6/6 files, 30/30 tests PASS (cmdr1b, cmdr1a, travelBr19, fleetsBr18a, fleetCommandBr18b, admiralsBr20); npx tsc --noEmit PASS. Save version stays 16.
- Rule locations:
  1) Speed mult & fractional Dijkstra + running-total ceil: src/engine/travel.ts (resolveTravelSpeedMult, computeRoute); config: src/engine/fleets.ts (DEFAULT_FLEET_SPEED_MULT, sanitizeFleetSpeedMultConfig).
  2) Escort state & commander position: src/types/game.ts (FleetStatus, PilotAccount.cmdrEscortOrder, CommanderFleetsConfig); src/engine/fleets.ts (VALID_STATUSES, sanitizeSingleFleet, sanitizeCmdrEscortOrder, getCommanderPosition).
  3) Escort actions, tick arrival & daily refill: src/engine/fleets.ts (joinEscort, leaveEscort, recallFleet, runDailyCommanderEscortRefill, tickFleetsForDayWithEvents); src/engine/commanderFleets.ts (setEscortOrder, setEscortCount, dispatchCommanderFleets); src/engine/fleetCommand.ts (runDailyFleetCommandPass).
  4) Startup / old-save init: src/engine/fleets.ts (ensureCommanderEscortInit); src/engine/migration.ts (createFreshCampaignState, migrateSaveData); src/store/useGameStore.ts.
  5) Views: src/engine/commanderFleets.ts (getCommanderFleetsView, getDispatchPreview).
NOT checked in a real browser
