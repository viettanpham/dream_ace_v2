# TOPBAR-1 Report
- STEP 0: read TopHud (:298-643 left/center/right, handleBrandTap :217, settings app.title :832) and SidebarNav (:216).
- ITEM 1: added 32px round pilot avatar (`tophud-pilot-avatar`), pilot + gear Lv, md+ 96-112px EXP bar w/ numbers (`tophud-exp-text`) + phone tap popover (`tophud-exp-phone-btn`/`tophud-exp-popover`), and icon-only `Coins`/`Award` CR/WP (`aria-label`/`title`).
- ITEM 2: world clock chip (`tophud-world-clock`) renders 1 desktop line (`formatClockDateTime`), moves `formatNextMonth` into `title`, keeps `phoneClockText`.
- ITEM 3: moved `tophud-brand-logo` wordmark out of TopHud into `SidebarNav` bottom group (`sidebar-bottom-group` under deploy) and wired `handleBrandLogoTap()` in Settings (`tophud-settings-brand-logo`).
- ITEM 4 & 5: right controls icon-only `h-9 w-9` on `md+` (`fx.sectionTitle` from `xl`), no logo in phone battle header (`tophud-phone-battle`).
- Files: TopHud.tsx, SidebarNav.tsx, topBar1.test.tsx, battleRedesign.test.tsx, f2aPlus.test.tsx, worldClockH1a2.test.tsx, worldClockUi2.test.tsx.
- Tests: topBar1(4) + topHudDeclutter(3) + worldClockUi2(6) + f2aPlus(11) + battleRedesign(5) + batch6(5) + worldClockH1a2 test 2 -> 35 passed; npx tsc --noEmit -> 0 errors.
NOT checked in a real browser
