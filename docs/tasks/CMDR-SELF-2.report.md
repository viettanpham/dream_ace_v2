# CMDR-SELF-2 Report
- STEP 0: Added pure `getFleetSelfFightView` in `src/engine/fleetSelfFight.ts` (current run + `hoursLeft`, rest reason, current-month stats or zeros, GEAR-weighted wallet upkeep share, profit).
- ITEM 1: Added "Tự đánh" block in `src/components/command/CommandCmdrFleetDetail.tsx` (Bật/Tắt toggle, mode buttons on PC / select on phone, allied base select, status line, month summary, upkeep/profit line) wired to `setFleetSelfFight`.
- ITEM 2: Added one-line plain-text self-fight status per card in `src/components/command/CommandCmdrByFleet.tsx`, passed via `CommandCmdrTab.tsx`.
- i18n: Added `command.cmdr.selfFight.*` keys in `src/i18n/vi.ts` and `src/i18n/en.ts` ("chỉ huy" / "phe ta").
- Files: `src/engine/fleetSelfFight.ts`, `src/components/command/CommandCmdrFleetDetail.tsx`, `CommandCmdrByFleet.tsx`, `CommandCmdrTab.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/cmdrSelf2.test.tsx`.
- Tests: `cmdrSelf2.test.tsx` (6/6 passed), `cmdrSelf1.test.ts` + `cmdrUi1b.test.tsx` (16/16 passed together).
- Typecheck: `npx tsc --noEmit` passed (0 errors). No full vitest or production build run.
- Constraints: `CURRENT_SAVE_VERSION` stays 16, no new save fields, no engine rule changes, no Firebase, `battleVfx.ts`/`BattleVfxOverlay.tsx` untouched.
NOT checked in a real browser
