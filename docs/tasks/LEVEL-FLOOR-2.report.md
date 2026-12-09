# TASK LEVEL-FLOOR-2 Report
- Đã hoàn thành:
  - ITEM 1: Card "Cấp thế giới" trong `CommandOverviewTab.tsx` (`worldValue`, `(Năm N)`, `{phe ta} · {phe địch}`, dòng sàn địch khi `enemyFloor > 0`, ẩn khi chưa kích hoạt).
  - ITEM 2: Dòng `"Cấp thế giới {worldLevel} · địch tối thiểu cấp {enemyFloor}"` trong `PrestageDialog.tsx` chỉ hiện cho loại trận thuộc `enemyFloor.kinds` và khi kích hoạt.
  - ITEM 3: `WorldNewsKind` `'world_level'` (`NEWS_KIND_STYLES`, trend `'up'`, `VALID_NEWS_KINDS`), format `"Cấp thế giới tăng lên {level}"`, phát 1 lần mỗi world-day tick khi tăng qua `worldLevelState.lastAnnounced` (giữ save v16).
- Files đổi/thêm: `src/types/game.ts`, `src/engine/{worldLevel,baseLife}.ts`, `src/utils/{newsKindStyle,worldNewsFormat}.ts`, `src/store/useGameStore.ts`, `src/components/{PrestageDialog,command/CommandOverviewTab}.tsx`, `src/i18n/{vi,en}.ts`, NEW `src/components/__tests__/levelFloor2.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: `levelFloor2.test.tsx` (3/3 PASS), `levelFloor1.test.ts` (5/5 PASS), `eventsInfo1.test.tsx` (4/4 PASS), `prestageDialog.test.tsx` (8/8 PASS); `npx tsc --noEmit` 0 lỗi.
- Save version giữ nguyên 16 (`worldLevelState.lastAnnounced` optional, sanitize & giữ qua `migrateSaveData`).
NOT checked in a real browser
