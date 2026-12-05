Files created/changed:
- src/data/characterRoster.json (44 chars unchanged from attachment; m05-dahlia & m13-elise have 3 raw buffs strings)
- src/data/characterRoster.ts (`ROSTER`, `RosterCharacter`, `RosterGroup`, `RosterDomain`, `DOMAIN_LABEL`, `DOMAIN_COLOR`, `GROUP_LABEL`, `ENEMY_ACCENT`, `getRosterGroup()`, `getRosterById()`, `getMirror()`)
- src/engine/pilotLibrary.ts (`RosterLibraryEntry`, `PilotLibraryData.roster`, `PilotLibraryCounts.rosterImages`, `loadLibrary()`)
- src/engine/__tests__/characterRosterChar7a.test.ts, docs/CODEMAP.md, docs/tasks/CHAR-7a.{md,progress.md,report.md}
Tests: `npx vitest run --reporter=dot src/engine/__tests__/characterRosterChar7a.test.ts` (4 passed) + `npx tsc --noEmit` (PASS).
NOT checked against the live CDN in a browser.
