# BATCH-2 Report
- PART A (EVENT-SHOW-1) A-ITEM 0: combat.ts builds eventCtx {pilot,adminConfig,battleKind,sectorId,now} and stores battle.activeEventIds at battle start; PrestageDialog calls getActiveEvents with the same context and BattleScreen reads resolveBattleActiveEvents(battle.activeEventIds, ...).
- PART A items done: A-ITEM 0..5 + A-TESTS (events.ts filter, eventUi.ts helpers, BattleEventStrip w/ compact chip & popover, PrestageDialog block, BattleScreen once-per-battle strip, battle-start log.battleEventsApplied).
- PART A tests: eventShow1 3/3, eventsE1a 4/4, threat1b 5/5 passed (note: pre-existing prestageDialog 1/9 fails on START-LAYERS-1 intel & battleLayoutG4aL1 2/5 fail on START-LAYERS-1 active threat/UnitDetailSheet portal).
- PART B (ADMIN-DESC-8) done: Display (20 admin.hint.* + 11 live ex), Formation (5 admin.hint.* + 3 live ex), System+tools (5 admin.hint.* + 1 live ex) = 30 hint keys + 15 live templates added (45 keys in vi.ts & en.ts); admindesc8 3/3 passed.
- PART C (starterEvent test 2) fixed: BottomSheet portals to document.body (CardVoucherPanel.tsx:1005), so updated test 2 queries in starterEvent.test.tsx from container! to document.querySelector; starterEvent 5/5 passed.
- Checks: vitest --reporter=dot on 5 touched/related files (22/22 passed) + npx tsc --noEmit (exit 0).
- Files changed/added: src/engine/events.ts, src/utils/eventUi.ts, src/components/BattleEventStrip.tsx, src/components/PrestageDialog.tsx, src/components/BattleScreen.tsx, src/types/game.ts, src/engine/combat.ts, src/utils/combatLogFormat.ts, src/i18n/{index,vi,en}.ts,
  src/components/AdminPanel.tsx, src/components/admin/{FrameFx,SupplyGive,ContentSource}AdminBlock.tsx, src/components/__tests__/{eventShow1,admindesc8}.test.tsx, src/engine/__tests__/starterEvent.test.tsx, docs/{CODEMAP.md,tasks/BATCH-2.*}.
NOT checked in a real browser
