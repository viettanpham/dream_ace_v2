# CMDR-1d2 Progress
- [x] STEP A: Save `CMDR-1d2.md` and `CMDR-1d2.progress.md`
- [x] STEP 0: Audit `resolveInboxItem`, raid deadline & mission expiry, and manual base battle posted commander fleets
- [x] ITEM 1: Commander loans (`pilot.cmdrLoans`, `createLoan`, `setLoanGear`, `recallLoan`, `recallAllLoans`, movement/escort hooks, `fleetLog`, `getCommanderLendable`) + allocation views (`getGearAllocationView`, `previewLoan`) + migration/config/types
- [x] ITEM 2: `cmdr_help` inbox workflow (shortage check after national fleets, base mode `'ask'|'auto'|'never'`, config `helpMode`/`helpDeadlineDays`/`helpRetryDays`, inbox handler, raid defend arrival & cap, 30-day retry cooldown)
- [x] ITEM 3: One-time `opts.cmdrPick` in `startAutoMissionRun` + `getCommanderPickOptions(pilot, sectorId)` (+ manual base battle check)
- [x] TESTS (5 in `src/engine/__tests__/cmdr1d2.test.ts`) + related tests + `npx tsc --noEmit` + CODEMAP + report
