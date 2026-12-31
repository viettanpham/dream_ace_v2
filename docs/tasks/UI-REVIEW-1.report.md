# Báo cáo TASK UI-REVIEW-1
- Hoàn thành: ITEM 1–10 (bố cục trận phone, màn tải quỹ đạo cong, `RowActionButton`, hàng Kỹ năng/Cửa hàng tách nút, hộp Kho đồ, xuất kích Bản đồ, thẻ Căn cứ <1800px, gọn không gian phone, chuẩn hóa chữ & `formatNumber`).
- File mới: `src/components/RowActionButton.tsx`, `src/components/__tests__/uiReview1.test.tsx`.
- File giao diện chính sửa: `App.tsx`, `BattleScreen.tsx`, `BattleRadarView.tsx`, `CampaignLoadingOverlay.tsx`, `SkillView.tsx`, `ShopScreen.tsx`, `WarehouseView.tsx`, `HubTabs.tsx`, `HubTabBars.tsx`, `MapView.tsx`, `command/CommandBasesTab.tsx`, `BattleResultDialog.tsx`, `TopHud.tsx`, `EffectsSettingsPanel.tsx`, `GearView.tsx`, `TitleScreen.tsx`, `SupplyShopPanel.tsx`.
- File phụ trợ/i18n sửa: `base/{BaseScreen,BaseSection,BaseResidentsSection,BaseMissionsTab}.tsx`, `src/utils/combatLogFormat.ts`, `src/i18n/{index,vi,en}.ts`, `docs/CODEMAP.md`.
- Không sửa: `src/engine`, luật trận, giá, `CURRENT_SAVE_VERSION` (16), `battleVfx.ts`, `BattleVfxOverlay.tsx`, Admin fields, Firebase.
- Kiểm thử mới: `uiReview1.test.tsx` PASS (14/14).
- Kiểm thử cập nhật: `shopAndIcons.test.tsx` (PASS, sửa selector `shop-sold-out-badge` & nhãn `Sold`/`To skills`), `loadFix1Ui.test.tsx` (PASS), `warehouseViewW1b1.test.tsx` (PASS).
- Kiểm thử liên quan đã chạy PASS ở lượt trước: `battlePhoneP1b`, `uiHaucanChihuy`, `uiPhico`, `cardShopCard2`, `uiMapBase`, `uiFrame1`, `uiFix2`, `uiNav4` (10/10 file xanh).
- Kiểm tra kiểu: `npx tsc --noEmit` PASS (0 lỗi).
- Bỏ qua theo yêu cầu: không chạy full vitest, không chạy production build.
- Tiến độ & CODEMAP: đã cập nhật `docs/tasks/UI-REVIEW-1.progress.md` và `docs/CODEMAP.md`.
NOT checked in a real browser
