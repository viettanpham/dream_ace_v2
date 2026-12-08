# REF-C Progress

- [x] STEP A — Save prompt verbatim, read CODEMAP & SPLIT-MAP section 3
- [x] STEP 0 — Re-grep targeting/damage & init block line ranges, internal deps, and combat.ts line count (5609L)
- [x] BASELINE — Ran engine.test.ts (37/39: fails #13, #21) + battleSizeF2b1.test.tsx (4/5: fails #3); 39 in engine.test.ts + 5 in battleSizeF2b1 = 44 total
- [x] PART A — REF-combat-4: move targeting & shield/damage helpers -> src/engine/combatTargeting.ts (+ verify baseline)
- [x] PART B — REF-combat-5: move ARCHETYPE_ROSTER_BY_SIZE, getEnemyArchetypeRoster, createInitialBattleState -> src/engine/combatInit.ts (+ verify baseline)
- [x] TESTS — Add src/engine/__tests__/refC.test.ts & run named tests + npx tsc --noEmit
- [x] FINAL — Update CODEMAP, write & print REF-C.report.md
