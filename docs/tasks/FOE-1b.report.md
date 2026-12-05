# FOE-1b Report
- Done: STEP A, ITEM 1 (enemy managers E01-E20 auto-seating, capture release + withdraw news, `'enemyManagers'` provider, v16 save preservation), ITEM 2 (pure intel helpers `getEnemyIntelLevel`, `getEnemyLeaderIntel`, `describeIntel`).
- Files changed: `src/types/game.ts`, `src/engine/managers.ts`, `src/engine/enemyFaction.ts`, `src/engine/migration.ts`, `src/engine/mapWorld.ts`, `src/engine/baseLife.ts`, `src/store/useGameStore.ts`, `src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/foe1b.test.ts`, `docs/CODEMAP.md`.
- Tests: `npx vitest run src/engine/__tests__/foe1b.test.ts src/engine/__tests__/foe1a.test.ts src/engine/__tests__/nat3a.test.ts src/engine/__tests__/nat3c.test.ts --reporter=dot` — 4 files, 18 passed; `npx tsc --noEmit` & `lint_applet` PASS.
- Rule — Hostile seats & shared fit/tier: `src/engine/managers.ts` (`getBaseTierForManagerSeats`, `computeBaseManagerNeeds`, `computeRawManagerFit`) & `src/engine/enemyFaction.ts` (`getHostileBaseManagerSeats`, `getHostileBaseManagers`, `syncEnemyManagers`).
- Rule — Effect provider: `src/engine/enemyFaction.ts` (`enemyManagerBaseEffectProvider`, `registerBaseEffectProvider('enemyManagers')`).
- Rule — Month/capture/raid-flip hooks & withdraw news: `src/engine/mapWorld.ts` (`advanceCampaignMonth`, `applyBattleBaseConsequences`), `src/engine/baseLife.ts` (`advanceBaseLifeToDay`), `src/store/useGameStore.ts` (`finalizeBattleOutcome`, `applyMapPack`, `applyWorldAndResetProgress`), `src/utils/worldNewsFormat.ts` (`enemy_withdraw`).
- Rule — Intel level helpers (0-3) & visibility mask table: `src/engine/enemyFaction.ts` (`getEnemyIntelLevel`, `getEnemyLeaderIntel`, `describeIntel`).
- Rule — Migration (v16 unchanged): `src/engine/migration.ts` (`migrateSaveData` via `sanitizePilotEnemyManagers`).
- NOT checked in a real browser
