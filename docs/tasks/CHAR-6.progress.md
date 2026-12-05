# CHAR-6 Progress Checklist

- [x] STEP A: Save prompt verbatim to `docs/tasks/CHAR-6.md` and create `docs/tasks/CHAR-6.progress.md`
- [x] ITEM 1: Create `src/components/admin/ContentSourceAdminBlock.tsx`, add collapsed `AdminSection` (`id="contentSource"`) in `AdminPanel.tsx` under System ("Hệ thống"), register search meta & i18n keys, wire reload signal to `usePilotLibrary`/`LibraryView`
- [x] TESTS & CHECKS: Write up to 3 small tests (`src/components/__tests__/contentSourceAdmin.test.tsx`), run `--reporter=dot` + `npx tsc --noEmit`
- [x] REPORT: Update `docs/CODEMAP.md`, write `docs/tasks/CHAR-6.report.md` (max 8 lines) and print it
