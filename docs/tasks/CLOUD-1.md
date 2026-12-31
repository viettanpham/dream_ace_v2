TASK CLOUD-1 — Online config: publish the Admin CP config to the cloud, every player loads it. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/CLOUD-1.md, checklist docs/tasks/CLOUD-1.progress.md, tick items one by one, final report docs/tasks/CLOUD-1.report.md and print it. On retry continue from the first unticked item. If about 90 minutes have passed, finish the current item, write a PARTIAL report and stop.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching ranges of files over 300 lines; one item at a time; no re-audit; append one CODEMAP line per new/changed file.
RULES: use the EXISTING Firebase project of firebase-applet-config.json and src/lib/firebase.ts; do not create a new project, do not add Cloud Functions or Cloud Storage. CURRENT_SAVE_VERSION stays 16. The existing cloud save (saves/{saveId}, PIN, chunks) keeps working unchanged, including its rules. Strings in vi.ts AND en.ts. No AI tool names in commits. No secrets, e-mail addresses or user ids in the code (the repo is public).
SAFETY RULE: when there is no online config, no network, or Firebase is not configured, the game behaves exactly as today.
FILES: src/lib/firebase.ts, src/engine/configLoader.ts (buildConfigFiles, loadAdminConfig, CONFIG_SECTIONS, CONFIG_CLOUD_ENABLED), src/engine/configCache.ts, src/engine/cloudStore.ts (adapter pattern to copy), src/components/admin/ConfigTransferAdminBlock.tsx, src/store/useGameStore.ts (adminConfig, unlockAdminMode, toggleAdminPanel, setAdminPanelOpen, partialize), src/main.tsx or App.tsx (start-up), firestore.rules, NEW src/engine/configCloud.ts, NEW src/store/useCloudConfigStore.ts, NEW src/components/admin/ConfigOnlineAdminBlock.tsx, NEW docs/HOSTING.md.
STEP 0 (read-only, max 8 lines): where adminConfig is stored and rehydrated; what happens to it when a cloud save or a save file is loaded; where Admin CP can be opened.

ITEM 0 — Leftovers of the last two tasks.
 - Phone battle dock: the four buttons read "Khai ...", "Kỹ n...", "Bật K...", "Vật p...". Show full words at 360px: icon above, label below at 11-12px, "Khai hỏa", "Kỹ năng", "Khiên", "Vật phẩm"; button height 48px.
 - Map base dialog: when nothing can be started, do not print the empty heading "Trận có thể đánh"; merge equal blocked rows ("Tuần tra" twice) into one row with "x2".
 - Tests that became red after RAID-1-ENGINE / UI-REVIEW-1. Fix the code if the code is wrong, else update the test to the new wording or markup, one line of reason each: BattleResultDialog, autoBuild1e (c), baseUi1 (3)(7), battleFxFix, battleFxFix2 (2 tests), battleG3c, battleG3d (5), battleKindsK1 (1)(5), battleLayoutG4a2a (3), battleLayoutG4a2b (5), battleVfxG3a, capitalGuardianBr16b (d: 1208 instead of 1098, check that this is not a real change of repair or income), cardChestCard3 (4), combatLogG4a2d (4), mapFrontlineF2 (5), supplyShopV2b (2).

ITEM 1 — Admin account. In firebase.ts add signInWithGoogle() (popup) and signOutGoogle(); players stay on the existing anonymous sign-in and never see a login. A Google user is admin when the document admins/{uid} exists (each user may read only his own). isAdminUser() result cached for the session. Clear messages for: popup blocked, provider not enabled in Firebase, domain not authorized, not an admin.

ITEM 2 — Cloud format, src/engine/configCloud.ts with an adapter like CloudStoreAdapter (tests use a fake one).
 - gameConfig/live = { formatVersion 1, rev, updatedAt (server time), note, sections: { battle, rewards, world, economy, fleets, events, ui } }, each section = JSON text of buildConfigFiles (only values that differ from the defaults).
 - gameConfigHistory/{rev} = the same content plus rev. Publish = one transaction: check that live.rev is the rev the admin last saw (else "Có bản mới hơn trên mạng" and stop), write live rev + 1 and the history doc.
 - Total size over 900 KB: refuse with the size.
 - Never published, and removed on load as well: test cheats and per-player switches (godMode, oneHitKills, alwaysWin, forceBoss, battleSizeOverride, battleLevelOffsetOverride and any similar key; list them in one constant NON_PUBLISHABLE_KEYS).

ITEM 3 — Loading for everyone.
 - Start: use the last online config kept in localStorage (own key, separate from the save), then fetch gameConfig/live in the background, timeout 4 s, never delaying the first screen. If rev is newer: validate with loadAdminConfig, keep the text in localStorage, apply it when the player is not in a battle and the world catch-up is not running.
 - A section that fails validation falls back to the defaults for that section only.
 - Order: code defaults, then online config. For a normal player adminConfig always equals that result, also after loading a save file or a cloud save (the config inside a save is ignored when an online config exists).
 - For an admin on this device: "Bản nháp trên máy" (his local adminConfig, as today) or "Bản online". Default: keep the draft if one exists. Nothing overwrites a draft without a confirm.
 - CONFIG_CLOUD_ENABLED becomes true.

ITEM 4 — Admin CP block "Config online" (AdminSection, collapsed, one-line description, placed directly above the config export / import block).
 - Not signed in: button "Đăng nhập Google". Signed in but not admin: text "Tài khoản này chưa có quyền admin", the uid with a "Sao chép" button, and one line telling to create the document admins/<uid> in Firebase.
 - Admin: status line (online rev, time, note; which version this device uses), number of changed values per section compared with the online version, note field, "Đưa config lên online" (confirm with the list of changed sections), "Lấy bản online về máy" (confirm), last 20 versions with time and note, each with "Quay lại bản này" (publishes it again as a new rev).

ITEM 5 — Public build. New flag VITE_PUBLIC_BUILD (default false = as today, in AI Studio and in dev). When 'true': Admin CP cannot be opened by shortcut, URL or stored unlock flag unless the signed-in user is an admin; the title screen shows one small text link "Admin" only when the URL has ?admin=1, which opens the Google sign-in; shortcut hint "Ctrl+Shift+A Admin" is hidden.

ITEM 6 — firestore.rules: add, keep everything else:
 - admins/{uid}: get only if request.auth.uid == uid; no list, no client writes.
 - gameConfig/live: get for everyone, also without sign-in; create/update only by an admin (exists admins/{request.auth.uid}), exact fields, rev == old rev + 1, updatedAt == request.time; no delete.
 - gameConfigHistory/{rev}: read and create only by an admin, no update, no delete.
 If you have a tool to deploy Firestore rules, deploy them and say so; else say clearly in the report "RULES NOT DEPLOYED".

ITEM 7 — docs/HOSTING.md, short, in Vietnamese, for someone who has never done it: (a) Firebase console: enable Google sign-in, create admins/<uid>, publish the rules, add the web domain to the authorized domains; (b) Cloudflare: connect the GitHub repo, build command "npm run build", output folder "dist", variable VITE_PUBLIC_BUILD = true, every push builds again. Add public/_headers: long cache for /assets/*, no-cache for /index.html.

TESTS (max 12, src/engine/__tests__/configCloud1.test.ts, component test only if needed): publish writes live and history with rev + 1; publish with an old rev is refused; non-publishable keys never leave the device and are ignored on load; load merges over the defaults; one broken section falls back alone; offline and "no document" behave as today; a normal player's adminConfig ignores the config inside a loaded save; a draft is never overwritten without confirm; not applied during a battle, applied after it; roll back creates a new rev; public build blocks Admin CP for a non-admin.
CHECKS: configCloud1 + the test files of ITEM 0 + the existing cloud save tests --reporter=dot; npx tsc --noEmit; npx vite build once (it must pass).
REPORT (<= 16 lines): items done, files, tests, rules deployed or not, what the user must do by hand, what was skipped; last line "NOT checked in a real browser".
END OF CLOUD-1
