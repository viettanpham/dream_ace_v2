# Báo cáo TASK STEALTH-LOG-1
- **ITEM 1 (Audit)**: Đã kiểm kê 12 nhóm điểm tạo combat log có tên unit trên `combat.ts`, `skillSpecs.ts`, `statusEngine.ts`, `supplies.ts`, `npcSupply.ts`, `voice.ts`, `useGameStore.ts`.
- **ITEM 2 (Đã sửa)**: Dùng `CLOAKED_SHIP_LOG_TOKEN` + `displayUnitName(u, 'ally')` + `resolveLogUnitName()` (`log.cloakedShip` = `"Tàu ẩn"` / `"Cloaked ship"`):
  - `src/types/game.ts`, `src/i18n/{vi,en,index}.ts`, `src/utils/combatLogFormat.ts`
  - `src/engine/{statusEngine,combat,skillSpecs,supplies,npcSupply,voice}.ts`, `src/store/useGameStore.ts`, `src/engine/__tests__/stealthLogMask1.test.ts`
- **ITEM 3 (Màn hình khác vẫn hiện tên địch tàng hình — chỉ liệt kê, KHÔNG sửa)**:
  - `BattleRadarView.tsx:904,1408,2648,3151,3244,3302` | `TurnQueueBar.tsx:170-244,713,749,812,840,983,1113,1270`
  - `BattleScreen.tsx:1842,2400-2402,3548,4007` | `BattleUnitCard.tsx:409,733,851` | `UnitDetailSheet.tsx:213`
  - `RadarStatusBoard.tsx:374,384` | `BattleStatsModal.tsx:606,968,1009,1177,1350,1679` | `combatLogFormat.ts:1714`
- **Kiểm thử**: `vitest` 5 files / 22 tests PASS (`stealthLogMask1`, `lidarStealthStA1`, `supplyScanStA3`, `combatLogG4a2d`, `popIcon`); `npx tsc --noEmit` PASS.
NOT checked in a real browser
