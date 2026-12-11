# TASK BR-8 Progress
- [x] STEP 0: Read-only inspection of TakeoverView / 'capture' news params, EventToastWatcher, CommandLogTab & COMMAND_TABS, and mount points
- [x] ITEM 1: Create `src/components/base/TakeoverStatusLine.tsx` + i18n strings (`vi.ts`, `en.ts`)
- [x] ITEM 2: Mount `TakeoverStatusLine` in `MapView.tsx`, `BaseScreen.tsx`, and `CommandBasesTab.tsx`
- [x] ITEM 3: Update `BattleResultDialog.tsx` captured block with takeover HP/shield start line + real 'capture' loss summary line
- [x] ITEM 4: Create `src/components/CaptureBannerWatcher.tsx` and mount next to `EventToastWatcher` in `App.tsx`
- [x] ITEM 5: Update `newsKindStyle.ts`, `worldNewsFormat.ts`, `BaseOverviewTab.tsx`, `CommandView.tsx`, and `CommandLogTab.tsx`
- [x] TESTS & CHECKS & DOCS: Write 4 BR-8 UI tests, run vitest (`--reporter=dot`) + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write `docs/tasks/BR-8.report.md`
