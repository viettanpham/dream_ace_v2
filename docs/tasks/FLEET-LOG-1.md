TASK FLEET-LOG-1 — Battle log data for Commander fleets (engine only). Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/FLEET-LOG-1.md, checklist docs/tasks/FLEET-LOG-1.progress.md, tick items one by one, final report docs/tasks/FLEET-LOG-1.report.md and print it. On retry continue from the first unticked item.
ITEM 0a — Clean docs/tasks: delete every file except CMDR-AUTO-3.* and FLEET-LOG-1.*. Delete nothing outside docs/tasks.
ITEM 0b — 3 red tests in cmdr1d2.test.ts: since P2-5 the base government may borrow Commander fleet GEAR for auto missions beyond the old loan cap. This is the intended rule. Update those test expectations only; do not change the engine.
TOKEN SAVING: read docs/CODEMAP.md first; find code by grep; for files over 300 lines open only matching line ranges; after each item run only its related test; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16 (new fields optional). New strings in vi.ts AND en.ts. No Claude lines in commits.
STEP 0 (read-only, max 8 lines): FleetLogEntry, appendFleetLog, fleetLogSize, and every place that writes a fleet log entry with kind 'battle' (fleetSupport.ts, fleets.ts, autoMissions.ts, fleetCommand.ts) plus smart auto fights.
ITEM 1 — Every Commander fleet fight writes one battle entry with structured fields: day, fleet id and name, task force name (if any), base id, battle type (defend, attack, patrol, pirate, escort, open road, other), win or loss, CR, WP, EXP actually received by the chỉ huy. No entry is skipped, including manual, auto, self-fight and task force fights. Never count the same reward twice.
ITEM 2 — Keep the newest 500 battle entries; other log kinds keep the current fleetLogSize limit, so movement lines do not push battles out. Old entries without the new fields stay readable.
ITEM 3 — Selector queryFleetBattleLog(pilot, filters: fleet, task force, base, battle type, win/loss) returning rows newest first and CR / WP / EXP totals.
TESTS (at most 5, src/engine/__tests__/fleetLog1.test.ts): a win and a loss are both recorded with rewards; task force name is kept after the team ends; 500 battles survive many movement lines; filters and totals; an old entry does not crash.
CHECKS: fleetLog1, cmdr1d2 and fleet / auto mission related test files with --reporter=dot + npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
HARD LIMITS: no UI change; no reward or balance change; save 16.
REPORT (<= 12 lines): items done; files deleted count; files changed; anything missing; test result; last line "NOT checked in a real browser".
