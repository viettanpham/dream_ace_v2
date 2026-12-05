# POLISH-1 Report
- ITEM 1 (CLOCK-TRIM-1): removed both MapView world clocks; formatted TopHud vi/en date-time in worldClockView.ts + MapView.tsx + worldClockUi2.test.tsx.
- ITEM 2 (ENRAGE-3): updated DEFAULT_ENRAGE_CONFIG (20/25/30 every 1 max 100) in balance.ts + enrageE2.test.ts + enrageE2b.test.tsx.
- ITEM 3 (GEAR-BAG-1a): GearView capacity bar N/CAP + notice tags + 3 consumable chips (Vật tư/Rương/Thẻ và voucher) + grouped 44px rows; types/game.ts, inventory.ts, GameIcons.tsx, GearView.tsx.
- ITEM 4 (GEAR-BAG-1b): extracted shared CardVoucherPanel.tsx (used by WarehouseView.tsx & GearView.tsx), collapsible groups + Collapse/Expand all + localStorage 'dreamAce.bagGroups.v1' + EXP missing/lost text in vi.ts/en.ts + gearBagPolish1.test.tsx.
- Box capacity: consumables do NOT count (uses pilot.inventory.length / getBoxCapacity, matching ShopScreen & WarehouseView).
- Note: no .git directory in workspace so per-item git commits could not run; full CardVoucherPanel extraction succeeded (no mode="cards" fallback needed).
- Tests: 49/49 passed across 10 related files (--reporter=dot); tsc: 0 errors (npx tsc --noEmit).
NOT checked in a real browser
