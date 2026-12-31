# TASK CLOUD-1 Progress

- [x] STEP A: Save CLOUD-1.md and CLOUD-1.progress.md
- [x] STEP 0: Read-only map — `adminConfig` in Zustand `starfront_mech_rpg_save_v1` (`partialize`+`onRehydrateStorage`); cloud/file loads overwrite via `importSaveFromEnvelope`; Admin CP opens via `App.tsx` (`Ctrl+Shift+A`/`?admin=1`), `TitleScreen` (7-tap/button), `TopHud` (button/settings), `dream_ace_admin_enabled`.
- [ ] ITEM 0: Phone battle dock 48px icon+label, Map empty heading & deduped blocked rows, fix 16 red tests
- [ ] ITEM 1: Admin account (`signInWithGoogle`, `signOutGoogle`, `isAdminUser` session cache, error messages)
- [ ] ITEM 2: Cloud format (`src/engine/configCloud.ts`, adapter, transaction, 900KB guard, `NON_PUBLISHABLE_KEYS`)
- [ ] ITEM 3: Online config loading (`src/store/useCloudConfigStore.ts`, cache, 4s fetch, defer during battle/catchUp, draft vs online, save-load override, `CONFIG_CLOUD_ENABLED = true`)
- [ ] ITEM 4: Admin CP block `ConfigOnlineAdminBlock.tsx` above export/import block
- [ ] ITEM 5: Public build (`VITE_PUBLIC_BUILD`, gate Admin CP, `?admin=1` TitleScreen link, hide shortcut hint)
- [ ] ITEM 6: `firestore.rules` + `firebase-blueprint.json` + deploy rules
- [ ] ITEM 7: `docs/HOSTING.md` (Vietnamese) + `public/_headers`
- [ ] TESTS & CHECKS & REPORT: `configCloud1.test.ts`, ITEM 0 + cloud save tests, `tsc --noEmit`, `vite build`, CODEMAP, `CLOUD-1.report.md`
