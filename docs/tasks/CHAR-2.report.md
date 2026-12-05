# CHAR-2 Report
- ITEM 0: SidebarNav uses lucide-react icons; original mobile grid-cols-6 (20px icons, 10px labels) was too tight for 7 items at 360px (~51px/col), so updated to grid-cols-7 with uniform 16px icons, 9px labels, and -right-2 badge.
- Files created: src/components/library/LibraryView.tsx, src/components/library/PilotOverviewTab.tsx, src/components/__tests__/libraryChar2.test.tsx (plus docs/tasks/CHAR-2.*).
- Files updated: src/types/game.ts (BaseTab 'library'), src/components/SidebarNav.tsx (BookOpen + 7-col mobile nav), src/components/HangarScreen.tsx, src/i18n/vi.ts, src/i18n/en.ts.
- Features: Library header + disabled GEAR/Bản đồ soon tabs, desktop 3-col layout (316px/76px list, blurred-bg image viewer w/ zoom & arrows/keys & card thumb strip, 500px/76px profile w/ 6 persona bars, traits, info table), loading/error/stale states & <1024px stacked fallback.
- Tests: 4/4 passed in src/components/__tests__/libraryChar2.test.tsx (--reporter=dot); tsc: 0 errors (npx tsc --noEmit).
NOT checked in a real browser
