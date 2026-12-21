# TASK AUTO-BUILD-1b Report
Items done: STEP A, STEP 0, ITEM 1 (autoBuild config + life.gov), ITEM 2 (reserve + picker), ITEM 3 (runBaseGovernment + advanceBaseLifeToDay + auto-expansion guard), ITEM 4 (commander overrides), ITEM 5 (auto_build news + getGovernmentStatus), 5 tests.
Files changed: src/engine/baseGovernment.ts (NEW), src/types/game.ts, src/engine/baseLifeConfig.ts, src/engine/baseLife.ts, src/engine/baseBuildingsEngine.ts, src/store/useGameStore.ts, src/utils/worldNewsFormat.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/autoBuild1b.test.ts (NEW), docs/CODEMAP.md.
Tests & checks: 3 passed (16/16 tests: autoBuild1b, autoBuild1a, capitalScale1a); npx tsc --noEmit passed (0 errors).
Rule 1 (Config & state): src/types/game.ts (BaseLifeAutoBuildConfig, BaseLifeGovState), src/engine/baseLifeConfig.ts (DEFAULT_BASE_LIFE_AUTO_BUILD, sanitizeAutoBuildConfig), src/engine/baseLife.ts (sanitizeBaseLifeGov, sanitizeBaseLifeState).
Rule 2 (Reserve & picker): src/engine/baseGovernment.ts (getBuildReserve, resolveAutoBuildPriorityList, pickNextBuild — pinned > MK-raising mo_rong > low-supply kho_tiep_te > lowest-level frontline/interior list > mo_rong last; saving rule & mkFloor guard).
Rule 3 (Government loop): src/engine/baseGovernment.ts (runBaseGovernment — deterministic everyDays loop, base fund >= reserve only), src/engine/baseLife.ts (advanceBaseLifeToDay), src/engine/baseBuildingsEngine.ts (runMonthlyAutoExpansionForBases skipped when autoBuild.enabled).
Rule 4 (Overrides): src/store/useGameStore.ts (setBaseAutoBuild, pinBaseBuild), src/engine/baseBuildingsEngine.ts (cancelBaseBuild sets pausedUntil = day + cancelPauseDays; startBaseBuild clears pin and manual pause).
Rule 5 (News & status): src/engine/baseGovernment.ts (getGovernmentStatus + allied-only 'auto_build' news), src/utils/worldNewsFormat.ts (formatWorldNewsParts), src/i18n/{vi,en}.ts (worldNews.building_auto_build).
Save version: stays 16 (optional life.gov preserved via sanitizeBaseLifeState).
NOT checked in a real browser
