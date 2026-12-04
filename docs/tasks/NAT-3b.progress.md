# NAT-3b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Wire `siegeDamageTakenPct`, `siegeHpMaxPct`, `garrisonCapPct`, `garrisonUpkeepPct`, `garrisonRepairPct`, `recruitCostPct`, `supplyCostPct`
- [x] ITEM 2 — Wire `supplyCapPlus`, `buildTimePct`, `buildCostPct`, `deathPct`, `baseSharePlusPct`
- [x] ITEM 3 — Wire `siegeShieldRegenPct` into idle shield regen in `baseSiege.ts` (or report if no consumer)
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat3b.test.ts` (5 tests + zero-row identity), run targeted `vitest` + `npx tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-3b.report.md`
