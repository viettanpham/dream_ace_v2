# TASK UI-NAV-4 Progress

- [x] STEP A: Create UI-NAV-4.md and UI-NAV-4.progress.md, inspect CODEMAP.md
- [x] ITEM 1: Fix BattleRadarView min-h-[420px] cut regression, collapse RadarStatusBoard under 1000px height, card view internal scroll
- [x] ITEM 2: Four hubs (Bản đồ, Phi cơ, Hậu cần, Chỉ huy) with session last-tab memory; phone 4 hubs + Library icon in TopHud; 768-1023px 84px rail; >=1024px sidebar
- [x] ITEM 3: Shared HubTabs component replacing ShopScreen/CommandView tab rows & duplicate page titles (keep (i) help & data-testid values)
- [x] ITEM 4: Map is home (startCampaign, continueCampaign, return to base after battle -> activeTab: 'map')
- [x] ITEM 5: One way to launch (remove Settings deploy btn; sidebar deploy requests map launchOrOpenMuster via session-only store request; hide on map tab)
- [x] ITEM 6: Map node badges fixed non-overlapping positions, localized duration words ("2 tháng", "2 ngày"), max 3 + "+N"
- [x] TESTS & CHECKS & REPORT: uiNav4.test.tsx, update broken tests, tsc --noEmit, run touched tests, CODEMAP, UI-NAV-4.report.md
