# Báo cáo LIFE-7b — Tab "Quân" của màn hình Căn cứ
- Đã xong: STEP A, ITEM 1 (Đồn trú + tuyển quỹ/ví chỉ huy + lý do khóa + switch Tự bổ sung), ITEM 2 (Lực lượng hỗ trợ sau Doanh trại + Tiếp tế), ITEM 3 (kết quả 1 dòng + giá theo cấu hình), TESTS & DOCS.
- Files thay đổi: `src/components/base/BaseForcesTab.tsx`, `src/components/base/BaseScreen.tsx`, `src/types/game.ts`, `src/engine/baseLife.ts`, `src/engine/baseEconomy.ts`, `src/store/useGameStore.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/life7b.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử PASS: `npx vitest run --reporter=dot src/components/__tests__/life7b.test.tsx src/engine/__tests__/life5.test.ts` (8/8 PASS) + `npx tsc --noEmit` & `lint_applet` (PASS).
- Tab "Quân" & danh sách ô đồn trú/hỗ trợ: `src/components/base/BaseScreen.tsx` -> `BASE_SCREEN_TABS`; `src/components/base/BaseForcesTab.tsx` -> `BaseForcesTab`, `RosterSlotList`, `getAlliedClassPool`.
- Khóa nút & kết quả 1 dòng theo cấu hình: `src/components/base/BaseForcesTab.tsx` -> `BaseForcesTab`, `mapFailureReason`.
- Ghi đè `autoRefill` từng căn cứ: `src/types/game.ts` -> `BaseLifeState.autoRefill`, `src/engine/baseLife.ts` -> `sanitizeBaseLifeState`, `src/engine/baseEconomy.ts` -> `tryAutoRefillBaseGarrison`, `src/store/useGameStore.ts` -> `setBaseAutoRefill`.
- Giữ nguyên `CURRENT_SAVE_VERSION`, battle, LIFE-7a tab Tổng quan; không bật Firebase.
NOT checked in a real browser
