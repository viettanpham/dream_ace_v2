# GEAR-UI-2a Progress
- [x] STEP A: Save `GEAR-UI-2a.md` and `GEAR-UI-2a.progress.md`
- [x] ITEM 1: Remove desktop right column (`lg:col-span-5` `gear.detailHeading`), full width top-to-bottom layout, wider desktop slot tiles (max 2 lines)
- [x] ITEM 2: Collapsible GEAR chooser box (`GearChooserBar.tsx`), default collapsed, localStorage remembered, `[Mở]`/`[Thu gọn]`
- [x] ITEM 3: Single collapsible stats box (`src/components/gear/GearStatsBox.tsx`), default collapsed, localStorage remembered, 6 summary / 13 expanded with lucide icons, critDamage formula, nothing over ship
- [x] ITEM 4: `BottomSheet.tsx` `dock="bottom"` (50dvh, inner scroll, no dim/blur, `[X]`/Esc); open `renderDetailContent` + compare table inside docked dialog on slot/cargo tap (desktop & phone)
- [x] ITEM 5: Radar rings & glow inside ship box only, centred on ship at every width
- [x] Tests (`src/components/__tests__/gearUi2a.test.tsx`, max 5) + gear tests + `npx tsc --noEmit` + CODEMAP + report
