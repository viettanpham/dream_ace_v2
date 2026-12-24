# CMDR-UI-1b Progress
- [x] STEP A: Save `CMDR-UI-1b.md` and `CMDR-UI-1b.progress.md`
- [x] STEP 0: Audit how `AdmiralsTab` maps an admiral id (`A01`) to roster entry & portrait URL
- [x] ITEM 1: Filled officer row becomes a button with chevron opening dialog; empty "Trống" row stays non-tappable
- [x] ITEM 2: Create `CommandCmdrOfficerDialog.tsx` (portrait w/ initials fallback, name, class, rank, tier, buffs + arrow + rank %, legendary roster bio, phone scroll, reachable [Đóng])
- [x] ITEM 3: Bottom `[Xem gallery]` button (legendary only) calling `openLibraryEntry('admiral', id)`
- [x] TESTS (`src/components/__tests__/cmdrUi1b.test.tsx` <= 4 tests) + related test + `npx tsc --noEmit` + CODEMAP + report
