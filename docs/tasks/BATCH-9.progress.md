# BATCH-9 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only analysis of generic side labels, nation name sources, and BattleUnitFrame row order (a: BattleScreen renderCardSideHeader battle.tabAllies/tabEnemies, PrestageDialog prestage.sideAlly/sideEnemy & tabAlly/tabEnemy, CombatLogList log.filter.ally/enemy; b: ally = command.overview.vssLeaderSubtitle/"Liên Minh VSS", enemy = pilot.enemyFaction?.name / activeMap.enemyFactionName / adminConfig.mapPack?.enemyFactionName; c: BattleUnitFrame order top->bottom = overlays (ring, nudge/float at top-0) -> Line 1 (icon, [lv], badges, name) -> Line 2 (HP+Shield bar + HP%) -> Line 3 (SP bar + ▲/▼))
- [x] ITEM 1 — CARD-NAME-1: remove `[{level}]` badge from BattleUnitFrame
- [x] ITEM 2 — POPUP-SIZE-1: bind popup max-width & proportional font-size to frame width without covering name/row headers
- [x] ITEM 3 — SIDE-NAME-1: replace generic side labels with nation names (wrap 2 lines, fallback when missing)
- [x] ITEM 4 — BAR-LAYOUT-1: move size badge to far left of battle top bar and verify 360px fit
- [x] TESTS — Write <= 4 small tests covering BATCH-9 items
- [x] FINAL — Run related tests + npx tsc --noEmit, update CODEMAP, write & print BATCH-9.report.md
