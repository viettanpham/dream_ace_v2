TASK BASE-UI-2b — Done
- ITEM 1: Per-source % (`fillPct`, default 100, clamp 0-100, 0 skips) + `floor(ready * pct / 100)` in `forceCommit`/`autoMissions`, `"Sẵn sàng 20 → dùng tối đa 14"` live example, reset clears `%`, reflected in Chuẩn bị trận.
- ITEM 2: `[Tự điều quân]` disabled at 0 ready GEAR with `"Không có GEAR sẵn sàng (đang sửa / phi công nghỉ)"`; real `"Ta N"` for Tuần tra / Hộ tống / Truy quét; `[Xuất kích]` unchanged.
- ITEM 3: Optional `autoRunHistory` (last 10, newest first) appended in `finalizeAutoMissionRun`, sanitized in `migration.ts`, rendered in `BaseMissionsTab` (`"Lịch sử nhiệm vụ (N)"` / `"Chưa có nhiệm vụ tự động nào"`).
- ITEM 4: Plain VI/EN build-dialog descriptions + examples via `baseScreen.buildings.desc.*` for `mo_rong`, `doanh_trai`, `ben_gear_du_phong`.
- Changed/Added: `src/types/game.ts`, `src/engine/{forceCommit,autoMissions,migration}.ts`, `src/store/useGameStore.ts`, `src/components/base/{BaseForcesTab,BaseMissionsTab,BaseBuildingsTab}.tsx`, `src/components/MapView.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/baseUi2b.test.tsx`, `docs/CODEMAP.md`.
- Checks: `vitest` 7 related files / 40 tests passed (`baseUi2b`, `forceCommitBr10`, `forceFix1`, `autoMissionsBr12`, `mapBox2`, `baseUi1`, `prestageDialog`); `npx tsc --noEmit` 0 errors.
- NOT checked in a real browser
