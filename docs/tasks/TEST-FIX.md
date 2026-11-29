TASK TEST-FIX — Repair the legacy failing vitest tests (test-only, no gameplay change). Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/TEST-FIX.md, checklist docs/tasks/TEST-FIX.progress.md, tick items, final report docs/tasks/TEST-FIX.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: grep by symbol. Do NOT read src/ files unless a failing test needs it. Open only the failing test files. Do not enable Firebase.

SCOPE: edit TEST files only (src/**/__tests__/*). Do NOT change any file outside tests, do NOT change CURRENT_SAVE_VERSION, do NOT delete a test unless it is truly obsolete (then say why in the report).

ITEM 0 — Run npx vitest run ONCE, write the full list of failing tests (file : test name : one-line reason) into docs/tasks/TEST-FIX.progress.md. Group by reason (e.g. "asserts CURRENT_SAVE_VERSION === 14/15", "old snapshot", "old default value", other).
ITEM 1 — Version asserts: replace every hard-coded expect(CURRENT_SAVE_VERSION).toBe(<n>) with a check that does not break on the next bump (import CURRENT_SAVE_VERSION and assert it is >= the version that test cares about, or assert the migration result equals CURRENT_SAVE_VERSION). Known: priceTablePrice1a.test.tsx, vouchersA.test.tsx, battlePenaltyEconLossB.test.tsx, battleRewardsEconLossA, saveV10Migration.
ITEM 2 — Other legacy failures (shieldRegen:482, skillModsA2a:177, statusRegistryS1a:403 and the rest of the list): for each one decide whether the TEST is outdated (update the expected value to the current intended behaviour, with a one-line comment saying which task changed it) or the CODE is wrong. If you think the code is wrong, do NOT fix it: list it in the report as "possible bug" with file:line and the test name.
ITEM 3 — Re-run npx vitest run once. Goal: 0 failures. Anything still failing goes to the report with the reason.

HARD LIMITS: test-only diff (git diff --stat must show only __tests__ files + docs/tasks); test count must not drop except for tests removed as obsolete (list them).

CHECKS: npx vitest run (once at ITEM 0, once at the end), tsc --noEmit / lint_applet.

REPORT: failing before -> after; table of the groups and what was done; list of "possible bug" items; list of removed tests; confirmation that only test files changed.
