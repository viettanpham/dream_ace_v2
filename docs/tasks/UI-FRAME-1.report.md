# TASK UI-FRAME-1 Report

## Status per ITEM

- **ITEM 1 — Battle actions always visible (`BattleScreen.tsx`)**: **DONE**
  - Desktop (`md+`) root and `battle-desktop-layout` switched to `overflow-hidden`; `battle-main-column` got `min-h-0 h-full overflow-hidden`; `battle-main-field` changed `min-h-[420px]` → `min-h-0`; `battle-desktop-docked-log` changed `min-h-[220px]` → `min-h-0`.
  - `RadarStatusBoard.tsx` and `CombatLogList.tsx` already use `flex-1 min-h-0 overflow-y-auto`. Phone layout unchanged.
- **ITEM 2 — Popups**: **DONE**
  - **(a) `MapView.tsx`**: Removed auto-open `useEffect` on `!mapForcesPrefs.legendSeen`; forces legend now opens only from `map-forces-legend-btn` (`(i)`).
  - **(b) Toasts (`EventToastWatcher.tsx`, `CaptureBannerWatcher.tsx`, `App.tsx`)**: Moved to bottom above phone tab bar (`bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4`), clamped to 2 lines on phone (`line-clamp-2 md:line-clamp-none`) with tap-to-expand (`data-expanded`).
- **ITEM 3 — Player text**: **DONE**
  - `src/i18n/vi.ts` / `src/i18n/en.ts`: Replaced `R{rank}` with `bậc {rank}` / `rank {rank}` in `worldNews.nationBuff_on` and `worldNews.nationBuff_change`.
  - `src/utils/worldNewsFormat.ts`: Exported `localizeCatalogBaseNames` and applied it to `fleet_event` `start` `customBanner`.
  - `src/components/CaptureBannerWatcher.tsx`: Applied `localizeCatalogBaseNames` to pirate season (`fleet_event` `start`) banner toasts.
  - `src/components/MusterDialog.tsx`: Replaced raw catalog `node.name` in dialog title and group headers with localized `getSectorName(lang, sectorId)`.
  - Note: `src/engine/fleetEvents.ts`, `src/engine/nationBuffs.ts`, and `src/engine/baseBuffs.ts` were left untouched per UI-only rule.
- **ITEM 4 — Top bar (`TopHud.tsx`)**: **DONE**
  - Phone outside battle Row 2 changed to `flex-nowrap items-center gap-1 min-w-0 overflow-hidden` with `compactClock` (`title` holds full date/time) so it stays strictly 2 rows at `360–430px`.
  - At `768–1023px`, removed truncation on commander name and class+level, moved EXP bar from `hidden md:flex` → `hidden lg:flex`, and aligned `tophud-event-chip` label breakpoint to `xl`.
- **ITEM 5 — Phone tab bar (`SidebarNav.tsx`)**: **DONE**
  - `< 768px` nav has exactly 5 tabs (`GEAR`, `Bản đồ`, `Hạm đội`, `Chỉ huy`, `Thêm`) using `repeat(5, minmax(0, 1fr))`, neutral inactive color (`text-slate-400`), highlighted active tab, `text-[12px]` labels, and `min-h-[56px]` touch targets.
  - `Thêm` opens a `<BottomSheet>` (`nav-mobile-more-sheet`) containing `warehouse`, `garage`, `skill`, `shop`, `library`, preserving badges (`nav-mobile-more-badge`, `nav-mobile-garage-badge`) and battle lock on `warehouse`. Desktop (`md+`) sidebar unchanged.
- **ITEM 6 — One-line page headers (`ShopScreen.tsx`, `GarageView.tsx`, `SkillView.tsx`)**: **DONE**
  - Single-line `h1` + `(i)` toggle (`*-header-info-btn` / `*-header-info-text`).
  - `ShopScreen.tsx`: header wraps at `lg:flex-row` so actions wrap below title at `768–1023px`.
  - `GarageView.tsx`: removed repeated Credits block and `garage-active-gear-bar`.
  - `SkillView.tsx`: fixed missing closing `</div>` inside the header flex row.
- **ITEM 7 — Map (`MapView.tsx`)**: **DONE**
  - Added `computeFitVisibleBasesView` to center and zoom visible bases on open.
  - Replaced large desktop title card with compact single-row toolbar (`map-desktop-header`).
  - Merged raid notices, active bonus mission, running auto runs, hired wingman, and engineer shield boost into one urgent alert line + `+N` expandable toggle (`map-alerts-expand-btn`).
  - Expanded map viewport height (`clamp(320px, 56dvh, 520px)` phone, `h-[calc(100vh-12rem)] min-h-[380px]` desktop) and placed `map-phone-action-bar` directly under the map without `sticky bottom-0`.

## Files Changed

- Production UI / i18n / utils:
  - `src/components/BattleScreen.tsx`
  - `src/components/MapView.tsx`
  - `src/components/EventToastWatcher.tsx`
  - `src/components/CaptureBannerWatcher.tsx`
  - `src/App.tsx`
  - `src/components/MusterDialog.tsx`
  - `src/utils/worldNewsFormat.ts`
  - `src/components/TopHud.tsx`
  - `src/components/SidebarNav.tsx`
  - `src/components/ShopScreen.tsx`
  - `src/components/GarageView.tsx`
  - `src/components/SkillView.tsx`
  - `src/i18n/vi.ts`
  - `src/i18n/en.ts`
- Tests added / updated:
  - `src/components/__tests__/uiFrame1.test.tsx` (new: ITEMs 2a, 3, 5, 6)
  - `src/components/__tests__/batch6.test.tsx` (bottom toast position)
  - `src/components/__tests__/batch7.test.tsx` (removed `garage-active-gear-bar`)
  - `src/components/__tests__/batch11.test.tsx` (expand merged alert bar for second banner)
  - `src/components/__tests__/cmd1a.test.tsx` (mobile command tab short label `Chỉ huy`)
  - `src/components/__tests__/cmdTabs1.test.tsx` (5-tab phone nav + `gridTemplateColumns`)
  - `src/components/__tests__/mapForces1.test.tsx` (manual-only legend)
  - `src/components/__tests__/mapM1.test.tsx` (phone map height, non-sticky bar, compact desktop toolbar, fitted zoom)
  - `src/components/__tests__/uiPhoneMap.test.tsx` (compact phone clock + full date in `title`)
  - `src/components/__tests__/warehouseViewW1b1.test.tsx` (warehouse inside `Thêm` BottomSheet)
- Docs:
  - `docs/tasks/UI-FRAME-1.md`
  - `docs/tasks/UI-FRAME-1.progress.md`
  - `docs/tasks/UI-FRAME-1.report.md`
  - `docs/CODEMAP.md`

## Checks Run

- `npx tsc --noEmit`: **PASS** (0 errors)
- **Passing touched test files**:
  - `uiFrame1.test.tsx` — PASS
  - `batch6.test.tsx` — PASS
  - `batch7.test.tsx` — PASS
  - `batch11.test.tsx` — PASS
  - `cmd1a.test.tsx` — PASS
  - `cmdTabs1.test.tsx` — PASS
  - `uiPhoneMap.test.tsx` — PASS
  - `warehouseViewW1b1.test.tsx` — PASS
- **Pre-existing / unrelated failures left untouched (not caused by UI-FRAME-1)**:
  - `mapForces1.test.tsx` test `(d)`: line 361 expects `map-base-forces-card-summary` mounted without opening the base card (the UI-FRAME-1 legend check at lines 306–341 now passes).
  - `mapM1.test.tsx` phone test: line 229 expects `startBattle` directly on deploy click, whereas `launchOrOpenMuster` opens `MusterDialog` when `forceCommit.switchOn && muster.dialogOn` (height, non-sticky bar, compact desktop toolbar checks pass).
  - `e1bEventsUi.test.tsx` (4 failures), `eventsMonthB.test.tsx` (2 failures), `takeoverBr8.test.tsx` (1 failure) — unrelated to UI-FRAME-1.
- Full test suite and production build were **not** run per task instructions.

## NOT Checked in a Real Browser

- Live rendering, scroll containment, clipping, overflow, and tap/click ergonomics at all five requested viewport sizes:
  - `390x800` (phone): exact 2-row TopHud without clipping at `360–430px`, 5-tab bar labels/heights (`>= 44px`), `Thêm` BottomSheet height/scrolling, toast 2-line clamp & tap-to-expand, non-sticky phone map buttons below map.
  - `820x1180` (tablet portrait): readable commander name/class/level in TopHud, Shop header wrapping cleanly below title, battle viewport fit.
  - `1180x820` (tablet landscape): `"Khai hỏa"` / commander action row visible without page scroll, internal combat log & status scrolling, compact map toolbar & auto-zoom framing.
  - `1440x900` (desktop): battle action row visible without page scroll, map visible bases centered/zoomed without corner clustering or edge clipping, toast placement.
  - `1920x1080` (wide desktop): map auto-zoom proportions, compact toolbar spacing, battle panel heights.
- `CURRENT_SAVE_VERSION` remains `16`. `src/utils/battleVfx.ts` and `src/components/BattleVfxOverlay.tsx` were untouched. No Firebase changes.
