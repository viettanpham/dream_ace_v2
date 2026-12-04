# BÁO CÁO TASK POPUP-FRAME-1
- Đã hoàn thành: STEP A, ITEM 1 (Config/sanitizer), ITEM 2 (frameFx helper), ITEM 3 (BattleUnitFrame + BattleScreen + CSS), ITEM 4 (Admin Hiệu ứng chiến đấu + export/import).
- Files mới: src/utils/frameFx.ts, src/components/admin/FrameFxAdminBlock.tsx, src/components/__tests__/frameFxPop1.test.tsx.
- Files sửa: src/types/game.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/utils/cardPopupQueue.ts, src/components/BattleUnitFrame.tsx, src/components/BattleScreen.tsx, src/components/AdminPanel.tsx, src/index.css, src/i18n/{vi,en}.ts, docs/CODEMAP.md.
- Kiểm thử: 6/6 files (33/33 tests) PASS (frameFxPop1, cardFramesF2b2ea, radarZoomFramesF2b2d2, cardPopStatusPop1, cardPopupZoneIconsPop2, cardPopupLane1) + npx tsc --noEmit PASS.
- Config & sanitizer: src/types/game.ts (FrameFxMode, FrameFxConfig, AdminConfig.frameFx); src/engine/migration.ts (DEFAULT_FRAME_FX_CONFIG, sanitizeFrameFxConfig, sanitizeFrameFxMaxTotal); src/store/useGameStore.ts (adminUpdateConfig, importSave).
- Pure helper & reuse: src/utils/cardPopupQueue.ts (HP_POPUP_RATIO_NORMAL, getEarliestExpiryDelayMs); src/utils/frameFx.ts (EMPTY_FRAME_FX_POPUPS, frameFxSlot, isFrameFxSignificant, selectFramePopups, syncFrameFxQueue, buildFrameFxPresetBundle, parseFrameFxPresetBundle).
- Frame UI & BattleScreen: src/components/BattleUnitFrame.tsx (BattleUnitFrame fxMode/fxPopups); src/components/BattleScreen.tsx (activeFrameFxMode, frameFxPopupsMap, renderCardUnitFrame); src/index.css (frame-fx-*, frame-preview-*).
- Admin UI & i18n: src/components/admin/FrameFxAdminBlock.tsx (FrameFxAdminBlock); src/components/AdminPanel.tsx (AdminSection id="frame-fx" trong tab battle sau card-frames); src/i18n/{vi,en}.ts (admin.battleSection.frameFx.*, admin.frameFx.*).
NOT checked in a real browser
