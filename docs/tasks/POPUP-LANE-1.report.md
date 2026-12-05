# BÁO CÁO TASK POPUP-LANE-1
- Hoàn thành: STEP 0 + ITEM 1 (6 vùng/8 ô) + ITEM 2 (điểm bắt đầu/đáp theo lane) + ITEM 3 (cỡ chữ theo giá trị, crit +1 bậc & #ffd24a, màu theo loại) + ITEM 4 (Admin & i18n) + 5 tests.
- Files đổi: src/utils/cardPopupQueue.ts, src/types/game.ts, src/components/BattleUnitCard.tsx, src/components/AdminPanel.tsx, src/engine/migration.ts, src/store/useGameStore.ts, src/i18n/{vi,en}.ts, src/utils/__tests__/cardPopupLane1.test.ts, docs/CODEMAP.md.
- Kiểm thử: 4 file test liên quan (18/18 PASS: cardPopupLane1 5, cardPopupZoneIconsPop2 4, cardPopStatusPop1 5, popupScale 4) + npx tsc --noEmit PASS.
- Phân loại & vùng: src/utils/cardPopupQueue.ts -> CARD_POPUP_ZONES, DEFAULT_CARD_POPUP_LANE_MAP, getCardPopupLaneKind().
- Điểm đầu/cuối & hàng đợi: src/utils/cardPopupQueue.ts -> pickCardPopupStartPoint(), pickCardPopupEndPoint(), syncCardPopupQueue().
- Cỡ chữ, màu & kích thước hộp: src/utils/cardPopupQueue.ts -> getCardPopupFontSizePx(), getCardPopupColorClass(), estimatePopupBoxSize(), resolveCardPopupConfig().
- Config & lưu trữ: src/types/game.ts (AdminConfig.cardPopupLanesEnabled/LaneMap/Font*Px), src/engine/migration.ts, src/store/useGameStore.ts (CURRENT_SAVE_VERSION giữ 16).
- Card UI & Admin UI: src/components/BattleUnitCard.tsx (maxHp + fontPx + màu/tỉ lệ icon), src/components/AdminPanel.tsx (section #card-popup), src/i18n/{vi,en}.ts.
NOT checked in a real browser
