# GEAR-ECON-ALL Progress

- [x] STEP A: Save prompt verbatim and create progress checklist
- [x] ITEM 0: Delete every file in docs/tasks except EVENT2-ALL.report.md and GEAR-ECON-ALL.*
- [x] STEP 0: Read-only audit of gearRecovery, production surplus, recruit cost, purchase tax, transport fleets, supplyConvoys/EventMissionDialog, COMMAND_TABS/COMMAND_GROUPS, base screen
- [x] PART A: engine/gearMarket.ts (Kho GEAR = spare dock migration, capacity, production->kho->gap->reserve->sell, pricing/overrides/tax, board/2-hop visibility, buyGear, auto buy, gear_aid inbox) + Admin + gearMarketA.test.ts (5 tests)
- [x] PART B: Shipments on transport fleets, escort & VSS elite pricing + VAT, ambush/ho_tong_gear + chan_doan_tiep_te + EventMissionDialog + news + gearMarketB.test.ts (5 tests)
- [x] PART C: UI (Command "Chợ GEAR" tab, Buy dialog, Base screen "Kho GEAR — used/cap", Base chips in/out battle, 360px/44px) + gearMarketUi.test.tsx (5 tests)
- [x] CHECKS & REPORT: Targeted vitest + tsc + CODEMAP + GEAR-ECON-ALL.report.md
