TASK CAPITAL-1b — Capital scale UI (DONE)
Items: ITEM 1 (50-row RosterSlotList cap + summary + dot counts), ITEM 2 (getBaseBuildSlots & getBaseEffectivePopCap everywhere + 1 dashed "Còn N ô trống" card), ITEM 3 (Admin "Hệ số thủ đô" collapsed section + live examples + confirm + apply)
Files: src/components/base/{BaseForcesTab,BaseBuildingsTab,BaseOverviewTab,BaseScreen}.tsx, src/components/command/{CommandBasesTab,BaseInfoDialog}.tsx, src/components/MapView.tsx, src/components/admin/{BaseLifeAdminBlocks,adminSectionMeta}.ts(x), src/components/AdminPanel.tsx, src/i18n/{vi,en}.ts, src/components/__tests__/capitalScaleUi1b.test.tsx
Tests: 6 passed (6), 23 passed (23) [capitalScaleUi1b, life7b, life7c, baseUi2c, baseScreenV2Br24, bfundc]; npx tsc --noEmit PASS (0 errors)
Rules:
- Roster 50-row cap & summary: src/components/base/BaseForcesTab.tsx -> RosterSlotList, MAX_ROSTER_ROWS
- Shared build-slot & pop-cap UI wiring: src/components/base/BaseBuildingsTab.tsx, BaseOverviewTab.tsx (computeProjectedDailyPopGrowthPct, BaseLocationAndStatusContent), BaseScreen.tsx (totalBuildSlotsLabel), CommandBasesTab.tsx, BaseInfoDialog.tsx, MapView.tsx -> getBaseBuildSlots / getBaseEffectivePopCap / getBaseGarrisonCap
- Single dashed empty-slots card: src/components/base/BaseBuildingsTab.tsx -> building-empty-slots-card
- Admin "Hệ số thủ đô": src/components/admin/BaseLifeAdminBlocks.tsx -> BaseLifeCapitalScaleBlock; src/components/AdminPanel.tsx -> AdminSection#baselife-capital-scale; src/components/admin/adminSectionMeta.ts -> ADMIN_SECTION_META['baselife-capital-scale']
NOT checked in a real browser
