# RADAR-FX-1 Progress
- [x] STEP A: Save `RADAR-FX-1.md` and `RADAR-FX-1.progress.md`
- [x] STEP 0: Inspect CODEMAP, `BattleVfxOverlay.tsx`, `EffectsSettingsPanel.tsx`, `cardPopupQueue.ts`, `BattleUnitCard.tsx`, and i18n `'out'` hint
- [x] ITEM 1: Add `src/utils/reduceFlashPref.ts` (default ON <= 640px, OFF > 640px) + switch in `EffectsSettingsPanel.tsx` (`>= 44px` tap target) + `vi.ts`/`en.ts`
- [x] ITEM 2: Reduce flashing ON for attacks (no hit flash fill / yellow crit square / big double ring; thin red pulse ring, thinner no-glow projectiles/beams, crit `"!"` mark)
- [x] ITEM 3: Reduce flashing ON for buff/support (thin green line from caster to ALL receivers + thin ring; thin no-glow heal/shield rings keeping color & symbol)
- [x] ITEM 4: Reduce flashing OFF preserves exact current look; effects mode `'off'` & reduced motion unchanged
- [x] ITEM 5: Small cards (`cardPopupQueue.ts` / `BattleUnitCard.tsx`), direction `'out'` only: buff/debuff text (incl. long labels) visibly rises to near top edge; update vi/en `'out'` hint
- [x] Tests (`src/components/__tests__/radarFx1.test.tsx`) + checks (`vitest` + `tsc --noEmit`) + CODEMAP + report
