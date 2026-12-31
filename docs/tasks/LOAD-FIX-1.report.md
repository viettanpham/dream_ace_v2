# Báo cáo hoàn thành — TASK LOAD-FIX-1

## 1. Trạng thái từng ITEM

- **ITEM 1 — Cache config cleaning (`WeakMap`)**: **DONE**
  - Kiểm tra toàn bộ production callers (`src/components`, `src/engine`, `src/store`): không có nơi nào mutate trực tiếp config raw hoặc config trả về (các form Admin đều tạo object/clone mới qua spread/map).
  - Thêm `src/engine/configCache.ts` (`getCachedConfig` / `setCachedConfig`), cache theo cả raw object và kết quả sạch (`clean -> clean`), bỏ qua non-object (`undefined`/`null`/array) để giữ clone mặc định độc lập.
  - Áp dụng cho 17 sanitizer gọi lặp nhiều trong `tickWorldClock` (gồm `sanitizeBaseLifeConfig`, `sanitizeNationConfig`, `sanitizeFleetsConfig`, `sanitizeCommanderFleetsConfig`, `sanitizeAdmiralsConfig`, `sanitizeBaseTypesConfig`, `sanitizeEventSystemConfig`, `sanitizeForceCommitConfig`, `sanitizeBaseSiegeConfig`, `sanitizeAutoMissionsConfig`, `sanitizeBaseBuffsConfig`, `sanitizeBaseCaptureConfig`, `sanitizeWorldTimeConfig`, `sanitizeWorldFxConfig`, `sanitizeSecretariesConfig`, `sanitizeBaseReinforceConfig`, `sanitizeCivilForceConfig`).
- **ITEM 2 — Bắt kịp thời gian theo bước không treo máy**: **DONE**
  - Thêm `src/engine/worldCatchUp.ts`: khi trôi quá 5 ngày thế giới (`CATCH_UP_STEP_THRESHOLD_DAYS = 5`), chia thành từng bước mặc định 3 ngày (tự giảm xuống 2/1 ngày nếu bước chạy > 50 ms) và nhường 1 frame giữa các bước.
  - Thêm `tickWorldClock(..., { maxMonthsBudget })`, `runWorldCatchUp`, `cancelWorldCatchUp`, `worldCatchUp` (transient, không lưu vào save; `CURRENT_SAVE_VERSION` giữ nguyên `16`).
  - Bảo toàn tổng số ngày, trần 90 ngày (`maxCatchUpDays`), số tháng và `maxMonthsPerTick`; khi dừng giữa chừng (vào trận, hủy, đóng tab), `lastTickAt` và `worldDay` phản ánh đúng số ngày đã chạy, không đếm lặp hay mất ngày; khóa đơn luồng (`activeCatchUpRunning`) ngăn hai catch-up chạy song song; tick 5 giây bình thường không đổi.
- **ITEM 3 — Màn hình tải có phi cơ bay**: **DONE**
  - Thêm `src/components/CampaignLoadingOverlay.tsx` gắn tại gốc `src/App.tsx` để chuyển cảnh `TITLE -> HANGAR` không nhấp nháy.
  - Bấm "Tiếp tục chiến dịch" hoặc "Bắt đầu chiến dịch" đi qua `enterCampaignWithLoading`: hiện cảnh phi cơ (`FighterSvg` đúng lớp GEAR đang dùng/chọn) bay giữa nền sao 2 lớp, vệt động cơ, nhấp nhô nhẹ, tăng tốc bay ra ngoài 0.4 s khi xong, giữ tối thiểu 0.7 s, thanh tiến độ thật với chữ `"Đang cập nhật thế giới: còn N ngày"` hoặc `"Đang vào chiến dịch"`.
  - Animation CSS trong `src/index.css` chỉ dùng `transform` và `opacity`; chế độ `prefers-reduced-motion` hoặc `perfMode = 'low'` giữ phi cơ đứng yên, chỉ thanh tiến độ chạy.
  - Bắt lỗi an toàn trong `try/catch`: ghi log, đóng cảnh tải và đưa chỉ huy thẳng vào bản đồ.
  - Quay lại tab đang mở (`WorldClockTicker`): dùng chế độ `banner` 1 dòng gọn ở trên cùng, game vẫn thao tác được bình thường.
- **ITEM 4 — Thư xin mượn hạm (`cmdr_help`) không có hạm hợp lệ**: **DONE**
  - Thêm `hasValidCmdrHelpFleet` và `closeCmdrHelpInboxAsApproved` trong `src/engine/fleetSupport.ts`.
  - `CmdrHelpInboxCard.tsx`: khi không có hạm Chỉ huy hợp lệ (rỗng hoặc hạm đã mất), ẩn bộ chọn số lượng GEAR và 2 nút duyệt; hiện `"Chưa có hạm nào được chọn"`, nút `"Chọn hạm gửi đi"` mở màn hình điều hạm có điền sẵn căn cứ, nhiệm vụ, vai trò và liên kết `sourceInboxItemId`, kèm nút `"Từ chối"`.
  - `CommandCmdrDispatch.tsx`: khi gửi hạm thành công từ thư liên kết, tự động đóng thư với trạng thái đã duyệt (`status: 'approved'`, `resolvedBy: 'commander'`). Giữ nguyên luật tự duyệt và hết hạn.
- **ITEM 5 — Phần tồn đọng nhỏ**: **DONE**
  - Bổ sung đủ nhãn `vi`/`en` `command.inbox.kind.*` cho toàn bộ 9 `NationInboxKind` (thêm `council_op`, `base_event`, `nation_event`, `reinforce_request`), bỏ fallback chuỗi thô trong `CommandInboxTab.tsx` và thêm test kiểm tra đủ cả 2 ngôn ngữ.
  - Sửa thanh nút trên cùng `TitleScreen.tsx` (`title-top-controls`): sửa xung đột padding safe-area khiến nút bị cắt mép trên, chuyển các nút phụ sang nút icon `>= 44px` có `aria-label` ở màn hình điện thoại để vừa trong 360px không tràn ngang.
  - Cập nhật selector đúng theo dòng shop mới cho `src/engine/__tests__/cardShopCard2.test.tsx` (test 4) và `src/engine/__tests__/cratePrice1.test.tsx` (test 2), giữ nguyên toàn bộ assertions.

---

## 2. Thời gian `tickWorldClock` cho 30 ngày (Trước vs Sau)

Môi trường đo: chiến dịch mới 6 căn cứ (`startCampaign('Bench', 'striker')`), `monthSeconds = 3000`, `daysPerMonth = 30`, `nextMonthAtDay = 60`, đo qua Vitest trên cùng máy:

| Phép đo (30 ngày thế giới) | Trước (ms) | Sau (ms) | Giảm thời gian |
|---|---:|---:|---:|
| Lần 1 (Ngày 1 → 31, 0 tháng) | **3264.8 ms** | **717.9 ms** | **-78.0% (nhanh gấp 4.55x)** |
| Lần 2 (Ngày 31 → 61, gồm 1 tick tháng) | **3883.1 ms** | **557.7 ms** | **-85.6% (nhanh gấp 6.96x)** |

Ghi chú: trước khi cache, 30 ngày phát sinh 9.066 lần `sanitizeBaseLifeConfig`, 2.187 lần `sanitizeNationConfig`, 1.221 lần `sanitizeFleetsConfig`, 758 lần `sanitizeBaseTypesConfig`, 449 lần `sanitizeCommanderFleetsConfig`, 291 lần `sanitizeEventSystemConfig`. Kết hợp với ITEM 2 chia từng bước 3 ngày (tự hạ nếu >50 ms), mỗi frame chỉ xử lý ~55–70 ms nên không còn treo trình duyệt.

---

## 3. Các file tạo mới và chỉnh sửa

### File tạo mới
- `src/engine/configCache.ts`
- `src/engine/worldCatchUp.ts`
- `src/components/CampaignLoadingOverlay.tsx`
- `src/engine/__tests__/loadFix1.test.ts`
- `src/components/__tests__/loadFix1Ui.test.tsx`
- `docs/tasks/LOAD-FIX-1.md`
- `docs/tasks/LOAD-FIX-1.progress.md`
- `docs/tasks/LOAD-FIX-1.report.md`

### File chỉnh sửa
- `src/engine/baseLifeConfig.ts`
- `src/engine/nationConfig.ts`
- `src/engine/fleets.ts`
- `src/engine/admirals.ts`
- `src/engine/baseTypes.ts`
- `src/engine/events.ts`
- `src/engine/forceCommit.ts`
- `src/engine/baseSiege.ts`
- `src/engine/autoMissions.ts`
- `src/engine/baseBuffs.ts`
- `src/engine/baseCapture.ts`
- `src/engine/migration.ts`
- `src/engine/worldFx.ts`
- `src/engine/secretaries.ts`
- `src/engine/baseReinforce.ts`
- `src/engine/civilForce.ts`
- `src/engine/fleetSupport.ts`
- `src/store/useGameStore.ts`
- `src/components/WorldClockTicker.tsx`
- `src/components/TitleScreen.tsx`
- `src/components/command/CmdrHelpInboxCard.tsx`
- `src/components/command/CommandCmdrDispatch.tsx`
- `src/components/command/CommandInboxTab.tsx`
- `src/App.tsx`
- `src/index.css`
- `src/i18n/vi.ts`
- `src/i18n/en.ts`
- `src/engine/__tests__/cardShopCard2.test.tsx`
- `src/engine/__tests__/cratePrice1.test.tsx`
- `docs/CODEMAP.md`

---

## 4. Kết quả kiểm thử

- `npx tsc --noEmit`: **PASS (0 lỗi)**.
- Test mới + các bộ test liên quan (chạy với `--reporter=dot`, không chạy full suite, không build production):
  - `src/engine/__tests__/loadFix1.test.ts`: **5/5 PASS**
  - `src/components/__tests__/loadFix1Ui.test.tsx`: **5/5 PASS**
  - `src/engine/__tests__/cardShopCard2.test.tsx`: **4/4 PASS**
  - `src/engine/__tests__/cratePrice1.test.tsx`: **3/3 PASS**
  - Nhóm world clock, inbox, title, life UI hiện hành & hệ thống liên quan (`worldClockH1a1`, `inboxFix1`, `perf1`, `saveExportUi`, `cloudSaveUi`, `worldFxA`, `baseReinforceB`, `civilForceC`, `civilForceUi`, `secretariesA`, `secretariesUi`, `life7b`, `life10b`): **13/13 file PASS (62/62 test)**
  - Nhóm commander / loan (`cmdr1b..cmdr1g`, `cmdrAuto1..3`, `cmdrSelf1..2`, `cmdr2a1..2`, `cmdr2b1`, `cmdrRowP26b`, `cmdrUi1a..1d`): **22/22 file PASS (110/110 test)**
  - **Tổng cộng đã xác minh**: **39 file PASS, 189/189 test PASS**.
- Ghi nhận pre-existing failures không thuộc phạm vi sửa:
  - Danh sách known baseline trong đề bài (`worldClockH1a2`, `worldClockUi2`, `life7a`, `life8b`, `life9`, `cmdr1a`, `configLoader`, `levelFloor2`, `supplyCrateShopSupGenB`, `eventsMonthB/C/D`) giữ nguyên không đụng tới.
  - Các test cũ `life1a..life6`, `life8a`, `life7c`, `life10a` đã lỗi thời từ các milestone trước (kỳ vọng 8 security bands thay vì 5, 4 admin group thay vì 8, `switches.life = false` mặc định) — không liên quan tới thay đổi của `LOAD-FIX-1`.

---

## 5. Những nội dung CHƯA kiểm tra trên trình duyệt thật (NOT checked in a real browser)

- Độ mượt khung hình (FPS) thực tế của animation phi cơ bay, trường sao 2 lớp, vệt động cơ và pha tăng tốc thoát 0.4 s trong `CampaignLoadingOverlay` trên máy thật / điện thoại thật.
- Hiển thị trực quan thực tế của thanh nút trên cùng `TitleScreen` ở chiều rộng viewport `360px` (khoảng cách chạm thực tế, safe-area notch iOS/Android, không bị cắt mép trên).
- Trải nghiệm thực tế khi chuyển sang tab khác lâu rồi quay lại tab game (`visibilitychange`) với thanh banner trên cùng lúc đang thao tác trên bản đồ.
- Luồng tương tác đầy đủ bằng chuột/chạm thật từ thư `cmdr_help` không có hạm -> bấm `"Chọn hạm gửi đi"` -> chọn hạm -> gửi -> quay lại Hộp thư xác nhận thẻ đã đóng.
