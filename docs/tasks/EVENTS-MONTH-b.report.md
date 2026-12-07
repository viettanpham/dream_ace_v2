EVENTS-MONTH-b Report
Items done: ITEM 1 (eventUi worldMonths & startAfterMonths display/sorting/countdowns), ITEM 2 (TopHud worldDay reactivity, cycle line, winOnly tag & EventToastWatcher world-time toasts).
Files changed: src/utils/eventUi.ts, src/components/TopHud.tsx, src/components/EventToastWatcher.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/eventsMonthB.test.tsx, docs/CODEMAP.md.
Tests: vitest eventsMonthB.test.tsx + eventShow1.test.tsx + eventsMonthA.test.ts passed (11/11) and npx tsc --noEmit passed.
Rule — worldMonths & startAfterMonths status/sort: src/utils/eventUi.ts (getEventDisplayStatus, getMsUntilUpcomingStart).
Rule — game + real-time / paused countdown text: src/utils/eventUi.ts (formatEventWorldDays, formatEventRemainingText).
Rule — HUD worldDay refresh, cycle line & winOnly tag: src/components/TopHud.tsx (activeEvents, upcomingEvents, desktop popover & phone sheet), src/i18n/{vi,en}.ts (eventUi.cycleLine, eventUi.winOnlyTag).
Rule — world-time cycle start/end toasts: src/components/EventToastWatcher.tsx (getActiveEvents effect with worldDay).
NOT checked in a real browser
