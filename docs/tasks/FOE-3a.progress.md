# FOE-3a Progress

- [x] STEP A — Save prompt verbatim, read CODEMAP, grep target symbols
- [x] ITEM 1 — Config nation.intelMerchant + switches.intelMerchant + pilot.intelMerchant/life.intelLv2Until/enemyFaction.leaderIntelUntil types & sanitizers & migration persistence
- [x] ITEM 2 — advanceIntelMerchantToDay (daily roll, battleActive stay/grace, spawn stock/BFS/weights/pricing, news)
- [x] ITEM 3 — buyIntelItem (commander/nation CR+WP + ledger 'merchant') + timed reveals in frontline.ts & enemyFaction.ts
- [x] ITEM 4 — Merchant events (merchantUpgradePct, merchantExtraItems, sys_intel_festival, sys_scout_contest, merchantEventsV1 migration)
- [x] ITEM 5 — Summon (getSummonStatus, summonIntelMerchant store action) & world-day tick integration in useGameStore.ts
- [x] TESTS & REPORT — 5 unit tests in src/engine/__tests__/foe3a.test.ts, npx tsc --noEmit, CODEMAP update, FOE-3a.report.md
