# TASK CMDR-1a Report
- Items done: STEP A, STEP 0, ITEM 1, ITEM 2, ITEM 3, ITEM 4, ITEM 5, ITEM 6, TESTS & CHECKS (CURRENT_SAVE_VERSION = 16).
- Files changed: NEW `src/engine/commanderFleets.ts`, NEW `src/engine/__tests__/cmdr1a.test.ts`; updated `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/fleetCommand.ts`, `src/engine/admirals.ts`, `src/engine/combatInit.ts`, `src/engine/migration.ts`, `src/store/useGameStore.ts`, `src/components/command/CommandFleet{Tab,Dialogs,Sections}.tsx`, `src/components/base/BaseActionsSection.tsx`, `docs/CODEMAP.md`.
- Old tests updated to `getNationalFleets`: `src/engine/__tests__/fleetsBr18a.test.ts`, `src/engine/__tests__/fleetHire1.test.ts`.
- Tests: 5 files / 24 tests PASS (`cmdr1a`, `fleetsBr18a`, `fleetCommandBr18b`, `fleetHire1`, `admiralsBr20`), `npx tsc --noEmit` PASS (0 errors).
- Rule map — Data & caps: `src/engine/fleets.ts` (`DEFAULT_COMMANDER_FLEETS_CONFIG`, `sanitizeCommanderFleetsConfig`, `isCommanderFleet`, `getNationalFleets`, `getCommanderFleets`, `getFleetGearCap`) + `src/engine/commanderFleets.ts` (`getCommanderMaxFleets`, `getCommanderPoolView`).
- Rule map — Start & old saves: `src/engine/fleets.ts` (`createInitialPilotFleets`, `sanitizePilotFleets`, `getFleetShortName`), `src/engine/admirals.ts` (`ensureStartingFleetAdmirals` A05 Kai Arden), `src/engine/migration.ts`, `src/store/useGameStore.ts`.
- Rule map — Actions & guards: `src/engine/commanderFleets.ts` (`createCommanderFleet`, `hireCommanderGear`, `setFleetMaxGear`), `src/engine/fleets.ts` (`moveGear` `'wrong_kind'`, flagship overflow guard, `getFleetView`/`getCapitalPoolView`).
- Rule map — Auto exclusion & national isolation: `src/engine/fleetCommand.ts` (`isFleetEligibleForAutoCommand`, `recallAutoFleetsForCapitalGuard`, `runMonthlyAiFleetHireForFaction`, `runDailyFleetCommandPass`).
- Rule map — Battle strength: `src/engine/combatInit.ts` (`getPilotHighestGearLevel` + admiral/training levels + elite `%` HP/ATK/DEF on top of flagship mods, `forceGroup: 'fleet'`).
- Rule map — Monthly upkeep & debt: `src/engine/commanderFleets.ts` (`runMonthlyCommanderUpkeep`, `payCommanderDebt`), wired in `src/engine/fleetCommand.ts` (`runDailyFleetCommandPass`) and `src/engine/migration.ts` (`commanderDebt`).
NOT checked in a real browser
