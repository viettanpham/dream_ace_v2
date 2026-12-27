# FLEET-LOG-1 Progress

- [x] STEP A: Save prompt verbatim and create progress checklist
- [x] ITEM 0a: Clean docs/tasks (delete every file except CMDR-AUTO-3.* and FLEET-LOG-1.*)
- [x] ITEM 0b: Update 3 stale expectations in cmdr1d2.test.ts (P2-5 intended borrowing rule)
- [x] STEP 0: Audit FleetLogEntry, appendFleetLog, fleetLogSize, and all kind 'battle' writers + manual/auto/self-fight/TF fights
- [x] ITEM 1: Structured battle log fields on every Commander fleet fight (no skip, no double count)
- [x] ITEM 2: Separate 500-entry retention for battle entries vs fleetLogSize for other kinds + backward compat
- [x] ITEM 3: queryFleetBattleLog(pilot, filters) returning newest-first rows & CR/WP/EXP totals
- [x] TESTS & CHECKS: src/engine/__tests__/fleetLog1.test.ts (<=5 tests) + cmdr1d2 + related suites + tsc + CODEMAP + report
