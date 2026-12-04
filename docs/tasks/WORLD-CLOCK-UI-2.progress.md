# TASK WORLD-CLOCK-UI-2 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/WORLD-CLOCK-UI-2.md and create docs/tasks/WORLD-CLOCK-UI-2.progress.md
- [x] ITEM 1: Calendar units + migration (`WorldTimeConfig` `startYear`/`calendarV2`, defaults `daysPerMonth: 30` & `maxCatchUpDays: 90`, `sanitizeWorldTimeConfig` one-time migration)
- [x] ITEM 2: View helper (`worldClockView.ts`: `getWorldClockView` calendar fields + `formatClockDateTime`, `formatClockCompact`, `formatWorldDuration`, `formatNextMonth`, `formatClockLong`/`Short` update)
- [x] ITEM 3: Show it (`TopHud.tsx` 2-line desktop / compact phone w/ 500ms refresh, `MapView.tsx` desktop & phone badges, no absolute-day text)
- [x] ITEM 4: Admin (`WorldClockAdminBlock.tsx` `startYear` field + updated live examples + `vi.ts`/`en.ts`)
- [x] TESTS & CHECKS & REPORT: <= 5 tests, fix broken default-based old tests, run `worldClock*` + `topHudDeclutter` w/ `--reporter=dot` + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/WORLD-CLOCK-UI-2.report.md`
