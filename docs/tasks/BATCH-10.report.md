# TASK BATCH-10 Report
PART A (FIX-FMT-1): Added `src/utils/numberInput.ts` (`formatThousands`/`parseThousands`) and `src/components/NumberTextInput.tsx` (`inputMode="numeric"`, caret-preserving dotted formatting, digit-only & paste support).
Replaced only the 5 amount inputs in `CommandFundTab.tsx` (deposit, withdraw, WP→CR) and `BaseAidDialog.tsx` (CR, WP) plus dotted previews/balances/limits; `CURRENT_SAVE_VERSION` stays 16.
EventToastWatcher (`EventToastWatcher.tsx` + `vi.ts`/`en.ts`) now displays a 1s live countdown (`"Tự đóng sau Xs"` / `"Auto-close in Xs"`) from `adminConfig.noticeDurationSec` and clears interval/timer on close.
PART B STEP 0 (1/3): `generateMapPack` shuffles `ally`, `enemy`, and `neutral` from `RAW_NAME_SETS[nameSetId]` (fallback `ace_online`) after fixing the 2 capital names.
PART B STEP 0 (2/3): Each non-capital node picks `poolOrder` by faction/hop distance (`['ally','neutral','enemy']` near ally, `['enemy','neutral','ally']` near enemy, `['neutral','ally','enemy']` mid) and skips `usedNames`.
PART B STEP 0 (3/3): If all 3 pools run out, it appends Roman numerals `II..XCIX` across `allBaseNames`; `MAP_NAME_SETS` feeds `WorldGenAdminBlock`'s `"Bộ tên"` dropdown automatically.
PART B (NAMES-1): Added `starfront_vn` ("Starfront – Việt") and `starfront_intl` ("Starfront – Quốc tế") with 18/18/20 unique proper names to `src/data/mapNames.json`; `defaultSetId` stays `"ace_online"`.
PART C (TASKS-CLEAN): Kept the 9 newest IDs in `docs/tasks` (27 files total); archived 24 older files from 8 IDs into `docs/_archive/tasks-archive-2026-12-09b.zip` (32,201 bytes, gitignored) and deleted them from `docs/tasks`.
Docs: Updated `docs/CODEMAP.md` (1 line per new/changed file + PART C archive) and `docs/tasks/BATCH-10.progress.md`.
Tests (`npx vitest run ... --reporter=dot`): 7 related files / 30 tests passed (`batch10.test.tsx` 5/5, `cmd2.test.tsx`, `batch5a.test.tsx`, `bfundc.test.tsx`, `batch6.test.tsx`, `mapGeneratorC3.test.tsx`, `mapFixesC3b.test.tsx`).
Typecheck (`npx tsc --noEmit`): passed with 0 errors.
NOT checked in a real browser
