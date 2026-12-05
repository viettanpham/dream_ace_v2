# FOE-2 Report
- Done: STEP A, ITEM 1 (`CommandOverviewTab` dual faction leader cards), ITEM 2 (`CommandIntelTab` + `COMMAND_TABS` `'intel'`), ITEM 3 (`MapView` allied/hostile manager briefing lines), ITEM 4 (live `getEnemyIntelLevel`/`getEnemyLeaderIntel` per render, zero saved fields, v16 unchanged).
- Files changed: `src/components/command/CommandIntelTab.tsx`, `src/components/command/CommandOverviewTab.tsx`, `src/components/command/CommandView.tsx`, `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/foe2.test.tsx`, `docs/CODEMAP.md`.
- Tests: `npx vitest run src/components/__tests__/foe2.test.tsx src/components/__tests__/cmd1b.test.tsx src/components/__tests__/cmd3.test.tsx src/engine/__tests__/foe1b.test.ts --reporter=dot` — 4 files, 15 passed; `npx tsc --noEmit` & `lint_applet` PASS.
- Rule — Dual leader cards & fog 0..3: `src/components/command/CommandOverviewTab.tsx` (`CommandOverviewTab`) & `src/components/command/CommandIntelTab.tsx` (`EnemyLeaderCard` via `getEnemyLeaderIntel`, `describeIntel`).
- Rule — "Tình báo" tab & intel >= 1 base list: `src/components/command/CommandView.tsx` (`COMMAND_TABS`), `src/components/command/CommandIntelTab.tsx` (`CommandIntelTab` via `getEnemyIntelLevel`, `getHostileBaseManagers`).
- Rule — Map briefing manager lines: `src/components/MapView.tsx` (`map-briefing-manager-line` & `map-briefing-enemy-manager-line` via `getBaseManagers`, `getHostileBaseManagers`, `getEnemyIntelLevel`).
- Rule — Live-only intel rule: no memo/saved field added; intel computed live per render in `CommandOverviewTab`, `CommandIntelTab`, and `MapView`.
- NOT checked in a real browser
