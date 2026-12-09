# TASK LEVEL-FLOOR-1 Report
- STEP 0 (1): `pilot.worldClock.worldDay` + `adminConfig.worldTime.daysPerMonth` (30); `pilot.gears[id]` (`owned`, `level`); `countCapturedBases` còn ở `threat.ts:21`, map nodes dùng `getMapNodes()` (`initialFaction`) & `getSectorFaction`.
- STEP 0 (2): `starterSupport` (`getStarterSupportMaxLevel`/`isStarterSupportActive`/`buildStarterSupportEvent`) được gọi từ `events.ts`, `useGameStore.ts`, `TopHud.tsx`, `StarterSupportAdminBlock.tsx`.
- STEP 0 (3): BR-2 tính cấp địch tại `combatInit.ts:696-764` (`partyAnchor`, `capOverAnchor`, `isBoss` miễn trần; `BattleKind` = `assault`/`defend`/`patrol`/`mission`/`event` + `pirate`); tick & finalize gọi `advanceBaseLifeToDay` tại `useGameStore.ts:4148` & `:2060`.
- Hoàn thành: ITEM 1 (config `adminConfig.worldLevel` + `pilot.worldLevelState`, save v16) + ITEM 2 (`worldLevel.ts` thuần + peak hooks) + ITEM 3 (nối Hỗ trợ chiến binh VSS) + ITEM 4 (sàn cấp địch + trần `anchor + gapMax`) + ITEM 5 (AdminSection `Cấp thế giới` + live examples + i18n).
- Files đổi: `src/types/game.ts`, NEW `src/engine/worldLevel.ts`, `src/engine/{starterSupport,events,combatInit,migration}.ts`, `src/store/useGameStore.ts`, `src/components/{TopHud,AdminPanel}.tsx`, `src/components/admin/{StarterSupportAdminBlock,WorldLevelAdminBlock}.tsx`, `src/i18n/{vi,en}.ts`, NEW `src/engine/__tests__/levelFloor1.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử & tsc: `levelFloor1.test.ts` 5/5 PASS, `starterSupA.test.ts` 4/4 PASS, `br2.test.ts` 5/5 PASS; `npx tsc --noEmit` 0 lỗi.
- Vị trí luật mới:
  - Config, sanitizer & lưu trữ (save v16): `src/types/game.ts` (`WorldLevelConfig`, `PilotWorldLevelState`), `src/engine/worldLevel.ts` (`DEFAULT_WORLD_LEVEL_CONFIG`, `sanitizeWorldLevelConfig`, `sanitizePilotWorldLevelState`), `src/engine/migration.ts`.
  - Công thức Cấp thế giới & giữ đỉnh: `src/engine/worldLevel.ts` (`getWorldLevelView`, `updateWorldLevelPeaks`), hook tại `src/store/useGameStore.ts` (`tickWorldClock`, `finalizeBattleOutcome`).
  - Hỗ trợ chiến binh VSS dùng Cấp thế giới: `src/engine/worldLevel.ts` (`getEffectiveStarterSupportWorldLevel`), `src/engine/starterSupport.ts` (`getStarterSupportMaxLevel`, `isStarterSupportActive`, `buildStarterSupportEvent`), `src/engine/events.ts`, `src/store/useGameStore.ts`, `src/components/TopHud.tsx`, `src/components/admin/StarterSupportAdminBlock.tsx`.
  - Sàn cấp địch + trần lệch đội: `src/engine/combatInit.ts` (`createInitialBattleState`, `finalEnemyLevel`), `src/engine/worldLevel.ts` (`isBattleKindInEnemyFloor`).
  - Admin UI & i18n: `src/components/admin/WorldLevelAdminBlock.tsx`, `src/components/AdminPanel.tsx` (`AdminSection id="world-level"`), `src/i18n/{vi,en}.ts`.
NOT checked in a real browser
