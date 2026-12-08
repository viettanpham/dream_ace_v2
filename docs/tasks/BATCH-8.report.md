# BATCH-8 Report (DATE-FMT-1 & NEWS-ICON-1)
- Hoàn thành: ITEM 1 (`worldDateFormat.ts` dùng chung phép tính `worldClockView`), ITEM 2 (đổi toàn bộ ngày/tháng thô UI người chơi sang lịch thật; giữ Admin & `CURRENT_SAVE_VERSION = 16`).
- Hoàn thành: ITEM 3 (`newsKindStyle.ts` cho đủ 13 `WorldNewsKind` + `getNewsTrend`), ITEM 4 (icon theo loại, ngày xám nhỏ, mũi tên xanh/đỏ trước số/`%` & dòng Sổ cái, `min-h-[44px]` mobile), TESTS (4 test mới).
- File mới: `src/utils/worldDateFormat.ts`, `src/utils/newsKindStyle.ts`, `src/components/NewsLineContent.tsx`, `src/components/__tests__/batch8.test.tsx`.
- File sửa: `src/utils/worldNewsFormat.ts`, `src/components/command/{BaseLinkChip,CommandIntelTab,CommandPolicyTab,CommandFundTab,CommandLogTab,CommandOverviewTab}.tsx`, `src/components/{MapView,SaveTransferSection}.tsx`, `src/components/base/BaseOverviewTab.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/{cmd1a,life7a,life9}.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: `npx tsc --noEmit` PASS; Vitest (`batch8`, `cmd2`, `bfundc`, `textFix1`, `eventsInfo1`) 5 file PASS (21/21); test tin tức trong `cmd1a`/`life7a`/`life9` 3/3 PASS (các assertion lệch từ batch cũ không sửa).
NOT checked in a real browser
