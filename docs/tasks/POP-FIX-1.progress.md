# TASK POP-FIX-1 Progress

- [x] STEP A — Save POP-FIX-1.md and create checklist
- [x] STEP 0 — Read-only audit (pop readers, supply writers, capital underAttack, popCap reads)
- [x] ITEM 0 — New tier popCap defaults, old-default migration in sanitizer, `baseRatiosPopulationMultiple`, `getTierPopCap`, replace direct `tierRow.popCap` reads, Admin multiplier field & formatting audit
- [x] ITEM 1 — Owner view (`getOwnerViewScore` in `baseLife.ts`)
- [x] ITEM 2 — Migration (`migrationScalesWithPop` + `popCarry` in config, types, `baseLife.ts`)
- [x] ITEM 3 — Supply (`passiveLevel` + `passiveRefillPerDay` in config, types, `baseLife.ts`)
- [x] ITEM 4 — Admin (`BaseLifePopulationBlock`, `BaseLifeSupplyBlock`, `vi.ts`, `en.ts`)
- [x] ITEM 5 — Old saves lift (`popFixV1Applied` in `migration.ts` + pilot types + nation log)
- [x] TESTS & CHECKS — `src/engine/__tests__/popFix1.test.ts` (5 tests) + life/economy test updates if needed + `npx tsc --noEmit` + `CODEMAP.md` + `POP-FIX-1.report.md`
