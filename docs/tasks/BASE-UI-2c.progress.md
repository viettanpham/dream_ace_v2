# TASK BASE-UI-2c Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/BASE-UI-2c.md & create checklist
- [x] STEP 0: Locate symbols (`BaseOverviewTab.tsx:346` `locationCardEl`, `frontline.ts:53` `neighbours()`, `types/game.ts:889` `mapPos`, `BaseLinkChip.tsx:34` -> `BaseInfoDialog.tsx:282` `handleViewOnMap`)
- [x] ITEM 1: Replace chip row in "Vị trí" card with inline SVG drawn location mini map + BaseInfoDialog click + i18n (`vi.ts` & `en.ts`)
- [x] TESTS & CHECKS: <=5 tests + related test files (`--reporter=dot`) + `npx tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write `docs/tasks/BASE-UI-2c.report.md`
