# TASK LIFE-4 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/LIFE-4.md & create docs/tasks/LIFE-4.progress.md
- [x] Read named ranges in threat.ts, combat.ts, PrestageDialog.tsx, types/game.ts
- [x] ITEM 1: Security band battle effects in src/engine/combat.ts (allySize, enemy count, enemy gear levels, override guard, RNG order preserved)
- [x] ITEM 2: Create src/engine/chiVien.ts (hop search, send count, chance formula, auto-power provider registration) + wire garrison & chi viện extra tagged allies and BattleState.lifeInfo in src/engine/combat.ts + CombatUnit.garrisonFrom / BattleState.lifeInfo types
- [x] ITEM 3: Post-battle garrison casualties/repairs/fund deduction, lostBattle/wonDefend jumps, and news line in src/engine/chiVien.ts & src/store/useGameStore.ts finalizeBattleOutcome
- [x] ITEM 4: PrestageDialog lifeInfo line + vi.ts/en.ts strings
- [x] TESTS & CHECKS & REPORT: Write 5 tests in src/engine/__tests__/life4.test.ts, run related tests + npx tsc --noEmit, update docs/CODEMAP.md, write & print docs/tasks/LIFE-4.report.md
