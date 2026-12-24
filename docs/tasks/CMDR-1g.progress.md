# CMDR-1g Progress
- [x] STEP A: Save `CMDR-1g.md` and `CMDR-1g.progress.md`
- [x] STEP 0: Audit moves, queued orders, arrival ticks, battle/defence fleet collection, and admiral buff calculation
- [x] ITEM 1: Add optional `TaskForce` model (`pilot.taskForces`, `fleet.taskForceId`, `fleet.taskForceReturnStationId`/`taskForceReturnStatus`) & sanitize in `migration.ts`
- [x] ITEM 2: Implement `createTaskForce` (pre-check all members, whole move vs `createDetachment`, `whenBusy: 'after'|'now'`, default name)
- [x] ITEM 3: Implement gathering & active gating (early arrival waits unless `engageEarly`, lost/removed member cleanup & activation)
- [x] ITEM 4: Implement leader validation, fallback, and `computeBattleAdmiralPlan` task-force buff scaling (leader 100%, other captains/detachment leaders 90%, dedup same class, no double-count)
- [x] ITEM 5: Implement task force end (`days` expiry, `recallTaskForce`, empty group -> restore whole fleets' stations, return & merge detachments)
- [x] ITEM 6: Implement UI read views `previewTaskForce` and `getBaseDispatchStatus` + i18n strings (`vi.ts` & `en.ts`)
- [x] TESTS: 6 tests in `src/engine/__tests__/cmdr1g.test.ts` + related tests + `npx tsc --noEmit` + CODEMAP + report
