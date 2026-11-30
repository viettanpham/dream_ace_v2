# TASK MG1a Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/MG1a.md and create checklist docs/tasks/MG1a.progress.md
- [x] ITEM 1a & 1b: Cooldowns (sup_nanite_mend 2->1, sup_regen_grid 5->4) in skills.json + BF21-BF24 in iconCatalog.json (+ symbol verification in @material-symbols/font-400)
- [x] ITEM 1c: statusEffects.ts entries BF21-BF24 + getStatusStatModifier & stat keys (healPowerPct / shieldPowerPct / healReceivedPct / shieldRegenPctAdd)
- [x] ITEM 1d: Engine hooks (skillSpecs.ts / combat.ts heal & shield & HoT, supplyEffects.ts applySupplyEffects, shieldRegen.ts computeShieldRegen, Khiên vỡ guard)
- [x] ITEM 2: 4 support buff skill rows in skills.json + vi/en names/desc + tooltips + AI picks (tactics.ts)
- [x] TESTS & CHECKS: Write <=6 tests, extend A2a/S1c snapshots if needed, run related tests (--reporter=dot) + tsc --noEmit / lint_applet
- [x] REPORT: Update docs/CODEMAP.md, write docs/tasks/MG1a.report.md (<= 12 lines) and print it
