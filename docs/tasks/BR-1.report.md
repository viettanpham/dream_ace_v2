# BR-1 Report
- Items done: STEP A, STEP 0, ITEM 1 (global alert OFF), ITEM 2 (enemy reinforce OFF), ITEM 3 (no capital boss), ITEM 4 (strongest buff wins), ITEM 5 (prestage kept caster), TESTS (a)-(e).
- Files added: src/engine/capitalGuardian.ts, src/engine/__tests__/br1.test.ts.
- Files modified: src/engine/events.ts, src/utils/eventUi.ts, src/engine/threat.ts, src/components/admin/ThreatAdminBlock.tsx, src/data/events.ts, src/types/game.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/engine/combatInit.ts, src/components/MapView.tsx, src/engine/statusEngine.ts, src/engine/prestage.ts, src/components/PrestageDialog.tsx, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
- Updated alert/reinforce tests: src/engine/__tests__/threat1a.test.ts, threat1b.test.ts, switchesOn1.test.ts; src/components/__tests__/threat1c.test.tsx.
- Checks: 10 related test files / 48 tests passed (--reporter=dot); npx tsc --noEmit passed (0 errors).
- Rule (global alert OFF): events.ts getActiveEvents, eventUi.ts resolveBattleActiveEvents, migration.ts sanitizeThreatConfig/applyDefaultSwitchesOn, ThreatAdminBlock.tsx.
- Rule (reinforce OFF once): data/events.ts sys_enemy_reinforce, types/game.ts ThreatConfig.reinforceOffApplied, migration.ts applyThreatReinforceOffMigration, useGameStore.ts onRehydrateStorage.
- Rule (no capital boss): capitalGuardian.ts isSectorBossActive; callers in combatInit.ts createInitialBattleState and MapView.tsx.
- Rule (strongest buff & kept caster): statusEngine.ts applyStatusWithMeta; prestage.ts applyPrestageBuffs/countAppliedPrestageBuffs; PrestageDialog.tsx.
NOT checked in a real browser
