# BR-2 Progress

- [x] STEP A — Save prompt verbatim to docs/tasks/BR-2.md, read CODEMAP
- [x] STEP 0 — Read-only audit: unit creation order in createInitialBattleState, sector.levelOffset uses, base owner per battle kind
- [x] ITEM 1 — Enemy level config defaults, capOverAnchor, mkOffsetByMk, rangesV2Applied migration, EnemyLevelAdminBlock live examples
- [x] ITEM 2 — Anchor = round(avg ally combat units), new enemy level formula, remove sector.levelOffset, getBaseMkIndex, MapView estimate
- [x] ITEM 3 — Security band only for patrol & pirate events, non-negative allyShips, +1 enemyGear on last band only, BaseLifeAdminBlocks notes
- [x] TESTS & FINAL — Add 5 tests in br2.test.ts, update any affected old tests, run related tests + npx tsc --noEmit, update CODEMAP, write & print BR-2.report.md
