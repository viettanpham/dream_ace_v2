# TASK MG1a Report
- Items done: STEP A, ITEM 1a–d (sup_nanite_mend cd 2->1, sup_regen_grid cd 5->4; BF21–BF24 catalog/registry; heal/shield/HoT/supply/shield-regen hooks & Khiên vỡ guard), ITEM 2 (4 support buffs, S1b tooltips, vi/en keys, simple auto + generator AI).
- Files changed: skills.json, skills.ts, iconCatalog.json, statusEffects.ts, statusIconMap.ts, game.ts, SkillIcon.tsx, statusEngine.ts, skillSpecs.ts, supplyEffects.ts, shieldRegen.ts, combat.ts, tactics.ts, skillDisplay.ts, vi.ts, en.ts, supportPackMg1a.test.ts (+ count updates in 6 existing test files).
| Skill | SP | CD | Lv1 -> Lv5 | Target / Dur |
|---|---:|---:|---|---|
| sup_overclock_medic | 24 | 12 | BF21 healPowerPct +25% -> +35% | self / 10t |
| sup_overclock_shield | 24 | 12 | BF22 shieldPowerPct +25% -> +35% | self / 10t |
| sup_vital_link | 30 | 12 | BF23 healReceivedPct +30% -> +42% | all_allies / 3t |
| sup_shield_harmonics | 30 | 12 | BF24 shieldRegenPctAdd +4 -> +5.6 | all_allies / 3t |
- BF21–BF24 symbols (all present in @material-symbols/font-400): BF21 `healing`, BF22 `verified_user`, BF23 `volunteer_activism`, BF24 `battery_charging_full`.
- Known old asserts (not fixed): saveV10Migration 68/236, engine.test 1070/1600/1802, battleFxFix prestage 226/319, shieldRegen.test:481, iconCatalog.test:170 (plus skillModsA2a:177 CSV15, statusRegistryS1a:403 prestage, statusChipsG4a1 #3/#4/#5).
- Checks: supportPackMg1a (6/6), skillSpecsS1c2 (6/6), passiveStatsS1c1 (6/6), suppliesCs1 (9/9) = 27/27 passed; tsc --noEmit & lint_applet passed. NOT checked in a real browser.
