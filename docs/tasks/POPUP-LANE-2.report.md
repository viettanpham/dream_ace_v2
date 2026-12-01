# BÁO CÁO TASK POPUP-LANE-2
- Hoàn thành: STEP 0 + ITEM 1 (cardPopupFlightDir 'out' | 'in', mặc định 'out') + ITEM 2 (Admin UI & i18n) + 3 tests.
- Files đổi: src/utils/cardPopupQueue.ts, src/types/game.ts, src/components/BattleUnitCard.tsx, src/engine/migration.ts, src/store/useGameStore.ts, src/components/AdminPanel.tsx, src/i18n/{vi,en}.ts, src/utils/__tests__/cardPopupLane1.test.ts, docs/CODEMAP.md.
- Kiểm thử: 4 file test (21/21 PASS: cardPopupLane1 8, cardPopupZoneIconsPop2 4, cardPopStatusPop1 5, popupScale 4) + npx tsc --noEmit PASS.
- Luật hướng bay: src/utils/cardPopupQueue.ts -> CardPopupFlightDir, sanitizeCardPopupFlightDir(), resolveCardPopupConfig(), pickCardPopupStartPoint(), syncCardPopupQueue().
- Config & UI: src/types/game.ts (AdminConfig.cardPopupFlightDir), src/engine/migration.ts, src/store/useGameStore.ts, src/components/BattleUnitCard.tsx, src/components/AdminPanel.tsx (#card-popup), src/i18n/{vi,en}.ts.
NOT checked in a real browser
