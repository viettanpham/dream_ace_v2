# TASK MG1b Report — Support Pack 2 (Rapid Triage & Overflow)
- ITEM 1 (Keys & hooks): Added healCooldownTurns & overhealToShieldPct to src/types/game.ts, src/data/skills.ts (PASSIVE_STAT_KEYS, getEffectiveSkillCooldown, custom scaling, passive-only guard), src/engine/skills.ts, src/engine/stats.ts, src/engine/combat.ts (cooldowns & heal_single), src/engine/skillSpecs.ts (heal_hp_pct), src/utils/{combatLogFormat,skillDisplay}.ts, src/i18n/index.ts, and src/components/SkillView.tsx.
- ITEM 2 (Rows & i18n): Appended sup_passive_rapid_triage (Lv35) & sup_passive_overflow (Lv50) to src/data/skills.json (58 skills, 0 dropped) + vi/en names/descs in src/i18n/{vi,en}.ts.
- Support passives (Lv1 / Lv5 / Lv10, unlock): sup_passive_capacitor (+3/+15/+22.5 SP/t, Lv1) | sup_passive_field_medic (+10%/+50%/+75% HP heal, Lv10) | sup_passive_shield_tech (+10%/+50%/+75% SHD, Lv20)
  | sup_passive_reactor (+0.5% SHD+0.3% HP / +2.5%+1.5% / +3.75%+2.25%, Lv30) | sup_passive_rapid_triage (1 / 2 / 2 CD, Lv35) | sup_passive_overflow (40% / 80% / 100% max20%SHD, Lv50).
- Tests: supportPackMg1b (5/5), supportPackMg1a (6/6), passiveStatsS1c1 (6/6), skillSpecsS1c2 (6/6), suppliesCs1 (9/9) passed (--reporter=dot); snapshots extended 56->58 in skillModsA2a/passiveStatsS1c1/skillSpecsS1c2/supportPackMg1a.
- Typecheck/lint: tsc --noEmit & lint_applet passed (0 errors); CURRENT_SAVE_VERSION unchanged (15); Firebase untouched.
- Known old asserts (untouched): saveV10Migration 68/236, engine.test 1070/1600/1802, battleFxFix prestage 226/319, shieldRegen.test:481, iconCatalog.test:170, skillModsA2a:177, statusRegistryS1a:403, statusChipsG4a1 #3-#5.
NOT checked in a real browser
