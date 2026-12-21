# TASK AUTO-BUILD-1b Progress

- [x] STEP A — saved verbatim prompt to `docs/tasks/AUTO-BUILD-1b.md` and checked `docs/CODEMAP.md`.
- [x] STEP 0 — `advanceBaseLifeToDay` day block & import cycle audit (read-only):
  - Day block ends at `src/engine/baseLife.ts:2607-2619` (after `expireInbox`, inside `for (let i = 1; i <= blocks; i++)` on `lastSimulatedDay`).
  - Import graph: `baseLife.ts` -> `baseGovernment.ts` -> `{baseBuildingsEngine, baseEconomy, baseLifeConfig, frontline, baseTypes, data/maps, types/game}`; `baseGovernment.ts` never imports `baseLife.ts` and does zero module-level registration (strictly acyclic).

- [x] ITEM 1 — `baseLife.autoBuild` config + sanitizer + optional `life.gov` state + sanitizer
- [x] ITEM 2 — `src/engine/baseGovernment.ts` (`getBuildReserve`, `pickNextBuild`, priority & saving rules)
- [x] ITEM 3 — `runBaseGovernment` + `advanceBaseLifeToDay` wiring + `runMonthlyAutoExpansionForBases` guard
- [x] ITEM 4 — Commander overrides (`setBaseAutoBuild`, `pinBaseBuild`, `startBuild`/`cancelBuild` pause & pin clearing)
- [x] ITEM 5 — News (`type: 'auto_build'`, VI/EN) + `getGovernmentStatus`
- [x] TESTS & CHECKS — 5 tests + related test files (`--reporter=dot`) + `npx tsc --noEmit` + CODEMAP + `.report.md`
