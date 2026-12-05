# CMD-2 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — `CommandFundTab.tsx` ("Quỹ quốc gia" tab, balance, last month ledger summary, deposit/withdraw forms, remaining withdraw limit, 20-line newest-first ledger with `BaseLinkChip`) + `COMMAND_TABS` gate
- [x] ITEM 2 — `CommandInboxTab.tsx` ("Hộp thư" tab, open items first, risk chips, remaining deadline, 4 decision buttons + failure reason, collapsed closed items) + red open-item badge on `"Hộp thư"` tab and `SidebarNav` `"Bộ chỉ huy"`
- [x] ITEM 3 — `BaseSituationDialog.tsx` ("Tình hình căn cứ · <base>", economy/security/clash-or-raid/manager sections, 4 decision buttons closing dialog, `"Xem trên bản đồ"`) + click handler in `CommandInboxTab` + i18n (`vi.ts` & `en.ts`)
- [x] TESTS & REPORT — Write `src/components/__tests__/cmd2.test.tsx` (5 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/CMD-2.report.md`
