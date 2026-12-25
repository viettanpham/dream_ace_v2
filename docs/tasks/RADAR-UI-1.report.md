# RADAR-UI-1 Report
Đã hoàn thành:
- ITEM 1 & 2: Radar vừa và lớn thay vòng HP/khiên bằng liquid fill trong hình phe (nền đen, HP xanh từ dưới, khiên xanh dương 65% phủ từ dưới) với khe tối mỏng và viền 1px chuyển màu mượt (`#22c55e` 100% -> `#facc15` 50% -> `#f97316` 25% -> `#ef4444` <=10%); Thủ hộ giữ nguyên, trận nhỏ giữ nguyên vòng tròn.
- ITEM 3: Hiển thị chấm buff/debuff (xanh trên, đỏ dưới phải, không số) ở cả trận lớn giống trận vừa.
- ITEM 4: Tàu đang hành động dùng 4 ngoặc góc trắng và scale 1.2 (vừa) / 1.5 (lớn), chấm trạng thái scale theo, bỏ vòng vàng/cam và viền vàng; vòng chọn/mục tiêu giữ nguyên.
- ITEM 5: Chữ nổi chế độ `'float'` ở `BattleUnitFrame` dùng `overflow-visible` + `--frame-pop-rise-px` (>= 1 chiều cao khung trên mép trên), mờ dần cuối chuyển động, giữ nguyên thời lượng, font Admin và reduced motion.
File thay đổi: `src/utils/battleDisplay.ts`, `src/components/BattleRadarView.tsx`, `src/components/RadarBlip.tsx`, `src/components/BattleUnitFrame.tsx`, `src/index.css`, `src/components/__tests__/radarUi1.test.tsx` (mới), `radarMediumF2b2b.test.tsx`, `radarLargeF2b2c.test.tsx`, `docs/CODEMAP.md`.
Kiểm thử:
- `vitest` (`radarUi1`, `radarMediumF2b2b`, `radarLargeF2b2c`, `guardianBattleUiBr17`, `batch9`): PASS (5 files, 21/21 tests).
- `npx tsc --noEmit` & `lint_applet`: PASS (0 lỗi). Không chạy full vitest/production build; save version giữ 16.
Còn vướng: Không (không có chuỗi UI mới nên không sửa `vi.ts`/`en.ts`).
NOT checked in a real browser
