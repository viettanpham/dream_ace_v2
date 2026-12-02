# TASK THREAT-1a Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/THREAT-1a.md and create docs/tasks/THREAT-1a.progress.md
- [x] ITEM 1: Add `enemyCount` and `enemyGear` targets to `EventModifierTarget`, `EVENT_MODIFIER_TARGETS`, `DEFAULT_EVENT_CAPS`, `sanitizeEventModifier`, and labels (`vi`/`en`)
- [x] ITEM 2: Add `AdminConfig.threat` types, defaults, and `sanitizeThreatConfig` in `migration.ts`
- [x] ITEM 3: Add `sys_enemy_reinforce` to `SYS_EVENT_TEMPLATES` and one-time old-save migration in `migration.ts`
- [x] ITEM 4: Create `src/engine/threat.ts` pure helpers (`countCapturedBases`, `resolveAlertTier`, `buildAlertEvent`, `applyEnemyCountBonus`, `applyEnemyGearBonus`) and export `getSectorFaction` from `frontline.ts` if needed
- [x] TESTS & CHECKS & REPORT: <= 5 tests in `src/engine/__tests__/threat1a.test.ts`, run threat1a + existing events tests + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/THREAT-1a.report.md`
