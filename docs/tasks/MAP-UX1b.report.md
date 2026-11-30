# Báo cáo TASK MAP-UX1b
- Đã xong: ITEM 1 (thêm icon `Star` vàng hổ phách trước tên thủ phủ phe ta; thêm icon `Wrench` trong chip `"Hư hại"` của căn cứ phe ta hư hại; giữ nguyên boss skull, status chips và faction dot).
- Đã xong: ITEM 2 (thêm 2 thanh siege 3px toàn chiều rộng card `map-list-siege-bars-{id}` với `role="img"` + `aria-label` `map.siege.barsAria` khi dưới mức tối đa: Shield `bg-cyan-400`, HP `bg-amber-400`; giữ nguyên dòng text `map-list-siege-pct-{id}`).
- Đã xong: ITEM 3 (`underAttack` thêm lớp phủ `pointer-events-none absolute inset-0 rounded-lg border-2 border-red-500/80 motion-safe:animate-pulse`; `isContested` dùng `border-dashed` không animation; thẻ đang chọn giữ viền hổ phách + `box-shadow` phát sáng nhẹ).
- Đã xong: Thêm 3 test mới trong `src/components/__tests__/mapUx1b.test.tsx`.
- File thay đổi: `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/mapUx1b.test.tsx` (mới), `docs/CODEMAP.md`.
- Kiểm thử PASS: `npx vitest run src/components/__tests__/mapUx1b.test.tsx src/components/__tests__/mapUx1a.test.tsx src/components/__tests__/mapM1.test.tsx src/components/__tests__/baseSiegeUiB.test.tsx --reporter=dot` (4 files, 15/15 tests PASS) + `npx tsc --noEmit` (0 lỗi).
- Trình duyệt thật: NOT checked in a real browser (chưa kiểm tra trực tiếp trên trình duyệt thật).
