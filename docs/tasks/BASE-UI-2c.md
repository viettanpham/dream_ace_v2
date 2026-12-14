TASK BASE-UI-2c — Base Tổng quan: drawn location mini map in the "Vị trí" card. Model: Hydrogen.
If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/BASE-UI-2c.md, checklist docs/tasks/BASE-UI-2c.progress.md, tick items as done, final docs/tasks/BASE-UI-2c.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: read docs/CODEMAP.md first; find code by grep on symbols; open only matching files, and for files over 300 lines only the relevant range; run only the related test file; no full vitest, no production build; do not enable Firebase.

RULES: UI only, no engine/data/save change (CURRENT_SAVE_VERSION stays 16). Do not touch src/utils/battleVfx.ts, src/components/BattleVfxOverlay.tsx. New strings in vi.ts AND en.ts. Player wording "chỉ huy" / "phe ta". Never use color alone as a code: every state is written in words. Commits: NO "Claude" / Co-Authored-By lines, new branch only.

STEP 0 (read-only, max 8 lines): report where locationCardEl lives in src/components/base/BaseOverviewTab.tsx, how neighbours are found (neighbours() / lanes), where sector.mapPos {x,y} is defined, and how BaseLinkChip opens BaseInfoDialog and its [Xem trên bản đồ] button (BaseInfoDialog handleViewOnMap).

ITEM 1 — Replace the chip row in the "Vị trí" card with a drawn mini map (inline SVG, viewBox width fixed, scales to the card width; works on desktop AND phone, no horizontal scroll):
- This base in the middle, as a box with its name and the line "Căn cứ này · Ta" (or "· Địch" / "· Trung lập" by its real owner).
- Its direct neighbours (up to 6, nearest first) around it, placed by the direction of their sector.mapPos relative to this base; if mapPos is missing use fixed slots. If there are more than 6, add a line "và N căn cứ khác" under the map.
- A line (lane) from the centre box to each neighbour. A lane to a neighbour that is currently fighting is DASHED.
- Each neighbour box shows name and one text line: "Ta · N chặng" / "Địch · N chặng" / "Trung lập · N chặng", plus " · đang giao tranh" when fighting. Same wording rules as the current chips.
- Tap/click a neighbour box = open the existing BaseInfoDialog for it (same code path as BaseLinkChip; keep its [Xem trên bản đồ] and [Đóng]). Tap targets at least 44px high on phone.
- Under the map: hint "Bấm vào một căn cứ để xem thông tin" and the existing button [Xem trên bản đồ] (this base), unchanged behaviour.
- Boxes never overlap each other or their lines' labels; box width fits the longest text (shorten names with ellipsis if needed).

TESTS: write at most 5 small tests in total (centre box shows "Căn cứ này"; one box per neighbour with the right state text; fighting neighbour has "đang giao tranh" and a dashed lane; click on a neighbour opens BaseInfoDialog; more than 6 neighbours shows "và N căn cứ khác"); do not add more, do not refactor existing tests.
CHECKS: related test files only with --reporter=dot + tsc --noEmit; print at most 15 lines.
REPORT (max 12 lines): items done, files changed, one line of test result, ending with "NOT checked in a real browser".
