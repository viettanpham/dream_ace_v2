TASK FLEET-HIRE-1 — Final Report
Items done: STEP A, ITEM 0, ITEM 1, ITEM 2, ITEM 3, ITEM 4, TESTS & CHECKS, CODEMAP & REPORT (CURRENT_SAVE_VERSION = 16).
Files changed: src/types/game.ts, src/engine/fleets.ts, src/engine/fleetCommand.ts, src/store/useGameStore.ts, src/components/admin/FleetHireAdminBlock.tsx (new), src/components/AdminPanel.tsx, src/components/admin/WorldGenAdminBlock.tsx, src/components/command/CommandFleetSections.tsx, src/components/command/CommandFleetTab.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/fleetHire1.test.ts (new), src/engine/__tests__/fleetsBr18a.test.ts, src/engine/__tests__/capitalScale1a.test.ts, src/components/__tests__/commandFleetTabBr21.test.tsx, docs/CODEMAP.md.
Tests: 6 passed (6), 29 passed (29) via vitest --reporter=dot (fleetHire1, fleetsBr18a, fleetCommandBr18b, travelBr19, capitalScale1a, commandFleetTabBr21) + npx tsc --noEmit 0 errors.
Rule — No free MK reserve GEAR & 10x20 start: src/engine/fleets.ts (DEFAULT_FLEETS_CONFIG, createInitialPilotFleets, sanitizePilotFleets, syncCapitalFleetPoolForCapGrowth).
Rule — Hire config & shared regular GEAR price: src/engine/fleets.ts (DEFAULT_FLEET_HIRE_CONFIG, sanitizeFleetHireConfig, getRegularGearPrice) + src/components/admin/FleetHireAdminBlock.tsx.
Rule — National GEAR hire + log + store: src/engine/fleets.ts (getFactionNationFund, hireNationalGear) + src/store/useGameStore.ts (hireNationalGear).
Rule — Monthly AI hire (half of fund−keep, player only when autoCommandOn): src/engine/fleetCommand.ts (runMonthlyAiFleetHireForFaction, runMonthlyAiFleetHirePass, runDailyFleetCommandPass).
Rule — Command UI & World Reroll fields: src/components/command/CommandFleetSections.tsx (ReserveSection) + src/components/admin/WorldGenAdminBlock.tsx (WorldGenAdminBlock).
NOT checked in a real browser
