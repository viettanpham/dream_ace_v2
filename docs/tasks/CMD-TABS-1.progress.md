# CMD-TABS-1 Progress
- [x] STEP A: Save `CMD-TABS-1.md` and `CMD-TABS-1.progress.md`
- [x] ITEM 1: New `BaseTab` `'fleets'` ("Hạm đội" / "Fleets") directly after Bộ chỉ huy, rendering `CommandCmdrTab` unchanged in same scroll wrapper, gated by cmdr visibility, fallback to GEAR, remove `'cmdr'` from Bộ chỉ huy, `openCommandSubTab('cmdr')` opens fleets screen
- [x] ITEM 2: Reduce Bộ chỉ huy from 11 tabs to 5 (`overview`, `inbox`, `nation`, `bases`, `military`) with stacked collapsible blocks (first open, only open mounted, no header for 1-block tab, isEnabled & badges preserved, `openCommandSubTab` + overview buttons scroll/open)
- [x] ITEM 3: Phone bottom bar replaces Thư viện with Hạm đội (column count matches items); phone-only "Thư viện" button at top of GarageView; desktop sidebar keeps Thư viện
- [x] Tests (`src/components/__tests__/cmdTabs1.test.tsx`, max 5) + fix broken clicks in older tests + checks (`command-tab-`, `nav-mobile`, `npx tsc --noEmit`) + CODEMAP + report
