# Báo cáo TASK UI-HAUCAN-CHIHUY

## Trạng thái từng ITEM
- **ITEM 1 — Sửa tồn đọng UI-PHICO**: **DONE**
  - `GearView.tsx` (`gear-ship-box`), `FormationEditor.tsx` (header 2 dòng trên điện thoại, nâng cỡ chữ tap target), `SidebarNav.tsx` & `TopHud.tsx` (nút chế độ dùng icon + nhãn hành động, badge góc trên mini sidebar, hiển thị đủ nút mở thanh trên, trạng thái nhấn group trên điện thoại, icon tàu cho Hạm đội).
- **ITEM 2 — Shop "Hàng đang bán" và "Bán"**: **DONE**
  - `ShopScreen.tsx`: gom 1 dòng `shop-toolbar`, 1 nút `shop-filter-open-btn` mở chung `BottomSheet` lọc ở mọi kích thước (`shop-slot-tabs`, `shop-class-tabs`) kèm chip lọc bỏ được; danh sách Mua/Bán dùng hàng gọn `grid-cols-1 lg:grid-cols-2` mở detail `BottomSheet` dùng chung; giữ hàng Chợ đen nổi bật trên cùng.
- **ITEM 3 — Shop "WP" và "Vật tư"**: **DONE**
  - `ShopScreen.tsx` & `SupplyShopPanel.tsx`: chuyển giới thiệu WP vào nút `(i)`, hàng gọn 2 cột `lg+` mở detail sheet; tab Vật tư có công tắc 2 nút `supply-area-switch` (`supply-tab-cr` / `supply-tab-wp`, voucher thuộc WP), 1 dòng làm mới gộp (giữ `data-testid="supply-refresh-wait"` khi chạm giới hạn), hiển thị 1 lý do ưu tiên mỗi vật phẩm qua `formatRowReasonSummary` (gồm cả lý do nút số lượng đầu tiên bị khóa nếu `x1` còn mua được).
- **ITEM 4 — Kho đồ**: **DONE**
  - `WarehouseView.tsx` & `CardVoucherPanel.tsx`: bỏ khung `<section>` thừa quanh bộ lọc & nút chuyển tất cả; ô vật phẩm giảm xuống `h-[72px]`, nhãn đang trang bị nằm nội dòng bên phải hàng 3 (không che tên ô, dùng viền + nhãn thay nền xanh đặc); thẻ/voucher/rương/huân chương chia `lg:grid-cols-2`.
- **ITEM 5 — Gom Hạm đội về 1 nơi**: **DONE**
  - `hubNav.ts` (`isFleetsTabVisible` dùng `||`), `useGameStore.ts` (`openCommandSubTab('cmdr'|'fleet', id)` điều hướng về `activeTab: 'fleets'`), `HangarScreen.tsx` (`FleetsHubView` thêm công tắc `fleets-switch-cmdr` / `fleets-switch-regular`), `CommandView.tsx` (bỏ mục `fleet`, đổi nhãn tab `command-tab-military` thành `"Tình báo"` giữ nguyên testid và chấm thương nhân), `CommandFleetTab.tsx` & `CommandFleetCard.tsx` (hỗ trợ `focusFleetId` tự mở rộng/cuộn/viền nhấn và xếp dòng `<1024px`).
- **ITEM 6 — Bộ chỉ huy > Tổng quan & thời gian Hộp thư**: **DONE**
  - `CommandOverviewTab.tsx`: thêm khối đầu `overview-action-needed` (`"Việc cần xử lý"` dùng selector sẵn có, hoặc `overview-action-empty`), hộp tóm tắt gọn, 2 dòng lãnh đạo thu gọn/mở rộng (`overview-vss-leader-toggle`, `overview-enemy-leader-toggle`), các khối chiến dịch/sự kiện/tin tức thu gọn mặc định; `CommandInboxTab.tsx` định dạng thời hạn bằng `formatWorldDuration` (vd `"2 ngày 23 giờ"` thay vì số thập phân `"2.9979"`).

## Kiểm tra kỹ thuật
- **`npx tsc --noEmit`**: **PASS** (0 lỗi).
- **Vitest (`--reporter=dot` chỉ trên các file liên quan, không chạy full suite / build production)**:
  - **PASS (22 file)**:
    - `uiHaucanChihuy.test.tsx` (6/6)
    - `uiPhico.test.tsx`
    - `cmdTabs1.test.tsx` (bao gồm test 4 & 5)
    - `shopAndIcons.test.tsx`
    - `supplyShopUiCs3b.test.tsx` (đã sửa baseline test 4 và lỗi test 2)
    - `supplyShopV2b.test.tsx`
    - `supplyShopConfirm.test.tsx`
    - `supplyCrateShopSupGenB.test.tsx`
    - `cardShopCard2.test.tsx`
    - `cardChestCard3.test.tsx`
    - `levelFloor3b.test.tsx`
    - `warehouseViewW1b1.test.tsx`
    - `commandFleetTabBr21.test.tsx`
    - `cmd1a.test.tsx`
    - `cmd1b.test.tsx`
    - `cmd2.test.tsx`
    - `cmd3.test.tsx`
    - `foe3b.test.tsx`
    - `uiNav4.test.tsx`
    - `libraryAdmiralsBr22.test.tsx`
    - `cmdrUi1a.test.tsx`
    - `cmdr2a1.test.tsx`
  - **Còn FAIL (4 file — đều là lỗi nền hoặc ngoài phạm vi, không suy yếu assertion)**:
    - `formationEditor.test.tsx` (1 lỗi nền đã biết: `"renders 3 horizontal rows"` — `2/25` vs `2/50`).
    - `eventsInfo1.test.tsx` (1 lỗi nền đã biết: `TEST A` popup sự kiện thiếu chữ `'còn'`).
    - `foe2.test.tsx` (1 lỗi nền đã biết: test 3 `Map briefing`; test 1 & 4 đã cập nhật mở toggle lãnh đạo và PASS).
    - `warehouseQuickSellW1b2.test.tsx` (1 lỗi chuỗi cũ ngoài phạm vi task: `vi.ts:10013` `'gear.box.overflowLine': 'Kho đầy: {n} vật tư đã bán được {cr} CR'` không khớp regex sweep).

## Danh sách file thay đổi
- Mã nguồn: `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/GearView.tsx`, `src/components/FormationEditor.tsx`, `src/components/SidebarNav.tsx`, `src/components/TopHud.tsx`, `src/components/ShopScreen.tsx`, `src/components/SupplyShopPanel.tsx`, `src/components/WarehouseView.tsx`, `src/components/warehouse/CardVoucherPanel.tsx`, `src/utils/hubNav.ts`, `src/store/useGameStore.ts`, `src/components/HangarScreen.tsx`, `src/components/command/CommandView.tsx`, `src/components/command/CommandFleetTab.tsx`, `src/components/command/CommandFleetCard.tsx`, `src/components/command/CommandOverviewTab.tsx`, `src/components/command/CommandInboxTab.tsx`
- Test: `src/components/__tests__/uiHaucanChihuy.test.tsx` (mới), `cmdTabs1.test.tsx`, `supplyShopUiCs3b.test.tsx`, `supplyShopV2b.test.tsx`, `shopAndIcons.test.tsx`, `warehouseQuickSellW1b2.test.tsx`, `commandFleetTabBr21.test.tsx`, `libraryAdmiralsBr22.test.tsx`, `cmd1a.test.tsx`, `foe2.test.tsx`
- Tài liệu: `docs/CODEMAP.md`, `docs/tasks/UI-HAUCAN-CHIHUY.md`, `docs/tasks/UI-HAUCAN-CHIHUY.progress.md`, `docs/tasks/UI-HAUCAN-CHIHUY.report.md`

## Chưa kiểm tra trên trình duyệt thật (NOT checked in a real browser)
- Chưa mở trình duyệt thật và chưa chụp screenshot đối chiếu ở các kích thước `360x800`, `390x800`, `820x1180`, `1180x820`, `1440x900` (tràn ngang, vị trí tàu trong `gear-ship-box`, vùng chạm 44px thực tế, hiệu ứng cuộn/focus thẻ hạm đội, bố cục 2 cột `lg+` của Shop/Kho đồ).
