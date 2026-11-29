TASK F2b-2f — Combat log round windowing for long battles. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/F2b-2f.md, checklist docs/tasks/F2b-2f.progress.md, tick items, final report docs/tasks/F2b-2f.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol; open only the line ranges named; add one CODEMAP line per file opened. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged. New strings vi.ts AND en.ts.
OPEN ONLY: src/components/CombatLogList.tsx (about 1009 lines): round grouping (grep DEFAULT_EXPANDED_RECENT_ROUNDS ~56), the list render, expand/collapse all, the jump pill (grep, near the end of the file).
SCOPE: log list only; no change to the log modal/drawer frame or log text.
ITEM 1 — Render only the newest 40 round groups; above them one row "Hiện thêm 40 vòng cũ hơn (N)" that adds 40 more each tap. Below 40 rounds nothing changes (same DOM).
ITEM 2 — Keep Dòng/Mở rộng, popup, newest-first, 3 newest rounds open, jump pill, expand/collapse all (applies to rendered groups only); the window resets to 40 when the battle restarts.
HARD LIMITS: battles with <= 40 rounds render exactly as today; no nested scroll added; no horizontal overflow.
TESTS: write at most 3 tests; do not add tests beyond these; do not refactor existing tests. (1) 200 rounds -> 40 groups + the "show more" row; (2) tap -> 80; (3) 30 rounds -> no row, same group count as before.
CHECKS: only related test files with --reporter=dot + tsc --noEmit; print at most 15 lines; no full vitest, no build.
REPORT (max 12 lines): items done + files changed; one test line; NOT checked in a real browser.
