TASK F2b-2b — Radar MEDIUM class (9-20 per side): compact ring tokens. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/F2b-2b.md, checklist docs/tasks/F2b-2b.progress.md, tick items, final report docs/tasks/F2b-2b.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol; open only the line ranges named; add one CODEMAP line per file opened. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged. New strings vi.ts AND en.ts.
CHECKS: only related test files with --reporter=dot + tsc --noEmit; print at most 15 lines; no full vitest, no build.
REPORT (max 12 lines): items done + files changed; one test line; NOT checked in a real browser.
TESTS: write at most the number of tests listed; do not add tests beyond these; do not refactor existing tests.

OPEN ONLY: src/utils/radarSizeLayout.ts (F2b-2a), BattleRadarView.tsx computeLaneTokenRadius / computeUnitPositions / RadarUnitMarker (grep, ranges), the floating label queue (grep), src/utils/battleDisplay.ts computeUnitRingArcs.

SCOPE: radar when data-size-class = medium. Small class unchanged.

ITEM 1 — Token: split HP + shield ring only (no SP ring, no mini chip row); name plate only for the player ship, the current actor and the selected unit (drawn above neighbours); two 6px dots at ring top-right: green if any buff, red if any debuff. Radius: desktop one column r = clamp(floor((usable / n - 10) / 2), 17, 30); phone r = clamp(floor(((lane.w - 72) / n - 8) / 2), 14, 22). Even spacing inside the lane, nothing outside it.
ITEM 2 — Hit area = the unit's slot rect (min 28px, no overlap with neighbours) instead of the 44px square; floating labels only for player, selected, current actor and the actor's targets.

HARD LIMITS: small class renders as before (test); no change to status board, card view, sidebar; no horizontal overflow; nothing at x<8.

TESTS (max 4) with a fixture of 20 units per side built directly: (1) no SP ring and no chip row in medium; (2) name only on player/actor/selected; (3) 7 in a desktop lane -> r 19, all inside the lane; (4) small fixture (8v8) unchanged.
