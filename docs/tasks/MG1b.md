TASK MG1b — Support pack 2: passives Rapid Triage (Lv35) and Overflow (Lv50). Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/MG1b.md, checklist docs/tasks/MG1b.progress.md, tick items, final report docs/tasks/MG1b.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol. Open ONLY: src/data/skills.ts PASSIVE_STAT_KEYS + the 'passive_stat' validator (S1c-1); src/engine/skills.ts getGearPassiveBonuses + GearPassiveBonuses; combat.ts the line that sets the cooldown after a skill is used (grep "skillCooldowns" near "skill.cooldown"); src/engine/skillSpecs.ts HP heal path (MG1a formula); src/data/skills.json (grep sup_passive_ and the end of the array only); one passive skill.<id> key pair in vi.ts / en.ts. Related tests only + tsc. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged.

SCOPE: 2 new passive_stat keys + 2 skills.json rows + i18n. No layout change (SkillView shows them through the S1b passive slots). Other skills unchanged.

ITEM 1 — Keys. Add to PASSIVE_STAT_KEYS and GearPassiveBonuses: healCooldownTurns (value by level: 1 at Lv1-4, 2 from Lv5; NOT the normal passive scaling) and overhealToShieldPct (40% at Lv1 + 10% per level, max 100%). healCooldownTurns: when the unit uses a HEAL skill (spec row with heal_hp_pct or restore_shield_pct, or effectKind heal_single / heal_field_hot / energize_shield_field; NOT buff-only spec rows such as the 4 MG1a buffs, NOT full_recovery_elite / Genesis Wave) the stored cooldown = max(1, skill.cooldown - value); tooltips of affected skills show the real cooldown. overhealToShieldPct: for HP heals the unit casts by skill (instant heals, not HoT ticks, not supplies) the part above the target's max HP (computed after all multipliers, before clamping) x pct becomes shield on that target, capped at 20% of the target's max shield per heal, 0 while Khiên vỡ; log suffix " (+N SHD tràn)". Validator accepts both keys only on category passive.

ITEM 2 — Rows (classScope support, category passive, effectKind passive_stat, targetType self, spCost 0, cooldown 0, registryTag sys, icon from the catalog): sup_passive_rapid_triage "Cấp cứu nhanh" key healCooldownTurns, unlock Lv35; sup_passive_overflow "Tràn năng lượng" key overhealToShieldPct, unlock Lv50; vi + en name/desc ("Giảm 1 lượt hồi chiêu skill hồi (2 lượt từ Lv5), tối thiểu 1", "HP hồi dư chuyển thành khiên: 40% (+10%/cấp), tối đa 20% khiên/lần").

HARD LIMITS: catalog loads with 0 dropped rows (56 -> 58); other rows unchanged (snapshot extended only for the 2 new rows); a gear without these passives equipped = identical battle for a fixed seed; equipped-only passive rule (S1b) still applies.

TESTS (max 5, small): catalog = 58, 0 dropped; Regen Grid 4 -> 3, Aegis Field 5 -> 4, Energize Target 2 -> 1, Nanite Mend stays 1, MG1a buffs (cd 12) unchanged, Lv5 gives -2 with min 1; overheal to shield at Lv1 40% and Lv5 80%, cap 20% max shield, 0 under Khiên vỡ, not for HoT / supplies; unequipped passive = no effect; vi/en parity.

CHECKS (slim): related test files with --reporter=dot + tsc --noEmit / lint_applet. NO full vitest, NO production build. Known old asserts (saveV10Migration 68/236, engine.test 1070/1600/1802, battleFxFix prestage 226/319, shieldRegen.test:481, iconCatalog.test:170, skillModsA2a:177, statusRegistryS1a:403, statusChipsG4a1 #3-#5): list in one line, do not fix.

REPORT (<= 10 lines): items + files; Support passive table (6 passives, Lv1/5/10 values, unlock); tests; ends "NOT checked in a real browser".
