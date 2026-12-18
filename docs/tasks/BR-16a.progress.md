# TASK BR-16a Progress Checklist

- [x] STEP A: Save prompt to docs/tasks/BR-16a.md & create checklist
- [x] STEP 0: Located round-wrap sites (`useGameStore.ts` 7496/7934/8205 + dead-skip 8014; no separate fast-forward BattleState loop), pierce/unavoidable damage (`applyShieldThenHull(target, dmg, { ignoreShield: true })` in `combatTargeting.ts:208`), and icon log pushing (`CombatLogEntry` + `CombatLogList.tsx` `ActionKindIcon` via `combatLogFormat.ts`)
- [x] ITEM 1: `adminConfig.capitalDefense` types, defaults, sanitizer (`capitalDefense.ts` + `migration.ts`), avg(HP%, shield%) threshold evaluation
- [x] ITEM 2: Steps wiring in `createInitialBattleState` (`combat.ts`): holder detection, Báo động đỏ, Viện binh hoàng gia (`forceGroup: 'royal'` right after `local` inside battle ceiling, anchor + `levelPlus`), Tử thủ (`defPct` holder layer + `capitalGuardianCall`)
- [x] ITEM 3: `onRoundStart` skills #19 & #20 (cooldown, chance, pierce/shield, 30%/40% current HP cap, Enhanced form, logs w/ icon & battle start log) wired at round 1 + round-wrap sites (`useGameStore.ts`) + i18n (`vi.ts` & `en.ts`)
- [x] TESTS & CHECKS: 4 tests in `src/engine/__tests__/capitalDefenseBr16a.test.ts` + related test files + `npx tsc --noEmit`
- [x] CODEMAP & REPORT: Append CODEMAP lines & write `docs/tasks/BR-16a.report.md`
