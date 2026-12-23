# CMDR-1e Report
- Hoàn thành: STEP A, STEP 0, ITEM 1 (ưu tiên 1–10 + hàng chờ 1 lệnh), ITEM 2 (đường bị chặn → giữ điểm chặn + đi tiếp khi thông), ITEM 3 (cấu hình `openRoad` + `openRoadOff`), ITEM 4 & 5 (tự đánh mở đường theo chu kỳ, 100% siege damage, chiếm `fleet_open_road`, không chiếm thủ đô địch, thưởng `payCommanderReward`, đi tiếp cùng ngày), ITEM 6 (`group: 'blocked'`, news/fleetLog, vi/en), ITEM 7 (`cmdrPick` trận thủ công), TESTS + CODEMAP.
- File sửa/mới: `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/fleetCommand.ts`, `src/engine/baseLife.ts`, `src/engine/commanderFleets.ts`, `src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/forceCommit.ts`, `src/engine/combatInit.ts`, `src/store/useGameStore.ts`, `src/engine/__tests__/cmdr1e.test.ts`, `docs/CODEMAP.md`, `docs/tasks/CMDR-1e.progress.md`.
- Kiểm thử PASS: `npx vitest run --reporter=dot` (5 files: `cmdr1e`, `cmdr1b`, `cmdr1c`, `cmdr1d2`, `fleetCommandBr18b` — 25/25 tests PASS); `npx tsc --noEmit` (0 lỗi); `lint_applet` (PASS). Save version giữ nguyên `16`; không sửa UI hay `battleVfx`.
- Vị trí từng luật:
  - Ưu tiên 1–10, `emergencyDefend`, `pendingOrder` & `reason: 'queued'`: `src/engine/fleets.ts` (`getEffectiveCommanderFleetPriority`, `orderMove`, `joinEscort`) + `src/engine/fleetCommand.ts` (`drainCommanderPendingOrdersForDay`).
  - Đường bị chặn, `blockedBy`/`finalGoal`, mở đường & đi tiếp: `src/engine/fleets.ts` (`findBlockedRoadPlan`, `orderMove`) + `src/engine/fleetCommand.ts` (`resumeOrRepickOpenRoadFleets`).
  - Cấu hình `fleets.commander.openRoad` & `openRoadOff`: `src/types/game.ts`, `src/engine/fleets.ts` (`sanitizeCommanderOpenRoadConfig`, `setCommanderFleetOpenRoadOff`).
  - Đánh mở đường (`everyDays`, `minReadyPct`, `minWinPct`, siege 100%, `fleet_open_road`, bảo vệ thủ đô, trung lập, thưởng): `src/engine/fleetCommand.ts` (`runDailyCommanderOpenRoadPass`) + `src/engine/baseLife.ts`.
  - View/News/i18n: `src/engine/commanderFleets.ts` (`getCommanderFleetsView`), `src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`.
  - `cmdrPick` trận thủ công: `src/engine/forceCommit.ts` (`planBattleForceCommit`), `src/engine/combatInit.ts`, `src/store/useGameStore.ts`.
NOT checked in a real browser
