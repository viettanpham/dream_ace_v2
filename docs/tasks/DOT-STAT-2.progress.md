# TASK DOT-STAT-2 Progress

- [x] STEP A: Save prompt verbatim & create checklist
- [x] ITEM 1: Applier on the tick event (`dotSourceId?: string` on `BattleEvent`, set from `status.sourceId` on burn & registry DoT ticks, ensure `sourceId` set on burn/DoT applications)
- [x] ITEM 2: Stats (`battleStats.ts` credit `dotSourceId` unit when known & `!== targetId`, fallback to `dotDamageUnattributed` if dead/unknown/self)
- [x] ITEM 3: Show the leftover (`BattleStatsModal.tsx` team summary `stats.dotUnknownSource` when `dotDamageUnattributed > 0`, `vi.ts`/`en.ts`)
- [x] TESTS: Write at most 3 small tests (burn tick attribution, registry DoT attribution, dead/unknown applier fallback + modal line)
- [x] CHECKS & REPORT: Run related vitest files (`--reporter=dot`) + `npx tsc --noEmit`, update CODEMAP, write & print `docs/tasks/DOT-STAT-2.report.md`
