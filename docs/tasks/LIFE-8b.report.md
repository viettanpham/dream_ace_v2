# Báo cáo TASK LIFE-8b — BaseScreen tab "Nhiệm vụ" & dòng tình báo MapView
- Hoàn thành: STEP A, ITEM 1 (`BaseMissionsTab` + tab `'missions'` trên `BaseScreen`), ITEM 2 (dòng tình báo căn cứ không thuộc phe ta trên `MapView`), i18n `vi/en`, và 3 test.
- File mới/sửa: `src/components/base/BaseMissionsTab.tsx`, `src/components/base/BaseScreen.tsx`, `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/life8b.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: `life8b.test.tsx` + `life7c.test.tsx` + `life9.test.tsx` (3 file, 10/10 tests PASS); `tsc --noEmit` & `lint_applet` PASS.
- Luật mới — Tab `"Nhiệm vụ"` & điều kiện bật: `src/components/base/BaseScreen.tsx` (`BaseScreenTabId`, `BASE_SCREEN_TABS`, lọc `visibleTabs` theo `baseLifeCfg.switches.missions`).
- Luật mới — Card nhiệm vụ, đếm `/3`, rỗng & hết hạn: `src/components/base/BaseMissionsTab.tsx` (`BaseMissionsTab`, sắp `expiresDay`, `formatWorldDuration`, mô tả 4 loại + thưởng CR/WP).
- Luật mới — Hành động `"Xuất kích"` & `"Thực hiện"`: `src/components/base/BaseMissionsTab.tsx` (`handleDeployMission` gọi `startBattle` + `openBaseScreen(null)`, `handleExecuteScout` gọi `doScoutMission` + khóa nút khi thiếu 500 CR).
- Luật mới — Dòng tình báo căn cứ không thuộc phe ta: `src/components/MapView.tsx` (`baseLifeMapMemo.nodeVisuals` `intelUntil`, khối `map-briefing-intel-line` khi `switches.missions` ON và `intelUntil >= today`).
- Lưu ý: `CURRENT_SAVE_VERSION` giữ nguyên; không sửa engine/battle hay 3 tab cũ.
NOT checked in a real browser
