# TASK AUTO-BUILD-1d Progress

- [x] STEP A — saved verbatim prompt to `docs/tasks/AUTO-BUILD-1d.md` and checked `docs/CODEMAP.md`.
- [x] STEP 0 — read-only audit:
  - Active nation policies: `getActivePolicyEntriesForSide(pilot, side, nationCfg)` in `src/engine/nationPolicies.ts:308` (`entry.def.id === 'phong_thu_chieu_sau'`).
  - Siege HP percent: `getBaseSiege(...)` + `getSiegePct(siege).hpPct` in `src/engine/baseSiege.ts:443,970`.
  - Month starts: `daysPerMonth` (default 30, `worldTimeCfg?.daysPerMonth ?? 30`), month boundaries at `k * daysPerMonth` (`baseLife.ts:2223`, `worldClock.ts:164-175`).
  - Import graph: `baseGovernment.ts` imports `nationPolicies.ts` and `baseSiege.ts` (neither imports `baseGovernment.ts` or `baseLife.ts`) — strictly acyclic.

- [x] ITEM 1 — `autoBuild.policy` config + sanitizer + `life.gov` policy/manual/emergency fields + `sanitizeBaseLifeGov`
- [x] ITEM 2 — `getEffectivePolicy` + emergency cooldown + `phong_thu_chieu_sau` + policy-driven `pickNextBuild` & `runBaseGovernment`
- [x] ITEM 3 — Commander override (`setBasePolicy`, `setBaseAutoBuild` with `manual.untilDay`, legacy `gov.autoBuild` migration, emergency override rules)
- [x] ITEM 4 — `getGovernmentStatus` extended fields + transition base log lines (`worldNewsFormat.ts` + `vi.ts`/`en.ts`)
- [x] TESTS & CHECKS — 5 tests + related test files (`--reporter=dot`) + `npx tsc --noEmit` + CODEMAP + `.report.md`
