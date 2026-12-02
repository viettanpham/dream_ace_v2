TASK LIFE-3 — Báo cáo hoàn thành
- Hạng mục xong: ITEM 1 (cặp tuyến biên + xác suất giao tranh + giới hạn skirmishesPerUpdate), ITEM 2 (tập kích theo raidCap + raidDeadlineDay + 1 toast + tự xử lý giao tranh nhỏ không gọi combat engine), ITEM 3 (tự xử lý tập kích quá hạn + wonDefend khi người chơi thủ thắng trước hạn), ITEM 4 (tắt lịch raid tháng & không đếm lùi attackCountdownMonths cho raid có raidDeadlineDay khi switches.clashes bật; tắt giữ nguyên hành vi cũ).
- File thay đổi: src/engine/baseClashes.ts (mới), src/engine/baseLife.ts, src/engine/mapWorld.ts, src/engine/migration.ts, src/types/game.ts, src/store/useGameStore.ts, src/components/MapView.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/life3.test.ts (mới), docs/CODEMAP.md.
- Kiểm thử: PASS — 4 test files (life3, life2, life1b, life1a), 16/16 tests PASS + npx tsc --noEmit 0 lỗi (CURRENT_SAVE_VERSION giữ 16, 1 set() mỗi nhịp tick).
- Vị trí từng luật mới:
  - Cặp biên giới, xác suất, skirmish & raid expiry: src/engine/baseClashes.ts (getFrontierPairs, computeClashChancePct, computeRaidCap, computeSideAutoPower, registerChiVienAutoPowerProvider, resolveClashesForDay).
  - Trường tùy chọn & migration: src/types/game.ts (BaseRuntimeState.raidDeadlineDay); src/engine/migration.ts (migrateSaveData).
  - Nối world tick, toast tập kích & thủ thắng: src/engine/baseLife.ts (runLifeUpdate, advanceBaseLifeToDay); src/store/useGameStore.ts (tickWorldClock, finalizeBattleOutcome, runMonthTick); src/components/MapView.tsx (lastRaidNotice).
  - Gating raid tháng & xóa hạn khi thủ thắng: src/engine/mapWorld.ts (advanceCampaignMonth, applyBattleBaseConsequences, RaidStrikeResult.musterDaysLeft).
NOT checked in a real browser
