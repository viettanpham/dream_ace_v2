# TASK MAP-UX1b Progress

- [x] STEP A: Save `docs/tasks/MAP-UX1b.md` & `docs/tasks/MAP-UX1b.progress.md`
- [x] Read `docs/CODEMAP.md` + grep `map-list-card-`/`map-list-siege-pct`/`motion-safe` + inspect `MapView.tsx` card block & `isContested` in `frontline.ts`
- [x] ITEM 1: Icons — allied capital Star (amber) before name + damaged allied Wrench inside "Hư hại" chip
- [x] ITEM 2: Siege bars — 2 thin 3px bars (Shield cyan, HP amber) under `map-list-siege-pct-{id}` with `role="img"` & localized `aria-label` (`vi.ts` + `en.ts`)
- [x] ITEM 3: States — `underAttack` overlay (`pointer-events-none`, `rounded-lg`, `border-2 border-red-500`, `motion-safe:animate-pulse`), `isContested` `border-dashed`, selected card soft amber glow (`box-shadow`)
- [x] TESTS: Add up to 3 small tests in `src/components/__tests__/mapUx1b.test.tsx` (`1` allied capital star vs plain allied, `2` siege bars + `aria-label` vs full, `3` `underAttack` pulse overlay + `isContested` dashed border)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/MAP-UX1b.report.md`
