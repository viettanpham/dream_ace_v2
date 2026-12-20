TASK TESTFIX-SUPPLY-1 — DONE (tests only; save version untouched)
- src/engine/__tests__/suppliesCs1.test.ts: test 3 passes explicit cap 99 to sanitizeConsumables/addSupplyToConsumables and expects 99 — PASS (9/9).
- src/engine/__tests__/supplyShopCs3a.test.ts: test 2 sets adminConfig.supplyStack.cap = 99 and expects 99; test 4 passes cap 99 to sanitizeSupplyShopStock — PASS (5/5).
- src/components/__tests__/supplyShopUiCs3b.test.tsx: tests 2 and 5 set adminConfig.supplyStack.cap = 99 for "Vượt tối đa 99" and 1..99 clamp — PASS (5/5).
- src/engine/__tests__/supplyRewardsGenA.test.tsx: test 6 sets adminConfig.supplyStack.cap = 99 and expects 99 — PASS (6/6).
- src/engine/__tests__/cardChestCard3.test.tsx: test 2 matches current i18n inv.consumableSkillChestAllOwned ("Chỉ huy đã sở hữu mọi thẻ loại này."); test 3 passes cap 99 to sanitizeConsumables — PASS (4/4).
- src/engine/__tests__/capitalGuardianBr16b.test.ts: test (e) separates skill chests (3/6) from 4 Mythic mystery boxes (50/5/30/10 at 1x, 100/10/60/20 at 2x) + card_wp_5000 (10/20), asserts skippedNames/logs/logEntries empty, keeps 1 public news line — PASS (5/5).
Checks: 6 test files passed (34/34); npx tsc --noEmit 0 errors.
Real bugs found: None (all 9 failures were outdated cap-99, copy, or pre-BOX-1a reward expectations; current i18n text "Chỉ huy..." is valid).
NOT checked in a real browser
