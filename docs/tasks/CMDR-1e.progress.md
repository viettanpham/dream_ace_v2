# CMDR-1e Progress
- [x] STEP A: Save `CMDR-1e.md` and `CMDR-1e.progress.md`
- [x] STEP 0: Audit expired-raid pattern (`baseClashes.ts`, `baseSiege.ts`, `applyBaseOwnerChange`, `fleetCommand.ts`, `forceCommit.ts`, `combatInit.ts`)
- [x] ITEM 1: Priority 1..10 (`currentOrder`, `pendingOrder`, `orderPriority` config, `emergencyDefend` elevation, queue & daily drain, `reason: 'queued'`)
- [x] ITEM 2: Blocked road (`openRoad` fallback to closest reachable own base by hops, `blockedBy`, `finalGoal`, daily unblock resume + dynamic re-pick)
- [x] ITEM 3: Config `fleets.commander.openRoad` (`on`, `everyDays`, `minReadyPct`, `minWinPct`, `help`) + optional `fleet.openRoadOff` + migration/sanitize
- [x] ITEM 4 & 5: Daily open-road attack pass (ready & winPct gates, siege damage 100%, capture via `applyBaseOwnerChange` reason `'fleet_open_road'`, capital never captured, neutral report, `payCommanderReward`, same-day resume after capture)
- [x] ITEM 6: `getCommanderFleetsView` (`group: 'blocked'`, `priority`, `pendingText`, `blockedBy`) + news/fleetLog + vi/en i18n
- [x] ITEM 7: Optional `cmdrPick` in manual base battle (`forceCommit.ts` / `combatInit.ts` / `useGameStore.ts`)
- [x] TESTS (5 in `src/engine/__tests__/cmdr1e.test.ts`) + related tests + `npx tsc --noEmit` + CODEMAP + report
