TASK MAP-BOX-2 — DONE
Items done: ITEM 1 (BaseInfoDialog "Xem trên bản đồ" + hidden reason + !inBattle guard), ITEM 2 (MapView "Lực lượng căn cứ" 4 groups / enemy intel line / legacy fallback), ITEM 3 (battle buttons & expected-enemy line "Ta N · Địch ~M" / "Địch ?" via getForceCommitView), ITEM 4 (cleaned older docs/tasks files; kept BR-14, FORCE-FIX-1, MAP-BOX-2).
Files changed: BaseInfoDialog.tsx, ForceCommitPanel.tsx, MapView.tsx, vi.ts, en.ts, mapBox2.test.tsx (new), docs/CODEMAP.md, docs/tasks/* cleanup.
Tests & Checks: 4 files / 18 tests passed (mapBox2 5, batch12, cmd1a, forceCommitUiBr13) with --reporter=dot; npx tsc --noEmit exited 0.
Rule locations:
- BaseInfoDialog view-on-map button & visibility guard: src/components/command/BaseInfoDialog.tsx (`handleViewOnMap`, `BaseInfoDialog`)
- Enemy intel number/unknown formatter: src/components/ForceCommitPanel.tsx (`formatEnemyForceByIntel`)
- Map base force pool box & enemy intel summary: src/components/MapView.tsx (`basePoolReadiness`, `map-base-forces-box`)
- Battle button & expected-enemy force display: src/components/MapView.tsx (`resolveMapBattleForceDisplay`, `defaultForceDisplay`, `deployCtaLabel`)
- Bilingual copy: src/i18n/vi.ts + src/i18n/en.ts (`map.baseForces*`, `map.*BtnForces`, `map.optionLabelForces.*`, `command.infoDialog.notVisibleOnMap`)
NOT checked in a real browser
