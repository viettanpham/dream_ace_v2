# TASK POPUP-FRAME-1 Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/POPUP-FRAME-1.md and create docs/tasks/POPUP-FRAME-1.progress.md
- [x] ITEM 1: Config (`AdminConfig.frameFx`, `FrameFxConfig`, `FrameFxMode` in `src/types/game.ts`, `DEFAULT_FRAME_FX_CONFIG` & `sanitizeFrameFxConfig` in `src/engine/migration.ts`, wired into `createDefaultAdminConfig`, `migrateSaveData`, `useGameStore.ts`)
- [x] ITEM 2: Pure helper `src/utils/frameFx.ts` (`EMPTY_FRAME_FX_POPUPS`, `frameFxSlot`, `isFrameFxSignificant`, `selectFramePopups`, shared popup timing/threshold reuse)
- [x] ITEM 3: `BattleUnitFrame.tsx` + `BattleScreen.tsx` + `index.css` (`fxMode`/`fxPopups` props preserving memo & layout size, `'flash'`/`'badges'`/`'nudge'`/`'float'` modes, `overflow-visible` only where needed, medium/large passed in `BattleScreen`, small/radar untouched)
- [x] ITEM 4: Admin `FrameFxAdminBlock.tsx` (`AdminSection id="frame-fx"`, `adminSectionMeta.ts`/tab placement, 5 looping CSS mini previews, Draft/Apply/Undo, `"Đang dùng"`, `maxTotal` live example, JSON export/import w/ validation, `vi.ts`/`en.ts`)
- [x] TESTS & CHECKS & REPORT: <= 5 tests, run `cardPopup*`/`frame*`/`battleUnitFrame*` w/ `--reporter=dot` + `npx tsc --noEmit`, update `docs/CODEMAP.md`, write & print `docs/tasks/POPUP-FRAME-1.report.md`
