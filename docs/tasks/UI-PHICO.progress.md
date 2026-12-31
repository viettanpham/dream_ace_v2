# TASK UI-PHICO Progress

- [x] STEP A: Create UI-PHICO.md and UI-PHICO.progress.md, inspect CODEMAP.md and target files
- [x] ITEM 1: Left menu (>= 768px) — shared hubNav.ts list, collapsible groups, badges, 3 modes (full/mini/hidden) + localStorage dreamAce.navLayout.v1
- [x] ITEM 2: Top bar (>= 768px) — 3 modes (full/mini/hidden) + battle handle + battle toolbar "Về căn cứ" when hidden
- [x] ITEM 3: Phone bottom bar (< 768px) — 4 entries with popup group panel above bar
- [x] ITEM 4: GearView + GearStatsBox — compact collapsed stats box, smaller ship box, 1-line locked Extender tiles on phone/tablet
- [x] ITEM 5: GarageView — inline pilot rename, "Cộng điểm"/"Đội hình" switch keeping pending points, 1-line formation title + (i)
- [x] ITEM 6: SkillView — 1-line headers + (i), 1-row phone buttons, 1-line locked passive slots, compact rows (2 cols PC / 1 phone) for passive & skill shop
- [x] ITEM 7: MapView leftovers (2-line dialog title on phone, spaces around "·" in battle row line 2) + repair mapFrontlineF2 test 3 & pirateMapAdmin1b test 1
- [x] TESTS & CHECKS & REPORT: uiPhico.test.tsx, update broken tests, repair garageCharacterU2a/gearScrollFix1/u1BattleLock, tsc --noEmit, dot tests, CODEMAP, UI-PHICO.report.md
