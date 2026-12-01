# TASK ADMIN-UX-3a Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/ADMIN-UX-3a.md and create docs/tasks/ADMIN-UX-3a.progress.md
- [x] ITEM 1: `src/components/admin/AdminGroup.tsx` + `src/i18n/{vi,en}.ts` (`admin.group.*` & `admin.tab.display`)
- [x] ITEM 2: Add `'display'` tab right after `'battle'` in `AdminPanel.tsx` and move `frame-fx`, `card-popup`, `card-frames`, `status-defaults`, `log-rounds` from `battle` to `display`
- [x] ITEM 3: Tab `system` wraps top `<AdminGroup id="tools">` (`cheats`, `live-battle`, `supply-give-test` from `battle`) + `<AdminGroup id="system">` wrapping existing system sections
- [x] ITEM 4: Update affected tests (`popupScale`, `cardFramesF2b2ea`, `logRounds`, `frameFxPop1`, `supplyRewardsGenA`, `admUi1`, plus any grep matches)
- [x] TESTS & CHECKS & REPORT: <= 3 tests in `src/components/__tests__/adminUx3a.test.tsx`, run specified tests + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/ADMIN-UX-3a.report.md`
