# TASK TOPHUD-FIX-2 Report
- ITEM 1 done: left cluster `overflow-hidden min-w-0`, name/class truncate, `tophud-credits`/`tophud-war-points` `shrink-0`; below 1280px only (`sm:max-xl`): compact clock `HH:MM · DD/MM/YYYY`, nation buffs icon+count, EXP text hidden with tooltip on bar; `>=1280px` & phone bars unchanged.
- ITEM 2 done: `tophud-credits` converted to `<button>` with `Ví chỉ huy: <amount> CR` tooltip/popover on hover/click (PC) & tap (phone) plus `aria-label`, no layout or chip change.
- ITEM 3 done: `baseScreen.forces.buyCommanderBtn` displays `{cost} CR` at all 3 buttons (recruit, support, supply) matching base-fund costs; added `Ví chỉ huy: <credits> CR` line above buy sections.
- Files changed: `src/components/TopHud.tsx`, `src/components/base/BaseForcesTab.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/topHudFix2.test.tsx`, `docs/CODEMAP.md`.
- Tests & typecheck: 5 files passed (27 tests passed across `topHudFix2`, `topBar1`, `topHudFix1`, `worldClockUi2`, `baseUi1`); `npx tsc --noEmit` passed with 0 errors.
NOT checked in a real browser
