# TASK UI-FIX-2 Report

## Status per ITEM

- **ITEM 1 — Phone map (`390x800`) action bar visible above tab bar**: **DONE**
  - Replaced the 2-row titled phone header with a compact toolbar (`map-compact-header`, no `h1` row).
  - Moved the map legend strip behind a **"Chú giải"** / **"Legend"** toggle (`map-legend-toggle-btn`, `aria-expanded`), **closed by default** on both phone and desktop/tablet.
  - Tightened phone scroll container spacing (`px-2.5 pt-1.5 pb-1 space-y-1.5`) and sized `map-viewport-box` to `clamp(220px, calc(100dvh - 340px), 460px)` so `map-phone-action-bar` (`"Qua tháng"`, `"Xuất kích"`) fits above the tab bar without scrolling at `390x800`.
- **ITEM 2 — Map fit includes node radius + label width + padding from real container size**: **DONE**
  - Upgraded `computeFitVisibleBasesView` to accept `{ x, y, label?, radius? }[]`, compute per-node horizontal extents from estimated rendered label width (`label.length * MAP_SVG_LABEL_FONT_SIZE * 0.68`) + medal/scale vertical extents, apply outer screen padding, avoid clamping label overhang out of view, and add `overflow-visible` on `<svg>`.
  - Changed `ResizeObserver` in `MapView.tsx` to refit from the real `clientWidth`/`clientHeight` on **all** viewports (not just phone/generated maps) whenever `!userInteractedRef.current`, and updated desktop fallback height to `Math.max(340, window.innerHeight - 184)` and viewport box height to `h-[calc(100dvh-11.5rem)] min-h-[340px]`.
  - Allowed `fitZoom` down to `MAP_MIN_ZOOM` (`0.75`) so edge labels like `"Trạm Tiếp Sóng Aegis"` are never clipped.
- **ITEM 3 — Titles of Skill and Chợ never cut with `"..."`**: **DONE**
  - Shortened `skill.pageTitle` to `'Kỹ năng'` / `'Skills'` and `shop.title` to `'Chợ'` / `'Market'`.
  - Removed `truncate` and added `shrink-0` on both `h1` elements (`SkillView.tsx`, `ShopScreen.tsx`).
- **ITEM 4 — Phone top bar clock shows readable date with year**: **DONE**
  - Updated `formatClockCompact` (`src/utils/worldClockView.ts`) to return `DD/MM/YYYY · HH:MM` (e.g. `02/04/2150 · 18:31`) instead of `N{day} T{month} · HH:MM`.
  - Tightened phone clock pill padding/font size in `TopHud.tsx` (`text-[10.5px] sm:text-[11px] whitespace-nowrap`).
- **ITEM 5 — World news never prints empty `"[]"` brackets**: **DONE**
  - Replaced `getEnemyNationName(...) ??` with `||` fallback (since `getEnemyNationName` returns `''` when unset) across `src/utils/worldNewsFormat.ts` (`world_op`, `nm_share_hostile`, `nation_buff`, `trade_hostile`, `convoy`, `gear_shipment`, etc.), passed `lang` to `getAlliedNationName(lang)`, and stripped any accidental empty `[]` brackets at the end of `formatWorldNewsParts`.
- **ITEM 6 — Map income chip never cut (`"WP/t"`)**: **DONE**
  - Shortened `map.monthlyTotalShort` to `'+{cr} CR · +{wp} WP'` (full monthly label stays in `title`), removed `truncate`, and rendered `map-income-chip` inside a `flex-wrap` container with `whitespace-nowrap`.

## Files Changed

- Production UI / utils / i18n:
  - `src/components/MapView.tsx`
  - `src/components/SkillView.tsx`
  - `src/components/ShopScreen.tsx`
  - `src/components/TopHud.tsx`
  - `src/utils/worldClockView.ts`
  - `src/utils/worldNewsFormat.ts`
  - `src/i18n/vi.ts`
  - `src/i18n/en.ts`
- Tests added / updated:
  - `src/components/__tests__/uiFix2.test.tsx` (new: covers ITEMs 1–6)
  - `src/components/__tests__/uiPhoneMap.test.tsx` (updated clock regex to `DD/MM/YYYY · HH:MM`)
  - `src/components/__tests__/mapM1.test.tsx` (updated phone map viewport height regex)
- Docs:
  - `docs/tasks/UI-FIX-2.md`
  - `docs/tasks/UI-FIX-2.progress.md`
  - `docs/tasks/UI-FIX-2.report.md`
  - `docs/CODEMAP.md`

## Checks Run

- `npx tsc --noEmit`: **PASS** (0 errors)
- Touched vitest files:
  - `uiFix2.test.tsx` — **PASS** (5/5)
  - `uiFrame1.test.tsx` — **PASS**
  - `uiPhoneMap.test.tsx` — **PASS**
  - `batch11.test.tsx` — **PASS**
  - `cmd1a.test.tsx` — **PASS**
  - `mapM1.test.tsx` — height & non-sticky & desktop checks **PASS**; pre-existing unrelated failure at line 229 (`launchOrOpenMuster` opens `MusterDialog` instead of calling `startBattle` directly) left untouched.

## NOT Checked in a Real Browser

- Actual rendered bounding boxes, text metrics, glyph widths, and overflow across all 5 viewports:
  - `390x800`: exact `y` position of `map-phone-action-bar` relative to the phone tab bar (with and without an alert bar line), compact toolbar wrapping (`Lực lượng`, `(i)`, `Tuyến thương mại`, `Chú giải`) inside `max-h-[72px]`, `map-income-chip` readability, and `DD/MM/YYYY · HH:MM` clock width at `360px` alongside event/nation-buff chips.
  - `820x1180`: vertical centering of all visible bases and labels inside the real container height (`ResizeObserver`).
  - `1180x820` and `1440x900`: confirming `"Trạm Tiếp Sóng Aegis"` and all other base names fit cleanly with padding on the left/right edges.
  - `1920x1080`: map auto-fit scale and zoom/pan clamping feel.
  - Live `Bộ chỉ huy` world news feed rendering for existing saved `world_op` entries.
