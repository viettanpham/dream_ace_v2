# TESTFIX-1 Report
- `src/engine/__tests__/autoBuild1b.test.ts`: 3 failed due to AUTO-BUILD-1d emergency policy (`underAttack`) and `gov.autoBuild` removal; added `underAttack: false` in `makeAlliedWithNeighbors` and test 2 fixture, updated test 4 to assert `gov.manual.autoBuildOff === true` and `untilDay > worldDay`.
- `src/components/__tests__/mapM1.test.tsx`: desktop assault button label failed expecting `Tấn công căn cứ (4v4)`; updated assertion to match regex built from `VI_TRANSLATIONS['map.assaultBtnForces']` (`Tấn công căn cứ (Ta N · Địch ~?M)`).
- `src/components/__tests__/pirateMapAdmin1b.test.tsx`: test 2 failed expecting `'Truy quét cướp biển 6v6'`; updated to `'Truy quét cướp biển (Ta 6 · Địch 6)'`. Test 1 (`'Cướp biển 6v6 · còn 2 tháng'`) already passed and was left intact.
- Checks: `3 passed (3)` test files, `13 passed (13)` tests; `npx tsc --noEmit` exit 0. No files outside `__tests__` or `docs/tasks/TESTFIX-1.*` were touched.
- Note (potential real UI/data bug): fresh `MapView` displays `Địch ~0` on `border_outpost` because `resolveMapBattleForceDisplay` reads `view.enemy.totalInBattle` (`forceCommit.ts:2148`), which is `0` before enemy garrison initialization (`initBaseLife`).
NOT checked in a real browser
