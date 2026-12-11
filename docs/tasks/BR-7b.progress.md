# TASK BR-7b Progress
- [x] STEP 0: Read-only audit (callers of takeover step fns & firstStepPct; tests expecting full siege pool after owner change)
- [x] ITEM 1: Config `chargePct` (13.3) & `autoUsePct` (70), remove `firstStepPct` (`src/types/game.ts`, `src/engine/baseCapture.ts`)
- [x] ITEM 2: Banked charges calculation (`getTakeoverChargesArrived`, `getTakeoverChargesAvailable`, `getTakeoverChargePct`)
- [x] ITEM 3: `applyTakeoverRepairStep` press logic (`no_charge`, `already_full`, any time while running, `chargePct` amount)
- [x] ITEM 4: `tickTakeoversForDay` auto-use loop (`avg(HP%, shield%) < autoUsePct`, both factions) + summary `unusedCharges`
- [x] ITEM 5: `getTakeoverView` (`chargesAvailable`, `chargesMax`, `chargePct`, `nextChargeDay`, `autoUsePct`, `canPressNow`) + `worldNewsFormat.ts` + i18n vi/en
- [x] ITEM 6: Update stale tests expecting full siege pool after capture (`baseSiegeA.test.ts` + any others)
- [x] TESTS & CHECKS & DOCS: Replace old test (c) with 5 BR-7b tests in `baseCaptureBr7.test.ts` + vitest/tsc + CODEMAP + BR-7b.report.md
