# TASK E1a Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/E1a.md and create docs/tasks/E1a.progress.md
- [x] ITEM 1: Data model & engine (`src/data/events.ts`, `src/engine/events.ts`, types, `adminConfig.events`, `adminConfig.eventCaps`, `adminConfig.eventTimezone`, `pilot.eventState`, `CURRENT_SAVE_VERSION` +1 with chained migration)
- [x] ITEM 2: Apply once (rewards exp/credits/wp/dropRate in finalize, damage/def/hp/shield/spRegen/critRate once, shopPrice hook, combats countdown + deadline, `skipEvent(id)`, battle-start log lines, result dialog breakdown lines, vi.ts + en.ts)
- [x] ITEM 3: Tests (`src/engine/__tests__/eventsE1a.test.tsx`: weekly midnight + Sun->Mon, combats countdown + deadline, stacking + cap, fixed seed "Giờ vàng" +50% EXP/Credits, damage once, side enemy only, migration v15->v16, vi/en parity)
- [x] CHECKS & REPORT: Related tests, full `npx vitest run` (once), `tsc --noEmit` / `lint_applet`, production build (`compile_applet`), update `docs/CODEMAP.md`, write & print `docs/tasks/E1a.report.md`
