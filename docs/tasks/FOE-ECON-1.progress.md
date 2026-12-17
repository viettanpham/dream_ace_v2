# TASK FOE-ECON-1 Progress Checklist

- [x] STEP A: Read docs/CODEMAP.md, save prompt to docs/tasks/FOE-ECON-1.md, create checklist
- [x] STEP 0: Read-only audit of baseEconomy guards, upkeep/desertion, Lòng dân fund term, BR-3a types/MK
- [x] ITEM 0: Recruit travel (both factions, garrison.incoming, travel.ts helper / marchDaysPerHop, daily arrival, cap counting, capital instant)
- [x] ITEM 1: Switch + state (nation.enemy.economy, enemyFaction.fund & fundLedger, migration sanitizer)
- [x] ITEM 2: Hostile income + split + upkeep + enemy subsidy (leader reserve %) + desertion
- [x] ITEM 3: Hostile spending AI (frontline-first garrison refill + supply buy + registerEnemySpendHook + ledger row)
- [x] ITEM 4: Battle money mirror for hostile wins + Lòng dân fund term
- [x] ITEM 5: Admin section "Kinh tế phe địch" + i18n (vi.ts + en.ts)
- [x] TESTS & CHECKS: Write 5 tests in src/engine/__tests__/foeEcon1.test.ts, run foeEcon1 + nat3b + bfunda + foe1a + life2 + nationInit1 + fleetHire1 + tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print docs/tasks/FOE-ECON-1.report.md
