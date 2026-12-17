# TASK FLEET-HIRE-1 Progress Checklist

- [x] STEP A: Save prompt verbatim to docs/tasks/FLEET-HIRE-1.md & create checklist
- [x] ITEM 0: Remove free MK reserve GEAR in fleets.ts; keep lastPoolCap sanitized; update expected numbers in fleetsBr18a, fleetCommandBr18b, travelBr19, capitalScale1a
- [x] ITEM 1: Add fleetsConfig.hire + sanitizer + getRegularGearPrice(force, cfg) + startFleets default 10 + Admin editable fields
- [x] ITEM 2: Implement hireNationalGear(pilot, faction, amount) + nation fund spend + fleetLog + store action
- [x] ITEM 3: Monthly AI hiring (both factions, player only when autoCommandOn) spending half of (fund - keep) + optional lastAiHireMonth sanitized in migration.ts
- [x] ITEM 4: UI "Tuyển GEAR chính quy (tại Thủ đô)" in CommandFleetSections.tsx + WorldGenAdminBlock reroll fields + i18n vi/en
- [x] TESTS & CHECKS: 4 tests in src/engine/__tests__/fleetHire1.test.ts + related tests + npx tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print docs/tasks/FLEET-HIRE-1.report.md
