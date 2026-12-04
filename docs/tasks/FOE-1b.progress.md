# FOE-1b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Enemy managers (`switches.enemyManagers`, `pilot.enemyManagers`, `getHostileBaseManagers`, seeded best-fit filling via shared tier/needs/fit helpers, capture/flip handling + withdraw news when intel >= 1, `'enemyManagers'` base-effect provider + migration)
- [x] ITEM 2 — Intel levels (`getEnemyIntelLevel`, `getEnemyLeaderIntel`, `describeIntel` in `src/engine/enemyFaction.ts`)
- [x] TESTS & REPORT — Write `src/engine/__tests__/foe1b.test.ts` (4 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/FOE-1b.report.md`
