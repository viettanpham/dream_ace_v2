# TASK GEAR-UX-2 Progress Checklist

- [x] STEP A: Save prompt, create checklist, check git branch/status
- [x] ITEM 0: Read-only audit (`GearSlotTile.tsx`, `SupplyLoadoutBar.tsx`, `ModuleSocketList.tsx`, `RARITY_META`, tier color map, Ext slots)
- [x] ITEM 1: Upgrade `GearSlotTile` (desktop item name/badge/ring, empty dashed + "Trống") + i18n vi/en
- [x] ITEM 2: Upgrade `SupplyLoadoutBar` cards (`supply-tier-badge-*`, `supply-qty-*`, stripped short name)
- [x] ITEM 3: Upgrade `GearSocketRow` module tiles (tier badge, `gear-socket-stat-{n}`, empty dashed "+" + "Trống")
- [x] ITEM 4: Evaluate & move Chỉ số block under ship picture if safe (else keep & document)
- [x] ITEM 5: Collapse desktop Ext 1-5 locked slots into one thin tile (preserving test/unlock compatibility)
- [x] TESTS & CHECKS: Write `gearUx2.test.tsx`, run related tests + `npx tsc --noEmit`, update CODEMAP & write report
