# TASK LOOP-SIEGE Report
- **ITEM 0**: `BottomSheet.tsx` dùng `createPortal(..., document.body)` để tránh bị che bởi frame `z-10`; cập nhật query `document.body` cho các test dialog cũ bị ảnh hưởng bởi portal.
- **ITEM 1**: Mặc định `autoRepeatLimit` = `20` trong `useGameStore.ts`, popover `selectedLoopCount` đồng bộ theo.
- **ITEM 2**: Thêm `'until_capture'` vào `AutoRepeatLimit`; `shouldStopAutoRepeat()` giới hạn an toàn `UNTIL_CAPTURE_MAX_RUNS = 50` (`'completed'`); `startAutoRepeat` & UI fallback về `20` nếu mục tiêu là phe ta; thêm nút rộng `"Đến khi chiếm (~{wins})"` trong popover khi tấn công căn cứ chưa thuộc phe ta (`vi.ts` + `en.ts`).
- **Files changed**: `src/components/BottomSheet.tsx`, `src/types/game.ts`, `src/engine/tactics.ts`, `src/store/useGameStore.ts`, `src/components/BattleScreen.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/loopSiege.test.tsx`, `docs/CODEMAP.md`, và 17 file test cập nhật query `document.body`.
- **Checks**: `npx tsc --noEmit` PASS; 28/29 test file liên quan PASS (`152/153` tests, gồm 4/4 `loopSiege.test.tsx`; 1 fail cũ không liên quan ở `battleG3c.test.tsx:580` `combat-log-docked-cap`).
- **Browser check**: `NOT checked in a real browser`.
