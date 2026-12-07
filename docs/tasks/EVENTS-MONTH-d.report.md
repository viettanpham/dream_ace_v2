# EVENTS-MONTH-d Report
Status: DONE (ITEM 1, ITEM 2, ITEM 3, TESTS & CODEMAP)
Items done: ITEM 1 (always-visible 'events' tab in CommandView right after 'overview'), ITEM 2 (view-only CommandEventsTab with nextLine, Running/Upcoming/collapsible Ended groups, 1s tab timer + useMemo, responsive 1/2-col grid, no always-on time text), ITEM 3 (vi + en i18n keys).
Files changed: src/components/command/CommandView.tsx, src/components/command/CommandEventsTab.tsx (new), src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/eventsMonthD.test.tsx (new), docs/CODEMAP.md.
Tests & typecheck: vitest --reporter=dot src/components/__tests__/eventsMonthD.test.tsx -> 1 passed file, 4 passed tests; npx tsc --noEmit -> 0 errors.
Rule — Always-visible 'events' tab: src/components/command/CommandView.tsx CommandTabId & COMMAND_TABS (no isEnabled).
Rule — Status grouping, soonest-first upcoming & nextLine: src/components/command/CommandEventsTab.tsx CommandEventsTab (useMemo + getEventDisplayStatus + getMsUntilUpcomingStart + formatUpcomingWaitText).
Rule — Always-on player time hiding & cycleLine: src/components/command/CommandEventsTab.tsx CommandEventsTab (formatEventRemainingText + cooldownMonths/repeat guard for eventUi.cycleLine).
Rule — Single 1s tab timer & collapsible ended group: src/components/command/CommandEventsTab.tsx CommandEventsTab (useEffect 1000ms interval + endedOpen state default false).
NOT checked in a real browser
