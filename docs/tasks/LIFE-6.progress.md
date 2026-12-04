# TASK LIFE-6 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/LIFE-6.md & create docs/tasks/LIFE-6.progress.md
- [x] Read docs/CODEMAP.md, docs/design/WORLD-LIFE.md, and named ranges in baseBuildings.ts, baseModifiers.ts, baseLife.ts, baseEconomy.ts, types/game.ts, migration.ts
- [x] ITEM 1: canBuild(life, buildingId, cfg, day, ...) + BaseLifeState.buildsStarted / building buildPayer optional fields + migration.ts preservation
- [x] ITEM 2: startBuild / cancelBuild (50% refund to original payer) in baseBuildingsEngine.ts + store actions + completion in runLifeUpdate (kind 'building' / news) + effectiveTier via "Mở rộng căn cứ" + vi.ts/en.ts strings
- [x] ITEM 3: getStaffUsage(life, baseType, cfg) helper exposing needed & available staff for UI
- [x] TESTS & CHECKS & REPORT: Write 4 tests in src/engine/__tests__/life6.test.ts, run life6 + life5 + life2 + npx tsc --noEmit, update docs/CODEMAP.md, write & print docs/tasks/LIFE-6.report.md
