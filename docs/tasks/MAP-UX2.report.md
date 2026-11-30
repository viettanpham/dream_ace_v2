# TASK MAP-UX2 Report
- ITEM 1: Tiêu đề nhóm trong danh sách căn cứ đổi thành button `min-h-[44px]` (`map-list-toggle-{key}`, `aria-expanded`, `▼`/`▶`), nhóm thu gọn không render card; tiêu đề mới theo tên thủ đô qua `getSectorName` (thay và xóa `groupHome`/`groupHop1`/`groupHopN` trong `vi.ts`/`en.ts`).
- ITEM 2: Header nhóm đang thu gọn hiện chip đỏ `"{k} đang bị tấn công"` (`map-list-attack-chip-{key}`) khi `k >= 1` (ẩn khi mở); thêm 2 nút `"Mở hết"` (`map-list-expand-all`) và `"Thu hết"` (`map-list-collapse-all`) cạnh tiêu đề danh sách.
- ITEM 3: Mặc định mở nhóm có `underAttack`, chứa `selectedSector`, hoặc `hop === 0`, các nhóm khác thu gọn; lựa chọn của người chơi lưu theo key vào `localStorage` (`dreamAce.mapListCollapsed.v1`) và ưu tiên hơn mặc định.
- ITEM 4: `mapGenerator` nhận `alliedCapitalName`/`enemyCapitalName` (trim khác rỗng mới thay tên mặc định); `WorldGenAdminBlock` thêm 2 ô `"Tên thủ đô phe ta"` / `"Tên thủ đô phe địch"` kèm dòng ví dụ trực tiếp và mô tả áp dụng khi tạo thế giới mới.
- Files changed: `src/components/MapView.tsx`, `src/utils/baseListGroups.ts`, `src/engine/mapGenerator.ts`, `src/components/admin/WorldGenAdminBlock.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/mapUx2.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/MAP-UX2.*`.
- Tests & Checks: PASS (`5/5` test files = `21/21` tests trong `mapUx2.test.tsx`, `mapUx1a.test.tsx`, `mapUx1b.test.tsx`, `mapGeneratorC3.test.tsx`, `mapFixesC3b.test.tsx` + `npx tsc --noEmit` PASS).
- Browser check: NOT checked in a real browser.
