# Báo cáo TASK MAP-UX1a
- Đã xong: ITEM 1 (dùng chung `deployCtaLabel` cho nút header desktop `"{tên căn cứ} · ..."` và đưa nút xuất kích `map-deploy-btn` lên đầu panel desktop inline; sheet mobile giữ nguyên ở dưới).
- Đã xong: ITEM 2 (`groupBasesByHops()` theo BFS từ căn cứ gốc, chỉ hiển thị căn cứ đã mở, tiêu đề `"Căn cứ đã mở X/Y"`, tiêu đề tuyến `map-list-group-{hop}`, dòng `"nối với: A, B (+N)"`, `map-list-card-{sectorId}`).
- Đã xong: ITEM 3 (cuộn độc lập trên `lg` cho cột danh sách `lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto` và panel chi tiết `lg:sticky lg:top-2 lg:max-h-[calc(100vh-1rem)] lg:overflow-y-auto`, reset `scrollTop = 0` khi đổi căn cứ; giữ nguyên `< lg`).
- Đã xong: Cập nhật 1 assertion nút header ở `mapM1.test.tsx` và thêm 4 test mới trong `mapUx1a.test.tsx`.
- File thay đổi: `src/utils/baseListGroups.ts` (mới), `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/mapM1.test.tsx`, `src/components/__tests__/mapUx1a.test.tsx` (mới), `docs/CODEMAP.md`.
- Kiểm thử PASS: `npx vitest run src/components/__tests__/mapUx1a.test.tsx src/components/__tests__/mapM1.test.tsx src/components/__tests__/mapFrontlineF2.test.tsx src/components/__tests__/mapPreviewBrief1.test.tsx src/components/__tests__/baseSiegeUiB.test.tsx --reporter=dot` (5 files, 23/23 tests PASS) + `npx tsc --noEmit` (0 lỗi).
- Trình duyệt thật: NOT checked in a real browser (chưa kiểm tra trực tiếp trên trình duyệt thật).
