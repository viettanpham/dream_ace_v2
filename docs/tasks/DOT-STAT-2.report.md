# Báo cáo DOT-STAT-2
- Đã xong: ITEM 1 (`dotSourceId` trên burn/registry DoT & `sourceId` khi áp status), ITEM 2 (`battleStats.ts` ghi nhận `dotSourceId` còn sống & khác target, fallback `dotDamageUnattributed`), ITEM 3 (`BattleStatsModal` hiển thị `stats.dotUnknownSource`), TESTS (3 tests), CHECKS & REPORT.
- File thay đổi: `src/types/game.ts`, `src/engine/combat.ts`, `src/engine/statusEngine.ts`, `src/engine/battleStats.ts`, `src/utils/combatLogFormat.ts`, `src/components/BattleStatsModal.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/dotStat2.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/DOT-STAT-2.{md,progress.md,report.md}`.
- Kiểm thử: `dotStat1.test.tsx` + `dotStat2.test.tsx` + `battleFixes.test.tsx` + `battleG3c.test.tsx` (`--reporter=dot`) -> 4 files, 26/26 PASS; `npx tsc --noEmit` -> PASS.
- Chưa kiểm tra trên trình duyệt thật (NOT VERIFIED in real browser); không đổi balance/luật hay thêm cột mới.
- Bước tiếp theo: kiểm thử trực quan `BattleStatsModal` trên trình duyệt thật trong trận có burn/DoT nếu cần.
