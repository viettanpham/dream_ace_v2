CMDR-AUTO-1 Report
- Done: STEP A, STEP 0, ITEM 1 (`'smart'` default ON, saved modes/off kept, TF/escort/detached/manual never moved), ITEM 2 (5-tier allied target list + captured-route log-only), ITEM 3 (spread 1-per-target, 2nd on attacked/too-strong/all-covered, stay on attacked base, anti-bounce), ITEM 4 (station self-fight + adjacent open-road attack via existing `minReadyPct`/`minWinPct` gates + safe-base rest/return), ITEM 5 (move/attack/rest logs with reason, `getFleetSelfFightView` `mode`/`target`/`reason`, `setFleetSelfFight('smart')`, vi+en strings).
- Files changed: `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/fleetSelfFight.ts`, `src/engine/commanderSmartAuto.ts` (new), `src/engine/fleetCommand.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/cmdrAuto1.test.ts` (new), `docs/CODEMAP.md`.
- Save version: stayed 16 (`smartAuto` optional, sanitized). No UI, balance default, or BattleVfx changes.
- Missing: none (UI selector for `'smart'` intentionally out of scope per engine-only hard limit).
- Checks: `npx tsc --noEmit` passed (0 errors); vitest passed 5 files / 29 tests (`cmdrAuto1`: 6, `cmdrSelf1`: 6, `cmdrSelf2`: 6, `cmdr1e`: 5, `cmdr1g`: 6).
NOT checked in a real browser
