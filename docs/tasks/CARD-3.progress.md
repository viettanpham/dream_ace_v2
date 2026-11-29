# TASK CARD-3 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/CARD-3.md and create checklist docs/tasks/CARD-3.progress.md
- [x] ITEM 1: ConsumableKind 'skill_chest_active'/'skill_chest_passive', stack/normalize, ConsumableIcon, vi/en names, rollSkillCardFromChest, grantSkillCardChest, useConsumable + GearView open/feedback ("Mở")
- [x] ITEM 2: Extend CardShopConfig with chests?: { enabled, factor, priceMult }, sanitizer, chance min(100, baseRatePct * factor), price round(avg * priceMult) >= 1
- [x] ITEM 3: Persisted cardChestStockWp, shared roll helper + migration/store/Admin reroll, ShopScreen WP chest rows + buySkillChestWp + lock/full feedback
- [x] ITEM 4: CardShopAdminBlock "Hòm thẻ kỹ năng" sub-group (enabled, factor, priceMult + live examples + 2 grant buttons + reset)
- [x] TESTS & CHECKS: Write/update <=4 tests, run related tests (--reporter=dot) + tsc --noEmit
- [x] REPORT: Update docs/CODEMAP.md, write docs/tasks/CARD-3.report.md (<= 10 lines) and print it
