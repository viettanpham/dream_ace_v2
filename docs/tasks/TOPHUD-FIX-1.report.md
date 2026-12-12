TASK TOPHUD-FIX-1 — Report
Items done: STEP A, STEP 0, ITEM 1, ITEM 2, TESTS & CHECKS, CODEMAP & REPORT.
Files changed: src/components/TopHud.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/topHudFix1.test.tsx, docs/CODEMAP.md, docs/tasks/TOPHUD-FIX-1.{md,progress.md,report.md}.
Checks: npx tsc --noEmit 0 errors; 5/5 related test files (22/22 tests) passed (topHudFix1, topBar1, worldClockUi2, eventsInfo1, topHudDeclutter).
ITEM 1 desktop battle clock: src/components/TopHud.tsx — TopHud (500ms clock effect active in BATTLE, tophud-world-clock rendered in tophud-standard regardless of screen).
ITEM 1 phone battle clock: src/components/TopHud.tsx — TopHud (tophud-phone-battle renders truncated phoneClockText in tophud-world-clock right before tophud-event-chip).
ITEM 2 collapsible sections: src/components/TopHud.tsx — TopHud (activeSectionExpanded default true, upcomingSectionExpanded default false, reset useEffect on eventPanelOpen, event-section-active-toggle / event-section-upcoming-toggle in desktop popover & phone BottomSheet).
Strings: src/i18n/vi.ts + src/i18n/en.ts — eventUi.activeSectionTitle, eventUi.upcomingSectionTitle.
NOT checked in a real browser
