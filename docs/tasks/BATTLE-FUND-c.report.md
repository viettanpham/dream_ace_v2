TASK BATTLE-FUND-c — Report (COMPLETE)
Items done: STEP A + ITEM 1 (Quỹ quốc gia WP balance, Đổi WP->CR block, WP ledger), ITEM 2 (Base fund WP + battleMonth line), ITEM 3 (BattleResultDialog baseFund line).
Files changed: src/components/command/CommandFundTab.tsx, src/components/base/BaseOverviewTab.tsx, src/components/BattleResultDialog.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/bfundc.test.tsx.
Tests: npx vitest run --reporter=dot bfundc cmd2 BattleResultDialog cmd1b -> 4 files, 17 passed; npx tsc --noEmit -> exit 0.
New UI line locations:
- Nation WP line, Đổi WP → CR bar/form & WP ledger rows: src/components/command/CommandFundTab.tsx (CommandFundTab)
- Base fund WP & monthly battle gains lines: src/components/base/BaseOverviewTab.tsx (BaseOverviewTab)
- Battle victory baseFund summary line: src/components/BattleResultDialog.tsx (BattleResultDialog)
- Bilingual labels & error reasons: src/i18n/vi.ts, src/i18n/en.ts
NOT checked in a real browser
