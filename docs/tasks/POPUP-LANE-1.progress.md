# TASK POPUP-LANE-1 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/POPUP-LANE-1.md and create docs/tasks/POPUP-LANE-1.progress.md
- [x] STEP 0: Read-only audit — how popups are classified into HP loss/gain, shield loss/gain, SP, buff, debuff, crit (symbols from tone + `parseCardPopupDisplay`)
  - `SP / Unknown -> null`: `isSpPopupText(text)` or `iconKind === 'sp'` or any segment `iconKind === 'sp'`; `tone === 'evade'` (`eva`), `GOD 0`/`INVINCIBLE` (`iconKind === null`), or stance/non-arrow specials (`counter`/`purify`/`anchor`/`fort`).
  - `shieldLoss`: `iconKind === 'shield'` and (`tone === 'damage' | 'crit'` or `displayText.startsWith('-')`).
  - `hpLoss`: `(tone === 'damage' | 'crit' || (iconKind === 'burn' && displayText.startsWith('-')))` when not `sp` and not `shield`.
  - `hpGain`: `tone === 'heal'` (non-SP) or `iconKind === 'hp_plus'`.
  - `shieldGain`: `(tone === 'shield' || iconKind === 'shield')` when non-SP and non-negative (`!startsWith('-')`).
  - `buff` / `debuff`: `parsed.arrow === 'up'` (`tone === 'buff'`, `REGEN +N%`) -> `'buff'`; `parsed.arrow === 'down'` (`tone === 'status'`) -> `'debuff'`.
  - `crit`: `popup.tone === 'crit'` (routes to `'hpLoss'` lane, 1 size step up capped at `max`, gold `#ffd24a`).
- [x] ITEM 1: Zones in `src/utils/cardPopupQueue.ts` (`CARD_POPUP_ZONES`, `CardPopupLaneKind`, `getCardPopupLaneKind`, `cardPopupLaneMap` defaults)
- [x] ITEM 2: End & start point (`cardPopupLanesEnabled`, `pickCardPopupEndPoint` w/ lane rect, `pickCardPopupStartPoint` w/ side, `BattleUnitCard` wiring)
- [x] ITEM 3: Text size by value (`cardPopupFontMinPx`/`NormalPx`/`MaxPx`, magnitude scaling, crit step+gold, colors by kind, `estimatePopupBoxSize`, `BattleUnitCard` render)
- [x] ITEM 4: Admin UI inside card popup `AdminSection` + i18n (`vi.ts` + `en.ts`)
- [x] TESTS & CHECKS & REPORT: 5 tests, related `cardPopup*` tests with `--reporter=dot`, `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/POPUP-LANE-1.report.md`
