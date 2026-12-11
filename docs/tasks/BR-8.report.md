# TASK BR-8 Report
- Items done: ITEM 1 (`TakeoverStatusLine` + i18n), ITEM 2 (Map/BaseScreen/CommandBasesTab mounts), ITEM 3 (`BattleResultDialog` takeover + capture loss line), ITEM 4 (`CaptureBannerWatcher` + `App.tsx`), ITEM 5 (news icons, `CommandView`/`CommandLogTab` `"Nhật ký chiến trường"`), TESTS (4 UI tests).
- Files changed: `src/engine/baseCapture.ts`, `src/components/base/TakeoverStatusLine.tsx`, `src/components/MapView.tsx`, `src/components/base/BaseScreen.tsx`, `src/components/command/CommandBasesTab.tsx`, `src/components/BattleResultDialog.tsx`, `src/components/CaptureBannerWatcher.tsx`, `src/App.tsx`, `src/utils/newsKindStyle.ts`, `src/components/command/CommandLogTab.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/takeoverBr8.test.tsx`, `docs/CODEMAP.md`.
- Checks: `vitest run takeoverBr8.test.tsx BattleResultDialog.test.tsx baseCaptureBr7.test.ts baseBuffsBr6.test.tsx` -> 4 files / 21 tests PASS; `npx tsc --noEmit` -> PASS (`TSC_OK`); full suite & production build NOT run per task rule.
- Rules & symbols:
  - Status line & 4-state banked charge button + auto-use hint: `src/components/base/TakeoverStatusLine.tsx` (`TakeoverStatusLine`), mounted in `MapView.tsx`, `BaseScreen.tsx`, `CommandBasesTab.tsx`.
  - Capture summary takeover & real loss params (`lostCr`, `lostPop`): `src/engine/baseCapture.ts` (`applyBaseOwnerChange`) -> `src/components/BattleResultDialog.tsx` (`BattleResultDialog`).
  - Capture banner queue, faction styling & intel-gated map jump: `src/components/CaptureBannerWatcher.tsx` (`CaptureBannerWatcher`) mounted in `src/App.tsx`.
  - Log icons & nation-vs-base takeover split: `src/utils/newsKindStyle.ts` (`NEWS_KIND_STYLES`), `src/components/command/CommandLogTab.tsx` (`CommandLogTab`, `matchesCommandLogFilter`), `src/i18n/{vi,en}.ts` (`command.tab.log`).
NOT checked in a real browser
