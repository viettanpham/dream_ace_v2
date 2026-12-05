TASK LIFE-2 — Báo cáo hoàn thành
- Hạng mục xong: ITEM 1 (state + migration + initBaseLife), ITEM 2 (runLifeUpdate dân số/tiếp tế/sửa đồn trú/tin tức), ITEM 3 (điểm an ninh VSS/owner + getSecurityBand + applySecurityJump), ITEM 4 (nối tickWorldClock + xả pendingDays sau finalizeBattleOutcome, 1 lần set()).
- File thay đổi: src/types/game.ts, src/engine/baseLife.ts (mới), src/engine/migration.ts, src/store/useGameStore.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/life2.test.ts (mới), docs/CODEMAP.md.
- Kiểm thử: PASS — 4 test files (life2, life1b, life1a, worldClockH1a1), 16/16 tests PASS + npx tsc --noEmit 0 lỗi (CURRENT_SAVE_VERSION giữ 16, không đụng UI/battle/raid).
- Vị trí từng luật mới:
  - State & init: src/types/game.ts (BaseLifeState, WorldNewsEntry, PilotAccount.nationFund/worldNews); src/engine/baseLife.ts (initBaseLife, sanitizeBaseLifeState, sanitizeWorldNews); src/engine/migration.ts (migrateSaveData).
  - Dân số, tiếp tế, sửa đồn trú & tin tức: src/engine/baseLife.ts (runLifeUpdate, repairPool).
  - An ninh & phân mức: src/engine/baseLife.ts (computeOwnerThreatDelta, resolveVssSecurityScore, getSecurityBand, applySecurityJump).
  - Nối world tick & catch-up cap: src/engine/baseLife.ts (advanceBaseLifeToDay); src/store/useGameStore.ts (tickWorldClock, finalizeBattleOutcome).
NOT checked in a real browser
