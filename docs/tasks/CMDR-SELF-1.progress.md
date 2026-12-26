# CMDR-SELF-1 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only check: `startAutoMissionRun` takes cmdr GEAR via `reserveCommanderPickForAutoMission` into `run.fleetGroups` (`returnAutoMissionFleetGear` on finalize/cancel); `runLifeUpdate` calls `tickFleetsForDayWithEvents` -> `tickAutoMissionsForDay` (and `tickWorldClock` calls `advanceAutoRunsToWorldDay`); manual battles count posted+escort via `getCommanderPickOptions` + `planBattleForceCommit` launched in `launchBattleForSector`; moves via `dispatchCommanderFleets`
- [x] ITEM 1 — Data + config: fleet.selfFight, fleets.commander.selfFight, migration sanitizer, setFleetSelfFight store action, mode 'base'/'commander' movement
- [x] ITEM 2 — Daily step: fleetSelfFight.ts (ON, idle, allied base, >= minReadyPct, pirate -> mission (no trinh_sat) -> patrol, THIS fleet GEAR only, selfFleetId, no enemy attack)
- [x] ITEM 3 — Commander first: manual battle counts self-run GEAR of escort/posted fleets as available; manual launch cancels self runs via cancelAutoRunForJoin before battle build
- [x] ITEM 4 — Money and record: wallet share rule check & verify pilot.credits/wp/exp, fleet log line "<hạm> tự đánh tại <căn cứ>: ...", fleet.selfStats { month, cr, wp, exp, battles }, i18n vi/en
- [x] TESTS — Write <= 6 tests in src/engine/__tests__/cmdrSelf1.test.ts + run cmdrSelf1, autoMissionCmdrP25, cmdr1d3 (--reporter=dot) + npx tsc --noEmit
- [x] FINAL — Update docs/CODEMAP.md, tick checklist, write & print docs/tasks/CMDR-SELF-1.report.md
