# THREAT-1c Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Add `ADMIN_SECTION_META` `'threat'` entry + `ThreatAdminBlock.tsx` + place `<AdminSection id="threat">` right after `'events'` in `AdminPanel.tsx` + bilingual `vi/en` strings
- [x] ITEM 2 — Update `EventsAdminBlock.tsx` for `enemyCount` (`%`) & `enemyGear` (`cấp`), lock side to `'enemy'`, and show amber off-switch notice + bilingual `vi/en` strings
- [x] ITEM 3 — Update `src/engine/events.ts` (`formatEventPercent` / `formatSerializedEventModifiers` / labels) so `enemyGear` prints `"+2 cấp GEAR địch"` and `enemyCount` prints `"+20% tàu địch"`
- [x] TESTS & REPORT — Create `src/components/__tests__/threat1c.test.tsx` (4 tests), update touched admin tests if any, run targeted checks + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/THREAT-1c.report.md`
