# Báo cáo TASK LIFE-1b
- Hoàn thành:
  - ITEM 1: Tạo bảng 20 đặc điểm (`src/data/baseTraits.ts`: `DEFAULT_BASE_TRAITS`, `rollBaseTraits` bốc không lặp theo weight, Thủ đô chỉ nhận tích cực) và nối `traits.table` vào `BaseLifeConfig` + sanitizer.
  - ITEM 2: Tạo danh mục 5 công trình (`src/data/baseBuildings.ts`: `DEFAULT_BASE_BUILDINGS`, `DEFAULT_PREBUILT_BY_TIER`, `getPrebuiltBuildingsForTier`) và nối `buildings.catalog` / `prebuiltByTier` vào `BaseLifeConfig` + sanitizer.
  - ITEM 3: Tạo `src/engine/baseModifiers.ts` (`getBaseModifiers(life, cfg)` cộng tier + traits khi `switches.traits` + công trình theo `min(1, staffAvailable/staffNeeded)` khi `switches.buildings`, hoặc prebuilt ngay khi `switches.life`).
  - ITEM 4: Viết tóm tắt 1 trang PHẦN 1 + backlog `V1.2 later` vào `docs/design/WORLD-LIFE.md`.
- Vị trí thay đổi: `src/data/baseTraits.ts` (`DEFAULT_BASE_TRAITS`, `rollBaseTraits`), `src/data/baseBuildings.ts` (`DEFAULT_BASE_BUILDINGS`, `DEFAULT_PREBUILT_BY_TIER`), `src/types/game.ts` (`BaseLifeTraitDef`, `BaseLifeBuildingDef`), `src/engine/baseLifeConfig.ts` (`sanitizeBaseLifeConfig`), `src/engine/baseModifiers.ts` (`getBaseModifiers`).
- File thay đổi/mới: `src/data/baseTraits.ts`, `src/data/baseBuildings.ts`, `src/types/game.ts`, `src/engine/baseLifeConfig.ts`, `src/engine/baseModifiers.ts`, `docs/design/WORLD-LIFE.md`, `src/engine/__tests__/life1b.test.ts`, `docs/CODEMAP.md`, `docs/tasks/LIFE-1b.{md,progress.md,report.md}`.
- Kiểm thử: `vitest --reporter=dot` (`life1b.test.ts`, `life1a.test.ts`, `threat1a.test.ts`: 3 files, 11/11 PASS) + `npx tsc --noEmit` (PASS).
NOT checked in a real browser
