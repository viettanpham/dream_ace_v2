TASK NATION-BUFF-UI-1 Report
- Crash cleanup: removed duplicate `derivedOpen` / `getCatalogRow` / `derived.*` / CODEMAP lines in `GarageView.tsx`, `vi.ts`, `en.ts`, `CODEMAP.md`.
- ITEM 0: audited `nationBuffs.ts`, `baseEffects.ts`, `nationPolicies.ts`, `iconCatalog.json`, and `TopHud.tsx` desktop popover + phone sheet.
- ITEM 1: added `NationBuffEffectItem` (`effects`, `extraNote`) to `NationBuffViewRow`; added polarity map + unit/multiplier formatters (`%`, `điểm`, `x1,5`/`x0,5`) in `baseEffects.ts` and `filterExtraPolicyDownside` in `nationBuffs.ts` while keeping `effectText` untouched.
- ITEM 2: extracted shared `NationBuffsContent` in `TopHud.tsx` for both desktop popover and phone sheet (collapsible ally-open/enemy-collapsed sections, slim cards, existing catalog icons, `▲`/`▼` + polarity colors, no `"lợi"`/`"hại"` or raw keys, no nested phone scroll).
- Files changed: `src/types/game.ts`, `src/engine/baseEffects.ts`, `src/engine/nationBuffs.ts`, `src/components/TopHud.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/nationBuffUi1.test.tsx`, `docs/CODEMAP.md` (+ cleanup in `src/components/GarageView.tsx`).
- Old TopHud assertions updated: none needed.
- Tests & Checks: 8 test files (33 tests) passed (`nationBuffUi1`, `nationBuffsBr15`, `topHudFix1`, `topHudFix2`, `topHudDeclutter`, `topBar1`, `charStats1`, `garageCharacterU2a`) + `npx tsc --noEmit` & `lint_applet` passed (0 errors).
NOT checked in a real browser
