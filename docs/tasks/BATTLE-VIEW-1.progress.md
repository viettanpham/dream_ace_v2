# BATTLE-VIEW-1 Progress

- [x] STEP A — Save BATTLE-VIEW-1.md
- [x] STEP 0 — Top bar: desktop `battle-more-btn` container & phone `battle-phone-controls` (next to `battle-more-btn`); Command tabs read `pilot`/`adminConfig` directly from `useGameStore` (mountable anywhere); `pendingCount` counted inline from `pilot.nationInbox.items` (`status === 'open'`) gated by `nation.switches` (no store selector).
- [ ] ITEM 1 — `src/components/BattleRadioDialog.tsx` + i18n keys
- [ ] ITEM 2 — Mail icon button (`battle-radio-btn`) + badge (`battle-radio-badge`) in battle top bar
- [ ] ITEM 3 — Battle safety (no pause, z-index above overlays, shortcuts intact)
- [ ] ITEM 4 — Phone 360px layout (no horizontal overflow, horizontal scroll tabs, single scroll box)
- [ ] TESTS — 4 tests + BattleScreen regression check + tsc
