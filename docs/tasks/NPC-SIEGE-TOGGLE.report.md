# Báo cáo NPC-SIEGE-TOGGLE
- Đã xong: ITEM 1 (`BaseSiegeRaidConfig.enabled`), ITEM 2 (`advanceCampaignMonth`), ITEM 3 (`BaseSiegeAdminBlock`), TESTS (4 tests), CHECKS & REPORT.
- File liên quan: `src/types/game.ts`, `src/engine/baseSiege.ts`, `src/engine/mapWorld.ts`, `src/components/admin/BaseSiegeAdminBlock.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/npcSiegeToggle.test.tsx`, `docs/CODEMAP.md`.
- Vị trí `useGameStore.ts ~6781`: là action admin thủ công `adminTriggerEnemyAttack(sectorId)` để test tấn công, không phải lịch tập kích tự động mỗi tháng nên giữ nguyên.
- Kiểm thử: `npcSiegeToggle.test.tsx` + `baseSiegeA.test.ts` + `baseSiegeUiB.test.tsx` (`--reporter=dot`) -> 3 files, 15/15 PASS; `npx tsc --noEmit` -> PASS.
- Chưa kiểm tra trên trình duyệt thật (NOT VERIFIED in real browser); layout 360px bảo đảm qua `min-w-0` / `break-words` / `grid-cols-1`.
- Bước tiếp theo: kiểm thử trực quan Admin CP và qua tháng trên trình duyệt thật nếu cần.
