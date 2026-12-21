# TASK TRADE-1a Report
Items done: STEP A, STEP 0, ITEM 1 (nodes/routes/config), ITEM 2 (month-tick income/both factions/snapshot/v16), ITEM 3 (pirate spawn weights), ITEM 4 (news + nation ledger + i18n), ITEM 5 (Admin "Giao thương"), TESTS & CHECKS.
Files changed: NEW src/engine/tradeRoutes.ts, NEW src/engine/__tests__/trade1a.test.ts; edited src/types/game.ts, src/engine/baseLifeConfig.ts, src/engine/baseEconomy.ts, src/engine/mapWorld.ts, src/store/useGameStore.ts, src/engine/migration.ts, src/engine/pirates.ts, src/engine/nationInbox.ts, src/utils/newsKindStyle.ts, src/utils/worldNewsFormat.ts, src/components/admin/BaseLifeAdminBlocks.tsx, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
Tests & typecheck: vitest (trade1a.test.ts, pirates.test.ts, foeEcon1.test.ts) 3 files / 15 passed (0 failed); npx tsc --noEmit passed (0 errors).
Rule locations:
- Nodes, hub levels & shortest-path backbone/feeder routes: src/engine/tradeRoutes.ts (getTradeNodeLevel, computeFactionTradeRoutes, computeMonthlyTradeRoutes) & src/engine/baseLifeConfig.ts (DEFAULT_BASE_LIFE_TRADE_CONFIG, sanitizeBaseLifeTradeConfig).
- Month-tick pre-split income (allied & hostile) + snapshot + v16 save: src/engine/baseEconomy.ts (computeMonthlyIncomeSplit, applyMonthlyBaseEconomy, applyMonthlyEnemyEconomy), src/engine/mapWorld.ts (advanceCampaignMonth), src/engine/migration.ts (sanitizePilotTradeRoutes).
- Pirate spawn weight on active allied routes: src/engine/pirates.ts (rollIncident, spawnOnMonth, ensureIdle).
- News ('trade') & nation ledger ('trade'): src/engine/mapWorld.ts (advanceCampaignMonth), src/engine/baseEconomy.ts (applyMonthlyBaseEconomy), src/engine/nationInbox.ts (VALID_LEDGER_KINDS), src/utils/newsKindStyle.ts (NEWS_KIND_STYLES), src/utils/worldNewsFormat.ts (formatWorldNewsParts).
- Admin "Giao thương" section & live examples: src/components/admin/BaseLifeAdminBlocks.tsx (BaseLifeTradeBlock) & src/components/AdminPanel.tsx (AdminSection id="baselife-trade").
NOT checked in a real browser
