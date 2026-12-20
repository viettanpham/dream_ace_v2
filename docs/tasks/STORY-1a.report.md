TASK STORY-1a Report (save version 16 unchanged)
Items done: STEP A, STEP 0, ITEM 1, ITEM 2, ITEM 3, ITEM 3b, ITEM 4, ITEM 5, TESTS & CHECKS.
Files changed: NEW src/engine/worldOps.ts, src/engine/__tests__/story1a.test.ts; UPDATED src/types/game.ts, src/engine/{baseLife,baseClashes,baseMissions,frontline,combatInit,mapWorld,nationInbox,nationConfig,migration}.ts, src/store/useGameStore.ts, src/utils/{newsKindStyle,worldNewsFormat}.ts, src/components/base/BaseMissionsTab.tsx, src/components/admin/{NationAdminBlocks.tsx,adminSectionMeta.ts}, src/components/AdminPanel.tsx, src/i18n/{vi,en}.ts, docs/CODEMAP.md.
Checks: vitest --reporter=dot (story1a, autoMissionsBr12, life8a, life4): 4 files / 19 passed (0 failed); npx tsc --noEmit: 0 errors.
State/config/migration: src/engine/worldOps.ts (DEFAULT_STORYTELLER_CONFIG, sanitizeStorytellerConfig, sanitizePilotStoryteller); src/engine/migration.ts (createDefaultAdminConfig, sanitizeAdminConfig, migrateSaveData).
Daily pacing & news: src/engine/worldOps.ts (computeDailyStorytellerPointGain, runStorytellerForDay); src/engine/baseLife.ts (runLifeUpdate); src/utils/{newsKindStyle,worldNewsFormat}.ts.
Hostile ops & counter mission: src/engine/worldOps.ts (launchWorldOpForFaction, applyOffensiveActivationRaids, resolveCounterSabotageAutoComparison, resolveCounterSabotageMissionWin, getVisibleWorldOps); src/engine/baseClashes.ts (raidFromWorldOp cap bypass); src/engine/baseMissions.ts (applyMissionBattleWin).
VSS mirror & store: src/engine/worldOps.ts (proposeVssCouncilOp, applyCouncilOpInboxHandler, getWorldOpClashChanceMult); src/engine/frontline.ts (getBattleOptions); src/store/useGameStore.ts (launchWorldOp, runCounterSabotageAuto, adminSpawnWorldOp, adminClearWorldOps).
Battle & base-effect wiring: src/engine/worldOps.ts (getWorldOpBattleMods, worldOpBaseEffectProvider); src/engine/combatInit.ts (createInitialBattleState, mergeWorldOpIntoEventMods, BattleState.worldOps).
Admin UI: src/components/admin/NationAdminBlocks.tsx (NationStorytellerAdminBlock); src/components/AdminPanel.tsx (AdminSection id="nation-storyteller" under nation-enemy).
NOT checked in a real browser
