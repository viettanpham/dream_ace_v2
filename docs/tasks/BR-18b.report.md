TASK BR-18b — DONE
Items done: STEP A, STEP 0, ITEM 1 (daily Bộ Tư lệnh pass + Thủ vệ Thủ đô recall), ITEM 2 (chỉ huy manual orders + recallFleet + missionPct log), ITEM 3 (enemy mirror + intel-gated arrival news + getEnemyFleetMovesView), ITEM 4 (pilot.fleetLog + sanitizer + i18n).
Files changed: NEW src/engine/fleetCommand.ts; NEW src/engine/__tests__/fleetCommandBr18b.test.ts; src/engine/{fleets,nationBuffs,baseLife,migration}.ts; src/types/game.ts; src/utils/{worldNewsFormat,newsKindStyle}.ts; src/i18n/{vi,en}.ts; docs/CODEMAP.md.
Tests: fleetCommandBr18b (5) + fleetsBr18a (5) + nationBuffsBr15 (5) = 15/15 PASS; npx tsc --noEmit = 0 errors.
Rules:
- Daily Bộ Tư lệnh pass (Thủ vệ Thủ đô -> defend > attack > border > reserve): src/engine/fleetCommand.ts :: runDailyFleetCommandForFaction, runDailyFleetCommandPass, recallAutoFleetsForCapitalGuard
- BR-15 capital guard recall hook: src/engine/nationBuffs.ts :: registerRecallFleetsToCapitalHandler, recallFleetsToCapital
- Chỉ huy orders (autoOrders=false + order_cmd log) & recallFleet/missionPct: src/engine/fleets.ts :: orderMove, setRole, recallFleet, setMissionPct
- Enemy mirror daily tick + arrival news ('fleet', intel >= 1) + battle log: src/engine/baseLife.ts :: runLifeUpdate; src/engine/fleets.ts :: tickFleetsForDayWithEvents, settlePostBattleFleetLosses
- Intel-gated enemy moves view & log data/cap/sanitizer: src/engine/fleetCommand.ts :: getEnemyFleetMovesView, getFleetLogView; src/engine/fleets.ts :: appendFleetLog, sanitizePilotFleetLog; src/engine/migration.ts
Save version: CURRENT_SAVE_VERSION stays 16 (optional pilot.fleetLog sanitized).
NOT checked in a real browser
