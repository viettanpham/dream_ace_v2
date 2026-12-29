# Báo cáo TASK SEC-ALL — Thư ký (Secretaries)
- Tiến độ: ITEM 0 (DONE), PART A Engine (DONE), PART B UI + Admin (DONE).
- File mới: src/engine/secretaries.ts, src/components/admin/SecretariesAdminBlock.tsx, src/engine/__tests__/secretariesA.test.ts, src/components/__tests__/secretariesUi.test.tsx.
- File sửa (engine/types): src/types/game.ts, src/engine/migration.ts (CURRENT_SAVE_VERSION giữ 16), src/engine/fleets.ts, src/engine/admirals.ts, src/engine/detachments.ts, src/engine/taskForces.ts, src/engine/combatInit.ts.
- File sửa (UI/Admin/i18n/test): src/components/command/CommandCmdrOfficerDialog.tsx, src/components/command/CommandCmdrFleetDetail.tsx, src/components/command/CommandCmdrTab.tsx, src/components/command/CommandCmdrDispatch.tsx, src/components/admin/adminSectionMeta.ts, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/mapFrontlineF2.test.tsx, docs/CODEMAP.md.
- Cách ánh xạ sĩ quan -> GEAR trong trận: trong src/engine/combatInit.ts, mỗi hạm đội phe ta tham chiến ánh xạ đơn vị GEAR chỉ số i sang sĩ quan đang có mặt thứ i theo thứ tự [captain, ...vices, ...officers] (bỏ qua sĩ quan đang chuyển chỗ, 'at_hq', 'with_commander'), gắn officerAdmiralId/secretaryLevelId/secretaryStatPct.
- Với vị trí 'with_commander': combatInit.ts luôn tạo riêng GEAR của thư ký (id ally_secretary_<admiralId>, secretaryWithCommander: true) đứng cạnh đơn vị chỉ huy (isPlayer) ngay cả khi hạm đội không ở sector; sau applyBattleAdmiralEffectsToUnit, applySecretaryStatBonusToUnit nhân toàn bộ chỉ số cuối chỉ lên GEAR của riêng thư ký đó.
- Phần bỏ qua: Không chạy full vitest, không chạy build theo đúng lệnh CHECKS; không sửa battleVfx.ts / BattleVfxOverlay.tsx; không bật Firebase.
- Kiểm thử PASS: npx tsc --noEmit (0 lỗi); npx vitest run (7 file: secretariesA, secretariesUi, cmdr1g, admiralsBr20, travelBr19, cmdrUi1d, mapFrontlineF2) — 7/7 file, 39/39 test PASS.
- Bước tiếp theo: Kiểm tra trực quan màn hình Hạm đội, Điều quân, Chi tiết hạm đội, Hộp thoại sĩ quan và Admin Thư ký trên trình duyệt thật (360px & desktop).
NOT checked in a real browser
