TASK MAP-FORCES-1 REPORT
Items done: ITEM 0 (audit), ITEM 1 (`mapForcesBadges.ts` + `statusDisplayPrefs.ts`), ITEM 2 (SVG orbit/besieged rings, star/flag/dot medals, shield/radar/crosshair/swords/`+N` pills, marching dashed lines, far-zoom pill hide, 500ms long-press tooltip, tap-card "Lực lượng" lines), ITEM 3 ("Lực lượng" toggle + "ⓘ" legend card auto-open once), TESTS & CHECKS.
Files changed: NEW `src/components/mapForcesBadges.ts`, NEW `src/components/MapForcesLegend.tsx`, NEW `src/components/__tests__/mapForces1.test.tsx`, `src/utils/statusDisplayPrefs.ts`, `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `docs/CODEMAP.md`, `docs/tasks/MAP-FORCES-1.{md,progress.md,report.md}`.
Test results: 6 map test files passed (28/28 tests: `mapForces1.test.tsx`, `mapBox2.test.tsx`, `mapUx1a.test.tsx`, `mapUx1b.test.tsx`, `mapUx2.test.tsx`, `frontlineIntegrationF1b.test.tsx`); `npx tsc --noEmit` & build passed. Pre-existing `mapM1.test.tsx` (desktop "4v4" vs "Ta 8 · Địch ~0") & `pirateMapAdmin1b.test.tsx` ("6v6" vs "(Ta 6 · Địch 6)") fail due to prior MUSTER-1a button label format, unrelated to this task.
ITEM 0 findings that changed the plan:
- `Fleet` has no explicit `RegularForceKind`; derived `commander` (`orderedBy === 'commander' || admiralId`), `national` (other allied `Fleet`), and `base` (`BaseLifeState.support` / non-commander `BaseGearTransfer`) without engine/save changes.
- `map-info-btn` on phone header is locked to page subtitle tests, so `"Lực lượng"` toggle + separate legend `"ⓘ"` (`map-forces-legend-btn`) were added alongside it; prefs use dedicated key `dreamAce.mapForces.v1`.
- 6 active non-zero force items capped at 3 visible in priority order leaves `hidden = 3` (whereas test prompt noted 2).
What was NOT done: Git branch/commit was skipped because the workspace has no `.git` repository; `pirateMapAdmin1b.test.tsx` / `mapM1.test.tsx` pre-existing MUSTER-1a label assertions were left untouched.
NOT checked in a real browser.
