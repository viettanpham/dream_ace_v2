# EVENTS-INFO-1 Report
PART A Hidden (showAdditionalInfo=false): eventUi.ts (real-time "(≈ N phút thật)"); TopHud.tsx & CommandEventsTab.tsx (eventUi.cycleLine + real-time wait); CommandOverviewTab.tsx (command.overview.monthlySplit* & vssApproval "(chia ...)" / "(chỉ để xem)"); BaseOverviewTab.tsx (incomeSplitLine "chia X/Y/Z"); MapView.tsx (map.monthReport.salaryFormula); BaseForcesTab.tsx (autoRefillDefault "(Theo Admin)"); RosterOverviewTab.tsx (doctrineAdminNote, priceAdminNote). Admin UI adds collapsed "player-extra-info" in Display.
PART B Tuần WP: SYS_EVENT_WP_WEEK_ID defaults to worldMonths (active 3, cooldown 9, offset 0, repeat true) + startAfterMonths 3; wpWeekMonthsV1 updates untouched untilOff saves only.
PART C Pop Bucket: computePopMilestoneBucket(pop, popCap) uses 10% bucket width (Math.floor(pct/10)*10), so toPct is the bucket lower bound (bucket 0 = [0%, 10%)); up prints "tăng lên trên {toPct}%", down prints "giảm xuống dưới {upperBound}%" (bucket 0 = "dưới 10%", no 0%).
PART D Bases Tab: added "Dân số" (pop / popCap + thin bar: red <10%, amber <30%, green) after "Cấp", plus "Thu nhập/tháng" (+X CR · +Y WP) on table & phone cards.
PART E Diagnosis (read-only 360-day sim, default config, NO code changed):
- Tier 1 outpost (border_outpost, cap 2000): start 1000 -> day 360: 0 (<10% at day 288); avg/day birth +1.340, death -0.447, mig -4.125; avg supply 3.31%, score 88.55.
- Tier 2 colony (veridian_colony, cap 5000): start 2500 -> day 360: 0 (<10% at day 261); avg/day birth +3.986, death -1.329, mig -11.496; avg supply 3.31%, score 95.35.
- Tier 4 fortress (debris_belt, cap 25000): start 12500 -> day 360: 0 (<10% at day 249); avg/day birth +18.420, death -6.140, mig -58.496; avg supply 6.71%, score 98.74.
- Bug? YES: supply decays 2/day from 70 with 0 passive resupply -> hits 0% (~day 35), driving score to 89-99 via supplyBadStress=3; outward migration scales off fixed basePopCap*0.4% instead of current pop, overwhelming +0.2%*pop natural growth.
- Proposal (unchanged): scale negative migration by current pop (not basePopCap), migrationPctPerDay 0.4 -> 0.15, supply.decayPerDay 2 -> 0.5, supplyBadStress 3 -> 1.
Checks: vitest eventsInfo1(4) + eventsMonthA + eventsMonthC + eventShow1 -> 4 files / 16 tests passed; npx tsc --noEmit -> 0 errors.
NOT checked in a real browser
