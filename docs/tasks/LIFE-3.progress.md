# TASK LIFE-3 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/LIFE-3.md & create docs/tasks/LIFE-3.progress.md
- [x] Read docs/design/WORLD-LIFE.md and named ranges in mapWorld.ts, baseSiege.ts, types/game.ts, MapView.tsx, useGameStore.ts
- [x] ITEM 1: Frontier pairs + tension + clash chance + shuffled loop capped at skirmishesPerUpdate in src/engine/baseClashes.ts
- [x] ITEM 2: RAID trigger (raidCap, raidDeadlineDay, news + raid notice/toast) & auto-resolved SKIRMISH (power, garrison -1, jumps, siege damage, news) + BaseRuntimeState.raidDeadlineDay + migration.ts
- [x] ITEM 3: Raid expiry auto-resolve (raidDeadlineDay <= day, raid siege damage, unansweredRaid/wonDefend jump, pop -raidLossPct, garrison -1, clear underAttack, news) + player defend victory wonDefend jump
- [x] ITEM 4: Gate monthly raid scheduling & attackCountdownMonths tick in advanceCampaignMonth when switches.clashes is ON (OFF unchanged) + wire into runLifeUpdate & tickWorldClock/finalizeBattleOutcome (ONE set())
- [x] TESTS & CHECKS & REPORT: Write 5 tests in src/engine/__tests__/life3.test.ts, run related tests + npx tsc --noEmit, update docs/CODEMAP.md, write & print docs/tasks/LIFE-3.report.md
