# TASK SUPPLY-CAP-1 Progress
- [x] STEP A — Save prompt and create progress checklist
- [x] ITEM 1 — adminConfig.supplyStack = { cap: 9999 }, getSupplyStackCap(adminConfig) used everywhere SUPPLY_STACK_CAP / MAX_SUPPLY_SHOP_QTY are used, notices "{cap}"
- [x] ITEM 2 — Admin field "Số lượng tối đa mỗi loại vật tư" with live example "Bộ sửa chữa T1: tối đa 9.999 cái"
- [x] TESTS — 3 small tests (default 9999 lets stock reach 1.000; Admin cap 50 blocks at 50 with notice; old save with 99 unchanged)
- [x] CHECKS — Related test files + npx tsc --noEmit + CODEMAP + report
