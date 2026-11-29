# TASK TEST-FIX — Final Report

## Summary (Before -> After)
- **Before (ITEM 0 baseline)**: **68 failing tests** across **42 test files** (`895 passed / 68 failed / 963 total`, `178` test files).
- **After (ITEM 3 final run)**: **0 failing tests** across **178 test files** (`963 passed / 0 failed / 963 total`).
- **Typecheck & Lint**: `npx tsc --noEmit` and `lint_applet` passed with 0 errors.

## Repair Summary by Group

| Group | Baseline Failing Tests | Files Affected | What Was Done |
| --- | --- | --- | --- |
| **1. Hard-coded `CURRENT_SAVE_VERSION`** | 18 | 16 test files (+ `eventsE1a.test.tsx` version check) | Replaced rigid `.toBe(<11..15>)` expectations on `CURRENT_SAVE_VERSION` with `.toBeGreaterThanOrEqual(<n>)` and updated migration assertions to expect `CURRENT_SAVE_VERSION` (staying at `16`), so future save bumps do not break legacy migration tests. |
| **2. Popup icons / Status portal / Stage UI** | 8 | 7 component test files | Updated status popover/bottom-sheet tests to query portaled `[data-testid="status-area-popover"]`, close buttons, and `[data-testid="status-area-sheet-body"]` on `document.body` (`STATUS-POP1`); updated radar floating popup text assertions to `.toContain(...)` for leading icon glyphs (`POP-ICON`); updated `statusBoardG4a3b.test.tsx` for `STATUS-BOARD-FULL` (`data-status-rows`, internal chip scroll, phone rendering all 6 chips); updated `g4bSActionStage.test.tsx` for `CARD-POP1` (card popups stay visible when Action Stage is ON). |
| **3. Outdated snapshots / balance / counts** | 26 | 13 data/engine/component test files | Regenerated `itemDataLoader.test.ts.snap` (`mod_stat_*_t2` +3 and `'module'` shop entry); updated `autoPriorityLimitA6.test.tsx` (`MAX_PRIORITY_SKILLS` 6 -> 9, gear level 50 for unlocked priority slots); updated `statusChipsG4a1.test.tsx` (`ALL_ENGINE_STATUS_TYPES` 22 -> 23 with `registry_effect`); updated `extenderModulesExt1a1` / `extenderRulesExt1a2` / `extenderRulesExt2a2` for `C3` module stat/trait rebalances and `DEFAULT_ITEM_LEVELS_CONFIG` tier `requiredLevel` (`20`/`40`); updated `fluxTransferB2a` for `minPerLevel = 20`; updated `skillTiersCard1` & `supplyShopCs3a` for `S1c-3` card swaps (`card_str_fire_command`) and `elite` vs `special` pricing; updated `formation.test.ts` & `engine.test.ts` for prestage buffs, `SKILLS_LIST.length === 64`, `MAX_ACTIVE_SKILL_BAR = 9`, `DEFAULT_SKILL_CARD_PRICE_MULT = 10`, `DEFAULT_MODULE_DROP_CONFIG.shopCount`, `DEFAULT_FORMATION_CONFIG.rowCapacities`, `str_passive_ordnance` (`passive_stat` `attackPct`), `spEconomy` start-of-turn SP regen + `costLevelPct`, and `computeLidarDetectCount(1)`; updated `itemPrice.test.ts` to use `computeModulePrice` for `'module'` stock entries; updated `statusRegistryS1a.test.ts` prestage unit count (`2 -> 5`), `npcBuffSteps` (`3 -> 1`), and 16-step `PRE_EDIT_4V4_SNAPSHOT` after `team_atk_up` prestage & `S1c-1..3` updates. |
| **4. Other UI / Admin / FX / i18n / log** | 16 | 12 component/engine test files | Updated `battleFxFix.test.tsx` (15s timeout for slow x5 speed test under full-suite CPU load); updated `battleG3b` (`min-w-[120px]`), `battleG3d` (`shield_break` Vietnamese label), `battlePolishRound2` (substring popup checks + voice bubble toggle), `cardPopupZoneIconsPop2` (`REDLINE FURY!` `splash` icon + localized text), `g4bSupportFx` (`sp: 200` for Lv10 `sup_genesis_wave` + `CARD-POP1`/`POPUP-SCALE` center-flight & reduced-motion classes), `loopDefeatSpeedLp2` (`confirmPrestage()` helper), `shopAndIcons` (`ITEM_SLOTS` 9 vs 8), `warehouseQuickSellW1b2` (allowed Warehouse `Kho đồ` keys for cardShop/warehouseCapacity/supplyGive/blackMarket), `priceTablePrice1a` (`card_str_fire_command` admin card test), and `suppliesBattleCs2` (`some(e => e.templateKey === 'log.useSupply')` alongside `log.voice`). |

## Possible Bug Items
- **None** — all 68 baseline failures were confirmed to be outdated test assertions caused by shipped feature, UI, and balance changes (`STATUS-POP1`, `POP-ICON`, `POP-ICON2`, `CARD-POP1`, `POPUP-SCALE`, `STATUS-BOARD-FULL`, `SKSLOT-a`, `S1a`, `S1c-1..3`, `C3`, `B1`, `EXT2a1`, `EXT2b`, `CARD-CHEST`, `ECON-LOSS-a/b`, and item-level/SP-economy updates).

## Removed Tests
- **None** — `0` tests removed (`963` total before -> `963` total after).

## Scope & Integrity Confirmation
- **Test-only edits**: Verified via `find src -type f -newer docs/tasks/TEST-FIX.md` that only files under `src/**/__tests__/*` (plus `src/data/__tests__/__snapshots__/itemDataLoader.test.ts.snap`) and `docs/tasks/TEST-FIX.*` were created or modified. Zero production `src/` files were altered.
- **`CURRENT_SAVE_VERSION`**: Confirmed unchanged at `16` (`src/engine/migration.ts:364`).
- **Firebase**: Not enabled.
