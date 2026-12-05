# SKILL-DEFAULT-30 Progress

- [x] STEP A — Save prompt verbatim, create checklist, inspect CODEMAP
- [x] ITEM 0 — Audit every place assuming default skillMaxLevel === 5 or length-5 tables/loops
- [x] ITEM 1 — Change default skillMaxLevel 5 -> 30 in balance.ts (+ fix any ITEM 0 findings)
- [x] ITEM 2 — Add one-time skillMaxV30 migration & wire next to applyDefaultSwitchesOn
- [x] ITEM 3 — Update existing test literals assuming default 5 (skillcap1, skillConfigS1b, admUi1, etc.)
- [x] TESTS — Create src/engine/__tests__/skillDefault30.test.ts (<= 3 tests), run related tests + tsc
- [x] CODEMAP & REPORT — Update docs/CODEMAP.md, write & print docs/tasks/SKILL-DEFAULT-30.report.md
