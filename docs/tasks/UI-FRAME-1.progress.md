# TASK UI-FRAME-1 Progress

- [x] STEP A: Create UI-FRAME-1.md and UI-FRAME-1.progress.md, read CODEMAP.md
- [x] ITEM 1: BattleScreen.tsx md+ fits viewport height, actions always visible, internal panel scroll
- [x] ITEM 2: (a) MapView forces legend manual-only via (i); (b) toasts at bottom above phone tab bar, max 2 lines on phone w/ tap to expand
- [x] ITEM 3: No "R7"/"R10" internal codes in toasts/news; localized base names in pirate season toasts, muster dialog title & group headers
- [x] ITEM 4: TopHud.tsx phone exact 2 rows (360-430px), 768-1023px readable commander name/class/level (hide EXP first)
- [x] ITEM 5: SidebarNav.tsx phone 5 tabs (GEAR, Bản đồ, Hạm đội, Chỉ huy, Thêm -> BottomSheet), neutral colour, active highlighted, labels >= 12px
- [x] ITEM 6: One-line page headers w/ (i) for Chợ, Nhân vật, Skill; Chợ header wrapping at 768-1023px; Nhân vật remove repeated Credits & GEAR redirect card
- [x] ITEM 7: MapView compact toolbar, single-line alert+N expandable banner, auto-center/zoom visible bases, phone sticky buttons under map
- [x] TESTS & CHECKS & REPORT: uiFrame1.test.tsx, update broken tests, tsc --noEmit, run touched test files, UI-FRAME-1.report.md
