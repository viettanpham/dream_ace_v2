# Báo cáo LIFE-7a — Màn hình Căn cứ & tab "Tổng quan"
- Đã xong: STEP A, ITEM 1 (overlay toàn màn hình + header + chip đặc điểm/an ninh + tabs mở rộng), ITEM 2 (tab Tổng quan 2 cột PC / 1 cột cuộn trang mobile), ITEM 3 (tự đóng khi rời bản đồ hoặc mất phe ta), TESTS & DOCS.
- Files thay đổi: `src/components/base/BaseScreen.tsx`, `src/components/base/BaseOverviewTab.tsx`, `src/utils/worldNewsFormat.ts`, `src/components/MapView.tsx`, `src/App.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/life7a.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử PASS: `npx vitest run --reporter=dot src/components/__tests__/life7a.test.tsx src/components/__tests__/life9.test.tsx` (7/7 PASS) + `npx tsc --noEmit` & `lint_applet` (PASS).
- Quy tắc mở/đóng & đăng ký nút bản đồ: `src/components/base/BaseScreen.tsx` -> `BaseScreen` (`registerBaseScreen(true)`, chỉ mở khi `faction === 'allied'` & có `sector.life`, đóng qua `Esc` / `"← Bản đồ"`).
- Header sao cấp, đặc điểm tooltip & an ninh: `src/components/base/BaseScreen.tsx` -> `BaseScreen`, `formatTraitEffectLines`, `BASE_SCREEN_TABS`.
- Tự đóng khi rời bản đồ / đổi phe: `src/components/base/BaseScreen.tsx` -> `BaseScreen` (`useEffect` kiểm tra `!isValidOpen`) và host `src/App.tsx` -> `AppShell` (`ErrorBoundary` bọc `<BaseScreen />`).
- Tab "Tổng quan" & tính tăng dân/quỹ/tin tức: `src/components/base/BaseOverviewTab.tsx` -> `BaseOverviewTab`, `computeProjectedDailyPopGrowthPct`, dùng chung `src/utils/worldNewsFormat.ts` -> `formatWorldNewsEntry`.
- Dữ liệu save (`CURRENT_SAVE_VERSION`), engine, battle giữ nguyên; không bật Firebase.
NOT checked in a real browser
