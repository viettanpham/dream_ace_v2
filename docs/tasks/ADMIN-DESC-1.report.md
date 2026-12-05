# ADMIN-DESC-1 Report
- Items done: ITEM 1 (AdminFieldHint), ITEM 2 (Quốc gia hints), ITEM 3 (2 live examples)
- Sections & hints added (25 hint keys covering 57 missing-E inputs + 2 live examples):
  - nation-switches: 10 | nation-hr: 2 (10 cells) | nation-policies: 2/row + live example
  - nation-council: 1 | nation-enemy-faction: 2 | nation-battle-fund: 5 (24 inputs) | nation-wp-exchange: 3 (8 inputs)
  - nation-manager-effects: live example per row (`buildEffectLiveExample`)
- Files: NEW AdminFieldHint.tsx, admindesc1.test.tsx; MOD NationAdminBlocks.tsx, vi.ts, en.ts, CODEMAP.md
- Checks: `vitest run admindesc1 bfundd nat10b --reporter=dot` 3 files / 10 tests passed; `tsc --noEmit` 0 errors
NOT checked in a real browser
