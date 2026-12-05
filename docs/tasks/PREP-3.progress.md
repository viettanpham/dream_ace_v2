# PREP-3 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Enemy statuses always shown in `PrestageDialog.tsx` (`buildPrestageSummary(units, 'enemy', true)`, rose buff / emerald debuff chips in small list + grouped rows, remove `(ẩn)`)
- [x] ITEM 2 — `getBattleEnemyIntel` in `src/engine/enemyFaction.ts`, `countEnemySupplyUses` in `src/engine/prestage.ts`, `enemyBagHintLevel`/`enemyBagCountLevel` in `PrestageConfig` & `sanitizePrestageConfig` + 2 Admin number fields w/ live Vietnamese example
- [x] ITEM 3 — Enemy bag strip in `PrestageDialog.tsx` (`Tình báo cấp N` chip, countLevel/hintLevel/no-intel messages, never show item types, `vi.ts`/`en.ts` strings)
- [x] TESTS & REPORT — Write `src/components/__tests__/prep3.test.tsx` (4 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/PREP-3.report.md`
