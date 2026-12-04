CMD-2 — Hoàn tất: ITEM 1 (tab "Quỹ quốc gia"), ITEM 2 (tab "Hộp thư" + huy hiệu đỏ sidebar/tab), ITEM 3 (BaseSituationDialog khi bấm chip căn cứ trong Hộp thư).
Files changed: src/components/command/CommandFundTab.tsx (NEW), src/components/command/CommandInboxTab.tsx (NEW), src/components/command/BaseSituationDialog.tsx (NEW), src/components/command/CommandView.tsx, src/components/SidebarNav.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/cmd2.test.tsx (NEW).
Tests: vitest cmd2/cmd1a/cmd1b/nat4 19/19 PASS + tsc --noEmit PASS + lint PASS (switches OFF ẩn tab/huy hiệu mới, save v16 giữ nguyên).
Rules — Tab Quỹ quốc gia & tổng hợp tháng trước: src/components/command/CommandFundTab.tsx (CommandFundTab, summarizeLastMonthLedger) + cổng economy trong src/components/command/CommandView.tsx (COMMAND_TABS).
Rules — Nạp/Rút quỹ & hạn mức 3%: src/components/command/CommandFundTab.tsx gọi transferCommanderToNation, withdrawNationToCommander & getNationWithdrawRemainingLimit; sổ cái 20 dòng với BaseLinkChip.
Rules — Tab Hộp thư & xử lý yêu cầu: src/components/command/CommandInboxTab.tsx (CommandInboxTab) + src/components/command/BaseSituationDialog.tsx (dispatchInboxDecision).
Rules — Huy hiệu đỏ số thư chờ: src/components/SidebarNav.tsx (SidebarNav) & src/components/command/CommandView.tsx (CommandView) chỉ hiện khi subsidyInbox/council bật và count > 0.
Rules — Hộp thoại tình hình căn cứ: src/components/command/BaseSituationDialog.tsx (BaseSituationDialog) đọc dữ liệu kinh tế/an ninh/giao tranh/trưởng căn cứ sẵn có, quyết định đóng hộp thoại & "Xem trên bản đồ".
NOT checked in a real browser
