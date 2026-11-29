# TASK CS5 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/CS5.md and create docs/tasks/CS5.progress.md
- [x] STEP 0: Confirm attack/defense status registry reads & inspect flare/haste handling in consumables/npcSupply/supplyAi/statusEffects/combat/admin
- [x] ITEM 1: Add 15 buff supply templates (sup_atk_t1..t5, sup_def_t1..t5, sup_crit_t1..t5), types, validator, shop list, LoadoutBar, supplies summary, i18n
- [x] ITEM 2: Engine — supplyEffects branches (BF02/BF03/BF05 + supplyBuffMultPct), combat crit bonus from BF05, NPC stock/AI & player auto check
- [x] ITEM 3: Admin CP — SupplyEconomyAdminBlock fields (supplyLoadoutSlots, supplyUsesPerTurn, supplyBuffMultPct {atk,def,crit}), migration sanitizer, PRICE-1a check
- [x] TESTS & CHECKS: Write max 5 tests, run related tests (--reporter=dot) + tsc --noEmit / lint_applet
- [x] REPORT: Update docs/CODEMAP.md, write docs/tasks/CS5.report.md (<= 12 lines) and print it
