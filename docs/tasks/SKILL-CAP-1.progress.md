# SKILL-CAP-1 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Remove hard cap of 20 (`MAX_SKILL_MAX_LEVEL = 999999999`, `sanitizeSkillMaxLevel`, `migration.ts` clamp, `AdminPanel.tsx` field & live example, i18n if needed)
- [x] ITEM 2 — Audit every consumer (`balance.ts`, `SkillView.tsx`, `FluxTransferPicker.tsx`, `combat.ts`, `SkillEditorAdminBlock.tsx`, `CardTiersMedalsAdminBlock.tsx`) and fix any loops/tables/lists breaking with large caps
- [x] TESTS & REPORT — Write `src/engine/__tests__/skillcap1.test.ts` (3 tests), check `adminMaxLevel.test.tsx`, run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/SKILL-CAP-1.report.md`
