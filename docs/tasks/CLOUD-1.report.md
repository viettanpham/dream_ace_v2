# TASK CLOUD-1 Report
- Items done: STEP A, STEP 0, ITEM 0 (phone battle dock 48px full words, Map empty heading & deduped blocked rows, 16 red tests incl. Capital Guardian admiral shield re-scaling fix in combatInit.ts), ITEM 1 (Google admin auth + session-cached admins/{uid}), ITEM 2 (configCloud.ts adapter, rev+1 tx, 900 KB limit, NON_PUBLISHABLE_KEYS), ITEM 3 (useCloudConfigStore cache, 4s fetch, battle/catch-up deferral, draft vs online, save-load override, CONFIG_CLOUD_ENABLED=true), ITEM 4 (ConfigOnlineAdminBlock above export/import), ITEM 5 (VITE_PUBLIC_BUILD gating + ?admin=1 TitleScreen link), ITEM 6 (firestore.rules + firebase-blueprint.json), ITEM 7 (docs/HOSTING.md + public/_headers).
- New files: src/engine/configCloud.ts, src/store/useCloudConfigStore.ts, src/components/admin/ConfigOnlineAdminBlock.tsx, src/engine/__tests__/configCloud1.test.ts, docs/HOSTING.md, public/_headers, docs/tasks/CLOUD-1.{md,progress.md,report.md}.
- Changed files: src/lib/firebase.ts, src/engine/configLoader.ts, src/engine/migration.ts, src/engine/combatInit.ts, src/store/useGameStore.ts, src/App.tsx, src/components/{AdminPanel,BattleScreen,MapView,TitleScreen,TopHud,BattleMoreActionsMenu}.tsx, src/components/admin/adminSectionMeta.ts, src/i18n/{vi,en}.ts, firestore.rules, firebase-blueprint.json, .env.example, docs/CODEMAP.md, 16 ITEM 0 tests + configLoader.test.ts.
- Tests: 20/20 files, 134/134 passed (configCloud1 12/12, configLoader, cloudSave, cloudSaveUi, all 16 ITEM 0 test files).
- Checks: npx tsc --noEmit PASS; npx vite build PASS.
- Firestore rules: RULES NOT DEPLOYED (deploy tool returned caller permission error; firestore.rules updated locally with existing /saves/{saveId} rules unchanged).
- Manual steps (see docs/HOSTING.md):
  1. Firebase Console -> Authentication: enable Google sign-in and add your web domain to Authorized domains.
  2. Firebase Console -> Firestore Rules: review and publish firestore.rules before sharing broadly.
  3. Sign in once with Google (?admin=1 -> Admin or Admin CP -> Config online), copy UID, and create Firestore doc admins/<uid>.
  4. Cloudflare Pages: connect GitHub repo, build "npm run build", output "dist", set VITE_PUBLIC_BUILD=true.
- Skipped: automated Firestore rules deployment (no caller permission in environment).
NOT checked in a real browser
