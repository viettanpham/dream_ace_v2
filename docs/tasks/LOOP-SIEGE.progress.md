# TASK LOOP-SIEGE Progress

- [x] STEP A: Save `docs/tasks/LOOP-SIEGE.md` & `docs/tasks/LOOP-SIEGE.progress.md`
- [x] Read `docs/CODEMAP.md` + grep symbols + inspect named ranges in `BottomSheet.tsx`, `types/game.ts`, `tactics.ts`, `BattleScreen.tsx`, `useGameStore.ts`, `baseSiege.ts`
- [x] ITEM 0: `BottomSheet.tsx` `createPortal(..., document.body)` + fix any old test query expecting container child instead of `document.body`
- [x] ITEM 1: Default `autoRepeatLimit` to `20` in `useGameStore.ts` & popover `selectedLoopCount`
- [x] ITEM 2: Add `'until_capture'` to `AutoRepeatLimit`, safety cap 50 in `shouldStopAutoRepeat`, store fallback to `20` if allied target, 6th wide button `"Đến khi chiếm (~{N})"` in `BattleScreen.tsx` loop popover (`vi.ts` + `en.ts`)
- [x] TESTS: Add up to 4 small tests in `src/components/__tests__/loopSiege.test.tsx` (`1` BottomSheet portal child of `document.body`, `2` initial `autoRepeatLimit` = 20, `3` `shouldStopAutoRepeat` `'until_capture'` 20 vs 50, `4` popover `"Đến khi chiếm (~N)"` enemy vs allied)
- [x] CHECKS & REPORT: Related vitest `--reporter=dot` + `tsc --noEmit`, update `docs/CODEMAP.md`, tick items, write & print `docs/tasks/LOOP-SIEGE.report.md`
