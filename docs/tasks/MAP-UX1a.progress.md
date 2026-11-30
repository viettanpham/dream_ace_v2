# TASK MAP-UX1a Progress

- [x] STEP A: Save `docs/tasks/MAP-UX1a.md` & `docs/tasks/MAP-UX1a.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect `MapView.tsx` named ranges, `frontline.ts`, `maps.ts`
- [x] ITEM 1: Shared `deployCtaLabel` in desktop header button (`{base name} · ...`) + desktop inline panel deploy button moved to top of panel (phone sheet unchanged)
- [x] ITEM 2: Pure helper `src/utils/baseListGroups.ts` (`groupBasesByHops`), open-only grouped base list with headers, `"nối với: A, B"` line, `"Căn cứ đã mở X/Y"` title, `map-list-group-{hop}` & `map-list-card-{sectorId}` (`vi.ts` + `en.ts`)
- [x] ITEM 3: Desktop `lg` independent scroll on list (`lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto`) & sticky scrollable detail panel (`lg:sticky lg:top-2 lg:max-h-[calc(100vh-1rem)] lg:overflow-y-auto`) + reset `scrollTop = 0` on selected base change
- [x] TESTS: Add up to 4 small tests (`1` `groupBasesByHops` graph hops & locked absent, `2` `linkedNamesById` max 2 + count, `3` `MapView` top deploy button has base name + `"Tấn công"`, `4` locked base renders no card + header `X/Y`)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/MAP-UX1a.report.md`
