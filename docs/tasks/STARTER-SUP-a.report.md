# TASK STARTER-SUP-a — REPORT
- Items done: ITEM 1 (starterSupport config + cap/active), ITEM 2 (computeStarterSupportExp + finalize EXP + BattleSummary.starterSupport), ITEM 3 (buildStarterSupportEvent + getActiveEvents 'sys_starter_support'), TESTS (4/4).
- Files changed: src/types/game.ts, src/engine/starterSupport.ts (NEW), src/engine/events.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/engine/__tests__/starterSupA.test.ts (NEW), docs/CODEMAP.md.
- Tests: npx vitest run --reporter=dot src/engine/__tests__/starterSupA.test.ts -> 4/4 PASS; npx tsc --noEmit -> PASS.
- Rule — Config defaults & cap/active check: src/engine/starterSupport.ts (DEFAULT_STARTER_SUPPORT_CONFIG, sanitizeStarterSupportConfig, getStarterSupportMaxLevel, isStarterSupportActive); src/types/game.ts (StarterSupportConfig, AdminConfig.starterSupport).
- Rule — Old save migration & store sanitize (save v16): src/engine/migration.ts (createDefaultAdminConfig, migrateSaveData); src/store/useGameStore.ts (adminUpdateConfig, persist merge).
- Rule — HP-only EXP & post-event finalize hook: src/engine/starterSupport.ts (computeStarterSupportExp); src/store/useGameStore.ts (finalizeBattleOutcome via aggregateBattleStats().units damageTakenHp on isPlayer); src/types/game.ts (BattleStarterSupportSummary, BattleSummary.starterSupport).
- Rule — Synthetic event chip (empty modifiers): src/engine/starterSupport.ts (SYS_STARTER_SUPPORT_EVENT_ID, buildStarterSupportEvent); src/engine/events.ts (EventEvalContext, getActiveEvents).
NOT checked in a real browser
