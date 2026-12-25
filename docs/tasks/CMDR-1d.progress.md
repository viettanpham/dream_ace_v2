# CMDR-1d Progress
- [x] STEP A: Save task docs
- [x] STEP 0: Audit circular imports, baseClashes power/siege/loss, autoMissions reserve/release, rewards in raid/clash/auto-mission
- [x] ITEM 1: Fleet support config (`fleets.support`) + provider in `fleetSupport.ts` + wire into `baseClashes.ts` & `baseLife.ts` (power, siege counts, repair/rest losses, fleetLog)
- [x] ITEM 2: `keepHomePct` (per-base optional `baseState.keepHomePct` + `fleets.commander.baseKeepHomePct`) applied in `autoMissions.ts` only when helper fills gap
- [x] ITEM 3: Auto-mission fleet help (`run.fleetGroups`, national/commander/escort order, `helpMaxGear`, reserve/release/join-battle, `getCommanderLendable` hook returning empty)
- [x] ITEM 4: Commander fleet reward share (100% to pilot wallet CR/WP/EXP, remainder unchanged, `cmdrGearSent`/`totalGearSent`/`cmdrKills` recorded & sanitized, fleetLog/news line, no double-pay in manual battles)
- [x] TESTS (5 in `src/engine/__tests__/cmdr1d.test.ts`) + related tests + `tsc` + CODEMAP + report
