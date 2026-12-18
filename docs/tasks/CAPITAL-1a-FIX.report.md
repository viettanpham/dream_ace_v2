TASK CAPITAL-1a-FIX — Báo cáo (Tests only, CURRENT_SAVE_VERSION=16, tsc 0 errors)
- B1 (6 files, 29 tests): `fleetsBr18a.test.ts (a)` FAIL (MK-14 cap 380/reserve 280 vs MK-1 120/20) -> PASS (29/29) via `withoutCapitalScaleConfig()`; 5 other files PASS.
- B2 (7 files, 39 tests): 36 PASS, 3 pre-existing FAIL unrelated to CAPITAL-1a (`baseTypesBr3a (a)`, `bfunda 3)`, `br9 (d)`).
- B3 (7 files, 28 tests): `nationInit1` PASS; 10 pre-existing FAIL unrelated to CAPITAL-1a (`life2` 1/2/3, `life3` circular import, `life4` 5, `life8a` 1/2/3, `popFix1 (d)`, `popFix1b (a)/(d)`).
- B4 (6 files, 23 tests): `nat3c` & `foe3a` PASS; 8 pre-existing FAIL unrelated to CAPITAL-1a (`foe1a` 1/2/4, `foe1b` 4, `nat3a` 3, `nat3b` 1/2).
- B5 (7 files, 28 tests): 25 PASS (`baseScreenV2Br24`, `baseUi2b`, `commandFleetTabBr21`, `guardianBattleUiBr17`, `libraryAdmiralsBr22`), 3 pre-existing FAIL (`batch4` 3, `foe2` 1/3).
- Files changed (2 test-only): `src/engine/__tests__/testCapitalScaleHelper.ts` (new), `src/engine/__tests__/fleetsBr18a.test.ts`.
- Engine suspects (pre-existing, untouched):
  - `src/engine/__tests__/life3.test.ts` (all): `ReferenceError` circular init (`combatInit` -> `chiVien` -> `baseClashes.ts:61`).
  - `src/engine/__tests__/br9.test.ts` `(d)` + `nat3a.test.ts` `3)` + `foe1a/foe1b`: `tang_cuong_tuan_tra` legacy migration missing `presencePct`/`pirateUnansweredPct`; `enemyLeaders`/`enemyManagers` default ON breaks old switch-off tests.
  - `src/engine/__tests__/baseTypesBr3a.test.ts` `(a)` + `nat3b.test.ts` `1)` + `bfunda.test.ts` `3)`: siege `computeWinsToCapture`/`maxHp` mismatch (19 vs 35, 1380 vs 690) and `nationInit` sets `nationFund` 10M.
NOT checked in a real browser
