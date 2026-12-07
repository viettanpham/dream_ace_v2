# FOE-3a Report
- Items done: ITEM 1–5 (config, daily spawn/leave, buy CR+WP/reveals, merchant events, free summon).
- Files: src/engine/intelMerchant.ts (new), foe3a.test.ts (new), types/game.ts, nationConfig.ts, baseLife.ts, enemyFaction.ts, frontline.ts, data/events.ts, events.ts, migration.ts, useGameStore.ts, worldNewsFormat.ts, vi.ts, en.ts.
- Tests: vitest foe3a.test.ts 5/5 passed; tsc --noEmit 0 errors (no full vitest/build).
- Config & state: src/types/game.ts (NationIntelMerchantConfig, PilotIntelMerchantState, intelLv2Until, leaderIntelUntil, merchantEventsV1); src/engine/nationConfig.ts (DEFAULT_INTEL_MERCHANT_CONFIG, sanitizeNationConfig).
- Persistence: src/engine/baseLife.ts (sanitizeBaseLifeState); src/engine/enemyFaction.ts (sanitizePilotEnemyFaction); src/engine/migration.ts (sanitizePilotIntelMerchant, applyMerchantEventsV1Migration).
- Spawn/leave/summon: src/engine/intelMerchant.ts (advanceIntelMerchantToDay, getHostileBaseHopsFromAllied, computeIntelMerchantAppearChance, computeIntelMerchantWeights, getSummonStatus, applySummonIntelMerchant).
- Buy & reveals: src/engine/intelMerchant.ts (applyBuyIntelItem + nationLedger kind 'merchant'); src/engine/frontline.ts (isVisible, visibleNodeIds); src/engine/enemyFaction.ts (getEnemyIntelLevel, getEnemyLeaderIntel).
- Events & store: src/data/events.ts (SYS_EVENT_INTEL_FESTIVAL_ID, SYS_EVENT_SCOUT_CONTEST_ID); src/engine/events.ts (sanitizeEventModifier); src/store/useGameStore.ts (tickWorldClock, finalizeBattleOutcome, buyIntelItem, summonIntelMerchant).
- World news & i18n: src/utils/worldNewsFormat.ts (case 'intel'); src/i18n/vi.ts + src/i18n/en.ts (worldNews.intel_merchant_*, admin.nation.switches.intelMerchant).
NOT checked in a real browser
