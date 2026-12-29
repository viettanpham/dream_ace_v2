<USER_REQUEST>
TASK SEC-ALL — Secretaries (thư ký): engine + UI + Admin. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/SEC-ALL.md, checklist SEC-ALL.progress.md, final report SEC-ALL.report.md and print it. On retry continue from the first unticked item. PART A then B, each compiles and passes its tests.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching line ranges of files over 300 lines; one CODEMAP line per new/changed file.
RULES: do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx; do not enable Firebase; CURRENT_SAVE_VERSION stays 16 (optional fields only); vi.ts + en.ts; player words "chỉ huy" / "phe ta"; no meaning by colour alone; no emoji; every number editable in Admin with a live example; no caps beyond those written; no Claude lines in commits.
ITEM 0: keep only UI-PHONE-MAP.report.md and SEC-ALL.* in docs/tasks. Fix the 2 stale tests in mapFrontlineF2.test.tsx (tests 4-5 expect old labels; match the current "(Ta N · Địch M)" text).
STEP 0 (read-only, max 8 lines): officer seats and buffs (engine/admirals.ts computeBattleAdmiralPlan, getFleetCommandSeatInfo); task force leader choice (engine/taskForces.ts); fleet and task force travel time (engine/fleets.ts, engine/travel.ts; days or hours?); how an officer maps to a GEAR in battle; command/CommandCmdrFleetDetail.tsx and CommandCmdrOfficerDialog.tsx.

PART A — engine
A1. A secretary is an EXTRA role on an existing VSS Commander fleet officer (captain, vice or officer); she keeps her seat. Three levels, Admin list (name, speedPct, minSavedHours, statPct, buffEffectPct, max):
 L3 "Thư ký Commander": 20, 18, 30, 20, 5
 L2 "Thư ký phụ": 15, 15, 25, 15, 5
 L1 "Trợ lý": 10, 12, 20, 10, 5
No numbering in names. One person holds one level.
A2. Posting: 'with_fleet' (default), 'with_commander', 'at_hq'. Only 'with_fleet' gives the fleet buffs. In the other two she keeps her seat, but her fleet loses her secretary buff; with_commander: her own GEAR fights beside the chỉ huy and keeps statPct.
A3. Same fleet or task force: only the highest secretary counts.
A4. statPct: multiplies all final combat stats of HER OWN GEAR only. buffEffectPct: raises the strength of the officer buffs of her fleet / task force.
A5. Travel: saved = max(trip x speedPct%, minSavedHours); trip after saving = max(trip - saved, 1 hour). Example L3: 48h -> 30h; 24h -> 6h; 10h -> 1h. Travel must work in hours for trips with a secretary (optional field; other trips unchanged). Applies to the fleet or task force she moves with; ETA everywhere shows the same result.
A6. Leader priority when choosing a task force leader and in battle: secretary (higher level first) > captain > vice > officer. Player's manual choice still wins.
A7. Removing her from the seat or losing the fleet ends the secretary role.
Tests (6): trip examples 48/24/10h; highest only; statPct only her GEAR; buff effect raised; at_hq removes fleet buff; leader priority.

PART B — UI + Admin
B1. Officer dialog: line "Chức kiêm", button [Bổ nhiệm thư ký] (choose level; shows effects in words and how many of that level are used x/5), [Đổi vị trí] with the 3 postings and what each changes, [Thôi chức thư ký]. Refusal reason in words.
B2. Fleet detail: secretary line with level, posting and effects; officer row shows the role as text + icon.
B3. New block "Thư ký" in the Hạm đội screen: per level used x/max, each person with fleet, posting, [Xem].
B4. Dispatch screen and travel lines: "tới sau 30 giờ (thư ký giảm 18 giờ)".
B5. Admin section "Thư ký": the 3 rows, all fields, live example "Chuyến 48 giờ với Thư ký Commander: còn 30 giờ". Register in admin search.
Tests (4): appoint from dialog; max reached refused; block lists people; dispatch shows the saved hours.

CHECKS: new test files + related (taskForces, admirals, travel, cmdr UI, mapFrontlineF2) with --reporter=dot, npx tsc --noEmit; NO full vitest, NO build. No horizontal overflow at 360px, buttons >= 44px on phone.
REPORT (<= 14 lines): parts done or not; files; how officer -> GEAR was resolved; skipped and why; test result; last line "NOT checked in a real browser".
</USER_REQUEST>
