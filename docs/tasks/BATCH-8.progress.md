# BATCH-8 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only analysis of worldClockView, raw day/month player keys, callers of formatWorldNewsEntry, Material Symbols usage (getWorldClockView :59 derives dayOfMonth/weekdayIndex from worldDay & daysPerMonth and monthOfYear/year from pilot.campaignMonth, which adminSetCampaignMonth can shift independently so past days convert via floor(day/dpm)+1; raw keys: map.life.intelDayPrefix, command.fund.dayLabel, command.intel.historyItem, map.monthReport.title, command.policy.nextProposal, save.progressStatsLine, map.monthBadge; callers: MapView:698, BaseLinkChip:99 used by CommandLogTab/CommandOverviewTab, BaseOverviewTab:387)
- [x] ITEM 1 — Create shared src/utils/worldDateFormat.ts reusing worldClockView calendar math
- [ ] ITEM 2 — Replace raw day/month numbers in non-admin player UI (news, Sổ cái, leader history, map.monthBadge, etc.)
- [ ] ITEM 3 — Create src/utils/newsKindStyle.ts with WorldNewsKind style table & getNewsTrend helper
- [ ] ITEM 4 — Render kind icons, date, and trend arrows on news/log/Sổ cái rows + responsive checks
- [ ] TESTS — Write 4 tests in batch8.test.tsx and update any impacted existing tests
- [ ] FINAL — Run related tests + npx tsc --noEmit, update CODEMAP, write & print BATCH-8.report.md
