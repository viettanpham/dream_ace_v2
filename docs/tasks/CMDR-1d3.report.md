# CMDR-1d3 Report
- Items done: STEP A, STEP 0, ITEM 1 (raids & skirmishes commander reward share), ITEM 2 (auto-mission win EXP + loss defeat share), ITEM 3 (fleet log + paidCr/paidWp/paidExp), TESTS (4/4).
- Files changed: src/types/game.ts, src/engine/fleetSupport.ts, src/engine/baseClashes.ts, src/engine/autoMissions.ts, src/engine/__tests__/cmdr1d.test.ts, src/engine/__tests__/cmdr1d3.test.ts, docs/CODEMAP.md.
- Tests & typecheck: PASS — 3 files, 14/14 tests (cmdr1d3: 4, cmdr1d: 5, autoMissionsBr12: 5) + npx tsc --noEmit (0 errors).
- Raid/skirmish battle reward base: src/engine/fleetSupport.ts -> computeAutoBattleBaseRewards (reuses calculateBattleRewards).
- Raid/skirmish commander wallet share & fleet log: src/engine/fleetSupport.ts -> payAutoClashCommanderReward -> applyCommanderWalletRewardShare (FLEET_SUPPORT_CLASH_PROVIDER.payCommanderReward).
- Raid/skirmish invocation, removed-enemy count & paidCr/paidWp/paidExp: src/engine/baseClashes.ts -> resolveClashesForDay (AutoClashFleetEventRecord + raid/skirmish news.params).
- Auto-mission win EXP, loss defeat reward share & history/news payout: src/engine/autoMissions.ts -> finalizeAutoMissionRun.
- Save v16 sanitization (CURRENT_SAVE_VERSION = 16 unchanged): src/engine/autoMissions.ts -> sanitizeAutoRuns, sanitizeAutoRunHistory (called by src/engine/migration.ts).
- Unchanged: manual/joined battles, zero-commander fights, enemy economy; no UI, no new config, no Firebase.
NOT checked in a real browser
