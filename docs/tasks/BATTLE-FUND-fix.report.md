TASK BATTLE-FUND-fix — Report (COMPLETE)
Items done: STEP A + ITEM 1..5 (min~max shares, uncapped 0 defaults, soft cap 50, WP exchange numbers + totalCapRatio, uncapped auto-cover).
Files changed: src/types/game.ts, src/engine/nationConfig.ts, src/engine/battleFund.ts, src/store/useGameStore.ts, src/engine/battleSize.ts, src/engine/combat.ts, src/engine/baseEconomy.ts, src/engine/mapWorld.ts, src/engine/__tests__/{bfundfix.test.ts,bfunda.test.ts,bfundb.test.ts,battleSizeF2b1.test.tsx}.
Tests: npx vitest run --reporter=dot bfundfix bfunda bfundb battleSizeF2b1 nat4 -> 5 files, 24 passed; npx tsc --noEmit -> exit 0.
Rule locations:
- Share min~max ranges & rng roll: src/types/game.ts (NationBattleFundKindShare), src/engine/nationConfig.ts (DEFAULT_NATION_CONFIG, sanitizeNationConfig), src/engine/battleFund.ts (applyBattleFund), src/store/useGameStore.ts (finalizeBattleOutcome)
- Uncapped battle fund defaults: src/engine/nationConfig.ts (DEFAULT_NATION_CONFIG.battleFund.capCrPerBaseMonth / capWpPerBaseMonth)
- Reward soft cap 50: src/engine/battleSize.ts (DEFAULT_REWARD_SOFT_CAP_UNITS), src/engine/combat.ts (calculateBattleRewards)
- WP exchange numbers & totalCapRatio: src/types/game.ts (NationWpExchangeConfig), src/engine/nationConfig.ts (DEFAULT_NATION_CONFIG, sanitizeNationConfig), src/engine/battleFund.ts (getWpExchangeStatus, getBaseWpExchangeCap)
- Uncapped auto-cover & pilot.wpExchange untouched: src/engine/baseEconomy.ts (applyMonthlyBaseEconomy), src/engine/mapWorld.ts (advanceCampaignMonth)
NOT checked in a real browser
