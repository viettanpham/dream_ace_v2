# TASK LEVEL-FLOOR-3a Report
- STEP 0 (1/3): `pilot.cards` (`Record<string, number>`) is sanitized in `starterEvent.ts`; `CardVoucherPanel.tsx` calls `redeemCard()`; normal level-up uses `applyExpToGear()` (`+3` stat points/lv) capped by `getMaxLevel()`.
- STEP 0 (2/3): `buyGear()` (`useGameStore.ts`) unlocks GEARs; `refreshWpMarket()` tracks `wpShopRefreshCount` & rolls `wpMarketOffers`; `getWorldLevelView()` (`worldLevel.ts`) exposes `{ active, yearsPast, worldValue }`.
- STEP 0 (3/3): `EventToastWatcher.tsx` owns the top-center toast queue (cap 3, battle deferral); added transient `systemToastQueue` + `consumeSystemToasts()` on `useGameStore` for system banners.
- ITEM 1: Added `adminConfig.rookieBoost` defaults/sanitizer, `'card_rookie_boost'` in `pilot.cards`, and optional `pilot.rookieBoostState` preserved in `migration.ts` (save version stays 16).
- ITEM 2: Implemented `previewRookieBoost()`, `applyRookieBoostCard()`, and store `useRookieBoostCard(gearId)` granting unspent stat points via `applyExpToGear()`, setting EXP 0, logging, and never consuming on refusal.
- ITEM 3: Wired one-time threshold gift on world-day ticks, unlock gift + `pendingUnlockPrompt` in `buyGear()`, and `adminGrantRookieBoostCards()`, each pushing the banner through `EventToastWatcher`.
- ITEM 4: Wired WP shop 1-slot rare `premiumStock` roll/refresh/expiry in `refreshWpMarket()` & world-day ticks (other rows unchanged), plus `buyPremiumRookieCard()` (requires WP + CR) and `getPremiumStockView()`.
- ITEM 5: Added collapsed `<AdminSection id="rookie-boost">` (`RookieBoostAdminBlock.tsx`) after `world-level`, `ADMIN_SECTION_META` entries, `NumberTextInput` fields with hints/live examples, grant action, stock line, and vi/en i18n.
- CHECKS: `vitest --reporter=dot` (`levelFloor3a`, `levelFloor1`, `adminUx1`, `admincolor`: 4 files, 17/17 passed) + `npx tsc --noEmit` (0 errors); no player UI added.
NOT checked in a real browser
