# TASK BR-7b Report
- Hoàn thành: STEP 0 + ITEM 1–6 + 5 tests mới (thay test cũ `(c)` trong `baseCaptureBr7.test.ts`). Save version giữ 16, không UI, không Firebase.
- File đã sửa: `src/types/game.ts`, `src/engine/baseCapture.ts`, `src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/baseSiegeA.test.ts`, `src/engine/__tests__/baseCaptureBr7.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử: `vitest run baseCaptureBr7.test.ts baseSiegeA.test.ts --reporter=dot` PASS (2 files, 15/15 tests) + `npx tsc --noEmit` PASS.
- Config (`chargePct` 13.3, `autoUsePct` 70, bỏ/bỏ qua `firstStepPct`): `src/types/game.ts` (`BaseCaptureTakeoverConfig`) & `src/engine/baseCapture.ts` (`DEFAULT_BASE_CAPTURE_CONFIG`, `sanitizeBaseCaptureConfig`).
- Tích luỹ lượt (ngày 1/4/7, cộng dồn tối đa `steps`): `src/engine/baseCapture.ts` (`getTakeoverChargePct`, `getTakeoverChargesArrived`, `getTakeoverChargesAvailable`, `getTakeoverNextChargeDay`).
- Bấm sửa chữa siêu cấp (`no_charge`, `already_full` không tiêu hao): `src/engine/baseCapture.ts` (`applyTakeoverRepairStep`).
- Tick hàng ngày (tự dùng khi `avg(HP%, shield%) < autoUsePct` cho cả 2 phe, `unusedCharges` khi kết thúc): `src/engine/baseCapture.ts` (`tickTakeoversForDay`), `src/utils/worldNewsFormat.ts` (`formatWorldNewsParts`), `src/i18n/{vi,en}.ts` (`worldNews.takeover_unused_suffix`).
- View helper: `src/engine/baseCapture.ts` (`TakeoverView`, `getTakeoverView`).
- Fix test cũ: `src/engine/__tests__/baseSiegeA.test.ts` (dòng 99–101 & 314–315 sang 30%/30% của BR-7).
NOT checked in a real browser
