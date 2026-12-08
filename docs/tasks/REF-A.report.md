TASK REF-A — Report
PART A (REF-combat-1): DONE — moved calculateSingleEnemyReward, calculateBattleRewards (+ private input helpers) -> src/engine/combatRewards.ts (re-exported via combat.ts).
PART B (REF-combat-2): DONE — moved getTeamColorRole, sortTurnOrder, createRoundHpSnapshot, reconcileRemainingTurnOrder, buildTurnQueue (+ private helpers) -> src/engine/combatTurnOrder.ts (imports from ./combatStats, 0 cycles).
PART C (REF-combat-3): DONE — moved hasStatus, getStatus, isUnitStealthed, getEffectiveUnitSpeed/Defense/Dodge, getEffectiveAttackDamageMult, NPC_ROLE_SKILL_PRIORITY, buildNpcSkillLoadout, clampBattleSkillLevels, buildCombatUnit -> src/engine/combatStats.ts (re-exported moved public names via combat.ts).
New files: src/engine/combatRewards.ts (188 lines), src/engine/combatTurnOrder.ts (185 lines), src/engine/combatStats.ts (480 lines), src/engine/__tests__/refA.test.ts (28 lines).
src/engine/combat.ts: 6403 -> 5623 lines (-780 lines); 0 cycle imports of ./combat; 0 changes under src/components or src/store.
Tests (--reporter=dot, 55/57 passed across 5 files): refA.test.ts (3/3), battleTurnQueueQ1.test.tsx (6/6), battleRewardsEconLossA.test.tsx + npcBuffCards2.test.ts (4/4), engine.test.ts (42/44; 2 pre-existing failures: tests 13 & 21).
Typecheck: npx tsc --noEmit passed (0 errors).
NOT checked in a real browser
