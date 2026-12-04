# CHAR-1 Report
- Files created: src/data/pilotPersonas.ts, src/engine/pilotLibrary.ts, src/engine/__tests__/pilotLibraryChar1.test.ts (plus docs/tasks/CHAR-1.*).
- src/data/pilotPersonas.ts exports: PILOT_PERSONAS, PERSONA_STAT_ORDER, ROLE_CATEGORY_LABEL, ROLE_CATEGORY_COLOR.
- src/engine/pilotLibrary.ts exports: CHANNEL_URLS, PILOT_LIBRARY_SNAPSHOT_KEY, CONTENT_SOURCE_STORAGE_KEY, loadChannel, resolveRelease, loadLibrary, loadChapter, loadPilotLibrary, imageUrl, readPilotLibrarySnapshot, writePilotLibrarySnapshot, clearPilotLibraryMemoryCache, getContentSourceChoice, setContentSourceChoice, usePilotLibrary.
- Rules: raw -> jsDelivr fallback; tag lookup in stable/preview history; VERIFIED-only imageUrl w/ full fallback; memory cache + localStorage snapshot stale fallback; no save changes.
- Tests: 5/5 passed in src/engine/__tests__/pilotLibraryChar1.test.ts (--reporter=dot); tsc: 0 errors (npx tsc --noEmit).
NOT checked against the live CDN in a browser
