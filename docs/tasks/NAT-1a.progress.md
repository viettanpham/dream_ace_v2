# NAT-1a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Create `src/types/game.ts` nation config types + `src/engine/nationConfig.ts` (`DEFAULT_NATION_CONFIG`, `sanitizeNationConfig`)
- [x] ITEM 2 — Implement full sanitizer rules (counts/days, `seatsByTier`, `slots`, `riskByAction`, `effects`, `weights` sum 100, `namePool`) & wire `adminConfig.nation` in `src/types/game.ts` and `src/engine/migration.ts`
- [x] ITEM 3 — Write 1-page `docs/design/NATION.md`
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat1a.test.ts` (3 tests), run targeted `vitest` + `npx tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/NAT-1a.report.md`
