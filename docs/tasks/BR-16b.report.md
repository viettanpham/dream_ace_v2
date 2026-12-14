TASK BR-16b Report
Items done: STEP A, STEP 0, ITEM 1 (config/state/sanitizer), ITEM 2 (presence/spawn), ITEM 3 (Đa mục tiêu, Cuồng bạo, OVER LORD), ITEM 4 (HP persist, monthly repair, 60m TOP SECRET rebuild, kill news), ITEM 5 (grantGuardianReward + adminGrantGuardianReward), TESTS (5), CODEMAP.
Files changed: src/engine/capitalGuardian.ts, src/types/game.ts, src/engine/migration.ts, src/engine/combatInit.ts, src/engine/combat.ts, src/engine/combatTargeting.ts, src/engine/mapWorld.ts, src/engine/baseLife.ts, src/store/useGameStore.ts, src/utils/{combatLogFormat,newsKindStyle,worldNewsFormat}.ts, src/i18n/{index,vi,en}.ts, src/engine/__tests__/capitalGuardianBr16b.test.ts, docs/CODEMAP.md.
Tests & typecheck: 3 passed (14 passed tests: capitalGuardianBr16b 5/5, capitalDefenseBr16a 4/4, nationBuffsBr15 5/5); npx tsc --noEmit 0 errors.
Rule locations:
- Config/sanitizer/state: src/engine/capitalGuardian.ts (`DEFAULT_CAPITAL_GUARDIAN_CONFIG`, `sanitizeCapitalGuardianConfig`, `sanitizePilotCapitalGuardians`) + src/engine/migration.ts (`createDefaultAdminConfig`, `migrateSaveData`).
- Presence/spawn & immunity: src/engine/capitalGuardian.ts (`evaluateCapitalGuardianPresence`, `computeCapitalGuardianLevel`) + src/engine/combatInit.ts (`createInitialBattleState`, `battle.guardianPresent`).
- Đa mục tiêu: src/engine/capitalGuardian.ts (`pickGuardianMultiTargets`, `computeGuardianPerTargetPower`) + src/engine/combat.ts (`resolveUnitActionCore`).
- Cuồng bạo & OVER LORD: src/engine/capitalGuardian.ts (`getGuardianFrenzyAtkPct`, `getGuardianOverlordBonuses`, `syncGuardianOverlordModes`) + src/engine/combatTargeting.ts (`applyDamageToUnit`) + src/store/useGameStore.ts (4 round-wrap sites).
- Persistence, +10%/mo repair, 60m TOP SECRET rebuild & kill news: src/engine/capitalGuardian.ts (`applyPostBattleCapitalGuardianState`, `tickCapitalGuardiansForMonth`, `getCapitalGuardianIntelVisibility`) + src/engine/mapWorld.ts (`advanceCampaignMonth`) + src/store/useGameStore.ts (`finalizeBattleOutcome`).
- Reward grant & Admin test action: src/engine/capitalGuardian.ts (`grantGuardianReward`) + src/store/useGameStore.ts (`adminGrantGuardianReward`).
NOT checked in a real browser
