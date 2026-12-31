TASK UI-NAV-4 (Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-NAV-4.md (copy of this task) and docs/tasks/UI-NAV-4.progress.md first, update after every ITEM, write docs/tasks/UI-NAV-4.report.md at the end.
TOKEN SAVING: read docs/CODEMAP.md first, open only the files you need, do not reformat files.
RULES: same as docs/tasks/UI-FRAME-1.md (UI and navigation only, no engine or balance change, save version stays 16, strings in vi.ts + en.ts, no emoji, no meaning by colour alone, no right-hand info column, phone buttons >= 44px, no overflow at 360px, no AI/Claude lines in commits).
Sizes to design for: 360x800, 390x800, 820x1180, 1180x820, 1440x900, 1920x1080.

ITEM 1 - Battlefield is cut (regression of UI-FRAME-1, do this first). BattleScreen.tsx battle-main-field is 324px high at 1440x900 and 244px at 1180x820, but the radar inside BattleRadarView.tsx keeps min-h-[420px], and the parent is overflow-hidden, so the lower units are invisible and cannot be reached. Fix: at md+ the radar scales to the real field height (no fixed 420px minimum), every unit of both sides is visible, no scroll. RadarStatusBoard starts collapsed when the viewport height is under 1000px (the player can still open it; then the radar shrinks again, never gets cut). The action row stays visible. Same check for card view: it scrolls inside its own area if it does not fit.

ITEM 2 - Four hubs replace the nine menu entries. Keep every BaseTab id, setActiveTab() call and deep link working; a hub is only a grouping:
- Bản đồ: map
- Phi cơ: gear, garage, skill
- Hậu cần: shop, warehouse
- Chỉ huy: command, fleets (keep the isCommandTabVisible / isFleetsTabVisible rules)
Pressing a hub opens the last tab used in it during this session (not saved), first time the first one listed. The active hub is derived from activeTab.
Phone (< 768px): bottom bar with exactly 4 hubs; remove "Thêm" and its sheet; Thư viện becomes an icon button next to Settings in the phone top bar (aria-label, 44px).
Tablet portrait (768-1023px): left rail about 84px wide, icon above label, instead of the 176px sidebar.
PC and tablet landscape (>= 1024px): current left sidebar with the 4 hubs. Thư viện stays at the bottom of the rail and the sidebar.
Inactive items use one neutral colour, only the active one is highlighted. Badges: unspent points on Phi cơ, open inbox count on Chỉ huy.

ITEM 3 - One row of tabs at the top of each hub, one shared component (HubTabs), one row only, scrolls sideways on phone with the active tab scrolled into view, never wraps:
- Phi cơ: Trang bị (gear), Nhân vật (garage), Kỹ năng (skill)
- Hậu cần: Mua, Bán, WP, Vật tư (existing shopSubTab values), Kho đồ (warehouse, keeps its battle / auto-repeat lock)
- Chỉ huy: the existing Bộ chỉ huy groups (Tổng quan, Hộp thư, Quốc gia, Căn cứ, Quân sự) plus Hạm đội (fleets)
- Bản đồ: no tab row
These rows replace the old tab rows in ShopScreen and CommandView (no double rows; keep their data-testid values on the new buttons). Remove the now duplicated page titles "Chợ", "Kỹ năng", "Nhân vật", "Bộ chỉ huy VSS", "Kho đồ & Hòm đồ"; keep their (i) help at the end of the tab row. Leave the rest of each page as it is; later tasks redesign the pages.

ITEM 4 - The map is home. startCampaign, continueCampaign and returning to base after a battle land on the Bản đồ hub instead of gear.

ITEM 5 - One way to launch. The sidebar "Xuất kích" and the "Xuất kích" inside the Settings sheet call startBattle() directly and skip the muster dialog, unlike the map button. Remove the one in Settings. The sidebar one goes to the map and runs the same launchOrOpenMuster flow for the selected base (use a session-only store request, not saved). On the map tab hide the sidebar button, because the map toolbar already has it.

ITEM 6 - Map badges. On a base node the raid timer ("2m"), operation timer ("OP 2d"), level and fight count overlap each other. Give each a fixed place around the node with no overlap, write timers in words of the current language ("2 tháng", "2 ngày"), and show at most 3 badges plus "+N".

TESTS: add src/components/__tests__/uiNav4.test.tsx (hub mapping, last-tab memory, phone 4 hubs, one tab row, launch flow, landing on map). Update only tests broken by these changes (cmd1a, cmd2, cmdTabs1, batch6, libraryChar2, warehouseViewW1b1, uiFrame1 use nav test ids).
CHECKS: npx tsc --noEmit; run only the touched test files; no full suite, no production build.
REPORT: per ITEM DONE / NOT DONE, files changed, what was NOT checked in a real browser.
