# LIFE-8b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Create `src/components/base/BaseMissionsTab.tsx` + wire `'missions'` tab into `src/components/base/BaseScreen.tsx` (gated by `switches.missions`, 1/2-col cards sorted by `expiresDay`, count out of 3, empty text, kind icons/descriptions/rewards/`formatWorldDuration` expiry, `"Xuất kích"` `startBattle` + `openBaseScreen(null)`, `"Thực hiện"` `doScoutMission` + disabled reason & one-line result) + bilingual `vi/en` strings
- [x] ITEM 2 — Add muted intel line on non-allied bases in `src/components/MapView.tsx` when `switches.missions` ON and `life.intelUntil >= today` + bilingual `vi/en` strings
- [x] TESTS & REPORT — Create `src/components/__tests__/life8b.test.tsx` (3 tests), run targeted checks + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/LIFE-8b.report.md`
