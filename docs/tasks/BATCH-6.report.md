# BATCH-6 Report
- Đã hoàn thành: STEP A, PART A (A1–A3 Hỗ trợ chiến binh VSS), PART B (B1 Sidebar màu + Thư viện xuống cuối), PART C (C1–C3 Toast/Banner 5s + độ đậm nền 80%), PART D (D1 nén 802 file task cũ).
- Files thay đổi: BattleResultDialog.tsx, TopHud.tsx, StarterSupportAdminBlock.tsx, adminSectionMeta.ts, AdminPanel.tsx, SidebarNav.tsx, src/utils/bannerStyle.ts, src/types/game.ts, src/engine/migration.ts, src/store/useGameStore.ts, EventToastWatcher.tsx, App.tsx, Notice.tsx, AutoRepeatDialogs.tsx, vi.ts, en.ts, batch6.test.tsx, CODEMAP.md.
- Kiểm thử: PASS vitest --reporter=dot src/components/__tests__/batch6.test.tsx (5/5) + src/engine/__tests__/starterSupA.test.ts (4/4) & npx tsc --noEmit (exit 0).
- Hỗ trợ chiến binh VSS (PART A): BattleResultDialog (battle-result-starter-support), TopHud (event-hud-starter-support-cap), StarterSupportAdminBlock + AdminPanel (#starter-support).
- Menu trái có màu (PART B): SidebarNav.tsx (SIDEBAR_ITEM_COLORS, sidebar-bottom-group cho Thư viện phía trên Xuất kích, mobile tab border cùng màu).
- Cấu hình tự tắt chung (C1): tái sử dụng adminConfig.noticeDurationSec (src/engine/migration.ts: DEFAULT_NOTICE_DURATION_SEC = 5, applyBannerDefaultsV1Migration 10->5); cũ đã dùng bởi GearView.tsx -> Notice.tsx và AdminPanel.tsx (#notice-banner).
- Toast sự kiện & độ đậm nền (C2/C3): EventToastWatcher.tsx (1 setTimeout dismissSec*1000, top-[60px] md:top-[64px] left-1/2), src/utils/bannerStyle.ts (getBannerBackground, sanitizeBannerOpacityPct = 80) áp cho EventToastWatcher, App.tsx (battleLaunchToast), Notice.tsx, AutoRepeatDialogs.tsx (AutoRepeatToast).
- Nén tasks (PART D): docs/_archive/tasks-archive-2026-12-07.zip (1.1M / 1.099.747 bytes, đã kiểm khớp 802 file qua zipfile & unzip -l trước khi xóa; docs/tasks còn 27 file của 9 ID giữ lại).
- Lưu ý: CURRENT_SAVE_VERSION giữ nguyên 16; không sửa battleVfx.ts / BattleVfxOverlay.tsx / test cũ.
Anh tải file này về lưu, rồi xoá khỏi repo
NOT checked in a real browser
