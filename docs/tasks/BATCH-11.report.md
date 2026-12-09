# TASK BATCH-11 Report
STEP 0: Formation defaults lived in DEFAULT_FORMATION_CONFIG (50-50-50, total 50) sanitized by sanitizeFormationConfig; MapView rendered mission banner & lastRaidNotice without click jump; mapGenerator assigned names before rolling baseType via separate nameRng.
PART A (ITEM 1): Updated DEFAULT_FORMATION_CONFIG.rowCapacities to 25-25-30 (total 50, rowMinimums 0-0-0); stored Admin/save numbers stay preserved, Admin examples interpolate dynamically.
PART B (ITEM 2): Made mission banner & each lastRaidNotice line clickable buttons calling handleJumpToBannerSector (selectSector + requestMapFocus), plain div when !isVisible(), keyboard focusable, × close excluded.
PART C (ITEMS 3-5): Added per-type tags (outpost/colony/relay/fortress/shipyard) for all 3 sets in mapNames.json; generateMapPack now rolls baseType before names and picks via separate seeded nodeNameRng.
Rules: formation defaults -> src/data/formationConfig.ts (DEFAULT_FORMATION_CONFIG); banner jump & hidden guard -> src/components/MapView.tsx (handleJumpToBannerSector); type-matched picker -> src/engine/mapGenerator.ts (buildNameTagMap, pickBaseNameForType, generateMapPack).
Files changed: src/data/formationConfig.ts, src/engine/formation.ts, src/components/MapView.tsx, src/data/mapNames.json, src/engine/mapGenerator.ts, src/components/__tests__/batch11.test.tsx (new), plus 4 stale 50-50-50 assertions in formation tests.
Tests & typecheck: npx vitest run (8 related files / 43 tests) passed; npx tsc --noEmit passed (0 errors).
Docs: Updated docs/CODEMAP.md, docs/tasks/BATCH-11.progress.md, and docs/tasks/BATCH-11.report.md; CURRENT_SAVE_VERSION stays 16.
NOT checked in a real browser
