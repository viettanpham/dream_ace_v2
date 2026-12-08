TASK REF-D — BattleScreen split (MOVE-ONLY, no behaviour change). Hydrogen.

STEP A — RESUME PROTOCOL
Read docs/tasks/REF-D.md, docs/tasks/REF-D.progress.md, docs/tasks/REF-D.report.md if they exist. If .report.md exists, print it and stop. If .progress.md exists, continue from the first unfinished PART. Otherwise create docs/tasks/REF-D.md with this task text, and keep .progress.md updated after every PART.

TOKEN SAVING: do not read whole files. Use grep -n and read only line ranges you move. Do not paste moved code into chat.

RULES
- Move-only. No renames of data-testid, no new wrapper elements, no changed sibling order, no changed class names, no logic edits.
- New components take props only (one typed ctx object per file is allowed). Do not import from BattleScreen.tsx (no circular import).
- Keep every state/ref/effect in BattleScreen.tsx. Only JSX and pure helpers move.
- BattleScreen.tsx must still export everything it exported before.
- Do not touch src/engine/*, statusDisplayPrefs.ts, cloudSave.ts.

STEP 0 (read-only)
0.1 wc -l src/components/BattleScreen.tsx (expect ~4230).
0.2 grep -n "renderPlayerStatusBar\|getTeamAccentVar\|renderSidebarSelectedUnit" and find the final return( ... ) block with the bottom modals/sheets (~:3992-4230).
0.3 Run the test files that import BattleScreen (grep -l BattleScreen src/**/*.test.* ) with --reporter=dot and record the BASELINE failures. Known baseline failures: engine #13, #21, battleSizeF2b1 #3. Write the baseline into REF-D.progress.md.

PART A — REF-BattleScreen-1
Move renderPlayerStatusBar (and getTeamAccentVar only if it is used by nothing else in the file) to src/components/BattlePlayerStatusBar.tsx. BattleScreen calls <BattlePlayerStatusBar ... /> or a thin wrapper at the same place. Run the related tests + npx tsc --noEmit.

PART B — REF-BattleScreen-2
Move renderSidebarSelectedUnit to src/components/BattleSidebarUnitPanel.tsx, same rules. Run the related tests + tsc.

PART C — REF-BattleScreen-5
Move the bottom modals/sheets JSX to src/components/BattleOverlays.tsx. Keep their order in the render tree exactly. Run the related tests + tsc.

TESTS: add none. Existing tests must give the same pass/fail as BASELINE.

CHECKS: all test files importing BattleScreen with --reporter=dot, then npx tsc --noEmit. Any NEW failure compared with BASELINE = revert that PART and report it.

REPORT (≤12 lines) to docs/tasks/REF-D.report.md and print: line count of BattleScreen.tsx before/after, the 3 new files + line counts, tests pass/fail vs BASELINE, tsc result, any part skipped and why. End with "NOT checked in a real browser".
