# Báo cáo TASK LIFE-1a
- Hoàn thành:
  - ITEM 1: Khai báo đầy đủ types `BaseLifeConfig` (cùng 13 sub-interfaces) và `DEFAULT_BASE_LIFE_CONFIG` (9 switch `false`, `updateEveryDays=1`, `maxCatchUpDays=30`, `newsSize=100`, 5 `tiers`, `startTierByType`, `population`, 8 `security.bands` + `jumps`, `clashes`, `garrison`, `chiVien`, `supply`, `economy`, `buildings`, `traits`).
  - ITEM 2: Cài đặt `sanitizeBaseLifeConfig` + `cloneBaseLifeConfig` (clamp min/%, band ship `-100..100`, `enemyGear -99..99`, `updateEveryDays` chỉ `1|3`, sắp xếp & cố định 8 bands / 5 tiers, tự sửa `economy` split tổng 100) và nối `AdminConfig.baseLife` vào `createDefaultAdminConfig` + `migrateSaveData` (không tăng `CURRENT_SAVE_VERSION`).
- Vị trí thay đổi: `src/types/game.ts` (`AdminConfig.baseLife`, `BaseLifeConfig` & các sub-types), `src/engine/baseLifeConfig.ts` (`DEFAULT_BASE_LIFE_CONFIG`, `cloneBaseLifeConfig`, `sanitizeBaseLifeConfig`), `src/engine/migration.ts` (`createDefaultAdminConfig`, `migrateSaveData`).
- File thay đổi/mới: `src/types/game.ts`, `src/engine/baseLifeConfig.ts`, `src/engine/migration.ts`, `src/engine/__tests__/life1a.test.ts`, `docs/CODEMAP.md`, `docs/tasks/LIFE-1a.{md,progress.md,report.md}`.
- Kiểm thử: `vitest --reporter=dot` (`life1a.test.ts`, `threat1a.test.ts`: 2 files, 8/8 PASS) + `npx tsc --noEmit` (PASS).
NOT checked in a real browser
