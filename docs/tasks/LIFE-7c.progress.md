# LIFE-7c Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Create `BaseBuildingsTab.tsx` (staff line `getStaffUsage`, slot count `used/slots`, slot cards: built card w/ icon, localized name, level `Cấp X/Y`, per-building staff share, effect line, `canBuild` upgrade btn + disabled reason, `Có sẵn` tag; in-progress card w/ progress bar, `formatWorldDuration` remaining time, `Huỷ (hoàn 50%)` `cancelBuild`; empty slot `+ Xây`) + add `"Công trình"` to `BASE_SCREEN_TABS`
- [x] ITEM 2 — "+ Xây" modal dialog (filtered via `canBuild` hiding `minTier`/`capitalOnly`/`maxLevel`/`notForCapital`, disabling money/slot/one-at-a-time w/ reason; base/commander payer buttons via `startBuild`; one-line result feedback & auto-close on success; all reason texts)
- [x] ITEM 3 — Config-driven prices/catalog & `switches.buildings === false` one-line view (`"Chưa bật công trình căn cứ"`, no buttons) + bilingual `vi/en` strings
- [x] TESTS & REPORT — Create `src/components/__tests__/life7c.test.tsx` (3 tests), run targeted checks, update `docs/CODEMAP.md` & `docs/tasks/LIFE-7c.report.md`
