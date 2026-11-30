# TASK F2b-2g Progress

- [x] STEP A: Save `docs/tasks/F2b-2g.md` & `docs/tasks/F2b-2g.progress.md`
- [x] Read `docs/CODEMAP.md` + grep & inspect `battleVfx.ts`, `BattleRadarView.tsx`, `EffectsSettingsPanel.tsx`, `radarSizeLayout.ts`
- [x] ITEM 1: Add `"Hiệu ứng tối giản khi trận lớn"` FX setting (type, default ON, sanitizer, UI toggle in `EffectsSettingsPanel`, `vi.ts`/`en.ts`) & apply in `resolveEffectiveVfxConfig` for `large` battles (skip particles/projectiles, keep hit flash & damage numbers; small/medium unchanged)
- [x] ITEM 2: Large class floating labels max 4 on screen (5th drops oldest) + compact numbers (`1000+` -> 1 decimal `k`, e.g. `-1.2k`, `< 1000` unchanged); small/medium unchanged
- [x] TESTS & CHECKS: Add at most 3 tests (`large + ON` no particles/projectiles, `medium` unchanged, 6 labels in `large` -> 4 shown & `"-1200"` -> `"-1.2k"`); run related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/F2b-2g.report.md`
