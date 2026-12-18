# TASK FOE-ECON-2 Progress Checklist

- [x] STEP A: Read CODEMAP, save prompt to docs/tasks/FOE-ECON-2.md, create checklist, inspect named files/symbols
- [x] ITEM 1: Tình báo tab treasury line ("Ngân khố" by intel level 0-1 / 2 / 3) in CommandIntelTab.tsx + helpers + i18n
- [x] ITEM 2: Hostile base briefing line ("Quỹ căn cứ" next to map-briefing-intel-line for intel level 2 / 3, nothing for 0-1) in MapView.tsx + i18n
- [x] ITEM 3: Gate on nation.enemy.economy.enabled switch (nothing shown when off) & word-based clarity (no color-only status)
- [x] TESTS & CHECKS: Write 3 tests in src/components/__tests__/foeEcon2.test.tsx, run related tests + npx tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print docs/tasks/FOE-ECON-2.report.md
