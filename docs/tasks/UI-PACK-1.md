TASK UI-PACK-1 — GEAR stat dialog + medium/large battle cards + rank icons. UI only. Model: Helium. Target under 60 minutes. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/UI-PACK-1.md, checklist docs/tasks/UI-PACK-1.progress.md, tick items one by one, final report docs/tasks/UI-PACK-1.report.md and print it. On retry continue from the first unticked item. Do PART A, then B, then C.
ITEM 0 — Clean docs/tasks: delete every file except FLEET-LOG-2.report.md and UI-PACK-1.*. Delete nothing outside docs/tasks.
TOKEN SAVING: read docs/CODEMAP.md first; find code by grep; for files over 300 lines open only matching line ranges; after each item run only its related test; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16. New strings in vi.ts AND en.ts. Player words "chỉ huy" / "phe ta". No meaning by colour alone, no emoji. No Claude lines in commits.
STEP 0 (read-only, max 8 lines): src/components/gear/GearStatsBox.tsx and how derived stats are built (src/engine/stats.ts); BattleUnitFrame.tsx and the medium/large layouts that use it (also BattleRadarView.tsx); which roles exist in data for a battle unit (commander, secretary, task force leader, captain, vice captain, officer).

PART A — GEAR stats
ITEM 1 — Every stat in GearStatsBox is tappable (>= 44 px on phone) and opens a dialog docked at the bottom (BottomSheet dock="bottom", ship stays visible): name + icon, what it does (one or two sentences), current value, where it comes from (base, level, items, modules, buffs: only sources the engine really exposes, no invented numbers), how to raise it. Crit damage shows 150% base + bonus.

PART B — Card view, medium and large battles
ITEM 2 — Card frame: background tint by side with the word "Phe ta" / "Địch"; border colour by HP, smooth 100% green, 55% yellow, 25% orange, 8% red, HP % stays as text.
ITEM 3 — Buff mark = up arrow in green, debuff mark = down arrow in red. Unit whose turn it is: 4 corner brackets and a slightly larger card, back to normal after the turn. No layout jump for neighbours.

PART C — Rank icons (card and radar views)
ITEM 4 — One shared helper: rank icon LEFT of the name + name colour. Commander: star, #F2C14E. Secretary: badge, #C39BF5. Task force leader: flag, #F59A55. Captain: stat_3, #6FB6FF. Vice captain: stat_2, #5FD3C4. Officer: stat_1, #E8E8E8. Ordinary pilot: no icon, grey. Material Symbols (@material-symbols/font-400). Roles that do not exist in the engine are skipped and listed in the report.
ITEM 5 — Small/medium battles: icon + name, long name cut with "…", icon never cut, no rank words. Large battles: only the dot with the rank icon; PC hover shows a tag "icon + name", phone shows the tag on the selected unit. Tap still selects the target; long press opens the existing detail box, which gets one rank line.

TESTS (at most 6, src/components/__tests__/uiPack1.test.tsx): stat dialog opens with crit damage 150%; buff/debuff arrows and side word; current-turn brackets; rank icon per role; long name keeps icon; large battle hides names until selected.
CHECKS: uiPack1 plus gear and battle view related test files with --reporter=dot + npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
HARD LIMITS: no engine, data or balance change; no horizontal overflow at 360 px; save 16. In old tests change only what fails because of the new look.
REPORT (<= 12 lines): items done; files deleted count; files changed; roles skipped; test result; last line "NOT checked in a real browser".
