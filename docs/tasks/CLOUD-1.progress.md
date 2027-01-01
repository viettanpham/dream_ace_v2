# TASK CLOUD-1 Progress

- [x] STEP A: Save CLOUD-1.md and CLOUD-1.progress.md
- [x] STEP 0: Read-only map — `adminConfig` in Zustand `starfront_mech_rpg_save_v1` (`partialize`+`onRehydrateStorage`); cloud/file loads overwrite via `importSaveFromEnvelope`; Admin CP opens via `App.tsx` (`Ctrl+Shift+A`/`?admin=1`), `TitleScreen` (7-tap/button), `TopHud` (button/settings), `dream_ace_admin_enabled`.
- [x] ITEM 0: Phone battle dock 48px icon+label, Map empty heading & deduped blocked rows, fix 16 red tests (incl. real persisted Capital Guardian admiral shield re-scaling bug in combatInit.ts)
- [x] ITEM 1: Admin account (`signInWithGoogle`, `signOutGoogle`, `isAdminUser` session cache, error messages)
- [x] ITEM 2: Cloud format (`src/engine/configCloud.ts`, adapter, transaction, 900KB guard, `NON_PUBLISHABLE_KEYS`)
- [x] ITEM 3: Online config loading (`src/store/useCloudConfigStore.ts`, cache, 4s fetch, defer during battle/catchUp, draft vs online, save-load override, `CONFIG_CLOUD_ENABLED = true`)
- [x] ITEM 4: Admin CP block `ConfigOnlineAdminBlock.tsx` above export/import block
- [x] ITEM 5: Public build (`VITE_PUBLIC_BUILD`, gate Admin CP, `?admin=1` TitleScreen link, hide shortcut hint)
- [x] ITEM 6: `firestore.rules` + `firebase-blueprint.json` updated (deploy attempted, blocked by caller permission -> report RULES NOT DEPLOYED)
- [x] ITEM 7: `docs/HOSTING.md` (Vietnamese) + `public/_headers`
- [x] TESTS & CHECKS & REPORT: `configCloud1.test.ts` (12/12), ITEM 0 + cloud save + configLoader tests (20/20 files, 134/134), `tsc --noEmit`, `vite build`, CODEMAP, `CLOUD-1.report.md`
