# EVENTS-MONTH-c Report
Status: DONE (ITEM 0, ITEM 1, ITEM 2, ITEM 3, TESTS & CODEMAP)
Items done: ITEM 0 (hide always-on time text for players), ITEM 1 (worldMonths select order/fields/live lines/legacy hint), ITEM 2 (startAfterMonths on combats/untilOff, winOnly, Admin list world-time + "Luôn bật"), ITEM 3 (AdminSection "Trần cộng dồn sự kiện" eventCaps table/live example/reset + search).
Files changed: TopHud.tsx, PrestageDialog.tsx, BattleScreen.tsx, EventsAdminBlock.tsx, EventCapsAdminBlock.tsx (new), events.ts, adminSectionMeta.ts, AdminPanel.tsx, i18n/vi.ts, i18n/en.ts, eventsMonthC.test.tsx (new), docs/CODEMAP.md.
Tests & typecheck: vitest --reporter=dot (eventsMonthC.test.tsx, eventsMonthB.test.tsx, eventShow1.test.tsx, eventsMonthA.test.ts, eventNoCap1.test.ts) -> 5 passed files, 18 passed tests; npx tsc --noEmit -> 0 errors.
Rule — Always-on player time hiding: src/utils/eventUi.ts formatEventRemainingText + src/components/TopHud.tsx active cycleLine guard + PrestageDialog.tsx/BattleScreen.tsx getBattleRelevantEvents worldCtx.
Rule — worldMonths & legacy select/live lines: src/components/admin/EventsAdminBlock.tsx buildNewEventDraft / buildDurationFromDraft / EventsAdminBlock durationKind & wmCycle/wmSave lines.
Rule — startAfterMonths, winOnly & Admin list status: src/components/admin/EventsAdminBlock.tsx EventDraft.startAfterMonths / winOnly / draftToRawGameEvent / getEventStartGate & remText fallback admin.events.alwaysOnLabel.
Rule — Event caps Admin section & clamp: src/engine/events.ts sanitizeEventCaps (-100..0 min, 0..999999999 max), src/components/admin/EventCapsAdminBlock.tsx, adminSectionMeta.ts['event-caps'], AdminPanel.tsx <AdminSection id="event-caps">.
NOT checked in a real browser
