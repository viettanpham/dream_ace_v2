TASK TEST-SWEEP-1 — Fix old failing tests (tests only). Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/TEST-SWEEP-1.md, checklist docs/tasks/TEST-SWEEP-1.progress.md (one line per ITEM), tick items, final report docs/tasks/TEST-SWEEP-1.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol; open only the test files named, one at a time; do not enable Firebase. CHANGE NO NON-TEST SOURCE FILE. Total time budget under 40 minutes.
RULE FOR EVERY ITEM: run ONLY that one test file with --reporter=dot. Decide for each failing assert: (a) the test is stale (UI/engine changed on purpose, e.g. BottomSheet now renders through a portal into document.body, defaults changed, label text changed) -> update the test to the new correct behaviour, never delete the assert and never loosen it into something that checks nothing; (b) the game code looks WRONG (a real bug) -> do NOT touch it, list file:line + one sentence in the report. If one item takes longer than 8 minutes, skip it and list it.
ITEM 1 — src/engine/__tests__/suppliesBattleCs2.test.tsx ~line 306: FieldSuppliesSheet renders inside BottomSheet (createPortal into document.body), so container.textContent is empty. Read from document.body instead (same fix style as the 17 files LOOP-SIEGE re-pointed).
ITEM 2 — src/components/__tests__/battleG3c.test.tsx ~line 580 (combat-log-docked-cap).
ITEM 3 — src/components/__tests__/battleFxFix.test.tsx and src/components/__tests__/battleFxFix2.test.tsx (the prestage-related asserts near lines 226 and 319; grep "prestage" in them).
ITEM 4 — src/engine/__tests__/engine.test.ts near lines 996, 1070, 1600, 1802.
ITEM 5 — src/engine/__tests__/shieldRegen.test.ts ~line 481.
ITEM 6 — src/data/__tests__/iconCatalog.test.ts ~line 170.
ITEM 7 — src/components/__tests__/cardPopupZoneIconsPop2.test.tsx ~line 199.
(The line numbers are from older reports and may have moved: find the failing assert by running the file.)
CHECKS: each file above with --reporter=dot, then tsc --noEmit. No full vitest, no build. Print at most 15 lines per run.
REPORT (max 12 lines): per ITEM one line = fixed / skipped / real bug (file:line + reason); final line "tsc PASS/FAIL"; last line "NOT checked in a real browser".
