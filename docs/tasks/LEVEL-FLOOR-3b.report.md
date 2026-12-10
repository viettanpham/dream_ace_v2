# TASK LEVEL-FLOOR-3b Report
- Done: Store `clearRookieBoostUnlockPrompt()` (save v16 unchanged), Hòm đồ `'card_rookie_boost'` gold row + GEAR picker (ITEM 1), shared `RookieBoostDialog` confirm + stat-point result + `"Phân bổ chỉ số"` (ITEM 2), non-battle `RookieBoostUnlockWatcher` with `[Để sau]` (ITEM 3), WP shop `"Khu Cao cấp"` gold tile + purchase confirm (ITEM 4).
- Files: `src/store/useGameStore.ts`, `src/components/warehouse/RookieBoostDialog.tsx`, `src/components/warehouse/CardVoucherPanel.tsx`, `src/App.tsx`, `src/components/ShopScreen.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/levelFloor3b.test.tsx`.
- UI — Hòm đồ card row & GEAR picker: `src/components/warehouse/CardVoucherPanel.tsx` -> `CardVoucherPanel` (`warehouse-card-row-card_rookie_boost`, `rookie-boost-gear-picker`).
- UI — Confirm dialog: `src/components/warehouse/RookieBoostDialog.tsx` -> `RookieBoostDialog` (`rookie-boost-confirm-dialog`).
- UI — Unlock prompt watcher: `src/components/warehouse/RookieBoostDialog.tsx` -> `RookieBoostUnlockWatcher`, mounted in `src/App.tsx` -> `AppShell`.
- UI — WP shop "Khu Cao cấp": `src/components/ShopScreen.tsx` -> `ShopScreen` (`shop-wp-premium-section`, `shop-wp-premium-confirm-dialog`).
- Checks: `vitest --reporter=dot` (`levelFloor3b.test.tsx`, `levelFloor3a.test.ts`: 2 files, 9/9 passed) + `npx tsc --noEmit` (0 errors).
NOT checked in a real browser
