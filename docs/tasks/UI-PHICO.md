TASK UI-PHICO (Model: Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-PHICO.md (copy of this task) and docs/tasks/UI-PHICO.progress.md first, update after every ITEM, write docs/tasks/UI-PHICO.report.md at the end. If about 45 minutes have passed, finish the current ITEM, write a PARTIAL report and stop.

TOKEN SAVING: read docs/CODEMAP.md first, open only the files you need, do not reformat files.

RULES: same as docs/tasks/UI-FRAME-1.md (UI and navigation only, no engine or balance change, save version stays 16, strings in vi.ts + en.ts, no emoji, no meaning by colour alone, no right-hand info column, phone buttons >= 44px, no overflow at 360px, keep existing data-testid values unless stated here, no AI/Claude lines in commits).

Sizes to design for: 360x800, 390x800, 820x1180, 1180x820, 1440x900.

ITEM 1 - Left menu (>= 768px), SidebarNav.tsx + utils/hubNav.ts. One shared menu list in hubNav.ts used by every size. Replace the 4 hub buttons by:
- Bản đồ (map)
- group Phi cơ: Trang bị (gear), Nhân vật (garage), Kỹ năng (skill)
- group Hậu cần: Chợ (shop), Kho đồ (warehouse, keep its battle / auto-repeat lock)
- group Chỉ huy: Bộ chỉ huy (command), Hạm đội (fleets), keep the isCommandTabVisible / isFleetsTabVisible rules
- Thư viện (library)
A group header is a button with a chevron and aria-expanded; pressing it only expands / collapses the group. All groups are open by default. If the group of the current page is collapsed, its header is highlighted and shows the group's badge. Badges: unspent points on Nhân vật, open inbox count on Bộ chỉ huy. The list scrolls vertically when it is too long; the launch button and brand logo stay fixed at the bottom.
Three modes, switched by a small button at the top of the menu:
- full: icon + text, about 176px
- mini: about 64px, icons only with title tooltip on PC; on touch screens about 84px with a small label under the icon; groups separated by a thin line, always open
- hidden: the menu is gone; a handle on the left edge (at least 24x56px, 44px touch area, aria-label) brings it back. It must not cover page buttons.
Default: full at >= 1024px, mini at 768-1023px.
Remember modes and collapsed groups per device in localStorage key dreamAce.navLayout.v1 (same try/catch + sanitize pattern as utils/statusDisplayPrefs.ts, separate values for 768-1023px and >= 1024px). Not in the save.

ITEM 2 - Top bar (>= 768px), TopHud.tsx, the same three modes with its own switch button and its own remembered value, default full:
- full: as now
- mini: one thin row of about 32px: name, level, CR, WP, date, settings button, switch button
- hidden: a small handle at the top edge brings it back
It also works in battle: the freed height goes to the battlefield. The "Về căn cứ" button must always be reachable in battle: when the top bar is hidden, show it in the battle toolbar beside the "..." menu, with the same leave confirmation. Popovers and the settings sheet still open correctly. The phone top bar does not change.

ITEM 3 - Phone bottom bar (< 768px): keep the 4 entries. Pressing Phi cơ, Hậu cần or Chỉ huy opens a small panel just above the bar listing that group's pages (icon + name, 44px rows, current page marked, badges); pressing a page opens it and closes the panel. Pressing the same entry again, outside the panel, or Escape closes it. Bản đồ opens directly; a group with only one visible page also opens directly. Keep the HubTabs row on top of the pages at every size.

ITEM 4 - Page Trang bị (GearView.tsx, gear/GearStatsBox.tsx). Goal: equipment slots visible without scrolling at 390x800 and 820x1180.
- Collapsed stats box = one compact block: title, 6 stats and Mở on one line on PC / tablet; on phone 3 columns x 2 rows.
- Smaller ship: ship box about 220px high on PC, about 130px on phone and tablet portrait, beside or under the class name and power.
- On phone / tablet the five locked Extender tiles become one line, like gear-ext-locked-collapsed on PC.

ITEM 5 - Page Nhân vật (GarageView.tsx).
- Remove the box that only holds the pilot name: the name in the summary box gets an edit button with the same rename logic.
- Under the total stats add a 2-button switch: "Cộng điểm" (stat allocation, default) and "Đội hình" (3-row formation). Only one is shown at a time. Pending unconfirmed points must survive switching.
- Formation title on one line on phone; its long help text goes behind an (i) button.

ITEM 6 - Page Kỹ năng (SkillView.tsx).
- Section titles on one line, intro sentences behind (i). On phone the two buttons (Chiến thuật Auto, Mua Thẻ) share one row.
- Passive slots: show the open slots, then one line "Còn N ô khóa, ô kế mở ở Lv.X" instead of all locked tiles.
- Passive skills, and the skill shop at every size, use compact rows (icon, name, SP / level, short effect, state). The phone skill list already has this row and detail pattern: reuse it. The detail dialog holds the full text and the learn / upgrade / equip / buy-card buttons with the same rules and prices. 2 columns of rows on PC, 1 on phone.

ITEM 7 - Small leftovers of UI-MAP-BASE in MapView.tsx.
- The base name in the dialog title is cut on phone ("Trạm Tiếp Sóng A..."): let it wrap to 2 lines.
- Battle row line 2: put a space on both sides of each "·".
- Repair 2 old tests that look for the map legend without opening it first: mapFrontlineF2 test 3 and pirateMapAdmin1b test 1 (open "Chú giải" first, do not weaken assertions).

TESTS: add src/components/__tests__/uiPhico.test.tsx (group expand / collapse, three menu modes + remembered, three top bar modes, return button in battle with hidden top bar, phone panel open / choose / close, Cộng điểm / Đội hình switch keeps pending points, locked passive slots line). Update tests broken by these changes (start from uiNav4, uiFrame1, cmd1a, cmd2, batch6, topBar1, topHudDeclutter, gearUi2a, gearDesktopLayoutL1, gearPaperDollU2c1, charStats1, activeSlotsSkslotA, cardShopCard2, cardChestCard3).
KNOWN BASELINE, already failing before this task: battleRedesign 1, battleTurnQueueQ1 1, e1bEventsUi 4, eventsInfo1 1, eventsMonthB 2, eventsMonthC 4, g4bSActionStage 1, garageCharacterU2a 2, gearScrollFix1 1, moduleSocketUiExt2c 4, noticeBannerU2b 1, st1Ui 1, statusChipsG4a1 2, u1BattleLock 1, worldClockH1a2 2, worldClockUi2 1. Repair only garageCharacterU2a, gearScrollFix1 and u1BattleLock (they test the pages of this task); leave the others.

CHECKS: npx tsc --noEmit; run only the touched test files with --reporter=dot; no full suite, no production build.

REPORT: per ITEM DONE / NOT DONE, tests still failing and why, files changed, what was NOT checked in a real browser.
