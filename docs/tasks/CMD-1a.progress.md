# CMD-1a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Sidebar item "Bộ chỉ huy" (`Landmark`, gated by nation switches or `economy`) + `BaseTab` `'command'` + `CommandView` shell with `COMMAND_TABS`
- [x] ITEM 5 — `BaseLinkChip` component (security band border, news text splitting on `sectorId`/`otherId`, `setActiveTab('map')` + `selectSector(id)`, disabled tooltip when hidden)
- [x] ITEM 2 — `CommandOverviewTab` ("Tổng chỉ huy", `nationFund` + monthly split, base/raid/manager/salary counts, 10 latest `worldNews` + "Xem tất cả")
- [x] ITEM 3 — `CommandBasesTab` (allied bases sorted by score desc, danger/band/fund/garrison/supply/managers/building, desktop table + phone cards)
- [x] ITEM 4 — `CommandLogTab` (full `worldNews` newest first, filter chips Tất cả / Tập kích / Xung đột / Nhiệm vụ) + i18n (`vi.ts`/`en.ts`)
- [x] TESTS & REPORT — Write `src/components/__tests__/cmd1a.test.tsx` (5 tests), run vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/CMD-1a.report.md`
