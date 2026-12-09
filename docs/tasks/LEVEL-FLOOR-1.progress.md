# TASK LEVEL-FLOOR-1 Progress

## STEP 0 Findings
- **(a) World clock & daysPerMonth**: `pilot.worldClock.worldDay` (`WorldClockState`), `sanitizeWorldTimeConfig(adminConfig.worldTime).daysPerMonth` (default 30) in `src/engine/worldClock.ts` & `src/engine/migration.ts`.
- **(b) Owned GEARs**: `pilot.gears: Record<MechClassId, GearUnit>` (`src/types/game.ts:1288`), where each `GearUnit` has `owned: boolean` and `level: number`.
- **(c) Captured bases & factions**: `countCapturedBases` still exists in `src/engine/threat.ts:21` (deprecated); active map nodes come from `getMapNodes()` (`src/data/maps.ts`) with `node.initialFaction` (`'allied' | 'hostile' | 'neutral'`) and live faction via `getSectorFaction(pilot, node.id)` (`src/engine/frontline.ts`).
- **(d) Starter support (`Hỗ trợ chiến binh VSS`)**: `adminConfig.starterSupport.worldLevel` & `getStarterSupportMaxLevel` (`src/engine/starterSupport.ts:67`), `isStarterSupportActive` (`:76`), `buildStarterSupportEvent` (`:131`, synthetic `{maxLevel}` description). Callers: `src/engine/events.ts:705` (`getActiveEvents`), `src/store/useGameStore.ts:1371-1372`, `src/components/TopHud.tsx:547,973`, `src/components/admin/StarterSupportAdminBlock.tsx:39`.
- **(e) BR-2 enemy level (`src/engine/combatInit.ts:695-764`)**: `partyAnchor = computePartyAnchorLevel(allyUnits, activeGear.level)` (`:696`), `normalLevelKind = isPirateBattle ? 'pirate' : resolvedKind` (`:702`), `rollEnemyLevelOffset` (`:705`/`737`), `isBoss` exempt from `capOverAnchor` (`:760-762`), `clampEnemyLevel` (`:759`). Real `BattleKind` ids (`src/types/game.ts:1205`): `'assault'` (Tấn công), `'defend'` (Phòng thủ), `'patrol'` (Tuần tra), `'mission'`, `'event'` (Diệt cướp biển = `event` + `isPirateIncidentId(sourceId)` -> `normalLevelKind = 'pirate'`).
- **(f) World-day tick & battle finalize (`src/store/useGameStore.ts`)**: `advanceBaseLifeToDay` called in `tickWorldClock` (`:4148`, followed by `advanceIntelMerchantToDay`) and in `finalizeBattleOutcome` (`:2060`, followed by `advanceIntelMerchantToDay` at `:2084`).

## Checklist
- [x] STEP A — Save LEVEL-FLOOR-1.md and create progress checklist
- [x] STEP 0 — Locate worldClock, gears, territory, starterSupport callers, BR-2 enemy level, and tick/finalize hooks
- [x] ITEM 1 — Config `adminConfig.worldLevel`, types (`WorldLevelConfig`, `PilotWorldLevelState`), sanitizer & migration (`CURRENT_SAVE_VERSION = 16`)
- [x] ITEM 2 — `src/engine/worldLevel.ts` (`getWorldLevelView`, `updateWorldLevelPeaks`) + hooks in `tickWorldClock` & `finalizeBattleOutcome`
- [x] ITEM 3 — Wire `Hỗ trợ chiến binh VSS` (`starterSupport.ts`, `events.ts`, `useGameStore.ts`, `TopHud.tsx`, `StarterSupportAdminBlock.tsx`)
- [x] ITEM 4 — Enemy minimum level floor + `anchor + gapMax` ceiling in `src/engine/combatInit.ts`
- [x] ITEM 5 — Admin `AdminSection` "Cấp thế giới" (`WorldLevelAdminBlock.tsx` + `AdminPanel.tsx` + `vi.ts` + `en.ts`)
- [x] TESTS & CHECKS — `levelFloor1.test.ts` (5 tests) + related tests + `npx tsc --noEmit` + `CODEMAP.md` + `LEVEL-FLOOR-1.report.md`
