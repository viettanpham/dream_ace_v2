# FOE-2 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Tổng quan: VSS & enemy leader cards (side-by-side / phone stacked, crimson accent, live fog via `getEnemyLeaderIntel` + `describeIntel`)
- [x] ITEM 2 — Tab "Tình báo": `CommandIntelTab.tsx` + `COMMAND_TABS` registration (faction name, leader card, history when intel >= 1, hostile bases with intel >= 1, manager by fog + scouted days remaining)
- [x] ITEM 3 — Map briefing: allied manager/deputy line & hostile manager line by live fog near `map-briefing-intel-line` / `map-intel-block`
- [x] ITEM 4 & TESTS & REPORT — Verify live intel rule (no memory/saved field), write `src/components/__tests__/foe2.test.tsx` (4 tests), run vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/FOE-2.report.md`
