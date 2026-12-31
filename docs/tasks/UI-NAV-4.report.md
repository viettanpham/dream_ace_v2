# TASK UI-NAV-4 Report

## Status per ITEM
- **ITEM 1 — Battlefield height & RadarStatusBoard collapse**: DONE
  - Removed fixed `min-h-[420px] aspect-[12/7]` on the non-phone radar container in `src/components/BattleRadarView.tsx` so the SVG scales inside `battle-main-field` without cutting lower units.
  - Updated `readStatusBoardCollapsed()` in `src/components/RadarStatusBoard.tsx` to default to collapsed when `window.innerHeight < 1000` and no saved preference exists.
  - Verified card view in `BattleScreen.tsx` keeps internal vertical scroll (`flex-1 min-h-0 overflow-y-auto overflow-x-hidden`).
- **ITEM 2 — Four hubs & responsive navigation**: DONE
  - Grouped existing `BaseTab` entries into 4 hubs (`map`, `aircraft`, `logistics`, `command`) in `src/utils/hubNav.ts`, preserving `isCommandTabVisible` / `isFleetsTabVisible` rules and all `setActiveTab()` deep links.
  - Added session-only `hubLastTab` and `openHub(hubId)` in `src/store/useGameStore.ts` (not saved).
  - Updated `src/components/SidebarNav.tsx`: phone (`<768px`) bottom bar has max 4 hubs with no `"Thêm"` button or BottomSheet; tablet portrait (`768–1023px`) uses an `84px` icon-above-label rail; desktop/landscape (`>=1024px`) uses `w-44` sidebar; `Thư viện` stays at the bottom of rail & sidebar; inactive items share neutral `text-slate-400`, active uses amber highlight; badges show unspent points on `Phi cơ` and open inbox count on `Chỉ huy`.
  - Added `tophud-mobile-library-btn` (`>=44px`, `aria-label`) next to Settings in `src/components/TopHud.tsx`.
- **ITEM 3 — Shared `HubTabs` & duplicate title removal**: DONE
  - Created `src/components/HubTabs.tsx` (single row, sideways scroll, active tab `scrollIntoView`, optional `(i)` help toggle) and `src/components/HubTabBars.tsx` (`AircraftHubTabs`, `LogisticsHubTabs`).
  - Mounted `HubTabs` at the top of `GearView`, `GarageView`, `SkillView`, `ShopScreen`, `WarehouseView`, `CommandView`, and `FleetsHubView` inside `HangarScreen`.
  - Replaced old tab rows in `ShopScreen` and `CommandView` (keeping existing `shop-tab-*` and `command-tab-*` test ids, plus `command-tab-fleets`).
  - Removed duplicate page titles (`"Chợ"`, `"Kỹ năng"`, `"Nhân vật"`, `"Bộ chỉ huy VSS"`, `"Kho đồ & Hòm đồ"`) while keeping `(i)` help buttons at the end of the tab row.
- **ITEM 4 — Map is home**: DONE
  - Changed initial `activeTab`, `startCampaign`, `continueCampaign`, `resetCampaign`, and `returnToHangar` in `src/store/useGameStore.ts` to land on `'map'`.
- **ITEM 5 — One way to launch**: DONE
  - Removed the deploy button inside the Settings sheet in `src/components/TopHud.tsx`.
  - Added session-only `mapLaunchRequest`, `requestMapLaunch()`, and `clearMapLaunchRequest()` in `src/store/useGameStore.ts`.
  - Updated sidebar/rail deploy button to call `requestMapLaunch()` and hide when `activeTab === 'map'`.
  - Consumed `mapLaunchRequest` in `src/components/MapView.tsx` to invoke `launchOrOpenMuster` for the selected base.
- **ITEM 6 — Map node badges & localized timers**: DONE
  - Replaced overlapping base node badges in `src/components/MapView.tsx` with fixed outward-expanding corner slots (`tl`: raid, `tr`: level, `bl`: worldOp, `br`: besieged, max 3 + `"+N"` pill).
  - Moved Fleet Event chip to `pos.y - 46` and bumped `extTop` in `computeFitVisibleBasesView` to `r + 38`.
  - Added localized full-word timer strings in `src/i18n/vi.ts` and `src/i18n/en.ts` (`map.raidCountdownMonths`, `map.nodeWorldOpBadge`, updated `map.statusBadge.worldOpDays`).

## Files Changed
- App code: `src/components/BattleRadarView.tsx`, `src/components/RadarStatusBoard.tsx`, `src/utils/hubNav.ts` (new), `src/components/HubTabs.tsx` (new), `src/components/HubTabBars.tsx` (new), `src/store/useGameStore.ts`, `src/components/SidebarNav.tsx`, `src/components/TopHud.tsx`, `src/components/HangarScreen.tsx`, `src/components/GearView.tsx`, `src/components/GarageView.tsx`, `src/components/SkillView.tsx`, `src/components/ShopScreen.tsx`, `src/components/WarehouseView.tsx`, `src/components/command/CommandView.tsx`, `src/components/MapView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`.
- Tests: `src/components/__tests__/uiNav4.test.tsx` (new), `src/components/__tests__/batch6.test.tsx`, `src/components/__tests__/cmd1a.test.tsx`, `src/components/__tests__/cmdTabs1.test.tsx`, `src/components/__tests__/uiFix2.test.tsx`, `src/components/__tests__/uiFrame1.test.tsx`, `src/components/__tests__/warehouseViewW1b1.test.tsx`.
- Docs: `docs/CODEMAP.md`, `docs/tasks/UI-NAV-4.md`, `docs/tasks/UI-NAV-4.progress.md`, `docs/tasks/UI-NAV-4.report.md`.
- Untouched as required: `src/utils/battleVfx.ts`, `src/components/BattleVfxOverlay.tsx`, `CURRENT_SAVE_VERSION` (remains `16`), no Firebase, no full suite run, no production build run.

## Checks Run
- `npx tsc --noEmit`: PASS (exit 0).
- Touched vitest files (`uiNav4`, `cmd1a`, `cmd2`, `cmdTabs1`, `batch6`, `libraryChar2`, `warehouseViewW1b1`, `uiFrame1`, `uiFix2`): 45/45 PASS after updating `cmdTabs1.test.tsx` test 1 for `command-tab-fleets`.

## NOT Checked in a Real Browser
- Actual rendered pixel layout, clipping, overflow, touch target geometry, and scroll behavior across viewports `360x800`, `390x800`, `820x1180`, `1180x820`, `1440x900`, and `1920x1080` were **NOT checked in a real browser** (verified via TypeScript and jsdom tests only):
  - `BattleRadarView` unit visibility & action row visibility at `1440x900` and `1180x820` with `RadarStatusBoard` collapsed and expanded.
  - `HubTabs` horizontal scrolling and `scrollIntoView` feel on real mobile browsers (`360px` / `390px`).
  - Tablet portrait `84px` left rail (`820x1180`) label truncation and spacing.
  - Map node corner badge visual spacing with real SVG font metrics in Vietnamese and English when 3–4 badges + Fleet Event chip appear simultaneously.
  - Live `requestMapLaunch()` opening `MusterDialog` visually from a non-map tab.
