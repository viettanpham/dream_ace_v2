# TASK GEAR-UX-2 Report — GEAR Tab Visual Upgrade

## ITEM 0 — Read-Only Audit (5 lines)
1. `GearSlotTile.tsx`: desktop previously showed icon, label, `+enchant%`, `Starter`/`Lock`, and empty `—`; phone showed icon, label, 1-line name, `+enchant`, `%`, and empty `—`.
2. `SupplyLoadoutBar.tsx`: cards previously showed `CatalogIcon`, centered `x{qty}`, and `shortName` keeping `" T<n>"` (e.g. `"Sửa chữa T1"`); empty showed `+` + `"Ô trống"`.
3. `ModuleSocketList.tsx` (`GearSocketRow`): filled sockets showed rarity border, icon, and 1-line `shortName` only (no tier badge, no stat line); locked showed `Lock` + `Lv {n}`; empty showed `"Trống"`.
4. Frame & tier colors: `RARITY_META[rarity].borderClass` / `textClass` (`src/data/items.ts`) provides frame colors; repo `grep` found no pre-existing tier color map, so `SUPPLY_TIER_BADGE_CLASS` / `getTierBadgeClass()` was added in `SupplyLoadoutBar.tsx` and reused in `GearSocketRow`.
5. Ext locked slots: `PAPER_DOLL_LEFT_SLOTS` (`ext2`, `ext4`) and `PAPER_DOLL_RIGHT_SLOTS` (`ext1`, `ext3`, `ext5`) previously rendered 5 separate `"Sắp có"` tiles on both desktop rails and the 2-column phone grid.

## Changes Implemented
- **ITEM 1 (`GearSlotTile.tsx`, `GearView.tsx`, `vi.ts`, `en.ts`)**: Desktop filled slot tiles now display a top-left `T{tier}` badge (`gear-slot-tier-*`), `+enchant`, icon, 2-line truncated item name (`line-clamp-2`, `gear-slot-name-*`), bottom type label + `rollQuality%`, preserved `Starter` badge, and selected accent ring (`ring-2 ring-sky-400/70`); empty slots show dashed border + `— · Trống` / `Empty`.
- **ITEM 2 (`SupplyLoadoutBar.tsx`)**: Added color-coded top-left tier badge `supply-tier-badge-{variant}-{index}` (T1 slate, T2 emerald, T3 sky, T4 purple, T5 amber), bottom-right `supply-qty-{variant}-{index}` (`x99`), and stripped trailing `" T<n>"` in `formatSupplyShortName()` while keeping `supply-slot-*`.
- **ITEM 3 (`ModuleSocketList.tsx`)**: `GearSocketRow` filled tiles keep rarity frame + icon + short name, add top-left tier badge (`gear-socket-tier-*`) and 1-line truncated effect summary (`gear-socket-stat-{n}`, max 2 stats from `formatModuleOneLineEffect`); empty unlocked sockets render dashed border + `+` + `Trống` / `Empty`.
- **ITEM 4 (`GearView.tsx`)**: Moved `gear-stats-bar` (both ship stats bar w/ `gear-stats-toggle` and item compare table) directly under the ship showcase in the middle column (right before desktop `SupplyLoadoutBar`). Kept all existing testids; all layout and compare tests pass.
- **ITEM 5 (`GearView.tsx`, `vi.ts`, `en.ts`)**: Filtered desktop `gear-rail-left` (4) and `gear-rail-right` (3) to equipment slots and collapsed desktop `ext1..ext5` into one thin tile `gear-ext-locked-collapsed` (`Ext 1-5 · Sắp có` / `Ext 1-5 · Soon`). Unlock logic and phone 2-column 12-slot layout are unchanged.

## Old Test Assertions Updated
- `src/components/__tests__/supplyLoadoutBarCsUi.test.tsx`: Test 1 updated from `'Sửa chữa T1'` on slot text to `'Sửa chữa'` + `[data-testid="supply-tier-badge-desktop-0"] === 'T1'`.
- `src/components/__tests__/gearPaperDollU2c1.test.tsx`: Test 2 updated desktop `gear-rail-left` / `gear-rail-right` expectations from 6+6 (including `ext1..ext5`) to 4+3 equipment slots + `gear-ext-locked-collapsed` (`Ext 1-5`), while keeping 6+6 on `gear-phone-left` / `gear-phone-right`.

## Files Changed / Added
- `src/components/GearSlotTile.tsx`
- `src/components/SupplyLoadoutBar.tsx`
- `src/components/ModuleSocketList.tsx`
- `src/components/GearView.tsx`
- `src/i18n/vi.ts`, `src/i18n/en.ts`
- `src/components/__tests__/supplyLoadoutBarCsUi.test.tsx`
- `src/components/__tests__/gearPaperDollU2c1.test.tsx`
- `src/components/__tests__/gearUx2.test.tsx` (new, 4 tests)
- `docs/CODEMAP.md`, `docs/tasks/GEAR-UX-2.{md,progress.md,report.md}`

## Verification
- `npx vitest run src/components/__tests__/gearUx2.test.tsx src/components/__tests__/gearPaperDollU2c1.test.tsx src/components/__tests__/gearDesktopLayoutL1.test.tsx src/components/__tests__/supplyLoadoutBarCsUi.test.tsx src/components/__tests__/moduleSocketUiExt2c.test.tsx src/components/__tests__/gearUx1.test.tsx --reporter=dot`: **6 files, 25 tests passed**.
- `npx tsc --noEmit` & `npm run lint`: passed with 0 errors.
- Note: workspace (`/app/applet`) is not a git repository, so no git branch/commit was created.

## What Was NOT Checked in a Real Browser
- Real-browser visual layout & responsive rendering were **not** checked (only tested in headless `jsdom`):
  - Exact pixel fit, 2-line `line-clamp-2` truncation, and badge overlap on `74px`/`82px` desktop slot tiles, `SupplyLoadoutBar` cards, and narrow 5-column `GearSocketRow` tiles at `lg` (`1024px`), `xl` (`1280px+`), and phone (`360px`).
  - Vertical balance of the center column with `gear-stats-bar` (especially when expanded or showing the 4-column item compare table) between the left (4-tile) and right (3-tile) paper-doll rails, and visual alignment/hover/focus ring contrast in the dark UI.
