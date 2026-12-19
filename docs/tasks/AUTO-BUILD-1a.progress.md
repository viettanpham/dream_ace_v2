# TASK AUTO-BUILD-1a Progress

- [x] STEP A — saved verbatim prompt to `docs/tasks/AUTO-BUILD-1a.md` and read `docs/CODEMAP.md`.
- [x] STEP 0 — `doneDay` audit (read-only):
  - Reads effects (engine): `baseBuildingsEngine.ts:102`, `baseEconomy.ts:125`, `chiVien.ts:75`, `baseClashes.ts:119`, `baseLife.ts:1038`, `baseSiege.ts:242/272/304`, `combatInit.ts:203/659/1159`, `autoMissions.ts:373`, `travel.ts:330`, `migration.ts:3208`, `enemyBaseIntel.ts:85`.
  - Reads effects (UI): `BaseScreen.tsx:227`, `BaseOverviewTab.tsx:88`, `BaseForcesTab.tsx:261/429`, `BaseInfoDialog.tsx:142`, `fleetUiHelpers.ts:165`, `CommandBasesTab.tsx:67`.
  - Shows progress / UI build state: `BaseScreen.tsx:315/351/928/940`, `BaseOverviewTab.tsx:691/703`, `BaseBuildingsTab.tsx:318/397/401/402`, `CommandBasesTab.tsx:152/165`.
  - Slot counts (ITEM 2): `baseBuildingsEngine.ts:324`, `BaseBuildingsTab.tsx:245`, `BaseOverviewTab.tsx:683`, `BaseScreen.tsx:1109`.
  - Lifecycle / sanitize / capture: `baseBuildingsEngine.ts:311/403-588/665`, `baseLife.ts:178-193/1104`, `baseCapture.ts:279`, `baseModifiers.ts:98`.

- [x] ITEM 1 — Crews (`buildings.crews`, `getBaseBuildCrews`, `crews_busy`, `buildDays`, `mapBuildingReason`, i18n)
- [x] ITEM 2 — Slots (`NO_SLOT_BUILDING_IDS`, `getUsedBuildSlots`, `canBuild` + UI slot counts)
- [x] ITEM 3 — Upgrades keep effects (`level > 0` across all STEP 0 "reads effects" sites)
- [x] ITEM 4 — Auto missions battle ceiling trim (`startAutoMissionRun`, `computeCommittedGroupsForAuto`)
- [x] ITEM 5 — Capital upkeep-gated recruiting above `getBaseUnscaledGarrisonCap` (`applyMonthlyEnemyEconomy`, `tryAutoRefillBaseGarrison`)
- [x] TESTS & CHECKS — 5 tests + related test files (`--reporter=dot`) + `npx tsc --noEmit` + CODEMAP + `.report.md`
