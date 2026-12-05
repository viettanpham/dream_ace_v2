# TASK DOT-STAT-1 Progress

- [x] STEP A: Save prompt verbatim & create checklist
- [x] ITEM 0: Audit burn & registry DoT tick log events (actor, target, source/applier id, flags)
  - Burn tick (`combat.ts:2877-2888`): `actorId=actor.id`, `targetId=actor.id` (victim), no source/applier id, `flags: { isBurn: true, kill }`.
  - Registry DoT HP tick (`statusEngine.ts:717-728`): `actorId=actor.id`, `targetId=actor.id`, no source/applier id (`st.sourceId` not emitted), `flags: { kill }`.
  - Registry DoT SP/Shield drains (`statusEngine.ts:634-697`): no `BattleEvent` emitted (popups + logs only).
  - Applier known on runtime tick events: NO (burn: no, registry DoT: no); only events carrying `actorId !== targetId` identify an applier.
- [x] ITEM 1: Numbers (`dotDamage` on `UnitBattleStats`/`TeamBattleStats`, `dotDamageUnattributed` on `TeamBattleStats`)
- [x] ITEM 2: Display (`BattleStatsModal.tsx` second line under `damageDealt` when `dotDamage > 0`, `vi.ts`/`en.ts`)
- [x] TESTS: Write at most 4 small tests covering burn attribution, invariant/sums, unknown applier fallback, and modal display
- [x] CHECKS & REPORT: Run related vitest files (`--reporter=dot`) + `npx tsc --noEmit`, update CODEMAP, write & print `docs/tasks/DOT-STAT-1.report.md`
