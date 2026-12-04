# TASK LIFE-5 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/LIFE-5.md & create docs/tasks/LIFE-5.progress.md
- [x] Read docs/design/WORLD-LIFE.md and named ranges in mapWorld.ts, useGameStore.ts, baseLife.ts, baseModifiers.ts, baseLifeConfig.ts, types/game.ts
- [x] ITEM 1: Monthly base income formula + 3-way split (base/nation/commander) + month summary totals (switches.economy ON; OFF = unchanged)
- [x] ITEM 2: Monthly upkeep (garrison, support, buildings), nationFund subsidy (capped per month), desertion (-1 garrison GEAR + news)
- [x] ITEM 3: Daily auto-refill (interval, cap, fund, crew check) in baseLife.ts + store actions (recruitGarrison, hireSupport, buySupply, transferCommanderToNation) + vi.ts/en.ts strings
- [x] TESTS & CHECKS & REPORT: Write 5 tests in src/engine/__tests__/life5.test.ts, run related tests (life5 + life4 + life3) + npx tsc --noEmit, update docs/CODEMAP.md, write & print docs/tasks/LIFE-5.report.md
