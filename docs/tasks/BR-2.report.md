# BR-2 Report
- Items done: STEP A, STEP 0, ITEM 1 (new enemy level config/migration/Admin), ITEM 2 (party anchor + MK offset + no sector.levelOffset + MapView), ITEM 3 (patrol/pirate-only security band + Admin notes), TESTS (a)-(e).
- Files added: src/engine/__tests__/br2.test.ts.
- Files modified: src/types/game.ts, src/engine/enemyLevel.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/components/admin/EnemyLevelAdminBlock.tsx, src/engine/combatInit.ts, src/components/MapView.tsx, src/engine/baseLifeConfig.ts, src/components/admin/BaseLifeAdminBlocks.tsx, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
- Updated existing tests (old level/band numbers): src/engine/__tests__/enemyLevelLvl1.test.ts, src/components/__tests__/mapPreviewBrief1.test.tsx, src/engine/__tests__/life1a.test.ts, src/engine/__tests__/life4.test.ts.
- Checks: 7 related test files / 31 tests passed (--reporter=dot); npx tsc --noEmit passed (0 errors).
- Rule (config & migration): enemyLevel.ts DEFAULT_ENEMY_LEVEL_CONFIG/sanitizeEnemyLevelConfig/getMkLevelOffset; migration.ts applyEnemyLevelRangesV2Migration; useGameStore.ts onRehydrateStorage; EnemyLevelAdminBlock.tsx.
- Rule (anchor & formula): enemyLevel.ts computePartyAnchorLevel/getBaseMkIndex; combatInit.ts createInitialBattleState (garrison/chiVien before enemies, capOverAnchor, no sector.levelOffset); MapView.tsx.
- Rule (security band patrol/pirate only): combatInit.ts createInitialBattleState (isSecurityBandBattle, non-negative allyShips, +1 last band only); baseLifeConfig.ts sanitizeSecurityBand/sanitizeSecurityBands; BaseLifeAdminBlocks.tsx.
NOT checked in a real browser
