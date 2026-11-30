TASK F2b-2c — Radar LARGE class (21-50 per side): blips + lane summary. Model: Hydrogen (NEON only if this fails once). If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/F2b-2c.md, checklist docs/tasks/F2b-2c.progress.md, tick items, final report docs/tasks/F2b-2c.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol; open only the line ranges named; add one CODEMAP line per file opened. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged. New strings vi.ts AND en.ts.
CHECKS: only related test files with --reporter=dot + tsc --noEmit; print at most 15 lines; no full vitest, no build.
REPORT (max 12 lines): items done + files changed; one test line; NOT checked in a real browser.
TESTS: write at most the number of tests listed; do not add tests beyond these; do not refactor existing tests.

OPEN ONLY: src/utils/radarSizeLayout.ts, BattleRadarView.tsx getPolygonPoints/getDiamondPoints/getFortressPoints (export them), computeUnitPositions, the lane header render, the marker map render (grep RadarUnitMarker usage). NEW file src/components/RadarBlip.tsx.

SCOPE: radar when data-size-class = large. Small and medium unchanged.

ITEM 1 — Layout: desktop lane = 2 sub-columns x ceil(n/2) rows; phone lane = 2 sub-rows x ceil(n/2); slots fill the lane body evenly; r = clamp(min(slotW, slotH) / 2 - 3, 6, 12). Order formationCol then id. Dead ships KEEP their slot as a grey X at 50% opacity (no tap) so nothing jumps.
ITEM 2 — RadarBlip (memo, primitive props, no foreignObject): class shape, fill by HP% (>= 50 green, 25-50 amber, < 25 red), 2px blue outline when shield > 0, 2px orange outline for the actor (static with reduced motion), white dashed ring when selected, red corner brackets when targeted; player ship always shows its 1-line name tag; <title> = name · HP x/y · Khiên x/y. Tap = select (sidebar panel as today).
ITEM 3 — Lane header (large): desktop 2 lines (lane name; "12/17" + two 3px bars total HP % and total shield %), phone one line "Tiền tuyến · 12/17 · HP 64% · Khiên 31%".

HARD LIMITS: small/medium unchanged; radar size and viewBox unchanged; no horizontal overflow; nothing at x<8.

TESTS (max 4) with a 50v50 fixture: (1) 100 blips rendered, 0 RadarUnitMarker; (2) 17 in a lane -> r 12, all inside; (3) dead keeps slot; (4) header text "12/17".
