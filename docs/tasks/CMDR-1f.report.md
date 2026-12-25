# CMDR-1f Report
- Hoàn thành: STEP A, STEP 0, ITEM 1–7, 7 unit tests, CODEMAP, report (save version giữ nguyên 16, không sửa UI/battleVfx/Firebase).
- Files đổi: NEW `src/engine/detachments.ts`, `src/engine/__tests__/cmdr1f.test.ts`; EDIT `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/admirals.ts`, `src/engine/commanderFleets.ts`, `src/engine/baseLife.ts`, `src/engine/fleetSupport.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `docs/CODEMAP.md`.
- Kiểm thử: PASS 7/7 files (37/37 tests: `cmdr1f`, `cmdr1a`, `cmdr1b`, `cmdr1d2`, `cmdr1e`, `admiralsBr20`, `fleetsBr18a`); `npx tsc --noEmit` PASS (0 lỗi); `lint_applet` PASS.
- Luật ITEM 1 (national `maxGear` & carrier +10): `src/engine/fleets.ts` (`getFleetGearCap`, `createInitialPilotFleets`, `createFleet`, `sanitizeSingleFleet`).
- Luật ITEM 2 (ranks, ghế từ GEAR hiện có, `"Lính"`, `reserve`, 1 ghế/toàn game): `src/types/game.ts`, `src/engine/fleets.ts` (`getFleetCommandSeatInfo`, `reconcileFleetCommandSeats`), `src/engine/admirals.ts` (`assignFleetLeader`, `assignAdmiral`).
- Luật ITEM 3 (buff theo cấp bậc & chống trùng class): `src/engine/admirals.ts` (`computeBattleAdmiralPlan`, `resolveFleetAdmiral`).
- Luật ITEM 4 (Biệt đội tách/đi/về/nhập & giới hạn): `src/engine/detachments.ts` (`createDetachment`, `recallDetachment`, `mergeDetachmentIntoSource`, `tickDetachmentsForDay`), `src/engine/commanderFleets.ts`, `src/engine/fleets.ts`.
- Luật ITEM 5 (Điều chuyển cùng loại, thay Hạm trưởng, `"đang điều chuyển"`): `src/engine/detachments.ts` (`transferLeader`), `src/engine/fleets.ts` (`tickFleetsForDayWithEvents`).
- Luật ITEM 6 (Standing loan & tự sửa save cũ `'auto' -> 'ask'`): `src/engine/fleets.ts` (`isStandingCommanderLoan`, `endCommanderLoansForFleet`, `repairOrphanAutoHelpBases`), `src/engine/fleetSupport.ts` (`recallLoan`, `checkCommanderHelpRequestsForDay`).
- Luật ITEM 7 ("Ask for more" `payload.extra = true`, approve/partial/reject, `gearMax: null`): `src/engine/fleetSupport.ts` (`checkCommanderHelpRequestsForDay`, `applyCmdrHelpInboxHandler`, `setLoanGear`).
NOT checked in a real browser
