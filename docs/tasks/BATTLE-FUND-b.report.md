BATTLE-FUND-b — One-way WP -> CR exchange with monthly cap + base upkeep auto-cover (No UI)
Items done: ITEM 1 (getBaseWpExchangeCap & getWpExchangeStatus summing ALL allied bases); ITEM 2 (applyExchangeNationWp & store exchangeNationWp one-way WP->CR with wp_exchange +CR/-WP ledger, no CR->WP); ITEM 3 (applyMonthlyBaseEconomy auto-cover before subsidy/inbox/desertion + economy wp_autocover news).
Files changed: src/types/game.ts, src/engine/battleFund.ts, src/store/useGameStore.ts, src/engine/baseEconomy.ts, src/engine/mapWorld.ts, src/utils/worldNewsFormat.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/bfundb.test.ts (new), docs/CODEMAP.md.
Tests & typecheck: bfundb.test.ts (4/4), bfunda.test.ts (5/5), nat4.test.ts (5/5) passed (14/14); npx tsc --noEmit passed.
Exchange cap & status: src/engine/battleFund.ts -> getBaseWpExchangeCap, getWpExchangeStatus (row.base + perLevel + perTier*(life?.tier ?? startTierByType), resets on campaignMonth change).
One-way WP->CR store action: src/engine/battleFund.ts -> applyExchangeNationWp & src/store/useGameStore.ts -> exchangeNationWp (guards switch_off/bad_amount/no_wp/cap_reached, clamps to min(wp, nationWp, remaining)).
Base upkeep auto-cover: src/engine/baseEconomy.ts -> applyMonthlyBaseEconomy & src/engine/mapWorld.ts -> advanceCampaignMonth (converts min(fundWp, ceil(d/rate), remaining cap), keeps excess CR in life.fund, updates wpExchange.usedWp).
Auto-cover news: src/utils/worldNewsFormat.ts -> formatWorldNewsEntry & src/i18n/{vi,en}.ts -> worldNews.wp_autocover.
NOT checked in a real browser
