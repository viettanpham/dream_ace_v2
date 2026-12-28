TASK GEAR-ECON-ALL — GEAR warehouse, shop, trade board, shipments with escorts, and UI. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/GEAR-ECON-ALL.md, checklist docs/tasks/GEAR-ECON-ALL.progress.md, final report docs/tasks/GEAR-ECON-ALL.report.md and print it. On retry continue from the first unticked item. PART A, B, C in order, each compiles and passes its tests before the next.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching line ranges; one CODEMAP line per new/changed file.
RULES: do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx; CURRENT_SAVE_VERSION stays 16 (optional fields); both factions same rules, no cross-faction trade; new switches default ON; numbers editable in Admin with a live example; no caps beyond those written; vi.ts + en.ts; "chỉ huy" / "phe ta"; no meaning by colour alone; no emoji; no Claude lines in commits; do not enable Firebase.
STEP 0 (read-only, max 8 lines): spare GEAR dock state (engine/gearRecovery.ts); production surplus path; recruit cost; purchase tax helper; transport fleets; ambush roll in engine/supplyConvoys.ts and components/EventMissionDialog.tsx; COMMAND_TABS and COMMAND_GROUPS; base screen. Reuse these, do not rebuild.
ITEM 0: delete every file in docs/tasks except EVENT2-ALL.report.md and GEAR-ECON-ALL.*.

PART A — engine/gearMarket.ts.
Kho GEAR = the spare dock (migrate its stock): life.gearStock [{level,count}]. Capacity = (100 + 10 x (level-1)) x type multiplier (x2 shipyard, can_cu, fortress, warehouse, logistics, hangar; x100 capital). Production goes into the kho; government order: fill own garrison gap -> spare reserve -> offer the rest; full -> sell oldest surplus at the current sale price.
Unit price = production cost x 150% x clamp(1.3 - 0.5 x stock/(gap+stock), 0.8, 1.3) x getGearSaleMult; manual % price (Admin, base government, council) overrides until reset. Purchase tax out of the price (base + nation).
Board: bases with a Chợ sell; trade centre at the capital and tram_thuong_mai bases lists every own kho; without it a government sees neighbours within 2 hops.
buyGear(buyer base|chi_huy|nation, from, to, level, count). Government auto buys when cheaper than recruiting. Inbox kind 'gear_aid' when a base has a gap and no money; on timeout the council approves with the nation fund.
Tests (5, gearMarketA.test.ts).

PART B — shipments on transport fleets (none free -> wait), travel by hops.
Escort pricing: normal base 500, VSS base 2000, plus per GEAR 5% / 10%; rent(n) = base x n x (100 + n x plus)/100. Combos (Admin list): Thường 4 -30%, An toàn 6 -25%, Bảo vệ 8 -20%, VIP 12 -10% (capital only) = 1680/2925/4480/8640. Extra escorts n x 500, no limit. Escort GEAR come from the seller 'Tuần tra' row; shortfall = paid hired escorts.
Elite VSS fleets: idle fleets at the seller base or capital; sizes 4,6,8,12,16,24,36 plus "full", only if leftover is 0 or >= 4; travel when not at the seller = hops x (n x 100) x (100 + n x 10)/100, 1 day per hop; final = (rent + travel) x ratio (start 0.1, +0.1 every 30 world years, max 1.0); return free.
VAT 10% added on the invoice total -> nation fund.
Tests must include: 12 VSS ratio 0.5 = 26400; from capital 3 hops = 30360; invoice 400000 + 1680 + 26400 + VAT = 470888.
Ambush: same daily roll as supply convoys (+ pirates, + chan_doan_tiep_te may target GEAR shipments), strength 4..12, force comparison; loss -> 50% of cargo destroyed, escort losses persist. Mission 'ho_tong_gear' 2 days with Xuất kích / Căn cứ tự điều quân / Toàn lực xuất kích. News for arrival and ambush.
Tests (5, gearMarketB.test.ts).

PART C — UI.
Bộ chỉ huy section "Chợ GEAR" (add to COMMAND_TABS and the fitting group): sentences (GEAR waiting for sale; garrison shortage + list; price cheaper/dearer than standard), [Điều chỉnh giá] with confirm dialog showing old and new price, [Về tự động]; "Các căn cứ đang bán GEAR" lines with [Mua]; "Đang vận chuyển (n)": "[A] → [B]: đoàn hộ tống <tên> gồm <e> GEAR đang vận chuyển <c> GEAR, còn <d> ngày nữa sẽ tới căn cứ [B] để bàn giao." + [Xuất kích giải cứu] when ambushed (opens EventMissionDialog); "Căn cứ xin hỗ trợ GEAR" card (amount min..max, Quỹ quốc gia | Quỹ chỉ huy, [Duyệt] [Từ chối]).
Buy dialog: Số lượng, Giao tới, Nguồn tiền, Gói hộ tống, Thuê thêm GEAR hộ tống, VSS elite fleet select + collapsible fleet info, route chips with security in words, invoice with VAT and bold total, [XÁC NHẬN MUA] [HỦY]. All numbers from the engine quote.
Base screen "Kho GEAR — used/cap": per-level lines with %, TRẠNG THÁI (Dự phòng giữ lại / Đem bán / Giá hiện tại), production line, switch "Chính quyền tự mua/bán". Enemy base by intel, no controls.
Base chips: outside battle jump to map, in battle info dialog only. No horizontal overflow at 360px, buttons >= 44px on phone.
Tests (5, gearMarketUi.test.tsx).

CHECKS: the 3 new test files + event2a, spare dock and transport tests with --reporter=dot, then npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
REPORT (<= 14 lines): parts done or not; files changed; anything skipped and why; test result; last line "NOT checked in a real browser".
