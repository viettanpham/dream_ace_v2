# CMDR-1b Progress
- [x] STEP A: Save task docs
- [x] STEP 0: Audit leg day rounding, tick leg advance, and FleetStatus switches/Records
- [x] ITEM 1: Fleet speed multipliers (base x1, national x2, commander x4) in travel.ts, fleets.ts, transfer/all orders
- [x] ITEM 2: Escort & joining FleetStatus, config fields, pilot.cmdrEscortOrder + migration.ts, getCommanderPosition, no-base guards
- [x] ITEM 3: Escort actions (joinEscort, leaveEscort, recallFleet, setEscortOrder, setEscortCount, dispatchCommanderFleets) & daily refill + tick arrival
- [x] ITEM 4: Startup / old-save escort initialization (cmdrEscortOrder absent) + verify fleetCommand.ts skips commander fleets
- [x] ITEM 5: getCommanderFleetsView & getDispatchPreview + UI Record<FleetStatus> keys
- [x] TESTS (5 in cmdr1b.test.ts) + update old x1 tests + tsc + CODEMAP + report
