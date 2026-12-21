TASK MAP-FORCES-1 — Show forces on the map with icons only (no words on the map): orbit ring with fleet medals, garrison shield, patrol, pirate hunt, besieged ring, marching lines, "+N", a map toggle "Lực lượng", a legend card, and a long-press tooltip. Display only. Model: Hydrogen.
If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume protocol): read docs/tasks/MAP-FORCES-1.md, docs/tasks/MAP-FORCES-1.progress.md and docs/tasks/MAP-FORCES-1.report.md if they exist and continue from them; otherwise create the .md with this prompt text and write .progress.md after each ITEM. Never redo a finished ITEM.

TOKEN SAVING: read only the files in FILES; use grep with -n and sed -n ranges, never print a whole file; MapView.tsx is about 4900 lines, never open it whole. Run only the related test files with --reporter=dot.

RULES: no engine change; save version stays 16; no Firebase; no battleVfx files; every new string in vi.ts AND en.ts; no word on the map itself (words only in the legend card, the tooltip and the tap card); never rely on colour alone (each icon has its own shape); ONE new branch only, no Claude or Co-Authored-By lines in commits; never merge into main.

FILES: src/components/MapView.tsx, src/components/mapStatusBadges.ts, NEW src/components/mapForcesBadges.ts (pure helper), NEW src/components/MapForcesLegend.tsx, src/utils/statusDisplayPrefs.ts (or the existing prefs file) for the toggle and the first-open flag, src/types/game.ts (read only), src/engine/fleets.ts (read only), vi.ts, en.ts, NEW src/components/__tests__/mapForces1.test.tsx.

ITEM 0 (read-only, max 8 lines in .progress.md): (1) where MapView draws a base node and its current badges (pirate, contested, underAttack, notAdjacent); (2) what data gives each number: BaseLifeState garrison, patrolSquad, secMonth sorties, force commit groups local / garrison / orbital / patrol, AutoMissionKind patrol / pirate / mission; (3) how a Fleet at a base is read (locationId, pool, role, faction) and HOW the fleet kind (base / national / commander) is stored or derived (fleets.ts forceMult base 1 / national 2 / commander 3); (4) how a fleet on the move is read (route, targetId, etaDay) and who owns it; (5) where the ⓘ button of the map header is and where a "show once" flag can be stored. If something does not exist, say so and use the nearest field; do not invent engine fields.

ITEM 1 — helper src/components/mapForcesBadges.ts (pure, no React): getBaseForceBadges(pilot, sectorId) returns { orbit: { base: n, national: n, commander: n }, garrison: n, patrol: n, pirateHunt: n, besiegers: n | null, pirate: boolean, hidden: n } where n counts GEAR. Rules: ONLY our own bases (and our capital) get badges; enemy and neutral bases get nothing except what the map already shows. Priority when space is short: besieged ring > pirate skull > garrison > orbit medals (commander, national, base) > patrol > pirate hunt. A base shows at most 3 force badges (the ring, the skull and the besieged pill do NOT count); the rest are folded into hidden = N and shown as a "+N" badge. Also getMarchLines(pilot) returns our fleets and detachments on the move: { fromId, toId, gear, kind } (kind: base | national | commander), merged per from/to/kind.

ITEM 2 — drawing on the map (small, no words). For each own base node:
a) Orbit: a dashed ring around the node; one small medal per fleet kind that has GEAR > 0, placed on the ring with its number beside it: GOLD medal with a STAR inside = hạm VSS Commander, SILVER medal with a FLAG inside = hạm quốc gia, BRONZE medal with a DOT inside = hạm thường. Medals are small inline SVG (circle + two short ribbon lines), NOT emoji.
b) Garrison: a small pill under the node with a shield icon + number.
c) Patrol: a small pill with a radar icon + number. Pirate hunt: a small pill with a crosshair icon + number.
d) Pirates: keep the existing skull exactly as it is.
e) Besieged (contested and enemy present): a solid red ring around the node plus a red pill with a crossed-swords icon + the enemy count.
f) "+N" grey pill when hidden > 0.
g) Marching: a dashed line from the origin node to the target node with a small pill in the middle showing the medal of its kind + GEAR; no arrows on badges.
Pills sit in one row under the node (max 3 + "+N"); on a 360 px phone nothing may overlap the base name; at far zoom hide the pills and keep only the ring, medals and skull. Tap a base keeps opening the existing card; ADD to that card one "Lực lượng" section with one plain-words line per non-zero item (e.g. "Hạm VSS Commander trên quỹ đạo: 5 GEAR", "Quân đồn trú: 12 GEAR", "Đang đi diệt cướp biển: 4 GEAR").

ITEM 3 — toggle and legend. A small chip on the map header "Lực lượng" with on/off state (default ON, saved in the prefs file). When OFF nothing from ITEM 2 is drawn (skull and existing badges stay). Next to it an "ⓘ" button opens the card "Chú thích lực lượng": one row per icon (the drawn icon + one short sentence): orbit ring + gold medal / silver medal / bronze medal, shield, radar, crosshair, skull, red ring + swords, dashed line, "+N". The card opens once automatically the first time the map is opened (flag in prefs), never again by itself. Long-press (500 ms) on a badge or medal shows a one-line tooltip with the same sentence plus the number (e.g. "Đang tuần tra: 4 GEAR").

TESTS (4, small): (a) helper: a base with commander 5, national 3, base 6, garrison 12, patrol 3, pirateHunt 4 returns 3 badges + hidden 2 in the priority order; (b) enemy base returns no force badges; (c) getMarchLines merges two fleets of the same kind on the same route and keeps different kinds apart; (d) render: toggle OFF draws no force badge, toggle ON draws medals with the right inner mark, legend opens once then not again.

CHECKS: run only the new test file and the existing map test files related to MapView / mapStatusBadges with --reporter=dot, then npx tsc --noEmit. Do not run the whole suite.

REPORT (max 12 lines): items done, files changed, test results, ITEM 0 findings that changed the plan, what was NOT done. Last line exactly: NOT checked in a real browser.
