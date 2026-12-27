# CMDR-AUTO-1 Progress

- [x] STEP A: Save prompt verbatim, checklist, read CODEMAP
- [x] STEP 0: Audit fleetSelfFight.ts, fleetCommand.ts (open-road), taskForces.ts, tradeRoutes.ts
- [x] ITEM 1: Add 'smart' mode default (ON when no saved selfFight), preserve saved modes/off, never move TF/escort/detached/manual fleets
- [x] ITEM 2: Build 5-tier smart target list (under attack/cmdr_help, raid-blocked route, pressure frontier, pirate/security reduced route, quiet frontier) + captured-route log
- [x] ITEM 3: Spread logic (1 per target, 2nd on attack/too-strong/all-covered, stay on attacked base, no daily bounce)
- [x] ITEM 4: Station self-fight + adjacent open-road attack via existing minReadyPct/minWinPct gates + rest at nearest safe base & return
- [x] ITEM 5: Fleet log lines (move/attack/rest + reason), getFleetSelfFightView (mode/target/reason), setFleetSelfFight('smart'), vi+en strings
- [x] TESTS & CHECKS: src/engine/__tests__/cmdrAuto1.test.ts (<=6 tests) + related suites + tsc + CODEMAP + report
