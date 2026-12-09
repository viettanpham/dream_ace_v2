# TASK FOE-3b Report
- Đã xong: ITEM 1 (bật tab Tình báo), ITEM 2 (thẻ thương nhân có mặt + chọn nguồn trả + mua + báo thiếu CR/WP + BaseLinkChip), ITEM 3 (chip sự kiện thương nhân), ITEM 4 (thẻ vắng mặt + nút triệu tập + cooldown), ITEM 5 (chấm tab Tình báo + dòng Tổng quan → Xem).
- File thay đổi: src/components/command/CommandView.tsx, src/components/command/CommandIntelTab.tsx, src/components/command/CommandOverviewTab.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/foe3b.test.tsx (mới), docs/CODEMAP.md.
- Kiểm thử: foe3b.test.tsx PASS 4/4; cmd1a.test.tsx 3/5 (2 FAIL sẵn có không liên quan: nav-desktop-command do tab Sự kiện luôn bật & 'Phó quan'->'Quyền quản lý'); npx tsc --noEmit PASS (0 lỗi).
- Quy tắc ITEM 1: src/components/command/CommandView.tsx (COMMAND_TABS -> intel.isEnabled bật khi nation.switches.intelMerchant).
- Quy tắc ITEM 2–3: src/components/command/CommandIntelTab.tsx (CommandIntelTab -> intel-merchant-card, isVisible ẩn tên căn cứ chưa lộ, handleBuyItem, merchantEventChips từ getActiveEvents).
- Quy tắc ITEM 4: src/components/command/CommandIntelTab.tsx (CommandIntelTab -> pauseUntilDay, getSummonStatus, formatEventWorldDays + formatDurationHuman, summonIntelMerchant).
- Quy tắc ITEM 5: src/components/command/CommandView.tsx (merchantPresent -> command-tab-intel-dot, onOpenIntel) & src/components/command/CommandOverviewTab.tsx (CommandOverviewTab -> command-overview-merchant-line).
- Chuỗi dịch: src/i18n/vi.ts & src/i18n/en.ts (command.intel.merchant.*, command.overview.merchantLine/merchantViewCta).
- Bước tiếp theo: nghiệm thu hiển thị mobile 360px / desktop trên trình duyệt thật hoặc chuyển sang task kế tiếp.
NOT checked in a real browser
