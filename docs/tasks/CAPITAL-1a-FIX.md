TASK CAPITAL-1a-FIX — Fix old tests that break because new worlds now create a scaled capital (MK-14, tier 5, cap 380, reserve 280, garrison cap 1.200.000, pop cap 1e11). Tests only. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/CAPITAL-1a-FIX.md, checklist docs/tasks/CAPITAL-1a-FIX.progress.md, tick items one by one, final report docs/tasks/CAPITAL-1a-FIX.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; find code by grep on the symbols named here; open only the files named here, and for files over 300 lines only the matching line ranges; one batch at a time; after each batch run only that batch with --reporter=dot. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16. Change ONLY test files (and one tiny shared test helper if needed). Do NOT change engine, UI or config defaults. Do not delete a test or weaken what it checks: keep each test's intent. Preferred fix: make the old fixture opt out of capital scaling (capitalScale.enabled false in the base life config used by that test, or capitalScaled false on the capital life, via ONE shared helper in the test utils, e.g. withoutCapitalScale) so old numbers (MK-1 cap 120 / reserve 20 etc.) stay valid; update an expected number only when the test is really about capital scaling. If a failure looks like a REAL engine bug and not a stale expectation, do not fix it: list file + test name + reason in the report (max 5 lines) and move on.
CHECKS: run only the batches below with --reporter=dot + npx tsc --noEmit; print at most 15 lines per batch; on failure re-run only the failing file. NO full vitest run, NO production build.
REPORT (<= 12 lines): per batch: tests failing -> now passing; files changed; engine suspects (if any); last line "NOT checked in a real browser".
BATCHES (src/engine/__tests__ unless a path is given):
 B1 fleetsBr18a.test.ts, fleetCommandBr18b.test.ts, travelBr19.test.ts, forceCommitBr10.test.ts, forceFix1.test.ts, gearRecoveryBr11.test.tsx
 B2 baseTypesBr3a.test.ts, baseBuffsBr5.test.ts, baseCaptureBr7.test.ts, autoMissionsBr12.test.ts, bfunda.test.ts, br2.test.ts, br9.test.ts
 B3 life2.test.ts, life3.test.ts, life4.test.ts, life8a.test.ts, popFix1.test.ts, popFix1b.test.ts, nationInit1.test.ts
 B4 nat3a.test.ts, nat3b.test.ts, nat3c.test.ts, foe1a.test.ts, foe1b.test.ts, foe3a.test.ts
 B5 (src/components/__tests__) baseScreenV2Br24.test.tsx, baseUi2b.test.tsx, batch4.test.tsx, commandFleetTabBr21.test.tsx, foe2.test.tsx, guardianBattleUiBr17.test.tsx, libraryAdmiralsBr22.test.tsx
STEP 0 (read-only, max 8 lines): read src/engine/capitalScale.ts and the CAPITAL-1a report, then run B1 once and list which tests fail and why.
ITEM 1 — B1 then fix. ITEM 2 — B2. ITEM 3 — B3. ITEM 4 — B4. ITEM 5 — B5. After each item run only that batch, tick, next.
TESTS: no new tests. Do not refactor passing tests.
HARD LIMITS: no engine change; no UI change; no test deleted; save version 16.
