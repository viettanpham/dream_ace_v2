# TASK F2b-2e-b — Báo cáo hoàn thành

- Đã xong ITEM 1: State component `collapsedPhoneRows` theo `{side}-{row}` trong `BattleScreen.tsx` (tự reset khi vào trận mới, không lưu storage), nút header `min-h-[44px]` `card-row-toggle-{side}-{row}` (`aria-expanded`, `▼`/`▶`) chỉ bật trên điện thoại (`compact && isGridCardMode`), mặc định mở hết.
- Đã xong ITEM 2: Hàng gập chỉ render 1 dòng tóm tắt `▶ {getRowTitle} · {N} tàu · HP {X}%` (+ `· {N} tàu chết` khi `N > 0`), chấm cam cho tàu đang tới lượt / chấm trắng cho tàu đang chọn, không render bất kỳ frame nào trong DOM.
- Đã xong ITEM 3: Giữ nguyên viền/màu exposure của hàng trên khung tóm tắt; hàng trống và desktop/tablet/trận `small` giữ nguyên.
- Files thay đổi: `src/components/BattleScreen.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/cardRowCollapseF2b2eb.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/F2b-2e-b.{md,progress.md,report.md}`.
- Tests: `npx tsc --noEmit` PASS; `vitest --reporter=dot` 3/3 files (11/11 tests: `cardRowCollapseF2b2eb` 3, `cardFramesF2b2ea` 4, `battleCardG4a2c` 4) PASS.
- NOT checked in a real browser
