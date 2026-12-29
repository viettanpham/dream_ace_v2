# TASK EVENT3-ALL Progress

- [x] STEP A: Save prompt verbatim and create progress checklist
- [x] ITEM 0: Keep only GEAR-ECON-ALL.report.md and EVENT3-ALL.* in docs/tasks
- [x] STEP 0: Read-only audit of GameEvent, events.ts, baseEffects.ts, battle/monthly CR/WP/EXP, getGearSaleMult, getDonationEventMult, security presence, capture/loss, nation inbox/council, freelancer/aid/patrol/stationed
- [x] PART A: 3-layer events engine (A1-A5: extend GameEvent + eventInstances, base-effect provider 'event' + missing keys + securityPerDay/happiness clamp, eventScales + AI scale pick, world rows, nation rows + council + startNationEvent + news) + 5 tests + tsc
- [x] PART B: NEW engine/baseEvents.ts (B1 monthly roll & 9 rows + weights, B2 4 decision cards & inbox 'base_event' & auto/enemy resolution, B3 6 paid base events + Quỹ tổ chức sự kiện + shopping month discount & ledger 'khuyen_mai') + 5 tests + tsc
- [x] PART C: UI (C1 getActiveEventEffects view helper, C2 Command Sự kiện tab, C3 Top-bar event chip + grouped popover, C4 Base screen events + Tổ chức sự kiện dialog + Quỹ tổ chức sự kiện, C5 Hộp thư base_event/nation_event cards) + 4 tests + tsc
- [x] PART D: Admin tab "Sự kiện" (split/move EventsAdminBlock, 3 collapsed sections, table + edit box with all fields + live examples + admin search registration) + 3 tests + tsc
- [x] CHECKS & REPORT: Targeted vitest + tsc + CODEMAP + EVENT3-ALL.report.md
