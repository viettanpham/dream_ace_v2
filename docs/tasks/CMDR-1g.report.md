# Báo cáo CMDR-1g — Đội tác chiến VSS Commander (Engine)
- Hoàn thành: ITEM 1 (model `pilot.taskForces` & `fleet.taskForceId`, save v16), ITEM 2 (`createTaskForce`, pre-check nguyên tử, tách biệt đội/toàn hạm, `whenBusy`, đặt tên mặc định), ITEM 3 (chờ tập hợp trừ `engageEarly`, mất thành viên tự lọc/kích hoạt), ITEM 4 (chỉ huy 100% + hạm trưởng/biệt đội khác 90%, chống tính trùng cùng lớp/luật riêng, fallback khi mất chỉ huy), ITEM 5 (`recallTaskForce`/hết hạn/hết quân trả hạm về vị trí cũ & gộp biệt đội), ITEM 6 (`previewTaskForce`, `getBaseDispatchStatus`, chuỗi VI/EN).
- File mới: `src/engine/taskForces.ts`, `src/engine/__tests__/cmdr1g.test.ts`.
- File sửa: `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/migration.ts`, `src/engine/admirals.ts`, `src/engine/forceCommit.ts`, `src/engine/fleetSupport.ts`, `src/engine/baseLife.ts`, `src/engine/commanderFleets.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `docs/CODEMAP.md`.
- Kiểm thử: PASS 18/18 (`cmdr1g.test.ts` 6/6, `cmdr1f.test.ts` + `admiralsBr20.test.ts` 12/12); `npx tsc --noEmit` PASS (0 lỗi); save version giữ 16.
- Vị trí luật — Model & migrate: `src/types/game.ts` (`TaskForce`), `src/engine/fleets.ts` (`sanitizeTaskForces`), `src/engine/migration.ts`.
- Vị trí luật — Tạo/xem trước/thu hồi/tick & trạng thái căn cứ: `src/engine/taskForces.ts` (`createTaskForce`, `tickTaskForcesForDay`, `recallTaskForce`, `previewTaskForce`, `getBaseDispatchStatus`), đăng ký hook qua `src/engine/fleets.ts` & `src/engine/baseLife.ts`.
- Vị trí luật — Chặn chiến đấu khi đang tập hợp: `isFleetWaitingInGatheringTaskForce` trong `src/engine/fleets.ts` (`getEligibleFleetsForSector`, `getCommanderPickOptions`), `src/engine/forceCommit.ts`, `src/engine/fleetSupport.ts`.
- Vị trí luật — Buff chỉ huy 100% / hạm khác 90% & chống cộng trùng: `computeBattleAdmiralPlan` trong `src/engine/admirals.ts`.
NOT checked in a real browser
