# TASK UI-MAP-BASE — Final Report

## 1. Trạng thái từng ITEM

- **STEP A (Resume protocol & CODEMAP)**: **DONE**
- **ITEM 1 (Battle rows — radio 2 dòng, không nút trong dòng, mặc định/reset/fallback/`sourceId`/running tag)**: **DONE**
- **ITEM 2 (Chi tiết chỉ hiện ngay dưới dòng đang chọn — `map-option-preview-<kind>`, `(i)` chỉ tap, lý do thiếu GEAR)**: **DONE**
- **ITEM 3 (Một footer dính đáy — `map-deploy-btn` Xuất kích/Tham chiến + nút phụ `map-option-auto-<kind>` chỉ khi dòng đang chọn hỗ trợ auto & chưa chạy; bỏ `map-option-deploy-<kind>`)**: **DONE**
- **ITEM 4 (STEP 0 audit `MusterDialog` + quy tắc ẩn/hiện Commander GEAR stepper & ẩn cụm `0 / 0` khi max = 0)**: **DONE**
- **ITEM 5 (Giảm chữ lặp ở header & trên danh sách trận, giữ `map-enemy-estimate-value` ở số địch của dòng đang chọn, sửa dấu `/` thừa trong `MusterDialog`)**: **DONE**
- **TESTS & BASELINE & CHECKS**: **DONE** (xem mục 3 về 2 test không liên quan hộp thoại căn cứ được giữ nguyên theo yêu cầu).

## 2. Kết quả STEP 0 của ITEM 4 (`MusterDialog` vs `map-option-escort-row`)

**Kết luận: CÓ — `MusterDialog` bao phủ đầy đủ mọi lựa chọn GEAR Chỉ huy cho trận tấn công (`assault`), gồm cả hạm đội hộ vệ (`escort`) lẫn hạm đội Chỉ huy đóng ở căn cứ kề bên.**

Cụ thể từ mã nguồn (`src/components/MusterDialog.tsx`, `src/engine/forceCommit.ts`, `src/engine/fleets.ts`):
- `launchOrOpenMuster` chỉ mở `MusterDialog` khi `kind === 'assault' && forceCommit.switchOn && muster.dialogOn && getMusterView(pilot, targetSectorId, adminConfig).ok`.
- `getMusterView()` yêu cầu căn cứ mục tiêu thuộc phe địch (`holderFaction !== 'allied'`), nên không thể có hạm đội Chỉ huy phe ta đang đóng tại chính căn cứ mục tiêu; mọi hạm đội Chỉ huy hợp lệ chỉ nằm ở 2 nhóm:
  1. **Hạm đội hộ vệ (`escort`)**: liệt kê ngay trên cùng qua `getEscortFleetsForBattle` (`key = escort::<fleetId>`).
  2. **Hạm đội Chỉ huy đóng tại căn cứ đồng minh kề bên (`at_base` / `capital`)**: liệt kê dưới từng căn cứ xuất phát kề bên qua `getEligibleFleetsForSector` (`key = <sectorId>::fleet::<fleetId>`).
- Mỗi dòng trong `MusterDialog` đều có checkbox và bộ điều chỉnh `[-] [input] [+]` riêng.
- Trong `planBattleForceCommit()`, khi có `musterOrder` hoạt động, `buildMusterAllyPlan` dùng trực tiếp `musterOrder` và bỏ qua `escortCount` / `cmdrPick`.
- Lưu ý nhỏ: `getMusterView` đọc `fleet.pool.ready` trực tiếp (không có cờ `includeSelfRuns`), nhưng mọi hạm hộ vệ sẵn sàng và hạm đóng căn cứ kề bên đều chỉnh độc lập được.
- Do đó, khi `willOpenMuster` là `true`, `MapView` ẩn `map-option-escort-row-assault` và không truyền `escortCount`/`cmdrPick` vào `launchOrOpenMuster` để không ghi đè lựa chọn muster. Trong mọi trường hợp khác (`patrol`, `defend`, `event`, `mission`, hoặc khi muster tắt / `getMusterView.ok === false`), stepper hiện bên trong `map-option-preview-<kind>` của dòng đang chọn; khi `rowMax <= 0` chỉ hiện 1 dòng lý do, không hiện cụm nút `0 / 0`.

## 3. Kiểm thử & các test còn fail

- `npx tsc --noEmit`: **PASS** (exit 0).
- `npx vitest run --reporter=dot` trên 13 file test liên quan (`uiMapBase.test.tsx`, `uiPhoneMap.test.tsx`, và 11 file baseline): **64 PASS / 2 FAIL** (11/13 file PASS hoàn toàn, gồm `uiMapBase.test.tsx` 5/5 PASS và `uiPhoneMap.test.tsx` 6/6 PASS).
- **2 test còn FAIL (đều KHÔNG liên quan tới hộp thoại căn cứ `map-detail-panel`, được giữ nguyên theo đúng quy tắc nhiệm vụ)**:
  1. `src/components/__tests__/mapFrontlineF2.test.tsx` — test `3) assigns lane data-kind, omits lanes touching hidden nodes, keeps raid animation, and shows 2 new legend entries`: tìm `[data-testid="map-legend-contested"]` và `[data-testid="map-legend-locked"]` ngay khi render, nhưng chú giải bản đồ đã được đưa vào nút bật/tắt `"Chú giải"` đóng mặc định từ task `UI-FIX-2` (không liên quan hộp thoại căn cứ).
  2. `src/components/__tests__/pirateMapAdmin1b.test.tsx` — test `1) renders skull badge only on incident nodes with title and legend entry`: tìm `[data-testid="map-legend-pirates"]` ngay khi render, cùng nguyên nhân chú giải bản đồ đóng mặc định dưới nút `"Chú giải"` từ `UI-FIX-2` (không liên quan hộp thoại căn cứ).
- Không chạy full vitest suite và không chạy production build theo đúng mục `CHECKS`.

## 4. Danh sách file đã thay đổi

- `src/components/MapView.tsx`
- `src/i18n/vi.ts`
- `src/i18n/en.ts`
- `src/components/__tests__/uiMapBase.test.tsx` (mới)
- `src/components/__tests__/mapPreviewBrief1.test.tsx`
- `src/components/__tests__/forceCommitUiBr13.test.tsx`
- `src/components/__tests__/mapBox2.test.tsx`
- `src/components/__tests__/baseUi1.test.tsx`
- `src/components/__tests__/cmdrRowP26b.test.tsx`
- `src/components/__tests__/autoMissionCmdrP25.test.tsx`
- `src/components/__tests__/frontlineIntegrationF1b.test.tsx`
- `src/components/__tests__/pirateMapAdmin1b.test.tsx`
- `src/components/__tests__/baseUi2b.test.tsx`
- `src/components/__tests__/mapFrontlineF2.test.tsx`
- `src/components/__tests__/cmdr2a2.test.tsx`
- `docs/CODEMAP.md`
- `docs/tasks/UI-MAP-BASE.md` (mới)
- `docs/tasks/UI-MAP-BASE.progress.md` (mới)
- `docs/tasks/UI-MAP-BASE.report.md` (mới)

## 5. Phần CHƯA kiểm tra trên trình duyệt thật (NOT checked in a real browser)

- Bố cục hiển thị thật, cắt chữ (`truncate`/`break-words`), khoảng cách dòng và vòng focus bàn phím của danh sách radio trong `map-detail-panel` trên các cỡ màn hình thật (`360x800`, `390x800`, `820x1180`, `1180x820`, `1440x900`, `1920x1080`).
- Chiều cao vùng chạm thực tế (`>= 44px`), hiện tượng tràn ngang ở `360px` và cách xếp chồng nút chính/nút phụ trong footer dính đáy trên điện thoại thật.
- Hiển thị trực quan của dòng `"Sẵn N (+M dự phòng)"` trong `MusterDialog` và trạng thái cuộn của hộp thoại căn cứ khi mở chi tiết dòng đang chọn.
