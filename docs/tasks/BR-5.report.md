TASK BR-5 REPORT — Base Buffs B1–B7 Engine
Done: STEP 0, ITEM 1 (data/config/migration v16), ITEM 2 (gain + faction-flip clear), ITEM 3 (monthly decay + idle counter), ITEM 4 (battle holder-side stats/ships/pirate credits/log), ITEM 5 (`getBaseBuffView` helper).
Files: NEW `src/engine/baseBuffs.ts`, `src/engine/__tests__/baseBuffsBr5.test.ts`; EDITED `src/types/game.ts`, `src/engine/migration.ts`, `src/engine/mapWorld.ts`, `src/engine/baseClashes.ts`, `src/engine/baseLife.ts`, `src/engine/baseEconomy.ts`, `src/engine/chiVien.ts`, `src/engine/events.ts`, `src/engine/combatStats.ts`, `src/engine/combatTargeting.ts`, `src/engine/combatInit.ts`, `src/store/useGameStore.ts`, `src/utils/combatLogFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`, `docs/CODEMAP.md`.
Tests: PASS — `vitest --reporter=dot` 2/2 files (10/10 tests: `baseBuffsBr5.test.ts` 5/5, `baseSiegeBr3b.test.ts` 5/5) + `npx tsc --noEmit` PASS (0 errors).
Rule locations:
- B1–B7 config/sanitizers/view: `src/engine/baseBuffs.ts` (`DEFAULT_BASE_BUFFS_CONFIG`, `sanitizeBaseBuffsConfig`, `sanitizeBaseBuffsMap`, `getBaseBuffView`)
- Gain & faction-change clear: `src/engine/baseBuffs.ts` (`addBaseBuffEvent`, `onBaseFactionChanged`), called in `useGameStore.ts` (`finalizeBattleOutcome`), `mapWorld.ts` (`applyBattleBaseConsequences`, `advanceCampaignMonth`), `baseClashes.ts` (`resolveClashesForDay`), `baseEconomy.ts` (`transferNationToBase`), `chiVien.ts` (`applyPostBattleGarrisonConsequences`).
- Monthly decay & N-month idle counter: `src/engine/baseBuffs.ts` (`applyMonthlyBaseBuffDecay`), called in `mapWorld.ts` (`advanceCampaignMonth`).
- Battle stats/ships/pirate bonus/log: `src/engine/baseBuffs.ts` (`getBaseBuffMods`), `combatInit.ts` (`mergeBaseBuffsIntoEventMods`, `createInitialBattleState`), `combatStats.ts` (`buildCombatUnit`), `combatTargeting.ts` (`resolveHit`), `useGameStore.ts` (`finalizeBattleOutcome` pirate Credits), `i18n/index.ts` (`log.baseBuffs`).
Save migration (v16 unchanged): `src/engine/migration.ts` (`baseBuffs` + `baseStates[id].buffs` sanitizer).
Next step: BR-6 UI (display `getBaseBuffView()` & Admin editor for `adminConfig.baseBuffs`).
NOT checked in a real browser
