# TASK BATCH-13 Progress Checklist

- [x] STEP A: Read docs/CODEMAP.md, save prompt to docs/tasks/BATCH-13.md, create checklist
- [x] STEP 0: Audit spCost raw usages, capitalGuardian.modeTexts storage/migration, and GuardianBanner layout/wrap
- [x] ITEM 1: Add spCostMult (default 3, min 0.1, no max) to SpEconomyConfig, update getEffectiveSpCost, route raw spCost checks/displays
- [x] ITEM 2: Add Admin field "Hệ số tiêu hao SP (spCostMult)" with AdminFieldHint and live example in AdminSection spEconomy
- [x] ITEM 3: Update Thủ hộ SILVER/GOLDEN/GOD flavour texts + old-default upgrade rule + banner text wrap/max-h scroll
- [x] TESTS & CHECKS: Write 4 tests in src/engine/__tests__/batch13.test.ts, update any stale hardcoded SP cost test assertions, run related tests + npx tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print docs/tasks/BATCH-13.report.md

