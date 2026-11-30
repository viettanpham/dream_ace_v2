TASK CARD-3 Report — Skill Card Chests (active / passive)
- ITEM 1 (Consumables & Open): src/types/game.ts, src/engine/supplies.ts, src/engine/cardShop.ts, src/components/GameIcons.tsx, src/store/useGameStore.ts, src/components/GearView.tsx, src/i18n/{vi,en}.ts (skill_chest_active/passive, stack cap 99, rollSkillCardFromChest, grantSkillCardChest, useConsumable + GearView "Mở" & all-owned guard).
- ITEM 2 (Config & Math): src/types/game.ts, src/engine/cardShop.ts (cardShop.chests = { enabled: true, factor: 0.5, priceMult: 1 }; no upper cap on factor/priceMult; percent clamped 0–100).
- ITEM 3 (Stock & WP Shop UI): src/engine/{cardShop,migration}.ts, src/store/useGameStore.ts, src/components/ShopScreen.tsx (optional cardChestStockWp w/o save bump v15, shared rollCardShopStocks() at all card-shop roll points + Admin reroll, buySkillChestWp, "Hòm thẻ kỹ năng" group above WP cards).
- ITEM 4 (Admin CP): src/components/admin/CardShopAdminBlock.tsx (enabled, factor, priceMult + live examples, +1 test grant buttons, default reset).
- Chest defaults: chance = min(100, baseRatePct × factor) = 10% × 0.5 = 5% (both kinds, max 1 each/restock); price = max(1, round(avg(getSkillCardPrice of kind) × priceMult)) -> Active avg 11555.56 × 1 = 11556 WP (9 cards), Passive avg 8000 × 1 = 8000 WP (9 cards).
- Checks: cardChestCard3 (4/4), cardShopCard2 (4/4), supplyRewardsGenA (6/6) passed (--reporter=dot); npx tsc --noEmit passed (0 errors); vi/en key parity 0 missing.
NOT checked in a real browser
