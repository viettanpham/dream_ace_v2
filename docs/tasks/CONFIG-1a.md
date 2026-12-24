TASK CONFIG-1a — Config loader by sections, save only changed values, cloud flag OFF. Engine only. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/CONFIG-1a.md, checklist docs/tasks/CONFIG-1a.progress.md, tick items one by one, final report docs/tasks/CONFIG-1a.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; find code by grep; for files over 300 lines open only matching line ranges; after each item run only its related test; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16. New strings in vi.ts AND en.ts.
STEP 0 (read-only, max 8 lines): createDefaultAdminConfig and the sanitize steps for adminConfig in src/engine/migration.ts; the AdminConfig type in src/types/game.ts.
ITEM 0 — src/components/__tests__/g4bSupportFx.test.tsx has a failing case: a support action in resolveUnitAction returns effect kind 'laser' instead of 'heal'. Name the skill. If that skill is meant to damage enemies, fix the test; if it only helps allies, fix only the effect kind/tone. No rule or number change.
ITEM 1 — NEW src/engine/configLoader.ts: CONFIG_SECTIONS maps a few named sections (for example battle, rewards, world, economy, fleets, events, ui) to top-level AdminConfig keys; every key of createDefaultAdminConfig is in exactly one section.
ITEM 2 — diffAdminConfig(cfg) returns, per section, only values that differ from createDefaultAdminConfig (objects compared deeply, arrays as a whole). buildConfigFiles(cfg) returns per section { version: 1, values }.
ITEM 3 — loadAdminConfig(files: section id -> raw text, all optional): per section run the steps found / parse / version / types. Any failed step makes that whole section fall back to the source defaults; other sections still load. Unknown keys are skipped with a warning. Run the existing sanitizers on the result.
ITEM 4 — Return a check report: per section { section, step, ok, messageKey, fixKey } so a later screen can show which step failed and what to do; add the vi/en texts.
ITEM 5 — Export a constant CONFIG_CLOUD_ENABLED = false. No network code.
TESTS (at most 6, src/engine/__tests__/configLoader.test.ts): every default key has one section; unchanged config gives empty diffs; build then load returns the same config; broken JSON falls back for that section only and names the step; wrong type falls back; unknown key is skipped with a warning.
CHECKS: related test files with --reporter=dot + npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
HARD LIMITS: no UI; no store or persistence change; save 16; game behaviour unchanged.
REPORT (<= 12 lines): items done; skill found in ITEM 0; files changed; test result; keys that were hard to place; last line "NOT checked in a real browser".
