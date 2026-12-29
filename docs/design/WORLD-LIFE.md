# WORLD LIFE — Thiết kế đời sống căn cứ (PHẦN 1 & V1.2 later)

## 1. Tổng quan PHẦN 1 (MVP)
Mọi thông số nằm trong `adminConfig.baseLife` (`src/engine/baseLifeConfig.ts`), chia 9 switch độc lập mặc định **OFF** (`life`, `security`, `clashes`, `garrison`, `chiVien`, `economy`, `buildings`, `missions`, `traits`). Khi tất cả tắt, game vận hành y hệt bản trước. Mọi tính toán chạy theo nhịp world tick (`updateEveryDays` = `1 | 3`, `maxCatchUpDays = 30`, danh sách tin tức giới hạn `newsSize = 100`), dùng phép tính đơn giản trên từng căn cứ/tuyến nối — không chạy trong render và không gọi combat engine cho giao tranh nhỏ.

- **Cấp căn cứ (5 tiers)**: Tiền đồn (2 slot, đồn trú 2/4, dân 2.000, thu 80%, siege HP 80%), Trạm (3, 4/6, 5.000, 100%, 100%), Căn cứ (4, 6/8, 12.000, 120%, 120%), Pháo đài (6, 8/10, 25.000, 140%, 150%), Thủ đô (8, 10/12, 60.000, 200%, 200%). Gán khởi điểm theo `startTierByType`.
- **Dân số**: Sinh `0.3%/ngày`, tử `0.1%/ngày`, di cư `0.4%/ngày`, tổn thất khi bị raid `3%`, `50 dân / 1 GEAR`, khởi điểm `50%` sức chứa.
- **An ninh (8 dải 0–100)**: `rat_an_toan` (0, `#34d399`, +2 tàu ta, −20% địch), `an_toan` (10, `#4ade80`, +1, −10%), `binh_thuong` (25, `#facc15`, 0, 0%), `nguy_co_thap` (40, `#fde047`, 0, +10%), `nguy_co_cao` (55, `#fb923c`, 0, +20%, +1 GEAR), `cang_thang_cao` (70, `#f97316`, −1, +30%, +1), `bi_de_doa` (80, `#f87171`, −1, +40%, +2), `nguy_hiem_cao` (90, `#ef4444`, −2, +50%, +2). Thủ đô địch gắn nhãn `"Cực kỳ nguy hiểm"`. Điểm thay đổi theo hàng xóm thù địch (`+3`, nhân `2` nếu pháo đài/thủ đô), đồn trú (`−0.5/GEAR`), tiếp tế tốt (`>=70` giảm `2`) hay thiếu (`<30` tăng `3`), và các bước nhảy sự kiện (`lostBattle +15`, `unansweredRaid +20`, `wonDefend −20`, `patrolWin −15`, `supplyDelivered −10`, `skirmishWon −8`, `skirmishLost +10`).
- **Giao tranh & Raid**: Xảy ra từ mức `nguy_co_thap` (`clashChanceAtMaxPct 60%`), tối đa `12` trận nhỏ/lượt (gây `100` sát thương Khiên siege, `0` HP). Từ `cang_thang_cao` có thể phát động raid (`25%`, 1–8 tàu, tập kết `2` ngày).
- **Đồn trú & Chi viện**: Bảo trì `200 CR/GEAR/tháng`, tuyển `1500 CR`, tự bù sau `5` ngày, sửa `400 CR / 3 ngày`, tham chiến thủ tối đa `4` tàu; hỗ trợ thuê theo cấp Doanh trại (`2/cấp`, thuê `1000 CR`, duy trì `150 CR/tháng`). Chi viện gửi `30%`, giữ `50%`, tỉ lệ cơ bản `70%` (`−15%/hop`, `+10%/mức nguy`, `+15%` qua trạm tiếp sóng, tầm thủ đô `2` hop).
- **Tiếp tế & Quỹ**: Tiếp tế khởi điểm `70`, tụt `2/ngày` (`5/ngày` khi bị tấn công), mua `300 CR / 10 đơn vị`, giao hàng cộng `40`. Thuế/thu nhập chia mặc định `70% Căn cứ / 25% Quốc gia / 5% Chỉ huy`, trần trợ cấp `2000 CR/tháng`.
- **Công trình (`src/data/baseBuildings.ts`)**: `khu_dan_cu` (+20% sức chứa dân/cấp), `ben_tau` (−20% phí & −1 ngày sửa/cấp), `kho_tiep_te` (−20% hao tiếp tế/cấp), `mo_rong` (+1 cấp tối đa cấp 4, trừ Thủ đô), `doanh_trai` (+ô lính thuê). Thời gian xây gốc `30` ngày (giảm `50%` cho `2` công trình đầu), cần `200 nhân lực/cấp` (`min(1, staffAvailable / staffNeeded)`). Tiền xây dựng mặc định có sẵn theo tier (`prebuiltByTier`).
- **Đặc điểm địa hình (`src/data/baseTraits.ts`)**: 20 trait (13 tích cực, 7 tiêu cực, weight 10), `chanceNonePct 30%`, tối đa `2` trait/căn cứ; Thủ đô chỉ nhận trait tích cực.
- **Admin CP**: Toàn bộ cấu hình đặt trong tab `'baselife'` (mỗi khối là `AdminSection` thu gọn có mô tả 1 dòng, ví dụ trực tiếp tiếng Việt và khai báo `ADMIN_SECTION_META`).

## 2. V1.2 later
- **Việc làm theo từng công trình**: chia nhân lực theo nhóm ngành y tế, tài chính, công nghiệp, khai thác, sửa chữa, dịch vụ và freelancer.
- **Thuế theo loại công trình**: biểu thuế riêng cho thương mại, khai thác, công nghiệp và dịch vụ.
- **Đại tổ hợp (Mega)**: kho tổng hợp, khu mua sắm và cảng du lịch liên sao.
- **Thất nghiệp & Tinh thần (Morale)**: ảnh hưởng trực tiếp tới năng suất, thu nhập và mức độ bất ổn.
- **Di cư liên căn cứ & Người tị nạn**: dòng dân chuyển từ vùng chiến sự sang vùng an toàn.
- **Chế tạo / bán GEAR**: nguồn thu công nghiệp từ xưởng đóng tàu và bán trang bị.
- **Tuyến thương mại (Trade routes)**: đoàn vận tải giữa các căn cứ tạo thu nhập và mục tiêu hộ tống/đánh chặn.
- **Quản lý căn cứ kèm chân dung (CDN)**: hệ thống NPC quản lý riêng cho từng căn cứ tải ảnh từ CDN.

## 3. PHẦN 2 — P2-1a
- **Schema công trình 15 cấp (`src/data/baseBuildings.ts`)**: mở rộng tùy chọn `category`, `jobGroup`, `namesByBac` (đổi tên theo bậc `ceil(L/3)`), `costL1`/`costGrowthPct` (25%), `nmPerBac` (1000), `wpPerBac` (50), `jobsPctPerLevel` (1%) và mảng `effects` (`atL1 + perLevel*(L-1) + perBac*(b-1)`). Công trình cũ giữ nguyên mảng L1–L3 rồi nối tiếp bằng công thức qua nâng cấp một lần `buildingsV2Applied` cho `khu_dan_cu`, `ben_tau` ("Xưởng sửa chữa"), `kho_tiep_te`, `doanh_trai` lên `maxLevel = 15`.
- **Hiệu ứng tổng quát (`src/engine/baseEffects.ts`, `baseModifiers.ts`)**: `getBaseModifiers` gom hiệu ứng công trình chung đường `sumEffectRows` (khóa `later` chỉ lưu ở `mods.later`). Kích hoạt 4 khóa mới: `siegeShieldMaxPct`, `siegeHpPlus` (cộng vào `getBaseSiegeMax` sau công thức loại/cấp/MK), `managerSeatsPlus` (làm tròn xuống cho `getBaseManagerSeats` cả hai phe) và `buildQueuePlus` (tăng đội xây).
- **3 công trình cốt lõi không tốn ô**: `khu_dan_cu`, `cho` (`Chợ`, `marketTaxPct` giữ `later`) và `trung_tam_chi_huy` (`Trung tâm chỉ huy`, `buildQueuePlus +1/bậc`, `managerSeatsPlus +0.5/bậc`) không thể gỡ và có sẵn cấp 1 tại mọi căn cứ hai phe (`initBaseLife` + migration một lần `coreBuildingsV2Applied`, giữ `CURRENT_SAVE_VERSION = 16`); `mo_rong` vẫn không tốn ô.
- **Quy tắc xây dựng & bước lên bậc (`src/engine/baseBuildingsEngine.ts`, `baseLifeConfig.ts`)**: đội xây = công thức cũ + `floor(buildQueuePlus)`; ngày xây = `baseBuildDays × bacTimeMult[b]` (`[1, 1.5, 1.75, 2, 2.5]`) `× (1 + byType.buildTimePct/100)` (`capital -50%`, nhóm trạm lớn `-25%`) × giảm giá sẵn có, không thấp hơn sàn 10%. Bước lên bậc thu `NM = nmPerBac × b²` (bỏ qua khi chưa có kho/switch `nanoMaterial`) và `WP = wpPerBac × (b-1)` từ quỹ WP căn cứ rồi quốc gia (`not_enough_wp` nếu thiếu; auto-build tự bỏ qua; hộp thư trợ cấp chỉ huy hiện chưa mang WP).
- **Bảo trì & hiển thị lý do từ chối**: `computeBaseMonthlyUpkeep` dùng `costL1` khi thiếu `costByLevel[0]`; `BaseBuildingsTab` hiển thị `"Thiếu Vật liệu nano"` và `"Thiếu WP"` (song ngữ `vi.ts`/`en.ts`).

## 4. PHẦN 2 — P2-1b: Bảng danh mục 38 công trình mới
Mọi công trình đều `maxLevel = 15`. Khóa đánh dấu `*` đang ở trạng thái `'later'` (lưu trữ, chưa áp dụng). `buildings.autoBuildSkipInactive` mặc định **ON** để tự động xây bỏ qua công trình chưa có hiệu ứng active. Nhóm `sub` không tốn ô xây dựng; `tram_van_tai` có sẵn cấp 1 tại mọi căn cứ hai phe (`tramVanTaiV2Applied`); `trai_tam_cu` chỉ triển khai sau (`deployOnly`).

| id | Tên | Nhóm | Ngành | Min tier | Hiệu ứng chính (atL1/perLevel/perBac) | Skill ids |
| --- | --- | --- | --- | --- | --- | --- |
| `mo_khai_thac` | Mỏ khai thác | economy | mining | 1 | `nmPerMonth*` 1000/1000/1000 | — |
| `khu_am_thuc` | Khu ẩm thực | economy | trade | 1 | `happinessPlus*` 0.5/0.5/1 | — |
| `tram_thuong_mai` | Trạm thương mại | economy | trade | 2 | `incomePct` 2/2/0 (+ bậc vào `getTradeNodeLevel`) | — |
| `xuong_che_tao` | Xưởng chế tạo | economy | industry | 3 | `gearPerMonth*` 1/0/1 | — |
| `trung_tam_tai_chinh` | Trung tâm tài chính | economy | trade | 3 | `taxOutputPct*` 2/2/0, `nationInterestPct*` 0.1/0/0.1 | — |
| `mega_transport_hub` | Mega Transport Hub | economy | service | 3 | `transportSpeedPct*` 5/5/0, `chiVienPct` 1/1/0, `groupOutputPct.service*` 2/2/0 | — |
| `nha_may_cong_nghiep` | Nhà máy công nghiệp | economy | industry | 4 | `groupOutputPct.industry*` 3/3/0, `happinessPlus*` -0.5/-0.5/0, `nmIndustryPerMonth*` 200/200/0 | — |
| `trung_tam_thuong_mai` | Trung tâm thương mại | economy | trade | 4 | `marketTaxPct*` 2/2/0, `attractionPct` 1/1/0 | — |
| `tram_y_te` | Trạm y tế / Bệnh viện / Trung tâm y khoa | welfare | service | 1 | `deathPct` -2/-2/0, `happinessPlus*` 0.3/0.3/0 | — |
| `truong_hoc` | Trường học | welfare | research | 1 | `popGrowthPct` 1/1/0, `happinessPlus*` 0.3/0.3/0, `loyaltyPlus*` 0.3/0.3/0 | — |
| `cong_vien_sinh_thai` | Công viên sinh thái | welfare | leisure | 1 | `happinessPlus*` 0.5/0.5/0, `attractionPct` 0.5/0.5/0 | — |
| `dich_vu_dan_sinh` | Trạm dịch vụ dân sinh | welfare | service | 1 | `happinessPlus*` 0.4/0.4/0, `supplyDecayPct` -1/-1/0 | — |
| `khu_vui_choi` | Khu vui chơi giải trí | welfare | leisure | 2 | `happinessPlus*` 0.8/0.8/0, `groupOutputPct.leisure*` 2/2/0 | — |
| `trung_tam_van_hoa` | Trung tâm văn hóa | welfare | leisure | 2 | `happinessPlus*` 0.4/0.4/0, `loyaltyPlus*` 0.8/0.8/0 | — |
| `hoc_vien` | Học viện | welfare | research | 3 | `gearLevelPlus*` 1/0/1 | — |
| `truong_bay_dan_su` | Trường bay dân sự | welfare | research | 1 | `civilGraduatesPerLevelMonth*` 1/0/0, `civilLevelOffset*` -5/0/1 (cap -3), `civilPromoteChancePct*` 10/0/0, `happinessPlus*` 0.2/0.2/0 | — |
| `khu_nghi_duong` | Khu nghỉ dưỡng | welfare | leisure | 3 | `attractionPct` 1/1/0, `groupOutputPct.leisure*` 3/3/0 | — |
| `dau_truong_hologram` | Đấu trường hologram | welfare | leisure | 3 | `happinessPlus*` 1/1/0 | — |
| `may_phat_khien` | Máy phát khiên Nhỏ/Vừa/Lớn/Đặc biệt | military | military | 1 | `siegeShieldMaxPct` 2/2/5, `siegeShieldRegenPct` 3/3/0 | `#3 #4` |
| `thap_laser` | Tháp laser Mk I–V | military | military | 1 | `siegeHpPlus` 200/50/200 | `#1 #2` |
| `tru_so_ham_doi` | Trụ sở hạm đội địa phương | military | military | 2 | `garrisonCapPlus` 1/0/2 | — |
| `luoi_min` | Lưới mìn | military | military | 2 | `defPct` 0/0/1 | `#13` |
| `tram_gay_nhieu` | Trạm gây nhiễu | military | military | 2 | `defPct` 0/0/1 | `#11 #12` |
| `be_ten_lua_phong_khong` | Bệ tên lửa phòng không | military | military | 2 | `defPct` 0/0/1 | `#9 #10` |
| `phao_railgun` | Pháo railgun | military | military | 3 | `defPct` 0/0/1 | `#5 #6` |
| `ten_lua_tam_xa` | Tên lửa tầm xa | military | military | 3 | `defPct` 0/0/1 | `#7 #8` |
| `tt_uav_drone` | Trung tâm tác chiến UAV/Drone | military | military | 3 | `defPct` 0/0/1 | `#14` |
| `ten_lua_hanh_trinh` | Tên lửa hành trình | military | military | 4 | (strike later) | — |
| `tram_radar` | Trạm radar | logistics | military | 1 | `raidWarnDaysPlus` 1/0/0, `intelRangePlus` 0/0/0.5 | `#16` |
| `trung_tam_logistics` | Trung tâm logistics | logistics | service | 2 | `supplyDecayPct` -2/-2/0, `chiVienPct` 2/2/0 | `#17` |
| `tong_hanh_dinh` | Tổng hành dinh | capital | service | 5 (capitalOnly) | `managerSeatsPlus` 0/0/1 | — |
| `cang_tau_chien` | Cảng tàu chiến | capital | industry | 5 (capitalOnly) | `gearPerMonth*` 2/0/2 | — |
| `la_chan_thu_do` | Lá chắn thủ đô | capital | military | 5 (capitalOnly) | `siegeShieldMaxPct` 5/5/0 | `#18` |
| `toa_tham_phan_cap_cao` | Tòa thẩm phán cấp cao | capital | military | 5 (capitalOnly, allied) | (chờ kỹ năng) | `#19` |
| `trung_tam_ket_gioi` | Trung tâm kết giới | capital | military | 5 (capitalOnly, allied) | (chờ kỹ năng) | `#20` |
| `tram_van_tai` | Trạm vận tải | sub | service | 1 (no slot, prebuilt Lv1) | `transportFleets*` 2/0/1 | — |
| `kho_phu` | Kho phụ (Giga storage) | sub | service | 2 (no slot) | `nmStorageCapPlus*` 100000/100000/0 | — |
| `trai_tam_cu` | Trại tạm cư | sub | service | 1 (no slot, deployOnly) | `campCapacityPct*` 30/10/7.5 | — |

Ghi chú: `kho_tiep_te` được bổ sung `nmStorageCapPlus*` 100000/100000/0.

## PHẦN 2 — P2-2: Vật liệu nano (NM)

- Cấu hình `adminConfig.baseLife.nano` (mặc định bật `enabled: true`): tên `Vật liệu nano` (`NM`), sức chứa `storageBase = 200.000`, thủ đô `capitalStorageBase = 100.000.000.000` (clamp tối đa `1.000.000.000.000`), cộng thêm `sum(nmStorageCapPlus)`. Tắt công tắc = không có NM ở bất kỳ đâu; `baseBuildingsEngine` dùng `baseLife.nano.enabled` và coi thiếu `nmStock` là `0`.
- Khai thác & công nghiệp nặng theo tháng (mọi căn cứ đang hoạt động của cả phe ta và địch): `mined = sum(nmPerMonth) × (1 + nmOutputPct/100) × staffing × outputMult` (đặc điểm `Mỏ quặng giàu` +50% và `mining_station` +50% cộng dồn = ×2,0); công nghiệp nặng `nmIndustryPerMonth` tốn `industryCrPerNm = 20` CR/NM từ quỹ căn cứ. Lượng dư vượt sức chứa tự động bán tại Chợ, không thất thoát.
- Chiến lợi phẩm trận đánh (`applyBattleFund` cả hai phe): tổng trên đơn vị địch `random(2..5) × cấp địch × tỉ lệ CR`, tái sử dụng quy tắc thắng/không rút lui của CR (không thêm trần tháng NM), trả thêm `summary.nm`.
- Chợ (`exchangeAtMarket`): quy đổi `NM <-> CR` (`crPerNm = 50`), `WP <-> CR` (`nation.wpExchange.rateCrPerWp`), `NM <-> WP` qua CR; phí `marketFeePct = 10%` giá trị CR nộp vào quỹ quốc gia (`market_fee` / `enemyFaction.fund`), chỉ dùng kho căn cứ, không đụng ví chỉ huy.
- Chia sẻ kho gần nhất theo tháng: căn cứ có NM dưới `shareBelowPct = 30%` sức chứa (hoặc tiếp tế dưới `30%`) được căn cứ cùng phe gần nhất có `kho_tiep_te` bậc ≥ II còn tồn cung cấp tối đa `sharePctPerMonth (10%) × (1 + shareSpeedPct/100)` tồn kho (không xuống dưới `30%`), phát 1 tin tháng mỗi phe; mỗi căn cứ lưu `lastNmMonth` (`{ mined, industry, loot, shared, spent, sold }`).

## PHẦN 2 — P2-3: Việc làm, thuế, an sinh xã hội & lãi quỹ quốc gia
- Cấu hình `adminConfig.baseLife.jobs` (mặc định `enabled: true`): `workforcePct = 60%`, `minStaffPct = 30%` (ghi đè theo công trình), sản lượng/1.000 lao động theo 7 nhóm (`mining 20`, `industry 30`, `trade 25`, `service 15`, `leisure 20`, `research 10`, `military 0`), thuế quốc gia mỗi nhóm `10%`, thuế thủ công `0..100%` (cảnh báo `> 50%` `"Thuế rất nặng"`), thuế tự động `0..30%` (`autoStepPerMonth = 1`). Tắt `jobs.enabled` giữ nguyên thu nhập và nhân sự như trước.
- Phân bổ nhân lực thay thế `staffPerLevel × cấp` (vẫn trừ tổ lái GEAR đồn trú/chi viện và hook vận tải P2-6b): việc làm/công trình = `floor(jobsPctPerLevel/100 × maxPop × cấp)`; điền tối thiểu theo ưu tiên `lõi > y tế > quân sự > hậu cần > khác`, sau đó chia đều phần dư. Công trình dưới mức tối thiểu dừng (`"Thiếu nhân lực"` — không sản lượng, tắt hiệu ứng trừ nhà ở/phòng thủ); trên mức tối thiểu nhân theo `filled/jobs`; móc `nanoMaterial.hooks.staffing` vào `getBaseStaffingRatio`.
- Sản lượng & thuế: `output_g = filled_g/1000 × outputPer1000[g] × (1 + groupOutputPct.g/100) × outputMult` (`industryOutputPct` cộng vào `groupOutputPct.industry`); `taxIncome = floor(sum(output_g × rate_g/100) × (1 + taxOutputPct/100))`, cộng vào thu nhập CR tháng căn cứ TRƯỚC khi chia (cả phe ta và địch).
- Thuế tự động theo tháng: hài lòng `< 40` giảm nhóm auto cao nhất `−1`; hài lòng `> 70` và quỹ `< 6 × upkeep` tăng nhóm auto thấp nhất `+1`; dải `Nguy hiểm` trở lên trần `<= autoTaxMin + step`; luôn trong `0..30%`.
- An sinh xã hội (`welfareLevelPct`, mặc định `100%`, tối đa `300%`): tự động tăng lên `200%` khi hài lòng `< 40` & đủ quỹ `6` tháng, về `100%` khi `>= 60`; chi phí tháng `ceil(unemployed/1000 × 5 × level/100)`; xóa phạt thất nghiệp `min(100, 50 × level/100)%` và trên `200%` thưởng `+3` hài lòng mỗi `100%`. Chính sách Nội chính `an_sinh_xa_hoi` (`An sinh xã hội`): quỹ quốc gia trả `50%` chi phí (`welfare`) và xóa `100%` phạt.
- Thuế mua sắm (trích trong giá, người mua trả nguyên giá): mọi giao dịch shop CR của chỉ huy chuyển `(basePct 5% + marketTaxPct thủ đô)` vào quỹ thủ đô và `nationPct (0%)` vào quỹ quốc gia (`purchase_tax`, gộp theo ngày); mua sắm căn cứ chỉ gửi `nationPct`. Lãi quỹ quốc gia theo tháng: `floor(fund × max(nationInterestPct)/100)` (`interest`) cho cả hai phe; mỗi căn cứ lưu `lastJobsMonth`.

## PHẦN 2 — P2-4: Hài lòng, đình công/hứng khởi & gắn bó cư dân
- Cấu hình `adminConfig.baseLife.mood` (mặc định bật `enabled: true`): khởi đầu `startHappiness = 50`, dịch chuyển `driftPerDay = 1`/ngày về mục tiêu (clamp `0..100`), dải an ninh (`rat_an_toan +10`, `an_toan +5`, `trung_binh 0`, `nguy_hiem -10`, `nguy_hiem_cao -15`), bị tấn công `underAttackTerm = -20`, tiếp tế `±10` quanh `40` (`supplyPerPoint = 4`), thuế vượt mức quốc gia theo tỷ trọng lao động (`taxPerPoint = 1`), thất nghiệp (`unemploymentStepPct = 5`, `unemploymentStepPoints = 3`) nhân hệ số an sinh + thưởng an sinh `>200%`, bất ổn (`unrestWeight = 20`), hook trại tị nạn P2-6a (`campTerm = 0`), cùng tổng `happinessPlus` (công trình × nhân lực, đặc điểm, quản lý, chính sách, sự kiện).
- Hệ số sản lượng `getMoodOutputMult`: hài lòng `< 30` (đình công) → `70%`; `>= 70` (hứng khởi) → `125%`; còn lại `100%` — gắn trực tiếp vào sản lượng thuế (`baseJobs`) và Vật liệu nano (`nanoMaterial`); thuế tự động và an sinh tự động đọc hài lòng thực; `getNationHappiness(faction)` tính trung bình có trọng số dân số các căn cứ đang hoạt động.
- Hook di cư trong `computePopulationStep`: `attractionPct += (happiness - 50) × 0,4`; `pushUnhappy = max(0, (40 - happiness)/40) × 0,3` trả riêng; rời đi dùng `pushPop = pop - settled × (1 - 0,5)` (cư dân gắn bó rời đi một nửa). Tắt `mood.enabled` giữ nguyên bước dân số 100% cho cùng seed.
- Gắn bó (`settled`, `cohorts[]`, `unrest`, cờ `settledV1Applied`): khởi tạo một lần `settled = floor(pop × 70%)`, `cohorts = [pop - settled]`, `unrest = 0`. Sinh → `settled`, di cư đến → `cohorts[0]`, tử vong/rời đi trừ theo tỷ lệ (có trọng số `0,5` cho `settled`); `getLoyaltyPct = clamp(settled/pop × 100 + sum(loyaltyPlus), 0, 100)`.
- Lượt định cư đầu mỗi năm thế giới (`applyYearlySettlementPass` cho cả 2 phe): nhóm tuổi `>= settleMonths (12)` chuyển vào `settled`, dịch mảng, `unrest × 50%` chuyển vào `settled`; phát tin `'residents'` cho từng căn cứ phe ta `N > 0` (`"+<N> cư dân định cư tại <căn cứ>"`) và 1 dòng quốc gia (`"Định cư năm <YYYY>: +<total> cư dân"`). Đổi chủ căn cứ (`applyBaseOwnerChange`, sau tổn thất tiếp quản): `unrest = min(pop, settled)`, `settled = 0`, `cohorts = [pop - unrest]`.

## PHẦN 2 — P2-5: Di chuyển tự do cư dân, hàng đợi hành trình & chính sách tị nạn
- Cấu hình `adminConfig.baseLife.migration2` (mặc định bật `enabled: true`): `warStayPct = 80`, `warStayHappyBonusMax = 20`, `unemploymentPullPerPoint = 1`, `jobsPushWeight = 0.3`, `capitalBonusPct = 20`, `daysPerHop = 3`, `minTravelDays = 1`, `outsideRefugeePctPerMonth = 0.3`, `outsideRefugeeHops = 2`, `policyAuto = true`, `reputationPerMonth = 1`, `reputationAttractionPct = 0.2`, `policyLoyaltyPoints = 5`, `policyLoyaltyMonths = 12`. Tắt `migration2.enabled` giữ nguyên di cư cũ; kích hoạt `transportSpeedPct`, `refugeeIntakePct` (`habitat_station` +50%).
- Không cổng chặn nhập cư: thất nghiệp trên 5% chỉ giảm lực hút `−1%`/điểm và cộng lực đẩy việc làm `unemploymentPct × 0,3` (tính vào lý do sinh kế). Trần nhà ở là giới hạn cứng: tràn chờ trong hàng đợi (thử lại ngày sau rồi chuyển căn cứ cùng phe tốt tiếp theo; móc trại P2-6a).
- Tách rời đi theo lý do: chiến tranh (phần nguy hiểm tại căn cứ kề địch hoặc bị đánh) giữ lại cùng phe `min(100, 80 + bonus hài lòng)%`, phần dư tị nạn tới căn cứ trung lập gần nhất còn chỗ → căn cứ phe khác gần nhất → rời bản đồ; sinh kế 100% tới căn cứ cùng phe điểm cao nhất (`freeHousing% × (1−unemp) × happiness/100 × (1+attraction%)`, thủ đô ×`1,2`, hòa chọn gần hơn; không có thì ở lại).
- Hàng đợi gọn `pilot.residents.transit` (gộp theo tuyến/ngày/loại): thời gian đi `max(1, ceil(hops × 3 × (1 − transportSpeedPct/100)))`; đến nơi vào `cohorts[0]` và `popMonth` (`arrived`, `movedIn`/`refugeesIn`). Căn cứ `Nguy hiểm` trở lên (góc nhìn chủ) hoặc bị đánh sinh tị nạn ngoài `maxPop × 0,3%/30/ngày` tới căn cứ cùng phe an toàn nhất trong `2` chặng (`refugeeIntakePct` tăng điểm).
- Chính sách tị nạn `life.refugeePolicy` (`nhan_dao` / `can_bang` / `dong_cua`, tự động hàng tháng cho cả 2 phe): `nhan_dao` nhận hết (`+reputationPerMonth`, `+5` gắn bó `12` tháng); `can_bang` nhận tới trần phòng + trại rồi chuyển hướng 1 lần (`2` chặng); `dong_cua` từ chối + chuyển hướng 1 lần (`−reputationPerMonth`, `−5` gắn bó `12` tháng). Uy tín × `0,2%` cộng lực hút nhập cư ngoài; dòng dân số tháng thêm `· tị nạn +R · chuyển đi M`, chỉ phát tin `'residents'` khi có người bị từ chối hoặc rời bản đồ.

## PHẦN 2 — P2-6a: Trại tạm cư, chi phí nuôi theo bậc & Quỹ xã hội hóa
- Cấu hình `adminConfig.baseLife.camp` (mặc định bật `enabled: true`): bậc ăn lũy tiến biên theo % sức chứa hiện tại (`10%:100`, `30%:200`, `50%:300`, `80%:500`, `100%:1000` người/CR, làm tròn lên), `socialFund` (`enabled: true`, tên đổi được `"Quỹ xã hội hóa"`, `monthlyPoolPct: 3`, `bizDonationPct: 2`, `campShareDefaultPct: 70`), `happinessPer10Pct: -1`, `supplyDecayPer10Pct: 5`, `deathRatePer10Pct: 1`, `autoUpgradeFrontlinePct: 50`, `autoUpgradeInteriorPct: 80`. Tắt `camp.enabled` giữ nguyên hành vi P2-5.
- Kích hoạt `campCapacityPct`: `trai_tam_cu` (công trình phụ không chiếm ô, L1 `30%`, `+10%`/cấp, `+7,5%`/bậc, L15 `200%` của `maxPop`). Khi người tị nạn được nhận vượt nhà ở, chính quyền tự dựng `trai_tam_cu` L1 ngay (trừ quỹ căn cứ, phần thiếu chuyển sang cứu trợ), lưu `life.camp { pop, openedDay }`; dân trong trại tính vào tổng phe nhưng không chiếm trần `pop/cap`.
- Quỹ xã hội hóa (`life.socialFund`, tách biệt quỹ căn cứ): bể năm = `pop/1000 × 30 × (0,5 + happiness/100)` reset đầu mỗi năm thế giới; `mood = happiness/50 × (0,5 + loyaltyPct/100)`. Thu hàng tháng = cư dân (`monthlyPoolPct%` bể còn lại × `mood` × `2` nếu tiền tuyến & gắn bó `>= 40` × `1,3` nếu hài lòng `>= 70` × `getDonationEventMult()`, trừ từ bể) + doanh nghiệp (`bizDonationPct%` thuế tháng × `mood`, không trừ bể).
- Chi phí nuôi mỗi ngày chia `campSharePct%` từ Quỹ xã hội hóa (thiếu thì quỹ căn cứ bù, không âm); chính quyền tự chỉnh `campSharePct` (tăng về `100` khi quỹ căn cứ `< 3` tháng duy trì, hạ khi Quỹ xã hội hóa cạn), chỉ huy đặt `0–100` (`setCampShare`) hoặc chuyển tiền (`transferSocialToBaseFund`; chính quyền chỉ trích khi quỹ căn cứ thiếu phí duy trì).
- `occupancy10 = floor(camp.pop / capacity × 10)` (`0..10`): hài lòng mục tiêu `+= occupancy10 × -1`, hao hụt tiếp tế `× (1 + occupancy10 × 5%)`, tỉ lệ tử vong trại `× (1 + occupancy10 × 1%)`. Nhà ở trống ưu tiên đón dân trại vào `pop` (nhóm mới đến); `camp.pop = 0` đóng trại (giữ nguyên cấp `trai_tam_cu`) kèm log căn cứ.
- Tự nâng cấp & cứu trợ (cả 2 phe): chiếm dụng `> 50%` (kề địch) hoặc `> 80%` (hậu phương) tự xếp nâng cấp `trai_tam_cu` theo luật xây dựng thường; quỹ căn cứ `< 30` ngày phí ăn tạo tối đa `1` yêu cầu/tháng thế giới qua luồng trợ cấp (`"Cứu trợ trại tạm cư <căn cứ>"`, mức `"Khẩn cấp"` khi `>= 100%` ngược lại `"Cao"`, phe địch do quỹ địch tự trả).

## PHẦN 2 — P2-6b: Đoàn vận tải, cho mượn, di dân chuyển tiếp & Bộ An dân
- Cấu hình `adminConfig.baseLife.transport` (mặc định bật `enabled: true`, kích hoạt `transportFleets`): `crewPerFleet: 500`, `fleetsPerMk: 2`, `logisticsTypes: ['logistics_hub', 'transit_station', 'gate_station']` (×2 phần mô-đun + MK), `capitalStartFleets: 50`, `capitalPerModuleLevel: 1`, `capitalPerMk: 10`, `hubPerBac: 1`, `logisticsCenterAtBac: [3, 5]`. Tổng đoàn = Trạm vận tải (`L1 = 2`, `+1`/bậc) + `fleetsPerMk × MK` (×2 nếu logistics) + Hub + Trung tâm logistics (Thủ đô: `50 + cấp×1 + MK×10` + Hub/logistics); đoàn hoạt động = `min(tổng, floor(nhân lực rảnh / 500))`, thiếu thủy thủ báo `"Thiếu thủy thủ"`, lưu `life.busyFleets [{ orderId, untilDay }]`.
- Cấu hình `adminConfig.baseLife.relocation` (mặc định bật `enabled: true`): `pctPerFleetPerDay: 3`, `days: 10`, `costPer100: 1`, `consentBase: 30`, `consentLowLoyalty: 40`, `consentHappyTarget: 30`, `consentPerHopMinus: 5`, `consentMin: 5`, `pirateLegDays: 1`, `pirateLegPctMinus: 0.5`, `dangerLegDays: 1`, `ministryAuto: true`. Tuyến qua `computeRoute` trên căn cứ cùng phe (chặn → `"Tuyến bị chặn"`); mỗi chặng bay có cướp biển cộng `+1` ngày & giảm `0,5%/ngày/đoàn`, mức `Nguy hiểm+` cộng `+1` ngày (cổng không bị phạt).
- Người đi mỗi ngày ưu tiên dân trại (đồng thuận `100%`) rồi dân thường (`clamp(30 + 40×(1−gắn_bó/100) + 30×hài_lòng_đích/100 − 5×chặng, 5, 100)`), trừ quỹ căn cứ `1 CR/100 người`, vào hàng đợi `'relocate'` theo số ngày tuyến; đoàn bận hết số ngày lệnh + đường về.
- Cho mượn đoàn (`requestFleetLoan`): thiếu đoàn hỏi căn cứ cùng phe gần nhất còn đoàn rảnh (chính quyền duyệt khi không bận kế hoạch riêng & an ninh tốt hơn `Nguy hiểm`; Bộ An dân có thể điều động), đoàn mượn bay sang căn cứ xuất phát trước và ghi log cả 2 phía.
- Chuyển tiếp thông minh (`planRelocationRoute` & `planSupplyShipmentRoute` dùng chung cho NM/tiếp tế): so sánh đi thẳng `A → E` với `A → D → E` qua căn cứ hậu cần/thủ đô/Trạm vận tải bậc `>= III` khi ngắn ngày hơn hoặc `D` có đoàn rảnh; người chờ trong hàng đợi tại `D` và đi chặng 2 bằng đoàn của `D`.
- Bộ An dân (phe ta bật/tắt `ministryAuto`, phe địch luôn tự động; chạy đầu tháng & khi mở trại): tự lập lệnh cho căn cứ có trại `> 0`, thất nghiệp `> 15%` hoặc nhà ở `>= 95%` (không đè lệnh chỉ huy), phát tin `"Bộ An dân: di dân <A> → <B> [qua <D>] (<fleets> đội, <days> ngày)"`. Lưu `pilot.residents.log` (100 dòng gần nhất: `settle|relocate|refugee|camp|policy|fleet`).



