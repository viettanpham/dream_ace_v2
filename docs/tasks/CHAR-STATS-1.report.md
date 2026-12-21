# TASK CHAR-STATS-1 Report
- **Items done**: ITEM 0 (audit), ITEM 1 (`derived.speed` -> `Tốc độ đi (speed)` / `Move speed (speed)`), ITEM 2 (compact collapsible grouped panel: `Sinh tồn`, `Tấn công`, `Năng lượng và tốc độ`, conditional non-zero `Bị động`; 16px frameless catalog icons, 3-col desktop / 2-col phone, default open desktop / closed phone), TESTS & CHECKS.
- **Files changed**: `src/components/GarageView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/gearRadarRad1b.test.tsx` (Test 3 `garage-derived-accuracy` updated from `null` at 0 to `'Chính xác'` + `'0%'`), `src/components/__tests__/charStats1.test.tsx` (new), `docs/CODEMAP.md`, `docs/tasks/CHAR-STATS-1.{md,progress.md,report.md}`.
- **Skipped stats (missing field)**: None — all listed fields exist in `calculateDerivedStats()` (`passiveSkillDmgPct` displayed scaled x100 as %).
- **Text-only stats (no catalog icon)**: `skillPower`, `splashPct`, `executeDmgPct`, `lastStandDefPct`, `overhealToShieldPct`, `passiveSkillDmgPct`.
- **Tests & TSC**: `charStats1` (3/3), `garageCharacterU2a` (4/4), `batch7` (4/4), `gearRadarRad1b` Test 3 (1/1; Tests 1 & 4 remain pre-existing `GearView` assertions from `GEAR-UX-1`/`GEAR-UX-2`), `tsc --noEmit` & `lint` passed (0 errors).
- **NOT checked in a real browser**
