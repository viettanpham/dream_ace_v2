# TASK TESTFIX-2 Report
- Totals before -> after (36 files): **20 passed / 16 failed** (137/23+2suite) -> **33 passed / 3 failed** (160/1+2suite); `npx tsc --noEmit`: PASS (0 errors).
- Per-group after: Group 1 **9 passed / 0 failed** (48/0); Group 2 **7 passed / 2 failed** (38/1+1suite); Group 3 **9 passed / 1 failed** (42/0+1suite); Group 4 **8 passed / 0 failed** (32/0).
- Regressions fixed (CAPITAL-1a / FLEET-HIRE-1, unverified vs `83c7366` — no `.git`): `life2.test.ts` #2 (`withoutCapitalScaleConfig` + `resetCampaign`), `popFix1b.test.ts` (d) (`withoutCapitalScaleConfig`).
- Pre-existing stale fixtures/expectations fixed: `baseTypesBr3a` (a), `bfunda` 3, `life2` #1/#3, `life4` 5, `life8a` 1–3, `popFix1` (d), `popFix1b` (a)/(d), `nat3a` 3, `nat3b` 1–2, `foe1a` 1/2/4, `foe1b` 3/4, `batch4` 3, `foe2` 1/3.
- Open ENGINE suspects (untouched):
  1) `src/engine/__tests__/life3.test.ts` — `src/engine/baseClashes.ts` `registerChiVienAutoPowerProvider` (`combatInit -> chiVien -> baseClashes` circular import TDZ `ReferenceError`).
  2) `src/engine/__tests__/nat3c.test.ts` — `src/engine/baseClashes.ts` `registerChiVienAutoPowerProvider` (same circular import TDZ `ReferenceError`).
  3) `src/engine/__tests__/br9.test.ts` `(d)` — `src/engine/nationConfig.ts` `sanitizeNationConfig` keeps legacy `securityDeltaPerUpdate: -2` on `tang_cuong_tuan_tra` instead of migrating `presencePct: 25` / `pirateUnansweredPct: -50`.
- Files changed (13 test files only, save v16 unchanged): `baseTypesBr3a`, `bfunda`, `life2`, `life4`, `life8a`, `popFix1`, `popFix1b`, `nat3a`, `nat3b`, `foe1a`, `foe1b` (`src/engine/__tests__/`), `batch4`, `foe2` (`src/components/__tests__/`).
- Worktree note: `.git` is absent in `/app/applet`, so `83c7366` could not be checked out; all triage rows below are marked `unverified`.

## Triage Table (before fixes at HEAD)
| file | test | fails at 83c7366? | one-line reason |
| --- | --- | --- | --- |
| `src/engine/__tests__/baseTypesBr3a.test.ts` | `(a) shipyard MK-I L12...` | unverified (PRE-EXISTING) | Stale expectation: `computeWinsToCapture` now uses attacker GEAR power (`19`) instead of flat `500/200` (`35`). |
| `src/engine/__tests__/bfunda.test.ts` | `3) assault on hostile...` | unverified (PRE-EXISTING) | Stale fixture: `createFreshCampaignState` starts `nationFund` at `10_000_000` (NATION-INIT-1) instead of `0`. |
| `src/engine/__tests__/br9.test.ts` | `(d) Tăng cường tuần tra...` | unverified (PRE-EXISTING / ENGINE suspect) | `sanitizeNationConfig` keeps legacy `securityDeltaPerUpdate` on `tang_cuong_tuan_tra` instead of migrating to `presencePct`/`pirateUnansweredPct`. |
| `src/engine/__tests__/life2.test.ts` | `1. all switches off...` | unverified (PRE-EXISTING) | Stale fixture: `DEFAULT_BASE_LIFE_CONFIG.switches` now defaults to `true`, so test 1 did not turn switches off. |
| `src/engine/__tests__/life2.test.ts` | `2. initBaseLife sets tier/garrison/pop...` | unverified (REGRESSION + cascade) | Test 1 state leaked via `hasSaveData` (`pop: 51026`), and `initBaseLife` scales `capital` unless `withoutCapitalScaleConfig` is used. |
| `src/engine/__tests__/life2.test.ts` | `3. population grows in a safe supplied base...` | unverified (PRE-EXISTING) | Stale fixture: `safeNode` has `tier: 2` without `mo_rong` L1, so `effectiveTier` falls back to 1 (`popCap 100k`, clamped at `120k`). |
| `src/engine/__tests__/life3.test.ts` | `(suite import)` | unverified (PRE-EXISTING / ENGINE suspect) | Circular import `ReferenceError: Cannot access 'registeredChiVienAutoPowerProvider' before initialization` (`combatInit -> chiVien -> baseClashes`). |
| `src/engine/__tests__/life4.test.ts` | `5. post-battle casualties...` | unverified (PRE-EXISTING) | Stale fixture: BR-11 `gearRecovery.switchOn=true` defaults `repairDays=10`, overriding `cfg.garrison.repairDays=3`. |
| `src/engine/__tests__/life8a.test.ts` | `1) offers appear every 5 world days...` | unverified (PRE-EXISTING) | Stale fixture: `makeCfg({ missions: false })` leaves other default-ON switches (`economy`/`clashes`/`security`/`autoMissions`) enabled, changing RNG rolls. |
| `src/engine/__tests__/life8a.test.ts` | `2) patrol win lowers base score...` | unverified (PRE-EXISTING) | Stale fixture: `cfg.security.v2Enabled` defaults `true`, so retreat does not apply legacy `+15` score jump (`50` vs `65`). |
| `src/engine/__tests__/life8a.test.ts` | `3) escort win raises target supply...` | unverified (PRE-EXISTING) | Stale fixture: `cfg.security.v2Enabled` defaults `true`, so escort win records `secMonth` instead of jumping `score` to `30`. |
| `src/engine/__tests__/popFix1.test.ts` | `(d) migrationScalesWithPop false...` | unverified (PRE-EXISTING) | Stale fixture: sets `tier: 2` with `buildings: []` (missing `mo_rong` L1), clamping `pop` to tier-1 cap `100_000`. |
| `src/engine/__tests__/popFix1b.test.ts` | `(a) old config 0.3/0.1/0.4 per day...` | unverified (PRE-EXISTING) | Stale fixture: `setupIsolatedBase` sets `tier: 2` with `buildings: []` (missing `mo_rong` L1), capping pop at `100_000` (`0%` growth). |
| `src/engine/__tests__/popFix1b.test.ts` | `(d) month rollover writes one nation report...` | unverified (REGRESSION + stale switches) | Uses `DEFAULT_BASE_LIFE_CONFIG` with `capitalScale` ON + default-ON `economy`/`chiVien`/`missions`/`managers` emitting pre-day-30 news items. |
| `src/engine/__tests__/nat3a.test.ts` | `3) switch off -> pilot unchanged...` | unverified (PRE-EXISTING) | Stale fixture: `DEFAULT_NATION_CONFIG.switches.enemyLeaders` is now `true`, injecting `doctrine:l1-varnus` rows when testing `managers: false`. |
| `src/engine/__tests__/nat3b.test.ts` | `1) siegeDamageTakenPct -15...` | unverified (PRE-EXISTING) | Stale expectation: `getBaseSiege` computes `maxHp` from `baseTypes` (`1200 * 1.15 = 1380`), not legacy `siegeCfg.byType`. |
| `src/engine/__tests__/nat3b.test.ts` | `2) garrisonCapPct 20 on cap 8 -> 10...` | unverified (PRE-EXISTING) | Stale fixture: `applyPostBattleGarrisonConsequences` defaults to BR-11 `gearRecovery.repairDays=10` unless passed `{ repairDays: 5 }`. |
| `src/engine/__tests__/nat3c.test.ts` | `(suite import)` | unverified (PRE-EXISTING / ENGINE suspect) | Circular import `ReferenceError: Cannot access 'registeredChiVienAutoPowerProvider' before initialization` (`combatInit -> chiVien -> baseClashes`). |
| `src/engine/__tests__/foe1a.test.ts` | `1) same seed produces same faction name...` | unverified (PRE-EXISTING) | Stale expectation: `DEFAULT_NATION_CONFIG.switches.enemyLeaders` is now `true` by default, so `leaderId` rolls `'l3-morgana'`. |
| `src/engine/__tests__/foe1a.test.ts` | `2) switch off -> no doctrine rows...` | unverified (PRE-EXISTING) | Stale fixture/expectation: `DEFAULT_NATION_CONFIG.switches` now default `true`, so passing `DEFAULT_NATION_CONFIG` differs from all-switches-OFF (`allOffNationCfg`). |
| `src/engine/__tests__/foe1a.test.ts` | `4) handles re-election, low-approval...` | unverified (PRE-EXISTING) | Stale fixture & wording: `policies` defaults `true` (extra news), and `enemyFaction` attaches profile params so `formatWorldNewsEntry` uses `enemy_leader_elected_profile`. |
| `src/engine/__tests__/foe1b.test.ts` | `3) intel levels 0/1/2/3...` | unverified (PRE-EXISTING) | Stale expectation: `describeIntel(0, 'manager')` now includes `showTitle: false` and `showDoctrine: false` (11 keys instead of 9). |
| `src/engine/__tests__/foe1b.test.ts` | `4) switch off -> pilot unchanged...` | unverified (PRE-EXISTING) | Stale expectation: asserts `DEFAULT_NATION_CONFIG.switches.enemyManagers === false`, which now defaults `true`. |
| `src/components/__tests__/batch4.test.tsx` | `3) briefing & Tình báo tab...` | unverified (PRE-EXISTING) | Stale expectation: hostile base max HP/shield comes from `baseTypes` (`4.600`/`4.400`), and `score 18` maps to `Rất an toàn (18)`. |
| `src/components/__tests__/foe2.test.tsx` | `1) renders enemy leader card...` | unverified (PRE-EXISTING) | Stale fixture: `makeAdmin` left `intelMerchant: true`, keeping `command-tab-intel` visible when `enemyLeaders/enemyManagers` are false. |
| `src/components/__tests__/foe2.test.tsx` | `3) Map briefing shows allied/hostile...` | unverified (PRE-EXISTING) | Stale wording: fallback base manager label changed from `'Trưởng căn cứ: Phó quan'` to `'Trưởng căn cứ: Quyền quản lý'`. |

NOT checked in a real browser
