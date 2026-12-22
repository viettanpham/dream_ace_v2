# CMDR-1c Progress
- [x] STEP A: Save task docs
- [x] STEP 0: Audit combatInit.ts, forceCommit.ts, fleets.ts, useGameStore.ts (specs -> units, hasCommittingBase false, early returns)
- [x] ITEM 1 + 2 + 2b: Types/config/migration (escortSharePct, baseKeepHomePct, cmdrEscortShare, LaunchBattleOptions.escortCount, BattleForceCommitRow.escort, MusterRow.escort) + forceCommit 50-50 & keepHome planning
- [x] ITEM 3 + 4: combatInit.ts (no committing base + escorts, royal insert after escorts, join-run escorts up to ceiling)
- [x] ITEM 5: Muster (getMusterView top escort rows, buildMusterAllyPlan, distributeMusterTotal)
- [x] ITEM 6: Post-battle settlement (battle sector in fleet log, callers in useGameStore.ts, getForceCommitView)
- [x] TESTS (5 in cmdr1c.test.ts) + related tests + tsc + CODEMAP + report
