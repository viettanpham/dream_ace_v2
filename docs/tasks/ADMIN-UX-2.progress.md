# TASK ADMIN-UX-2 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/ADMIN-UX-2.md and create docs/tasks/ADMIN-UX-2.progress.md
- [x] ITEM 1: Move `active-slots`, `passive-slots`, `skill-tiers` from `battle` to `skills` (after `skills-actions`), and move `events` from `starter` to `campaign` (right after `campaign-world-clock`)
- [x] ITEM 2: Move `price-table`, `supply-shop`, `crate-shop`, `card-shop`, `buff-cards`, `card-tiers-medals` from `battle` to `shop` in final order (`shop-stock`, `price-table`, `shop-module-drop`, `shop-force-add`, `supply-shop`, `crate-shop`, `card-shop`, `buff-cards`, `card-tiers-medals`, `vouchers`); keep remaining 23 sections in `battle`
- [x] ITEM 3: Update tests that click moved tabs (`priceTablePrice1a`, `supplyShopUiCs3b`, `e1bEventsUi`, `admUi1`, plus any grep matches) and run related tests + `tsc --noEmit` + CODEMAP + report
