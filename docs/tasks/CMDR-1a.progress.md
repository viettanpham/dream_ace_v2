# TASK CMDR-1a Progress
- [x] STEP A — Save prompt verbatim and create progress checklist
- [x] STEP 0 — Read-only audit of all `pilot.fleets.ally` / `.enemy` loops (national-only vs all-fleets)
- [x] ITEM 1 — Data (`Fleet.kind`, `Fleet.maxGear`, `adminConfig.fleets.commander` + sanitizer, `commanderFleets.ts` helpers)
- [x] ITEM 2 — Start + old saves (`createInitialPilotFleets`, `commanderInit`, `getFleetShortName`, A05 Kai Arden reserved in new world)
- [x] ITEM 3 — Actions (`createCommanderFleet`, `hireCommanderGear`, `setFleetMaxGear`, `moveGear` kind guard, flagship overflow guard)
- [x] ITEM 4 — Keep national logic national (auto command, guard/border reserve, national pool/AI hire, `getFleetView`/`getCapitalPoolView`, UI `getNationalFleets` swaps)
- [x] ITEM 5 — Battle strength (`getPilotHighestGearLevel` + admiral/training + elite % mods, keep `forceGroup: 'fleet'`)
- [x] ITEM 6 — Monthly keep cost + `commanderDebt` + `payCommanderDebt` + `lastCmdrUpkeepMonth`
- [x] TESTS & CHECKS — 5 tests in `src/engine/__tests__/cmdr1a.test.ts`, related fleet tests, `npx tsc --noEmit`, CODEMAP, report
