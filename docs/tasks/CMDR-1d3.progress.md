# CMDR-1d3 Progress
- [x] STEP A: Save task docs (`CMDR-1d3.md`, `CMDR-1d3.progress.md`)
- [x] STEP 0: Audit raid/skirmish enemy count/level/removed GEAR, zero allied payout today, circular import avoidance
- [x] ITEM 1: Raids & skirmishes commander fleet battle reward share via `calculateBattleRewards` (new money, no base/nation deduction)
- [x] ITEM 2: Auto missions commander EXP on win + normal defeat reward share (CR/WP/EXP) on loss (no double-pay)
- [x] ITEM 3: Fleet log line guaranteed on raid/skirmish + optional `paidCr`/`paidWp`/`paidExp` on raid/skirmish/run/history records + sanitized in `autoMissions.ts`/`migration.ts`
- [x] TESTS (4 in `src/engine/__tests__/cmdr1d3.test.ts`) + related tests (`cmdr1d3`, `cmdr1d`, `autoMissionsBr12`) + `tsc` + CODEMAP + report
