# Báo cáo TEST-SWEEP-2
- Test cũ bị lỗi: `src/components/__tests__/mapM1.test.tsx` (test phone 390px tìm `[data-testid="map-info-subtitle"]` trong `container` thay vì portal `document.body` của `BottomSheet`).
- Cách sửa: đổi cả kiểm tra trước và sau khi bấm `map-info-btn` sang `document.body.querySelector('[data-testid="map-info-subtitle"]')` và dọn `document.body.innerHTML = ''` trong `afterEach`.
- File đã sửa: `src/components/__tests__/mapM1.test.tsx` (chỉ sửa file test, không chạm code sản phẩm).
- Kiểm thử: 7/7 file PASS (`mapM1` 3/3, `mapFrontlineF2`, `mapPreviewBrief1`, `mapUx1a`, `mapUx1b`, `mapUx2`, `life9`: tổng 29/29 tests) + `npx tsc --noEmit` PASS.
- Lỗi còn lại: không có.
- NOT checked in a real browser
