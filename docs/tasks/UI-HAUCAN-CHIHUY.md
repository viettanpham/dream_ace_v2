TASK UI-HAUCAN-CHIHUY (Model: Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-HAUCAN-CHIHUY.md (copy of this task) and docs/tasks/UI-HAUCAN-CHIHUY.progress.md first, update after every ITEM, write docs/tasks/UI-HAUCAN-CHIHUY.report.md at the end. If about 45 minutes have passed, finish the current ITEM, write a PARTIAL report and stop.

TOKEN SAVING: read docs/CODEMAP.md first, open only the files you need, do not reformat files.

RULES: same as docs/tasks/UI-FRAME-1.md (UI and navigation only, no engine, price or balance change, save version stays 16, strings in vi.ts + en.ts, no emoji, no meaning by colour alone, no right-hand info column, phone buttons >= 44px, no overflow at 360px, keep existing data-testid values unless stated here, no AI/Claude lines in commits).

Sizes to design for: 360x800, 390x800, 820x1180, 1180x820, 1440x900.

ITEM 1 - Fix leftovers of UI-PHICO (do this first).
- GearView gear-ship-box: on phone and tablet portrait the ship is cut at the top and bottom. The whole ship must fit inside the 130px box at every size.
- FormationEditor on phone: the title and the (i) button are pushed out of view by the auto-arrange button. Show the title "Đội hình" and (i) on the first line, capacity and the auto-arrange button on the second.
- Sidebar mode button: its label shows the current mode ("Đầy đủ"), which reads like an action. Show an icon with title / aria-label naming what the press does ("Thu nhỏ menu", "Ẩn menu"). Same for the top bar mode button.
- Mini sidebar: the badge covers the icon. Put it at the icon's corner so the icon stays readable.
- "Mở thanh trên" handle: its text is cut at the top edge. Show it fully.
- Phone: while a group panel is open only that entry looks pressed; the current page's entry keeps only its thin line.
- Hạm đội menu icon looks like coins: use a ship / fleet style lucide icon.
- Two tests this caused: cmdTabs1 test 5 (old selector) and formationEditor "keeps all interactive tap targets" (new text under 13px: raise the text size, do not weaken the test).

ITEM 2 - Shop "Hàng đang bán" and "Bán" (ShopScreen.tsx).
- One toolbar line instead of two boxes: restock note, cargo count, one "Lọc" button showing the active filters, item count, "Làm mới". On phone it may take 2 lines.
- "Lọc" opens the existing filter sheet at every size (slot + class); remove the two always-visible rows of filter buttons on tablet and PC. Active filters appear as removable chips.
- Tablet and PC use the compact rows the phone already has (icon, name in rarity colour plus rarity word, slot, tier, level, roll %, main stats, better / worse than the equipped item in words or signs, price): 2 columns at >= 1024px, 1 column below. Pressing a row opens the existing detail sheet with full stats, comparison, level warning and the buy button. Same purchase rules, prices and confirmations. The black market offer stays on top as one highlighted row.
- "Bán" uses the same rows; keep unequip, unlock and sell actions.

ITEM 3 - Shop "WP" and "Vật tư" (ShopScreen.tsx, SupplyShopPanel.tsx).
- WP: remove the big intro box; its text goes behind the (i) button and the balance is already in the top bar. Offers and skill cards use compact rows at every size, 2 columns at >= 1024px, with the existing detail sheet.
- Vật tư: put a 2-button switch at the top, "Mua bằng CR" / "Mua bằng WP", showing one area at a time (vouchers belong to WP). One line per item: icon, name, effect, stock, owned, price; the quantity buttons x1 / x5 / x10 / MAX stay on the right on PC and under the line on phone. Show the reason ("Thiếu CR") once per item. Merge the two refresh lines into one.

ITEM 4 - Kho đồ (WarehouseView.tsx).
- Remove the empty toolbar box: the slot filter and "Chuyển tất cả đồ không dùng" sit on one line.
- Item cells about 72px high instead of 112px. The "Đang trang bị" label must not cover the slot name; an equipped cell uses a label, not a full green fill.
- Cards, vouchers and boxes: 2 columns of rows at >= 1024px.

ITEM 5 - Hạm đội: all fleets in one place (HangarScreen FleetsHubView, CommandView.tsx, CommandFleetTab.tsx, CommandCmdrTab.tsx).
- The Hạm đội page gets a 2-button switch at the top: "Hạm Commander" (CommandCmdrTab, default) and "Hạm chính quy" (CommandFleetTab). Each button is shown only when its switch is on; the page and its menu entry are visible when at least one is on.
- Remove the 'fleet' section from Bộ chỉ huy > Quân sự. That tab now only holds intel, so its label becomes "Tình báo" (keep test id command-tab-military and the merchant dot).
- openCommandSubTab('fleet', fleetId) from the library and other places must open Hạm đội > Hạm chính quy and focus that fleet; 'cmdr' opens Hạm Commander; 'intel' still opens the intel tab.
- Hạm chính quy on phone is broken: names and text are squeezed into a very narrow column next to the buttons. Card layout below 1024px: name + type + GEAR on line 1, admiral and place on line 2, buttons on their own row under the text. Same for the summary box on top.

ITEM 6 - Bộ chỉ huy > Tổng quan (CommandOverviewTab.tsx).
- First block "Việc cần xử lý": one line per open matter with one button that goes to the right place: open inbox letters (count, nearest deadline), own bases under attack (opens the map on that base), commander wallet short for fleet upkeep, intel merchant present, empty base manager seats. Use existing selectors only, no new engine rule. If there is nothing: one line "Không có việc cần xử lý".
- Then one compact box: national fund, monthly change, bases, managers, staff salary, support. The two leaders become two short lines that expand for details.
- Remaining blocks (campaigns, events, news, log) stay collapsed under it. Inside a tab with one visible block there is no extra frame with its own Thu gọn header.
- Show times such as "Còn 2.9979 ngày" in the inbox as days and hours ("còn 2 ngày 23 giờ").

TESTS: add src/components/__tests__/uiHaucanChihuy.test.tsx (one filter button at PC width; row opens detail and buys; CR / WP switch; fleet switch and openCommandSubTab('fleet', id); no fleet section in Bộ chỉ huy; "Việc cần xử lý" lines and the empty line). Update tests broken by these changes (start from shopAndIcons, supplyShopUiCs3b, supplyShopV2b, supplyShopConfirm, supplyCrateShopSupGenB, cardShopCard2, cardChestCard3, levelFloor3b, warehouseViewW1b1, warehouseQuickSellW1b2, commandFleetTabBr21, cmdTabs1, cmd1a, cmd1b, cmd2, cmd3, foe2, foe3b, eventsInfo1, uiNav4, libraryAdmiralsBr22, cmdrUi1a, cmdr2a1).
KNOWN BASELINE, already failing and NOT part of this task: baseSiegeUiB 3, batch4 2, battleRedesign 1, battleTurnQueueQ1 1, e1bEventsUi 4, eventsInfo1 1, eventsMonthB 2, eventsMonthC 4, foe2 1, foeEcon2 2, formationEditor "renders 3 horizontal rows" 1, g4bSActionStage 1, life7a 1, life8b 1, life9 1, mapForces1 1, mapM1 1, moduleSocketUiExt2c 4, noticeBannerU2b 1, st1Ui 1, statusChipsG4a1 2, takeoverBr8 1, worldClockH1a2 2, worldClockUi2 1. Leave them. supplyShopUiCs3b 1 also fails already: repair it because it tests a page of this task. Do not weaken assertions.

CHECKS: npx tsc --noEmit; run only the touched test files with --reporter=dot; no full suite, no production build.

REPORT: per ITEM DONE / NOT DONE, tests still failing and why, files changed, what was NOT checked in a real browser.
