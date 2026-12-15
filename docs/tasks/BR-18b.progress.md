# TASK BR-18b Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/BR-18b.md & create checklist
- [x] STEP 0: (1) BR-14 `getActivePolicyEntriesForSide(pilot, 'allied'|'hostile', nationCfg)` exposes active policies with `def.group==='posture'` & `def.fleetPosture` (`'attack'|'defend'|'border'|'reserve'`); (2) threatened own bases = `avg(HP%, shield%) < besiegedAvgPct` (default 70, `forceCommit.ts` BR-10) or `bs.underAttack` (under raid), front bases = own bases with opposing `neighbours()`; (3) daily tick hook = `runLifeUpdate()` in `src/engine/baseLife.ts` (calls `checkDailyCapitalGuardTrigger`, `tickFleetsForDay`, `tickForceCommitManagerAutoForDay`)
- [x] ITEM 4 (Log data + types + migration + i18n): `pilot.fleetLog`, `WorldNewsKind` `'fleet'`, `FleetsConfig` (`autoCommandOn`, `guardFleets`, `fleetLogSize`), migration sanitizers, `worldNewsFormat.ts` & `newsKindStyle.ts`, vi + en strings
- [x] ITEM 1: Daily Bộ Tư lệnh pass per faction in `src/engine/fleetCommand.ts` (Thủ vệ Thủ đô -> defend > attack > border > reserve, logging)
- [x] ITEM 2: Chỉ huy manual orders (`orderMove`, `setRole`, `recallFleet`, `setMissionPct` -> `autoOrders = false` on move/role/recall + `order_cmd` logging)
- [x] ITEM 3: Enemy mirror in daily tick, enemy fleet arrival news (`'fleet'`, intel >= 1), `getEnemyFleetMovesView(pilot)` (0/1/2+ intel), battle log hook
- [x] TESTS & CHECKS: 5 tests in `src/engine/__tests__/fleetCommandBr18b.test.ts` + related tests (`fleetsBr18a`, `nationBuffsBr15` 15/15 PASS) + `npx tsc --noEmit` (0 errors)
- [x] CODEMAP & REPORT: Append CODEMAP lines & write `docs/tasks/BR-18b.report.md`
