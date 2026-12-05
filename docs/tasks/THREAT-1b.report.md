# Báo cáo TASK THREAT-1b
- Hoàn thành:
  - ITEM 1: Mở rộng `EventEvalContext` (`battleKind`, optional `baseStates`/`threat`); `getActiveEvents` gắn `buildAlertEvent` (không lưu) theo `battleKind`/`kinds`; `getActiveModifiers` khóa `enemyCount`/`enemyGear` khi tắt switch; bỏ qua `sys_threat_alert*` khi skip/decrement.
  - ITEM 2: `createInitialBattleState` truyền `battleKind` vào `eventCtx`, áp dụng `applyEnemyCountBonus` sau tiếp viện & trước `enemyFormationConfig` (tôn trọng `explicitOverride` + `battleCeiling`), áp dụng `applyEnemyGearBonus` sau mức kẹp cuối (kể cả boss & override), phát log SYSTEM `log.enemyThreat` (bỏ phần không đổi).
  - ITEM 3: `finalizeBattleOutcome` truyền `battleKind: battle.kind` vào `applyEventModifiersToBattleRewards`.
  - TESTS: 5 bài kiểm thử trong `src/engine/__tests__/threat1b.test.ts` (all-off, alert+enemyCount+minPlusOne+override+log, enemyGear +2 boss/override, patrol không đổi, thưởng EXP/CR x1.10).
- Vị trí thay đổi: `src/engine/events.ts` (`EventEvalContext`, `getActiveEvents`, `getActiveModifiers`, `decrementCombatEventsAfterBattle`, `skipEventForPilot`), `src/engine/combat.ts` (`createInitialBattleState`, `enemyThreatLog`), `src/store/useGameStore.ts` (`finalizeBattleOutcome`), `src/types/game.ts` (`CombatLogTemplateKey`), `src/i18n/{vi,en,index}.ts` (`log.enemyThreat*`, `formatCombatLogMessage`), `src/utils/combatLogFormat.ts` (`formatStructuredCombatLogEntry`).
- File thay đổi/mới: `src/engine/events.ts`, `src/engine/combat.ts`, `src/store/useGameStore.ts`, `src/types/game.ts`, `src/i18n/{vi,en,index}.ts`, `src/utils/combatLogFormat.ts`, `src/engine/__tests__/threat1b.test.ts`, `docs/CODEMAP.md`, `docs/tasks/THREAT-1b.{md,progress.md,report.md}`.
- Kiểm thử: `vitest --reporter=dot` (`threat1a`, `threat1b`, `eventsE1a`, `e1bEventsUi`, `reinforcementsReinf1`, `battleSizeF2b1`: 6 files, 31/31 PASS) + `npx tsc --noEmit` (PASS).
NOT checked in a real browser
