# TASK BR-3b Progress
- [x] STEP 0: Read-only audit (finalize -> applyBattleBaseConsequences, raid/skirmish counts & levels, computeWinsToCapture/Remaining callers)
- [x] ITEM 0: Update stale expected numbers in src/engine/__tests__/baseSiegeA.test.ts (test-only)
- [x] ITEM 1: PART A formula computeSiegeDamage + BaseSiegeConfig new fields/sanitizer + applySiegeDamage spill rule in src/engine/baseSiege.ts
- [ ] ITEM 2: PART A callers (assault win real units, raid & NPC skirmish estimateGearMaxHp + skirmishPct, allied capital >= 1 HP)
- [ ] ITEM 3: PART A estimates (computeWinsToCapture/Remaining + MapView) + BaseSiegeAdminBlock new fields w/ live examples + legacy label + i18n
- [ ] ITEM 4: PART B base defence bonuses (defPct & shieldPctBoth) in commander battles + battle start log line + i18n
- [ ] TESTS & CHECKS & DOCS: 5 tests in src/engine/__tests__/baseSiegeBr3b.test.ts + vitest/tsc + CODEMAP + BR-3b.report.md
