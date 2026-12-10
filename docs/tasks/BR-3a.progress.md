# TASK BR-3a Progress
- [x] STEP 0: Read-only audit of Record<BaseType>, baseType switches, life.tier/getEffectiveBaseTier/tierUp, manager auto-build, siegeShield/siegeHp writers
- [x] ITEM 1: 16 BaseType ids + NEW src/engine/baseTypes.ts (DEFAULT_BASE_TYPE_TABLE, adminConfig.baseTypes, passives wired to existing keys) + update all Record<BaseType, ...> & i18n
- [x] ITEM 2: getBaseLevel, getBaseMk, formatBaseSize, getEffectiveBaseTier (min(5, mk+1); capital keeps slot/capitalOnly tier 5), enemyLevel.getBaseMkIndex, map Lv label
- [x] ITEM 3: "Mở rộng căn cứ" maxLevel 15 / capital allowed / costByLevel, bậc rule in canBuild ('mk_too_low'), monthly auto-upgrade for both factions + base/nation logs + MK-up log
- [x] ITEM 4: getBaseSiegeMax by type + level + MK + capitalMult + siegeHpMaxPct, baseState.siegeMaxSnapshot percent-preserving rescale, wins/repair helpers + migration
- [x] TESTS & CHECKS & DOCS: 5 tests in src/engine/__tests__/baseTypesBr3a.test.ts + vitest/tsc + CODEMAP + BR-3a.report.md
