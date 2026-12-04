# NAT-2 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Add `PilotManagersState` types to `src/types/game.ts`, sanitizer in `src/engine/managers.ts` & `src/engine/migration.ts`, seat count & `getBaseManagers()`
- [x] ITEM 2 — Implement HR candidate refresh, transfer arrival in `baseLife.ts`, and store actions (`hireManager`, `assignManager`, `recallManager`, `dismissManager`, `setManagerLock`, `setManagersAuto`)
- [x] ITEM 3 — Implement monthly salary payroll, unpaid departure, non-allied recall, greedy auto-assign & `getManagerFit()`, wire into `baseEconomy.ts`/`mapWorld.ts` + news formatting + `vi`/`en` i18n
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat2.test.ts` (5 tests), run targeted `vitest` + `npx tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-2.report.md`
