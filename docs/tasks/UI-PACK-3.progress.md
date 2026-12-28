# UI-PACK-3 Progress

- [x] STEP A: Save prompt verbatim and create progress checklist
- [x] ITEM 0a: Clean docs/tasks (keep UI-PACK-2.report.md and UI-PACK-3.*)
- [x] ITEM 0b: Fix SIDEBAR_UNIT_PANEL_HEIGHTS.statusAreaPx = getFixedStatusAreaHeightPx(2, false) (88px) & verify battleSidebarPanelSb2
- [x] STEP 0: Read-only audit of worldOps, BattleState chiVien, tradeRoutes, shop WP boxes, mysteryBoxes nano, nanoMaterial
- [x] ITEM 1: Enemy operations UI (map badge, briefing line, overview block, prestage header, chong_pha_hoai mission)
- [x] ITEM 2: Our operations UI (collapsible "Chiến dịch phe ta" in Bộ chỉ huy > Tổng quan, launch/target picker, council proposal + Hộp thư)
- [x] ITEM 3: Mid-battle reinforcement UI (prestage chi viện lines, arrival banner 2-3s + log, fade-in at end of row, radar/queue)
- [x] ITEM 4: Trade routes UI (map toggle dashed lines, Căn cứ tab summary & list, detail + [Đến xử lý], briefing line)
- [x] ITEM 5: WP shop mystery boxes (refresh roll ratePct, offer card, buy uses grantMysteryBox, EV only when showAdditionalInfo)
- [x] ITEM 6: Nano boxes (engine + Admin + base picker + overflow sold at base market, never wallet)
- [x] TESTS & CHECKS: uiPack3.test.tsx (<=7 tests) + targeted vitest + tsc + CODEMAP + report
