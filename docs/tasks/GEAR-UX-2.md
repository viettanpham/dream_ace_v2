TASK GEAR-UX-2 — GEAR tab visual upgrade (items on slot tiles, supply cards, module sockets). UI only, no engine/save change (save stays 16). Read the repo first, do not guess names.

APPROVED DRAWING (words): keep the current dark look, the ship picture in the middle, paper-doll columns, colored frames. Only ADD info.

ITEM 0 (read-only, report in 5 lines): in GearSlotTile.tsx, SupplyLoadoutBar.tsx, ModuleSocketList.tsx (GearSocketRow) list what each tile shows now; confirm RARITY_META borderClass/textClass is the frame color; find whether a tier color map already exists (grep tier color / TIER); find how Ext locked slots are rendered.

ITEM 1 — GearSlotTile (desktop variant; phone variant keeps current layout unless trivially same): when a slot has an item show (a) short item name, 2 lines max, truncated, (b) a small badge top-left with the tier/level text of the item if the item has one (same data the detail panel already shows; if none exists, skip the badge and say so in the report), (c) keep icon, type label and %. Selected slot gets an accent ring. Empty slot: dashed border + word "Trống". New strings in vi.ts and en.ts.

ITEM 2 — SupplyLoadoutBar cards (desktop + phone): top-left badge "T"+tpl.tier (text, e.g. T5) with a color per tier (T1 gray, T2 green, T3 blue, T4 purple, T5 gold; reuse an existing tier color map if ITEM 0 finds one); bottom-right the quantity "x99" (sum of consumables of that template, already computed in the bar); name below WITHOUT the trailing tier text (use formatSupplyShortName, strip a trailing " T<n>" only for display). Keep testids supply-slot-*; add testids supply-tier-badge-{variant}-{index} and supply-qty-{variant}-{index}.

ITEM 3 — GearSocketRow module tiles: keep rarity frame + icon + short name; ADD a tier badge top-left (if module has a tier/level in its name or data, else skip) and ONE stat line under the name using existing formatModuleOneLineEffect (max 2 stats, truncated). Empty socket: dashed, "+" and the word "Trống". Add testid gear-socket-stat-{n}.

ITEM 4 — Chỉ số block: move it from the bottom of the left panel to directly under the ship picture in the middle (desktop only). Same chips, same "Xem đủ chỉ số" control, same testids. If moving breaks layout tests, keep the old place and say so.

ITEM 5 — Ext locked slots: if they are 5 separate "Sắp có" tiles, collapse them into ONE thin tile "Ext 1-5 · Sắp có" (desktop). Do not change unlock logic.

TESTS (3-5 small, new file src/components/__tests__/gearUx2.test.tsx): supply card shows T-badge and x-quantity; module tile shows stat line; empty slot shows "Trống"; Ext collapsed into one tile (if done).

CHECKS: related tests only (--reporter=dot): gearUx2, gearPaperDollU2c1, gearDesktopLayoutL1, supplyLoadoutBarCsUi, moduleSocketUiExt2c, gearUx1 + tsc --noEmit. No Claude/Co-Authored-By lines in commits; new branch only. Write docs/tasks/GEAR-UX-2.{md,progress.md,report.md}. Report must say what was NOT checked in a real browser.
