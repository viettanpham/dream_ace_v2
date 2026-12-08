# REF-B Progress

- [x] STEP A — Save prompt verbatim, read CODEMAP & SPLIT-MAP section 3
- [x] STEP 0 — Re-grep ARCHETYPE_ROSTER_BY_SIZE (226-239), getEnemyArchetypeRoster (241-251), createInitialBattleState (253-1135), shared/local helpers & line count (5623 lines)
- [x] ITEM 1 — Move shared helpers (nextId/uidCounter, randomItem, randomVariance) -> src/engine/combatUtil.ts
- [x] ITEM 2 — SKIPPED (blocked by targeting helper `getValidEnemyTargets` at line 946, still in `combat.ts` at line 1224; left `ARCHETYPE_ROSTER_BY_SIZE`, `getEnemyArchetypeRoster`, `createInitialBattleState` in `combat.ts`)
- [x] ITEM 3 — Ran `engine.test.ts` (37/39); no `.git` repo in workspace -> "not proven pre-existing"
- [x] TESTS — Update refA.test.ts & run named tests + npx tsc --noEmit
- [x] FINAL — Update CODEMAP, write & print REF-B.report.md
