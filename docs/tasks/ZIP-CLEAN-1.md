TASK ZIP-CLEAN-1 — Remove the archived task zips from the repo and keep future archives out of git. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/ZIP-CLEAN-1.md, checklist docs/tasks/ZIP-CLEAN-1.progress.md, tick items one by one, final report docs/tasks/ZIP-CLEAN-1.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: do not open source files; this task touches only docs/_archive, .gitignore and docs/CODEMAP.md. Do NOT enable Firebase.
RULES: no source code change, no test change, no i18n change. Do not touch docs/tasks/* other than this task's own files, docs/SPLIT-MAP.md or docs/CODEMAP.md content except one new line.
ITEM 1 — Delete these 3 files (they are already backed up on Drive): docs/_archive/tasks-archive-2026-12-07.zip, docs/_archive/tasks-archive-2026-12-08.zip, docs/_archive/tasks-archive-2026-12-09.zip. Then delete the docs/_archive folder itself if it is empty.
ITEM 2 — Add one line to .gitignore: docs/_archive/ (create the line only if missing; keep every other line unchanged).
ITEM 3 — Append one line to docs/CODEMAP.md: "docs/_archive/ is gitignored: task archive zips live on Drive (ACE_DREAM_PROJECT/archive), not in the repo."
CHECKS: run only `git status --short` and print it (max 15 lines); no vitest, no tsc, no build. REPORT (<= 6 lines): items done; files removed (names); .gitignore line added yes/no; last line "NOT checked in a real browser".
HARD LIMITS: nothing under src/ changes; the 9 task IDs in docs/tasks stay exactly as they are.
