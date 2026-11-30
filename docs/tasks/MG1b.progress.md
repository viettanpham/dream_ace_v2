# TASK MG1b Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/MG1b.md and create checklist docs/tasks/MG1b.progress.md
- [x] ITEM 1a: Add healCooldownTurns & overhealToShieldPct to PASSIVE_STAT_KEYS, PassiveStatKey, GearPassiveBonuses, scaling & passive_stat validator
- [x] ITEM 1b: Implement healCooldownTurns in combat.ts cooldown setting + effective cooldown tooltips (skillDisplay.ts / SkillView.tsx)
- [x] ITEM 1c: Implement overhealToShieldPct in combat.ts heal_single & skillSpecs.ts heal_hp_pct (20% maxShield cap, Khiên vỡ = 0, log suffix " (+N SHD tràn)") + combatLogFormat
- [x] ITEM 2: Add sup_passive_rapid_triage & sup_passive_overflow to skills.json + vi/en names/desc + tooltip formatting
- [x] TESTS & CHECKS: Write <=5 tests, extend A2a/S1c snapshots for 56->58, run related tests (--reporter=dot) + tsc --noEmit / lint_applet
- [x] REPORT: Update docs/CODEMAP.md, write docs/tasks/MG1b.report.md (<= 10 lines) and print it
