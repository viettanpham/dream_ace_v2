TASK GEAR-ECON-ALL — REPORT
- STEP A, ITEM 0, STEP 0: DONE (docs/tasks cleaned to EVENT2-ALL.report.md + GEAR-ECON-ALL.*).
- PART A: DONE — engine/gearMarket.ts (Kho GEAR spare-dock migration, capacity, production->kho->gap->reserve->sell, pricing/overrides/tax, board/2-hop, buyGear, auto-buy, gear_aid inbox) + Admin block + 5 tests.
- PART B: DONE — transport shipments, escort combos (1680/2925/4480/8640), extra escorts, seller patrol shortfall, VSS elite (26400/30360), VAT 10% (470888), ambush + chan_doan_tiep_te + ho_tong_gear (2d) + EventMissionDialog + news + 5 tests.
- PART C: DONE — Command "Chợ GEAR" tab (summary, price confirm dialog, board, active shipments + rescue, gear_aid cards), GearBuyDialog, Base "Kho GEAR — used/cap" (allied + enemy intel read-only), Base chips in/out battle + 5 UI tests.
- Files added: engine/gearMarket.ts, components/admin/GearMarketAdminBlock.tsx, components/command/GearBuyDialog.tsx, components/command/CommandGearMarketTab.tsx, components/base/BaseGearWarehouseSection.tsx, engine/__tests__/gearMarketA.test.ts, gearMarketB.test.ts, components/__tests__/gearMarketUi.test.tsx.
- Files updated: types/game.ts, engine/{baseProduction,baseLife,baseMissions,worldOps,nationConfig,nationInbox,migration,configLoader}.ts, store/useGameStore.ts, utils/{newsKindStyle,worldNewsFormat}.ts, components/{AdminPanel,EventMissionDialog,CaptureBannerWatcher}.tsx, components/base/{BaseMissionsTab,BaseScreen}.tsx, components/command/{BaseLinkChip,BaseInfoDialog,CommandView}.tsx, i18n/{vi,en}.ts, docs/CODEMAP.md.
- Skipped: none (battleVfx.ts, BattleVfxOverlay.tsx, Firebase untouched; CURRENT_SAVE_VERSION kept at 16).
- Tests: 6/6 files passed, 29/29 tests passed (gearMarketA, gearMarketB, gearMarketUi, event2a, gearRecoveryBr11, transportRelocationP26b); npx tsc --noEmit exited 0.
NOT checked in a real browser
