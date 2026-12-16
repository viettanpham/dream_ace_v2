# TASK CAPITAL-1a Progress Checklist

- [x] STEP A: Save prompt verbatim to docs/tasks/CAPITAL-1a.md & create checklist
- [x] STEP 0: Grep getBaseMk callers (rebuilt objects), getTierPopCap / basePopCap sites, getBaseLevel & fleets/chiVien/pickRandomPoolIndices
- [x] ITEM 1: Config + fields (`baseLifeConfig.capitalScale`, `BaseLifeState.capitalScaled`/`mkFloor`, `migration.ts` sanitizer, `getCapitalStorageCap`)
- [x] ITEM 2: `src/engine/capitalScale.ts` helpers + `getBaseMk`/`getBaseLevel`/`getBuiltBaseLevel` + `capitalDefense.ts` + `mkFloor` pass-through in rebuilt objects
- [x] ITEM 3: Caps (`getBaseGarrisonCap`, `getBaseSupportCap`, pop-cap sites, `canStartBuild` slots, `chiVien.ts`, `nationPolicies.ts`, `fleets.ts` allocation ceiling vs real reserve)
- [x] ITEM 4: World creation (`baseLife.ts` init) + `applyCapitalScaleToCurrentWorld()` store action + sparse partial Fisher-Yates `pickRandomPoolIndices`
- [x] TESTS & CHECKS: 6 tests in `src/engine/__tests__/capitalScale1a.test.ts` + related tests + `tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print `docs/tasks/CAPITAL-1a.report.md`
