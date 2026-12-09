TASK BATCH-12 — DONE
Items done: ITEM 1 (BASE-CHIP-INFO), ITEM 2 (MAP-CARD-PIRATE-1), TESTS & DOCS.
Files changed: src/components/command/BaseInfoDialog.tsx, src/components/command/BaseLinkChip.tsx, src/components/mapStatusBadges.ts, src/components/MapView.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/batch12.test.tsx, docs/CODEMAP.md, docs/tasks/BATCH-12.{md,progress.md,report.md}.
Checks: batch12.test.tsx (3/3) + 6 related test files (battleRadioView1, cmd2, foe3b, mapUx1b, mapUx2, pirateMapAdmin1b: 25/25) + npx tsc --noEmit passed (0 errors); lint_applet passed.
Rules:
- Read-only info dialog (z-[90] inBattle, single Close button, no map jump): BaseInfoDialog in src/components/command/BaseInfoDialog.tsx; chip click handler in BaseLinkChip (src/components/command/BaseLinkChip.tsx).
- Hidden/hostile intel guard (canSeeIntel / "Chưa có tình báo", zero leaked numbers): BaseInfoDialog in src/components/command/BaseInfoDialog.tsx via getEnemyIntelLevel & buildHostileBaseIntelLines.
- Shared map marker & list card status badges (icon + words, isVisible guard): getBaseMapStatusBadges in src/components/mapStatusBadges.ts wired to SVG markers and map-list-card-* in src/components/MapView.tsx.
- Engine/save untouched: CURRENT_SAVE_VERSION stays 16; BaseSituationDialog untouched.
NOT checked in a real browser
