# Báo cáo TASK RAID-1-ENGINE
- Đã hoàn thành: STEP A, STEP 0, ITEM 0 (tái kích hoạt sự kiện `anchorWorldDay` + `sys_galactic_federation` + target `ifPoints`/`raidBoxRate`), ITEM 1–13 (toàn bộ engine Raid 1 KEMETE: cấu hình, trạng thái lượt chạy, 3 giai đoạn, 4 độ khó, NPC đồng minh có trang bị + Dữ Liệu Mô Phỏng, Pháo Vành Đai, SENTINEL-4 đợt 2, Boss Kemete pha 1–3 & phá khiên & MK II–V, bảng thưởng chung & Bonus Wins & IF-Point, thanh HIGHER CLASS, vật tư trận thường, store actions & `RaidAdminBlock`).
- File mới: `src/data/raids.ts`, `src/engine/raid.ts`, `src/engine/raidKemete.ts`, `src/engine/raidReward.ts`, `src/components/admin/RaidAdminBlock.tsx`, `src/engine/__tests__/raid1.test.ts`.
- File sửa chính: `src/types/game.ts`, `src/data/{battleKinds,events}.ts`, `src/engine/{events,combatTurnOrder,combatTargeting,statusEngine,skills,migration,configLoader,nationConfig,npcSupply,worldLevel}.ts`, `src/store/useGameStore.ts`, `src/components/{AdminPanel,PrestageDialog}.tsx`, `src/components/admin/{adminSectionMeta,EventsAdminBlock,Event3CatalogAdminBlock}.tsx`, `src/i18n/{vi,en}.ts`, `docs/CODEMAP.md`.
- Giữ nguyên: `CURRENT_SAVE_VERSION = 16`, không đụng `battleVfx.ts`/`BattleVfxOverlay.tsx`, không bật Firebase.
- Kiểm thử PASS: `npx vitest run --reporter=dot src/engine/__tests__/raid1.test.ts src/engine/__tests__/stun1.test.ts` (18/18 PASS: 13 raid1 + 5 stun1).
- Typecheck PASS: `npx tsc --noEmit` (0 lỗi).
- Bỏ qua theo yêu cầu: không làm UI người chơi (chỉ Admin block), không chạy full vitest suite, không chạy production build.
- Bước tiếp theo: triển khai UI người chơi cho Infinity Mode "LAST HOPE" dùng `getRaidLobbyView`, `startRaid`, `launchRaidStage`, `abandonRaid`.
NOT checked in a real browser
