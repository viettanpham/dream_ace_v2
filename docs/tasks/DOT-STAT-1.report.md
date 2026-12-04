# Báo cáo DOT-STAT-1
- ITEM 0 (applier trên `BattleEvent`): Burn tick = KHÔNG (`actorId === targetId`, có `flags.isBurn`); Registry DoT HP tick = KHÔNG (`actorId === targetId`, không có applier/flag DoT; SP/Shield drain không phát `BattleEvent`).
- Đã xong: ITEM 0, ITEM 1 (`dotDamage` + `dotDamageUnattributed`), ITEM 2 (`stats.inclDot` dưới `damageDealt` khi `dotDamage > 0`), TESTS (4 tests), CHECKS & REPORT.
- File thay đổi: `src/types/game.ts`, `src/engine/battleStats.ts`, `src/utils/combatLogFormat.ts`, `src/components/BattleStatsModal.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/dotStat1.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/DOT-STAT-1.{md,progress.md,report.md}`.
- Kiểm thử: `dotStat1.test.tsx` + `battleFixes.test.tsx` + `battleG3c.test.tsx` (`--reporter=dot`) -> 3 files, 23/23 PASS; `npx tsc --noEmit` -> PASS.
- Chưa kiểm tra trên trình duyệt thật (NOT VERIFIED in real browser); không thêm cột mới, phone 360px không overflow.
- Bước tiếp theo: nếu cần thống kê DoT theo từng người gây hiệu ứng trong combat thật, mở task engine riêng để gắn applier vào sự kiện tick.
