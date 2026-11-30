# TASK F2b-2e-b Progress

- [x] STEP A: Save `docs/tasks/F2b-2e-b.md` & `docs/tasks/F2b-2e-b.progress.md`
- [x] Read `docs/CODEMAP.md` + inspect named ranges (`BattleScreen.tsx`, `BattleUnitFrame.tsx`, `vi.ts`/`en.ts`)
- [x] ITEM 1: Add phone-only lane row collapse/expand state (keyed `"{side}-{row}"`, reset on new battle, not persisted) + 44px header toggle button (`card-row-toggle-{side}-{row}`, `aria-expanded`, `▼`/`▶`)
- [x] ITEM 2: Collapsed row renders single summary line (`getRowTitle · N tàu · HP X%` + optional `· N tàu chết` + actor/selected dots), zero frames in DOM
- [x] ITEM 3: Preserve exposure border/colour on collapsed summary line; empty rows unchanged + `vi.ts`/`en.ts` strings
- [x] TESTS: Add at most 3 small tests (phone 9v9 open/collapse summary+isolation, dead count + actor dot, desktop no toggle)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2e-b.report.md`
