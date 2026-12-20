TASK BOX-1a — DONE (save version stays 16, no UI except i18n)
Items done: STEP A, ITEM 1 (Thẻ chiến công), ITEM 2 (Mystery boxes data/config), ITEM 3 (Engine & store), ITEM 4 (Consumables/starter/Thủ hộ wiring & i18n), TESTS (5).
New files: src/data/mysteryBoxes.ts, src/engine/mysteryBoxes.ts, src/engine/__tests__/mysteryBoxes1a.test.ts
Modified files: src/types/game.ts, src/engine/cardTiers.ts, src/engine/starterEvent.ts, src/engine/valueCardShop.ts, src/engine/supplies.ts, src/engine/capitalGuardian.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md
Tests & tsc: 4 related suites passed (20/20: mysteryBoxes1a 5/5, cardTiers1, starterEvent, supplyStackCap); npx tsc --noEmit 0 errors. Note: pre-existing capitalGuardianBr16b.test.ts test (e) expects old 5 skipped items/3 consumables (not modified per rules).
Rule — Thẻ chiến công: src/engine/starterEvent.ts (CardKind, CARD_ID_RE, getCardDef, getCardName/getCardDisplayName), src/engine/cardTiers.ts (DEFAULT_WP_CARD_TIER_VALUES, getCardTier, getCardTierValue), src/store/useGameStore.ts (redeemCard).
Rule — Box data/config/sanitization: src/data/mysteryBoxes.ts (DEFAULT_MYSTERY_BOXES_CONFIG, sanitizeMysteryBoxesConfig, getEffectiveMysteryBoxStats, getMysteryBoxName, getMysteryBoxDescription), src/engine/migration.ts (createDefaultAdminConfig, migrateSaveData).
Rule — Box rolling/apply/stacking: src/engine/mysteryBoxes.ts (rollMysteryBox, applyMysteryBoxRoll, grantMysteryBox, canOpenMysteryBoxRow, getSupplySellPrice).
Rule — Store open & admin grant: src/store/useGameStore.ts (openMysteryBox, adminGrantBoxItem, useConsumable).
Rule — Wiring & Thủ hộ: src/engine/supplies.ts (sanitizeConsumables mystery_box cap 99999), src/engine/starterEvent.ts (grantStarterEventPack mystery_box/card_wp), src/engine/capitalGuardian.ts (grantGuardianReward sections 2+4).
NOT checked in a real browser
