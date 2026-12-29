TASK EVENT3-ALL — 3-layer events (Thế giới / Quốc gia / Căn cứ): engine, base events, UI, Admin. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/EVENT3-ALL.md, checklist EVENT3-ALL.progress.md, final report EVENT3-ALL.report.md and print it. On retry continue from the first unticked item. PART A, B, C, D in order, each compiles and passes its tests.
TOKEN SAVING: grep docs/CODEMAP.md first; open only matching line ranges of files over 300 lines; one CODEMAP line per new/changed file.
RULES: do not touch utils/battleVfx.ts or BattleVfxOverlay.tsx; do not enable Firebase; CURRENT_SAVE_VERSION stays 16 (optional fields only); both factions same rules; new switches default ON; every number editable in Admin; no caps or min/max beyond those written; vi.ts + en.ts; player words "chỉ huy" / "phe ta"; no meaning by colour alone; no emoji; no Claude lines in commits.
ITEM 0: keep only GEAR-ECON-ALL.report.md and EVENT3-ALL.* in docs/tasks.
STEP 0 (read-only, max 12 lines): GameEvent (types/game.ts) + isEventActive/getActiveModifiers (engine/events.ts); EFFECT_KEYS + registerBaseEffectProvider (engine/baseEffects.ts); where battle and monthly base CR/WP/EXP read events; getGearSaleMult hooks (engine/baseProduction.ts); getDonationEventMult (engine/refugeeCamp.ts); security presence in engine/baseLife.ts; capture/loss hook; nation inbox + council path; freelancer, base aid request, auto patrol, stationed groups: which exist.

PART A — engine
A1. Extend GameEvent (no second engine): layer 'world'|'nation'|'base' (existing rows = world; sys_national_support and starter support = nation), faction 'both'|'allied'|'hostile', trigger 'calendar'|'auto'|'random'|'paid'|'card'|'council', baseEffects [{key,value}], calendar {month,fromDay,toDay}, durationMonths, chance per month/year, description vi/en with tokens <quốc gia> <căn cứ> <ngày kết thúc>. Running ones: optional pilot.eventInstances [{id,rowId,layer,faction,sectorId?,startDay,endDay,scale?,choice?}]. Same row at same place extends endDay, never duplicates.
A2. Effects through a base-effect provider 'event'; different events add; reductions obey applyReductionFloor. Reuse existing effect keys where meaning matches; add the missing ones (battle CR/WP/EXP %, base WP income, securityPerDay, gearSale, gearOutput, upkeep, donationPct [-> getDonationEventMult 1 + sum/100], nationIncome, buildingOutput, buyPrice, candidate chance/count, patrolFreqMult, patrolGearPlus, stationedArrival, nationFleetChance, stationedExtendDays, welfareLevel). A key whose system does not exist: status 'later', shown "(chờ)". securityPerDay x active days goes into that month's security presence; happiness clamps at its max. Nation/base events never carry combat ATK/DEF/HP.
A3. Scales for every paid event: eventScales [normal "Bình thường" effect x1 fee x1; big "Lớn" x2 / x5; huge "Siêu lớn" x3 / x10], Admin list. Duration and +30 extension days do not scale. AI picks the biggest scale with fee <= 10% of the paying fund, else normal.
A4. World rows (both factions). Keep Giờ vàng, Tuần WP, Ngày hội do thám, Cuộc thi trinh sát. Random: mua_thien_thach "Mưa thiên thạch khoáng" 10%/month, random center + 2 hops, nmOutput +50, 1 month; thi_truong_gear "Thị trường GEAR sôi động" 8%/month, gearSale +20, 1 month; khung_hoang_nang_luong "Khủng hoảng năng lượng" 5%/month, upkeep +20, 1 month. Calendar (months active/cooldown/offset): hoi_cho_vu_khi "Hội chợ vũ khí" gearSale +30, 2/10/4; mua_di_cu "Mùa di cư" attraction +30, 3/9/5; con_sot_khoang_san "Cơn sốt khoáng sản" nmOutput +50, 3/9/8.
A5. Nation rows (each faction). Keep Trợ cấp quốc gia.
 chuc_mung_nam_moi "Chúc mừng năm mới" both, month 1 days 1-15: happiness +100, securityPerDay 300, battle CR +100, WP +100, EXP +200, base CR +100, WP +100.
 hoa_dang "Lễ hội hoa đăng" allied, month 6 days 1-15: happiness +10, securityPerDay 100, battle CR/WP/EXP +100, base CR/WP +100. truong_sinh "Lễ hội Trường Sinh" hostile: same time and effects.
 quoc_khanh "Lễ quốc khánh" both, month 9 (config): happiness +5, donationPct 50, 1 month.
 ung_ho_tien_tuyen "Phong trào ủng hộ tiền tuyến" auto when faction lost >= 2 bases in a month: donationPct 100, loyalty +5 at front bases, 1 month.
 mung_chien_thang "Mừng chiến thắng" auto on capture: happiness +5, 1 month. quoc_tang "Quốc tang" auto on loss: happiness -5, donationPct 50, 1 month.
 nam_boi_thu "Năm bội thu" 10%/year: taxOutput +10, 3 months. be_boi_tai_chinh "Bê bối tài chính" 5%/year: nationIncome -10, 2 months; council may pay 5% of nation fund to end it.
 Council-opened (feeCr 500000 from nation fund, 2 months, same row again after 12 months, council proposes every 3 months via existing inbox; chỉ huy action startNationEvent(rowId, scale); enemy leader decides without inbox): ngay_hoi_tuyen_quan "Ngày hội tuyển quân" recruitCost -30, happiness +3, loyalty +2; thang_san_xuat "Tháng sản xuất vũ khí" gearOutput +50, nmOutput +20, taxOutput +5.
 News when a world/nation event starts: "[<quốc gia>] <tên> bắt đầu · đến <ngày>".
Tests (5): new year both factions, EXP x3, happiness clamped; 15 days add 4500 security; hoa_dang allied only, truong_sinh hostile only; capture starts both mung_chien_thang and quoc_tang, re-trigger extends; huge nation event fee 5000000, recruit -90, second start within 12 months refused.

PART B — NEW engine/baseEvents.ts
B1. Once per month per base roll baseEventChancePct 5; on success pick ONE eligible row by weight (10 each): le_hoi_mua_vu "Lễ hội mùa vụ" (happiness > 70: base income +10, happiness +3, 1 month); dich_benh "Dịch bệnh" (camp > 80% or no tram_y_te; weight -25% per tram_y_te bậc) card; dinh_cong "Đình công" (unemployment > 20% or happiness < 30) card; lan_song_nhap_cu "Làn sóng nhập cư" (attraction top 20% of faction: pop growth +2, 1 month); mo_moi "Phát hiện mỏ mới" (has mo_khai_thac: nmOutput +100, 2 months); su_co_cong_trinh "Sự cố công trình" (weight -33% per dich_vu_dan_sinh bậc) card on 1 random built building; doan_thuong_nhan "Đoàn thương nhân ghé" (supplyCost -30, gearSale +20, 1 month); phi_cong_tre "Phi công trẻ tài năng" (+3 idle freelancers, "(chờ)" if no freelancer system); bat_gian_diep "Bắt được gián điệp" card. Bad rows weight x2 when security band is Nguy hiểm or worse; good rows x2 when happiness >= 70.
B2. Cards: inbox kind 'base_event', deadline 30 days. dich_benh [Mua thuốc: 1 CR per 50 people, ends now] [Cách ly: attraction -50, 1 month] [Bỏ mặc: death rate +30, 1 month]. su_co [Sửa gấp: 50% of current-level build cost] [Để tự sửa: paused 10 days]. dinh_cong [Tăng phúc lợi: welfare 200% for 3 months, ends] [Từ chối: building output -30 for 15 days, loyalty -5]. bat_gian_diep [Thẩm vấn: intel 3 on nearest enemy base 1 month] [Trao đổi: +20000 CR to base fund]. No answer (enemy base: at once): government takes the paid/fix option if the fund keeps >= 3 months upkeep, else the free one; spy: Trao đổi when fund is under 3 months upkeep, else Thẩm vấn. Log in base log.
B3. Paid: startPaidBaseEvent(sectorId,rowId,scale) for chỉ huy at our bases; base government (both factions) starts one when fund keeps >= 3 months upkeep after paying and it fits. Effects at Bình thường; reasons 'not_enough_cr'|'needs_building'|'cooldown'.
 to_chuc_le_hoi "Tổ chức lễ hội": fee ceil(pop/100), again after 6 months: happiness +10, loyalty +2, donationPct 20, attraction +10, 1 month.
 hoi_cho_gear "Hội chợ GEAR": 30000, needs xuong_che_tao: gearSale +20, base income +10, attraction +5, 1 month. tuyen_quan "Chiến dịch tuyển quân": 15000: recruitCost -30, gearOutput +10, loyalty +1, 1 month. These two: repeat within 90 days = price x2.
 ngay_hoi_viec_lam "Ngày hội việc làm": 100000, cooldown 1 month: loyalty +2, battle CR +30 and EXP +30 at this base, base income +30, candidate chance +30, count +30, 1 month.
 thang_tri_an "Tháng trị an": cooldown 2 months, fee = 100000 + 10000 per stationed group extended + 30000 per elite VSS fleet extended (chỉ huy ticks which), whole fee x scale: securityPerDay 500, happiness +10, loyalty +3, patrol frequency x2 (x3, x4 at bigger scales), patrolGear +2, stationed arrival +30, nation fleet chance +10, extend ticked groups 30 days, 1 month.
 thang_mua_sam "Tháng mua sắm": opening fee 100000 from base fund, cooldown 3 months: happiness +10, loyalty +3, attraction +10, buyPrice -30, 30 days. The discount is paid from a NEW per-base "Quỹ tổ chức sự kiện": needs >= 500000 (1000000 big, 1500000 huge) to open; may go negative; reopen only after debt repaid and refilled; filled by chỉ huy deposit or government transfer. Discount only for buyers that are NOT that base government (chỉ huy, other bases, nation, fleets); chỉ huy personal shop only when the event is at the capital. Ledger 'khuyen_mai', one summary line in base log at end.
Tests (5): seeded roll picks le_hoi_mua_vu; medicine for 100000 people = 2000 CR, timeout follows fund rule; festival at 500000 people = 5000/25000/50000, +10/+20/+30, cooldown refused; Để tự sửa pauses 10 days; shopping month discounts chỉ huy not base government, fund can go negative.

PART C — UI
C1. View helper getActiveEventEffects({layer?,faction,sectorId?}) -> events with effect lines + additive totals with parts; UI does no math.
C2. Bộ chỉ huy tab Sự kiện: groups Thế giới / Quốc gia / Căn cứ, each Đang chạy / Sắp tới / Đã qua. Each event: name, scale, place, end date like "15/01 Năm 4", one grey description paragraph, ONE line per effect. Enemy rows carry the enemy nation name; enemy base events only from intel 2. Block "Tổng cộng đang hưởng" on top, e.g. "Giá bán GEAR +40% = Thị trường GEAR sôi động +20% · Hội chợ GEAR +20%". Block "Mở sự kiện quốc gia".
C3. Top-bar event chip counts all active; popover grouped by layer, same lines.
C4. Base screen: line "Sự kiện tại căn cứ: …", its total block, "Tổ chức sự kiện" buttons; button opens dialog with scale choice, each showing fee, effects, fund left, [Xác nhận] [Hủy]; refusal in words with time left. Show "Quỹ tổ chức sự kiện" (debt written "(nợ)") with deposit / transfer.
C5. Hộp thư cards with days left, each option with cost and effect in words, "Nếu không chọn: chính quyền tự quyết".
Tests (4).

PART D — Admin tab "Sự kiện": move EventsAdminBlock rows in (split the file, move-only first); 3 collapsed sections Thế giới / Quốc gia / Căn cứ; table name, on/off, trigger, duration, effects, [Sửa] [Nhân bản] [Xóa]; edit box with every field incl. descriptions, baseEventChancePct, weights, scales, fees, cooldowns, council interval, auto fund %, festival people per CR, event fund thresholds; live example per number; register in admin search.
Tests (3).

DESCRIPTIONS (descriptionVi; write matching descriptionEn):
Giờ vàng: Giờ cao điểm của chiến trường: mọi chiến thắng đều được thưởng gấp đôi EXP, Credit và WP.
Tuần WP: Bộ chỉ huy tăng gấp đôi điểm chiến công (WP) cho mọi trận đánh của các chiến binh.
Ngày hội do thám: Giới tình báo tụ họp, thương nhân tình báo mang theo nhiều tin cấp cao hơn thường lệ.
Cuộc thi trinh sát: Các đội trinh sát thi tài, thương nhân tình báo mang thêm hàng mỗi lần ghé.
mua_thien_thach: Một trận mưa thiên thạch giàu khoáng chất rơi xuống <căn cứ> và vùng lân cận, các mỏ khai thác làm việc hết công suất.
thi_truong_gear: Nhu cầu GEAR tăng vọt khắp thiên hà, xưởng nào có hàng cũng bán được giá cao.
khung_hoang_nang_luong: Nguồn năng lượng khan hiếm, chi phí duy trì công trình ở mọi nơi tăng cao.
hoi_cho_vu_khi: Hội chợ vũ khí liên thiên hà khai mạc, các nhà buôn săn lùng GEAR với giá hời cho người bán.
mua_di_cu: Mùa di cư lớn bắt đầu, dòng người đổ về những căn cứ an toàn và nhiều cơ hội.
con_sot_khoang_san: Giá khoáng sản tăng mạnh, các mỏ đẩy mạnh khai thác Vật liệu nano.
Trợ cấp quốc gia: <quốc gia> trích ngân sách thưởng thêm cho các chiến binh: thắng trận nhận thêm EXP, Credit, WP.
chuc_mung_nam_moi: Chúc mừng năm mới - năm mới đến rồi, mọi người hãy cùng quây quần bên gia đình, cầm ly rượu chúc mừng năm mới, chúc cho 1 năm an lành và thắng lợi đến với chúng ta... các sự kiện năm mới tổ chức trên khắp mọi nơi trên <quốc gia>.
hoa_dang: Lễ hội truyền thống hoa đăng của <quốc gia>, nơi người dân vui chơi đón lễ hội hoa đăng truyền thống của VSS... mọi nơi trên VSS đều tổ chức như 1 truyền thống văn hóa lâu đời... nghe các bậc tiền bối nói, nếu bạn thả hoa đăng trong lúc ước nguyện thì có thể điều ước sẽ thành hiện thực...
truong_sinh: Lễ hội Trường Sinh truyền thống của <quốc gia>: người dân cầu chúc trường thọ, khắp nơi rực rỡ đèn hoa, chiến binh được thưởng hậu hĩnh.
quoc_khanh: Ngày quốc khánh <quốc gia>: cờ hoa khắp các căn cứ, người dân hân hoan và quyên góp nhiều hơn cho đất nước.
ung_ho_tien_tuyen: <quốc gia> vừa mất căn cứ, người dân khắp nơi đồng lòng quyên góp cho tiền tuyến.
mung_chien_thang: <quốc gia> vừa chiếm được <căn cứ>, cả nước mừng chiến thắng.
quoc_tang: <quốc gia> mất <căn cứ>, cả nước để tang những người đã ngã xuống; người dân quyên góp giúp đỡ gia đình họ.
nam_boi_thu: Kinh tế <quốc gia> phát đạt, mọi ngành nghề làm ăn thuận lợi, thuế thu về nhiều hơn.
be_boi_tai_chinh: Một vụ bê bối tài chính bị phanh phui, ngân khố <quốc gia> thất thu. Hội đồng có thể chi tiền để dập vụ việc sớm.
ngay_hoi_tuyen_quan: <quốc gia> mở ngày hội tuyển quân toàn quốc, thanh niên nô nức nhập ngũ, chi phí tuyển GEAR giảm mạnh.
thang_san_xuat: <quốc gia> phát động tháng thi đua sản xuất, các xưởng làm việc ngày đêm.
le_hoi_mua_vu: Người dân <căn cứ> ấm no, hạnh phúc, tổ chức lễ hội mừng mùa bội thu.
dich_benh: Dịch bệnh bùng phát tại <căn cứ>. Chính quyền cần chọn cách xử lý.
dinh_cong: Công nhân <căn cứ> đình công đòi cải thiện đời sống. Chính quyền cần chọn cách xử lý.
lan_song_nhap_cu: <căn cứ> nổi tiếng là nơi đáng sống, người dân khắp nơi tìm đến định cư.
mo_moi: Kỹ sư <căn cứ> phát hiện một mạch khoáng mới, sản lượng Vật liệu nano tăng vọt.
su_co_cong_trinh: Một công trình tại <căn cứ> gặp sự cố. Chính quyền cần chọn cách xử lý.
doan_thuong_nhan: Một đoàn thương nhân lớn ghé <căn cứ>, hàng hóa dồi dào, giá cả dễ chịu.
phi_cong_tre: Vài phi công trẻ tài năng tìm đến <căn cứ> xin làm freelancer.
bat_gian_diep: Lực lượng an ninh <căn cứ> bắt được gián điệp địch. Chính quyền cần chọn cách xử lý.
to_chuc_le_hoi: Chính quyền <căn cứ> tổ chức lễ hội cho người dân vui chơi, gắn kết cộng đồng.
hoi_cho_gear: <căn cứ> mở hội chợ GEAR, thương nhân khắp nơi đến mua hàng của xưởng.
tuyen_quan: <căn cứ> mở chiến dịch tuyển quân, thanh niên địa phương đăng ký nhập ngũ.
thang_mua_sam: Chính phủ <quốc gia> hỗ trợ toàn dân mua sắm, mọi mặt hàng được giảm giá (trợ giá bởi chính quyền). Người dân mua đồ trong tháng SALE này được nhiều lợi ích.
ngay_hoi_viec_lam: Ngày hội việc làm: nơi giới thiệu việc làm cho mọi tầng lớp, phi công, kỹ sư... gặp gỡ các công ty, tập đoàn, hạm đội. Chính quyền chi phí quảng bá và đi lại để thu hút ứng viên tới <căn cứ>.
thang_tri_an: Chính quyền ra quân tháng cao điểm tăng cường tuần tra, trấn áp cướp biển, đảm bảo an ninh khu vực <căn cứ>, nhờ hỗ trợ của quốc gia, thuê freelancer... Thời gian đồn trú của các hạm đội được gia hạn thêm tới 30 ngày.

CHECKS: new test files + related with --reporter=dot, npx tsc --noEmit; NO full vitest, NO build. No horizontal overflow at 360px, buttons >= 44px on phone.
REPORT (<= 16 lines): parts done or not; files; effects left "(chờ)"; skipped and why; test result; last line "NOT checked in a real browser".
