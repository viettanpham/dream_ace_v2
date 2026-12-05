# SWITCHES-ON-1 Report
- Audit — FEATURE -> now ON: `nation.switches.*` (8 newly ON + 2 already ON = 10), `baseLife.switches.*` (9), `threat.{enemyCountEnabled,enemyGearEnabled,alert.enabled,alert.kinds.{patrol,mission,event}}` (6), `crateShop.priceFactor.enabled` (1), `autoSupplies.enabled` (1), `SYS_EVENT_TEMPLATES` EV09/EV10/EV11 (3).
- Audit — TEST/CHEAT/DEBUG -> left OFF (dev/test cheats): `godMode`, `oneHitKills`, `alwaysWin`, `forceBoss`, `ignoreFrontline`, `showRawI18nKeys`, `skipAnimations`, `pauseInBattle`.
- Audit — INTERNAL -> left OFF (runtime/data flags): `threat.templateAdded`, `active`, `soldOut`, `ok`, `stale`, `itemLevels.kinds.equipment.enabled` (design: no starter gear level gate).
- Items done: STEP A (prompt & progress saved), ITEM 0 (audit), ITEM 1 (Nation 10 + BaseLife 9 switches ON & missing->ON sanitizers), ITEM 2 (THREAT + CrateShop + AutoSupplies ON & sanitizers), ITEM 3 (EV09/EV10/EV11 ON & sys sanitizer), ITEM 4 (`switchesOnV1` + `applyDefaultSwitchesOn` + `applyDefaultAutoSuppliesOnToPilot` idempotent one-time upgrade), TESTS, CODEMAP.
- Changed source files: `src/types/game.ts`, `src/engine/{nationConfig,baseLifeConfig,migration,shop,supplyAi,events}.ts`, `src/data/events.ts`, `src/store/useGameStore.ts`.
- Changed/added test & doc files: `src/engine/__tests__/switchesOn1.test.ts` (new, 3 tests), updated stale-default fixtures in `{nat1a,life1a,threat1a,threat1b,cratePrice1,supplyAiCs4,eventsE1a}.ts*` & `{threat1c,e1bEventsUi}.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/SWITCHES-ON-1.{progress,report}.md`.
- Checks: `npx tsc --noEmit` 0 errors; `npx vitest run --reporter=dot` on 11 related test files -> 11/11 passed (48/48 tests).
NOT checked in a real browser
