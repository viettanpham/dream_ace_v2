# TASK BR-9 Progress

- [x] STEP A — Save BR-9.md and create checklist
- [x] STEP 0 — Read CODEMAP + locate month rollover, battle endings, pirate expiry, and life.score readers
- [x] ITEM 1 — State + switch (`security.v2Enabled`, `BaseLifeState.security`, `secMonth`, derived `life.score`, migration sanitizer)
- [x] ITEM 2 — Monthly formula (`presence`, `threat`, `carry`, `getFleetGearAt`, band-change news, reset `secMonth`)
- [x] ITEM 3 — Events (`applySecurityJump`, battle finalize patrol/pirate/win/loss, pirate unanswered expiry)
- [x] ITEM 4 — Bands 8 -> 5 (`security.bandsV2Applied` one-time migration, clash keys mapping, `VALID_BAND_KEYS` legacy compat)
- [x] ITEM 5 — Policy `tang_cuong_tuan_tra` (`presencePct: 25`, `pirateUnansweredPct: -50`, `baseEffects` registration)
- [x] ITEM 6 — Admin security block (`BaseLifeSecurityBlock` v2 toggle, baseline/points/carry + live examples, 5-row band table, i18n)
- [x] TESTS & CHECKS — `br9.test.ts` (5 tests) + `popFix1.test.ts` + `life2.test.ts` + `npx tsc --noEmit` + `CODEMAP.md` + `BR-9.report.md`
