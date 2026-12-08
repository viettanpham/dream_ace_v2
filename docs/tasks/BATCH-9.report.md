# BÁO CÁO TASK BATCH-9 (Card view polish)
- Hoàn thành 4/4 hạng mục:
  1. CARD-NAME-1: bỏ badge `[{level}]` trong `BattleUnitFrame`, giữ nguyên prop/dữ liệu.
  2. POPUP-SIZE-1: popup `nudge`/`float` bám chiều rộng khung (`ResizeObserver` + `computeFramePopupMetrics`), cỡ chữ tỷ lệ theo khung, neo vùng thanh bar dưới (`overflow-hidden`), giữ hiệu ứng POPUP-SCALE.
  3. SIDE-NAME-1: thay nhãn phe chung bằng tên quốc gia (`Liên Minh VSS` & `getEnemyNationName`) tại Card header, Prestage, RadarStatusBoard, CombatLogList (xuống dòng tự nhiên không cắt `"…"`, fallback khi thiếu).
  4. BAR-LAYOUT-1: đưa badge quân số (`10v7`) sang ngoài cùng bên trái `battle-force-ratio-bar` trên cả desktop và phone 360px.
- File sửa/thêm: `BattleUnitFrame.tsx`, `index.css`, `battleDisplay.ts`, `BattleScreen.tsx`, `PrestageDialog.tsx`, `RadarStatusBoard.tsx`, `CombatLogList.tsx`, `batch9.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: 11 file test liên quan PASS (57/57, gồm `batch9.test.tsx` 4/4); `npx tsc --noEmit` PASS (0 lỗi). Không đổi `CURRENT_SAVE_VERSION` (16), không sửa `battleVfx.ts`/`BattleVfxOverlay.tsx`, không bật Firebase.
- Vấn đề còn lại: chưa kiểm tra trực quan trên trình duyệt 360px/1440px.
- Bước tiếp theo: nghiệm thu trực quan Card view trên trình duyệt hoặc chuyển sang batch kế tiếp.
NOT checked in a real browser
