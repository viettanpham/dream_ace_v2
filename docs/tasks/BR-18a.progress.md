# TASK BR-18a Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/BR-18a.md & create checklist
- [x] STEP 0: (1) BR-10 APIs: `planBattleForceCommit`, `getForceCommitView`, `reserveBaseGear`, `releaseBaseGear`, `getEffectiveForceCommitPct` (`FORCE_COMMIT_ROWS` & `DEFAULT_FORCE_COMMIT_FILL_ORDER` already include `'fleet'`); (2) Base unit names come from `ALLY_PILOT_POOL.firstNames` / `ENEMY_PREFIXES` in `combatInit.ts:1282,1461`; (3) `neighbours(id)` & `getSectorFaction(pilot, id)` in `frontline.ts:36,53` provide map adjacency for BFS; BR-11 pools use `BaseLifeGarrisonState` (`{ ready, damagedUntil, restUntil }`) & `recordDestroyedInPool`/`recoverPoolForDay`/`computeEffectiveGearRepairDays`; capital MK uses `getBaseMk(life)` in `baseTypes.ts:713`.
- [x] ITEM 1: `adminConfig.fleets` & `pilot.fleets` types, defaults, sanitizer, migration/new game init (`types/game.ts`, `engine/fleets.ts`, `engine/migration.ts`, `store/useGameStore.ts`)
- [x] ITEM 2: Capital pool by MK + free growth + fleet actions (`createFleet`, `moveGear`, `renameFleet`, `setRole`, `setMissionPct`, `setAutoOrders`, `changeFlagship`, `orderMove`, daily arrival/flagship/recovery tick)
- [x] ITEM 3: Battles — force commit `'fleet'` row (own `missionPct`, priority fleet > base > nation > Admin), `combatInit.ts` spawn (`forceGroup: 'fleet'`, `fleetId`, `"<fleet>_<pilot>"`, flagship HP/DEF mods), `in_battle` status & post-battle BR-11 loss settlement w/ carrier `repairSpeedPct`
- [x] ITEM 4: Read helpers (`getFleetView`, `getCapitalPoolView`) + i18n strings (vi.ts & en.ts)
- [x] TESTS & CHECKS: 5 tests in `src/engine/__tests__/fleetsBr18a.test.ts` + related test files + `npx tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write `docs/tasks/BR-18a.report.md`
