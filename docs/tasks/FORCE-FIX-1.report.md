TASK FORCE-FIX-1 — Complete
Items done: STEP A, ITEM 1 (fixed-size battle rule), ITEM 2 (fixedSizeAllyPct=150 config + Admin), ITEM 3 (getForceCommitView/PrestageDialog parity), ITEM 4 (VSS / enemy faction layer label), TESTS (5), CHECKS, CODEMAP.
Files changed: src/types/game.ts, src/engine/forceCommit.ts, src/engine/combatInit.ts, src/components/admin/BattleSizeAdminBlock.tsx, src/components/PrestageDialog.tsx, src/components/ForceCommitPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/forceCommitUiBr13.test.tsx, src/engine/__tests__/forceFix1.test.ts, docs/CODEMAP.md.
Tests & typecheck: 5 test files passed (27/27 tests: forceFix1, forceCommitBr10, forceCommitUiBr13, prestageDialog, prestageHeaderCancelPrep2); npx tsc --noEmit passed (0 errors).
Rule locations:
- Fixed-size ally cap & battle planning: src/engine/forceCommit.ts (computeFixedSizeAllyCap, isFixedSizeBattle, resolveCommittingBasesBySide, planBattleForceCommit) + src/engine/combatInit.ts (createInitialBattleState).
- Config & Admin UI: src/types/game.ts (ForceCommitConfig.fixedSizeAllyPct, BattleState.sizeOverride), src/engine/forceCommit.ts (DEFAULT_FORCE_COMMIT_CONFIG, sanitizeForceCommitConfig), src/components/admin/BattleSizeAdminBlock.tsx (BattleSizeAdminBlock).
- Preview parity: src/engine/forceCommit.ts (getForceCommitView), src/components/PrestageDialog.tsx (PrestageDialog), src/components/ForceCommitPanel.tsx (ForceCommitPanel).
- Layer labels: src/i18n/vi.ts & src/i18n/en.ts (forceCommit.layer.admin = "VSS", forceCommit.layer.enemyFallback), src/components/ForceCommitPanel.tsx (layerLabel).
NOT checked in a real browser
