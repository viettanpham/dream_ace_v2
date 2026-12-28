# UI-PACK-3 Report
- Status: DONE (ITEMS 0a, 0b, 0, 1, 2, 3, 4, 5, 6, tests, checks, CODEMAP).
- ITEM 0b: Fixed sidebar panel height derivation (88px status area, 236px total) and updated battleSidebarPanelSb2 assertions.
- ITEM 1: Enemy ops map badge, briefing line, overview block/history, prestage op lines, chong_pha_hoai title/deadline.
- ITEM 2: Collapsible allied ops block in Command Overview, target picker, disabled reason, shared CouncilOpProposalCard in Overview and Inbox.
- ITEM 3: Prestage ally/enemy chi viện lines (enemy hidden below intel 1) and 2.8s floating ChiVienArrivalBanner in BattleOverlays.
- ITEM 4: Trade routes map toggle (localStorage, default off), dashed SVG overlay, Bases summary/list, TradeRouteDetailDialog.
- ITEM 5: WP shop mystery box rolling (preserves guaranteed offers), grantMysteryBox purchase with stock, confirm sheet, gated EV.
- ITEM 6: Nano boxes enabled with T1-T5 ranges (Admin editable), 4 rows (`huyen_thoai` grade ID), base picker, overflow sold to base market (never wallet).
- Skipped: Left existing `log.chiVienArrived` text formatting in `src/i18n/index.ts` untouched to keep `cvMid1.test.ts` green.
- Files: `worldOpDisplay.ts`, `WorldOpsOverviewBlock.tsx`, `TradeRoutesBlock.tsx`, `ChiVienArrivalBanner.tsx`, `uiPack3.test.tsx` (new); `statusDisplayPrefs.ts`, `FixedStatusArea.tsx`, `battleDisplay.ts`, `BattleSidebarUnitPanel.tsx`, `battleSidebarPanelSb2.test.tsx`, `mapStatusBadges.ts`, `BaseMissionsTab.tsx`, `CommandOverviewTab.tsx`, `CommandInboxTab.tsx`, `CommandBasesTab.tsx`, `PrestageDialog.tsx`, `BattleOverlays.tsx`, `MapView.tsx`, `types/game.ts`, `engine/shop.ts`, `ShopScreen.tsx`, `useGameStore.ts`, `data/mysteryBoxes.ts`, `engine/mysteryBoxes.ts`, `MysteryBoxAdminBlock.tsx`, `MysteryBoxOpenDialog.tsx`, `GearView.tsx`, `vi.ts`, `en.ts`.
- Checks: Targeted vitest 7/7 suites passed (37/37 tests); `npx tsc --noEmit` exit 0. No full vitest, no production build.
- Safety: `battleVfx.ts`, `BattleVfxOverlay.tsx`, Firebase, and `CURRENT_SAVE_VERSION` (16) untouched.
NOT checked in a real browser
