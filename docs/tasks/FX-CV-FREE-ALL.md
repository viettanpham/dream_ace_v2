TASK FX-CV-FREE-ALL — World area effects, base reinforcement requests, civil force (freelancers) engine + UI. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/FX-CV-FREE-ALL.md, checklist FX-CV-FREE-ALL.progress.md, final report FX-CV-FREE-ALL.report.md and print it. On retry continue from the first unticked item. PART A, B, C, D in order, each compiles and passes its tests before the next.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching line ranges of files over 300 lines; one CODEMAP line per new/changed file.
RULES: do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx; do not enable Firebase; CURRENT_SAVE_VERSION stays 16 (optional fields only); both factions same rules; new switches default ON; every number editable in Admin with a live example; no caps or min/max beyond those written; vi.ts + en.ts; player words "chỉ huy" / "phe ta"; no meaning by colour alone; no emoji; no Claude lines in commits.
ITEM 0: keep only EVENT3-ALL.report.md and FX-CV-FREE-ALL.* in docs/tasks.
STEP 0 (read-only, max 8 lines): WorldOp state + 'world_op' baseEffects provider + battle mods in engine/worldOps.ts; engine/chiVien.ts keep reserve; fleets + marching/travel time; engine/forceCommit.ts rows; support force in engine/baseEconomy.ts (hireBaseSupport); baseJobs workforce; residentMigration travel; buildings hoc_vien, truong_bay_dan_su, doanh_trai.

PART A — world area effects "Hiện tượng vũ trụ" (engine + Admin)
A1. adminConfig.worldFx = { enabled true, chancePctPerDay 15, maxActive 0 (0 = no limit), rows: {id, nameVi, iconId, enabled, weight, durationDays, radiusHops 1, effects} }. Daily roll: row by weight, center = random base (frontline 2x), area = center + neighbours within radiusHops; WorldOp kind 'world_fx', faction 'world'. News at start and end.
A2. Catalog (same effect for both sides, no faction can buy it):
 bao_ion "Bão ion" 5 days: max shield -20%, SP regen -20%.
 mua_thien_thach_vt "Mưa thiên thạch" 4 days: -5% HP at battle start, base siege HP -1%/day, NM mining +30%.
 tinh_van "Tinh vân điện từ" 6 days: crit -10%, stealth units EVA +10%, intel on that base -1 level.
 gio_mat_troi "Gió mặt trời" 5 days: SP regen +30%, shield regen +20%.
 trong_luc "Dị thường trọng lực" 3 days: damage +15%, EVA -10%.
 lang_song "Vùng lặng sóng" 7 days: supply decay -50%, pirate chance -50%.
If bao_ion still exists as a faction storyteller op, remove it from faction ops (world only). An effect with no hook: listed "(chờ)", never faked.
A3. getAreaEffectsAt(sectorId) -> [{name, icon, lines, daysLeft}]: shown in base buff list ("Bão ion: khiên tối đa -20% · hồi SP -20% · còn 3 ngày"), Chuẩn bị trận line, and a block "Thời tiết vũ trụ" in Bộ chỉ huy intel section (visible without intel). Admin section "Hiện tượng vũ trụ".
Tests (4): spawn by weight on an area; both sides same mods; base effect applied then removed; enabled false = nothing.

PART B — base requests reinforcement (engine + Admin)
B1. Daily, both factions: a base asks when under raid / general assault, security band Nguy hiểm or worse, or garrison ready < 50% of cap. Need = GEAR up to cap x 70% (Admin).
B2. Neighbours within 2 hops first: each government gives min(its ready minus its chi viện keep reserve, need left); a tense neighbour refuses. GEAR travel, stay stayDays 10 as "Tăng cường từ <base>", count in defence and force commit, then return (losses persist, by source).
B3. Still short: ally faction creates nation inbox item 'reinforce_request' (council auto-approves by situation on timeout; chỉ huy may approve or refuse anytime; manual order wins) and the capital sends GEAR from its pool or a Bộ Tư lệnh fleet on defence; enemy leader AI decides by the same rule, no inbox.
B4. Log lines: "Tân Hải xin tăng cường: Bến Nghé gửi 3 GEAR (tới sau 3 ngày)". Base screen line "Tăng cường đang tới / đang đóng". Admin: switch, triggers, comfort %, hops, stayDays.
Tests (4): tense base asks; neighbour gives only spare; capital request goes to inbox and approves on timeout; GEAR return after stayDays, losses persist.

PART C — civil force "Lực lượng dân sự" (engine + Admin)
C1. life.freelancers {idle, contracted, onMission} per base (GEAR pilots). Sources: hoc_vien produces graduatesPerLevelMonth 2 x level; they first fill the regular garrison gap at normal recruit cost, the rest become idle freelancers. truong_bay_dan_su produces civilGraduatesPerLevelMonth 1 x level at level offset -5 (-4 at bậc II, -3 from bậc III), each 10% recruited as regular; its students count as employed. No population share. Existing support force migrates into contracted with no loss. Idle freelancers count as unemployed. Rename doanh_trai display to "Trung tâm Freelancer" (same id): its level = housing for contracted.
C2. Job board "Trung tâm giới thiệu Freelancer": a base posts {count, wageMonth} (government auto when contracted < garrison cap x civilTargetPct 50; chỉ huy may post or raise). Monthly: idle freelancers of the faction apply by score = wage / baseWage x security factor (Rất an toàn 1.2, An toàn 1.1, Trung bình 1.0, Nguy hiểm 0.75, Nguy hiểm cao 0.5) - hops x 0.05, then travel. Hire fee = current support hire cost, wage monthly from base fund; unpaid 1 month = they quit to idle. baseWage = current support upkeep.
C3. New force commit row "Lực lượng dân sự", own budget 300%: patrol 90, pirate 90, defence 70, attack 50, each 0-90; government auto-adjusts like other rows; manual wins. Patrol / pirate / counter-sabotage use civil first, regulars only fill the gap (civilFirst ON). Mission still short: base hires idle local freelancers for that mission, missionFeePerGear (default = support upkeep). Civil GEAR level = local regular level + civilLevelOffset -3. Losses like garrison.
C4. moveCivilForce(from,to,count): both base governments must agree (giver keeps civil target; receiver has housing and wage money); travel time; enemy AI same. Nation may post an opening with a bonus from nation fund.
C5. Event effect key 'idleFreelancers' (event phi_cong_tre): adds that many idle freelancers at the base, once; remove "(chờ)". stationedArrival / nationFleetChance: wire only if a real arrival system exists, else leave "(chờ)".
Admin section "Lực lượng dân sự & Freelancer": every number above. Tests (5): academy fills gap then pool; higher wage / safer base matched first; patrol uses civil first; per-mission hire pays fee; transfer needs both consents.

PART D — civil force UI
D1. Bộ chỉ huy > Căn cứ tab: new collapsible block "Freelancer" (no new top tab), title "Trung tâm quản lý Phi công và Nhân sự Freelancer", sub "phi công GEAR dân sự của phe ta". Order: totals (contracted / idle / on mission, standard wage, wages this month); "Lịch sử biến động nhân sự" newest 5 + [Xem thêm], filters Tuyển / Nghỉ việc / Điều chuyển / Tốt nghiệp / Thuê theo nhiệm vụ; "Đang tuyển (n)" with need, wage, security words, applicants travelling + [Tăng lương] [Hủy] [+ Đăng tuyển] (dialog with estimated applicants/month); "Theo căn cứ" table (phone: cards); "Điều chuyển" rows + [Điều chuyển dân sự] dialog with one consent line per base and reason, confirm disabled until both agree.
D2. Every base name is a BaseLinkChip with the existing behaviour (info dialog, no map jump). Same events also go into the Bộ chỉ huy log with filter "Freelancer" (one store, not two).
D3. Base screen section "Lực lượng dân sự": contracted/housing/idle/on mission, wage auto or manual slider, monthly cost, level vs regular, sources, opening + [Đăng tuyển] [Hủy], per-mission hires this month, switch "Chính quyền tự tuyển dân sự". Enemy base: intel 2 range, intel 3 exact, no buttons.
D4. Force commit table shows the civil row with its 4 cells and "Tổng 300%".
Tests (4): block renders totals, openings, one row per base; post opening calls engine; transfer disabled when one base refuses; base section wage manual/auto.

CHECKS: new test files + related with --reporter=dot, npx tsc --noEmit; NO full vitest, NO build. No horizontal overflow at 360px, buttons >= 44px on phone.
REPORT (<= 16 lines): parts done or not; files; effects left "(chờ)"; skipped and why; test result; last line "NOT checked in a real browser".
