# TASK BATTLE-VIEW-1 Report
- ITEMS DONE:
  - STEP A & STEP 0: Audited `BattleScreen.tsx` top bars, Command tab selectors, and `nationInbox` pending count.
  - ITEM 1: Verified `BattleRadioDialog.tsx` (`min(96vw,1100px)`/`min(92vh,900px)`, phone full width/`95dvh`, Esc/backdrop close, 4 tabs reusing `CommandInboxTab`/`CommandLogTab`/`CommandIntelTab`, opens on `"Cần quyết định"` when pending else `"Hộp thư"`, read-only on history/log/intel).
  - ITEM 2: Verified Mail icon button (`battle-radio-btn`, `36px`, `battle.radioOpen`) + badge (`battle-radio-badge`, hidden at 0, `"9+"` >9) in phone & desktop battle top bars.
  - ITEM 3: Verified battle keeps running (no pause), `z-[80]` above overlays (`BaseSituationDialog` `z-[90]`), and keyboard shortcuts intact when closed.
  - ITEM 4: Verified 360px phone layout (`overflow-x-hidden`, horizontal-scroll `flex-nowrap` tabs, single `.overflow-y-auto` body).
  - TESTS: Fixed TS fixtures/assertions in `battleRadioView1.test.tsx`, appended 9 entries to `docs/CODEMAP.md`.
- FILES CHANGED: `src/components/__tests__/battleRadioView1.test.tsx`, `docs/CODEMAP.md`, `docs/tasks/BATTLE-VIEW-1.{progress.md,report.md}` (plus pre-existing `BattleRadioDialog.tsx`, `BattleScreen.tsx`, `CommandReadOnlyContext.tsx`, `CommandInboxTab.tsx`, `BaseLinkChip.tsx`, `BaseSituationDialog.tsx`, `vi.ts`, `en.ts`).
- TESTS & CHECKS: `npx tsc --noEmit` PASS (0 errors); `battleRadioView1.test.tsx` 4/4 passed; 39 BattleScreen-importing test files -> 37 passed, 2 baseline failures (`battleG3d #2`, `turnStepLine #3`; 230/232 passed).
NOT checked in a real browser
