TASK UI-FIX-2 (Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-FIX-2.md (copy of this task) and UI-FIX-2.progress.md first, update after every ITEM, write UI-FIX-2.report.md at the end.
RULES: same as docs/tasks/UI-FRAME-1.md. These are leftovers of UI-FRAME-1; verify each with real element sizes in mind, not only class names.

ITEM 1 - Phone map (390x800): "Qua tháng" and "Xuất kích" (map-phone-action-bar) must be fully visible above the tab bar without scrolling. Today they sit at y=832. Use the same compact toolbar as desktop (no large title card), shrink the map to the remaining height, and move the legend under a "Chú giải" toggle, closed by default.
ITEM 2 - Map fit (all sizes): the fit must include node radius AND label width plus padding, computed from the real container size (recompute on resize). Today "Trạm Tiếp Sóng Aegis" is cut on the left at 1440x900 and 1180x820, and at 820x1180 the nodes fall below the first screen. All visible bases and their names must be inside the first view, filling most of it.
ITEM 3 - Titles of Skill and Chợ are never cut with "..." (shorter titles: "Kỹ năng", "Chợ").
ITEM 4 - Phone top bar clock: show a readable date with the year (e.g. "02/04/2150 · 18:31"), not "N2 T1".
ITEM 5 - World news in Bộ chỉ huy shows empty "[] Khởi động chiến dịch": never print empty brackets.
ITEM 6 - Map income chip is cut ("WP/t"): wrap or shorten, never cut.

TESTS: only tests broken or directly covering these items. CHECKS: npx tsc --noEmit; run touched test files only.
REPORT: per ITEM DONE / NOT DONE, files changed, what was NOT checked in a browser.
