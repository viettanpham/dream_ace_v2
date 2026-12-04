# CMD-3 Report
- Items done: STEP A, ITEM 1 (active policy cards `"Chính sách áp dụng 1/2"` + `'policy'` tab), ITEM 2 (catalog `[Áp dụng]` + `"Thay chính sách nào?"` replace dialog), ITEM 3 (`council`-gated `"Hội đồng"` proposal card w/ votes & `[Phủ quyết]`/`[Ủng hộ]`).
- Files changed: `src/components/command/CommandPolicyTab.tsx`, `src/components/command/CommandView.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/cmd3.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/CMD-3.progress.md`.
- Tests: `npx vitest run src/components/__tests__/cmd3.test.tsx src/components/__tests__/cmd2.test.tsx src/engine/__tests__/nat5.test.ts --reporter=dot` (3 files, 13/13 passed) + `npx tsc --noEmit` & `lint_applet` PASS.
- `CommandPolicyTab` (`src/components/command/CommandPolicyTab.tsx`): active cards, catalog & replace dialog, council proposal UI.
- `COMMAND_TABS` / `CommandTabId` / `CommandView` (`src/components/command/CommandView.tsx`): `'policy'` tab gated by `switches.policies || switches.council`.
- `command.tab.policy` & `command.policy.*` (`src/i18n/vi.ts`, `src/i18n/en.ts`): Vietnamese & English UI copy.
- `CMD-3` test suite (`src/components/__tests__/cmd3.test.tsx`): 3 tests for cards/hiding, apply/replace flow, and council votes/actions.
NOT checked in a real browser
