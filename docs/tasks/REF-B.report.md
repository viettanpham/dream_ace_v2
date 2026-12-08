TASK REF-B — Report
STEP 0: combat.ts 5623L; ARCHETYPE_ROSTER_BY_SIZE 226-239, getEnemyArchetypeRoster 241-251, createInitialBattleState 253-1135; shared helpers nextId(+uidCounter)/randomItem/randomVariance; local pushNpcBuffLog; blocker getValidEnemyTargets (946->1224).
ITEM 1: DONE — moved single uidCounter, nextId, randomItem, randomVariance -> src/engine/combatUtil.ts; combat.ts imports from ./combatUtil (0 cycle imports of ./combat).
ITEM 2: SKIPPED — createInitialBattleState calls getValidEnemyTargets (targeting section, combat.ts:1224, REF-combat-4 not yet extracted), so left ARCHETYPE_ROSTER_BY_SIZE, getEnemyArchetypeRoster, createInitialBattleState in combat.ts per rule.
ITEM 3: DONE (not proven pre-existing — no .git repo in workspace): engine.test.ts failed 2:
- 13. Auto Tactics chooseAction (...) > correctly evaluates target selectors and conditions deterministically: expected 'enemy_5' to be 'enemy_2'
- 21. Anti-Stalemate Soft Enrage (3 Phases) > computes 3-phase stacks/bonuses...: expected 310 to be 20
New files: src/engine/combatUtil.ts (16 lines); src/engine/combatInit.ts not created.
src/engine/combat.ts: 5623 -> 5609 lines (-14 lines); 0 changes under src/components or src/store.
Tests (--reporter=dot, 59/62 passed across 5 files): refA.test.ts (4/4), battleRewardsEconLossA.test.tsx + battleKindsK1.test.tsx (15/15), battleSizeF2b1.test.tsx (3/4, pre-existing test 3 enemySize 5 vs 4), engine.test.ts (37/39).
Typecheck: npx tsc --noEmit passed (0 errors).
NOT checked in a real browser
