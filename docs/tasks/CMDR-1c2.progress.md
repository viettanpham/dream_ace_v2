# CMDR-1c2 Progress
- [x] STEP A: Save task docs
- [x] STEP 0: Audit upkeepWalletPct, expireInbox, council inbox handlers, monthly upkeep trigger
- [x] ITEM 1: Replace upkeepWalletPct config with upkeepNationPct/nationMonthlyCapCr/councilProposalDays/councilProposalFactorPct + update cmdr1a.test.ts
- [x] ITEM 2: Optional pilot.cmdrNationSharePct + migration sanitizer + setCmdrNationSharePct store action + getEffectiveNationSharePct
- [x] ITEM 3: Rewrite runMonthlyCommanderUpkeep + lastCmdrUpkeep (sanitized) + log vi/en + getCommanderUpkeepView
- [x] ITEM 4: NationInboxKind 'council_cmdr_share' + deadlineDaysByKind + i18n labels + handler + auto-approve at deadline + trigger on fundShort
- [x] TESTS (5 in cmdr1c2.test.ts) + related tests + tsc + CODEMAP + report
