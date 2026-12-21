# TASK CV-MID-a Progress
- [x] STEP A — Save prompt verbatim and create progress checklist
- [x] STEP 0 — Read-only check: chi viện unit-build helper, 3 round-wrap sites, garrison loss counting by unit ID, BR-10 force commit interaction
- [x] ITEM 0 — Home reserve (`keepPct` default 30, `keepMinPct` 5..`keepMaxPct` 90, dynamic daily `life.chiVienKeepPct`, patrol group minimum, `send = ready - keep`)
- [x] ITEM 1 — Roll (`lateChancePct` 50, `lateMinRound` 2, `lateMaxRound` 5, `enemyChiVien` true, `BattleChiVienEntry.side`/`arriveRound`, enemy mirror on hostile-base assaults)
- [x] ITEM 2 — Pending (`buildChiVienUnits`, `BattleState.pendingChiVien`, reserve GEAR for late arrivals)
- [x] ITEM 3 — Arrival (`applyChiVienArrivals` at all 3 round-wrap sites before `sortTurnOrder`, ceiling trim + log, `log.chiVienArrived`, `BattleState.chiVienBanner`, battle end before arrival = no loss)
- [x] ITEM 4 — After battle (late arrival losses by `sourceId`, enemy sender `life.garrison` losses)
- [x] ITEM 5 — Admin chi viện block (`BaseLifeAdminBlocks.tsx` live examples + `enemyChiVien` switch + i18n vi/en)
- [x] TESTS & CHECKS — 5 tests in `src/engine/__tests__/cvMid1.test.ts`, related tests, `npx tsc --noEmit`, CODEMAP, report
