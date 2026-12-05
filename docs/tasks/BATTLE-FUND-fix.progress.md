# BATTLE-FUND-fix Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — `NationBattleFundKindShare` `{ crMin, crMax, wpMin, wpMax }` defaults + sanitizer + RNG roll in `applyBattleFund` (and update `useGameStore.ts` if needed)
- [x] ITEM 2 — Default `capCrPerBaseMonth: 0`, `capWpPerBaseMonth: 0` in `DEFAULT_NATION_CONFIG`
- [x] ITEM 3 — `DEFAULT_REWARD_SOFT_CAP_UNITS = 50` in `src/engine/battleSize.ts` & comment in `src/engine/combat.ts`
- [x] ITEM 4 — `wpExchange` default numbers (`normal` 10000/100/500, `capital` 300000/1000/10000) + `totalCapRatio` (default 1.0, used in `getWpExchangeStatus`)
- [x] ITEM 5 — Remove exchange cap limit & `pilot.wpExchange` update from `applyMonthlyBaseEconomy` auto-cover
- [x] TESTS & CHECKS & REPORT — Write `src/engine/__tests__/bfundfix.test.ts` (5 tests), update any old hard-coded default literals if needed, run targeted vitest + `tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/BATTLE-FUND-fix.report.md`
