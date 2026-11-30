# TASK MAP-UX2 Progress

- [x] STEP A: Save `docs/tasks/MAP-UX2.md` & `docs/tasks/MAP-UX2.progress.md`
- [x] Read `docs/CODEMAP.md` + grep & inspect `MapView.tsx`, `baseListGroups.ts`, `vi.ts`/`en.ts`, `mapGenerator.ts`, `WorldGenAdminBlock.tsx`
- [x] ITEM 1: Group headers become 44px tappable buttons (`map-list-toggle-{groupTestId}`, `aria-expanded`, `▼`/`▶`), new titles (`hop 0` capital name, `hop 1`, `hop >= 2`, `'other'`), replace `groupHome`/`groupHop1`/`groupHopN` in `vi.ts`/`en.ts`, collapsed group omits cards from DOM
- [x] ITEM 2: Collapsed header red chip `"{k} đang bị tấn công"` when `k >= 1` & group collapsed; `"Mở hết"` (`map-list-expand-all`) / `"Thu hết"` (`map-list-collapse-all`) buttons next to list title
- [x] ITEM 3: Smart default open/collapsed (`underAttack` OR `selectedSector` OR `hop === 0`) + `dreamAce.mapListCollapsed.v1` `localStorage` persistence overriding defaults
- [x] ITEM 4: Admin `WorldGenAdminBlock` two capital name inputs + live examples + `AdminSection` note + `mapGenerator` options (`alliedCapitalName`/`enemyCapitalName`)
- [x] TESTS & CHECKS: Write at most 4 tests + fix only old tests asserting removed titles, run related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/MAP-UX2.report.md`
