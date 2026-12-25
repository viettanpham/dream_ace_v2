# Báo cáo RADAR-FX-1
- Đã thêm tuỳ chọn cục bộ `src/utils/reduceFlashPref.ts` (`dreamAce.reduceFlash.v1`, mặc định BẬT khi màn hình `<= 640px`, TẮT khi `> 640px`) và công tắc `battle-toggle-reduce-flash` (`>= 44px`) kèm gợi ý 1 dòng trong `EffectsSettingsPanel.tsx`.
- Khi bật "Giảm chớp sáng" trong `BattleVfxOverlay.tsx`: đòn đánh dùng vòng xung đỏ mảnh (`1.5px`, nền trong suốt), tia/đạn mảnh không quầng sáng và bỏ khói tên lửa; chí mạng bỏ ô vàng và vòng đôi, thay bằng vòng đỏ mảnh + dấu `!`.
- Với buff/hỗ trợ khi bật: vẽ đường xanh mảnh từ người thi triển tới **tất cả** người nhận (bỏ giới hạn 3 tia) kèm vòng mảnh không quầng sáng; giữ nguyên màu và dấu `+` cho hồi máu; khi tắt giữ nguyên giao diện cũ và chế độ `off` vẫn tắt hoàn toàn.
- Trong `cardPopupQueue.ts` (khi bật vị trí theo loại và hướng bay `out`): chữ buff/debuff (kể cả nhãn dài) xuất phát gần giữa thẻ và bay lên trong 1/3 trên cùng của thẻ; đã cập nhật `admin.cardPopupFlightDirOutHint` ở cả `vi.ts` và `en.ts`.
- Không sửa `src/utils/battleVfx.ts`, không đụng combat/engine, không đổi `CURRENT_SAVE_VERSION` (16), không bật Firebase.
- Files: `src/utils/reduceFlashPref.ts`, `src/components/EffectsSettingsPanel.tsx`, `src/components/BattleVfxOverlay.tsx`, `src/utils/cardPopupQueue.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/radarFx1.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: `radarFx1.test.tsx`, `battleVfxG3a.test.tsx`, `cardPopupLane1.test.ts` -> PASS (3/3 file, 27/27 tests).
- `npx tsc --noEmit` & `lint_applet` -> PASS (exit 0).
- Lưu ý: `g4bSupportFx.test.tsx` có 1 lỗi sẵn từ trước (`resolveUnitAction` trả `'laser'` thay vì `'heal'`, không liên quan thay đổi này).
- Chưa chạy full vitest, chưa chạy production build theo giới hạn tác vụ.
NOT checked in a real browser
