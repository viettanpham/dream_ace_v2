# TASK FX-CV-FREE-ALL Progress

- [x] STEP A & ITEM 0: Save prompt verbatim, create progress checklist, clean docs/tasks (keep only EVENT3-ALL.report.md and FX-CV-FREE-ALL.*)
- [x] STEP 0: Read-only audit of worldOps, chiVien, fleets/travel, forceCommit, baseEconomy (hireBaseSupport), baseJobs, residentMigration, buildings (hoc_vien, truong_bay_dan_su, doanh_trai)
- [x] PART A: World area effects "Hiện tượng vũ trụ" (A1-A3: config/daily roll/WorldOp kind 'world_fx', 6 catalog rows, remove bao_ion from faction ops, battle/base/intel hooks, getAreaEffectsAt UI in BaseBuffList/Prestage/Command Intel, Admin section) + 4 tests + tsc
- [x] PART B: Base reinforcement requests (B1-B4: daily triggers, 2-hop neighbours respecting chiVien reserve & tense refusal, travel/stayDays/return with persistent losses, capital inbox 'reinforce_request' & enemy AI, logs/BaseScreen line/Admin) + 4 tests + tsc
- [x] PART C: Civil force "Lực lượng dân sự" (C1-C5: life.freelancers + migration + hoc_vien/truong_bay_dan_su/doanh_trai rename, job board + monthly scoring/travel/wage/quit, forceCommit civil row 300% + civilFirst + per-mission hire, moveCivilForce + nation bonus opening, wire idleFreelancers event key, Admin section) + 5 tests + tsc
- [x] PART D: Civil force UI (D1 Command > Căn cứ collapsible Freelancer block, D2 BaseLinkChip + Command log "Freelancer" filter, D3 Base screen "Lực lượng dân sự" section + enemy intel 2/3, D4 Force commit civil row "Tổng 300%") + 4 tests + tsc
- [x] CHECKS & REPORT: Targeted vitest + tsc + CODEMAP + FX-CV-FREE-ALL.report.md
