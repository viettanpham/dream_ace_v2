# NAT-2 Report — Managers in the world
- Hoàn thành: STEP A, ITEM 1 (state/seats/getBaseManagers), ITEM 2 (HR pool/transfer arrival/6 store actions), ITEM 3 (lương/nợ/thu hồi/auto-assign/getManagerFit), 5 tests.
- Files: src/types/game.ts, src/engine/managers.ts (NEW), src/engine/{migration,baseLife,baseEconomy,mapWorld}.ts, src/store/useGameStore.ts, src/utils/worldNewsFormat.ts, src/i18n/{vi,en}.ts, src/engine/__tests__/nat2.test.ts (NEW), docs/CODEMAP.md.
- Kiểm thử: PASS — vitest (nat2 5/5, nat1a 3/3, nat1b 3/3, life4 5/5 = 16/16) + tsc --noEmit + lint_applet (0 lỗi).
- State & ghế (ITEM 1): src/types/game.ts (PilotManagersState, PilotAccount.managers); src/engine/migration.ts (sanitizePilotManagers, CURRENT_SAVE_VERSION=16); src/engine/managers.ts (getBaseManagerSeats, getBaseManagers).
- HR pool & chuyển công tác (ITEM 2): src/engine/managers.ts (refreshManagerCandidates, processManagerTransferArrivals); src/engine/baseLife.ts (advanceBaseLifeToDay).
- Hành động Store (ITEM 2): src/engine/managers.ts (applyHireManager/Assign/Recall/Dismiss/SetManagerLock/SetManagersAuto); src/store/useGameStore.ts (hireManager, assignManager, recallManager, dismissManager, setManagerLock, setManagersAuto).
- Lương, nợ & mất căn cứ (ITEM 3): src/engine/managers.ts (computeMonthlyManagerSalaryTotal, runMonthlyManagersTick); src/engine/baseEconomy.ts (re-export); src/engine/mapWorld.ts (advanceCampaignMonth); src/utils/worldNewsFormat.ts & src/i18n/{vi,en}.ts.
- Tự động gán & Fit (ITEM 3): src/engine/managers.ts (computeBaseManagerNeeds, getManagerFit, runMonthlyManagersTick greedy auto-assign giữ locked & ngưỡng autoHireKeepFundPct).
- Giới hạn đã giữ: toàn bộ switch mặc định OFF không đổi kết quả tick; chưa áp hiệu ứng quản lý (NAT-3a); không thêm UI; không sửa characterRoster.json/battleVfx.
NOT checked in a real browser
