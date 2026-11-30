# TASK FORMATION-CAP-b Progress

- [x] STEP A: Save `docs/tasks/FORMATION-CAP-b.md` & `docs/tasks/FORMATION-CAP-b.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect `FormationEditor.tsx` named ranges (~236-285, ~316-345, ~379-420), `formation.ts` helpers, `formationEditor.test.tsx`
- [x] ITEM 1: Row badge (`count/max`, when `min > 0` add `"tối thiểu {min}"`, amber badge style when `count < min`)
- [x] ITEM 2: Shortfall notice banner under header above green feedback line + `"Tự xếp đội hình"` (`min-h-[44px]`) calling `handleAutoArrange` + short-squad info line & hide button when `autoPlaceFormation` yields same row counts (`vi.ts` + `en.ts`)
- [x] ITEM 3: Big squads (`squadUnits.length > 12` drops class-name text on unit chips; <= 12 unchanged)
- [x] TESTS: Add up to 3 small tests (`1` mins 1-1-1 all-front -> banner Middle+Back + button; `2` 2 ships front 1 + middle 1 -> info line, no button; `3` mins 0-0-0 -> no banner, no `"tối thiểu"`)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/FORMATION-CAP-b.report.md`
