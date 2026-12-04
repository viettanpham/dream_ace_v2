# FOE-1a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Enemy faction types, seeded faction name resolution, WorldGen `"Tên phe địch"` field (+ 🎲 button & live example), world creation + migration fallback for old saves
- [x] ITEM 2 — Enemy leaders (`switches.enemyLeaders`), `'doctrine'` base-effect provider (`src: 'doctrine:<id>'`, HOSTILE bases only), term re-election/replacement/max_terms logic + worldNews formatting + `refreshBaseEffects`
- [x] ITEM 3 — Lòng dân 0-100 calculation (`approval`, `approvalVss`), monthly tick wiring in `mapWorld.ts`, and PHẦN 2 calm proxy note in `docs/design/NATION.md`
- [x] TESTS & REPORT — Write `src/engine/__tests__/foe1a.test.ts` (5 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/FOE-1a.report.md`
