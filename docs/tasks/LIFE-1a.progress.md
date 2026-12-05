# TASK LIFE-1a Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/LIFE-1a.md & create docs/tasks/LIFE-1a.progress.md
- [x] Read docs/CODEMAP.md, docs/design/WORLD-LIFE.md (if present), and inspect src/types/game.ts + src/engine/migration.ts ranges
- [x] ITEM 1: Create src/engine/baseLifeConfig.ts (types + DEFAULT_BASE_LIFE_CONFIG) + types in src/types/game.ts
- [x] ITEM 2: Implement sanitizeBaseLifeConfig + cloneBaseLifeConfig in src/engine/baseLifeConfig.ts and wire adminConfig.baseLife in src/engine/migration.ts
- [x] TESTS & CHECKS & REPORT: Write 3 tests in src/engine/__tests__/life1a.test.ts, run related tests + npx tsc --noEmit, update docs/CODEMAP.md, write & print docs/tasks/LIFE-1a.report.md
