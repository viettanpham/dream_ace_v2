# TASK CARD-SHOP-1 Report
Done: STEP A, STEP 0, ITEM 1 (config/engine), ITEM 2 (store), ITEM 3 (shop rows/confirm), ITEM 4 (admin), TESTS (4), PART B (cleanup).
Files: `src/types/game.ts`, `src/engine/starterEvent.ts`, `src/engine/valueCardShop.ts`, `src/engine/migration.ts`, `src/store/useGameStore.ts`, `src/components/SupplyTradeConfirm.tsx`, `src/components/SupplyShopPanel.tsx`, `src/components/admin/ValueCardShopAdminBlock.tsx`, `src/components/admin/adminSectionMeta.ts`, `src/components/AdminPanel.tsx`, `src/components/__tests__/adminUx3b.test.tsx`, `src/i18n/{vi,en}.ts`, `src/engine/__tests__/cardShop1.test.ts`, `docs/CODEMAP.md`.
Checks: `npx tsc --noEmit` PASS; 8 test files (35 tests: `cardShop1`, `vouchersA`, `cardTiers1`, `supplyShopConfirm`, `supplyShopUiCs3b`, `adminUx1`, `admincolor`, `admindesc7b`) PASS.
Rules & Locations:
- Config/Rates/Pricing/Roll/Sanitize: `src/engine/valueCardShop.ts` (`DEFAULT_VALUE_CARD_SHOP_CONFIG`, `getValueCardRatePct`, `getValueCardPrice`, `rollValueCardStock`, `sanitizeValueCardStock`, `sanitizeValueCardShopConfig`), `src/types/game.ts` (`AdminConfig.valueCardShop`), `src/engine/migration.ts` (`migrateSaveData`, `CURRENT_SAVE_VERSION` stays `16`).
- Card Grant Helper: `src/engine/starterEvent.ts` (`addOwnedCard`).
- Store Stock & Buy: `src/store/useGameStore.ts` (`valueCardStockCredit`, `valueCardStockWp`, `buyValueCard`, `finalizeBattleOutcome`, `runMonthTick`, `refreshSupplyShop`, `adminRefresh`, `onRehydrateStorage`).
- Shop UI & Confirm: `src/components/SupplyShopPanel.tsx` (`renderValueCardSection`), `src/components/SupplyTradeConfirm.tsx` (`SupplyTradeConfirm`).
- Admin UI: `src/components/admin/ValueCardShopAdminBlock.tsx` (`ValueCardShopAdminBlock`), `src/components/AdminPanel.tsx` (`id="value-card-shop"`), `src/components/admin/adminSectionMeta.ts`.
- TASKS-CLEAN: archived 36 old files to `docs/_archive/tasks-archive-2026-12-09.zip` (`docs/tasks`: 62 before -> 27 after incl. this report, 9 IDs kept).
NOT checked in a real browser
