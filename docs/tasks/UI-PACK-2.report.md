# UI-PACK-2 Report
- Status: DONE (STEP A, ITEM 0a/0b, STEP 0, ITEMS 1–5, tests, checks, CODEMAP).
- ITEM 0: Cleaned docs/tasks (kept UI-PACK-1.report.md & UI-PACK-2.*). Fixed BattleSheets (portal query) and battleCardG4a2c (44/88px, overflow-y-visible).
- ITEM 1: Officer dialog Replace/Move/Remove, recruit-only officer rule, push-out notice, captain & in-transit locks.
- ITEM 2: Blocked-road card with BaseLinkChip, action line, "Tự đánh mở đường" switch (always in detail), and list tag "Đường bị chặn".
- ITEM 3: ConfigTransferAdminBlock (export/import dreamace-config JSON, per-section check, partial apply keeping current values on error/missing; CONFIG_CLOUD_ENABLED=false).
- ITEM 4: Mystery boxes in Bag + result dialog, Thẻ chiến công in CardVoucherPanel, MysteryBoxAdminBlock, card tier WP row, starter event menu entries.
- ITEM 5: MusterDialog on assault deploy + MusterAdminBlock ("Triệu tập quân khi tấn công").
- Files (new): ConfigTransferAdminBlock.tsx, MysteryBoxAdminBlock.tsx, MysteryBoxOpenDialog.tsx, MusterDialog.tsx, MusterAdminBlock.tsx, uiPack2.test.tsx.
- Files (edited): CommandCmdrOfficerDialog.tsx, CommandCmdrFleetDetail.tsx, CommandCmdrTab.tsx, GearView.tsx, CardVoucherPanel.tsx, CardTiersMedalsAdminBlock.tsx, StarterEventAdminBlock.tsx, MapView.tsx, AdminPanel.tsx, adminSectionMeta.ts, vi.ts, en.ts, BattleSheets.test.tsx, battleCardG4a2c.test.tsx, CODEMAP.md.
- Skipped/reported: battleSidebarPanelSb2.test.tsx (line 187: SIDEBAR_UNIT_PANEL_HEIGHTS.statusAreaPx=92 vs getFixedStatusAreaHeightPx(2,false)=88) left failing to report real 4px constant mismatch.
- Rules kept: battleVfx/BattleVfxOverlay untouched, CURRENT_SAVE_VERSION=16, no Firebase, no full vitest run, no prod build.
- Checks: 8/9 targeted test suites PASS (uiPack2 6/6, BattleSheets, battleCardG4a2c 4/4, cmdrUi1a, cmdrUi1b, configLoader, mysteryBoxes1a, muster1a); battleSidebarPanelSb2 1 red (above). `npx tsc --noEmit` exit 0.
NOT checked in a real browser
