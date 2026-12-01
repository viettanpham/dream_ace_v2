# TASK POPUP-LANE-3 — Báo cáo hoàn thành
- Items done: STEP A, ITEM 1 (real outward flight in outer half + >= 25% half-width travel), ITEM 2 (`capCardPopupFontToBox` <= 45% cardWidth, min 9px), ITEM 3 (default endScalePct 110%; `BattleUnitCard` has no separate faded bg icon, inline icons <= 1.0x fontPx), Tests/Checks/CODEMAP.
- Files changed: `src/utils/cardPopupQueue.ts`, `src/components/BattleUnitCard.tsx`, `src/index.css`, `src/utils/__tests__/cardPopupLane1.test.ts`, `src/components/__tests__/popupScale.test.tsx`, `docs/CODEMAP.md`.
- Tests: PASS — `cardPopupLane1.test.ts` + `cardPopupZoneIconsPop2.test.tsx` + `popupScale.test.tsx` + `cardPopStatusPop1.test.tsx` (4 files, 25/25 passed) + `npx tsc --noEmit` PASS (`CURRENT_SAVE_VERSION = 16` unchanged; full vitest & build skipped per rules).
- Outward flight: `pickCardPopupEndPoint()` (`src/utils/cardPopupQueue.ts`) w/ `flightDir` & `startPoint` params wired from `syncCardPopupQueue()`.
- Width cap: `capCardPopupFontToBox()`, `CARD_POPUP_BOX_MAX_WIDTH_PCT`, `CARD_POPUP_FONT_CAP_MIN_PX`, `ActiveCardPopup.fontPx` (`src/utils/cardPopupQueue.ts`) & `BattleUnitCard` render (`src/components/BattleUnitCard.tsx`).
- Default end scale: `DEFAULT_CARD_POPUP_END_SCALE_PCT = 110` (`src/utils/cardPopupQueue.ts`) & `--card-pop-end-scale` fallback `1.1` (`src/index.css`).
- NOT checked in a real browser
