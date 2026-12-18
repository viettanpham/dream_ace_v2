# TASK TANGVIEN-1 — Final Report
- Items done: ITEM 1 (per-base `tangVien` state/rule/log/migration v16), ITEM 2 (battle start extra GEAR + ceiling trim log + auto/NPC power), ITEM 3 (`getTangVienInfo`, `[Tăng viện Rk]` buff row, Prestage line), ITEM 4 (Admin base-buffs Tăng viện controls + vi/en i18n).
- Files changed (13): `src/types/game.ts`, `src/engine/migration.ts`, `src/engine/baseBuffs.ts`, `src/engine/combatInit.ts`, `src/engine/autoMissions.ts`, `src/engine/baseClashes.ts`, `src/utils/combatLogFormat.ts`, `src/i18n/index.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/PrestageDialog.tsx`, `src/components/admin/BaseBuffsAdminBlock.tsx`, `src/engine/__tests__/tangvien1.test.ts`.
- Tests: PASS — 4 files / 18 tests (`tangvien1.test.ts` 4/4, `baseBuffsBr5.test.ts` 5/5, `baseBuffsBr6.test.tsx` 4/4, `autoMissionsBr12.test.ts` 5/5) + `npx tsc --noEmit` 0 errors.
- Rule — stack state, win/loss/draw/ownership clear, monthly source log & view: `src/engine/baseBuffs.ts` (`recordTangVienBattleOutcome`, `addBaseBuffEvent`, `clearBaseBuffs`, `applyMonthlyBaseBuffDecay`, `getTangVienStacks`, `getTangVienInfo`, `getBaseBuffView`, `formatTangVienReasonText`).
- Rule — save v16 sanitizer: `src/engine/migration.ts` (`sanitizeBaseTangVienState` inside `baseStates` rebuild).
- Rule — battle extra GEAR roll, ceiling trim & log: `src/engine/combatInit.ts` (`createInitialBattleState` -> `rollTangVienExtraGear`, `log.tangVien`), `src/i18n/index.ts` (`formatCombatLogMessage` `'log.tangVien'`), `src/utils/combatLogFormat.ts`.
- Rule — auto mission & NPC raid/skirmish power count: `src/engine/autoMissions.ts` (`startAutoMissionRun`), `src/engine/baseClashes.ts` (`resolveClashesForDay` Phase A & Phase B).
- Rule — Chuẩn bị trận line & Admin block: `src/components/PrestageDialog.tsx` (`prestageBaseBuffsBlock` -> `getTangVienInfo`), `src/components/admin/BaseBuffsAdminBlock.tsx` (`admin-base-buffs-tang-vien`).
NOT checked in a real browser
