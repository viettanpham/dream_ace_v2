TASK UI-FRAME-1 (Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-FRAME-1.md (copy of this task) and docs/tasks/UI-FRAME-1.progress.md first. After every ITEM, update progress. At the end write docs/tasks/UI-FRAME-1.report.md.
TOKEN SAVING: read docs/CODEMAP.md first, open only the files you need, do not reformat files.

RULES: UI only, no engine or balance changes. CURRENT_SAVE_VERSION stays 16. Do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx. No Firebase. All strings in vi.ts and en.ts. Player words "chỉ huy" / "phe ta". No emoji; no meaning by colour alone. No horizontal overflow at 360px. Phone buttons >= 44px. No right-hand info column. Keep existing data-testid values. No AI/Claude lines in commits.

Check sizes for every ITEM: 390x800, 820x1180, 1180x820, 1440x900, 1920x1080.

ITEM 1 - Battle actions always visible (BattleScreen.tsx). Today at 1440x900 and 1180x820 the "Khai hỏa" button sits at y 935-980, below the screen. At md+ the battle screen must fit the viewport height without page scroll: the battlefield shrinks, the commander action row (attack, shield, skills, supplies) is always visible under it, the combat log and status list scroll inside their own panels. Phone layout unchanged.

ITEM 2 - Popups. (a) MapView.tsx: the forces legend never opens by itself; it opens only from the (i) button. So it can never stack on the month report. (b) Toasts (EventToastWatcher.tsx and other auto-close toasts) must not cover the top bar, page titles or action buttons: show them at the bottom, above the phone tab bar, max 2 lines on phone with tap to expand.

ITEM 3 - Player text. No internal codes like "R7" / "R10" in toasts and news (write "bậc {rank}" / "rank {rank}"). Base names shown in toasts (pirate season), muster dialog title and group headers must use the same localized name as the map, never the English catalog name.

ITEM 4 - Top bar (TopHud.tsx). Phone outside battle: exactly 2 rows at 360-430px, never a third row; event and nation-buff chips stay on row 2 (number only if needed). At 768-1023px the commander name, class and level must be readable (no "V. St..."): hide the EXP numbers first.

ITEM 5 - Phone tab bar (SidebarNav.tsx, < 768px): exactly 5 tabs: GEAR, Bản đồ, Hạm đội, Chỉ huy, Thêm. "Thêm" opens a BottomSheet with Kho đồ, Nhân vật, Skill, Chợ, Thư viện (keep locked/disabled states and badges; "Thêm" shows a badge if one of its entries has one). One neutral colour, only the active tab highlighted, labels >= 12px. md+ sidebar unchanged.

ITEM 6 - One-line page headers for Chợ, Nhân vật, Skill: title on one line, the long description moves behind an (i) button. The Chợ header must not break into one word per line at 768-1023px: actions wrap below the title. Nhân vật: remove the repeated Credits and the "GEAR đang dùng" redirect card.

ITEM 7 - Map (MapView.tsx). All sizes: one compact toolbar (layer buttons, income, "Qua tháng", attack button) instead of the large title card with description. Alerts and banners merge into one line showing the most urgent one plus "+N" (tap to expand). The map takes the remaining height, and on open the visible bases are centred and zoomed to fill it (no cluster in a corner, no base cut at the edge). Phone: the two sticky buttons sit under the map, not over it.

TESTS: update only tests broken by these changes; add src/components/__tests__/uiFrame1.test.tsx covering ITEMs 2a, 3, 5, 6.
CHECKS: npx tsc --noEmit; run only the touched test files; no full suite, no production build.
REPORT: per ITEM DONE / NOT DONE, files changed, and what was NOT checked in a real browser.
