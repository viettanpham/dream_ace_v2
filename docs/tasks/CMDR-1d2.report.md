# Báo cáo CMDR-1d2
- Hoàn thành: ITEM 1 (lệnh cho mượn GEAR `cmdrLoans`, CRUD + thu hồi + huỷ khi di chuyển/nhập hộ tống + tạm dừng hộ tống + `getGearAllocationView`/`previewLoan`), ITEM 2 (yêu cầu `cmdr_help` rủi ro `'danger'`, chế độ căn cứ `'ask'|'auto'|'never'`, chỉnh số lượng duyệt, nút luôn đồng ý, chờ 30 ngày sau từ chối/hết hạn), ITEM 3 (`startAutoMissionRun` `opts.cmdrPick` + `getCommanderPickOptions`).
- Trận thủ công tại căn cứ: giữ nguyên `src/engine/forceCommit.ts` (đã dùng `escortCount` + `missionPct` qua `getEligibleFleetsForSector`), chưa gộp `cmdrPick` vào trận thủ công.
- File sửa/tạo: `src/types/game.ts`, `src/engine/nationConfig.ts`, `src/engine/nationInbox.ts`, `src/store/useGameStore.ts`, `src/engine/fleets.ts`, `src/engine/migration.ts`, `src/engine/baseClashes.ts`, `src/engine/fleetSupport.ts`, `src/engine/autoMissions.ts`, `src/engine/commanderFleets.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/cmdr1d2.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử: 7/7 file test liên quan PASS (34/34 test: `cmdr1d2`, `cmdr1d`, `cmdr1d3`, `cmdr1b`, `cmdr1c2`, `autoMissionsBr12`, `nat4`); `npx tsc --noEmit` PASS (exit 0). Save version giữ 16.
- Vị trí quy tắc:
  - Lệnh cho mượn, tạm dừng hộ tống, `getCommanderLendable`, `getGearAllocationView`, `previewLoan`: `src/engine/fleetSupport.ts`
  - Huỷ lệnh khi di chuyển/thu hồi/nhập hộ tống & sanitize config/loan: `src/engine/fleets.ts` + `src/engine/migration.ts`
  - Hộp thư `cmdr_help`, kiểm tra thiếu hụt sau hạm quốc gia, duyệt/chỉnh số/luôn đồng ý/từ chối/hết hạn + cooldown 30 ngày: `src/engine/fleetSupport.ts` + `src/engine/nationInbox.ts` + `src/engine/nationConfig.ts`
  - Gọi kiểm tra hàng ngày & `opts.cmdrPick` + dọn lệnh xong: `src/engine/autoMissions.ts` + `src/engine/baseClashes.ts`
- Bước tiếp theo: UI cho phiếu `cmdr_help`, quản lý lệnh cho mượn, bảng phân bổ GEAR và bộ chọn `cmdrPick` ở task UI tiếp theo.
NOT checked in a real browser
