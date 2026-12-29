<USER_REQUEST>
TASK UI-PHONE-MAP — Phone top bar, phone shop, map screen without a right column. UI only. Model: Helium. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/UI-PHONE-MAP.md, checklist UI-PHONE-MAP.progress.md, final report UI-PHONE-MAP.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching line ranges of files over 300 lines; one CODEMAP line per new/changed file.
RULES: do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx; do not enable Firebase; CURRENT_SAVE_VERSION stays 16; no engine, data or balance change; vi.ts + en.ts; player words "chỉ huy" / "phe ta"; no meaning by colour alone; no emoji; buttons >= 44px on phone; no horizontal overflow at 360px; keep existing data-testid; every action that exists today stays reachable; no Claude lines in commits.
ITEM 0: keep only FX-CV-FREE-ALL.report.md and UI-PHONE-MAP.* in docs/tasks.
STEP 0 (read-only, max 6 lines): phone parts of components/TopHud.tsx (standard and battle bars); tabs and filter rows in ShopScreen.tsx; map layout in MapView.tsx (the lg:grid-cols-12 block with the right column, mobile briefing sheet).

ITEM 1 — Phone top bar (< md, outside battle), two clean rows, nothing overlapping or cut:
 Row 1: avatar | pilot name, class + level, thin EXP bar (tap = popover as today) | settings button.
 Row 2: CR | WP | date/clock (full text) | event chip | nation buff chip. Large numbers use compact form (929k, 1,2M), tap shows the full number. If row 2 does not fit at 360px it wraps, never clips.
 Battle bar and md+ unchanged.

ITEM 2 — Phone shop:
 Main tabs (Mua / Bán / WP / Vật tư): 4 equal columns, full words, never cut.
 Slot and class filters: collapsed into one button "Lọc: <đang chọn>" that opens a bottom sheet with both groups and [Xong]; an active filter is written on the button. The first item card must be visible without scrolling at 360x640.
 md+ unchanged.

ITEM 3 — Map screen, PC and phone:
 Remove the right column: the map takes the full width and the remaining height.
 Tapping a base opens its details in a dialog (PC: centred, max width 720px, max height 85vh; phone: bottom sheet). Header: base name, type, level, status words, close. Footer always visible: one main [Xuất kích] button for the default mission, with the blocked reason in words when disabled. Body scrolls.
 Body: collapsible sections, only the first open: "Nhiệm vụ" (all existing mission rows with Xuất kích / Tự điều quân), "Căn cứ" (life stats, buffs, forces, siege HP/shield shown ONCE), "Tình báo". The "Vào căn cứ" button stays in the header area.
 Banners on the map that jump to a base still work (select, focus, open the dialog). Running auto missions list stays on the map screen as a compact collapsible strip.

TESTS (at most 6, components/__tests__/uiPhoneMap.test.tsx): top bar phone shows CR, WP and date; shop filter sheet filters the list and writes the choice on the button; map has no right column; tapping a base opens the dialog with the deploy button; blocked reason shown; dialog closes and the map remains. In older tests change only what fails because of the new layout.
CHECKS: that file plus TopHud / Shop / Map related test files with --reporter=dot, npx tsc --noEmit; NO full vitest, NO build.
REPORT (<= 12 lines): items done; files changed; test result; anything not possible; last line "NOT checked in a real browser".
</USER_REQUEST>
