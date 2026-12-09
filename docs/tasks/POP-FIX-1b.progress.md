# TASK POP-FIX-1b Progress

- [x] STEP A — Save POP-FIX-1b.md and create checklist
- [x] STEP 0 — Read-only audit (`POP-FIX-1.report.md`, month rollover detection, per-base log vs nation log)
- [x] ITEM 1 — Rates per month (`birthPctPerMonth`, `deathPctPerMonth`, `migrationPctPerMonth`, sanitizer x30 fallback, engine `/ 30`)
- [x] ITEM 2 — Situation multipliers (`population.situation`, `lowSupplyBelow`, owner-view band & `underAttack` & `low_supply`, split `popGrowthPct`/`deathPct`)
- [x] ITEM 3 — Monthly report (`popMonth`, `lastPopMonth`, month rollover nation log / base log / tooltip, no daily news)
- [x] ITEM 4 — Supply defaults (`passiveLevel: 40`, `passiveRefillPerDay: 2`, `supplyPassiveV2Applied`)
- [x] ITEM 5 — Admin (`BaseLifePopulationBlock`, `BaseLifeSupplyBlock`, situation table, `vi.ts`, `en.ts`, computed real-tier examples)
- [x] TESTS & CHECKS — `src/engine/__tests__/popFix1b.test.ts` (4 tests) + `popFix1` + `life2` + `npx tsc --noEmit` + `CODEMAP.md` + `POP-FIX-1b.report.md`
