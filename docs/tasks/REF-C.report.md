TASK REF-C — Report
STEP 0: combat.ts 5609L; ActionResolution 1123-1138, targeting+shield/damage 1140-1984 (deps: removeStatus 203, nextId/randomVariance in combatUtil); createInitialBattleState 239-1120 (deps: nextId/randomItem in combatUtil, getValidEnemyTargets 1210).
BASELINE: engine.test.ts 37/39 (fails #13, #21; has 39 it() & 0 it.each — REF-A miscounted combined tests as 44); battleSizeF2b1.test.tsx 4/5 (fails #3); combined 41/44.
PART A (REF-combat-4): DONE — moved targeting & shield/damage block + byte-identical removeStatus -> src/engine/combatTargeting.ts (re-exported via combat.ts; tryInflictStatus stays in combat.ts).
PART B (REF-combat-5): DONE — moved ARCHETYPE_ROSTER_BY_SIZE, getEnemyArchetypeRoster, createInitialBattleState (+ pushNpcBuffLog) -> src/engine/combatInit.ts (re-exported via combat.ts).
New files: src/engine/combatTargeting.ts (895L), src/engine/combatInit.ts (986L), src/engine/__tests__/refC.test.ts (32L).
combat.ts: 5609 -> 3788 lines (-1821L); 0 imports of ./combat in new files; 0 edits under src/components or src/store.
Failing tests before vs after (IDENTICAL at baseline, after PART A, after PART B, and final):
- engine.test.ts (37/39): #13 (target selectors) & #21 (soft enrage 310 vs 20)
- battleSizeF2b1.test.tsx (4/5): #3 (enemySize 5 vs 4)
Tests (--reporter=dot, 57/60 across 6 files): refA.test.ts (4/4), refC.test.ts (2/2), battleRewardsEconLossA.test.tsx + sh2bShieldMult.test.ts (10/10), battleSizeF2b1.test.tsx (4/5), engine.test.ts (37/39).
Typecheck: npx tsc --noEmit passed (0 errors) after PART A, PART B, and TESTS.
NOT checked in a real browser
