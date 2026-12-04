# TASK POPUP-LANE-2 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/POPUP-LANE-2.md and create docs/tasks/POPUP-LANE-2.progress.md
- [x] STEP 0: Read-only audit — where `CardPopupStartPoint.edge` is used besides picking (animation direction, transform origin, clamp)
  - `BattleUnitCard.tsx` (:696, :735) only writes `sp.edge` to `data-popup-edge` attribute; `cardPopStatusPop1.test.tsx` (:208, :229) asserts `pt.edge`.
  - `src/index.css` (`@keyframes card-popup-flight`) never reads `edge`; it animates from `--card-pop-dx`/`--card-pop-dy` (`sp.offsetFromCenterX/Y`) with `transformOrigin: 'center'`.
  - Setting `edge` to `'left'`/`'right'` by zone side in `'out'` mode keeps `data-popup-edge` valid without affecting animation, origin, or clamp.
- [x] ITEM 1: Direction rule (`adminConfig.cardPopupFlightDir: 'out' | 'in'`, default `'out'`, sanitizer, `resolveCardPopupConfig`, `pickCardPopupStartPoint`, `syncCardPopupQueue`, `BattleUnitCard`, `migration`, `useGameStore`)
- [x] ITEM 2: Admin UI inside card popup `AdminSection` + i18n (`vi.ts` + `en.ts`)
- [x] TESTS & CHECKS & REPORT: 3 tests in `cardPopupLane1.test.ts`, related tests w/ `--reporter=dot`, `npx tsc --noEmit`, `docs/CODEMAP.md`, `docs/tasks/POPUP-LANE-2.report.md`
