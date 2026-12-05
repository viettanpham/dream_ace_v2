# BATTLE-FUND-d Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 0 — Defaults (`switches.battleFund = true`, `switches.wpExchange = true`, sanitizer keeps missing -> `true`, explicit `false` -> `false`)
- [x] ITEM 1 — `NationSwitchesBlock` (`SWITCH_KEYS` + labels + hints for `battleFund` and `wpExchange`)
- [x] ITEM 2 — Section `"Thưởng trận về căn cứ"` (`NationBattleFundBlock` + `nation-fund` group + `adminSectionMeta` + `adminTheme.json` + jump-to-`battle-size` + live example + reset)
- [x] ITEM 3 — Section `"Đổi WP → CR"` (`NationWpExchangeBlock` + `adminSectionMeta` + live examples + `autoCoverDeficit` + reset)
- [x] TESTS & CHECKS & REPORT — Write `src/components/__tests__/bfundd.test.tsx` (4 tests), update only old literal switch-default assertions if any, run targeted vitest + `npx tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/BATTLE-FUND-d.report.md`
