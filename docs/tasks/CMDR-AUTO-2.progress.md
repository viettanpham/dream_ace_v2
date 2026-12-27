# CMDR-AUTO-2 Progress

- [x] STEP A: Save prompt verbatim and create progress checklist
- [x] ITEM 0: Clean docs/tasks (delete every file except CMDR-AUTO-1.* and CMDR-AUTO-2.*)
- [x] STEP 0: Audit taskForces.ts, commanderSmartAuto.ts, fleetSupport.ts (cmdr_help)
- [x] ITEM 1: Optional mission ('border' | 'trade') + optional assignment list (base ids / routes) + assignedBy on TaskForce (save 16)
- [x] ITEM 2: Mission behaviour (empty list = smart auto targets of mission; filled list = restricted to list; spread 1-per-place + double up on attacked/too-strong + split only if each part strong enough)
- [x] ITEM 3: End & recovery (days end/recall -> return to smart auto; finish battle first if in battle; rest at safe base & return; lost listed base log-only)
- [x] ITEM 4: Help call auto task force (border base cmdr_help -> build TF from free smart-auto fleets with mission 'border', list [base], no limit, attach team data or no-free-fleet flag, never duplicate)
- [x] ITEM 5: UI views (mission, list, per-member place, days left, assignedBy) + 1 log line per assign/move/release + vi/en strings
- [x] TESTS & CHECKS: src/engine/__tests__/cmdrAuto2.test.ts (<=6 tests) + related suites + tsc + CODEMAP + report
