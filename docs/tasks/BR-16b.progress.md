# TASK BR-16b Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/BR-16b.md & create checklist
- [x] STEP 0: (1) Basic attack picks target via `getValidEnemyTargets` in `combat.ts:2953` and applies damage via `applyDamageToUnit` (`combatTargeting.ts:246`); (2) Per-round ATK/crit/def bonuses (`getEnrageState`) apply in `combatTargeting.ts:513-595`; (3) Existing grant helpers: `grantBuffCardToPilot` (`exp` highest tier `exp:6` / `buff_exp_6`), `vouchers` (`SYSTEM_VOUCHERS` highest credit `v_credit_100000` in `pilot.ownedVouchers`), `grantSkillCardChest` (`active`/`passive` chests), `grantSupplyReward` (`supply_crate_stack`); WP card & 4 mythic boxes do not exist yet; (4) BR-1 replaced old boss spawn with `isSectorBossActive` (`capitalGuardian.ts:7`, called at `combatInit.ts:1450`).
- [x] ITEM 1: `adminConfig.capitalGuardian` & `pilot.capitalGuardians[sectorId]` types, defaults, sanitizer (`capitalGuardian.ts` + `migration.ts`)
- [x] ITEM 2: Presence & spawn in `createInitialBattleState` (`combatInit.ts`): `[Thủ hộ <tên quốc gia>]`, `isGuardian`, Mẫu hạm / siege stats, level top + random(5..15) + 3 exempt from cap, HP x2 / Shield x3 / ATK x1.25, stored HP/shield, `battle.guardianPresent`, immune to BR-15/BR-5/GEAR-only buffs
- [x] ITEM 3: Skills in combat (`capitalGuardian.ts` + `combat.ts` + `useGameStore.ts` + `combatLogFormat.ts` + i18n): Đa mục tiêu, Cuồng bạo, OVER LORD (SILVER/GOLDEN/GOD MODE at round start & after taking damage + banner log)
- [x] ITEM 4: Persistence + world (`capitalGuardian.ts` + `mapWorld.ts` + `useGameStore.ts` + i18n): post-battle HP/shield save, monthly repair +10%, destroyed 60-month TOP SECRET rebuild, public kill news
- [x] ITEM 5: `grantGuardianReward(pilot, cfg, multiplierOverride?)` + `adminGrantGuardianReward(multiplier?)` store action + skip missing items with one log line
- [x] TESTS & CHECKS: 5 tests in `src/engine/__tests__/capitalGuardianBr16b.test.ts` + related test files + `npx tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write `docs/tasks/BR-16b.report.md`
