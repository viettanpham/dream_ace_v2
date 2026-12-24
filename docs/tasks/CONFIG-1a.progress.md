# CONFIG-1a Progress
- [x] STEP A: Save `CONFIG-1a.md` and `CONFIG-1a.progress.md`
- [x] STEP 0: Inspect CODEMAP, `createDefaultAdminConfig`, `migration.ts` adminConfig sanitizers, and `AdminConfig` in `src/types/game.ts`
- [x] ITEM 0: Diagnose and fix failing case in `src/components/__tests__/g4bSupportFx.test.tsx` (`'laser'` vs `'heal'`)
- [x] ITEM 1: NEW `src/engine/configLoader.ts` with `CONFIG_SECTIONS` covering every key of `createDefaultAdminConfig` exactly once
- [x] ITEM 2: `diffAdminConfig(cfg)` and `buildConfigFiles(cfg)` (`{ version: 1, values }`)
- [x] ITEM 3: `loadAdminConfig(files)` with found/parse/version/types steps, section fallback, unknown key warning, existing sanitizers
- [x] ITEM 4: Per-section check report `{ section, step, ok, messageKey, fixKey }` + vi/en i18n strings
- [x] ITEM 5: Export `CONFIG_CLOUD_ENABLED = false` (no network code)
- [x] Tests (`src/engine/__tests__/configLoader.test.ts`, max 6) + checks (`vitest --reporter=dot` + `tsc --noEmit`) + CODEMAP + report
