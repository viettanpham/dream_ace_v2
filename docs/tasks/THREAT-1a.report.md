# Báo cáo TASK THREAT-1a
- Hoàn thành:
  - ITEM 1: Thêm target `'enemyCount'`/`'enemyGear'`, `DEFAULT_EVENT_CAPS` (`200/-90`, `30/-30`), nhãn `vi`/`en`, ép `side='enemy'` & làm tròn nguyên trong `sanitizeEventModifier`.
  - ITEM 2: Thêm `AdminConfig.threat` (`DEFAULT_THREAT_CONFIG`, `sanitizeThreatConfig` sắp xếp/lọc trùng <=10 mốc, giữ mặc định OFF).
  - ITEM 3: Thêm mẫu `sys_enemy_reinforce` ("Địch tăng viện") vào `SYS_EVENT_TEMPLATES` và migration 1 lần cho save cũ (`templateAdded=true`).
  - ITEM 4: Tạo `src/engine/threat.ts` (`countCapturedBases`, `resolveAlertTier`, `buildAlertEvent`, `applyEnemyCountBonus`, `applyEnemyGearBonus`), export `getSectorFaction`.
- Vị trí symbol mới: `src/types/game.ts` (`EventModifierTarget`, `ThreatConfig`), `src/data/events.ts` (`EVENT_MODIFIER_TARGETS`, `DEFAULT_EVENT_CAPS`, `SYS_EVENT_ENEMY_REINFORCE_ID`), `src/engine/events.ts` (`sanitizeEventModifier`, `TARGET_SHORT_LABELS`), `src/engine/migration.ts` (`DEFAULT_THREAT_CONFIG`, `sanitizeThreatConfig`), `src/engine/frontline.ts` (`getSectorFaction`), `src/engine/threat.ts` (5 helpers).
- File thay đổi/mới: `src/types/game.ts`, `src/data/events.ts`, `src/engine/events.ts`, `src/engine/migration.ts`, `src/engine/frontline.ts`, `src/engine/threat.ts`, `src/engine/__tests__/eventsE1a.test.tsx`, `src/engine/__tests__/threat1a.test.ts`, `docs/CODEMAP.md`, `docs/tasks/THREAT-1a.{md,progress.md,report.md}`.
- Kiểm thử: `vitest` (`threat1a.test.ts`, `eventsE1a.test.tsx`, `e1bEventsUi.test.tsx`: 3 files, 16/16 PASS) + `npx tsc --noEmit` (PASS).
NOT checked in a real browser
