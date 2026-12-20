# TASK TRADE-1a Progress
- [x] STEP A — Save prompt verbatim and create progress checklist
- [x] STEP 0 — Read-only check: security bands (`rat_an_toan`, `an_toan`, `trung_binh`, `nguy_hiem`, `nguy_hiem_cao`), monthly credits sum (`computeMonthlyIncomeSplit` / `applyMonthlyBaseEconomy` / `applyMonthlyEnemyEconomy`), pirate spawn picker (`rollIncident`)
- [x] ITEM 1 — Nodes + routes (`src/engine/tradeRoutes.ts`, `BaseLifeConfig.trade`, `getTradeNodeLevel`, backbone + feeder shortest paths)
- [x] ITEM 2 — Income (month tick before split, both factions, `pilot.tradeRoutes` snapshot + migration v16)
- [x] ITEM 3 — Pirates (active allied route spawn weight x `pirateWeightOnRoutePct/100`)
- [x] ITEM 4 — News & ledger (`WorldNewsKind` `'trade'`, 1 line/faction/month, nation ledger kind `'trade'`, i18n vi/en)
- [x] ITEM 5 — Admin (`BaseLifeAdminBlocks.tsx` AdminSection "Giao thương" with live examples)
- [x] TESTS & CHECKS — 5 tests in `src/engine/__tests__/trade1a.test.ts`, related tests, `npx tsc --noEmit`, CODEMAP, report
