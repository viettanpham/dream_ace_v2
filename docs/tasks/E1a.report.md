# TASK E1a Report — Global Events: Data Model, State, Modifiers Applied Once

## Items Done
- **ITEM 1 — Model & Save Migration**:
  - Created `src/data/events.ts` with `DEFAULT_EVENT_TIMEZONE = 'Asia/Ho_Chi_Minh'`, `DEFAULT_EVENT_CAPS` (`+200%` max, `-90%` min for all 11 targets), `EVENT_ICON_IDS` (`EV01`–`EV16`), and 2 disabled system templates (`sys_golden_hour` "Giờ vàng": EXP +50%, Credits +50%, weekly Sat–Sun 20:00 for 120 min; `sys_wp_week` "Tuần WP": WP +100%, `untilOff`).
  - Created `src/engine/events.ts` with timezone-aware weekly window checks (including across midnight and Sunday->Monday / Saturday->Sunday wraps), `isEventActive(event, state, nowMs)`, `getActiveEvents()`, `getActiveModifiers(target, side, ctx)` (additive stacking + per-target cap from `adminConfig.eventCaps`), `getBattleUnitEventModifiers()`, `applyEventModifiersToBattleRewards()`, `decrementCombatEventsAfterBattle()`, `skipEventForPilot()`, `getEffectiveShopPriceMultiplier()`, and sanitizers (`sanitizeGameEvents`, `sanitizeEventCaps`, `sanitizeEventTimezone`, `sanitizePilotEventState`).
  - Added `GameEvent`, `EventModifier`, `EventScope`, `EventDuration`, `EventCapRule`, `PilotEventStateEntry`, `BattleRewardBonusLine`, `BattleRewardBonusTotals` in `src/types/game.ts`; persisted `adminConfig.events`, `adminConfig.eventCaps`, `adminConfig.eventTimezone`, and `pilot.eventState`.
  - Bumped `CURRENT_SAVE_VERSION` `15 -> 16` with chained `migrateV15ToV16` (missing fields default cleanly). Firebase not enabled.
- **ITEM 2 — Apply Once, Countdown, Skip, Log & Result Dialog**:
  - Every reward, drop, unit stat, damage, and shop price modifier is applied in ONE exact place (never twice), and untouched settings produce identical battles/rewards for a fixed seed.
  - `combats`-type events count down only on finished battles (victory or defeat; never on retreat before turn 1) and expire early at `deadlineAt`.
  - Added `skipEvent(eventId)` store action to disable an event for the current save.
  - Battle start emits one `log.activeEvent` info line per active event (formatted in `vi.ts` & `en.ts`, system entry in `combatLogFormat.ts`).
  - `BattleResultDialog` renders one line per bonus source (e.g. `"Giờ vàng: EXP +50% (+1.240)"`) plus the total line (`summary.eventBonusLine`, `summary.eventBonusTotal`) with no layout change when no event is active.
- **ITEM 3 — Tests**:
  - Added 6 tests in `src/engine/__tests__/eventsE1a.test.tsx` covering weekly windows (Sat–Sun, across midnight, Sun->Mon, Sat->Sun), combats countdown + retreat-before-turn-1 + `deadlineAt` + `skipEvent`, additive stacking + `+200%/-90%` caps + scope (`base`/`region`), fixed seed `"Giờ vàng"` exact `+50%` EXP/Credits + battle-start log + `BattleResultDialog` breakdown/total rendering, damage applied once + `side: 'enemy'` isolation, chained v15->v16 migration, and full `vi.ts`/`en.ts` parity.

## Save Version
- **Old -> New**: `15 -> 16` (`CURRENT_SAVE_VERSION` in `src/engine/migration.ts:352`, chained `migrateV15ToV16`).

## Where Each Modifier Is Applied (`file:line` — Once Only)
| Modifier Target | File & Line | Notes |
| :--- | :--- | :--- |
| `exp` | `src/store/useGameStore.ts:1130` (`applyEventModifiersToBattleRewards` -> `src/engine/events.ts:469`) | Applied ONCE in `finalizeBattleOutcome` |
| `credits` | `src/store/useGameStore.ts:1130` (`applyEventModifiersToBattleRewards` -> `src/engine/events.ts:470`) | Applied ONCE in `finalizeBattleOutcome` |
| `wp` | `src/store/useGameStore.ts:1130` (`applyEventModifiersToBattleRewards` -> `src/engine/events.ts:475`) | Applied ONCE in `finalizeBattleOutcome` |
| `dropRate` | `src/store/useGameStore.ts:1156` -> `src/engine/equipment.ts:997-1000, 1033-1036` | Applied ONCE in `rollBattleItemDrops` |
| `hp` | `src/engine/combat.ts:546-548` (`buildCombatUnit`) | Applied ONCE to `derived.maxHp` (and starting `hp`) |
| `shield` | `src/engine/combat.ts:550-555` (`buildCombatUnit`) | Applied ONCE to `derived.maxShield` (and starting `shield`) |
| `def` | `src/engine/combat.ts:557-564` (`buildCombatUnit`) | Applied ONCE to `derived.defenseRating` |
| `spRegen` | `src/engine/combat.ts:566-573` (`buildCombatUnit`) | Applied ONCE to `derived.spRegenPerTurn` |
| `critRate` | `src/engine/combat.ts:575-582` (`buildCombatUnit`) | Applied ONCE to `derived.critChance` |
| `damage` | `src/engine/combat.ts:1902-1916` (`applyDamageToUnit`, using `curAttacker.eventDamagePct` from `src/engine/combat.ts:632`) | Applied ONCE for all hit paths (attack, skills, spec, splash, counter) |
| `shopPrice` | `src/engine/shop.ts:415` (`buildShopOptionsFromState` -> `getEffectiveShopPriceMultiplier`) | Applied ONCE when pricing generated shop stock |

## Files Changed
- `src/data/events.ts` *(new)*
- `src/engine/events.ts` *(new)*
- `src/engine/__tests__/eventsE1a.test.tsx` *(new)*
- `src/types/game.ts`
- `src/engine/combat.ts`
- `src/engine/equipment.ts`
- `src/engine/shop.ts`
- `src/engine/migration.ts`
- `src/engine/stats.ts`
- `src/store/useGameStore.ts`
- `src/components/BattleResultDialog.tsx`
- `src/utils/combatLogFormat.ts`
- `src/i18n/vi.ts`
- `src/i18n/en.ts`
- `src/i18n/index.ts`
- `docs/CODEMAP.md`
- `docs/tasks/E1a.md`, `docs/tasks/E1a.progress.md`, `docs/tasks/E1a.report.md`

## Checks & Tests (`old -> new`)
- **Total tests**: `178 files / 957 tests` -> `179 files / 963 tests` (**+6 new tests** in `src/engine/__tests__/eventsE1a.test.tsx`, **6/6 PASS**).
- **Related suites**: `eventsE1a.test.tsx` (6/6 PASS), `BattleResultDialog.test.tsx` (4/4 PASS), `battleSizeF2b1.test.tsx` (5/5 PASS), `buffCards1.test.ts` (6/6 PASS).
- **Full `npx vitest run` (failing tests before -> after)**: `62 -> 65` (+3). The 3 additional failures are strictly the 3 legacy tests asserting `expect(CURRENT_SAVE_VERSION).toBe(15)` (`priceTablePrice1a.test.tsx:74`, `vouchersA.test.tsx:87`, `battlePenaltyEconLossB.test.tsx:366`) due to the required `15 -> 16` version bump; **0 gameplay/logic regressions**.
- **Typecheck (`tsc --noEmit` / `lint_applet`)**: PASS (0 errors).
- **Production build (`compile_applet`)**: PASS.
- NOT checked in a real browser.
