# TOPBAR-1 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only: TopHud standard header (:298-643) has Left (`tophud-brand-logo` + mobile pilot/Lv), Center (desktop pilot/class/Lv + lg `StatBar` + Credits/`CR` + `Award`/WP), Right (`tophud-world-clock` 2-line + `tophud-event-chip` + return + admin + mute + settings `lg` label); `handleBrandTap` (:217) is on both phone-battle & standard `tophud-brand-logo`; settings dialog renders `app.title` at :832 (`requestExitBattle('TITLE')`).
- [x] ITEM 1 — Left block: avatar + pilot/gear Lv + EXP bar w/ numbers (md+ + phone tap popover) + CR/WP icons
- [x] ITEM 2 — World clock chip: single line (formatClockDateTime), formatNextMonth in title/tooltip
- [x] ITEM 3 — Move DREAM ACE wordmark out of TopHud into SidebarNav bottom & settings dialog (handleBrandTap + tophud-brand-logo)
- [x] ITEM 4 — Right block: clock chip | events chip | <=3 icon buttons (admin, mute, settings)
- [x] ITEM 5 — Phone battle header check (:236-295): no logo, keep menu & event chip
- [x] TESTS — Write/run 4 tests in topBar1.test.tsx & update impacted old tests only where old markup moved/removed
- [x] FINAL — Related tests (`--reporter=dot`), `npx tsc --noEmit`, append `docs/CODEMAP.md`, write & print report
