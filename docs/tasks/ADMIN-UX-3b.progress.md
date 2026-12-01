# TASK ADMIN-UX-3b Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/ADMIN-UX-3b.md and create docs/tasks/ADMIN-UX-3b.progress.md
- [x] ITEM 1: Tab `battle` — keep toolbar on top, wrap sections in 4 `<AdminGroup>`s (`battle-rules`, `battle-resources`, `battle-rewards`, `battle-npc`) in specified order
- [x] ITEM 2: Tabs `shop`, `skills`, `campaign` — wrap sections in `<AdminGroup>`s in specified order (`pilot`, `items`, `starter`, `formation`, `display`, `system` unchanged)
- [x] ITEM 3: Update `ADMIN_SECTION_META` order in `src/components/admin/adminSectionMeta.ts` to match layout order
- [x] TESTS & CHECKS & REPORT: write <= 2 tests in `src/components/__tests__/adminUx3b.test.tsx`, run specified tests + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/ADMIN-UX-3b.report.md`
