TASK FOE-ECON-2 — Final Report
- Items done: ITEM 1 (Tình báo tab `Ngân khố`), ITEM 2 (Map hostile briefing `Quỹ căn cứ`), ITEM 3 (`nation.enemy.economy.enabled` gate + text-based status), TESTS (3), CODEMAP.
- Files changed: `src/engine/enemyFaction.ts`, `src/components/command/CommandIntelTab.tsx`, `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/foeEcon2.test.tsx`, `docs/CODEMAP.md`.
- Tests & typecheck: `4 test files passed (16 tests: foeEcon2 3/3, foe2 3/3, batch4 5/5, foeEcon1 5/5); npx tsc --noEmit OK`.
- Band & ledger net helpers: `src/engine/enemyFaction.ts` (`getEnemyFundBand`, `getLastEnemyFundLedgerNet`).
- Tình báo tab treasury line (`intel-enemy-treasury`): `src/components/command/CommandIntelTab.tsx` (`CommandIntelTab`).
- Map hostile briefing fund line (`map-briefing-enemy-fund-line`): `src/components/MapView.tsx` (`MapView`).
- i18n strings: `src/i18n/vi.ts` & `src/i18n/en.ts` (`command.intel.treasury*`, `map.life.hostileFund*`).
- Save version: `CURRENT_SAVE_VERSION` unchanged (`16`); no new Admin fields; map canvas untouched.
NOT checked in a real browser
