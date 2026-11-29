# CS5 Report — Battle Buff Supplies (ATK / DEF / Crit) + Admin Fields
Done: ITEM 1–3 + TESTS + CHECKS (src/types/game.ts, src/data/{consumables,consumables.json}, src/engine/{supplyEffects,supplies,combat,shop,npcSupply,migration}.ts, src/components/{SupplyLoadoutBar,admin/SupplyEconomyAdminBlock}.tsx, src/utils/combatLogFormat.ts, src/i18n/{index,vi,en}.ts, src/engine/__tests__/{buffSuppliesCs5,buffSupplies1,suppliesCs1,supplyRebalanceCsBal}.*, docs/CODEMAP.md).
15 Templates (family "buff", registryTag "sys", cooldown 2t, duration 3t, perBattleLimit 2):
| Series | Icon | Effect | T1 (Lv5) | T2 (Lv10) | T3 (Lv20) | T4 (Lv30) | T5 (Lv40) |
|---|---|---|---|---|---|---|---|
| sup_atk_t1..t5 | BF02 | grant_attack_pct | +8% / 80 CR | +12% / 130 CR | +16% / 200 CR | +20% / 300 CR | +25% / 450 CR |
| sup_def_t1..t5 | BF03 | grant_defense_pct | +8% / 80 CR | +12% / 130 CR | +16% / 200 CR | +20% / 300 CR | +25% / 450 CR |
| sup_crit_t1..t5 | BF05 | grant_crit_pct (pts) | +4 / 100 CR | +6 / 160 CR | +8 / 240 CR | +10 / 360 CR | +12 / 540 CR |
Engine/NPC/Auto: BF02/BF03 refresh & BF05 highest (no additive stacking); combat.ts adds attacker critChance status (pct*100+flat) to computeCritWithOverflow (atk/def confirmed reading status); NPC random stock excludes 'buff' (fixed-seed battles identical) while explicit NPC buff stock uses DEF (<70% HP/SHD) & ATK/Crit (opposing alive) under cooldown/limit; player auto keeps 'buff' manual-only.
Checks: 7 files / 38 tests pass (buffSuppliesCs5 5/5, buffSupplies1 5/5, suppliesCs1 6/6, supplyRebalanceCsBal 6/6, npcSupplyUseCs6b 5/5, supplyLimitMultLvl2 5/5, supplyAiCs4 6/6); tsc --noEmit & lint_applet pass.
Known old asserts (untouched): saveV10Migration 68/236, engine.test 1070/1600/1802, battleFxFix prestage 226/319, shieldRegen.test:482, iconCatalog.test:170, skillModsA2a:177, statusRegistryS1a:403, statusChipsG4a1 #3-#5.
NOT checked in a real browser
