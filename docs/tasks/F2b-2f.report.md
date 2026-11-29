# TASK F2b-2f Report
- Done: ITEM 1 — `CombatLogList` renders only the newest `DEFAULT_ROUND_WINDOW_SIZE` (40) round groups when >40 rounds exist, with one row above (`combat-log-show-more-rounds`: `"Hiện thêm 40 vòng cũ hơn (N)"` / `"Show 40 older rounds (N)"`) adding 40 per tap; `<= 40` rounds render the exact existing DOM.
- Done: ITEM 2 — Preserved Dòng/Mở rộng (`inlineFlow`), popup mode, newest-first order, 3 newest rounds open, jump pill, and expand/collapse all on rendered groups only; window resets to 40 when the battle restarts.
- Files changed: `src/components/CombatLogList.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/combatLogWindowF2b2f.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/F2b-2f.md`, `docs/tasks/F2b-2f.progress.md`, `docs/tasks/F2b-2f.report.md`.
- Tests: 7 passed (7 files), 40 passed (40 tests) via `npx vitest run --reporter=dot` (`combatLogWindowF2b2f`, `combatLogG4a2d`, `battleFixes`, `battlePolishRound2`, `st1Ui`, `battleG3d`, `battleLayoutG4aL1`) + `npx tsc --noEmit` (0 errors).
- Browser check: NOT checked in a real browser.
