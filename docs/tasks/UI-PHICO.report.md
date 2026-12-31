# BÁO CÁO HOÀN THÀNH — TASK UI-PHICO

## 1. Trạng thái từng ITEM

- **ITEM 1 — Left menu (`>= 768px`, `SidebarNav.tsx` + `utils/hubNav.ts`)**: **DONE**
  - Danh sách menu dùng chung `NAV_MENU_ENTRIES` / `getVisibleNavEntries(adminConfig)` trong `src/utils/hubNav.ts`.
  - Gồm: `Bản đồ`, nhóm `Phi cơ` (`Trang bị`, `Nhân vật`, `Kỹ năng`), nhóm `Hậu cần` (`Chợ`, `Kho đồ` giữ khóa battle/auto-repeat), nhóm `Chỉ huy` (`Bộ chỉ huy`, `Hạm đội` giữ `isCommandTabVisible`/`isFleetsTabVisible`), và `Thư viện`.
  - Header nhóm có chevron và `aria-expanded`; mặc định mở hết; nhóm thu gọn chứa trang hiện tại được highlight và hiển thị badge (`unspentPoints` trên `Nhân vật`, `openInboxCount` trên `Bộ chỉ huy`).
  - List cuộn dọc, nút xuất kích và logo cố định phía dưới.
  - 3 chế độ `full` (~176px) / `mini` (~64px PC tooltip, ~84px cảm ứng kèm nhãn nhỏ, đường kẻ mỏng giữa nhóm) / `hidden` (rail trái `w-6` kèm `nav-sidebar-restore-btn` `min-h-[56px]`, vùng chạm `44px`). Mặc định `full` ở `>= 1024px`, `mini` ở `768–1023px`. Lưu riêng theo bucket vào `localStorage` key `dreamAce.navLayout.v1`.

- **ITEM 2 — Top bar (`>= 768px`, `TopHud.tsx` + `BattleScreen.tsx`)**: **DONE**
  - 3 chế độ `full` / `mini` (`h-8`, 1 hàng gồm tên, cấp, CR, WP, ngày, cài đặt, nút đổi chế độ) / `hidden` (handle cạnh trên `tophud-hidden-bar` + `tophud-restore-btn`), mặc định `full`, lưu riêng trong `dreamAce.navLayout.v1`.
  - Hoạt động cả trong trận; khi top bar ẩn, `BattleScreen.tsx` hiển thị `battle-toolbar-return-hangar` (`Về căn cứ`) cạnh `battle-more-btn`, gọi cùng xác nhận rời trận qua `TOP_HUD_LEAVE_BATTLE_EVENT`.
  - Popover, `leave-battle-dialog` và sheet cài đặt vẫn mount ngoài nhánh điều kiện header. Phone top bar giữ nguyên.

- **ITEM 3 — Phone bottom bar (`< 768px`, `SidebarNav.tsx`)**: **DONE**
  - Giữ 4 mục (`Bản đồ`, `Phi cơ`, `Hậu cần`, `Chỉ huy`).
  - Nhóm có nhiều hơn 1 trang mở popup panel `nav-mobile-group-panel` ngay trên thanh (hàng `min-h-[44px]`, đánh dấu trang hiện tại, có badge). Chọn trang sẽ điều hướng và đóng panel; bấm lại mục đó, bấm ra ngoài hoặc nhấn `Escape` sẽ đóng panel.
  - `Bản đồ` hoặc nhóm chỉ còn 1 trang hiển thị sẽ mở thẳng.

- **ITEM 4 — Trang Trang bị (`GearView.tsx`, `gear/GearStatsBox.tsx`)**: **DONE**
  - `GearStatsBox` thu gọn: 1 dòng trên PC/tablet (tiêu đề + 6 chỉ số + `Mở`), lưới `3 cột x 2 hàng` trên phone; hợp nhất 1 nút `<button data-testid="gear-stats-toggle">` duy nhất để giữ focus khi đóng/mở.
  - `gear-ship-box` thu nhỏ (`130px` trên phone/tablet dọc, `220px` trên `lg+`).
  - 5 ô Extender khóa gom thành 1 dòng `gear-ext-locked-collapsed` trên mọi kích thước màn hình.

- **ITEM 5 — Trang Nhân vật (`GarageView.tsx`, `FormationEditor.tsx`)**: **DONE**
  - Bỏ box tên phi công riêng; thêm nút sửa tên inline (`garage-pilot-rename-btn` / `garage-pilot-rename-done`) ngay trong `character-summary`, dùng `t('common.confirm')` và logic `setPilotName`.
  - Thêm switch 2 nút `garage-panel-switch`: `Cộng điểm` (mặc định) và `Đội hình`, chỉ render 1 panel mỗi lần và giữ nguyên điểm `pending` chưa xác nhận khi chuyển qua lại.
  - `FormationEditor`: tiêu đề + sức chứa + nút `(i)` (`formation-info-btn`) nằm trên 1 dòng trên phone, đoạn hướng dẫn dài chuyển vào sau nút `(i)` (`formation-info-text`).

- **ITEM 6 — Trang Kỹ năng (`SkillView.tsx`)**: **DONE**
  - Tiêu đề section 1 dòng, câu giới thiệu chuyển vào sau nút `(i)`. Trên phone, 2 nút `Chiến thuật Auto` và `Mua Thẻ` nằm chung 1 hàng (`grid-cols-2 sm:flex`).
  - Ô nội tại: chỉ hiển thị ô đã mở + 1 dòng tóm tắt `passive-slots-locked-summary` (`Còn N ô khóa, ô kế mở ở Lv.X` hoặc `Còn N ô khóa`).
  - Kỹ năng nội tại và cửa hàng kỹ năng ở mọi kích thước đều dùng hàng gọn (`grid-cols-1 md:grid-cols-2 gap-2`, `skill-row-${skill.id}`) và mở chung `BottomSheet` (`skill-detail-dialog`) với đầy đủ mô tả, nút học/nâng cấp/trang bị/mua thẻ giữ nguyên luật và giá.

- **ITEM 7 — MapView leftovers & sửa 2 test chú giải (`MapView.tsx`)**: **DONE**
  - Tiêu đề `h2` dialog căn cứ đổi từ `truncate` sang `line-clamp-2 break-words sm:truncate`.
  - Dòng 2 của hàng trận đánh thêm `whitespace-pre px-1` cho dấu phân cách `·` và `ml-1.5` cho nhãn BOSS để giữ khoảng trắng hai bên trong flex container.
  - Sửa `mapFrontlineF2.test.tsx` test 3 và `pirateMapAdmin1b.test.tsx` test 1: bấm `[data-testid="map-legend-toggle-btn"]` trước khi assert, không làm yếu assertion.

## 2. Kết quả kiểm thử & TypeScript

- `npx tsc --noEmit`: **PASS (exit 0)**
- Vitest (`--reporter=dot`, chỉ chạy các file liên quan):
  - `src/components/__tests__/uiPhico.test.tsx`, `batch6.test.tsx`, `gearDesktopLayoutL1.test.tsx`, `gearPaperDollU2c1.test.tsx`, `garageCharacterU2a.test.tsx`, `gearScrollFix1.test.tsx`, `u1BattleLock.test.tsx`: **7/7 file, 35/35 test PASS**
  - `src/components/__tests__/cmd1a.test.tsx` (sau khi sửa selector `nav-item-command` và text `'Bộ chỉ huy'`): **1/1 file, 5/5 test PASS**
  - `src/components/__tests__/cmd2.test.tsx`, `topBar1.test.tsx`, `topHudDeclutter.test.tsx`, `gearUi2a.test.tsx`, `mapFrontlineF2.test.tsx`, `pirateMapAdmin1b.test.tsx`, `src/engine/__tests__/activeSlotsSkslotA.test.tsx`, `cardShopCard2.test.tsx`, `cardChestCard3.test.tsx`: **9/9 file, 42/42 test PASS** (tổng đợt 10 file trước khi sửa `cmd1a`: 9 pass / 1 fail; sau sửa `cmd1a`: 10/10 file, 47/47 test PASS)
  - Lưu ý: Không chạy full suite và không chạy production build theo quy định task.
- Các test **còn fail thuộc baseline đã biết** (không đụng tới theo yêu cầu): `battleRedesign` (1), `battleTurnQueueQ1` (1), `e1bEventsUi` (4), `eventsInfo1` (1), `eventsMonthB` (2), `eventsMonthC` (4), `g4bSActionStage` (1), `moduleSocketUiExt2c` (4), `noticeBannerU2b` (1), `st1Ui` (1), `statusChipsG4a1` (2), `worldClockH1a2` (2), `worldClockUi2` (1).
- 3 baseline yêu cầu sửa (`garageCharacterU2a`, `gearScrollFix1`, `u1BattleLock`): **ĐÃ SỬA VÀ PASS**.

## 3. File đã thay đổi

- Mã nguồn:
  - `src/utils/hubNav.ts`
  - `src/i18n/vi.ts`
  - `src/i18n/en.ts`
  - `src/components/SidebarNav.tsx`
  - `src/components/TopHud.tsx`
  - `src/components/BattleScreen.tsx`
  - `src/components/gear/GearStatsBox.tsx`
  - `src/components/GearView.tsx`
  - `src/components/GarageView.tsx`
  - `src/components/FormationEditor.tsx`
  - `src/components/SkillView.tsx`
  - `src/components/MapView.tsx`
- Kiểm thử:
  - `src/components/__tests__/uiPhico.test.tsx` (mới)
  - `src/components/__tests__/cmd1a.test.tsx`
  - `src/components/__tests__/batch6.test.tsx`
  - `src/components/__tests__/gearPaperDollU2c1.test.tsx`
  - `src/components/__tests__/mapFrontlineF2.test.tsx`
  - `src/components/__tests__/pirateMapAdmin1b.test.tsx`
  - `src/components/__tests__/garageCharacterU2a.test.tsx`
  - `src/components/__tests__/gearScrollFix1.test.tsx`
  - `src/components/__tests__/u1BattleLock.test.tsx`
- Tài liệu:
  - `docs/CODEMAP.md`
  - `docs/tasks/UI-PHICO.md`
  - `docs/tasks/UI-PHICO.progress.md`
  - `docs/tasks/UI-PHICO.report.md`

## 4. Chưa kiểm tra trên trình duyệt thật (NOT checked in a real browser)

- Bố cục trực quan, tràn ngang (`overflow-x`), cắt chữ và vùng hiển thị không cuộn ở các kích thước `360x800`, `390x800`, `820x1180`, `1180x820`, `1440x900`.
- Tooltip hover ở chế độ `mini` trên PC và hiển thị nhãn nhỏ dưới icon trên thiết bị cảm ứng thật.
- Lưu/khôi phục `dreamAce.navLayout.v1` qua thao tác reload thật của trình duyệt.
- Vị trí chồng lớp (`z-index`) của popover, `leave-battle-dialog` và sheet cài đặt khi `TopHud` ở chế độ `mini` / `hidden` trong trận chiến.
- Khoảng trắng thị giác hai bên dấu `·` trong `MapView` battle row line 2 và xuống 2 dòng của tiêu đề dialog căn cứ trên mobile thật.
- Cảm giác chạm thực tế của `nav-sidebar-restore-btn`, `tophud-restore-btn` và `nav-mobile-group-panel` (`>= 44px`).
