TASK UI-REVIEW-1 — Fixes from a full UI/UX walkthrough of every screen (phone 390x844, tablet 820x1180, PC 1440x900). Model: Helium. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/UI-REVIEW-1.md, checklist docs/tasks/UI-REVIEW-1.progress.md, tick items one by one, final report docs/tasks/UI-REVIEW-1.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching ranges of files over 300 lines; one item at a time; no re-audit; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: UI only. Do not change src/engine, battle rules, prices, or CURRENT_SAVE_VERSION (16). Strings in vi.ts AND en.ts. No AI tool names in commits. No new Admin fields. Reuse existing store actions and dialogs.
GENERAL UX RULE for every item: the main action of a row or card is on the row itself; a dialog is for details. A blocked action says why, in text, next to the button.

ITEM 1 — BLOCKER: phone battle buttons are off screen. In the phone portrait layout App.tsx (isPhoneBattle) uses min-h-[100dvh], so the page grows with the combat log and battle-manual-dock is pushed to y = 2438px in round 1 and 7243px later (screen is 844px high). The player cannot fire, use skills or shield. Fix:
 - isPhoneBattle root: h-[100dvh] overflow-hidden like the other layouts; battle-phone-layout and every flex parent down to the field get min-h-0.
 - Order top to bottom: turn queue, controls, player status, radar/card field (flex-1 min-h-0), status row, log, dock. The dock (battle-manual-dock with its skill/item buttons) is shrink-0 with pb-safe and is always fully visible.
 - Log: default "line" mode on phone (about 2 lines). "Mở rộng" = max 30dvh with its own inner scroll. It never pushes the dock. "Cửa sổ" stays.
 - The field keeps at least 38% of the height; at 390x640 the status row and the log shrink first. Card view with many units scrolls inside the field.
 - Phone top bar in battle: the pilot name is cut off ("· Striker Lv.55"). Show the name, drop the clock there.
 - Speech bubbles stay inside the field width (today one is cut at the right edge).

ITEM 2 — Loading scene (CampaignLoadingOverlay.tsx, also the banner). Remove every day count and "done / total" and the percent; no player wants to read "còn 1 ngày". Instead:
 - The ship really travels: a curved path from the lower left to a planet/base at the upper right; ship position = progress (transform only, smooth between steps), the flown part of the path is bright. Keep the star layers. Reduced motion / low perf: ship placed on the path without animation.
 - Text by progress, one line, changes at most once per second and never goes backwards: under 25% "Khởi động động cơ", 25-60% "Đang băng qua vành đai thiên thạch", 60-85% "Đã thấy căn cứ phía trước", from 85% "Gần tới rồi, chuẩn bị hạ cánh". Short load without missed days: "Đang vào chiến dịch". English equivalents.
 - Thin progress bar, no numbers. aria-label stays.
 - Banner (returning to an open tab): "Đang cập nhật tin chiến trường", bar only.

ITEM 3 — NEW src/components/RowActionButton.tsx + row structure for SkillView.tsx and ShopScreen.tsx. Today their compact rows are one big button that only opens a dialog. A button inside a button is invalid HTML, so each row becomes a <div> (same border, background, min height as now) holding two siblings:
 (a) info area: a real <button> with flex-1 min-w-0 text-left, opens the existing detail dialog; it keeps the existing data-testid (skill-row-<id>, shop-item-card-<id>, wp-card-row-<id>, wp-offer-card-<id>) and the title tooltip;
 (b) action area: RowActionButton(s), shrink-0. Remove the ChevronRight.
 RowActionButton props: label, sub (price or reason), tone 'primary' | 'secondary' | 'wp', blocked (boolean), onClick, testId. Two lines: label bold, sub smaller. min-height 44px at every size, min-width 92px, visible focus ring, active state. Blocked = muted style, aria-disabled="true"; a tap on it does nothing except opening the detail dialog. The reason is always written in text, never shown by colour alone.
 Phone (< 640px): with one action the button stays at the right of the row; with two actions they go on a second line inside the row, equal widths. The skill name may wrap to 2 lines and is never cut by the button. No horizontal overflow at 360px.

ITEM 4 — Skill rows (passive list AND active catalog). State from validateLearnOrUpgradeSkill, validateEquipSkillOnBar, validateEquipPassiveSkill; call the existing handlers handleLearnOrUpgrade, handleEquip, handleEquipPassive. One tap = one level, no confirm (the dialog has none today either).
 - ok, level 0: "Học" + price. ok, level >= 1: "Nâng Lv.<next>" + price. Price "41 WP" or "270 CR" by tier.
 - insufficient_credits / insufficient_wp: blocked, same label, sub "Thiếu <n> CR" / "Thiếu <n> WP" (n = price minus wallet).
 - level_too_low: blocked, sub "Cần GEAR cấp <n>".
 - missing_card: if isCardInWpShopStock then tone wp "Mua thẻ" / "Chợ WP" -> openWarPointShop(); else blocked "Cần thẻ" / "Chưa có bán".
 - max_level: no button, text "Đã tối đa".
 - learned and not equipped: extra secondary button "Lắp" before the upgrade button, shown only when the equip validation is ok. No free slot: do not show it.
 The row must update in place: after a tap the level, effect text, price and wallet change at once, scroll position and filter stay, no dialog opens. Rapid taps are safe: each tap reads the current store state.
 The feedback message: check that it is visible where the player is scrolled. If it only renders at the top of the page, show it as the existing toast/notice style fixed near the bottom, above the phone bottom bar, aria-live="polite", gone after 3 seconds, and it must not cover the action buttons of the last rows or shift the layout.

ITEM 5 — Shop rows, same pattern, existing handlers and existing confirm dialogs unchanged:
 - equipment (Mua tab): "Mua" + price CR -> handleBuy(item). Sold out: text "Đã bán", no button. Not enough: blocked "Thiếu <n> CR". Cargo full: blocked "Kho đầy".
 - WP offers: "Mua" + price WP -> handleBuyWpOffer(offer) (mystery boxes still open their confirm box).
 - WP skill cards: "Mua" + price WP -> handleBuyOpeningCard; owned: secondary "Tới kỹ năng" -> skill tab, as in the dialog.
 Remove the price from the old place in the row when the button now shows it, so it is not written twice.
 Rows that already have their own action button (sell list, skill chests, supplies) stay as they are.

ITEM 6 — Warehouse item sheet (WarehouseView.tsx). Today a tapped item offers only "Chuyển sang Kho". For an item in the box (Hòm đồ), the sheet shows: compare line with the item equipped in that slot on the active GEAR (same helper as the shop detail); primary "Trang bị cho <GEAR>" (equipItem; blocked with its reason from the existing validation); secondary "Bán" + price (sellItem, same confirm rule as the shop sell list, blocked when locked or equipped), "Khóa" / "Mở khóa" (toggleItemLock), "Cất vào kho" (existing move). Item in the warehouse: "Lấy về hòm đồ" as primary. Buttons 44px high.
 After buying equipment, the notice in ShopScreen gets a "Trang bị ngay" button for that exact item when it can be equipped.

ITEM 7 — Map sortie. A base like Kestrel lists patrol under "Trận có thể đánh" while "Xuất kích" is dead and the reason sits at the very bottom.
 - Options that cannot be started go to a second group "Chưa đánh được", each with its reason on the option itself. Preselect the first startable option.
 - No startable option: replace the dead orange button by one text line with the reason, and keep "Tự điều quân" if it is allowed.
 - The base selected by default on the map (and used by map-header-deploy-btn / map-phone-deploy-btn) is one that can be attacked or defended now, if any exists.
 - Phone map: the 6 base network is drawn about 60px high per row with labels that cannot be read. On phone portrait start zoomed in on the selected base so that base labels are at least 11px on screen, pan to see the others; the expand button still shows everything. Tablet portrait: fit the network to the frame width and reduce the empty frame height.

ITEM 8 — Command > Bases table on PC (CommandBasesTab.tsx): the table is 1776px wide in a 1068px frame, rows are 141-317px high, so the funds and all later columns are cut off. Use the compact card list for every width below 1800px, in 2 columns from 1024px: line 1 name, level, policy, safety; line 2 funds, income, forces; line 3 current building work. The rest opens with the existing chevron. No sideways scroll.

ITEM 9 — Phone space.
 - Skill page: 7 empty active slots and 12 empty passive slots fill almost 2 screens. Show filled slots, then ONE tile "+ N ô trống"; tapping it (or any empty slot on PC) scrolls to the skill list with learned, not equipped skills first; if there are none, to the skills that can be learned now. PC: slots become one compact row of at most 48px high tiles.
 - Hub tabs on phone: shop tabs use the short labels already used on the warehouse page (Mua, Bán, WP, Vật tư, Kho đồ) so that all 5 fit in 390px. Command tabs: a visible fade at the edge that has more tabs.
 - Battle result: item names wrap to 2 lines instead of "Khoang ..."; on PC the dropped items move to the empty left column.

ITEM 10 — Small texts.
 - PC top bar: the gear button is labelled "Hiệu ứng" but opens "Chỉ huy & Cài đặt". Label it "Cài đặt".
 - Settings dialog: three collapsed groups "Hiển thị trận", "Hiệu ứng", "Nâng cao" (debug, badge layout, chip sizes, rows, icon table, effect test); language, sound, view and save stay on top. ON / OFF become the same switch everywhere.
 - Base screen: auto orders show "Đang bật" next to a button that also says "Bật". Use one switch. "[-]" / "[+]" become chevrons. "Level 12" becomes "Cấp 12".
 - GEAR slot dialog has both "Gỡ ra / Thay" and "Tháo đồ". Keep one "Thay" and one "Tháo".
 - Phone top bar shows 30M for 29.887.041. Round down with one decimal: 29,8M.
 - Numbers use the UI language, not the browser: one helper formatNumber(lang, n) in src/i18n, vi 29.887.041, en 29,887,041. Use it in SkillView, ShopScreen, SupplyShopPanel, TopHud, TitleScreen and the battle result only.

TESTS (max 14, src/components/__tests__/uiReview1.test.tsx):
 - phone battle: root has a fixed height class, dock is outside the scrolling log and is the last block, log defaults to line mode;
 - loading: text for 10 / 40 / 70 / 95 percent, no digits in the overlay, text never goes back;
 - skill row button upgrades one level, takes the price once, opens no dialog; info area opens the dialog and spends nothing; blocked by money and by GEAR level shows the reason; missing card goes to the WP shop; "Lắp" works;
 - shop "Mua" buys once, a sold-out row has no buy button; no <button> inside a <button> in Skill and Shop;
 - warehouse sheet equips, sells, locks; a locked item cannot be sold;
 - a blocked map option shows its reason and is not preselected.
Update existing tests only where they depend on the old markup (shopAndIcons, uiHaucanChihuy, uiPhico, cardShopCard2, loadFix1Ui, warehouseViewW1b1, uiMapBase, battle phone tests).
CHECKS: uiReview1 + those test files --reporter=dot; npx tsc --noEmit. NO full vitest, NO build.
REPORT (<= 16 lines): items done, files, tests, what was skipped; last line "NOT checked in a real browser".
END OF UI-REVIEW-1
