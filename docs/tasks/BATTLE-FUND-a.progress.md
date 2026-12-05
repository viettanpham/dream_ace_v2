# BATTLE-FUND-a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Config (`switches.battleFund`, `switches.wpExchange`, `nation.battleFund`, `nation.wpExchange`, sanitizer), optional types (`BaseLifeState`, `PilotAccount`, `NationLedgerKind`/`Entry`, `BattleSummary`), and `migration.ts` preservation
- [x] ITEM 2 — `calculateBattleRewards` `fullVictoryWp`, `src/engine/battleFund.ts` (`getBattleFundReceiver`, `applyBattleFund`), and ledger merge (`appendNationLedger`)
- [x] ITEM 3 — Wire `applyBattleFund` into `finalizeBattleOutcome` right after `applyBattleBaseConsequences` (`BattleSummary.baseFund`)
- [x] TESTS & REPORT — Write `src/engine/__tests__/bfunda.test.ts` (5 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/BATTLE-FUND-a.report.md`
