# CLEAN-FIX-1 Progress
- [x] STEP A: Save `CLEAN-FIX-1.md` and `CLEAN-FIX-1.progress.md`
- [x] ITEM 1: Delete finished task docs in `docs/tasks` (keep only `CMDR-2a1.*`, `CMDR-1d3.*`, `CMDR-1d.*`, `CLEAN-FIX-1.*`) and report before/after counts (`183 -> 11`, deleted `172`)
- [x] ITEM 2: Run & fix failing tests in `commandFleetTabBr21.test.tsx`, `baseUi2b.test.tsx`, `nat4.test.ts`, `nat5.test.ts` (tests only, no game code edits)
- [x] CHECKS: 4 test files `19/19 PASS` (`--reporter=dot`) + `npx tsc --noEmit` exit 0 + `CLEAN-FIX-1.report.md`
