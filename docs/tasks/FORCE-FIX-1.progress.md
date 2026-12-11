# TASK FORCE-FIX-1 Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/FORCE-FIX-1.md & create checklist
- [x] ITEM 1: Fixed-size battle rule in planBattleForceCommit + combatInit.ts
- [x] ITEM 2: Config forceCommit.fixedSizeAllyPct = 150 (min 100) in types, sanitizer, Admin block + i18n
- [x] ITEM 3: Preview equals real battle in getForceCommitView + PrestageDialog + store/BattleScreen wiring
- [x] ITEM 4: Layer label forceCommit.layer.admin = "VSS" for ally rows & enemy faction name for enemy rows in ForceCommitPanel
- [x] TESTS: 5 tests (a)-(e) in src/engine/__tests__/forceFix1.test.ts
- [x] CHECKS: Run forceFix1, forceCommitBr10, forceCommitUiBr13/PrestageDialog tests + npx tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write docs/tasks/FORCE-FIX-1.report.md
