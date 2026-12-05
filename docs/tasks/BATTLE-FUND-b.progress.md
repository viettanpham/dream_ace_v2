# BATTLE-FUND-b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — `getBaseWpExchangeCap` & `getWpExchangeStatus` in `src/engine/battleFund.ts` (+ types in `src/types/game.ts`)
- [x] ITEM 2 — `exchangeNationWp` (pure helper + store action in `src/store/useGameStore.ts`, `wp_exchange` CR & WP ledger entries)
- [x] ITEM 3 — Auto-cover in `applyMonthlyBaseEconomy` (`src/engine/baseEconomy.ts`) + `'economy'` worldNews (`src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`)
- [x] TESTS & REPORT — Write `src/engine/__tests__/bfundb.test.ts` (4 tests), run targeted vitest + `tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/BATTLE-FUND-b.report.md`
