import type { TranslationKey } from './en';

export const VI_TRANSLATIONS: Record<TranslationKey, string> = {
  // Brand & Common
  'app.title': 'DREAM ACE',
  'app.subtitle': 'RPG Chiến Thuật Phi Cơ Không Gian',
  'app.tagline':
    'Phát triển cấp độ, trang bị và hệ thống kỹ năng riêng cho từng chiến cơ Gear, săn linh kiện ngẫu nhiên và chỉ huy phi đội 4 chiếc.',
  'app.saveHint': 'Tiến trình tự động lưu vào localStorage',
  'app.controlsHint':
    '1 Khai hỏa · 2–7 Kỹ năng · Q Khiên · Tab Đổi mục tiêu · M Tắt âm · Ctrl+Shift+A Admin',
  'common.audioOn': 'Âm thanh: Bật',
  'common.audioMuted': 'Âm thanh: Tắt',
  'common.muteTitle': 'Tắt hiệu ứng âm thanh (M)',
  'common.unmuteTitle': 'Bật hiệu ứng âm thanh (M)',
  'common.pilot': 'Phi công',
  'common.credits': 'Credits',
  'common.warPoints': 'Điểm Chiến Trận',
  'common.wpShort': 'WP',
  'common.levelShort': 'Lv.',
  'common.statPts': '+{count} Điểm',
  'common.confirm': 'Xác nhận',
  'common.cancel': 'Hủy',
  'common.close': 'Đóng',
  'common.clear': 'Hoàn tác',
  'common.all': 'Tất cả',
  'common.allClasses': 'Mọi lớp Gear',
  'common.general': 'Chung',
  'common.classOnly': 'Riêng {className}',
  'common.classLocked': 'Khóa theo lớp',
  'common.itemCount': '{count} linh kiện',
  'common.wins': 'Thắng',
  'common.level': 'Cấp độ',
  'common.owned': 'Đã sở hữu',
  'common.locked': 'Chưa mở',
  'common.active': 'Đang chọn',
  'common.reqLevel': 'Cần Lv.{level}',
  'common.reqClass': 'Chỉ dành cho {className}',
  'common.equippedOnGear': 'Đang lắp trên {gear}',
  'common.power': 'Lực chiến',
  'common.tier': 'Bậc {tier}',
  'common.quality': 'Chất lượng {pct}%',
  'common.turnsShort': '{n}l',
  'common.frontRow': 'TIỀN TUYẾN',
  'common.middleRow': 'TRUNG TUYẾN',
  'common.backRow': 'HẬU TUYẾN',

  // Navigation / TopHud / Sidebar
  'nav.hangar': 'Nhà chứa',
  'nav.shop': 'Chợ',
  'nav.deploy': 'Xuất kích',
  'nav.returnHangar': 'Về căn cứ',
  'sidebar.gear': 'GEAR',
  'sidebar.warehouse': 'KHO ĐỒ',
  'sidebar.warehouseBaseOnly': 'Chỉ dùng ở căn cứ',
  'sidebar.garage': 'Nhân vật',
  'sidebar.skill': 'Skill',
  'sidebar.shop': 'Chợ',
  'sidebar.map': 'Bản đồ',
  'sidebar.command': 'Bộ chỉ huy',
  'sidebar.library': 'Thư viện',

  // Title / Pilot Creation
  'title.savedPilot': 'Hồ sơ đã lưu:',
  'title.winsCount': '{count} Thắng',
  'title.continue': 'Tiếp tục chiến dịch',
  'title.start': 'Bắt đầu chiến dịch',
  'title.newCampaign': 'Chơi mới',
  'title.erasePrompt': 'Xóa toàn bộ dữ liệu lưu hiện tại?',
  'title.confirmReset': 'Xác nhận xóa',
  'title.classLine': 'Gear {className} · {role}',
  'title.createHeading': 'Tạo Phi công & Chọn 1 Gear khởi đầu',
  'title.starterHint':
    'Khởi đầu với 1 chiến cơ Gear. 3 Gear còn lại có thể mua bằng Credits trong tab Nhân vật.',

  // Garage View (Character tab)
  'garage.title': 'Nhân vật',
  'garage.subtitle':
    'Theo dõi chỉ số tổng hợp, cấp độ, EXP, đội hình và phân bổ điểm cho từng Gear.',
  'garage.summaryTitle': 'Tổng quan nhân vật',
  'garage.activeGearBadge': 'Gear đang điều khiển',
  'garage.expToNext': 'EXP lên cấp',
  'garage.allAllocated': 'Đã cộng hết điểm',
  'garage.totalStatsTitle': 'Tổng chỉ số',
  'garage.totalStatsHint': 'Chạm vào một dòng để xem công thức nguồn chỉ số',
  'garage.source.base': 'Gốc',
  'garage.source.levelGrowth': 'Cấp',
  'garage.source.allocated': 'Điểm cộng',
  'garage.source.equipment': 'Trang bị',
  'garage.source.other': 'Nội tại',
  'garage.source.baseShort': 'G',
  'garage.source.levelGrowthShort': 'C',
  'garage.source.allocatedShort': 'Đ',
  'garage.source.equipmentShort': 'T',
  'garage.source.otherShort': 'N',
  'garage.breakdownTotal': 'Tổng',
  'garage.breakdownNegativeNote':
    'Lưu ý: {source} đang âm ({val}) do đặc tính trang bị hoặc hiệu ứng.',
  'garage.allocationPlus5Label': '+5 {stat}',
  'garage.allocationMaxLabel': 'Dồn tất cả điểm vào {stat}',
  'garage.rosterTitle': 'Danh sách Gear ({owned}/4)',
  'garage.selectGear': 'Chọn Gear',
  'garage.selectedGear': 'Đang dùng',
  'garage.buyGear': 'Mua Gear ({cost} CR)',
  'garage.needMoreCr': 'Cần {cost} CR',
  'garage.activeGearLine': 'GEAR đang dùng: {name} · Lv {level}',
  'garage.changeGearHint': 'Đổi GEAR ở menu GEAR',
  'garage.detailToggleOpen': 'Chi tiết',
  'garage.detailToggleClose': 'Thu gọn',
  'garage.record': 'Thành tích: {won}T / {fought}Trận',
  'garage.unspentPts': '+{count} điểm chưa cộng',
  'garage.statsSection': 'Phân bổ chỉ số — {gear} [Lv.{level}]',

  // Gear Wireframe View
  'gear.chooserTitle': 'Danh sách GEAR ({owned}/{total})',
  'gear.slotsHeading': 'Slot trang bị',
  'gear.statsHeading': 'Chỉ số',
  'gear.gridHeading': 'Hòm đồ',
  'gear.boxAlmostFull': 'Hòm đồ gần đầy',
  'gear.detailHeading': 'Chi tiết & So sánh chỉ số',
  'gear.emptyDetailTitle': 'Chọn linh kiện để xem',
  'gear.emptyDetailDesc':
    'Nhấn ô trang bị phía trên để Cường hóa hoặc Tháo, hoặc chọn linh kiện trong Hòm đồ để so sánh +/- trực tiếp với Gear đang chọn.',
  'gear.currentlyEquipped': 'Đang lắp trên Gear này',
  'gear.inCargo': 'Trong Hòm đồ',
  'gear.comparisonHeading': 'So sánh chỉ số (+/- so với đồ đang lắp)',
  'gear.confirmEquip': 'Trang bị cho {gear}',
  'gear.confirmUnequip': 'Xác nhận tháo',
  'gear.previewUnequip': 'Tháo đồ',
  'gear.unequipFromOther': 'Tháo khỏi {gear}',
  'gear.noStatDiff': 'Không thay đổi chỉ số',
  'gear.allocateHint': '+{count} điểm → Nhân vật',
  'gear.traitsHeading': 'Đặc tính linh kiện',
  'gear.affixesHeading': 'Dòng phụ ngẫu nhiên',
  'gear.baseStatsHeading': 'Chỉ số nền đã roll',
  'gear.swapTitle': 'Thay trang bị',
  'gear.pickTitle': 'Chọn trang bị',
  'gear.swapBtn': 'Thay',
  'gear.pickBtn': 'Chọn trang bị',
  'gear.equipActionBtn': 'Trang bị',
  'gear.swapEmptyList': 'Không có trang bị phù hợp trong kho',
  'gear.emptySlotDetailTitle': 'Slot trống: {slot}',
  'gear.emptySlotDetailDesc': 'Chọn một linh kiện phù hợp trong kho để lắp vào ô {slot}.',
  'gear.compare.equippedHeader': 'Đang lắp: {name}',
  'gear.compare.equippedEmpty': 'Đang lắp: Ô đang trống',
  'gear.compare.viewedHeader': 'Đang xem: {name}',
  'gear.compare.refShopPrice': 'Giá shop tham khảo: {price} CR',
  'gear.compare.colStat': 'Chỉ số',
  'gear.compare.colEquipped': 'Đang lắp',
  'gear.compare.colViewed': 'Đang xem',
  'gear.compare.colDiff': 'Chênh',
  'gear.compare.better': '▲ +{delta} · hơn',
  'gear.compare.worse': '▼ −{delta} · thua',
  'gear.compare.lost': '○ mất nếu thay',
  'gear.compare.new': '● mới có',
  'gear.compare.same': '=',

  // Item Traits
  'trait.crit': '+{val}% Chí mạng',
  'trait.pierce': '+{val}% Xuyên giáp',
  'trait.splash': '{val}% Sát thương lan',
  'trait.spRegen': '+{val} SP/Lượt',
  'trait.evasionMod': '{val} EVA linh hoạt',
  'trait.longRange': 'Tầm xa (bắn mọi hàng)',
  'trait.accuracy': 'Chính xác +{val}%',
  'trait.detectStealth': 'Dò tàng hình',

  // Squad 3-Row Formation Editor
  'formation.title': 'Đội Hình 3 Hàng Chiến Thuật',
  'formation.subtitle':
    'Chạm phi cơ rồi chạm hàng muốn chuyển (hoặc kéo thả trên PC). Đòn đánh ưu tiên hàng địch gần nhất còn sống.',
  'formation.autoArrange': 'Tự động sắp xếp',
  'formation.autoArrangedMsg': 'Đã tự động sắp xếp đội hình theo vai trò từng lớp.',
  'formation.row.front': 'Hàng Trước',
  'formation.row.middle': 'Hàng Giữa',
  'formation.row.back': 'Hàng Sau',
  'formation.effectNeutral': 'Trung tính — giữ nguyên chỉ số; được Hàng Trước che chắn.',
  'formation.effectDef': '{val}% DEF',
  'formation.effectDmg': '{val}% ST',
  'formation.effectRangedDmg': '{val}% ST tầm xa',
  'formation.effectFrontHint': 'Hứng đòn tấn công đầu tiên',
  'formation.effectMiddleHint': 'Bảo vệ khi Hàng Trước còn',
  'formation.effectBackHint': 'An toàn đến khi Hàng Trước & Giữa sụp',
  'formation.moveHere': 'Chạm để chuyển vào đây',
  'formation.rowFullBadge': 'ĐẦY',
  'formation.rowFullError': '{row} đã đầy ({count}/{cap}). Hãy chuyển bớt 1 đơn vị ra trước.',
  'formation.leadTag': 'CHỈ HUY',
  'formation.selectedHint': 'Đang chọn {unit} — chạm hàng khác để di chuyển.',
  'formation.emptyRow': 'Chưa có phi cơ nào ở hàng này.',
  'formation.capacitySummary': '{total}/{max} đơn vị trong đội',
  'formation.rowMinLabel': 'tối thiểu {min}',
  'formation.minShortfallBanner': 'Đội hình chưa đạt tối thiểu: {details}.',
  'formation.minShortfallItem': '{row} cần {min} (đang {count})',
  'formation.minShortfallUnderSquad':
    'Đội chỉ có {n} tàu nên chưa đủ; tự xếp điền Tiền → Trung → Hậu.',
  'formation.minShortfallAutoBtn': 'Tự xếp đội hình',

  // Skill View (Full Gear Skill System)
  'skill.pageTitle': 'Kỹ năng & Thanh Chiến Đấu — {gear}',
  'skill.pageSubtitle':
    'Gear này chỉ học và lắp được kỹ năng lớp {gear} và kỹ năng Chung. Nâng Lv.1–{max} (+10% hiệu lực/cấp) bằng Credits; kỹ năng Đặc biệt & Tinh anh cần Thẻ Mở Khóa tại Chợ Chiến Trận (WP).',
  'skill.activeBadge': 'Gear đang chọn',
  'skill.barTitle': 'Thanh Kỹ Năng Chủ Động ({used}/{max} Ô)',
  'skill.barHint': 'Nhấn vào kỹ năng trên thanh để tháo, hoặc chọn kỹ năng đã học bên dưới để lắp.',
  'skill.emptySlot': 'Ô trống',
  'skill.activeSlotLocked': 'Mở ở Lv{level}',
  'skill.passivesTitle': 'Kỹ Năng Bị Động ({used}/{max} Ô mở)',
  'skill.passiveAlwaysOn': 'ĐANG BẬT',
  'skill.passiveSlotsTitle': 'Slot Passive ({used}/{unlocked} mở · tối đa {max})',
  'skill.passiveSlotsHint': 'Chỉ các kỹ năng bị động lắp trong ô đã mở mới có hiệu lực chiến đấu.',
  'skill.passiveSlotEmpty': 'Ô trống',
  'skill.passiveSlotLocked': 'Mở ở Lv{level}',
  'skill.passiveSlotActive': 'ĐANG BẬT',
  'skill.passiveUnequippedTag': 'CHƯA LẮP',
  'skill.passiveOverCapTag': 'VƯỢT Ô',
  'skill.passiveEquipBtn': 'Lắp passive',
  'skill.passiveUnequipBtn': 'Tháo passive',
  'skill.passiveEquippedBtn': 'Đang lắp',
  'skill.passiveSlotsFull': 'Đầy slot passive ({used}/{max})',
  'skill.passiveEquippedFeedback': 'Đã lắp bị động {skill} cho {gear}.',
  'skill.passiveUnequippedFeedback': 'Đã tháo bị động {skill} khỏi {gear}.',
  'skill.storedLevelNote': 'lưu Lv.{stored}',
  'skill.catalogTitle': 'Cửa Hàng Kỹ Năng ({gear} & Chung)',
  'skill.category.normal': 'Thường',
  'skill.category.special': 'Đặc biệt',
  'skill.category.elite': 'Tinh anh',
  'skill.category.passive': 'Bị động',
  'skill.scope.general': 'Chung',
  'skill.spCost': 'SP',
  'skill.cooldown': 'Hồi {turns} lượt',
  'skill.noCooldown': 'Không hồi',
  'skill.toggleTag': 'Bật/Tắt',
  'skill.oncePerBattle': '1 lần/Trận',
  'skill.targeting': 'Mục tiêu',
  'skill.levelLabel': 'Lv.{level}/{max}',
  'skill.notLearned': 'Chưa học',
  'skill.learnBtn': 'Học Lv.1 ({cost} CR)',
  'skill.upgradeBtn': 'Nâng Lv.{next} ({cost} CR)',
  'skill.maxLevel': 'TỐI ĐA (Lv.{max})',
  'skill.equipBtn': 'Lắp lên thanh',
  'skill.equippedBtn': 'Đã lắp',
  'skill.unequipBtn': 'Tháo',
  'skill.barFull': 'Đầy thanh ({used}/{max})',
  'skill.reqGearLv': 'Gear Lv.{level}',
  'skill.needOpeningCard': 'Cần Thẻ Mở Khóa',
  'skill.cardOwned': 'Đã có Thẻ Mở Khóa',
  'skill.getCardInWpShop': 'Mua Thẻ (Chợ WP) →',
  'skill.cardNotInWpShop': 'Thẻ chưa xuất hiện ở Chợ WP',
  'skill.filterAll': 'Tất cả ({count})',
  'skill.filterClass': '{className} ({count})',
  'skill.filterGeneral': 'Chung ({count})',
  'skill.filterSpecialElite': 'Đặc biệt / Tinh anh ({count})',
  'skill.learnedFeedback': 'Đã học {skill} Lv.{level} cho {gear}!',
  'skill.upgradedFeedback': 'Đã nâng {skill} lên Lv.{level} cho {gear}!',
  'skill.equippedFeedback': 'Đã lắp {skill} vào thanh kỹ năng của {gear}.',
  'skill.unequippedFeedback': 'Đã tháo {skill} khỏi thanh kỹ năng của {gear}.',
  'skill.tier.credit': 'Credit',
  'skill.tier.wp': 'WP',
  'skill.tier.card': 'Thẻ',
  'skill.learnWpBtn': 'Học Lv.1 ({cost} WP)',
  'skill.upgradeWpBtn': 'Nâng Lv.{next} ({cost} WP)',
  'skill.needSpecificCard': 'Cần thẻ {name}',
  'skill.ownedCardsTitle': 'Thẻ kỹ năng đã sở hữu ({count})',
  'skill.ownedCardsHint': 'Nhấn vào thẻ để xem thông số Lv.1 / tối đa và học kỹ năng.',
  'skill.cardDialogTitle': 'Thẻ kỹ năng: {skill}',
  'skill.cardDialogTier': 'Bậc',
  'skill.cardDialogPrice': 'Giá thẻ',
  'skill.cardDialogLv1': 'Thông số Lv.1',
  'skill.cardDialogMax': 'Thông số Lv.{max}',
  'skill.cardDialogLearnBtn': 'Học',
  'skill.cardDialogAlreadyLearned': 'Đã học (Lv.{level})',

  // Status Effects (22)
  'status.burn': 'Thiêu đốt',
  'status.burn.desc': 'Mất 8% HP tối đa mỗi đầu lượt',
  'status.shield_break': 'Khiên vỡ',
  'status.shield_break.desc': 'Khiên về 0: máy phát khởi động lại, không hồi khiên {n} lượt',
  'status.shield_cracked': 'Khiên nứt',
  'status.shield_cracked.desc':
    'Khiên nứt: nhận x1,3 sát thương skill lên khiên (đánh thường không đổi), hết khi khiên về 0',
  'status.slow': 'Làm chậm',
  'status.slow.desc': 'Giảm 30% Tốc độ lượt',
  'status.silence': 'Câm lặng',
  'status.silence.desc': 'Không thể kích hoạt bất kỳ kỹ năng nào',
  'status.stealth': 'Tàng hình',
  'status.stealth.desc': 'Không thể bị nhắm đơn mục tiêu cho đến khi lộ diện hoặc khai hỏa',
  'status.vulnerable': 'Dễ tổn thương',
  'status.vulnerable.desc': 'Nhận thêm +15% sát thương từ mọi nguồn',
  'status.def_up': 'Tăng Giáp',
  'status.def_up.desc': 'Tăng chỉ số Phòng thủ thân tàu',
  'status.def_down': 'Giảm Giáp',
  'status.def_down.desc': 'Giảm chỉ số Phòng thủ thân tàu',
  'status.eva_up': 'Tăng Né',
  'status.eva_up.desc': 'Tăng chỉ số và tỉ lệ Né đòn',
  'status.atk_up': 'Tăng Công',
  'status.atk_up.desc': 'Tăng sức mạnh vũ khí và kỹ năng',
  'status.spd_up': 'Tăng Tốc',
  'status.spd_up.desc': 'Tăng tốc độ lượt hành động',
  'status.primary_dmg_up': 'Đạn Nóng',
  'status.primary_dmg_up.desc': 'Tăng sát thương vũ khí chính',
  'status.skill_dmg_up': 'Cường Hóa Đạn',
  'status.skill_dmg_up.desc': 'Tăng sát thương kỹ năng',
  'status.sure_hit': 'Khóa Chết',
  'status.sure_hit.desc': 'Các đòn đánh kế tiếp không thể bị né',
  'status.counter': 'Phản Đòn',
  'status.counter.desc': 'Tự động phản công đòn đánh sắp tới của địch',
  'status.evade_all': 'Ảo Ảnh',
  'status.evade_all.desc': 'Né tránh toàn bộ đòn tấn công trong 1 vòng',
  'status.invincible': 'Bất Tử',
  'status.invincible.desc': 'Miễn nhiễm hoàn toàn mọi sát thương trong 1 vòng',
  'status.regen_hp': 'Hồi Phục HP',
  'status.regen_hp.desc': 'Tự động hồi HP thân tàu vào mỗi đầu lượt',
  'status.siege_mode': 'Neo Pháo',
  'status.siege_mode.desc': '+60% sát thương gây ra, Né tránh về 0',
  'status.siege_defense': 'Pháo Đài',
  'status.siege_defense.desc': '+80% DEF & +30% Khiên, giảm 30% sát thương gây ra',
  'status.charging': 'Đang Tụ Năng',
  'status.charging.desc': 'Đang nạp tụ điện Mặt Trời — tự khai hỏa ở lượt sau',
  'status.registry_effect': 'Hiệu ứng',
  'status.registry_effect.desc': 'Hiệu ứng chiến đấu',

  // Enemy Archetypes
  'archetype.drone': 'Drone Tốc độ',
  'archetype.gunship': 'Pháo hạm Tank',
  'archetype.sniper': 'Xạ thủ (Nhắm HP thấp)',
  'archetype.repair_ship': 'Tàu Sửa chữa',
  'archetype.boss': 'BOSS',

  // Map View
  'map.pageTitle': 'Bản đồ Khu vực Quỹ đạo',
  'map.pageSubtitle':
    'Chinh phục khu vực để mở không gian sâu hơn. Chiếm căn cứ lần đầu thưởng thêm Điểm Chiến Trận (WP); Boss thưởng x5.',
  'map.selectedSector': 'Khu vực đã chọn',
  'map.enemyEstimate': 'Lực lượng địch dự kiến',
  'map.rewardRate': 'Thưởng ước tính',
  'map.dropOdds': 'Tỉ lệ Sử thi / Huyền thoại',
  'map.lockedSector': 'Thắng khu vực trước để mở khóa',
  'map.bossWarning': 'Có Chiến hạm BOSS (Thưởng x5)',
  'map.capturedBadge': 'Đã chiếm',
  'map.captureBonus': 'Chiếm lần đầu: +{wp} WP',

  // Classes
  'class.striker.name': 'Striker',
  'class.striker.code': 'VX-04 Oanh Tạc Cơ',
  'class.striker.role': 'Oanh tạc cơ hạng nặng',
  'class.striker.desc':
    'Oanh tạc cơ toàn diện (+3 mọi chỉ số/điểm), chuyên rải bom diện rộng, bắn nổ lan, tụ năng hủy diệt và không kích quỹ đạo.',
  'class.interceptor.name': 'Interceptor',
  'class.interceptor.code': 'RX-09 Tiêm Kích Mũi Tên',
  'class.interceptor.role': 'Tiêm kích tốc độ cao',
  'class.interceptor.desc':
    'Tiêm kích mũi tên siêu tốc (+4 ATK/EVA), chuyên bắn xuyên giáp, phản công chớp nhoáng, gây nhiễu Câm lặng và lộn vòng né đòn.',
  'class.siege.name': 'Siege',
  'class.siege.code': 'HX-12 Pháo Hạm Xung Kích',
  'class.siege.role': 'Pháo hạm hạng nặng',
  'class.siege.desc':
    'Pháo hạm khiên dày (+4 ATK/SHD), linh hoạt bật trạng thái Neo Pháo hoặc Pháo Đài, phá vỡ Khiên và phóng thương railgun hủy diệt.',
  'class.support.name': 'Support',
  'class.support.code': 'AX-07 Phi Cơ Hỗ Trợ',
  'class.support.role': 'Sửa chữa & Chỉ huy',
  'class.support.desc':
    'Phi cơ hỗ trợ chiến thuật (+4 DEF/SPR), cung cấp sửa chữa nanite, tiếp SP, quét radar phá tàng hình, buff đội hình và lồng bất tử.',

  // Stats
  'stat.attack.label': 'Tấn công',
  'stat.attack.short': 'ATK',
  'stat.attack.desc': 'Tăng sát thương vũ khí chính & uy lực kỹ năng',
  'stat.defense.label': 'Phòng thủ',
  'stat.defense.short': 'DEF',
  'stat.defense.desc': 'Tăng HP thân tàu tối đa & giảm sát thương nhận vào',
  'stat.fuel.label': 'Nhiên liệu',
  'stat.fuel.short': 'FUL',
  'stat.fuel.desc': 'Quyết định Tốc độ lượt đánh & lực đẩy',
  'stat.spirit.label': 'Tinh thần',
  'stat.spirit.short': 'SPR',
  'stat.spirit.desc': 'Tăng SP tối đa, sức mạnh kỹ năng & hồi phục',
  'stat.shield.label': 'Khiên',
  'stat.shield.short': 'SHD',
  'stat.shield.desc': 'Mở rộng dung lượng Khiên năng lượng bảo vệ tàu',
  'stat.evasion.label': 'Né tránh',
  'stat.evasion.short': 'EVA',
  'stat.evasion.desc': 'Tăng tỉ lệ Né đòn %, Chí mạng % & Tốc độ lượt',

  // Derived Stats
  'derived.maxHp': 'HP Thân tàu',
  'derived.maxShield': 'Khiên tối đa',
  'derived.maxSp': 'SP tối đa',
  'derived.speed': 'Tốc độ đi (speed)',
  'derived.dodge': 'Né đòn',
  'derived.crit': 'Chí mạng',
  'derived.accuracy': 'Chính xác',
  'derived.accuracyHint': 'Giảm né tránh của mục tiêu {val} điểm',
  'derived.detectStealth': 'Dò tàng hình',
  'derived.detectStealthHint': 'Tấn công được mục tiêu đang tàng hình',
  'derived.group.survival': 'Sinh tồn',
  'derived.group.offense': 'Tấn công',
  'derived.group.energySpeed': 'Năng lượng và tốc độ',
  'derived.group.passive': 'Bị động',
  'derived.critDamage': 'Sát thương chí mạng',
  'derived.armorPierce': 'Xuyên giáp',
  'derived.skillPower': 'Sức mạnh kỹ năng',
  'derived.splash': 'Nổ lan',
  'derived.spRegenPerTurn': 'Hồi SP mỗi lượt',
  'derived.healPower': 'Hồi máu %',
  'derived.hpRegenPctAdd': 'Hồi HP theo lượt %',
  'derived.shieldPower': 'Sức mạnh khiên %',
  'derived.shieldRegenPctAdd': 'Hồi khiên %',
  'derived.executeDmg': 'Sát thương kết liễu %',
  'derived.lastStandDef': 'Giáp khi cạn máu %',
  'derived.overhealToShield': 'Hồi thừa thành khiên %',
  'derived.passiveSkillDmg': 'Sát thương kỹ năng bị động %',

  // ==================== 38 ORIGINAL SKILLS (VI) ====================
  // GENERAL
  'skill.gen_hull_brace.name': 'Gia Cố Thân Vỏ',
  'skill.gen_hull_brace.desc':
    'Gia cố giáp thân tàu, tăng +25% Phòng thủ cho bản thân trong 3 lượt. Mọi lớp Gear đều dùng được.',
  'skill.gen_thruster_feint.name': 'Lách Động Cơ Phụ',
  'skill.gen_thruster_feint.desc':
    'Kích hoạt động cơ phản lực phụ, tăng +25% Né tránh cho bản thân trong 3 lượt. Mọi lớp Gear đều dùng được.',

  // STRIKER
  'skill.str_hotload_shells.name': 'Nạp Đạn Quá Áp',
  'skill.str_hotload_shells.desc':
    'Gia nhiệt băng đạn chính, tăng +30% sát thương Vũ khí chính cho bản thân trong 3 lượt.',
  'skill.str_ordnance_amp.name': 'Khuếch Đại Đầu Đạn',
  'skill.str_ordnance_amp.desc':
    'Ép xung bộ dẫn đường khoang bom, tăng +30% sát thương Kỹ năng trong 3 lượt.',
  'skill.str_deadeye_link.name': 'Khóa Mục Tiêu Tuyệt Đối',
  'skill.str_deadeye_link.desc':
    'Kích hoạt radar khóa chết: 2 đòn tấn công kế tiếp của chỉ huy không thể bị né.',
  'skill.str_viper_sweep.name': 'Quét Đạn Xuyên Tuyến',
  'skill.str_viper_sweep.desc':
    'Lướt cánh quét tối đa 3 tàu địch, gây 60% sát thương lên mỗi mục tiêu.',
  'skill.str_carpet_salvo.name': 'Loạt Bom Rải Thảm',
  'skill.str_carpet_salvo.desc':
    'Thả đầu đạn 170% sát thương lên mục tiêu chính và 50% sát thương nổ lan sang tàu địch kế cận.',
  'skill.str_solar_capacitor.name': 'Pháo Tụ Điện Mặt Trời',
  'skill.str_solar_capacitor.desc':
    'Dành 1 lượt tụ năng lượng, sau đó tự động phóng tia hủy diệt 320% sát thương vào lượt kế tiếp.',
  'skill.str_phase_shroud.name': 'Màn Pha Tàng Hình',
  'skill.str_phase_shroud.desc':
    'Đặc biệt: Kích hoạt trường tàng hình pha, không thể bị nhắm đơn mục tiêu trong 2 lượt.',
  'skill.str_skyfall_protocol.name': 'Mưa Thiên Thạch Quỹ Đạo',
  'skill.str_skyfall_protocol.desc':
    'Tinh anh (1 lần/trận): Gọi oanh kích bão hòa toàn đội hình địch gây 220% sát thương.',
  'skill.str_passive_ordnance.name': 'Đầu Đạn Thuốc Nổ Cao',
  'skill.str_passive_ordnance.desc':
    'Bị động: Vĩnh viễn tăng +5% ATK mỗi cấp kỹ năng.',
  'skill.str_passive_piercer.name': 'Đạn Xuyên Giáp',
  'skill.str_passive_piercer.desc':
    'Bị động: Vĩnh viễn tăng +2% Xuyên giáp mỗi cấp kỹ năng.',
  'skill.str_passive_overcharge.name': 'Chí Mạng Tăng Cường',
  'skill.str_passive_overcharge.desc':
    'Bị động: Vĩnh viễn tăng +5% Sát thương chí mạng mỗi cấp kỹ năng.',
  'skill.str_passive_killzone.name': 'Vùng Hạ Sát',
  'skill.str_passive_killzone.desc':
    'Bị động: Vĩnh viễn tăng +1.5% Tỉ lệ chí mạng mỗi cấp kỹ năng.',

  // SIEGE
  'skill.sge_anchor_protocol.name': 'Chế Độ Neo Pháo',
  'skill.sge_anchor_protocol.desc':
    'Bật/Tắt: Khóa trụ hỏa lực tăng +60% sát thương gây ra, nhưng Né tránh giảm về 0. Tắt không tốn SP.',
  'skill.sge_bastion_lock.name': 'Khóa Giáp Pháo Đài',
  'skill.sge_bastion_lock.desc':
    'Bật/Tắt: Dồn năng lượng phòng thủ (+80% DEF & +30% Khiên), giảm 30% sát thương gây ra.',
  'skill.sge_grav_bolas.name': 'Đạn Trọng Lực Kìm Hãm',
  'skill.sge_grav_bolas.desc':
    'Bắn đạn động năng 110% sát thương và gây Làm chậm (-30% Tốc độ) trong 2 lượt.',
  'skill.sge_aegis_sunder.name': 'Đại Bác Phá Khiên',
  'skill.sge_aegis_sunder.desc':
    'Gây 100% sát thương, sát thương lên khiên x1,5, gây Khiên nứt 2 lượt.',
  'skill.sge_thermal_mask.name': 'Ngụy Trang Nhiệt',
  'skill.sge_thermal_mask.desc':
    'Đặc biệt: Ẩn dấu nhiệt, không thể bị nhắm cho tới đòn đánh kế tiếp. Không thể dùng khi đang bật Neo Pháo.',
  'skill.sge_starbreaker_lance.name': 'Thương Railgun Phá Tinh',
  'skill.sge_starbreaker_lance.desc':
    'Tinh anh (1 lần/trận): Bắn 1 phát siêu tốc 400% sát thương, xuyên giáp, không xuyên khiên.',
  'skill.sge_passive_plating.name': 'Giáp Gia Cố',
  'skill.sge_passive_plating.desc':
    'Bị động: Vĩnh viễn tăng +3% HP tối đa mỗi cấp kỹ năng.',
  'skill.sge_passive_hull.name': 'Thân Vỏ Hợp Kim Kép',
  'skill.sge_passive_hull.desc':
    'Bị động: Vĩnh viễn tăng +4% DEF mỗi cấp kỹ năng.',
  'skill.sge_passive_capbank.name': 'Tụ Khiên',
  'skill.sge_passive_capbank.desc':
    'Bị động: Vĩnh viễn tăng +5% Khiên tối đa mỗi cấp kỹ năng.',
  'skill.sge_passive_last_stand.name': 'Thành Trì Cuối',
  'skill.sge_passive_last_stand.desc':
    'Bị động: Khi HP bản thân dưới 30%, tăng +6% DEF mỗi cấp kỹ năng.',

  // INTERCEPTOR
  'skill.int_sabot_burst.name': 'Loạt Đạn Xuyên Giáp',
  'skill.int_sabot_burst.desc':
    'Bắn loạt đạn sabot siêu tốc gây 130% sát thương và xuyên 30% Phòng thủ mục tiêu.',
  'skill.int_snap_riposte.name': 'Lật Cánh Phản Đòn',
  'skill.int_snap_riposte.desc':
    'Vào thế phản kích: lập tức bắn trả đòn tấn công sắp tới của kẻ địch.',
  'skill.int_afterburn_slip.name': 'Trượt Đốt Sau',
  'skill.int_afterburn_slip.desc':
    'Lùi về Hậu tuyến (-15% sát thương nhận) và tăng +30% Né tránh trong 2 lượt.',
  'skill.int_mach_surge.name': 'Tăng Tốc Siêu Thanh',
  'skill.int_mach_surge.desc':
    'Kích hoạt động cơ siêu thanh, tăng +50% Tốc độ lượt trong 3 lượt.',
  'skill.int_ecm_blackout.name': 'Gây Nhiễu ECM',
  'skill.int_ecm_blackout.desc':
    'Gây nhiễu điện tử toàn phần lên 1 địch, áp dụng Câm lặng (khóa kỹ năng) trong 2 lượt.',
  'skill.int_mirage_spin.name': 'Xoay Ốc Ảo Ảnh',
  'skill.int_mirage_spin.desc':
    'Đặc biệt: Thực hiện cú lộn vòng quá tải G, né hoàn toàn mọi đòn tấn công trong 1 vòng.',
  'skill.int_redline_fury.name': 'Cuồng Nộ Quá Tải Lò',
  'skill.int_redline_fury.desc':
    'Tinh anh (1 lần/trận): Gỡ giới hạn lò phản ứng tăng +60% ATK & +40% Tốc độ, đổi lại -30% DEF trong 3 lượt.',
  'skill.int_passive_vectored.name': 'Ống Phản Lực Đảo Hướng',
  'skill.int_passive_vectored.desc':
    'Bị động: Vĩnh viễn tăng +3% Né tránh (EVA) mỗi cấp kỹ năng.',
  'skill.int_passive_hunter.name': 'Mắt Thợ Săn',
  'skill.int_passive_hunter.desc':
    'Bị động: Vĩnh viễn tăng +3% Tỉ lệ chí mạng mỗi cấp kỹ năng.',
  'skill.int_passive_afterimage.name': 'Ảnh Ảo',
  'skill.int_passive_afterimage.desc':
    'Bị động: Vĩnh viễn tăng +3% EVA và +1 Tốc độ mỗi cấp kỹ năng.',
  'skill.int_passive_finisher.name': 'Đòn Dứt Điểm',
  'skill.int_passive_finisher.desc':
    'Bị động: Tăng +10% sát thương gây lên mục tiêu dưới 30% HP mỗi cấp kỹ năng.',

  // SUPPORT
  'skill.sup_nanite_mend.name': 'Tia Sửa Chữa Nanite',
  'skill.sup_nanite_mend.desc':
    'Chiếu chùm nanite sửa chữa, hồi 30% HP tối đa cho 1 đồng minh đã chọn.',
  'skill.sup_regen_grid.name': 'Mạng Lưới Hồi Phục',
  'skill.sup_regen_grid.desc':
    'Triển khai drone sửa chữa toàn đội hình, hồi 10% HP tối đa mỗi lượt trong 3 lượt.',
  'skill.sup_lidar_sweep.name': 'Quét Radar Lidar',
  'skill.sup_lidar_sweep.desc':
    'Phá toàn bộ tàng hình của địch và đánh dấu Dễ tổn thương (+15% sát thương nhận) lên toàn đội địch trong 2 lượt.',
  'skill.sup_flux_transfer.name': 'Truyền Năng Lượng Flux',
  'skill.sup_flux_transfer.desc':
    'Truyền SP từ lò phản ứng của bản thân cho nhiều đồng minh có SP thấp nhất theo cấp độ kỹ năng (chịu phí tổn thất).',
  'skill.sup_war_hymn.name': 'Liên Kết Hỏa Lực',
  'skill.sup_war_hymn.desc':
    'Đồng bộ máy tính ngắm bắn toàn phi đội, tăng +20% ATK cho toàn bộ đồng minh trong 3 lượt.',
  'skill.sup_aegis_field.name': 'Xung Tụ Điện Aegis',
  'skill.sup_aegis_field.desc':
    'Phát xung tụ điện toàn đội: hồi +10 SP và nạp lại 25% Khiên tối đa cho tất cả đồng minh.',
  'skill.sup_iron_canopy.name': 'Vòm Giáp Thép',
  'skill.sup_iron_canopy.desc':
    'Phủ trường gia cố giáp toàn phi đội, tăng +20% DEF cho tất cả đồng minh trong 3 lượt.',
  'skill.sup_slipstream_link.name': 'Dẫn Luồng Khí Động',
  'skill.sup_slipstream_link.desc':
    'Chia sẻ dữ liệu né đạn toàn phi đội, tăng +20% EVA cho tất cả đồng minh trong 3 lượt.',
  'skill.sup_stasis_shell.name': 'Lồng Ngưng Đọng Stasis',
  'skill.sup_stasis_shell.desc':
    'Đặc biệt: Bao bọc 1 đồng minh bằng lồng thời không, miễn nhiễm 100% sát thương trong 1 vòng.',
  'skill.sup_system_purge.name': 'Thanh Lọc Hệ Thống',
  'skill.sup_system_purge.desc':
    'Đặc biệt: Giải trừ toàn bộ hiệu ứng bất lợi (Thiêu đốt, Làm chậm, Câm lặng, Vỡ Khiên, Dễ tổn thương) cho cả đội.',
  'skill.sup_overclock_medic.name': 'Ép xung cứu hộ',
  'skill.sup_overclock_medic.desc':
    'Tăng +25% lực hồi HP của bản thân trong 10 lượt.',
  'skill.sup_overclock_shield.name': 'Ép xung khiên',
  'skill.sup_overclock_shield.desc':
    'Tăng +25% lực hồi Khiên của bản thân trong 10 lượt.',
  'skill.sup_vital_link.name': 'Liên kết sinh học',
  'skill.sup_vital_link.desc':
    'Tăng +30% HP nhận được khi được hồi cho toàn bộ đồng minh trong 3 lượt.',
  'skill.sup_shield_harmonics.name': 'Cộng hưởng khiên',
  'skill.sup_shield_harmonics.desc':
    'Tăng +4 điểm tốc hồi Khiên mỗi lượt (vượt trần cơ bản) cho toàn bộ đồng minh trong 3 lượt. Không có tác dụng khi Khiên vỡ.',
  'skill.sup_genesis_wave.name': 'Sóng Tái Tạo Genesis',
  'skill.sup_genesis_wave.desc':
    'Tinh anh (1 lần/trận): Hồi 100% HP & Khiên và xóa sạch mọi hiệu ứng xấu cho toàn bộ phi đội.',
  'skill.sup_passive_capacitor.name': 'Tụ Điện SP Phụ Trợ',
  'skill.sup_passive_capacitor.desc':
    'Bị động: Vĩnh viễn hồi thêm +3 SP mỗi lượt cho mỗi cấp kỹ năng.',
  'skill.sup_passive_field_medic.name': 'Kỹ Sư Cứu Hộ',
  'skill.sup_passive_field_medic.desc':
    'Bị động: Tăng +10% hiệu lực kỹ năng hồi HP thi triển mỗi cấp kỹ năng.',
  'skill.sup_passive_shield_tech.name': 'Kỹ Thuật Khiên',
  'skill.sup_passive_shield_tech.desc':
    'Bị động: Tăng +10% hiệu lực hồi Khiên thi triển mỗi cấp kỹ năng.',
  'skill.sup_passive_reactor.name': 'Lò Phản Ứng Phụ',
  'skill.sup_passive_reactor.desc':
    'Bị động (chỉ bản thân): Đầu lượt tăng +0.5% tái tạo Khiên (và trần) và tự hồi +0.3% HP tối đa mỗi cấp.',
  'skill.sup_passive_rapid_triage.name': 'Cấp cứu nhanh',
  'skill.sup_passive_rapid_triage.desc':
    'Giảm 1 lượt hồi chiêu skill hồi (2 lượt từ Lv5), tối thiểu 1.',
  'skill.sup_passive_overflow.name': 'Tràn năng lượng',
  'skill.sup_passive_overflow.desc':
    'HP hồi dư chuyển thành khiên: 40% (+10%/cấp), tối đa 20% khiên/lần.',
  'skill.sup_healing_field.name': 'Trường Hồi Phục',
  'skill.sup_healing_field.desc':
    'Phát trường nanite diện rộng, hồi 15% HP tối đa cho toàn bộ đồng minh (tương ứng kỹ năng ACE: Trường Hồi Phục / Healing Field).',
  'skill.sup_energize_target.name': 'Nạp Khiên Mục Tiêu',
  'skill.sup_energize_target.desc':
    'Tập trung tụ điện hồi 40% Khiên tối đa và xóa trạng thái Khiên nứt cho 1 đồng minh (tương ứng kỹ năng ACE: Nạp Khiên Mục Tiêu / Energize Target).',
  'skill.str_corrosive_rounds.name': 'Đạn ăn mòn',
  'skill.str_corrosive_rounds.desc':
    'Gây 120% sát thương, Ăn mòn 6% HP tối đa/lượt trong 3 lượt.',
  'skill.str_fire_command.name': 'Chỉ huy hỏa lực',
  'skill.str_fire_command.desc':
    'Tăng +15% sát thương cho toàn bộ đồng minh trong 3 lượt.',
  'skill.int_ion_net.name': 'Lưới ion',
  'skill.int_ion_net.desc':
    'Gây 70% sát thương, gây Tê liệt mục tiêu trong 1 lượt (mất lượt tiếp theo).',
  'skill.int_slow_pulse.name': 'Xung làm chậm',
  'skill.int_slow_pulse.desc':
    'Làm chậm -30% tốc độ toàn bộ kẻ địch trong 2 lượt.',
  'skill.sge_breach_charge.name': 'Mìn xuyên phá',
  'skill.sge_breach_charge.desc':
    'Gây 140% sát thương, Giảm -30% Giáp mục tiêu trong 2 lượt.',
  'skill.sge_fortress_aura.name': 'Khiên chắn đội',
  'skill.sge_fortress_aura.desc':
    'Tăng +20% Giáp cho toàn bộ đồng minh trong 3 lượt.',

  // Target labels
  'skill.target.self': 'Bản thân',
  'skill.target.single_enemy': '1 Địch',
  'skill.target.multi_enemy': 'Tối đa 3 Địch',
  'skill.target.all_enemies': 'Toàn bộ Địch',
  'skill.target.single_ally': '1 Đồng minh',
  'skill.target.all_allies': 'Toàn đội',

  // Battle skill usability reasons
  'battle.skillReason.silenced': 'Đang bị Câm lặng — Khóa kỹ năng',
  'battle.skillReason.charging': 'Đang tụ năng — Tự bắn lượt sau',
  'battle.skillReason.on_cooldown': 'Đang hồi chiêu: {turns} lượt',
  'battle.skillReason.already_used': 'Kỹ năng Tinh anh đã dùng trong trận này',
  'battle.skillReason.blocked_by_siege': 'Không thể dùng khi đang bật Neo Pháo',
  'battle.skillReason.insufficient_sp': 'Không đủ SP (cần {cost} SP)',
  'battle.skillReason.flux_min_sp': 'Cần tối thiểu {cost} SP',
  'battle.skillReason.used_this_turn': 'Đã dùng lượt này',
  'battle.skillReason.revealed_this_round': 'Vừa bị lộ diện — chờ round sau',
  'battle.skillReason.class_mismatch': 'Sai lớp Gear',
  'battle.skillReason.not_equipped': 'Chưa lắp trên thanh kỹ năng',

  // Sectors
  'sector.border_outpost.name': 'Trạm Tiếp Sóng Kestrel',
  'sector.border_outpost.region': 'Khu vực 04',
  'sector.border_outpost.desc':
    'Đụng độ tuần tra gồm Drone, Xạ thủ, Pháo hạm và Tàu sửa chữa. Phù hợp luyện cấp Gear mới.',
  'sector.debris_belt.name': 'Vành Đai Tiểu Hành Tinh Caldera',
  'sector.debris_belt.region': 'Khu vực 09',
  'sector.debris_belt.desc':
    'Vùng phế liệu nguy hiểm với lực lượng kỳ cựu và tỉ lệ rơi linh kiện Bậc 2–3 cao.',
  'sector.iron_citadel.name': 'Phong Tỏa Tinh Vân Helios',
  'sector.iron_citadel.region': 'Khu vực 14',
  'sector.iron_citadel.desc':
    'Vành đai tinh nhuệ có Chiến hạm BOSS (thưởng x5 EXP & Credits) và chắc chắn rơi đồ phẩm chất cao.',
  'difficulty.Standard': 'Tiêu chuẩn',
  'difficulty.Hard': 'Khó',
  'difficulty.Elite': 'Tinh nhuệ',

  // Equipment Slots & Rarities
  'slot.main_weapon': 'Vũ khí chính',
  'slot.sub_weapon': 'Vũ khí phụ',
  'slot.armor': 'Giáp thân tàu',
  'slot.engine': 'Động cơ đẩy',
  'slot.cpu': 'CPU Nhắm bắn',
  'slot.accessory': 'Lò phản ứng',
  'slot.radar': 'Radar',
  'slot.module': 'Mô-đun',
  'slot.extender': 'Extender {n}',
  'slot.lockedSoon': 'Sắp có',
  'slot.emptyShort': 'Trống',
  'slot.extCollapsedSoon': 'Ext 1-5 · Sắp có',
  'slotShort.main_weapon': 'VK CHÍNH',
  'slotShort.sub_weapon': 'VK PHỤ',
  'slotShort.armor': 'GIÁP THÂN',
  'slotShort.engine': 'ĐỘNG CƠ',
  'slotShort.cpu': 'CPU',
  'slotShort.accessory': 'PHẢN ỨNG',
  'slotShort.radar': 'RADAR',
  'slotShort.module': 'MÔ-ĐUN',
  'slotShort.extender': 'Ext {n}',
  'rarity.common': 'Thường',
  'rarity.uncommon': 'Hiếm',
  'rarity.rare': 'Chất lượng',
  'rarity.epic': 'Sử thi',
  'rarity.legendary': 'Thần thoại',

  // Hangar / Stat Allocation labels
  'hangar.callsign': 'Tên phi công',
  'hangar.callsignPlaceholder': 'Nhập tên phi công',
  'hangar.hostilesLevel': 'Địch ~Lv.{level}',
  'hangar.statSubtitle': '+{perLevel} điểm/cấp · Đã cộng linh kiện & kỹ năng bị động',
  'hangar.availablePts': 'Điểm chưa cộng',
  'hangar.perPt': '+{gain}/đ',
  'hangar.gearBonus': '(+{bonus} đồ)',
  'hangar.spentPt': '· {pts}đ',
  'hangar.derivedTitle': 'Thông số Không chiến Phái sinh',
  'hangar.livePreview': 'Đang xem trước trực tiếp',
  'hangar.confirmAlloc': 'Xác nhận cộng điểm',
  'hangar.confirmAllocCount': 'Xác nhận (+{count})',
  'hangar.respec': 'Reset điểm',
  'hangar.respecTitle': 'Hoàn lại toàn bộ điểm chỉ số của Gear này',
  'hangar.deploySquad': 'Xuất kích Phi đội',

  // Equipment & Enchant
  'equip.enchantMaxReached': 'Đã đạt Cường hóa tối đa (+10 / +80% chỉ số)',
  'equip.needCredits': 'Cần {cost} CR',
  'equip.enchantAction': 'Cường hóa +{level} ({cost} CR)',
  'equip.openShop': 'Mở Chợ Linh kiện →',
  'equip.inventoryEmpty':
    'Hòm đồ đang trống. Hãy mua linh kiện ngẫu nhiên ở Chợ hoặc hạ địch trong trận.',
  'equip.inventoryEmptyFilter': 'Không có linh kiện nào thuộc ô này.',
  'equip.cannotEquip': 'Không thể lắp: {reason}',
  'enchant.msg.max_level': '{item} đã đạt cấp cường hóa tối đa (+10).',
  'enchant.msg.not_enchantable': '{item} là mô-đun mở rộng nên không thể cường hóa.',
  'enchant.msg.insufficient_credits': 'Không đủ Credits (cần {cost} CR).',
  'enchant.msg.success':
    'Cường hóa thành công! {item} đạt +{level} (+{pct}% chỉ số).',
  'enchant.msg.failed':
    'Cường hóa thất bại ({rate}%). {item} giữ nguyên +{level}; đã tiêu {cost} CR.',

  // Shop Screen + War Point Shop
  'shop.title': 'Chợ Linh Kiện & Điểm Chiến Trận',
  'shop.subtitle':
    'Mua/bán linh kiện ngẫu nhiên bằng Credits hoặc đổi Điểm Chiến Trận (WP) lấy Thẻ Mở Khóa kỹ năng Đặc biệt & Tinh anh.',
  'shop.availableCredits': 'Credits chung',
  'shop.availableWp': 'Điểm Chiến Trận',
  'shop.tabBuy': 'Hàng đang bán ({count})',
  'shop.tabSell': 'Bán từ Hòm đồ ({count})',
  'shop.tabWarPoints': 'Chợ Điểm Chiến Trận ({owned}/{total})',
  'shop.refreshStock': 'Làm mới ({cost} CR)',
  'shop.refreshedMsg': 'Đã làm mới danh sách linh kiện ngẫu nhiên!',
  'shop.equipInHangar': 'Lắp tại tab Gear →',
  'shop.goToSkillTab': 'Học tại tab Skill →',
  'shop.filterSlot': 'Loại ô',
  'shop.allSlots': 'Tất cả ô',
  'shop.filterClass': 'Lớp Gear',
  'shop.usableNow': 'Dùng ngay ({className} Lv.{level})',
  'shop.universal': 'Dùng chung',
  'shop.classLockedFilter': 'Riêng {className}',
  'shop.noMatch': 'Không có linh kiện nào khớp bộ lọc.',
  'shop.cannotEquipNow': 'Chưa lắp được trên Gear đang chọn: {reason}',
  'shop.buyBtn': 'Mua linh kiện',
  'shop.insufficientCr': 'Thiếu CR',
  'shop.boughtMsg': 'Đã mua {item} ({price} CR) và chuyển vào Hòm đồ.',
  'shop.soldMsg': 'Đã bán {item} thu về +{price} CR.',
  'shop.sellEmpty':
    'Không có linh kiện chưa lắp nào để bán. Hãy tháo đồ khỏi Gear trước nếu muốn bán.',
  'shop.sellEmptyFilter': 'Không có linh kiện chưa lắp thuộc ô này.',
  'shop.sellRatioNote': '40% của {price} CR',
  'shop.sellBtn': 'Bán',
  'shop.compareVs': 'So với đồ đang lắp ({gear}):',
  'shop.emptySlotGain': 'Ô trống (nhận toàn bộ chỉ số)',
  'shop.wpIntro':
    'Kiếm Điểm Chiến Trận (WP) từ các trận không chiến và thưởng chiếm căn cứ lần đầu. Thẻ Mở Khóa cho phép học kỹ năng Đặc biệt & Tinh anh tại tab Skill.',
  'shop.openingCardTitle': 'Thẻ Mở Khóa: {skill}',
  'shop.buyCardBtn': 'Mua Thẻ ({cost} WP)',
  'shop.insufficientWp': 'Cần {cost} WP',
  'shop.cardOwnedBadge': 'Đã sở hữu Thẻ',
  'shop.cardBoughtMsg': 'Đã mua Thẻ Mở Khóa cho {skill} (-{cost} WP)! Hãy học tại tab Skill.',

  // Battle Screen
  'battle.round': 'Vòng {round}',
  'battle.turnOrder': 'Thứ tự Lượt (Tốc độ)',
  'battle.youSuffix': '{name} (Chỉ huy)',
  'battle.alliedWing': 'Phi đội Đồng minh',
  'battle.operational': '{alive} / {total} Sẵn sàng',
  'battle.hostileWing': 'Hạm đội Địch · {sector}',
  'battle.activeCount': '{alive} / {total} Hoạt động',
  'battle.yourTurn': 'Lượt của chỉ huy — Khóa mục tiêu và chọn lệnh hoặc kỹ năng',
  'battle.chargingTurn': 'Pháo Tụ Điện đã nạp đầy — Tự động khai hỏa...',
  'battle.concluded': 'Trận đánh đã kết thúc',
  'battle.aiTurn': 'AI đang hành động:',
  'battle.targetLock': 'Khóa Địch:',
  'battle.allyLock': 'Khóa Đồng minh:',
  'battle.actionAttack': 'Khai hỏa',
  'battle.actionAttackSub': 'Pháo chính · +5 SP',
  'battle.actionDefend': 'Bật Khiên',
  'battle.actionDefendSub': '-50% ST · +12 SP',
  'battle.skillBarTitle': 'Thanh Kỹ Năng Đã Lắp',
  'battle.noSkillsSlotted': 'Chưa lắp kỹ năng chủ động nào cho Gear này.',
  'battle.skillOnTag': 'ĐANG BẬT',
  'battle.skillUsedTag': 'ĐÃ DÙNG',
  'battle.fluxPickerTitle': 'Truyền năng lượng · L{lv}',
  'battle.fluxPickerCountLabel': 'Số đồng đội:',
  'battle.fluxPickerMax': '(tối đa {max})',
  'battle.fluxPickerRate': 'Mỗi người {pct}% SP · tối thiểu {min} · phí {fee}%',
  'battle.fluxPickerEstimate': 'Ước tính: −{cost} SP (còn {left})',
  'battle.fluxPickerNoAlly': 'Không có đồng đội thiếu SP',
  'battle.fluxPickerCancel': 'Hủy',
  'battle.fluxPickerConfirm': 'Truyền',
  'battle.fluxPickerDec': 'Giảm số đồng đội',
  'battle.fluxPickerInc': 'Tăng số đồng đội',
  'battle.retreat': 'Rút lui',
  'battle.skipAnim': 'Bỏ hiệu ứng',
  'battle.combatLog': 'Nhật ký Không chiến',
  'battle.eventsCount': '{count} sự kiện',
  'battle.status.destroyed': 'BỊ HẠ',
  'battle.status.active': 'ĐẾN LƯỢT',
  'battle.status.defending': 'BẬT KHIÊN',
  'battle.status.targeted': 'KHÓA ĐỊCH',
  'battle.status.allyTarget': 'CHỌN ĐỒNG MINH',
  'battle.status.player': 'NGƯỜI CHƠI',
  'battle.status.standby': 'CHỜ LƯỢT',

  // Battle Summary Modal
  'summary.rounds': '{sector} · {rounds} Vòng',
  'summary.victory': 'Chiến thắng Xuất kích',
  'summary.defeat': 'Phi đội Thất thủ',
  'summary.retreatTitle': 'Rút lui Chiến thuật',
  'summary.victoryDesc':
    'Toàn bộ địch bị tiêu diệt. Nhận 100% tiền thưởng, WP và EXP cho Gear xuất kích.',
  'summary.defeatDesc':
    'Nhận một phần thưởng từ địch đã hạ (có trần theo mức thắng).',
  'summary.levelUp': '{gear} thăng cấp: Lv.{prev} → Lv.{next}',
  'summary.levelUpDesc': 'Mở tab Nhân vật để cộng điểm chỉ số mới cho Gear này.',
  'summary.expEarned': 'EXP ({gear})',
  'summary.creditsAwarded': 'Credits nhận được',
  'summary.warPointsAwarded': 'Điểm Chiến Trận',
  'summary.captureBonusNote': 'Gồm +{wp} WP chiếm căn cứ',
  'summary.nationalSupportNote':
    'Hỗ trợ quốc gia: +{expPct}% EXP, +{creditPct}% Credit/WP',
  'summary.eventBonusLine': '{source}: {target} {pct} ({delta})',
  'summary.eventBonusTotal': 'Tổng cộng sự kiện: {totals}',
  'summary.repairFeeLine': 'Phí sửa chữa: -{fee} CR',
  'summary.repairBreakdownLine':
    'Phí sửa chữa {fee} · Hỗ trợ quốc gia -{subsidy} · Phải trả {payable}',
  'summary.repairFreeLine': 'Phí sửa chữa: Miễn phí (quốc gia chi trả)',
  'summary.retreatPenaltyLine':
    'Phạt rút lui: -{exp} EXP / -{credit} CR / -{wp} WP',
  'summary.defeatExpPenaltyLine': 'Phạt EXP: -{exp}',
  'summary.supplyDropLine': 'Vật tư nhận được: {name} x{qty}',
  'summary.supplyDropLostOnlyLine': 'Kho vật tư đầy, mất {name} x{lost}',
  'summary.supplyDropOverflow': ' (kho đầy, mất {lost})',
  'summary.baseFundLine':
    'Căn cứ {base} nhận +{cr} CR · +{wp} WP · thuế quốc gia +{taxCr} CR · +{taxWp} WP',
  'summary.baseFundNationOnlyLine': 'Quốc gia nhận +{cr} CR · +{wp} WP',
  'summary.baseFundCappedSuffix': ' · đã chạm trần tháng',
  'summary.battlesToNext': 'Còn ~{count} trận thắng để lên Lv.{next}',
  'summary.maxLevelReached': 'Đã đạt Cấp tối đa (Lv.{level})',
  'summary.sectorUnlocked': 'Đã mở khu vực mới: {sector}',
  'summary.hostilesDestroyed': 'Địch bị tiêu diệt',
  'summary.alliesSurviving': 'Đồng minh sống sót',
  'summary.dropsTitle': 'Linh kiện Thu hồi được',
  'summary.noDrops': 'Không thu hồi được linh kiện nguyên vẹn.',
  'summary.nextSortie': 'Xuất kích tiếp',

  // Combat Log Templates
  'log.cloakedShip': 'Tàu ẩn',
  'log.battleStart':
    'Bắt đầu giao tranh tại {sector} ({difficulty}). Thứ tự lượt xếp theo Tốc độ.',
  'log.baseDefenseBonus': '{base}: phe giữ {details}',
  'log.baseDefenseBonus.def': 'DEF {pct}%',
  'log.baseDefenseBonus.shield': 'khiên {pct}%',
  'log.baseBuffs': '{base}: {details}',
  'log.tangVien': '{base}: {side} Tăng viện x{stacks} (+{added} GEAR)',
  'log.tangVienTrimmed':
    '{base}: {side} Tăng viện x{stacks} (+{added} GEAR, cắt {trimmed} do trần trận)',
  'log.defenderReinforcements': 'Quân tiếp viện phòng thủ: +{n} tàu ({side})',
  'log.chiVienArrived': 'Chi viện tới: {count} GEAR từ {base}',
  'log.chiVienTrimmed': '{count} GEAR không vào được: trận đã đủ {ceiling}',
  'log.enemyThreat': 'Địch tăng cường: {details}',
  'log.enemyThreat.ships': '{from} → {to} tàu',
  'log.enemyThreat.gear': 'GEAR {gear}',
  'log.reinforcementSide.enemy': 'bên địch',
  'log.reinforcementSide.ally': 'bên ta',
  'log.activeEvent': 'Sự kiện đang chạy: {name} ({summary})',
  'log.battleEventsApplied': 'Sự kiện đang áp dụng: {summary}',
  'log.sectorSupply': 'Quân nhu khu vực: {n}%',
  'log.npcBuffCards': '{actor} dùng thẻ {cards}',
  'log.enragePhaseActivated': 'Vòng {round}: {phase} kích hoạt',
  'log.defend':
    '{actor} bật Khiên năng lượng (-50% sát thương{shieldPart}{spPart}).',
  'log.healSquad':
    '{actor} kích hoạt {skill} (-{spCost} SP), hồi tổng cộng {total} Khiên/HP cho toàn đội.{overflowPart}',
  'log.healSingle':
    '{actor} dùng {skill} sửa chữa {target} hồi +{amount} HP.{overflowPart}',
  'log.shieldSingle':
    '{actor} dùng {skill} nạp +{amount} Khiên cho {target}.',
  'log.energize':
    '{actor} dùng {skill} tiếp +{amount} SP cho {target}.',
  'log.spTransfer':
    '{actor} truyền {amount} SP cho {count} đồng đội (phí {fee})',
  'log.useSupply': '{actor} dùng {supply}: {gains}',
  'log.supplyScanReveal': 'Quét: lộ {names}',
  'log.supplyScanNone': 'Quét: không phát hiện mục tiêu',
  'log.supplyDrop': 'Nhận vật tư: {name} x{qty}.',
  'log.supplyDropLost': 'Kho vật tư đầy ({cap}), mất {name} x{lost}.',
  'log.emergencyResupplyAlly': 'Phe ta nhận tiếp tế khẩn cấp',
  'log.emergencyResupplyEnemy': 'Phe địch nhận tiếp tế khẩn cấp',
  'log.evade': '{target} lộn vòng né gọn đòn {action} từ {actor}!',
  'log.damage':
    '{actor} dùng {action} bắn trúng {target} gây {breakdown}{shieldMultTag}{critTag}{defendTag}.',
  'log.shieldMultTag': ' (x{mult} khiên)',
  'log.destroyed': '{target} ({className}) đã phát nổ!',
  'log.statusApplied': '{target} dính hiệu ứng {status} ({turns} lượt)!',
  'log.shieldCrackNoShield': '{target}: Không có khiên để làm nứt.',
  'log.shieldBreakBlocked': '{target}: Khiên bị phá, không hồi được.',
  'log.burnTick': '{target} chịu {damage} sát thương Thiêu đốt!',
  'log.regenTick': '{target} hồi phục +{amount} HP thân tàu!',
  'log.registryDotTick': '{target} chịu {damage} {resource} từ {status}!',
  'log.registryHotTick': '{target} hồi +{amount} {resource} từ {status}!',
  'log.controlResisted': 'Kháng: {status}',
  'log.statusExpired': '{status} hết hiệu lực',
  'log.shieldRegen': '{target} hồi khiên SHD +{amount}{suffix}',
  'log.hpRegen': '{target} tự hồi phục HP +{amount}',
  'log.shieldRegenHitSuffix': ' (trúng {hits} lần, {multPct}%)',
  'log.shieldRegenCrackedSuffix': ' (khiên nứt, {multPct}%)',
  'log.statusCleansed': '{actor} đã giải trừ toàn bộ hiệu ứng xấu cho đồng minh.',
  'log.splashDamage': 'Đạn nổ lan của {actor} đánh trúng {target} gây {damage}!',
  'log.retreat': '{actor} ra lệnh rút lui chiến thuật khỏi khu vực.',
  'log.repairFreeDefeat': 'Quốc gia chi trả phí sửa chữa',
  'log.repairFreeRetreat':
    'Quốc gia phải hỗ trợ chi trả phí sửa chữa vì hành động rút lui',
  'log.repairFee': 'Phí sửa chữa: -{fee} CR',
  'log.baseSiegeDamaged':
    'Căn cứ {sector}: Shield {shieldBefore} -> {shieldAfter}, HP {hpAfter}',
  'log.baseSiegeHpDamaged':
    'Căn cứ {sector}: Shield 0, HP {hpBefore} -> {hpAfter}',
  'log.baseSiegeCaptured': 'Đã chiếm căn cứ {sector}!',
  'log.capitalDefenseStart': 'Thủ đô {capital} · {steps}',
  'log.capitalSkillCast':
    'Thủ đô {capital}: [{skill}] gây {damage} sát thương lên {targets} mục tiêu',
  'log.guardianOverlordMode': '{actor} kích hoạt {mode} — {text}',
  'log.guardianRewardSkipped': 'Phần thưởng {item} chưa có trong game — bỏ qua',
  'log.buffApplied': '{actor} kích hoạt {skill} (-{spCost} SP).',
  'log.stanceToggle': '{actor} chuyển trạng thái {skill}: {state}.',
  'log.charging': '{actor} bắt đầu tụ năng {skill} — sẽ tự khai hỏa vào lượt sau!',
  'log.counterAttack': '{target} kích hoạt Lật Cánh Phản Đòn lên {actor} gây {damage}!',
  'log.scanReveal': '{actor} quét {skill}, phát hiện {revealedNames} & làm bại lộ địch!',
  'log.scanRevealNone': '{actor} quét {skill}, không phát hiện tàng hình & làm bại lộ địch!',
  'log.invincibleBlock': 'Lồng Stasis của {target} chặn đứng toàn bộ sát thương từ {actor}!',
  'log.silencedBlocked': '{actor} đang bị Câm lặng không thể dùng kỹ năng — chuyển sang Pháo Chính.',
  'log.unitMovesRow': '{actor} di chuyển sang {row}.',
  'log.invalidTarget': 'Không thể chọn {target}: {reason}.',
  'log.autoRepeatStopped': '{reason}',
  'log.prestageConfirm': 'Vào trận',
  'log.primaryWeapons': 'Pháo Chính',
  'log.breakdownBoth': '{shield} Khiên, {hp} HP',
  'log.breakdownShield': '{shield} Khiên',
  'log.breakdownHp': '{hp} HP',
  'log.critTag': ' [CHÍ MẠNG]',
  'log.defendTag': ' (Có Khiên)',
  'log.tag.ATTACK': 'BẮN',
  'log.tag.SKILL': 'KỸ NĂNG',
  'log.tag.DEFEND': 'KHIÊN',
  'log.tag.CRIT': 'CHÍ MẠNG',
  'log.tag.EVADE': 'NÉ ĐÒN',
  'log.tag.SHIELD': 'CHẮN',
  'log.tag.HEAL': 'SỬA CHỮA',
  'log.tag.STATUS': 'HIỆU ỨNG',
  'log.tag.KO': 'HẠ GỤC',
  'log.tag.SYSTEM': 'HỆ THỐNG',

  // Auto Battle, Tactics Editor & Auto-Repeat
  'auto.manual': 'Thủ công',
  'auto.auto': 'Tự động',
  'auto.hotkeyHint': 'Chuyển Thủ công / Tự động (A)',
  'auto.badge': 'AUTO',
  'auto.tacticsBtn': 'Chiến thuật Auto',
  'auto.tacticsTitle': 'Chiến thuật Auto · {gear}',
  'auto.tacticsSubtitle':
    'Xét luật từ trên xuống dưới vào lượt của chỉ huy. Luật hợp lệ đầu tiên sẽ chạy; nếu không khớp sẽ bắn địch ít HP nhất.',
  'auto.rulesCount': '{count} / {max} Luật',
  'auto.addRule': 'Thêm luật',
  'auto.emptyRules':
    'Chưa có luật nào. Chế độ Auto sẽ mặc định bắn Pháo chính vào địch ít HP nhất.',
  'auto.presetsLabel': 'Mẫu có sẵn:',
  'auto.preset.class_default': 'Mặc định lớp',
  'auto.preset.balanced': 'Cân bằng',
  'auto.preset.focus_weak': 'Dồn mục tiêu yếu',
  'auto.preset.defensive': 'Phòng thủ',
  'auto.colIf': 'NẾU',
  'auto.colDo': 'THỰC HIỆN',
  'auto.colTarget': 'MỤC TIÊU',
  'auto.actionAttack': 'Bắn cơ bản',
  'auto.actionDefend': 'Bật Khiên',
  'auto.actionSkill': 'Kỹ năng',
  'auto.moveUp': 'Đưa luật lên',
  'auto.moveDown': 'Đưa luật xuống',
  'auto.deleteRule': 'Xóa luật',
  'auto.dragHint': 'Kéo để đổi thứ tự',
  'auto.notOnBar': '(chưa lắp thanh)',
  'auto.safetyTitle': 'An toàn Tự động',
  'auto.safetyLowHp': 'Dừng Auto khi HP của tôi <',
  'auto.safetyEliteReady': 'Dừng Auto khi kỹ năng Tinh anh sẵn sàng',
  'auto.safetyBossPresent': 'Dừng Auto khi có BOSS xuất hiện',
  'auto.safetyAutoRetreat': 'Tự động rút lui khi HP của tôi <',
  'auto.pausedNotice': 'Auto tạm dừng: {reason}',
  'auto.autoTurnRunning': 'AUTO đang chạy — đang xét chiến thuật {gear}...',
  'auto.manualPendingNote': 'Chế độ Thủ công sẽ áp dụng từ lượt tiếp theo của chỉ huy.',
  'auto.repeatLabel': 'Lặp trận',
  'auto.repeat1': '1 trận',
  'auto.repeat5': '5 trận',
  'auto.repeat10': '10 trận',
  'auto.repeatInfinite': 'Đến khi dừng',
  'auto.repeatUntilCapture': 'Đến khi chiếm (~{wins})',
  'auto.repeatUntilCaptureLabel': 'Đến khi chiếm',
  'auto.repeatUntilCaptureShort': 'Chiếm',
  'auto.repeatStart': 'Chạy lặp',
  'auto.repeatStop': 'Dừng',
  'auto.repeatRunningCount': 'Lặp tự động {current}/{total}',
  'auto.repeatRunningInf': 'Lặp tự động Trận #{current}',
  'auto.repeatNextSoon': 'Đang xuất kích trận tiếp theo...',
  'auto.repeatSummaryTitle': 'Tổng kết Lặp tự động',
  'auto.repeatSummaryRuns': 'Thắng {wins} / {runs} trận',
  'auto.repeatReason.completed': 'Hoàn thành số trận đã chọn',
  'auto.repeatReason.defeat': 'Dừng do thất bại',
  'auto.repeatReason.defeat_streak': 'Dừng: thua {streak} trận liên tiếp',
  'auto.repeatReason.retreat': 'Dừng do rút lui',
  'auto.repeatReason.low_hp': 'Dừng: Kích hoạt an toàn HP thấp',
  'auto.repeatReason.elite_ready': 'Dừng: Kỹ năng Tinh anh đã sẵn sàng',
  'auto.repeatReason.boss_present': 'Dừng: Phát hiện BOSS',
  'auto.repeatReason.auto_retreat': 'Tự động rút lui do HP nguy kịch',
  'auto.repeatReason.inventory_full': 'Dừng: Hòm đồ đã đầy ({max} món)',
  'auto.repeatReason.node_not_contested': 'Dừng: căn cứ không còn giao tranh',
  'auto.repeatReason.source_inactive': 'Dừng: nguồn nhiệm vụ/sự kiện không còn hoạt động',
  'auto.repeatReason.cancelled': 'Đã hủy trước trận',
  'auto.repeatReason.manual_stop': 'Đã dừng theo lệnh phi công',
  'auto.cond.always': 'Luôn luôn',
  'auto.cond.my_hp_below': 'HP của tôi < {value}%',
  'auto.cond.my_shield_zero': 'Khiên của tôi = 0',
  'auto.cond.my_sp_gte': 'SP của tôi >= {value}',
  'auto.cond.my_sp_lt': 'SP của tôi < {value}',
  'auto.cond.any_ally_hp_below': 'Bất kỳ đồng minh HP < {value}%',
  'auto.cond.any_ally_has_debuff': 'Đồng minh dính hiệu ứng xấu',
  'auto.cond.enemy_count_gte': 'Số địch còn lại >= {value}',
  'auto.cond.target_has_shield': 'Mục tiêu còn Khiên',
  'auto.cond.target_hp_below': 'HP mục tiêu < {value}%',
  'auto.cond.any_enemy_stealthed': 'Có địch đang Tàng hình',
  'auto.cond.round_eq': 'Vòng = {value}',
  'auto.cond.first_round': 'Vòng đầu tiên',
  'auto.cond.boss_present': 'Có BOSS trong trận',
  'auto.cond.my_buff_not_active': 'Chưa có buff {buff}',
  'auto.cond.skill_off_cooldown': 'Kỹ năng {skill} đã hồi xong',
  'auto.target.lowest_hp_enemy': 'Địch ít HP nhất',
  'auto.target.highest_hp_enemy': 'Địch nhiều HP nhất',
  'auto.target.highest_atk_enemy': 'Địch Công cao nhất',
  'auto.target.fastest_enemy': 'Địch Tốc độ cao nhất',
  'auto.target.enemy_support_first': 'Ưu tiên Hỗ trợ địch',
  'auto.target.enemy_sniper_first': 'Ưu tiên Bắn tỉa địch',
  'auto.target.front_row_first': 'Ưu tiên hàng trước',
  'auto.target.back_row_first': 'Ưu tiên hàng sau',
  'auto.target.random_enemy': 'Địch ngẫu nhiên',
  'auto.target.same_as_last_turn': 'Cùng mục tiêu lượt trước',
  'auto.target.self': 'Bản thân',
  'auto.target.lowest_hp_ally': 'Đồng minh ít HP nhất',
  'auto.target.all_allies': 'Toàn đội đồng minh',

  // Turn Queue (colorblind-safe tags + active banner + next round divider)
  'queue.teamTag.ally': '[TA]',
  'queue.teamTag.enemy': '[ĐỊCH]',
  'queue.teamTag.boss': '[BOSS]',
  'queue.actingLabel': 'ĐANG LƯỢT',
  'queue.actingBanner': 'Đang lượt: {tag} {name}',
  'queue.nextRoundDivider': 'Vòng {round}',
  'queue.overflowMore': '+{count} nữa',
  'queue.battleEnded': 'Trận đấu đã kết thúc',
  'queue.noActiveActor': 'Chờ lượt tiếp theo',

  // Admin CP
  'admin.title': 'Bảng Điều Khiển Admin (Admin CP)',
  'admin.subtitle': 'Phím tắt: Ctrl+Shift+A hoặc ?admin=1 · Công cụ kiểm thử & cân bằng',
  'admin.gearSection': 'Gear đang chọn ({gear} · Lv.{level})',
  'admin.globalSection': 'Tài khoản & Chiến dịch chung',
  'admin.itemGenSection': 'Tạo Linh kiện Ngẫu nhiên',
  'admin.togglesSection': 'Chế độ Chiến đấu & Hệ số Thưởng',
  'admin.battleSizeLabel': 'Ghi đè Quy mô Trận đấu',
  'admin.battleSizeDefault': 'Mặc định Khu vực',
  'admin.resetSave': 'Xóa toàn bộ Save',
  'admin.confirmResetSave': 'Xác nhận Xóa Save',

  // Mobile Navigation & Responsive UI
  'mobile.settings': 'Cài đặt',
  'mobile.settingsTitle': 'Chỉ huy & Cài đặt',
  'mobile.fullStats': 'Xem đủ chỉ số',
  'mobile.hideStats': 'Thu gọn chỉ số',
  'mobile.tapInspect': 'Chạm để xem',
  'mobile.mapZoomIn': 'Phóng to',
  'mobile.mapZoomOut': 'Thu nhỏ',
  'mobile.mapResetView': 'Đặt lại góc nhìn',
  'mobile.mapPanHint': 'Kéo để di chuyển · Chụm 2 ngón để thu phóng',
  'mobile.squadScale': 'Trận chiến {size}v{size}',

  // Scalable Combat, Balance of Power & Radar View
  'battle.viewCard': 'Thẻ',
  'battle.viewRadar': 'Radar',
  'battle.viewModeLabel': 'Góc nhìn Chiến đấu',
  'battle.balanceAllies': 'Phe Ta',
  'battle.balanceHostiles': 'Hạm đội Địch',
  'battle.frontRowBlocked': 'Tiền tuyến chắn đòn bắn thường',
  'battle.frontRowNotBlocked': 'Không bị tiền tuyến chắn đòn bắn thường',
  'battle.longRangeReady': 'Tầm xa bắn được Hậu tuyến',
  'battle.actionSkills': 'Kỹ năng',
  'battle.actionItem': 'Vật phẩm',
  'battle.suppliesTitle': 'Vật tư & Chiến thuật nhanh',
  'battle.noConsumables':
    'Chưa có vật phẩm tiêu hao trong bản V2.0. Hãy dùng kỹ năng Hỗ trợ để hồi phục hoặc chỉnh Chiến thuật Auto bên dưới.',
  'battle.openTactics': 'Mở Chiến thuật Auto',
  'battle.logSheetHint': 'Chạm xem Nhật ký ({count})',
  'battle.inspectUnit': 'Thông tin Đơn vị',
  'battle.inspectStats': 'Thông số Chiến đấu',
  'battle.inspectStatuses': 'Hiệu ứng đang có',
  'battle.inspectNoStatuses': 'Không có hiệu ứng nào',
  'battle.inspectSkills': 'Hệ thống / Kỹ năng',
  'battle.lockTargetBtn': 'Khóa mục tiêu Địch',
  'battle.lockAllyBtn': 'Chọn mục tiêu Đồng minh',
  'battle.targetLockedBtn': 'Đã khóa mục tiêu',
  'battle.lockTargetUnavailable': 'Khóa mục tiêu không khả dụng lúc này',
  'battle.structureTag': 'CÔNG TRÌNH',

  // Wingman Radio Chatter
  'log.wingmanChat': '{actor}: "{quote}"',
  'log.voice': '{actor}: "{line}"',
  'chat.engaging': 'Phóng hỏa lực! Đang tiếp cận mục tiêu!',
  'chat.covering': 'Tôi đang yểm trợ sườn cho Chỉ huy!',
  'chat.shieldsUp': 'Khiên vẫn vững — tiến công thôi!',
  'chat.targetLocked': 'Đã khóa mục tiêu địch trên radar!',
  'chat.staySharp': 'Cảnh giác hai bên sườn nhé cả đội!',
  'chat.flankOpen': 'Mở được hành lang bắn rồi — ép tới!',
  'chat.movingIn': 'Đang lao vào đường bay công kích!',
  'chat.goodHit': 'Trúng trực diện vào thân tàu địch!',
  'chat.flankCover': 'Đang khóa sườn — giữ vững hỏa lực!',
  'chat.shieldsHolding': 'Khiên vẫn vững — giữ đội hình!',
  'chat.pushingLine': 'Đang ép tuyến địch — dứt điểm ngay!',

  // Hàng đợi băng chuyền & Cuồng nộ chống kéo dài
  'queue.inCombat': 'Đang chiến đấu',
  'queue.speedLabel': 'TĐ',
  'queue.actingNow': 'ĐANG LƯỢT',
  'queue.nextRound': 'Vòng {round}',
  'queue.upcomingLabel': 'Sắp tới',
  'queue.fullQueueTitle': 'Toàn bộ thứ tự lượt',
  'queue.overflowHint': '+{count} đơn vị khác trong hàng đợi',
  'queue.currentRoundGroup': 'Vòng hiện tại (Vòng {round})',
  'queue.nextRoundGroup': 'Vòng tiếp theo (Vòng {round})',
  'queue.enrageBadge': 'Cuồng nộ +{pct}%',
  'queue.enrageMult': '{mult}x ST địch',
  'queue.enrageTooltip':
    'Chống kéo dài trận kích hoạt sau Vòng 20: địch tăng +{pct}% sát thương ({mult}x, tối đa +200%).',

  // Bảng thống kê trận đấu
  'stats.btn': 'Thống kê',
  'stats.title': 'Thống kê trận đấu',
  'stats.tabOverview': 'Tổng quan',
  'stats.tabUnits': 'Đơn vị',
  'stats.tabCharts': 'Biểu đồ',
  'stats.roundsLabel': 'Số vòng',
  'stats.enrageActive': 'Cuồng nộ +{pct}% ({mult}x)',
  'stats.enrageInactive': 'Chưa kích hoạt cuồng nộ',
  'stats.momentumTitle': 'Thế trận (HP còn lại)',
  'stats.teamAlly': 'Phe ta',
  'stats.teamEnemy': 'Phe địch',
  'stats.damageDealt': 'Sát thương gây ra',
  'stats.inclDot': 'trong đó DoT: {n}',
  'stats.dotUnknownSource': 'DoT không rõ nguồn: {n}',
  'stats.damageTaken': 'Sát thương phải nhận',
  'stats.hpDamage': 'ST vào HP',
  'stats.shieldAbsorbed': 'Giáp hấp thụ',
  'stats.healingDone': 'Hồi phục đã thực hiện',
  'stats.shieldGranted': 'Giáp đã tạo',
  'stats.hitsAndCrits': 'Đòn trúng / Chí mạng',
  'stats.critRate': 'Tỷ lệ chí mạng',
  'stats.dodges': 'Né tránh',
  'stats.killsDeaths': 'Hạ gục / Bị hạ',
  'stats.turnsTaken': 'Số lượt hành động',
  'stats.spSpent': 'SP đã tiêu',
  'stats.buffsDebuffs': 'Buff / Debuff',
  'stats.dpt': 'ST / Lượt',
  'stats.mvpSection': 'Danh hiệu MVP trận đấu',
  'stats.mvpDamage': 'Sát thương cao nhất',
  'stats.mvpHealing': 'Hồi phục nhiều nhất',
  'stats.mvpTaken': 'Chống chịu nhiều nhất',
  'stats.mvpDodges': 'Né tránh nhiều nhất',
  'stats.mvpNone': 'Chưa có dữ liệu',
  'stats.colUnit': 'Đơn vị',
  'stats.colDmg': 'ST gây',
  'stats.colTaken': 'ST nhận',
  'stats.colHeal': 'Hồi HP',
  'stats.colShd': 'Tạo giáp',
  'stats.colCrit': 'Crit%',
  'stats.colDodge': 'Né',
  'stats.colKills': 'Hạ/Bại',
  'stats.colSp': 'SP',
  'stats.colDpt': 'ST/Lượt',
  'stats.expandHint': 'Chạm vào một đơn vị để xem chi tiết theo kỹ năng',
  'stats.skillBreakdownTitle': 'Phân bổ theo kỹ năng',
  'stats.basicAttack': 'Đánh thường',
  'stats.defendAction': 'Phòng thủ',
  'stats.regenTick': 'Hồi phục theo lượt',
  'stats.uses': '{count} lần',
  'stats.noSkillUsage': 'Chưa có hành động nào được ghi nhận cho đơn vị này.',
  'stats.chartBarTitle': 'So sánh giữa các đơn vị',
  'stats.chartCumDmgTitle': 'Sát thương tích lũy theo vòng',
  'stats.chartHpPctTitle': 'Tỷ lệ HP% mỗi phe theo vòng (Thế trận)',
  'stats.chartDonutTitle': 'Tỷ lệ sát thương theo kỹ năng',
  'stats.selectUnit': 'Chọn đơn vị',
  'stats.noDamageYet': 'Chưa ghi nhận sát thương.',
  'stats.roundShort': 'V{round}',

  // Chế độ Đơn giản cho Cài đặt Auto
  'auto.tabSimple': 'Đơn giản',
  'auto.tabAdvanced': 'Nâng cao',
  'auto.cond.my_sp_pct_gte': 'SP của tôi >= {value}%',
  'auto.simple.summaryTitle': 'Tóm tắt hành vi Auto',
  'auto.simple.customBanner':
    'Đang dùng chiến thuật tùy chỉnh (sửa ở tab Nâng cao). Chỉnh các mục bên dưới hoặc đặt lại sẽ ghi đè quy tắc tùy chỉnh.',
  'auto.simple.resetBtn': 'Đặt lại về Đơn giản',
  'auto.simple.presetTitle': 'Phong cách chiến đấu (Preset)',
  'auto.simple.preset.balanced': 'Cân bằng',
  'auto.simple.preset.aggressive': 'Tấn công mạnh',
  'auto.simple.preset.defensive': 'Phòng thủ',
  'auto.simple.preset.support_team': 'Hỗ trợ đồng đội',
  'auto.simple.preset.save_sp': 'Tiết kiệm SP',
  'auto.simple.targetLabel': '1. Mục tiêu ưu tiên',
  'auto.simple.targetHelp': 'Tàu địch nào Auto sẽ nhắm bắn và tung kỹ năng trước.',
  'auto.simple.target.weakest': 'Yếu nhất',
  'auto.simple.target.strongest': 'Mạnh nhất',
  'auto.simple.target.support_first': 'Hỗ trợ trước',
  'auto.simple.target.sniper_first': 'Bắn tỉa trước',
  'auto.simple.target.front_row': 'Hàng trước trước',
  'auto.simple.skillUsageLabel': '2. Cách dùng kỹ năng',
  'auto.simple.skillUsageHelp': 'Điều chỉnh mức độ tiêu thụ SP của Auto cho kỹ năng chủ động.',
  'auto.simple.skillUsage.always': 'Dùng ngay khi có thể',
  'auto.simple.skillUsage.save_sp_50': 'Chỉ dùng khi trên 50% SP',
  'auto.simple.skillUsage.needed_only': 'Chỉ dùng khi cần thiết',
  'auto.simple.lowHpLabel': '3. Khi HP của tôi dưới {pct}%',
  'auto.simple.lowHpHelp': 'Hành động sinh tồn khẩn cấp khi thân tàu nguy kịch.',
  'auto.simple.lowHp.defend': 'Phòng thủ',
  'auto.simple.lowHp.heal': 'Tự hồi phục nếu có',
  'auto.simple.lowHp.retreat': 'Tự rút lui',
  'auto.simple.lowHp.nothing': 'Không làm gì',
  'auto.simple.eliteLabel': '4. Kỹ năng Tinh Anh & Đặc Biệt',
  'auto.simple.eliteHelp': 'Quyết định khi nào tung kỹ năng giới hạn 1 lần/trận.',
  'auto.simple.elite.immediate': 'Dùng ngay lập tức',
  'auto.simple.elite.boss_only': 'Để dành cho Boss',
  'auto.simple.elite.off': 'Tắt (Chỉ dùng tay)',
  'auto.simple.priorityLabel': '5. Kỹ năng ưu tiên (Tối đa {max}, A > B > C ...)',
  'auto.simple.priorityHelp': 'Chạm vào kỹ năng đang gắn để xếp thứ tự Auto ưu tiên sử dụng.',
  'auto.simple.priorityEmpty': 'Chưa chọn kỹ năng ưu tiên (Auto sẽ đánh thường + xử lý sinh tồn).',
  'auto.simple.noEquippedSkills': 'Hãy gắn kỹ năng chủ động ở tab Kỹ năng để chọn ưu tiên.',
  'auto.simple.generatedCount': 'Tạo tự động {count} quy tắc đang chạy',
  'auto.simple.lidarLabel': 'Tự quét Lidar',
  'auto.simple.lidarModeSmart': 'Thông minh',
  'auto.simple.lidarModeFixed': 'Theo %',
  'auto.simple.lidarMinSpLabel': 'khi SP ≥ %',
  'auto.simple.fluxLabel': 'Truyền năng lượng tự động',
  'auto.simple.fluxModeSmart': 'Thông minh',
  'auto.simple.fluxModeFixed': 'Theo %',
  'auto.simple.fluxSmartDesc': 'Giữ SP để hồi máu/khiên/hồi sinh, khi đang thua thì chỉ giữ 15%.',
  'auto.simple.fluxAllySpLabel': 'Chỉ truyền khi đồng minh dưới',
  'auto.simple.fluxKeepSelfPrefix': 'Giữ lại ít nhất',
  'auto.simple.fluxKeepSelfSuffix': '% SP của mình',
  'auto.simple.suppliesLabel': 'Tự dùng vật tư',
  'auto.simple.suppliesHpLabel': 'HP dưới',
  'auto.simple.suppliesShieldLabel': 'Khiên dưới',
  'auto.simple.suppliesSpLabel': 'SP dưới',
  'auto.simple.suppliesHelp':
    'Chỉ dùng vật tư trong Túi vật tư. Thiết bị quét không tự dùng.',

  // Admin CP Cuồng nộ chống kéo dài
  'admin.softEnrage': 'Cuồng nộ chống kéo dài (3 pha)',
  'admin.softEnrageDesc':
    'Áp dụng cho cả 2 phe theo từng tầng: Cuồng nộ (-DEF), Frenzy (+ST), Berserker (+Crit)',
  'admin.enragePreviewRound': 'Vòng xem thử',
  'admin.enrageReset': 'Mặc định',
  'admin.enragePhaseRage': 'Pha 1: Cuồng nộ',
  'admin.enragePhaseFrenzy': 'Pha 2: Frenzy',
  'admin.enragePhaseBerserker': 'Pha 3: Berserker',
  'admin.enrageStartRound': 'Vòng bắt đầu (>= 1)',
  'admin.enrageEveryRounds': 'Chu kỳ tăng tầng (vòng)',
  'admin.enrageMaxStacks': 'Tầng tối đa (1–1000)',
  'admin.enrageRageValue': 'Giảm thủ / tầng (%)',
  'admin.enrageFrenzyValue': 'Tăng sát thương / tầng (%)',
  'admin.enrageBerserkerCritRate': 'Tỉ lệ crit / tầng (%)',
  'admin.enrageBerserkerCritDmg': 'Sát thương crit / tầng (%)',
  'admin.enrageExStart': 'Kích hoạt tầng 1 tại vòng {start}',
  'admin.enrageExEvery': 'Tầng 2 tại vòng {next}; mỗi +{every} vòng +1 tầng',
  'admin.enrageExMax': 'Đạt tối đa {max} tầng tại vòng {round}',
  'admin.enrageExRageVal': '5 tầng = -{at5}% thủ (tối đa -{atMax}%)',
  'admin.enrageExFrenzyVal': '5 tầng = +{at5}% ST (tối đa +{atMax}%)',
  'admin.enrageExCritRate': '5 tầng = +{at5}% tỉ lệ crit (tối đa +{atMax}%)',
  'admin.enrageExCritDmg': '5 tầng = +{at5}% ST crit (tối đa +{atMax}%)',
  'admin.enrageBerserkerOverflowRatio': 'Tỉ lệ đổi crit thừa -> sát thương crit',
  'admin.enrageExOverflowRatio':
    '130% crit -> 30% thừa x {ratio} = +{extra}% sát thương crit',
  'enrage.detailTitle': 'Cuồng nộ chống kéo dài',
  'enrage.nextStackAt': 'Tầng kế tiếp tại vòng {round}',
  'enrage.maxReached': 'Đã đạt tầng tối đa',

  // Bổ sung Bản đồ (Căn cứ, Đồn trú, NPC, Hư hại/Sửa chữa, Đếm ngược tấn công, Chú giải)
  'sector.aegis_relay.name': 'Trạm Tiếp Sóng Aegis',
  'sector.aegis_relay.region': 'Khu vực 01',
  'sector.aegis_relay.desc':
    'Trạm tiếp sóng tiền phương của phe ta, điều phối hậu cần phi đội, thuê phi công đánh thuê và bảo trì thân tàu.',
  'sector.veridian_colony.name': 'Thuộc Địa Khai Khoáng Veridian',
  'sector.veridian_colony.region': 'Khu vực 06',
  'sector.veridian_colony.desc':
    'Thuộc địa dân sự 4v4 giàu khoáng sản. Chiếm lại và sửa chữa cảng sẽ mang về nguồn thu Credits lớn hàng tháng.',
  'sector.vanguard_shipyard.name': 'Xưởng Đóng Tàu Vanguard',
  'sector.vanguard_shipyard.region': 'Khu vực 11',
  'sector.vanguard_shipyard.desc':
    'Xưởng đóng tàu quỹ đạo hạng nặng 6v6 chế tạo chiến hạm. Mở khóa phi công thuê tinh nhuệ khi đi vào hoạt động.',
  'map.monthBadge': 'Tháng {month}',
  'map.advanceMonth': 'Qua tháng (+1 tháng)',
  'map.advanceMonthShort': 'Qua tháng',
  'map.deployShort': 'Xuất kích',
  'map.monthlyTotal': 'Thu nhập: +{cr} CR · +{wp} WP / tháng',
  'map.monthlyTotalShort': '+{cr} CR · +{wp} WP/th',
  'map.infoBtnAria': 'Thông tin bản đồ',
  'map.baseType.outpost': 'Tiền đồn (4v4)',
  'map.baseType.colony': 'Thuộc địa (4v4)',
  'map.baseType.relay': 'Trạm tiếp sóng (4v4)',
  'map.baseType.fortress': 'Pháo đài (6v6)',
  'map.baseType.shipyard': 'Xưởng tàu (6v6)',
  'map.baseType.capital': 'Thủ phủ (8v8 + Boss)',
  'map.baseType.logistics_hub': 'Trung tâm logistics (6v6)',
  'map.baseType.transit_station': 'Trạm trung chuyển (4v4)',
  'map.baseType.mining_station': 'Trạm khai khoáng (4v4)',
  'map.baseType.research_station': 'Trạm nghiên cứu (4v4)',
  'map.baseType.habitat_station': 'Trạm dân cư (4v4)',
  'map.baseType.hightech_station': 'Trạm công nghệ cao (6v6)',
  'map.baseType.trade_station': 'Trạm thương mại (4v4)',
  'map.baseType.gate_station': 'Cổng không gian (6v6)',
  'map.baseType.fire_platform': 'Trạm hỏa lực (6v6)',
  'map.baseType.medical_station': 'Trạm quân y (4v4)',
  'map.baseTypeDesc.outpost':
    'Tiền đồn canh gác vòng ngoài, phát hiện sớm các đợt xâm nhập và giữ nhịp tuần tra biên giới.',
  'map.baseTypeDesc.colony':
    'Thuộc địa dân sự với khu dân cư và hạ tầng sản xuất ổn định, cần lực lượng bảo vệ thường trực.',
  'map.baseTypeDesc.relay':
    'Trạm tiếp sóng duy trì liên lạc chiến thuật và mở rộng tầm quét radar trên toàn tuyến.',
  'map.baseTypeDesc.fortress':
    'Pháo đài kiên cố bảo vệ nút giao trọng yếu, sở hữu hệ thống phòng thủ và hỏa lực dày đặc.',
  'map.baseTypeDesc.shipyard':
    'Xưởng đóng và sửa chữa cơ giáp, cung cấp năng lực bảo dưỡng trực tiếp cho chiến dịch dài ngày.',
  'map.baseTypeDesc.capital':
    'Thủ phủ đầu não điều phối hậu cần, chính sách và lực lượng chủ lực của toàn khu vực.',
  'map.baseTypeDesc.logistics_hub':
    'Trung tâm hậu cần tập kết vật tư, đạn dược và điều phối tiếp vận giữa các căn cứ lân cận.',
  'map.baseTypeDesc.transit_station':
    'Trạm trung chuyển giúp rút ngắn hành trình cơ động và tiếp nhiên liệu cho các phi đội đi qua.',
  'map.baseTypeDesc.mining_station':
    'Trạm khai khoáng khai thác quặng hiếm từ vành đai thiên thạch để nuôi công nghiệp quốc phòng.',
  'map.baseTypeDesc.research_station':
    'Trạm nghiên cứu phát triển công nghệ cơ giáp, cảm biến và cải tiến trang bị chiến đấu.',
  'map.baseTypeDesc.habitat_station':
    'Trạm dân cư trên quỹ đạo cung cấp nhân lực dự bị và nơi trú ẩn an toàn cho hậu phương.',
  'map.baseTypeDesc.hightech_station':
    'Trạm công nghệ cao chế tạo linh kiện chính xác và lõi điều khiển cho các tổ hợp tác chiến.',
  'map.baseTypeDesc.trade_station':
    'Trạm thương mại kết nối tuyến giao thương và tạo nguồn thu tín dụng ổn định cho căn cứ.',
  'map.baseTypeDesc.gate_station':
    'Cổng không gian mở hành lang nhảy bước tầm xa, giữ vai trò cửa ngõ chiến lược giữa các khu vực.',
  'map.baseTypeDesc.fire_platform':
    'Trạm hỏa lực đặt pháo phòng không và tên lửa đánh chặn nhằm khống chế tuyến tiếp cận.',
  'map.baseTypeDesc.medical_station':
    'Trạm quân y tiếp nhận phi công bị thương và hỗ trợ phục hồi thể trạng sau giao tranh.',
  'map.faction.allied': 'Phe ta',
  'map.faction.hostile': 'Phe địch',
  'map.faction.neutral': 'Trung lập',
  'map.status.operational': 'Hoạt động',
  'map.status.damaged': 'Hư hại',
  'map.status.repairing': 'Đang sửa ({months} tháng)',
  'map.underAttack': 'Đang bị tấn công ({months} tháng)',
  'map.raidNoticeDamaged':
    'Địch tập kích {sector}: Shield {shieldBefore} -> {shieldAfter}, HP {hpBefore} -> {hpAfter}',
  'map.raidNoticeFlipped': 'Địch đã chiếm lại {sector} sau đợt tập kích!',
  'map.raidNoticeCapitalHeld':
    'Thủ phủ {sector} bị tập kích và trụ vững ở 1 HP!',
  'map.legendTitle': 'Chú giải bản đồ',
  'map.legendRound': 'Tròn: Tiền đồn / Thuộc địa / Tiếp sóng (4v4)',
  'map.legendSquare': 'Vuông: Pháo đài / Xưởng tàu (6v6) · Thủ phủ (8v8)',
  'map.legendIncoming': 'Tuyến chấm động: Địch đang tiến đánh',
  'map.legendContested': 'Giao tranh',
  'map.legendLocked': 'Chưa tiếp giáp',
  'map.legendPirates': 'Cướp biển',
  'map.pirateBadgeTitle': 'Cướp biển {size}v{size} · còn {months} tháng',
  'map.nodeChipContested': 'Giao tranh',
  'map.statusBadge.pirate': 'Cướp biển',
  'map.statusBadge.contested': 'Giao tranh',
  'map.statusBadge.underAttack': 'Tập kích',
  'map.statusBadge.notAdjacent': 'Chưa tiếp giáp',
  'map.garrisonTitle': 'Hạm đội đồn trú (Garrison)',
  'map.baseForcesTitle': 'Lực lượng căn cứ',
  'map.baseForces.enemyExact': '{n} GEAR (theo tình báo)',
  'map.baseForces.enemyApprox': '~{n} GEAR (theo tình báo)',
  'map.baseForces.enemyUnknown': 'Địch ? (theo tình báo)',
  'map.incomeTitle': 'Thu nhập hàng tháng & Trạng thái',
  'map.incomeZeroDamaged': '0 CR / 0 WP — Căn cứ đang hư hại, cần sửa chữa.',
  'map.incomeZeroHostile': 'Chiếm căn cứ này để nhận thu nhập hàng tháng.',
  'map.repairBtn': 'Sửa căn cứ ({cost} CR · {months} tháng)',
  'map.repairInProgress': 'Đang tiến hành sửa chữa — còn {months} tháng.',
  'map.servicesTitle': 'NPC cư trú & Dịch vụ căn cứ',
  'map.servicesLockedDamaged':
    'Mọi dịch vụ tạm ngưng khi căn cứ đang Hư hại hoặc Đang sửa.',
  'map.servicesLockedHostile':
    'Chiếm và sửa chữa căn cứ để mở khóa các NPC dịch vụ.',
  'map.npc.quartermaster': 'Quân nhu trưởng',
  'map.npc.quartermasterDesc': 'Mở Chợ trang bị & giao dịch vật phẩm',
  'map.npc.quartermasterBtn': 'Mở Chợ',
  'map.npc.mission_officer': 'Sĩ quan nhiệm vụ',
  'map.npc.mission_officerDesc': 'Giao nhiệm vụ thưởng thêm Credits & WP',
  'map.npc.mission_officerBtn': 'Nhận nhiệm vụ',
  'map.npc.pilot_for_hire': 'Phi công đánh thuê',
  'map.npc.pilot_for_hireDesc': 'Cử thêm +1 phi công phụ cho trận kế tiếp',
  'map.npc.pilot_for_hireBtn': 'Thuê ({cost} CR)',
  'map.npc.engineer': 'Kỹ sư căn cứ',
  'map.npc.engineerDesc': 'Quá tải +25% Giáp khởi đầu cho trận kế tiếp',
  'map.npc.engineerBtn': 'Quá tải ({cost} CR)',
  'map.activeBuffWingman': 'Phi công thuê sẵn sàng: {callsign}',
  'map.activeBuffShield': 'Quá tải Giáp kỹ sư (+25%) sẵn sàng',
  'map.activeMissionBanner': 'Nhiệm vụ thưởng: Thắng tại {sector} (+{cr} CR, +{wp} WP)',
  'map.defendBtn': 'Phòng thủ căn cứ ({size}v{size})',
  'map.assaultBtn': 'Tấn công căn cứ ({size}v{size})',
  'map.patrolBtn': 'Xuất kích tuần tra ({size}v{size})',
  'map.forcePairSummary': 'Ta {ally} · Địch {enemy}',
  'map.defendBtnForces': 'Phòng thủ căn cứ (Ta {ally} · Địch {enemy})',
  'map.assaultBtnForces': 'Tấn công căn cứ (Ta {ally} · Địch {enemy})',
  'map.patrolBtnForces': 'Xuất kích tuần tra (Ta {ally} · Địch {enemy})',
  'map.briefingOptionsTitle': 'Trận có thể đánh',
  'map.optionLabel.assault': 'Tấn công {size}v{size}',
  'map.optionLabel.defend': 'Phòng thủ {size}v{size}',
  'map.optionLabel.patrol': 'Tuần tra {size}v{size}',
  'map.optionLabel.event': 'Sự kiện {size}v{size}',
  'map.optionLabelForces.assault': 'Tấn công (Ta {ally} · Địch {enemy})',
  'map.optionLabelForces.defend': 'Phòng thủ (Ta {ally} · Địch {enemy})',
  'map.optionLabelForces.patrol': 'Tuần tra (Ta {ally} · Địch {enemy})',
  'map.optionLabelForces.event': 'Sự kiện (Ta {ally} · Địch {enemy})',
  'map.optionLabelForces.mission': 'Nhiệm vụ (Ta {ally} · Địch {enemy})',
  'map.enemyUnknownLabel': 'Địch ?',
  'map.battle.pirates': 'Truy quét cướp biển',
  'map.briefingReason.notFrontline':
    'Chưa tiếp giáp lãnh thổ ta — chiếm một căn cứ kề bên trước',
  'map.briefingReason.rearBase':
    'Căn cứ hậu phương — không có giao tranh trực tiếp',
  'map.briefingReason.hidden':
    'Chưa phát hiện — chiếm căn cứ lân cận để mở tuyến',
  'map.siege.blockTitle': 'Căn cứ',
  'map.siege.shieldLabel': 'Shield căn cứ',
  'map.siege.hpLabel': 'HP chiếm giữ',
  'map.siege.label.ally_held': 'Phe ta chiếm',
  'map.siege.label.contested': 'Đang giao tranh',
  'map.siege.label.recovering': 'Đang hồi phục',
  'map.siege.label.enemy_held': 'Phe địch chiếm',
  'map.siege.label.neutral': 'Trung lập',
  'map.siege.winsRemaining': 'Cần thêm ~{wins} trận thắng để chiếm',
  'map.siege.repairHpBtn': 'Sửa HP +{amount} · {cost} CR',
  'map.siege.repairShieldBtn': 'Sửa Shield +{amount} · {cost} CR',
  'map.siege.repairedHpMsg': 'Đã sửa HP +{amount}, -{cost} CR',
  'map.siege.repairedShieldMsg': 'Đã sửa Shield +{amount}, -{cost} CR',
  'map.siege.reason.full': 'Đã đầy',
  'map.siege.reason.cooldown': 'Chờ {months} tháng',
  'map.siege.reason.no_credits': 'Thiếu credit',
  'map.siege.reason.busy': 'Đang bận',
  'map.siege.reason.not_allied': 'Không phải phe ta',
  'map.siege.listPct': 'S {shieldPct}% · H {hpPct}%',
  'map.siege.barsAria': 'Shield {shieldPct}% · HP {hpPct}%',
  'map.baseList.title': 'Căn cứ đã mở {open}/{total}',
  'map.baseList.expandAll': 'Mở hết',
  'map.baseList.collapseAll': 'Thu hết',
  'map.baseList.capitalTitle': 'Thủ đô: {name}',
  'map.baseList.directFromCapital': 'Thủ đô kết nối trực tiếp với {n} căn cứ',
  'map.baseList.hopsFromCapital': 'Cách thủ đô {hop} chặng · {n} căn cứ',
  'map.baseList.groupOther': 'Tuyến khác · {n} căn cứ',
  'map.baseList.underAttackChip': '{count} đang bị tấn công',
  'map.baseList.linkedWith': 'nối với: {names}',

  // Sửa lỗi màn hình chiến đấu: Biểu đồ trống, Nhật ký bám đáy, Cuồng nộ gọn, Error Boundaries
  'stats.noData': 'Chưa có dữ liệu',
  'battle.jumpToLatest': 'Xuống mới nhất',
  'queue.enrageChipTooltip': 'Cuồng nộ: địch gây +{pct}% sát thương',
  'error.title': 'Đã xảy ra sự cố hiển thị',
  'error.panelTitle': 'Lỗi hiển thị bảng',
  'error.description':
    'Đã xảy ra lỗi không mong muốn trong bảng này. Trạng thái trận đấu vẫn được bảo toàn.',
  'error.globalDescription':
    'Đã xảy ra lỗi khiến giao diện tạm gián đoạn. Chỉ huy có thể tải lại hoặc sao chép chi tiết lỗi.',
  'error.closeBtn': 'Đóng',
  'error.reloadBattleBtn': 'Tải lại trận',
  'error.reloadAppBtn': 'Tải lại ứng dụng',
  'error.copyErrorBtn': 'Sao chép lỗi',
  'error.copiedBtn': 'Đã sao chép',

  // Kho đồ chung (Inventory UI) & Vật phẩm tiêu hao
  'inv.searchPlaceholder': 'Tìm trang bị theo tên...',
  'inv.tabAll': 'Tất cả',
  'inv.tabConsumables': 'Tiêu hao',
  'inv.tabSupplies': 'Vật tư',
  'inv.tabChests': 'Rương',
  'inv.tabCardsVouchers': 'Thẻ và voucher',
  'inv.filtersBtn': 'Bộ lọc',
  'inv.filtersReset': 'Xóa bộ lọc',
  'inv.filterRarity': 'Độ hiếm',
  'inv.filterTier': 'Bậc (Tier)',
  'inv.filterLevelRange': 'Cấp yêu cầu',
  'inv.filterQualityRange': 'Chất lượng roll (%)',
  'inv.filterUsability': 'Khả năng dùng',
  'inv.usability.all': 'Tất cả vật phẩm',
  'inv.usability.selected_gear': 'Gear đang chọn dùng được',
  'inv.usability.any_gear': 'Bất kỳ Gear nào sở hữu dùng được',
  'inv.onlyUpgrades': 'Chỉ món mạnh hơn đang mặc',
  'inv.lockedOnly': 'Chỉ món đã khóa',
  'inv.newOnly': 'Chỉ món mới',
  'inv.pinEquippedFirst': 'Ghim đang trang bị lên đầu',
  'inv.sortLabel': 'Sắp xếp',
  'inv.sort.newest': 'Mới nhất',
  'inv.sort.level': 'Cấp yêu cầu',
  'inv.sort.rarity': 'Độ hiếm',
  'inv.sort.tier': 'Bậc (Tier)',
  'inv.sort.rollQuality': 'Chất lượng roll',
  'inv.sort.sellValue': 'Giá bán',
  'inv.sort.powerScore': 'Điểm sức mạnh',
  'inv.sort.name': 'Tên A–Z',
  'inv.sortAsc': 'Tăng dần',
  'inv.sortDesc': 'Giảm dần',
  'inv.multiSelect': 'Chọn nhiều',
  'inv.multiSelectDone': 'Xong',
  'inv.selectedCount': 'Đã chọn {count}',
  'inv.selectAllVisible': 'Chọn tất cả',
  'inv.clearSelection': 'Bỏ chọn',
  'inv.bulkSell': 'Bán ({count})',
  'inv.bulkLock': 'Khóa',
  'inv.bulkUnlock': 'Mở khóa',
  'inv.bulkSoldFeedback': 'Đã bán {count} món (+{credits} CR).',
  'inv.ribbonEquipped': 'ĐANG TRANG BỊ',
  'inv.ribbonOnGear': 'Trên {gear}',
  'inv.badgeNew': 'MỚI',
  'inv.badgeUpgrade': 'Mạnh hơn đồ đang mặc trên {gear}',
  'inv.badgeLocked': 'Đã khóa bảo vệ (không thể bán)',
  'inv.badgeFavorited': 'Yêu thích (bỏ qua khi Bán nhanh)',
  'inv.badgeUnusable': 'Không dùng được cho {gear}',
  'inv.lockBtn': 'Khóa bảo vệ',
  'inv.unlockBtn': 'Mở khóa',
  'inv.favoriteBtn': 'Yêu thích',
  'inv.unfavoriteBtn': 'Bỏ yêu thích',
  'inv.sellForBtn': 'Bán (+{credits} CR)',
  'inv.sellConfirmRare': 'Xác nhận bán đồ {rarity} (+{credits} CR)',
  'inv.bulkSellConfirmRare': 'Xác nhận bán {count} món (có {rarity}+)',
  'inv.sellDisabledLocked': 'Mở khóa trước khi bán',
  'inv.sellDisabledEquipped': 'Tháo trang bị trước khi bán',
  'inv.powerScoreShort': 'LC {score}',
  'inv.legendBtn': 'Chú giải',
  'inv.legendTitle': 'Chú giải biểu tượng & khung',
  'inv.legendEquipped': 'Viền sáng + dải góc: Đang trang bị trên Gear',
  'inv.legendSelected': 'Khung vàng: Vật phẩm đang chọn xem',
  'inv.legendUpgrade': 'Mũi tên xanh lên: Sức mạnh cao hơn đồ đang mặc',
  'inv.legendNew': 'Chấm xanh sáng: Vật phẩm mới nhận',
  'inv.legendLocked': 'Ổ khóa: Đã khóa bảo vệ (không thể bán)',
  'inv.legendFavorite': 'Ngôi sao: Yêu thích (không bị Bán nhanh)',
  'inv.legendUnusable': 'Nền xám sọc chéo: Chưa đủ cấp hoặc sai hệ Gear',
  'inv.showingCount': 'Hiển thị {shown} / {total} vật phẩm',
  'inv.noMatch': 'Không có vật phẩm khớp tìm kiếm và bộ lọc.',
  'inv.enchantBonusReady': 'Đá cường hóa sẵn sàng: +{pct}% tỉ lệ cho lần tới',
  'inv.enchantBonusTag': 'Đá +{pct}%',
  'inv.expBoostActive': 'Tăng EXP đang bật: +50% EXP (còn {battles} trận)',
  'inv.expBoostTag': 'EXP ×{battles}',
  'inv.consumablesEmpty': 'Chưa có vật phẩm tiêu hao. Hãy mua Rương, Đá cường hóa, Vé tẩy điểm hoặc Tăng EXP ở Chợ Điểm Chiến Công.',
  'inv.suppliesEmpty': 'Chưa có vật tư nào.',
  'inv.chestsEmpty': 'Chưa có rương nào.',
  'inv.supplyGroupHp': 'Bộ sửa chữa',
  'inv.supplyGroupSp': 'Pin năng lượng (SP)',
  'inv.supplyGroupShield': 'Khiên',
  'inv.supplyGroupOther': 'Khác',
  'inv.consumableUseBtn': 'Sử dụng',
  'inv.consumableOpenBtn': 'Mở Rương',
  'inv.consumableOpenItemBtn': 'Mở',
  'inv.consumableQty': 'x{qty}',
  'inv.consumableOpenedFeedback': 'Đã mở rương và nhận được {item}!',
  'inv.consumableSupplyCrateFeedback': 'Nhận: {items}',
  'inv.consumableSupplyCrateLostPart': ' (đầy kho, mất: {lostItems})',
  'inv.consumableSupplyCrateEmpty': 'Hòm vật tư trống hoặc không có vật tư phù hợp.',
  'inv.consumableSkillChestAllOwned': 'Chỉ huy đã sở hữu mọi thẻ loại này.',
  'inv.consumableSkillChestFeedback': 'Nhận thẻ: {skill} ({kind})',
  'inv.consumableSkillChestKindActive': 'Chủ động',
  'inv.consumableSkillChestKindPassive': 'Bị động',
  'inv.consumableEnchantFeedback': 'Đã kích hoạt Đá cường hóa (+{pct}% tỉ lệ thành công lần tới).',
  'inv.consumableRespecFeedback': 'Đã hoàn trả toàn bộ điểm chỉ số cho {gear}.',
  'inv.consumableExpFeedback': 'Đã kích hoạt Tăng EXP (+50% EXP trong {battles} trận tới).',
  'inv.consumableUseFailed': 'Không thể sử dụng vật phẩm lúc này.',
  'inv.supplyAddToBagBtn': 'Đưa vào Túi vật tư',
  'inv.supplyAddBagShort': '+ Túi',
  'inv.supplyInBagLabel': 'Đã trong Túi',
  'inv.supplySellOneBtn': 'Bán',
  'bag.collapseAll': 'Thu tất cả',
  'bag.expandAll': 'Mở tất cả',
  'inv.supplyBagFullNotice': 'Túi vật tư đã đầy ({max} ô).',
  'inv.supplyBagDuplicateFamilyNotice': 'Túi vật tư đã có vật tư cùng loại.',
  'inv.supplyAddedToBagNotice': 'Đã đưa {name} vào Túi vật tư.',
  'consumable.equipment_crate.name': 'Rương {slot} ({rarity}+)',
  'consumable.equipment_crate.desc': 'Mở ra trang bị ngẫu nhiên cho ô {slot} từ độ hiếm {rarity} trở lên theo cấp Gear.',
  'consumable.supply_crate.name': 'Hòm vật tư',
  'consumable.supply_crate.desc': 'Mở để nhận vật tư ngẫu nhiên.',
  'consumable.enchant_stone.name': 'Đá Cường Hóa (+{pct}%)',
  'consumable.enchant_stone.desc': 'Tăng +{pct}% tỉ lệ thành công cho lần cường hóa trang bị tiếp theo.',
  'consumable.respec_token.name': 'Vé Tẩy Điểm',
  'consumable.respec_token.desc': 'Đặt lại toàn bộ điểm chỉ số đã cộng cho Gear đang chọn.',
  'consumable.exp_boost.name': 'Tăng EXP (+50%)',
  'consumable.exp_boost.desc': 'Tăng +50% EXP nhận được trong {battles} trận chiến tiếp theo.',
  'consumable.battle_supply.name': 'Vật tư chiến đấu',
  'consumable.battle_supply.desc': 'Vật tư tiêu hao dùng trong giao tranh theo Túi vật tư.',
  'consumable.buff_card.name': 'Thẻ buff',
  'consumable.buff_card.desc': 'Thẻ cường hóa chiến đấu hoặc tăng EXP tạm thời trong nhiều trận.',
  'consumable.skill_chest_active.name': 'Hòm thẻ kỹ năng chủ động',
  'consumable.skill_chest_active.desc': 'Mở để nhận ngẫu nhiên một thẻ kỹ năng chủ động chưa sở hữu.',
  'consumable.skill_chest_passive.name': 'Hòm thẻ kỹ năng bị động',
  'consumable.skill_chest_passive.desc': 'Mở để nhận ngẫu nhiên một thẻ kỹ năng bị động chưa sở hữu.',
  'consumable.mystery_box.name': 'Hòm bí ẩn',
  'consumable.mystery_box.desc': 'Mở để nhận phần thưởng ngẫu nhiên theo phẩm chất và nội dung hòm.',
  'mysteryBox.nanoNotImplemented': 'Vật liệu nano chưa có trong game',
  'mysteryBox.openBusy': 'Không thể mở hòm khi đang giao tranh hoặc tự động lặp.',
  'mysteryBox.openDisabled': 'Hòm bí ẩn đang tắt hoặc đã bị khóa.',
  'mysteryBox.openNotFound': 'Không tìm thấy hòm bí ẩn.',
  'mysteryBox.meritCardName': 'Thẻ chiến công {value} WP',
  'supply.sup_hp_t1.name': 'Bộ sửa chữa T1',
  'supply.sup_hp_t2.name': 'Bộ sửa chữa T2',
  'supply.sup_hp_t3.name': 'Bộ sửa chữa T3',
  'supply.sup_hp_t4.name': 'Bộ sửa chữa T4',
  'supply.sup_hp_t5.name': 'Bộ sửa chữa T5',
  'supply.sup_shield_t1.name': 'Bộ nạp khiên T1',
  'supply.sup_shield_t2.name': 'Bộ nạp khiên T2',
  'supply.sup_shield_t3.name': 'Bộ nạp khiên T3',
  'supply.sup_shield_t4.name': 'Bộ nạp khiên T4',
  'supply.sup_shield_t5.name': 'Bộ nạp khiên T5',
  'supply.sup_sp_t1.name': 'Pin SP T1',
  'supply.sup_sp_t2.name': 'Pin SP T2',
  'supply.sup_sp_t3.name': 'Pin SP T3',
  'supply.sup_sp_t4.name': 'Pin SP T4',
  'supply.sup_sp_t5.name': 'Pin SP T5',
  'supply.sup_scan_t1.name': 'Thiết bị quét',
  'supply.sup_cooldown_t1.name': 'Bộ làm nguội T1',
  'supply.sup_cooldown_t2.name': 'Bộ làm nguội T2',
  'supply.sup_cooldown_t3.name': 'Bộ làm nguội T3',
  'supply.sup_cooldown_t4.name': 'Bộ làm nguội T4',
  'supply.sup_cooldown_t5.name': 'Bộ làm nguội T5',
  'supply.sup_cleanse_t1.name': 'Bộ thanh lọc T1',
  'supply.sup_cleanse_t2.name': 'Bộ thanh lọc T2',
  'supply.sup_cleanse_t3.name': 'Bộ thanh lọc T3',
  'supply.sup_cleanse_t4.name': 'Bộ thanh lọc T4',
  'supply.sup_cleanse_t5.name': 'Bộ thanh lọc T5',
  'supply.sup_flare_t1.name': 'Pháo sáng nhiễu T1',
  'supply.sup_flare_t2.name': 'Pháo sáng nhiễu T2',
  'supply.sup_flare_t3.name': 'Pháo sáng nhiễu T3',
  'supply.sup_flare_t4.name': 'Pháo sáng nhiễu T4',
  'supply.sup_flare_t5.name': 'Pháo sáng nhiễu T5',
  'supply.sup_haste_t1.name': 'Bộ tăng tốc T1',
  'supply.sup_haste_t2.name': 'Bộ tăng tốc T2',
  'supply.sup_haste_t3.name': 'Bộ tăng tốc T3',
  'supply.sup_haste_t4.name': 'Bộ tăng tốc T4',
  'supply.sup_haste_t5.name': 'Bộ tăng tốc T5',
  'supply.sup_atk_t1.name': 'Bộ khuếch đại hỏa lực T1',
  'supply.sup_atk_t2.name': 'Bộ khuếch đại hỏa lực T2',
  'supply.sup_atk_t3.name': 'Bộ khuếch đại hỏa lực T3',
  'supply.sup_atk_t4.name': 'Bộ khuếch đại hỏa lực T4',
  'supply.sup_atk_t5.name': 'Bộ khuếch đại hỏa lực T5',
  'supply.sup_def_t1.name': 'Tấm giáp phụ trợ T1',
  'supply.sup_def_t2.name': 'Tấm giáp phụ trợ T2',
  'supply.sup_def_t3.name': 'Tấm giáp phụ trợ T3',
  'supply.sup_def_t4.name': 'Tấm giáp phụ trợ T4',
  'supply.sup_def_t5.name': 'Tấm giáp phụ trợ T5',
  'supply.sup_crit_t1.name': 'Bộ ngắm chí mạng T1',
  'supply.sup_crit_t2.name': 'Bộ ngắm chí mạng T2',
  'supply.sup_crit_t3.name': 'Bộ ngắm chí mạng T3',
  'supply.sup_crit_t4.name': 'Bộ ngắm chí mạng T4',
  'supply.sup_crit_t5.name': 'Bộ ngắm chí mạng T5',
  'supply.reason.no_stock': 'Hết vật tư',
  'supply.reason.cooldown': 'Hồi {n} lượt',
  'supply.reason.battle_limit': 'Đã dùng {n}/{max}',
  'supply.reason.turn_limit': 'Giới hạn lượt ({n}/{max})',
  'supply.reason.hp_full': 'HP đã đầy',
  'supply.reason.shield_full': 'Khiên đã đầy',
  'supply.reason.sp_full': 'SP đã đầy',
  'supply.reason.shield_broken': 'Khiên bị phá',
  'supply.reason.no_cooldowns': 'Không có kỹ năng hồi',
  'supply.reason.no_debuffs': 'Không có hiệu ứng xấu',
  'supply.reason.not_your_turn': 'Chưa tới lượt',
  'extender.reason.socket_locked': 'Ô chưa mở khóa',
  'extender.reason.level_too_low': 'GEAR chưa đủ cấp',
  'extender.reason.not_module': 'Không phải mô-đun hợp lệ',
  'extender.reason.in_other_gear': 'Mô-đun đã lắp ở vị trí khác',
  'extender.reason.same_effect': 'Trùng hiệu ứng với ô #{socket}',
  'extender.reason.skill_limit': 'Đạt giới hạn mô-đun kỹ năng',
  'extender.reason.locked': 'Không đổi được khi đang đánh',
  'module.socketListTitle': 'Gắn vào khe',
  'module.socketLabel': 'Khe {n}',
  'module.unlockAtLevel': 'Mở ở Lv {level}',
  'module.emptySocket': 'Trống',
  'module.equipBtn': 'Gắn',
  'module.equippedHere': 'Đang gắn',
  'module.unequipBtn': 'Gỡ',
  'module.socketsHeading': 'Khe mô-đun',
  'module.pickerTitle': 'Chọn mô-đun — Khe {n}',
  'module.pickerEmpty': 'Không có mô-đun khả dụng trong Hòm đồ hoặc Kho chứa.',
  'module.inWarehouseTag': 'Kho chứa',
  'supply.bagTitle': 'Túi vật tư',
  'supply.pickerTitle': 'Chọn vật tư chiến đấu',
  'supply.clearSlot': 'Trống / Gỡ',
  'supply.alreadyEquipped': 'Đã mang',
  'supply.lockedHint': 'Không đổi được khi đang đánh',
  'supply.emptyOwned': 'Chưa có vật tư phù hợp trong túi',
  'supply.emptyOtherFamily': 'Không còn vật tư khác loại',
  'supply.effect.healHp': 'HP +{pct}%',
  'supply.effect.healHpFlat': 'HP +{val}',
  'supply.effect.restoreShield': 'Khiên +{pct}%',
  'supply.effect.restoreShieldFlat': 'Khiên +{val}',
  'supply.effect.restoreSp': 'SP +{pct}%',
  'supply.effect.restoreSpFlat': 'SP +{val}',
  'supply.effect.revealStealthFront': 'Quét tàng hình 2 hàng đầu ({count})',
  'supply.effect.resetCooldowns': 'Làm mới {count} hồi chiêu lâu nhất',
  'supply.effect.cleanseDebuffs': 'Thanh tẩy {count} hiệu ứng xấu ngẫu nhiên',
  'supply.effect.grantDodgeOne': 'Né +{val}% (1 vòng)',
  'supply.effect.grantDodge': 'Né +{val}% ({rounds} vòng)',
  'supply.effect.grantSpeedPctOne': 'Tốc độ +{val}% (1 vòng)',
  'supply.effect.grantSpeedPct': 'Tốc độ +{val}% ({rounds} vòng)',
  'supply.effect.grantAttackPctOne': 'Công +{val}% (1 vòng)',
  'supply.effect.grantAttackPct': 'Công +{val}% ({rounds} vòng)',
  'supply.effect.grantDefensePctOne': 'Thủ +{val}% (1 vòng)',
  'supply.effect.grantDefensePct': 'Thủ +{val}% ({rounds} vòng)',
  'supply.effect.grantCritPctOne': 'Chí mạng +{val} (1 vòng)',
  'supply.effect.grantCritPct': 'Chí mạng +{val} ({rounds} vòng)',
  'supply.perBattleLimit': '{n} lần/trận',
  'supply.sheetUsedTurn': 'Dùng {n}/{max} lượt này',
  'supply.useBtn': 'Dùng',
  'supply.usesCount': '{n}/{max} trận',
  'supply.emptySlotHint': 'Ô trống — chọn ở GEAR > Túi vật tư',
  'supply.emptyLoadout': 'Chưa mang vật tư',

  // Bán nhanh (Quick Sell)
  'qs.btn': 'Bán nhanh',
  'qs.title': 'Bán nhanh trang bị',
  'qs.subtitle': 'Các bộ lọc kết hợp bằng VÀ (AND). Đồ đang mặc, đã khóa và yêu thích luôn được bảo vệ.',
  'qs.presetsLabel': 'Mẫu nhanh',
  'qs.preset.sell_common': 'Bán đồ Thường',
  'qs.preset.sell_below_level': 'Dưới cấp của tôi',
  'qs.preset.sell_worse_than_equipped': 'Yếu hơn đồ đang mặc',
  'qs.filterMaxRarity': 'Độ hiếm tối đa',
  'qs.filterMaxTier': 'Bậc (Tier) tối đa',
  'qs.filterMaxReqLevel': 'Cấp yêu cầu tối đa',
  'qs.filterBelowEquippedLevel': 'Cấp yêu cầu thấp hơn đồ đang mặc cùng ô',
  'qs.filterMaxSellValue': 'Giá bán tối đa (CR)',
  'qs.filterMaxQuality': 'Chất lượng roll tối đa (%)',
  'qs.filterWorseThanEquipped': 'Yếu hơn đồ đang mặc cùng ô',
  'qs.worseScopeSelected': 'Gear đang chọn',
  'qs.worseScopeAny': 'Mọi Gear sở hữu',
  'qs.anyOption': 'Tắt',
  'qs.previewTitle': 'Xem trước ({count} món · +{credits} CR)',
  'qs.protectedNotice': 'Tự động bảo vệ: {equipped} đang mặc · {locked} đã khóa · {favorited} yêu thích',
  'qs.noFilterHint': 'Hãy bật ít nhất 1 bộ lọc ở trên để xem trước danh sách bán.',
  'qs.noMatchHint': 'Không có vật phẩm nào (chưa bảo vệ) khớp tất cả điều kiện.',
  'qs.confirmBtn': 'Bán {count} món (+{credits} CR)',
  'qs.confirmTitle': 'Xác nhận Bán nhanh',
  'qs.confirmPrompt': 'Bán {count} vật phẩm đã chọn để nhận +{credits} CR? Chỉ huy có 5 giây để hoàn tác.',
  'qs.confirmExecute': 'Xác nhận bán',
  'qs.cancelBtn': 'Hủy',
  'qs.undoToast': 'Đã bán nhanh {count} linh kiện (+{credits} CR).',
  'qs.undoBtn': 'Hoàn tác',
  'qs.undoneFeedback': 'Đã khôi phục {count} vật phẩm vừa bán.',

  // Chợ ngẫu nhiên & Chợ Điểm Chiến Công (WP)
  'shop.restockCountdown': 'Làm mới sau {n} trận hoặc sang tháng mới',
  'shop.shipyardBonusBadge': 'Xưởng tàu +{n} hàng',
  'shop.soldOut': 'ĐÃ BÁN',
  'shop.stockAvailable': 'Còn {avail}/{total} món',
  'shop.cargoCount': 'Hòm đồ: {count}/{max}',
  'shop.cargoFullTag': 'Hòm đồ đầy ({count}/{max})',
  'shop.cargoFullBtn': 'Hòm đồ đã đầy',
  'shop.cargoFullHint':
    'Hòm đồ đã đầy ({count}/{max}). Hãy bán bớt ở tab Bán từ Hòm đồ hoặc dọn đồ tại tab Gear trước khi mua thêm.',
  'shop.tabWpShort': 'WP ({count})',
  'shop.wpRotatingTitle': 'Ưu Đãi Điểm Chiến Công Luân Phiên',
  'shop.wpRotatingDesc': '3–10 rương & vật phẩm tiêu hao ngẫu nhiên. Tự làm mới sau trận, mỗi tháng hoặc dùng WP làm mới.',
  'shop.wpRefreshFreeBtn': 'Làm mới (miễn phí {left}/{free})',
  'shop.wpRefreshBtn': 'Làm mới ({cost} WP) · {used}/{max}',
  'shop.wpRefreshExhausted': 'Hết lượt ({max}/{max})',
  'shop.wpRefreshedMsg': 'Đã làm mới các ưu đãi luân phiên tại Chợ Điểm Chiến Công!',
  'shop.wpOpeningCardsTitle': 'Thẻ Mở Khóa Kỹ Năng Hệ',
  'shop.wpOpeningCardsEmpty': 'Hôm nay chưa có thẻ kỹ năng nào. Thẻ mới có thể xuất hiện sau mỗi trận.',
  'shop.skillChestsGroup': 'Hòm thẻ kỹ năng',
  'shop.skillChestBuyBtn': 'Mua',
  'shop.wpBoughtOfferFeedback': 'Đã mua {name} — mở Hòm đồ → Tiêu hao để dùng.',
  'shop.goToConsumables': 'Mở Kho Tiêu Hao →',
  'shop.buyOfferBtn': 'Mua ({cost} WP)',
  'shop.wpNoOffers': 'Hiện chưa có ưu đãi luân phiên nào.',

  // Bảng Quản Trị (Admin CP) & Chỉ báo
  'admin.btnLabel': 'ADMIN',
  'admin.cheatsActiveBadge': 'Đang bật Cheat',
  'admin.unlockedNotice': 'Đã mở khóa Bảng Admin CP!',
  'admin.tab.pilot': 'Phi công & Gear',
  'admin.tab.items': 'Vật phẩm',
  'admin.tab.shop': 'Cửa hàng',
  'admin.tab.skills': 'Kỹ năng',
  'admin.tab.battle': 'Chiến đấu',
  'admin.tab.display': 'Hiệu ứng & hiển thị',
  'admin.tab.campaign': 'Chiến dịch',
  'admin.tab.baselife': 'Căn cứ',
  'admin.tab.nation': 'Quốc gia',
  'admin.tab.formation': 'Đội hình',
  'admin.tab.system': 'Hệ thống',
  'admin.group.battle-rules': 'Luật trận',
  'admin.group.battle-resources': 'Tài nguyên trong trận',
  'admin.group.battle-rewards': 'Thưởng & phạt',
  'admin.group.battle-npc': 'NPC',
  'admin.group.skill-editor': 'Sửa kỹ năng',
  'admin.group.skill-slots': 'Ô & cấp bậc kỹ năng',
  'admin.group.shop-goods': 'Hàng & giá',
  'admin.group.shop-supply': 'Vật tư',
  'admin.group.shop-cards': 'Thẻ & voucher',
  'admin.group.world': 'Thế giới',
  'admin.group.world-bases': 'Căn cứ & giao tranh',
  'admin.group.baselife-switches': 'Công tắc & cập nhật',
  'admin.group.baselife-tiers': 'Cấp căn cứ',
  'admin.group.baselife-population': 'Dân cư',
  'admin.group.baselife-security': 'An ninh & giao tranh',
  'admin.group.baselife-garrison': 'Quân & chi viện',
  'admin.group.baselife-economy': 'Tiếp tế & kinh tế',
  'admin.group.baselife-buildings': 'Công trình & đặc điểm',
  'admin.group.nation-switches': 'Công tắc',
  'admin.group.nation-managers': 'Trưởng căn cứ & nhân sự',
  'admin.group.nation-inbox': 'Ngân khố & hộp thư',
  'admin.group.nation-policies': 'Chính sách & hội đồng',
  'admin.group.nation-enemy': 'Phe địch',
  'admin.group.nation-fund': 'Thưởng trận & đổi WP',
  'admin.group.display': 'Hiệu ứng & hiển thị',
  'admin.group.tools': 'Công cụ thử',
  'admin.group.system': 'Hệ thống',
  'admin.group.pilot': 'Phi công & Gear',
  'admin.group.items': 'Vật phẩm',
  'admin.group.starter': 'Bộ Starter',
  'admin.group.formation': 'Đội hình',
  'admin.group.count': '{count} mục',
  'admin.search.placeholder': 'Tìm mục… (vd: khiên, giá, popup)',
  'admin.search.empty': 'Không thấy mục nào',
  'admin.search.clear': 'Xóa tìm kiếm',
  'admin.targetGear': 'Gear mục tiêu',
  'admin.itemsReqLevel': 'Cấp yêu cầu',
  'admin.itemsRollQuality': 'Chất lượng roll (%)',
  'admin.itemsDeleteAll': 'Xóa hết đồ chưa mặc',
  'admin.itemsDeleteFiltered': 'Xóa theo lọc (Độ hiếm/Tier)',
  'admin.itemsFill100': 'Lấp đầy kho (+100 món)',
  'admin.itemsFill50': 'Lấp đầy kho (+50 món)',
  'admin.itemsDeletedFeedback': 'Đã xóa {count} vật phẩm chưa mặc/chưa khóa.',
  'admin.itemsFilledFeedback': 'Đã thêm {count} vật phẩm đa dạng vào kho.',
  'admin.shopRestockNow': 'Làm mới Chợ & WP ngay',
  'admin.shopMinStock': 'Hàng tối thiểu / ô',
  'admin.shopMaxStock': 'Hàng tối đa / ô',
  'admin.shopPriceMult': 'Hệ số giá bán',
  'admin.shopRarityWeights': 'Trọng số độ hiếm (Thường / Hiếm / Sử thi / Huyền thoại)',
  'admin.shopForceAdd': 'Thêm món chỉ định vào Chợ',
  'admin.shopForceAddBtn': 'Thêm vào Chợ',
  'admin.moduleDropTitle': 'Mô-đun rơi & Chợ',
  'admin.moduleDropHint': 'Tỉ lệ rơi = tỉ lệ đồ thường × factor; Shop thêm tối đa số mô-đun sau mỗi lần làm mới.',
  'admin.moduleDropFactorPct': 'Hệ số rơi (%)',
  'admin.moduleDropShopCount': 'Số mô-đun thêm / Chợ',
  'admin.moduleDropStatGroup': 'Chỉ số (0–100)',
  'admin.moduleDropTraitGroup': 'Trait (0–100)',
  'admin.moduleDropApply': 'Áp dụng',
  'admin.moduleDropReset': 'Mặc định',
  'admin.moduleDropInvalidRange': 'Giá trị ngoài khoảng hợp lệ (Factor 0–100%, Shop 0–3, Trọng số 0–100).',
  'admin.moduleDropTrait.critBonusPct': 'Chí mạng %',
  'admin.moduleDropTrait.armorPiercePct': 'Xuyên giáp %',
  'admin.moduleDropTrait.spRegenPerTurn': 'Hồi SP/lượt',
  'admin.moduleDropTrait.accuracyPct': 'Chính xác %',
  'admin.skillsUnlockAllMax': 'Mở & Max mọi Kỹ năng',
  'admin.skillsUnlockAllLv1': 'Mở mọi Kỹ năng (Lv1)',
  'admin.skillsGrantCards': 'Nhận đủ Thẻ Mở Khóa',
  'admin.skillsResetCd': 'Hồi ngay Cooldown & SP trận',
  'admin.skillMaxLevel': 'Cấp tối đa kỹ năng',
  'admin.skillMaxLevelExample': 'Cấp tối đa {max}: kỹ năng học tới Lv.{max}',
  'admin.passiveScaleAfter5': 'Hệ số bị động sau Lv5 (0–1)',
  'admin.passiveScaleAfter5Example': 'Passive +5%/cấp: Lv5 = 25%, Lv10 = {value}%',
  'admin.restorePctCap': 'Trần hồi HP/Khiên % (0.1–1)',
  'admin.restorePctCapExample': 'Một lần hồi tối đa {pct}% máu tối đa của mục tiêu',
  'admin.passiveSlotsSection': 'Slot passive',
  'admin.passiveSlotsInitial': 'Số slot ban đầu (1–12)',
  'admin.passiveSlotsEveryLevels': 'Mỗi N cấp mở +1 slot',
  'admin.passiveSlotsMax': 'Số slot tối đa (≤12)',
  'admin.passiveSlotsPreview': 'GEAR Lv 1 / 10 / 30 / 50 -> {lv1} / {lv10} / {lv30} / {lv50} slot',
  'admin.activeSlotsSection': 'Slot chủ động',
  'admin.activeSlotsInitial': 'Số slot ban đầu (1–9)',
  'admin.activeSlotsEveryLevels': 'Mỗi N cấp mở +1 slot',
  'admin.activeSlotsMax': 'Số slot tối đa (≤9)',
  'admin.activeSlotsPreview': 'GEAR Lv 1 / 10 / 30 / 50 → {lv1} / {lv10} / {lv30} / {lv50} slot',
  'admin.activeSlotsExample.initial': 'Ví dụ: ban đầu {initial} → Gear Lv.1 có {lv1} ô',
  'admin.activeSlotsExample.everyLevels': 'Ví dụ: mỗi {every} cấp → mở ô kế ở Lv.{nextLv}',
  'admin.activeSlotsExample.max': 'Ví dụ: tối đa {max} → đạt trần {cap} ô ở Lv.{capLv}',
  'admin.noticeDurationSec': 'Thời gian tự tắt thông báo / banner (giây)',
  'admin.boxCapacity': 'Sức chứa Hòm đồ',
  'admin.boxCapacityHint': 'Giới hạn 20–1000',
  'admin.warehouseCapacity': 'Sức chứa Kho đồ',
  'admin.warehouseCapacityHint': 'Giới hạn 50–2000',
  'admin.capacityApply': 'Áp dụng',
  'admin.capacityRangeHint': 'Cho phép {min}-{max}',
  'admin.capacityApplied': 'Đã áp dụng: {n}',
  'admin.boxOverCapacityHint': 'Hòm đồ đang có {used}, vượt sức chứa mới',
  'warehouse.overCapacityHint': 'Kho đồ đang có {used}, vượt sức chứa mới',
  'admin.shieldRegenTitle': 'Hồi khiên',
  'admin.shieldRegenEnabled': 'Bật hồi khiên mỗi lượt',
  'admin.shieldRegenBasePct': 'Cơ bản (% maxShield)',
  'admin.shieldRegenPerPointPct': 'Mỗi điểm SHIELD (%)',
  'admin.shieldRegenCapPct': 'Trần hồi tối đa (%)',
  'admin.shieldRegenNotHitMult': 'Không bị trúng (%)',
  'admin.shieldRegenHitPenaltyPct': 'Giảm mỗi lần trúng (%, nhân dồn)',
  'admin.shieldRegenMinHitMultPct': 'Hồi tối thiểu khi bị trúng (%)',
  'admin.shieldRegenRestartTurns': 'Số lượt khiên vỡ',
  'admin.aegisSunderShieldMult': 'Aegis Sunder: x khiên',
  'admin.shieldCrackedMult': 'Khiên nứt: x sát thương skill lên khiên',
  'admin.shieldCrackedTurns': 'Khiên nứt: số lượt',
  'admin.shieldRegenExample': 'SHIELD 25 -> {pct}% khiên tối đa mỗi lượt · Trúng 1 lần -> {m1}% · 3 lần -> {m3}% · 5 lần -> {m5}% · 10 lần -> {m10}% (sàn {floor}% {reachText})',
  'admin.spEconomyTitle': 'Kinh tế SP',
  'admin.spEconomyNextBattleHint': 'Áp dụng từ trận sau',
  'admin.spEconomyRegenPerSpirit': 'Hồi SP / điểm SPIRIT (0–2)',
  'admin.spEconomyCostLevelPct': 'Tăng SP chiêu / cấp (0–0.1)',
  'admin.spEconomySpCostMult': 'Hệ số tiêu hao SP (spCostMult)',
  'admin.spEconomyClassFactor': 'Hệ số {cls} (0.1–3)',
  'admin.fluxTransferTitle': 'Truyền SP (Flux Transfer — 5 cấp)',
  'admin.fluxTransferColLevel': 'Cấp',
  'admin.fluxTransferColTargets': 'Mục tiêu',
  'admin.fluxTransferColPct': '% SP',
  'admin.fluxTransferColFee': 'Phí %',
  'admin.fluxTransferMinPerLevel': 'SP tối thiểu mỗi người (x cấp)',
  'admin.fluxTransferAllyBelowPct': 'Ngưỡng SP đồng đội dưới (%)',
  'admin.fluxTransferKeepSelfPct': 'Support giữ lại (%)',
  'admin.battleForceBoss': 'Ép xuất hiện Boss',
  'admin.battleLevelOffset': 'Độ lệch cấp địch',
  'admin.battleLevelOffsetDefault': 'Mặc định khu vực',
  'admin.battleSkipRound': 'Nhảy đến vòng trận',
  'admin.battleSkipBtn': 'Nhảy',
  'admin.battleInstantWin': 'Thắng ngay lập tức',
  'admin.campaignMonth': 'Tháng chiến dịch',
  'admin.campaignSetMonth': 'Đặt tháng',
  'admin.campaignBasesTitle': 'Kiểm soát căn cứ & Tập kích',
  'admin.campaignCapture': 'Phe ta',
  'admin.campaignHostile': 'Phe địch',
  'admin.campaignNeutral': 'Trung lập',
  'admin.campaignTriggerAttack': 'Tập kích!',
  'admin.formationFrontCap': 'Sức chứa Hàng Trước',
  'admin.formationMiddleCap': 'Sức chứa Hàng Giữa',
  'admin.formationBackCap': 'Sức chứa Hàng Sau',
  'admin.formationMaxPerSide': 'Tối đa đơn vị mỗi phe',
  'admin.formationRowFront': 'Hàng Tiền',
  'admin.formationRowMiddle': 'Hàng Trung',
  'admin.formationRowBack': 'Hàng Hậu',
  'admin.formationRowMin': 'Tối thiểu',
  'admin.formationRowMax': 'Tối đa',
  'admin.formationRowMaxExample':
    '{row}: tối thiểu {min}, tối đa {max} — hàng này nhận tối đa {max} tàu trong trận.',
  'admin.formationRowMaxZeroExample':
    '{row}: tối đa 0 — không cho tàu xếp vào hàng này.',
  'admin.formationRowMinExample':
    '{row}: tối thiểu {min}, tối đa {max} — đội 12 tàu sẽ có ít nhất {expected} tàu ở hàng này.',
  'admin.formationRowMinZeroExample':
    '{row}: tối thiểu 0, tối đa {max} — không ép tối thiểu; xếp tự do theo ưu tiên hệ.',
  'admin.formationMaxPerSideExample':
    'Tổng cho phép {total} tàu mỗi phe — đội 12 tàu dùng tối đa {used} tàu (trần trận {ceiling}).',
  'admin.formationBlockSummary':
    '3 hàng chứa tối đa {sumMax} tàu; tổng cho phép {total}',
  'admin.formationWarnSumMax':
    'Cảnh báo: tổng {total} không đạt được (3 hàng chỉ chứa được {sumMax}).',
  'admin.formationWarnSumMin':
    'Cảnh báo: tổng tối thiểu vượt tổng cho phép ({sumMin} > {total}).',
  'admin.formationModifiersTitle': 'Hệ số chỉ số từng hàng (%)',
  'admin.formationDefMod': 'DEF %',
  'admin.formationDmgMod': 'Mọi ST %',
  'admin.formationRangedDmgMod': 'ST Tầm xa %',
  'admin.formationResetDefaults': 'Khôi phục mặc định đội hình',
  'admin.systemExportTitle': 'Xuất / Nhập Save JSON',
  'admin.systemExportCopy': 'Sao chép Save JSON',
  'admin.systemExportDownload': 'Tải file JSON',
  'admin.systemImportPlaceholder': 'Dán nội dung Save JSON vào đây...',
  'admin.systemImportBtn': 'Nhập Save',
  'admin.systemImportOk': 'Nhập Save thành công.',
  'admin.systemImportErr': 'Nhập thất bại: {err}',
  'admin.systemResetSave': 'Đặt lại toàn bộ Save',
  'admin.systemResetConfirm': 'Bấm lần nữa để xác nhận Xóa',
  'admin.systemRawI18n': 'Hiện mã i18n gốc',
  'admin.systemErrorLog': 'Nhật ký lỗi hệ thống ({count})',
  'admin.systemClearErrors': 'Xóa nhật ký',
  'admin.systemNoErrors': 'Chưa ghi nhận lỗi nào.',
  'admin.systemInspector': 'Trình xem State trực tiếp',
  'admin.close': 'Đóng',
  'admin.setLevel': 'Đặt cấp',
  'admin.maxLevelLabel': 'Cấp tối đa',
  'admin.maxLevelHint': 'Không hạ cấp tàu đang có; chỉ chặn lên cấp mới vượt mức này.',
  'admin.apply': 'Áp dụng',
  'admin.addExp': 'Cộng EXP',
  'admin.statPoints': 'Điểm chỉ số',
  'admin.resetAllocation': 'Đã đặt lại điểm chỉ số',
  'admin.unlockAllGears': 'Mở khóa tất cả Gear',
  'admin.itemGenerator': 'Tạo Trang bị',
  'admin.generateItems': 'Tạo Vật phẩm',
  'admin.godMode': 'Bất tử (God Mode)',
  'admin.oneHit': 'Một đòn hạ gục',
  'admin.alwaysWin': 'Luôn thắng',
  'admin.battleSizeOverride': 'Ghi đè Quy mô Trận',
  'admin.rewardMult': 'Hệ số phần thưởng',
  'admin.unlockAllSectors': 'Mở khóa tất cả Khu vực',

  // Battle Screen Redesign (Phone / Tablet / PC + Exit Confirm + 3-Row Exposure + Pre-Battle Details)
  'battle.leaveTitle': 'Rời trận chiến?',
  'battle.leaveMessage':
    'Rời lúc này sẽ thoát khỏi trận đang đánh và quay về căn cứ. Tiến trình trận này sẽ bị hủy.',
  'battle.leaveConfirm': 'Rời trận',
  'battle.leaveCancel': 'Ở lại trận',
  'battle.moreActions': 'Thêm thao tác',
  'battle.autoCollapsedBar': 'AUTO đang chạy · Đã mở rộng chiến trường',
  'battle.switchManual': 'Thủ công',
  'battle.speedCycleTooltip': 'Chọn tốc độ trận (1x–30x)',
  'battle.speedMoreTooltip': 'Tốc độ cao (12x–30x)',
  'battle.speedPopoverTitle': 'Tốc độ trận',
  'battle.rowExposed': 'Lộ diện',
  'battle.rowProtected': 'Bảo vệ',
  'battle.rowEmpty': 'Trống',
  'battle.selectedUnitTitle': 'Đơn vị đang chọn',
  'battle.noUnitSelected': 'Chọn một đơn vị trên chiến trường để xem chỉ số và hiệu ứng.',
  'battle.viewSwitchTooltip': 'Chuyển giữa chế độ Radar và Thẻ',
  'battle.switchToCard': 'Chuyển sang chế độ Thẻ',
  'battle.switchToRadar': 'Chuyển sang chế độ Radar',
  'battle.menuTitle': 'Menu trận chiến',
  'battle.detailsShow': 'Chi tiết',
  'battle.detailsHide': 'Ẩn chi tiết',
  'battle.preBattleSummary': '{region} · {difficulty} · {size}v{size} · ~Lv.{level}',
  'battle.alliedIntroSummary': '{baseType} · Lv{level}',
  'battle.preBattleForceSummary': 'Ta {ally} · Địch {enemy} · ~Lv.{level}',
  'battle.yourTurnShort': 'Lượt của chỉ huy',
  'battle.aiTurnShort': 'Lượt {name}',
  'battle.targetShort': 'Mục tiêu',
  'battle.skillsSheetTitle': 'Kỹ năng chủ động',
  'battle.radioOpen': 'Kênh vô tuyến',
  'battle.radioTitle': 'Kênh vô tuyến – Bộ chỉ huy',
  'battle.radioTab.decisions': 'Cần quyết định',
  'battle.radioTab.inbox': 'Hộp thư',
  'battle.radioTab.log': 'Nhật ký',
  'battle.radioTab.intel': 'Tình báo',
  'battle.radioEmptyHistory': 'Chưa có thư đã xử lý.',

  // Tactical Battle Radar View (Targeting toast + Collapsible legend)
  'radar.invalidFrontAlive': 'Hàng trước vẫn còn sống',
  'radar.invalidMiddleAlive': 'Hàng giữa vẫn còn sống',
  'radar.invalidStealthed': 'Mục tiêu đang tàng hình',
  'radar.invalidDown': 'Đơn vị đã bị hạ gục',
  'radar.legendToggle': 'Chú giải',
  'radar.legendTitle': 'Chú giải chiến thuật',
  'radar.legendActing': 'Vòng đơn vị đang hành động',
  'radar.legendTarget': 'Vòng mục tiêu & mũi tên ngắm',
  'radar.legendLocked': 'Bị khóa (hàng gần hơn còn sống)',
  'radar.legendLongRange': 'Tầm xa / Siege nhắm mọi hàng',
  'radar.legendExposed': 'Hàng lộ diện (có thể nhắm)',
  'radar.legendProtected': 'Hàng bảo vệ (viền nét đứt)',
  'radar.legendEmpty': 'Hàng trống',
  'radar.legendAllyShape': 'Lục giác / Tròn: Chỉ huy & Đồng minh',
  'radar.legendEnemyShape': 'Hình thoi / Bát giác: Địch & Boss',
  'radar.legendDown': 'X xám: Đã hạ (không thể chọn)',

  // Battle Screen Polish Round 2
  'battle.unitDown': 'Đã hạ',
  'battle.tabAllies': 'Đồng minh',
  'battle.tabEnemies': 'Kẻ địch',
  'battle.speechBubbles': 'Bong bóng thoại đơn vị',
  'battle.speedLabel': 'Tốc độ',
  'battle.skillCdShort': 'Hồi {turns}L',

  // Battle Visual Effects (G3a)
  'battle.effectsLabel': 'Hiệu ứng',
  'battle.effectsFull': 'Đầy đủ',
  'battle.effectsCompact': 'Gọn',
  'battle.effectsOff': 'Tắt',
  'battle.effectsDebug': 'Gỡ lỗi hiệu ứng',
  'battle.vfxMiss': 'TRƯỢT',
  'battle.vfxCrit': 'CHÍ MẠNG',
  'battle.vfxShield': 'KHIÊN',
  'battle.vfxShieldBreak': 'VỠ KHIÊN',
  'battle.vfxStealth': 'TÀNG HÌNH',
  'battle.vfxReveal': 'LỘ DIỆN',
  'battle.vfxSpRestore': '+SP',

  // Battle Readability, Turn Queue & Loop Button (G3b)
  'auto.repeat20': '20 trận',
  'battle.loopBtn': 'Lặp',
  'battle.loopTitle': 'Lặp trận chiến',
  'battle.loopCountLabel': 'Số trận lặp',
  'battle.loopStartBtn': 'Bắt đầu',
  'battle.loopStopTooltip': 'Dừng lặp trận',
  'battle.retreatConfirmTitle': 'Xác nhận đầu hàng trận này?',
  'battle.retreatConfirmBtn': 'Xác nhận đầu hàng',
  'battle.retreatCancelBtn': 'Hủy',
  'queue.nextSectionLabel': 'Tiếp theo',
  'radar.legendRings': 'Vòng ngoài: Trái HP (lục) · Phải Khiên (lam) · Vòng mảnh trong: SP (cam)',
  'radar.legendLowHp': 'Nửa HP đỏ nhấp nháy: HP dưới 25%',
  'radar.legendStatusIcons': 'Hiệu ứng: viền lục buff / đỏ debuff (tối đa 3, +N)',
  'radar.statusRounds': 'Còn {turns} vòng',
  'radar.statusStrength': '{value}%',

  // Nhật ký cấu trúc, Diễn biến trực tiếp & Báo cáo cuối trận (G3c)
  'log.filter.all': 'Tất cả',
  'log.filter.ally': 'Phe ta',
  'log.filter.allyShort': 'Ta',
  'log.filter.enemy': 'Phe địch',
  'log.filter.enemyShort': 'Địch',
  'log.filter.system': 'Hệ thống',
  'log.filter.voice': 'Thoại',
  'log.modeDocked': 'Gắn khung',
  'log.modePopup': 'Cửa sổ',
  'log.modeLine': 'Dòng',
  'log.modeExpanded': 'Mở rộng',
  'log.loadOlder': 'Tải thêm cũ hơn ({count})',
  'log.emptyChannel': 'Chưa có mục nào trong kênh này.',
  'log.dockedCapHint': '{shown}/{total} mới nhất',
  'log.orderNewest': 'Mới nhất trước',
  'log.orderOldest': 'Cũ nhất trước',
  'log.orderNewestShort': 'Mới',
  'log.orderOldestShort': 'Cũ',
  'log.jumpNewLines': '{count} dòng mới',
  'log.actionMoveRow': 'Di chuyển',
  'log.actionKill': 'Hạ gục',
  'log.actionBurn': 'Thiêu đốt',
  'log.actionCleanse': 'Giải hiệu ứng',
  'log.actionCounter': 'Phản kích',
  'log.actionSplash': 'Sát thương lan',
  'log.actionStatus': 'Hiệu ứng',
  'log.actionSystem': 'Hệ thống',
  'log.actionEvade': 'Né đòn',
  'log.actionBlocked': 'Chặn đòn',
  'log.actionVoice': 'Thoại',
  'stats.progressBtn': 'Diễn biến',
  'stats.reportBtn': 'Báo cáo',
  'stats.progressTitle': 'Diễn biến trận đấu',
  'stats.reportTitle': 'Báo cáo trận đấu',
  'stats.turnLabel': 'Lượt',
  'stats.unitsAlive': 'Đơn vị còn sống',
  'stats.topDamageDealers': 'Top 3 Gây sát thương',
  'stats.topHealers': 'Top 3 Hồi phục',
  'stats.activeEffects': 'Hiệu ứng đang kích hoạt',
  'stats.activeBuffs': 'Buff',
  'stats.activeDebuffs': 'Debuff',
  'stats.killTimeline': 'Dòng thời gian hạ gục',
  'stats.noKillsYet': 'Chưa có đơn vị nào bị hạ.',
  'stats.noHealingYet': 'Chưa ghi nhận hồi phục.',
  'stats.liveUpdating': 'Trực tiếp',
  'stats.sectionResultRewards': 'Kết quả & Phần thưởng',
  'stats.sectionUnitsTable': 'Hiệu suất đơn vị',
  'stats.openCombatLog': 'Mở Nhật ký chiến đấu',
  'stats.colKillsSimple': 'Hạ',
  'battle.showStatusLabels': 'Hiện tên hiệu ứng',
  'fx.minimalOnLarge': 'Hiệu ứng tối giản khi trận lớn',

  // FX-fix2: Tuỳ chỉnh giảm chuyển động, lưu v2 & xem thử hiệu ứng
  'fx.sectionTitle': 'Hiệu ứng',
  'fx.reducedMotionLabel': 'Giảm chuyển động',
  'fx.reducedMotionSystem': 'Theo hệ thống',
  'fx.reducedMotionOff': 'Tắt (luôn hiệu ứng đầy đủ)',
  'fx.reducedMotionOn': 'Bật',
  'fx.osFlagReduce': 'HĐH: giảm',
  'fx.osFlagNormal': 'HĐH: thường',
  'fx.testBtn': 'Test hiệu ứng',
  'fx.previewHint': 'Bấm "Test hiệu ứng" để xem thử sát thương, đạn, hồi máu & buff.',
  'fx.previewAlly': 'PHE TA',
  'fx.previewEnemy': 'MỤC TIÊU',
  'fx.reducedMotionNotice': 'Đang bật Giảm chuyển động (chỉ mờ dần hiệu ứng chính)',
  'fx.actionStageLabel': 'Sân khấu hành động',
  'fx.actionStageOn': 'Bật',
  'fx.actionStageOff': 'Tắt',
  'actionStage.title': 'Sân khấu hành động',
  'actionStage.usedAction': '{actor} dùng {action}',

  // G3d: Trạng thái chi tiết, Nhật ký theo vòng, Thanh trạng thái người chơi & Ổn định bố cục
  'battle.playerDestroyed': 'Đã phát nổ',
  'battle.playerShipLabel': 'Chiến hạm của chỉ huy',
  'log.roundHeader': 'Vòng {round}',
  'log.roundEntriesCount': '{count} dòng',
  'log.spCostTag': '-{cost} SP',

  // F2a+: Hoán đổi đội hình, quy tắc bán đồ, thông báo/tổng kết vòng lặp
  'formation.swapHere': 'Chạm để hoán đổi vào đây',
  'formation.swappedMsg': 'Đã đổi chỗ {unitA} ↔ {unitB}.',
  'shop.equippedOnGear': 'Đang lắp: {gear}',
  'shop.unequipShortcut': 'Gỡ ra',
  'shop.lockedProtectBadge': 'Khóa bảo vệ',
  'shop.unlockShortcut': 'Mở khóa',
  'inv.bulkSkippedNotice': 'Bỏ qua {skipped} món bảo vệ ({equipped} đang lắp, {locked} khóa)',
  'inv.bulkSoldWithSkippedFeedback': 'Đã bán {count} linh kiện (+{credits} CR). Bỏ qua {skipped} món đang lắp/khóa.',
  'inv.bulkAllSkippedFeedback': 'Chưa bán món nào — {skipped} món đã chọn đang lắp hoặc khóa.',
  'qs.soldWithSkippedNotice': 'Đã bán nhanh {count} linh kiện (+{credits} CR). Bỏ qua {skipped} món đang lắp/khóa.',
  'battle.loopOnDefeatLabel': 'Khi thua',
  'battle.loopRuleStopImmediately': 'Dừng ngay',
  'battle.loopRuleStopAfterNPrefix': 'Dừng sau',
  'battle.loopRuleStopAfterNSuffix': 'trận thua liên tiếp',
  'battle.loopRuleNeverStop': 'Không dừng (đánh liên tục)',
  'battle.loopDefeatStreakInputAria': 'Số trận thua liên tiếp trước khi dừng',
  'battle.loopToastRun': 'Trận #{run}: {outcome} · +{exp} EXP · +{credits} CR · +{wp} WP · {loot} vật phẩm',
  'battle.loopToastVictory': 'Thắng',
  'battle.loopToastDefeat': 'Thua',

  // Tự động trang bị (Auto-Equip) & lý do không dùng được
  'inv.unusableClassShort': 'Chỉ {className}',
  'inv.unusableLevelShort': 'Cần Lv.{level}',
  'ae.btn': 'Tự động trang bị',
  'ae.btnAll': 'Tất cả Gear',
  'ae.modalTitleSingle': 'Tự động trang bị — {gear}',
  'ae.modalTitleAll': 'Tự động trang bị — Tất cả Gear',
  'ae.modalSubtitle':
    'Chấm điểm theo vai trò hệ Gear, chất lượng & bậc. Chỉ thay đồ đang lắp nếu điểm cao hơn ≥ {pct}%.',
  'ae.colComparison': 'Hiện tại → Mới',
  'ae.emptySlot': 'Trống',
  'ae.keep': 'Giữ nguyên',
  'ae.scoreLabel': 'Điểm',
  'ae.reassignedFrom': 'Chuyển từ {gear}',
  'ae.noChanges': 'Trang bị hiện tại đã tối ưu — không có ô nào thay đổi.',
  'ae.changesSummary': '{count} ô thay đổi',
  'ae.applyBtn': 'Áp dụng',
  'ae.cancelBtn': 'Hủy',
  'ae.undoToast': 'Đã tự động trang bị ({count} ô thay đổi).',
  'ae.undoBtn': 'Hoàn tác',
  'ae.undoneFeedback': 'Đã hoàn tác tự động trang bị về trạng thái trước.',
  'ae.appliedFeedback': 'Đã áp dụng tự động trang bị ({count} ô thay đổi).',
  'ae.traitCrit': 'Chí mạng',
  'ae.traitPierce': 'Xuyên giáp',
  'ae.traitSplash': 'Lan',
  'ae.traitSpRegen': 'Hồi SP',
  'ae.traitEvaMod': 'Né thêm',
  'ae.traitLongRange': 'Tầm xa',

  // Bộ Starter (ST1) & Nhật ký Mở hết / Thu hết
  'inv.starterBadge': 'Starter',
  'admin.tab.starter': 'Bộ Starter',
  'admin.starter.title': 'Bộ trang bị Starter',
  'admin.starter.subtitle':
    'Trang bị Common Lv1 tự cấp & tự lắp khi bắt đầu game mới, mở khóa Gear mới hoặc lấp ô trống khi migrate save.',
  'admin.starter.enabledLabel': 'Bật cấp phát Bộ Starter',
  'admin.starter.slotsTitle': 'Cấu hình 6 ô trang bị Starter',
  'admin.starter.templateLabel': 'Mẫu trang bị',
  'admin.starter.levelLabel': 'Cấp',
  'admin.starter.qualityLabel': 'Chất lượng (%)',
  'admin.starter.rookieBoostLabel': 'Hỗ trợ tân thủ (+%)',
  'admin.starter.rookieBoostHint':
    'Hệ số nhân cho cấp & chất lượng Starter (ví dụ +50% → 1.5x, vẫn giữ Lv yêu cầu khớp Gear mới).',
  'admin.starter.boostScopeLabel': 'Phạm vi áp dụng',
  'admin.starter.scopeNewOnly': 'Chỉ Gear mới được cấp / mở khóa',
  'admin.starter.scopeFillEmpty': 'Cũng lấp ô đang trống trên Gear đang có',
  'admin.starter.applyEmptyBtn': 'Lấp ô trống ngay',
  'admin.starter.appliedEmptyFeedback': 'Đã cấp {count} món Starter vào các ô trống.',
  'admin.starter.noneEmptyFeedback': 'Không có ô trống nào hoặc Bộ Starter đang tắt.',
  'admin.starter.resetBtn': 'Khôi phục mặc định',
  'log.expandAll': 'Mở hết',
  'log.collapseAll': 'Thu hết',

  // Xuất / Nhập Save có PIN tuỳ chọn (SV1a)
  'save.sectionTitle': 'Sao lưu & Chuyển file Save',
  'save.sectionDesc':
    'Xuất tiến trình chiến dịch ra file JSON hoặc nhập file sao lưu từ máy khác.',
  'save.exportBtn': 'Xuất save',
  'save.importBtn': 'Nhập save',
  'save.pinLabel': 'Mã PIN tuỳ chọn (4–8 chữ số)',
  'save.pinPlaceholder': '4–8 chữ số (tuỳ chọn)',
  'save.pinConfirmLabel': 'Xác nhận PIN',
  'save.pinConfirmPlaceholder': 'Nhập lại mã PIN',
  'save.pinClientNote':
    'Lưu ý: PIN chỉ bảo vệ file ở phía máy khách (client-side); nếu quên sẽ không khôi phục được.',
  'save.importDisabledInBattle':
    'Không thể nhập save khi đang trong trận đấu. Hãy kết thúc hoặc rời trận trước.',
  'save.exportSuccess': 'Đã xuất file save: {filename}',
  'save.importSuccess': 'Đã nhập file save thành công.',
  'save.undoBtn': 'Hoàn tác import',
  'save.undoAvailableNote':
    'Đã lưu một bản sao dự phòng tạm thời của save trước đó.',
  'save.undoSuccess': 'Đã khôi phục save trước đó từ bản dự phòng.',
  'save.pinPromptTitle': 'File Save có mật khẩu — Nhập PIN',
  'save.pinPromptDesc':
    'File save này đã được mã hóa bằng PIN. Nhập mã PIN gồm 4–8 chữ số để giải mã.',
  'save.pinPromptLabel': 'Mã PIN của file',
  'save.pinPromptPlaceholder': 'Nhập PIN 4–8 chữ số',
  'save.pinPromptSubmit': 'Giải mã & Xem trước',
  'save.confirmTitle': 'Xác nhận Nhập Save',
  'save.confirmDesc':
    'Thay thế save hiện tại sẽ giữ lại 1 bản dự phòng tạm thời để hoàn tác nếu cần.',
  'save.metaExportedAt': 'Thời điểm xuất',
  'save.metaVersion': 'Phiên bản save',
  'save.metaWillMigrate': 'Phiên bản cũ (v{from} → v{to}) — sẽ tự động nâng cấp',
  'save.metaProgress': 'Tiến trình chiến dịch',
  'save.progressPilotLine': '{name} · {gear} Lv.{level} · {owned}/4 Gear',
  'save.progressStatsLine':
    '{credits} CR · {wp} WP · {wins} Thắng · {captured}/{total} Khu vực · Tháng {month}',
  'save.confirmReplaceBtn': 'Ghi đè Save',
  'save.errInvalidPinFormat': 'Mã PIN phải gồm đúng 4 đến 8 chữ số.',
  'save.errPinMismatch': 'Mã PIN và xác nhận PIN không khớp.',
  'save.errInvalidJson': 'File không hợp lệ: không đúng định dạng JSON.',
  'save.errInvalidEnvelope': 'Cấu trúc file save không hợp lệ.',
  'save.errWrongApp': 'Sai ứng dụng: đây không phải file save của Dream Ace.',
  'save.errChecksumMismatch':
    'Sai checksum: file save đã bị chỉnh sửa hoặc hư hỏng.',
  'save.errWrongPin': 'Sai mã PIN. Vui lòng kiểm tra và thử lại.',
  'save.errCorrupt': 'File save bị hỏng hoặc thiếu dữ liệu bắt buộc.',
  'save.errVersionTooNew':
    'Không hỗ trợ phiên bản save v{found} (bản hiện tại hỗ trợ tối đa v{current}).',
  'save.errBattleActive': 'Không thể nhập save khi đang trong trận chiến.',
  'save.errCryptoUnsupported':
    'Trình duyệt không hỗ trợ Web Crypto API để mã hóa/giải mã.',
  'save.titleManageBtn': 'Xuất / Nhập Save',

  // G4a-1 Status Chips, Status Area Settings, Bảng Icon & Admin CP
  'statusUi.sectionTitle': 'Hiển thị trạng thái',
  'statusUi.badgeLayoutLabel': 'Bố cục badge',
  'statusUi.badgeLayoutA': 'A — Mũi tên góc phải · Số lượt góc trái',
  'statusUi.badgeLayoutB': 'B — Mũi tên góc trái · Số lượt góc phải',
  'statusUi.chipSizeLabel': 'Cỡ trạng thái',
  'statusUi.chipSizeSmall': 'Nhỏ',
  'statusUi.chipSizeMedium': 'Vừa',
  'statusUi.chipSizeLarge': 'Lớn',
  'statusUi.chipSizeExample':
    'Ví dụ: khung {frame} px · biểu tượng {glyph} px · chữ {text} px',
  'statusUi.unitRowsLabel': 'Số hàng trạng thái',
  'statusUi.playerRowsLabel': 'Số hàng trạng thái người chơi',
  'statusUi.phoneRowsNote': 'Nhiều hàng làm trang dài hơn trên điện thoại',
  'statusUi.devicePhone': 'Điện thoại (≤640px)',
  'statusUi.deviceDesktop': 'Máy tính (>640px)',
  'statusUi.resetDefaultsBtn': 'Dùng mặc định',
  'statusUi.openIconCatalogBtn': 'Bảng icon',
  'statusUi.popoverTitle': 'Hiệu ứng đang hoạt động',
  'statusUi.popoverEmpty': 'Không có hiệu ứng nào.',
  'statusUi.areaEmpty': 'Không có hiệu ứng',
  'statusUi.valueLabel': 'Giá trị',
  'statusUi.stacksLabel': 'Cộng dồn',
  'statusUi.turnsLabel': 'Còn {turns} lượt',
  'statusUi.turnsInfinite': 'Duy trì',
  'statusUi.adminBtnMuted': 'Admin CP',
  'admin.statusDefaultsTitle': 'Mặc định trạng thái',
  'admin.statusDefaultsSubtitle':
    'Giá trị mặc định cho bố cục badge và số hàng vùng trạng thái khi người chơi chưa tùy chỉnh trên thiết bị.',
  'admin.statusDefaultsReset': 'Khôi phục mặc định gốc',
  'admin.statusDefaultsBadgeLayout': 'Bố cục badge mặc định',
  'admin.statusDefaultsChipSize': 'Cỡ trạng thái mặc định',
  'admin.fieldDesc.statusChipSize':
    'Cỡ chip trạng thái mặc định khi chỉ huy chưa tùy chỉnh trên thiết bị.',
  'admin.statusDefaultsPhoneRows': 'Hàng đơn vị (Điện thoại, 1–5)',
  'admin.statusDefaultsDesktopRows': 'Hàng đơn vị (Máy tính, 1–5)',
  'admin.statusDefaultsPlayerPhoneRows': 'Hàng người chơi (Điện thoại, 1–2)',
  'admin.statusDefaultsPlayerDesktopRows': 'Hàng người chơi (Máy tính, 1–2)',
  'admin.cardPopupTitle': 'Hiệu ứng / Số bay thẻ (Card)',
  'admin.cardPopupSubtitle':
    'Cấu hình độ trễ nối đuôi, thời gian bay từ mép vào giữa thẻ và số lượng bay cùng lúc.',
  'admin.cardPopupStaggerMs': 'Giãn cách số kế (ms, >= 0)',
  'admin.cardPopupFlightMs': 'Thời gian bay vào giữa (ms, >= 1)',
  'admin.cardPopupMaxConcurrent': 'Số bay tối đa cùng lúc (>= 1)',
  'admin.cardPopupZoneWidthPct': 'Vùng đáp trung tâm — Rộng (%)',
  'admin.cardPopupZoneHeightPct': 'Vùng đáp trung tâm — Cao (%)',
  'admin.cardPopupStartScalePct': 'Cỡ chữ popup lúc bắt đầu (%)',
  'admin.cardPopupEndScalePct': 'Cỡ chữ popup khi vào giữa thẻ (%)',
  'admin.cardPopupScaleExample': 'Ví dụ: {base}px -> {scaled}px (thẻ nhỏ: {smallBase}px -> {smallScaled}px)',
  'admin.cardPopupLanesEnabled': 'Vị trí theo loại (6 vùng)',
  'admin.cardPopupLanesExample':
    'Ví dụ: Bật -> {hpLoss} · {buff}; Tắt -> bay ngẫu nhiên giữa thẻ.',
  'admin.cardPopupFlightDirLabel': 'Hướng bay của chữ',
  'admin.cardPopupFlightDirOut': 'Từ giữa bay ra',
  'admin.cardPopupFlightDirOutHint': 'Chữ phát ra từ con tàu rồi bay tới vùng của nó',
  'admin.cardPopupFlightDirIn': 'Từ mép bay vào',
  'admin.cardPopupFlightDirInHint': 'Chữ bay từ mép card vào vùng của nó, như trước',
  'admin.cardPopupFlightDirOutExample':
    'Đang chọn: Từ giữa bay ra — mất máu xuất phát ở giữa card rồi bay sang {slot}',
  'admin.cardPopupFlightDirInExample':
    'Đang chọn: Từ mép bay vào — mất máu xuất phát ở mép rồi bay vào {slot}',
  'admin.cardPopupFlightDirDisabledNote': 'Chỉ có tác dụng khi bật Vị trí theo loại',
  'admin.cardPopupLaneTableExample':
    'Ví dụ: Mất máu -> {hpLoss} · Buff -> {buff}',
  'admin.cardPopupLaneKind.hpLoss': 'Mất máu / Chí mạng',
  'admin.cardPopupLaneKind.hpGain': 'Hồi máu',
  'admin.cardPopupLaneKind.shieldLoss': 'Mất khiên',
  'admin.cardPopupLaneKind.shieldGain': 'Tăng khiên',
  'admin.cardPopupLaneKind.buff': 'Buff (tăng chỉ số)',
  'admin.cardPopupLaneKind.debuff': 'Debuff (bất lợi)',
  'admin.cardPopupSlot.z1': 'Vùng 1 trái-trên',
  'admin.cardPopupSlot.z2': 'Vùng 2 trái-giữa',
  'admin.cardPopupSlot.z3': 'Vùng 3 trái-dưới',
  'admin.cardPopupSlot.z4': 'Vùng 4 phải-trên',
  'admin.cardPopupSlot.z5L': 'Vùng 5 trái',
  'admin.cardPopupSlot.z5R': 'Vùng 5 phải',
  'admin.cardPopupSlot.z6L': 'Vùng 6 trái',
  'admin.cardPopupSlot.z6R': 'Vùng 6 phải',
  'admin.cardPopupSlot.random': 'Ngẫu nhiên (như cũ)',
  'admin.cardPopupFontMinPx': 'Cỡ chữ nhỏ nhất (px, >= 6)',
  'admin.cardPopupFontNormalPx': 'Cỡ chữ chuẩn (px, >= 6)',
  'admin.cardPopupFontMaxPx': 'Cỡ chữ lớn nhất (px, >= 6)',
  'admin.cardPopupFontMinExample': 'Ví dụ: Mất <=3% máu -> chữ {px}px',
  'admin.cardPopupFontNormalExample': 'Ví dụ: Mất 10% máu / không số -> chữ {px}px',
  'admin.cardPopupFontMaxExample': 'Ví dụ: Mất 30% máu -> chữ {px}px',
  'admin.cardPopupResetDefaults': 'Khôi phục mặc định',
  'admin.radarPopupSubtitle':
    'Số nổi Radar (dùng chung thời gian bay ở trên): cỡ đầu %, cỡ cuối khi ít/đông tàu và ngưỡng số tàu sống.',
  'admin.radarPopupStartScalePct': 'Radar: Cỡ bắt đầu (%, 20–300)',
  'admin.radarPopupSmallScalePct': 'Radar: Cỡ cuối trận ít tàu (%, 20–300)',
  'admin.radarPopupLargeScalePct': 'Radar: Cỡ cuối trận đông tàu (%, 20–300)',
  'admin.radarPopupBigMaxUnits': 'Radar: Ngưỡng tàu sống dùng cỡ lớn (>= 1)',
  'iconCatalog.title': 'Bảng icon',
  'iconCatalog.subtitle': 'Chỉ xem · {total} biểu tượng trong 8 nhóm',
  'iconCatalog.tagSys': 'sys',
  'iconCatalog.tagMods': 'mods',
  'iconCatalog.group.BS': 'BS — Chỉ số gốc',
  'iconCatalog.group.SS': 'SS — Chỉ số phụ',
  'iconCatalog.group.BF': 'BF — Tăng cường (Buff)',
  'iconCatalog.group.DB': 'DB — Giảm chỉ số (Debuff)',
  'iconCatalog.group.DT': 'DT — Sát thương theo lượt (DoT)',
  'iconCatalog.group.CC': 'CC — Khống chế & Đặc biệt',
  'iconCatalog.group.EV': 'EV — Sự kiện & Nhiệm vụ',
  'iconCatalog.group.RW': 'RW — Phần thưởng & Kinh tế',
  'radar.legendBuff': 'Buff: khung tròn xanh lá + mũi tên lên',
  'radar.legendDebuff': 'Debuff: khung lục giác đỏ + mũi tên xuống',
  'radar.legendStack': 'Cộng dồn: huy hiệu vàng x2 ở góc trên phải',
  'radar.legendTurns': 'Lượt còn lại: đồng hồ + số ở góc dưới',
  'battle.loopRunningTag': 'Đang lặp',

  // Save Cloud (SV1b-2)
  'cloud.sectionTitle': 'Save cloud',
  'cloud.sectionDesc':
    'Đồng bộ tiến trình chiến dịch mã hóa PIN giữa các thiết bị.',
  'cloud.createBtn': 'Tạo save cloud',
  'cloud.openRemoteBtn': 'Mở save từ xa',
  'cloud.notConfigured': 'Chưa cấu hình cloud',
  'cloud.saveIdLabel': 'Save ID',
  'cloud.copyBtn': 'Copy',
  'cloud.copiedBtn': 'Đã copy',
  'cloud.statusLabel': 'Trạng thái',
  'cloud.statusSyncedAt': 'Đã đồng bộ lúc {time}',
  'cloud.statusSynced': 'Đã đồng bộ',
  'cloud.statusSaving': 'Đang lưu',
  'cloud.statusOffline': 'Offline',
  'cloud.statusOfflineHint': 'Offline — sẽ tự thử lại khi có mạng',
  'cloud.statusConflict': 'Xung đột',
  'cloud.resolveConflictBtn': 'Xem xung đột',
  'cloud.syncNowBtn': 'Lưu lên mây ngay',
  'cloud.downloadBtn': 'Tải từ mây',
  'cloud.disconnectBtn': 'Ngắt kết nối cloud',
  'cloud.rememberDevice': 'Nhớ trên máy này',
  'cloud.inBattleLocked': 'Đang trong trận',
  'cloud.autosaveNote':
    'Tự động lưu sau mỗi trận và khi hết lặp (tối đa 1 lần / 30 giây).',
  'cloud.syncSuccess': 'Đã lưu lên mây thành công.',
  'cloud.downloadSuccess': 'Đã tải save từ mây thành công.',
  'cloud.disconnectedNotice': 'Đã ngắt kết nối save cloud trên máy này.',
  'cloud.createTitle': 'Tạo save cloud',
  'cloud.createDesc':
    'Đặt mã PIN 4–8 chữ số để mã hóa save trên máy trước khi tải lên mây.',
  'cloud.pinLabel': 'Mã PIN (4–8 chữ số)',
  'cloud.pinPlaceholder': 'Nhập PIN 4–8 chữ số',
  'cloud.pinConfirmLabel': 'Nhập lại mã PIN',
  'cloud.pinConfirmPlaceholder': 'Xác nhận mã PIN',
  'cloud.createSubmitBtn': 'Tạo & Lưu lên mây',
  'cloud.creatingBtn': 'Đang tạo...',
  'cloud.createdTitle': 'Đã tạo save cloud',
  'cloud.createdHint':
    'Lưu lại mã Save ID bên dưới để mở lại trên điện thoại hoặc máy tính khác:',
  'cloud.lostPinWarning': 'Mất PIN = mất save',
  'cloud.lostPinDetail':
    'Dữ liệu được mã hóa bằng PIN của chỉ huy. Không có cách nào khôi phục nếu quên PIN hoặc mất Save ID.',
  'cloud.doneBtn': 'Đã lưu lại mã',
  'cloud.openTitle': 'Mở save từ xa',
  'cloud.openDesc':
    'Nhập Save ID và mã PIN để tải tiến trình chiến dịch từ mây về máy này.',
  'cloud.saveIdPlaceholder': 'VD: 7K4M9-X2P8Q',
  'cloud.openSubmitBtn': 'Mở save từ xa',
  'cloud.openingBtn': 'Đang tải...',
  'cloud.conflictTitle': 'Xung đột dữ liệu cloud',
  'cloud.conflictDesc':
    'Bản trên mây mới hơn bản đang đồng bộ ở máy này. Chọn phiên bản muốn giữ lại:',
  'cloud.localVersionLabel': 'Bản trên máy',
  'cloud.cloudVersionLabel': 'Bản trên mây',
  'cloud.updatedAtLabel': 'Cập nhật',
  'cloud.levelLabel': 'Cấp độ',
  'cloud.creditsLabel': 'Credits',
  'cloud.gearsLabel': 'Số Gear',
  'cloud.keepLocalBtn': 'Giữ bản trên máy',
  'cloud.useCloudBtn': 'Lấy bản trên mây',
  'cloud.resolvingBtn': 'Đang xử lý...',
  'cloud.cloudPreviewUnavailable': 'Không thể xem trước bản trên mây ({reason}).',
  'cloud.errInvalidSaveId': 'Save ID không hợp lệ (10 ký tự, không có I, L, O, U).',
  'cloud.errNotFound': 'Không tìm thấy Save ID này trên mây.',
  'cloud.errWrongPin': 'Sai PIN',
  'cloud.errOffline': 'Không kết nối được tới máy chủ cloud. Sẽ tự thử lại khi có mạng.',
  'cloud.statusNeedsPin': 'Cần nhập PIN',
  'cloud.enterPinBtn': 'Nhập PIN',
  'cloud.unlockTitle': 'Mở khóa Save cloud',
  'cloud.unlockDesc':
    'Nhập mã PIN cho Save ID đang liên kết để tiếp tục đồng bộ tự động.',
  'cloud.unlockSubmitBtn': 'Mở khóa',
  'cloud.unlockingBtn': 'Đang xác thực...',
  'cloud.overwriteTitle': 'Ghi đè save trên máy?',
  'cloud.overwriteDesc':
    'Thiết bị này đang có save chiến dịch. Tải save từ mây sẽ thay thế tiến trình hiện tại trên máy.',
  'cloud.overwriteExportBtn': 'Xuất save (SV1a) trước',
  'cloud.overwriteConfirmBtn': 'Ghi đè',
  'cloud.overwriteExported': 'Đã xuất bản sao dự phòng: {filename}',

  // Bảng trạng thái dưới radar (G4a-3b)
  'statusBoard.header': 'Trạng thái · Ta {allies} · Địch {enemies}',
  'statusBoard.allyCol': 'Ta',
  'statusBoard.enemyCol': 'Địch',
  'statusBoard.empty': 'Không có hiệu ứng',
  'statusBoard.collapseLabel': 'Thu gọn bảng trạng thái',
  'statusBoard.expandLabel': 'Mở rộng bảng trạng thái',
  'statusBoard.showAll': 'Xem tất cả ({count})',
  'statusBoard.showLess': 'Thu gọn',
  'radar.zoomAll': 'Tất cả',
  'radar.zoomFramesAria': 'Danh sách tàu trong hàng phóng to',

  // Kho đồ (W1b-1)
  'warehouse.title': 'Kho đồ & Hòm đồ',
  'warehouse.boxHeading': 'Hòm đồ {count}/{max}',
  'warehouse.storageHeading': 'Kho đồ {count}/{max}',
  'warehouse.switchBox': 'Hòm đồ ({count}/{max})',
  'warehouse.switchStorage': 'Kho đồ ({count}/{max})',
  'warehouse.slotAll': 'Tất cả slot',
  'warehouse.moveAllUnusedBtn': 'Chuyển tất cả đồ không dùng',
  'warehouse.moveToWarehouseBtn': 'Chuyển sang Kho',
  'warehouse.moveToBoxBtn': 'Lấy ra Hòm',
  'warehouse.emptyBox': 'Hòm đồ không có vật phẩm phù hợp.',
  'warehouse.emptyStorage': 'Kho đồ chưa có vật phẩm phù hợp.',
  'warehouse.equippedCannotMove':
    'Đang lắp trên {gear} — hãy tháo ra trước khi chuyển.',
  'warehouse.toastMoved': 'Đã chuyển {count} món',
  'warehouse.toastSkippedEquipped': '{count} đang lắp',
  'warehouse.toastSkippedProtected': '{count} khóa/yêu thích',
  'warehouse.toastSkippedFull': '{count} không đủ chỗ',
  'warehouse.toastLocked': 'Chỉ dùng ở căn cứ (đang trong trận hoặc vòng lặp).',
  'warehouse.selectManyBtn': 'Chọn nhiều',
  'warehouse.selectedCount': 'Đã chọn {count}',
  'warehouse.selectAllFilteredBtn': 'Chọn tất cả (đang lọc)',
  'warehouse.clearSelectBtn': 'Bỏ chọn',
  'warehouse.equippedCannotTick': 'Đang lắp trên {gear} — không thể chọn.',
  'qs.sourcesLabel': 'Nguồn vật phẩm',
  'qs.sourceBox': 'Hòm đồ ({count})',
  'qs.sourceWarehouse': 'Kho đồ ({count})',
  'qs.sourceTagBox': 'Hòm đồ',
  'qs.sourceTagWarehouse': 'Kho đồ',
  'qs.warehouseBlockedReason':
    'Đang chiến đấu hoặc chạy lặp trận — không thể bán đồ từ Kho đồ (Chỉ dùng ở căn cứ).',
  'qs.noSourceHint': 'Hãy chọn ít nhất 1 nguồn vật phẩm (Hòm đồ hoặc Kho đồ).',
  'map.reason.notFrontline': 'Chưa tiếp giáp lãnh thổ ta',
  'map.reason.rearBase': 'Căn cứ hậu phương, không có giao tranh',
  'map.reason.hidden': 'Chưa phát hiện',
  'map.reason.sourceInactive': 'Nguồn nhiệm vụ/sự kiện không còn hoạt động',
  'battle.kind.assault': 'Tấn công',
  'battle.kind.defend': 'Phòng thủ',
  'battle.kind.patrol': 'Tuần tra',
  'battle.kind.mission': 'Nhiệm vụ',
  'battle.kind.event': 'Sự kiện',
  'battle.kind.pirates': 'Cướp biển',
  'summary.battleKindLine': 'Loại trận: {kind}',
  'admin.campaignIgnoreFrontline': 'Bỏ qua luật tiền tuyến (test)',
  'admin.piratesTitle': 'Cướp biển',
  'admin.piratesEnabled': 'Bật sự cố cướp biển',
  'admin.piratesMaxActive': 'Số điểm tối đa (1–6)',
  'admin.piratesSpawnChance': 'Tỉ lệ phát sinh / tháng (0–1)',
  'admin.piratesEnsureIdle': 'Tự tạo khi rảnh (hết trận đánh)',
  'admin.piratesWeightsTitle': 'Trọng số quy mô (>= 0, không được cả 3 bằng 0)',
  'admin.piratesWeightsInvalid':
    'Trọng số không hợp lệ: các giá trị phải >= 0 và không được tất cả bằng 0.',
  'admin.piratesExpiryMonths': 'Thời hạn (tháng, 1–12)',
  'admin.piratesRewardMult': 'Hệ số thưởng (0.1–5)',
  'admin.piratesSpawnNow': 'Phát sinh ngay',
  'admin.piratesClearAll': 'Xóa tất cả',
  'admin.piratesActiveList': 'Sự cố đang hoạt động ({count}/{max})',
  'admin.piratesEmpty': 'Chưa có sự cố cướp biển nào.',
  'admin.piratesMonthsLeft': 'còn {months} tháng',
  'admin.piratesRemove': 'Xóa',
  'admin.piratesHint':
    'Quy mô khác (1v1..12v12, khác phe) sẽ thêm sau khi nâng trần trận',
  'admin.piratesSpawnedFlash': 'Đã phát sinh 1 sự cố cướp biển',
  'admin.piratesSpawnBlockedFlash':
    'Không thể phát sinh (đã đạt tối đa hoặc không có căn cứ hợp lệ)',
  'admin.piratesClearedFlash': 'Đã xóa toàn bộ sự cố cướp biển',
  'perf.label': 'Hiệu ứng',
  'perf.modeAuto': 'Auto',
  'perf.modeFull': 'Đầy đủ',
  'perf.modeLow': 'Tiết kiệm',
  'perf.activeFull': 'Đang chạy: Đầy đủ',
  'perf.activeLow': 'Đang chạy: Tiết kiệm',
  'perf.toggleTitle': 'Chế độ hiệu ứng: {mode} (bấm để đổi)',
  'shop.tabSupply': 'Vật tư',
  'shop.supplyFamily.hp_kit': 'Sửa chữa',
  'shop.supplyFamily.shield_kit': 'Khiên',
  'shop.supplyFamily.sp_kit': 'SP',
  'shop.supplyFamily.buff': 'Buff',
  'shop.supplyFamily.utility': 'Tiện ích',
  'shop.supplyRemaining': 'còn {count}',
  'shop.supplyOwned': 'có {count}',
  'shop.supplySoldOut': 'Hết hàng',
  'shop.supplyOverCap': 'Vượt tối đa {cap}',
  'shop.supplyOverRemaining': 'Quá số còn ({count})',
  'shop.supplyShortCredits': 'Thiếu CR',
  'shop.supplyShortWp': 'Thiếu WP',
  'shop.supplyEmpty': 'Kho vật tư hiện đang trống.',
  'shop.supplyWpEmpty': 'Khu WP hiện đang trống.',
  'shop.supplyAreaCredit': 'KHU CREDIT ({count})',
  'shop.supplyAreaWp': 'KHU WP ({count})',
  'shop.supplyRefreshCounter': 'Làm mới: {current}/{max}',
  'shop.supplyRefreshBtn': 'Làm mới - {cost}',
  'shop.supplyRefreshLimitHint': 'Chờ {count} trận hoặc sang tháng mới',
  'shop.supplyRefreshSuccess': 'Đã làm mới kho vật tư (-{cost}).',
  'shop.supplyMaxBtn': 'MAX {qty}',
  'shop.supplySellSection': 'Bán lại',
  'shop.supplySellUnit': '{price} CR/cái',
  'shop.supplySellBtn': 'Bán {qty}',
  'shop.supplyBuyNotice': 'Đã mua {qty}× {name} (-{cost} CR).',
  'shop.supplyBuyWpNotice': 'Đã mua {qty}× {name} (-{cost} WP).',
  'shop.supplyBuyFailed': 'Không thể mua vật tư.',
  'shop.supplySellNotice': 'Đã bán {qty}× {name} (+{credits} CR).',
  'shop.supplySellFailed': 'Không thể bán vật tư.',
  'shop.supplyConfirmBuyTitle': 'Xác nhận mua vật tư',
  'shop.supplyConfirmSellTitle': 'Xác nhận bán vật tư',
  'shop.supplyConfirmQty': 'Số lượng',
  'shop.supplyConfirmUnitPrice': 'Đơn giá',
  'shop.supplyConfirmTotal': 'Tổng',
  'shop.supplyConfirmCreditsCurrent': 'Credits hiện có',
  'shop.supplyConfirmWpCurrent': 'WP hiện có',
  'shop.supplyConfirmCreditsAfter': 'Sau giao dịch',
  'shop.supplyConfirmCancel': 'Hủy',
  'shop.supplyConfirmBuyBtn': 'Mua',
  'shop.supplyConfirmSellBtn': 'Bán',
  'shop.supplyConfirmInsufficient': 'Không đủ Credits để thực hiện giao dịch.',
  'shop.supplyConfirmInsufficientWp': 'Không đủ WP để thực hiện giao dịch.',
  'admin.supplyShopTitle': 'Cửa hàng vật tư',
  'admin.supplyShopMinTypes': 'Số loại tối thiểu (1–12)',
  'admin.supplyShopMaxTypes': 'Số loại tối đa (1–12)',
  'admin.supplyShopMinQty': 'Số lượng tối thiểu',
  'admin.supplyShopMaxQty': 'Số lượng tối đa',
  'admin.supplyShopMaxRefreshes': 'Số lần làm mới tối đa (1–10)',
  'admin.supplyShopRefreshBaseCost': 'Phí làm mới cơ bản (0–100,000 CR)',
  'admin.supplyWpPriceDivisor': 'Hệ số chia giá WP (1–100)',
  'admin.supplyWpMinTier': 'Tier tối thiểu khu WP (1–5)',
  'admin.supplyWpDupWeight': 'Trọng số trùng khu WP (0.05–1)',
  'admin.supplyWpMaxCopies': 'Số bản trùng tối đa khu WP (1–5)',
  'admin.supplyShopHint': 'Áp dụng từ lần làm mới kho tiếp theo',
  'admin.supplyShopRestockNow': 'Làm mới kho ngay',
  'admin.supplyEconomyTitle': 'Vật tư',
  'admin.supplyEconomyMaxUses': 'Số lần tối đa mỗi trận (1–20)',
  'admin.supplyEconomySpPriceMult': 'Hệ số giá SP (1–5)',
  'admin.supplyScanCount': 'Số mục tiêu Thiết bị quét (1–5)',
  'admin.supplyStackCap': 'Số lượng tối đa mỗi loại vật tư',
  'admin.supplyStackCapDesc':
    'Giới hạn số lượng tối đa của mỗi loại vật tư, hòm vật tư và rương thẻ (1–999.999.999).',
  'admin.supplyStackCapEx': 'Bộ sửa chữa T1: tối đa {x} cái',
  'admin.supplyEconomyHint': 'Áp dụng ngay cho trận đấu và cửa hàng vật tư',
  'admin.supplyLoadoutSlots': 'Số khe vật tư mang theo (2–8)',
  'admin.supplyLoadoutSlotsDesc': 'Số ô vật tư khác loại mỗi GEAR có thể mang vào trận.',
  'admin.supplyLoadoutSlotsExample': '{n} khe: mang {n} loại vật tư khác nhau vào trận; NPC cũng giới hạn theo số này',
  'admin.supplyUsesPerTurn': 'Số lần dùng vật tư mỗi lượt (1–3)',
  'admin.supplyUsesPerTurnDesc': 'Số vật tư tối đa một đơn vị được dùng trước khi hành động.',
  'admin.supplyUsesPerTurnExample': '{n} lần mỗi lượt: dùng {n} vật tư rồi mới bắn',
  'admin.supplyBuffMultTitle': 'Hệ số buff ATK / DEF / Crit (%)',
  'admin.supplyBuffMultAtk': 'ATK (%)',
  'admin.supplyBuffMultDef': 'DEF (%)',
  'admin.supplyBuffMultCrit': 'Crit (%)',
  'admin.supplyBuffMultExample': 'Bộ T3: ATK +16% x {atkMult}% = +{atkResult}% · DEF +16% x {defMult}% = +{defResult}% · Crit +8 x {critMult}% = +{critResult} trong 3 lượt',
  'admin.enemyLevelTitle': 'Cấp độ địch theo loại trận',
  'admin.enemyLevelHint': 'Độ lệch so với cấp GEAR đang dùng (mission/event dùng dải Tấn công).',
  'admin.enemyLevelReset': 'Khôi phục mặc định',
  'admin.enemyLevelPeakChance': 'Tỉ lệ đỉnh (%)',
  'admin.enemyLevelCapOverMax': 'Trần cấp vượt Max (+)',
  'admin.enemyLevelMin': 'Min',
  'admin.enemyLevelMax': 'Max',
  'admin.enemyLevelPeak': 'Đỉnh',
  'admin.enemyLevelKindPatrol': 'Tuần tra',
  'admin.enemyLevelKindPirate': 'Cướp biển',
  'admin.enemyLevelKindAssault': 'Tấn công',
  'admin.enemyLevelKindDefend': 'Phòng thủ',
  'admin.enemyLevelKindBoss': 'Boss',
  'admin.supplyLimitMultTitle': 'Hệ số giới hạn dùng theo phe & loại trận (1–10)',
  'admin.supplyLimitMultReset': 'Khôi phục mặc định',
  'admin.supplyLimitAssaultAttacker': 'Tấn công · Phe ta',
  'admin.supplyLimitAssaultDefender': 'Tấn công · Địch',
  'admin.supplyLimitDefendDefender': 'Phòng thủ · Phe ta',
  'admin.supplyLimitDefendAttacker': 'Phòng thủ · Địch',
  'admin.supplyLimitBossEscort': 'Boss · Hộ tống',
  'admin.supplyLimitBossPlayers': 'Boss · Phe ta',
  'map.preview.allyLabel': 'PHE TA',
  'map.preview.enemyLabel': 'ĐỊCH',
  'map.preview.shipsLv': '{size} tàu · Lv {level}',
  'map.preview.shipsLvRange': '{size} tàu · Lv {min}-{max}',
  'map.preview.bossTag': 'Boss',
  'map.preview.mixLabel': 'Đội hình',
  'map.preview.rewardLabel': 'Thưởng ước tính',
  'map.preview.highDangerWarn': 'Cảnh báo: Địch vượt +{diff} cấp',
  'battle.levelBadge': 'Cấp {level}',
  'admin.turnPhaseTitle': 'Lượt 3 bước',
  'admin.turnPhaseMaxStep2': 'Số skill bước 2 (buff) tối đa mỗi lượt',
  'admin.stealthLidarDetectMin': 'Lidar phát hiện tối thiểu (1–10)',
  'admin.stealthLidarDetectMax': 'Lidar phát hiện tối đa (1–10)',
  'battle.turnStep.prefix': 'Lượt:',
  'battle.turnStep.supply': 'Vật tư',
  'battle.turnStep.buff': 'Buff',
  'battle.turnStep.action': 'Hành động',
  'battle.turnStep.attackShort': 'Đánh',
  'battle.turnStep.step2Full': 'Buff tiếp theo tính là hành động chính',
  'admin.prestageEnabled': 'Bật Pre-stage đầu trận (buff sẵn & chờ xác nhận)',
  'admin.prestageCountdownSec': 'Đếm ngược tự vào trận (giây)',
  'admin.prestageGroupFromSize': 'Gom nhóm Pre-stage khi mỗi phe hơn (GEAR)',
  'admin.prestageEnemyBagHintLevel': 'Cấp tình báo thấy túi vật tư địch có/không',
  'admin.prestageEnemyBagHintEx': 'Tình báo cấp {level} trở lên: thấy có/không mang vật tư',
  'admin.prestageEnemyBagHintNeverEx': 'Cấp 4: không bao giờ hiện gợi ý có/không mang vật tư',
  'admin.prestageEnemyBagCountLevel': 'Cấp tình báo thấy số lượt vật tư địch',
  'admin.prestageEnemyBagCountEx': 'Tình báo cấp {level} trở lên: thấy số lượt',
  'admin.prestageEnemyBagCountNeverEx': 'Cấp 4: không bao giờ hiện số lượt vật tư',
  'admin.prestageIntelMovedNote':
    'Đã chuyển sang Quốc gia > Phe địch > Tình báo theo cấp',
  'prestage.title': 'Chuẩn bị trận',
  'prestage.overviewDesktop': 'Tổng quan: TA {ally} GEAR | ĐỊCH {enemy} GEAR',
  'prestage.overviewPhone': 'Ta {ally} | Địch {enemy}',
  'prestage.mixPrefix': 'gồm: {mix}',
  'prestage.sideAlly': 'Phe ta',
  'prestage.sideEnemy': 'Phe địch',
  'prestage.tabAlly': 'Ta',
  'prestage.tabEnemy': 'Địch',
  'prestage.commanderEmpty': 'Chưa có chỉ huy',
  'prestage.classGroupLine': '{className} ×{count}  Lv {min}~{max} (TB {avg})',
  'prestage.supplyBagTitle': 'Túi vật tư',
  'prestage.supplyBagTeamTitle': 'Túi vật tư (cả phe)',
  'prestage.supplyBagEmpty': 'Trống',
  'prestage.supplyFamily.hp_kit': 'HP',
  'prestage.supplyFamily.shield_kit': 'Khiên',
  'prestage.supplyFamily.sp_kit': 'SP',
  'prestage.supplyFamily.buff': 'Buff',
  'prestage.supplyFamily.utility': 'Tiện ích',
  'prestage.buffsAppliedHeader': 'Buff đầu trận đã áp dụng: {count}',
  'prestage.buffFromCaster': '{buff} (từ {caster})',
  'prestage.activeEventsTitle': 'SỰ KIỆN ĐANG ÁP DỤNG',
  'prestage.enemyStatusHidden': '(ẩn)',
  'prestage.enemyIntelNone': 'Không có tình báo',
  'prestage.enemyBagTitle': 'Túi vật tư địch',
  'prestage.enemyBagEmpty': 'không mang vật tư',
  'prestage.enemyBagRecovery.hp': 'Hồi máu',
  'prestage.enemyBagRecovery.shield': 'Giáp',
  'prestage.enemyBagRecovery.sp': 'SP',
  'prestage.enemyBagRecovery.other': 'Khác',
  'prestage.enemyBagUsesLeft': 'còn {count} lượt',
  'prestage.enemyBagHasSupplies': 'có mang vật tư',
  'prestage.enemyBagNone': 'không mang',
  'prestage.enemyIntelLevelChip': 'Tình báo cấp {level}',
  'prestage.confirm': 'Vào trận',
  'prestage.confirmCountdown': 'Vào trận ({sec}s)',
  'prestage.cancel': 'Hủy',
  'prestage.headerInfoLine': '{baseName} · {baseType} · {ally} v {enemy}',
  'prestage.headerSubAssault': 'Ta tấn công {baseName}',
  'prestage.headerSubDefend': 'Ta phòng thủ {baseName}',
  'prestage.baseType.outpost': 'Tiền đồn',
  'prestage.baseType.colony': 'Thuộc địa',
  'prestage.baseType.relay': 'Trạm tiếp sóng',
  'prestage.baseType.fortress': 'Pháo đài',
  'prestage.baseType.shipyard': 'Xưởng tàu',
  'prestage.baseType.capital': 'Thủ phủ',
  'prestage.baseType.logistics_hub': 'Trung tâm logistics',
  'prestage.baseType.transit_station': 'Trạm trung chuyển',
  'prestage.baseType.mining_station': 'Trạm khai khoáng',
  'prestage.baseType.research_station': 'Trạm nghiên cứu',
  'prestage.baseType.habitat_station': 'Trạm dân cư',
  'prestage.baseType.hightech_station': 'Trạm công nghệ cao',
  'prestage.baseType.trade_station': 'Trạm thương mại',
  'prestage.baseType.gate_station': 'Cổng không gian',
  'prestage.baseType.fire_platform': 'Trạm hỏa lực',
  'prestage.baseType.medical_station': 'Trạm quân y',
  'admin.npcSupplyTitle': 'Vật tư NPC & Quân nhu khu vực',
  'admin.npcSupplyHint': 'Áp dụng từ trận sau',
  'admin.npcSupplyEnabled': 'Bật vật tư NPC trong trận',
  'admin.npcSupplyEmergencyEnabled': 'Bật tiếp tế khẩn cấp trong trận',
  'admin.npcSupplyQtyMin': 'Số lượng tối thiểu / loại',
  'admin.npcSupplyQtyMax': 'Số lượng tối đa / loại',
  'admin.npcSupplyTypesMin': 'Số loại tối thiểu / NPC',
  'admin.npcSupplyTypesMax': 'Số loại tối đa / NPC',
  'admin.npcSupplyMaxPerType': 'Giới hạn mỗi loại / trận (chung)',
  'admin.npcSupplyEmptyMobPct': 'Tỉ lệ quái không mang vật tư (%)',
  'admin.npcSupplyThreshHp': 'Ngưỡng dùng HP (%)',
  'admin.npcSupplyThreshShield': 'Ngưỡng dùng Khiên (%)',
  'admin.npcSupplyThreshSp': 'Ngưỡng dùng SP (%)',
  'admin.npcSupplyDrainPerBattle': 'Tiêu hao quân nhu / trận',
  'admin.npcSupplyRegenPerMonth': 'Hồi quân nhu / tháng',
  'admin.npcSupplyRefillAll': 'Nạp đầy quân nhu mọi khu vực',
  'admin.npcSupplyRefillAllDone': 'Đã nạp đầy 100% quân nhu cho mọi khu vực',
  'popup.evaded': 'NÉ',
  'popup.evade_all': 'NÉ',
  'popup.barrel_roll': 'LƯỢN VÒNG',
  'popup.counter': 'PHẢN ĐÒN',
  'popup.counter_ready': 'TƯ THẾ PHẢN ĐÒN',
  'popup.stealth': 'TÀNG HÌNH',
  'popup.camo': 'NGỤY TRANG',
  'popup.revealed': 'LỘ DIỆN',
  'popup.shd_break': 'VỠ KHIÊN',
  'popup.shd_crack': 'NỨT KHIÊN',
  'popup.slow': 'LÀM CHẬM',
  'popup.silenced': 'KHÓA KỸ NĂNG',
  'popup.redline_fury': 'CUỒNG NỘ',
  'popup.burn': 'THIÊU ĐỐT',
  'popup.charging': 'ĐANG NẠP',
  'popup.purified': 'THANH TẨY',
  'popup.full_recovery': 'HỒI PHỤC HOÀN TOÀN',
  'popup.siege_on': 'NEO PHÁO',
  'popup.siege_off': 'NEO PHÁO',
  'popup.fortress_on': 'GIÁP PHÁO ĐÀI',
  'popup.fortress_off': 'GIÁP PHÁO ĐÀI',

  // Admin CP — Tab Chiến đấu có thể thu gọn (ADM-UI1)
  'admin.collapseAll': 'Thu gọn tất cả',
  'admin.expandAll': 'Mở rộng tất cả',
  'admin.battleSection.battleSize.title': 'Quy mô trận',
  'admin.battleSection.battleSize.desc':
    'Chọn số tàu hai phe trong một trận; để trống = theo cấp độ',
  'admin.battleSection.cheats.title': 'Chế độ thử nghiệm',
  'admin.battleSection.cheats.desc':
    'Bật để thử nhanh: bất tử, một đòn hạ gục, luôn thắng, ép trùm',
  'admin.battleSection.enrage.title': 'Cuồng nộ (chống trận kéo dài)',
  'admin.battleSection.enrage.desc':
    'Tăng dồn 3 giai đoạn cuồng nộ cho cả hai phe khi trận kéo dài nhiều vòng',
  'admin.battleSection.activeSlots.title': 'Ô kỹ năng chủ động',
  'admin.battleSection.activeSlots.desc':
    'Số ô chủ động mở sẵn, chu kỳ cấp mở thêm và trần tối đa mỗi Gear',
  'admin.battleSection.passiveSlots.title': 'Ô kỹ năng nội tại',
  'admin.battleSection.passiveSlots.desc':
    'Số ô nội tại mở sẵn, chu kỳ cấp mở thêm và giới hạn tối đa mỗi Gear',
  'admin.battleSection.skillTiers.title': 'Cấp bậc kỹ năng',
  'admin.battleSection.skillTiers.desc':
    'Số kỹ năng Credit / Thẻ theo hệ và loại, hệ số quy đổi WP và nhân giá thẻ',
  'admin.skillTiers.active': 'Chủ động',
  'admin.skillTiers.passive': 'Bị động',
  'admin.skillTiers.creditCount': 'Số Credit',
  'admin.skillTiers.cardCount': 'Số Thẻ',
  'admin.skillTiers.wpDerived': 'WP: {count}',
  'admin.skillTiers.strikerPassiveLive': 'Striker passive: {items}',
  'admin.skillTiers.wpFactorLabel': 'Hệ số chi phí WP (skillWpCostFactor)',
  'admin.skillTiers.wpFactorDesc':
    'Tỉ lệ quy đổi từ chi phí Credit sang WP cho kỹ năng bậc WP (0.0001–1)',
  'admin.skillTiers.wpFactorExample': 'Nâng kỹ năng 5000 Credits = {wp} WP',
  'admin.skillTiers.cardPriceMultLabel': 'Hệ số giá thẻ & WP (skillCardPriceMult)',
  'admin.skillTiers.cardPriceMultDesc':
    'Nhân giá WP của mọi thẻ kỹ năng trong shop và chi phí học bậc WP (0.1–999.999.999)',
  'admin.skillTiers.cardPriceExample': 'Thẻ Special 1000 WP -> {wp} WP',
  'admin.skillTiers.resetBtn': 'Khôi phục mặc định',
  'admin.cardShop.title': 'Thẻ kỹ năng ở Chợ WP',
  'admin.cardShop.sectionDesc':
    'Thẻ mở khóa kỹ năng xuất hiện ngẫu nhiên sau mỗi lần làm mới dựa theo cấp mở kỹ năng',
  'admin.cardShop.enabled': 'Bật xuất hiện ngẫu nhiên theo tỉ lệ (tắt = hiện toàn bộ thẻ)',
  'admin.cardShop.activeTitle': 'Thẻ kỹ năng Chủ động',
  'admin.cardShop.passiveTitle': 'Thẻ kỹ năng Bị động',
  'admin.cardShop.baseRatePct': 'Tỉ lệ gốc (%)',
  'admin.cardShop.stepPct': 'Giảm mỗi bước (%)',
  'admin.cardShop.stepLevels': 'Mỗi N cấp mở khóa giảm 1 bước',
  'admin.cardShop.minRatePct': 'Tỉ lệ tối thiểu (%)',
  'admin.cardShop.exBase': 'Skill mở Lv1: tỉ lệ = {rate}% mỗi lần làm mới',
  'admin.cardShop.exStep': 'Skill mở Lv30: tỉ lệ = {base} - {step} × {steps} = {rate}% mỗi lần làm mới',
  'admin.cardShop.exStepLevels': 'Skill mở Lv{lv} (2 bước): tỉ lệ = {rate}% mỗi lần làm mới',
  'admin.cardShop.exMin': 'Skill mở Lv100: tỉ lệ = {rate}% mỗi lần làm mới (tối thiểu {min}%)',
  'admin.cardShop.expectedSummary': 'Kỳ vọng ~{expected} thẻ mỗi lần làm mới (hiện {current} thẻ)',
  'admin.cardShop.rerollBtn': 'Làm mới chợ thẻ ngay (test)',
  'admin.cardShop.rerollDone': 'Đã làm mới chợ thẻ WP: {count} thẻ xuất hiện.',
  'admin.cardShop.resetBtn': 'Khôi phục mặc định',
  'admin.cardShop.resetDone': 'Đã khôi phục mặc định cấu hình chợ thẻ WP.',
  'admin.cardShop.chestsTitle': 'Hòm thẻ kỹ năng',
  'admin.cardShop.chestsEnabled': 'Bật xuất hiện hòm thẻ kỹ năng trong Chợ WP',
  'admin.cardShop.chestFactorLabel': 'Hệ số xuất hiện hòm (× tỉ lệ gốc)',
  'admin.cardShop.chestPriceMultLabel': 'Hệ số giá WP hòm (× giá trung bình thẻ)',
  'admin.cardShop.exChestChance': '{kindLabel} gốc {base}% × {factor} = {chance}% mỗi lần làm mới có 1 hòm',
  'admin.cardShop.exChestPrice': 'Giá hòm {kindShort} ≈ {price} WP (trung bình {count} thẻ × {priceMult})',
  'admin.cardShop.giveActiveChestBtn': 'Tặng hòm chủ động (test)',
  'admin.cardShop.givePassiveChestBtn': 'Tặng hòm bị động (test)',
  'admin.cardShop.giveChestDone': 'Đã tặng +1 {name} vào Kho đồ.',
  'admin.cardShop.giveChestFull': 'Kho {name} đã đầy ({cap}/{cap}).',
  'admin.battleSection.enemyLevel.title': 'Cấp độ kẻ địch',
  'admin.battleSection.enemyLevel.desc':
    'Chỉnh tỉ lệ địch vượt cấp, trần vượt cấp và khoảng cấp theo từng loại trận',
  'admin.battleSection.shieldRegen.title': 'Hồi khiên & Phá khiên',
  'admin.battleSection.shieldRegen.desc':
    'Tỉ lệ hồi khiên mỗi lượt theo SPIRIT, phạt khi trúng đòn và hệ số khiên nứt',
  'admin.battleSection.npcSupply.title': 'Vật tư NPC & Quân nhu khu vực',
  'admin.battleSection.npcSupply.desc':
    'Cấp phát vật tư cho NPC, ngưỡng tự dùng và mức tiêu hao/hồi kho khu vực',
  'admin.battleSection.npcBuffCards.title': 'Thẻ buff NPC',
  'admin.battleSection.npcBuffCards.desc':
    'NPC mô phỏng người chơi dùng thẻ buff trong trận này; không lưu, không tốn thẻ, không có thẻ EXP.',
  'admin.npcBuffTitle': 'Thẻ buff NPC trong trận',
  'admin.npcBuffDesc':
    'NPC mô phỏng người chơi dùng thẻ buff trong trận này; không lưu, không tốn thẻ, không có thẻ EXP.',
  'admin.npcBuffEnabled': 'Bật NPC dùng thẻ buff',
  'admin.npcBuffIncludeBoss': 'Boss được x2 xác suất (tối đa 100%) & +1 cấp thẻ',
  'admin.npcBuffIncludeStructure': 'Pháo đài / công trình cũng dùng thẻ',
  'admin.npcBuffAllyChancePct': 'Xác suất phe Đồng minh (%)',
  'admin.npcBuffEnemyChancePct': 'Xác suất phe Địch (%)',
  'admin.npcBuffMinLevel': 'Cấp tối thiểu bắt đầu dùng thẻ',
  'admin.npcBuffMaxTier': 'Trần cấp thẻ tối đa (T1–T5)',
  'admin.npcBuffLevelPerTier': 'Số cấp để tăng +1 trần T',
  'admin.npcBuffMaxKindsPerUnit': 'Số loại thẻ tối đa / NPC',
  'admin.npcBuffKindsLabel': 'Loại thẻ NPC được phép dùng (không có EXP)',
  'admin.npcBuffExAllyChance': 'Ví dụ: Đồng minh Lv{lv} có {pct}% cơ hội kích hoạt thẻ khi vào trận.',
  'admin.npcBuffExEnemyChance': 'Ví dụ: Địch thường Lv{lv} có {pct}%; Boss Lv{lv} có {bossPct}% cơ hội.',
  'admin.npcBuffExMinLevel': 'Ví dụ: Lv{below} trở xuống không có thẻ; từ Lv{at} trở lên mới bắt đầu dùng.',
  'admin.npcBuffExMaxTier': 'Ví dụ: Địch Lv{highLv} tối đa T{cap}; Boss Lv{highLv} tối đa T{bossCap} (trần 5).',
  'admin.npcBuffExLevelPerTier':
    'Ví dụ: Địch Lv{exLv}: tối đa T{cap} (1 + ({exLv}-{minLevel})/{step}), tối đa {maxKinds} loại thẻ, xác suất {chance}%.',
  'admin.npcBuffExMaxKinds':
    'Ví dụ: Mỗi NPC trúng thẻ nhận 1–{maxKinds} loại khác nhau (trong {enabledKinds} loại đang bật).',
  'admin.battleSection.voice.title': 'Thoại trong trận',
  'admin.battleSection.voice.desc':
    'Bật/tắt, cooldown, giới hạn mỗi vòng và xác suất câu thoại theo từng tình huống chiến đấu.',
  'admin.voiceTitle': 'Thoại trong trận',
  'admin.voiceDesc':
    'Bật/tắt, cooldown, giới hạn mỗi vòng và xác suất câu thoại theo từng tình huống chiến đấu.',
  'admin.voiceReset': 'Mặc định',
  'admin.voiceEnabled': 'Bật/tắt thoại',
  'admin.voiceCooldown': 'Cooldown (số hành động của chính đơn vị)',
  'admin.voiceMaxPerRound': 'Tối đa câu/vòng',
  'admin.voiceChancesLabel': 'Xác suất theo tình huống (%)',
  'admin.voiceExCooldown': 'Một đơn vị nói xong phải hành động thêm {n} lần mới nói tiếp',
  'admin.voiceExCooldownZero': 'Đơn vị có thể nói liên tiếp ở mọi hành động (vẫn theo giới hạn vòng)',
  'admin.voiceExMaxPerRound': 'Tối đa {n} câu thoại mỗi vòng cho cả trận',
  'admin.voiceExTriggerChance':
    'Cứ 10 lần {noun} thì khoảng {count} lần có câu thoại (nếu chưa hết giới hạn vòng/cooldown)',
  'admin.voiceExLowHpChance':
    'Cứ 10 lần {noun} thì khoảng {count} lần có câu thoại (mỗi đơn vị tối đa 1 lần/trận)',
  'admin.voiceExOutcomeChance':
    'Mỗi trận kết thúc có {pct}% xác suất 1 đơn vị {noun} nói 1 câu cuối trận',
  'admin.voiceTrigger.startTaunt': 'Khiêu khích đầu trận',
  'admin.voiceTrigger.skillAttack': 'Dùng kỹ năng tấn công',
  'admin.voiceTrigger.skillSupport': 'Dùng kỹ năng hỗ trợ',
  'admin.voiceTrigger.supplyUse': 'Dùng vật tư',
  'admin.voiceTrigger.kill': 'Hạ gục',
  'admin.voiceTrigger.crit': 'Đòn chí mạng',
  'admin.voiceTrigger.evade': 'Né đòn',
  'admin.voiceTrigger.lowHp': 'Máu thấp',
  'admin.voiceTrigger.shieldBreak': 'Vỡ khiên',
  'admin.voiceTrigger.allyDown': 'Đồng đội gục',
  'admin.voiceTrigger.win': 'Thắng',
  'admin.voiceTrigger.lose': 'Thua',
  'admin.voiceNoun.startTaunt': 'mở trận (phe địch)',
  'admin.voiceNoun.skillAttack': 'dùng kỹ năng tấn công',
  'admin.voiceNoun.skillSupport': 'dùng kỹ năng hỗ trợ',
  'admin.voiceNoun.supplyUse': 'dùng vật tư',
  'admin.voiceNoun.kill': 'hạ gục',
  'admin.voiceNoun.crit': 'đòn chí mạng',
  'admin.voiceNoun.evade': 'né đòn',
  'admin.voiceNoun.lowHp': 'máu thấp (<25%)',
  'admin.voiceNoun.shieldBreak': 'vỡ khiên',
  'admin.voiceNoun.allyDown': 'đồng đội gục',
  'admin.voiceNoun.win': 'phe thắng',
  'admin.voiceNoun.lose': 'phe thua',
  'admin.battleSection.spEconomy.title': 'Kinh tế SP, Flux & Lidar',
  'admin.battleSection.spEconomy.desc':
    'Hồi SP theo SPIRIT, hệ số chi phí theo lớp, bảng Flux Transfer và phạm vi Lidar',
  'admin.battleSection.turnPhase.title': 'Lượt 3 bước & Chuẩn bị trận',
  'admin.battleSection.turnPhase.desc':
    'Số kỹ năng buff bước 2 tối đa mỗi lượt và hộp thoại chuẩn bị trước trận',
  'admin.battleSection.supplyShop.title': 'Cửa hàng vật tư',
  'admin.battleSection.supplyShop.desc':
    'Số loại, số lượng bán bằng Credit, giới hạn làm mới và quy đổi giá khu WP',
  'admin.battleSection.supplyEconomy.title': 'Giới hạn vật tư mỗi trận',
  'admin.battleSection.supplyEconomy.desc':
    'Giới hạn lượt dùng vật tư, hệ số giá SP, số mục tiêu quét và bội số theo phe',
  'admin.battleSection.rewardMult.title': 'Hệ số phần thưởng',
  'admin.battleSection.rewardMult.desc':
    'Nhân lượng EXP, Credit và chiến lợi phẩm nhận được sau mỗi trận thắng',
  'admin.battleSection.statusDefaults.title': 'Mặc định hiển thị trạng thái',
  'admin.battleSection.statusDefaults.desc':
    'Kiểu huy hiệu và số hàng trạng thái mặc định cho điện thoại và máy tính',
  'admin.battleSection.cardPopup.title': 'Popup nổi (Card & Radar)',
  'admin.battleSection.cardPopup.desc':
    'Tốc độ bay, vùng đáp tâm thẻ và cỡ chữ popup ở chế độ Card và Radar',
  'admin.battleSection.logRounds.title': 'Log trận',
  'admin.battleSection.logRounds.desc':
    'Số vòng gần nhất tự mở sẵn khi xem log chiến đấu; các vòng cũ hơn gập lại',
  'admin.logExpandedRecentRounds': 'Số vòng gần nhất mở sẵn',
  'admin.logExpandedRecentRoundsExample':
    '{n} → vòng mới nhất và {prev} vòng trước mở sẵn, các vòng cũ gập lại.',
  'admin.battleSection.cardFrames.title': 'Khung tàu (trận vừa và lớn)',
  'admin.battleSection.cardFrames.desc':
    'Số khung tàu mỗi hàng ở chế độ Thẻ khi quy mô trận vừa (9–20) hoặc lớn (>20)',
  'admin.cardFramesPerRowDesktop': 'Số khung mỗi hàng (PC)',
  'admin.cardFramesPerRowPhone': 'Số khung mỗi hàng (điện thoại)',
  'admin.cardFramesPerRowExample': '{n} khung/hàng → mỗi khung khoảng {px}px',
  'admin.cardFramesPerRowNarrowWarn':
    'Khung quá hẹp, tên tàu và thanh máu sẽ khó đọc',
  'unitFrame.barAria': 'HP {hp}/{maxHp} · Khiên {shield}/{maxShield}',
  'battle.rowSummary': '{row} · {count} tàu · HP {hp}%',
  'battle.rowSummaryDeadSuffix': ' · {dead} tàu chết',
  'battle.rowActorDotAria': 'Đang tới lượt trong hàng',
  'battle.rowSelectedDotAria': 'Đang chọn tàu trong hàng',
  'admin.battleSection.liveBattle.title': 'Điều khiển trận đang diễn ra',
  'admin.battleSection.liveBattle.desc':
    'Nhảy nhanh tới vòng bất kỳ hoặc ép thắng ngay trong trận chiến hiện tại',
  'admin.fieldDesc.battleSizeOverride':
    'Ép số tàu mỗi bên (4v4, 6v6, 8v8); Mặc định = theo khu vực',
  'admin.fieldDesc.battleLevelOffset':
    'Cộng hoặc trừ thẳng vào cấp đội hình địch; để trống = theo bảng cấp',
  'admin.fieldDesc.skillMaxLevel':
    'Giới hạn cấp nâng tối đa cho mọi kỹ năng chủ động và nội tại',
  'admin.fieldDesc.passiveScaleAfter5':
    'Tỉ lệ tăng thêm mỗi cấp sau Lv.5 so với mức tăng của 5 cấp đầu',
  'admin.fieldDesc.restorePctCap':
    'Giới hạn phần trăm HP/Khiên tối đa mỗi lần hồi từ kỹ năng',
  'admin.fieldDesc.noticeDurationSec':
    'Thời gian tự ẩn banner thông báo; nhập 0 để không tự đóng',
  'admin.fieldDesc.boxCapacity':
    'Số ô vật phẩm tối đa mang theo trong Hòm đồ (20–1000)',
  'admin.fieldDesc.warehouseCapacity':
    'Số ô lưu trữ tối đa trong Kho đồ căn cứ (100–2000)',
  'admin.fieldDesc.godMode':
    'Tàu phe ta không bị mất HP hoặc Khiên khi nhận sát thương',
  'admin.fieldDesc.oneHitKills':
    'Mọi đòn đánh của phe ta kết liễu mục tiêu ngay lập tức',
  'admin.fieldDesc.alwaysWin':
    'Tự động xử thắng trận ngay khi bắt đầu hoặc kết thúc lượt đầu',
  'admin.fieldDesc.forceBoss':
    'Luôn sinh Boss ở trận tiếp theo bất kể loại khu vực',
  'admin.fieldDesc.passiveSlotsInitial':
    'Số ô nội tại mở khóa sẵn ngay từ Lv.1',
  'admin.fieldDesc.passiveSlotsEveryLevels':
    'Cứ tăng thêm từng này cấp Gear sẽ mở thêm 1 ô nội tại',
  'admin.fieldDesc.passiveSlotsMax':
    'Tổng số ô nội tại tối đa một Gear có thể lắp',
  'admin.fieldDesc.activeSlotsInitial':
    'Số ô chủ động mở khóa sẵn ngay từ Lv.1',
  'admin.fieldDesc.activeSlotsEveryLevels':
    'Cứ tăng thêm từng này cấp Gear sẽ mở thêm 1 ô chủ động',
  'admin.fieldDesc.activeSlotsMax':
    'Tổng số ô chủ động tối đa một Gear có thể lắp (trần 9)',
  'admin.fieldDesc.turnPhaseMaxStep2':
    'Số skill buff (bước 2) được dùng trước khi chuyển sang hành động chính',
  'admin.fieldDesc.prestageEnabled':
    'Hiện hộp thoại chuẩn bị và tự áp dụng buff đầu trận trước khi đánh',
  'admin.fieldDesc.prestageCountdownSec':
    'Số giây đếm ngược trước khi tự động vào trận ở màn chuẩn bị',
  'admin.fieldDesc.prestageGroupFromSize':
    'Tự gom hiển thị theo lớp tàu khi mỗi phe có từ số lượng này trở lên',
  'admin.fieldDesc.prestageEnemyBagHintLevel':
    'Cấp tình báo tối thiểu (0–4, 4 = không bao giờ) để biết địch có mang vật tư hay không',
  'admin.fieldDesc.prestageEnemyBagCountLevel':
    'Cấp tình báo tối thiểu (0–4, 4 = không bao giờ) để thấy tổng số lượt vật tư của địch',
  'admin.fieldDesc.rewardMultiplier':
    'Chọn hệ số nhân 1x, 2x, 5x hoặc 10x cho phần thưởng chiến thắng',
  'admin.fieldDesc.statusBadgeLayout':
    'Vị trí mũi tên tăng/giảm và số lượt còn lại trên icon trạng thái',
  'admin.fieldDesc.statusPhoneRows':
    'Số hàng icon trạng thái hiển thị cho đơn vị thường trên điện thoại',
  'admin.fieldDesc.statusDesktopRows':
    'Số hàng icon trạng thái hiển thị cho đơn vị thường trên máy tính',
  'admin.fieldDesc.statusPlayerPhoneRows':
    'Số hàng icon trạng thái của tàu người chơi trên điện thoại',
  'admin.fieldDesc.statusPlayerDesktopRows':
    'Số hàng icon trạng thái của tàu người chơi trên máy tính',
  'admin.fieldDesc.liveSkipRound':
    'Đặt trực tiếp số vòng của trận đang mở để kiểm thử hiệu ứng cuối trận',
  'admin.fieldDesc.liveForceWin':
    'Kết thúc trận hiện tại với phần thắng thuộc về phe ta ngay lập tức',

  // Admin CP — Thưởng trận (ECON-LOSS-a)
  'admin.battleSection.battleRewards.title': 'Thưởng trận',
  'admin.battleSection.battleRewards.desc':
    'Hỗ trợ quốc gia cho Gear cấp thấp khi thắng và phần thưởng có trần khi thua/rút lui',
  'admin.battleRewards.headerNote':
    'Cấu hình hỗ trợ quốc gia khi thắng và tỉ lệ/trần thưởng khi thua hoặc rút lui',
  'admin.battleRewards.reset': 'Khôi phục mặc định',
  'admin.battleRewards.exWinLv1':
    'Level 1 thắng: EXP {expPct}%, Credit/WP {creditWpPct}%',
  'admin.battleRewards.exDefeatCap':
    'Thua: tối đa {capPct}% phần thưởng thắng',
  'admin.battleRewards.supportMaxLevel.title': 'Cấp tối đa nhận hỗ trợ quốc gia',
  'admin.battleRewards.supportMaxLevel.desc':
    'Gear từ cấp này trở xuống nhận thêm EXP, Credit và WP địch khi thắng (0–100)',
  'admin.battleRewards.supportExpPerLevelPct.title':
    '% EXP thêm mỗi cấp dưới mức',
  'admin.battleRewards.supportExpPerLevelPct.desc':
    'Cộng vào hệ số EXP thắng cho mỗi cấp dưới (cấp tối đa + 1) (0–500)',
  'admin.battleRewards.supportCreditWpPerLevelPct.title':
    '% Credit/WP thêm mỗi cấp dưới mức',
  'admin.battleRewards.supportCreditWpPerLevelPct.desc':
    'Cộng vào Credit và WP địch (không nhân WP thưởng chiếm căn cứ) (0–500)',
  'admin.battleRewards.defeatExpPct.title': '% EXP địch đã hạ khi thua',
  'admin.battleRewards.defeatExpPct.desc':
    'Tỉ lệ EXP nhận từ địch đã hạ khi thua; nhập 0 để tắt EXP khi thua (0–100)',
  'admin.battleRewards.defeatCreditPct.title': '% Credit địch đã hạ khi thua',
  'admin.battleRewards.defeatCreditPct.desc':
    'Tỉ lệ Credit nhận từ địch đã hạ khi thua; nhập 0 để tắt Credit khi thua (0–100)',
  'admin.battleRewards.defeatWpPct.title': '% WP địch đã hạ khi thua',
  'admin.battleRewards.defeatWpPct.desc':
    'Tỉ lệ WP nhận từ địch đã hạ khi thua; nhập 0 để tắt WP khi thua (0–100)',
  'admin.battleRewards.defeatMaxPctOfVictory.title':
    'Trần phần thưởng thua (% thắng)',
  'admin.battleRewards.defeatMaxPctOfVictory.desc':
    'Giới hạn tối đa mỗi loại thưởng khi thua so với giá trị thắng đầy đủ (0–100)',
  'admin.battleRewards.retreatRewardPct.title': '% thưởng khi rút lui',
  'admin.battleRewards.retreatRewardPct.desc':
    'Phần trăm giữ lại trên phần thưởng thua (sau khi áp trần) khi rút lui (0–100)',

  // Admin CP — Thua & rút lui (ECON-LOSS-b)
  'admin.battleSection.battlePenalty.title': 'Thua & rút lui',
  'admin.battleSection.battlePenalty.desc':
    'Phạt EXP/Credit/WP khi rút lui và phí sửa chữa sau thua hoặc rút lui',
  'admin.battlePenalty.headerNote':
    'Cấu hình hình phạt rút lui và ngưỡng miễn phí/trần phí sửa chữa',
  'admin.battlePenalty.reset': 'Khôi phục mặc định',
  'admin.battlePenalty.exRetreat':
    'Level {level}, {expPct}% EXP, tối đa {need}: rút lui phạt {creditPen} CR + {wpPen} WP',
  'admin.battlePenalty.exDefeat':
    'Thua: Lv{level}, max EXP {need}, hệ số {factor} → trừ {expPen} EXP',
  'admin.battlePenalty.exRepairSummary':
    'Hỗ trợ sửa chữa: Thua Lv≤{defeatLv} tối đa {defeatMax} CR; Rút lui Lv≤{retreatLv} tối đa {retreatMax} CR (không trần)',
  'admin.battlePenalty.retreatGroupTitle': 'Phạt rút lui',
  'admin.battlePenalty.defeatGroupTitle': 'Phạt khi thua',
  'admin.battlePenalty.defeatFreeLevel.title': 'Cấp miễn phạt EXP khi thua',
  'admin.battlePenalty.defeatFreeLevel.desc':
    'Gear từ cấp này trở xuống khi thua không bị trừ EXP (với mức 0 hoặc thấp hơn hệ số vẫn miễn)',
  'admin.battlePenalty.defeatFreeLevel.ex':
    'Ví dụ: Lv{freeLv} → miễn phạt EXP; Lv{aboveLv} → bắt đầu trừ EXP nếu hệ số > 0',
  'admin.battlePenalty.defeatExpPenaltyFactor.title':
    'Hệ số phạt EXP khi thua (0–5)',
  'admin.battlePenalty.defeatExpPenaltyFactor.desc':
    'Nhân với % EXP phạt rút lui; đặt 0 để tắt phạt EXP khi thua (chỉ trừ EXP hiện có, không âm/tụt cấp)',
  'admin.battlePenalty.defeatExpPenaltyFactor.ex':
    'Ví dụ: Lv{level}, max EXP {need}, hệ số {factor} → trừ {expPen} EXP',
  'admin.battlePenalty.repairDefeatGroupTitle': 'Phí sửa chữa khi thua',
  'admin.battlePenalty.repairRetreatGroupTitle': 'Phí sửa chữa khi rút lui',
  'admin.battlePenalty.repairTierDesc':
    'Phí sửa tính theo hư hỏng, không có trần. Cấp thấp được quốc gia hỗ trợ tối đa {subsidyMax} mỗi lần.',
  'admin.battlePenalty.retreatFreeLevel.title': 'Cấp miễn phạt rút lui',
  'admin.battlePenalty.retreatFreeLevel.desc':
    'Gear từ cấp này trở xuống rút lui không bị phạt EXP, Credit hay WP',
  'admin.battlePenalty.retreatExpPenaltyPct.title': '% EXP bị trừ khi rút lui',
  'admin.battlePenalty.retreatExpPenaltyPct.desc':
    'Tính theo lượng EXP cần để lên cấp; cũng là % Credit phạt khi đủ EXP',
  'admin.battlePenalty.retreatShortfallExtraCreditPct.title':
    '% Credit phạt thêm khi thiếu EXP',
  'admin.battlePenalty.retreatShortfallExtraCreditPct.desc':
    'Cộng vào tỉ lệ Credit phạt nếu EXP hiện có không đủ trả phần phạt EXP',
  'admin.battlePenalty.retreatWpPenaltyPct.title': '% WP phạt theo Credit phạt',
  'admin.battlePenalty.retreatWpPenaltyPct.desc':
    'Điểm Chiến Trận bị trừ bằng tỉ lệ này của khoản phạt Credit (tối thiểu 0)',
  'admin.battlePenalty.repair.subsidyLevel.title': 'Cấp được hỗ trợ sửa chữa',
  'admin.battlePenalty.repair.subsidyLevel.desc':
    'Gear từ cấp này trở xuống được quốc gia hỗ trợ phí sửa mỗi trận (trên ngưỡng này hỗ trợ = 0)',
  'admin.battlePenalty.repair.subsidyLevel.ex':
    'Ví dụ: phí {fee} → cấp ≤ {lv} hỗ trợ {subsidy}, trả {payable}; cấp {aboveLv} trả {fee}',
  'admin.battlePenalty.repair.subsidyMax.title': 'Mức hỗ trợ tối đa (CR)',
  'admin.battlePenalty.repair.subsidyMax.desc':
    'Số Credit tối đa quốc gia bù cho mỗi lần thua hoặc rút lui khi đủ điều kiện cấp',
  'admin.battlePenalty.repair.subsidyMax.ex':
    'Phi cơ HP 3000 + khiên 1000 × 4 chiếc: phí {fee} → hỗ trợ {subsidy} → trả {payable} (cấp ≤ {lv})',
  'admin.battlePenalty.repair.hpCoef.title': 'Hệ số phí theo HP',
  'admin.battlePenalty.repair.hpCoef.desc':
    'Chi phí Credit nhân cho mỗi điểm HP tối đa (thua) hoặc HP mất (rút lui)',
  'admin.battlePenalty.repair.hpCoef.ex':
    'Ví dụ 12.000 HP × {coef} = {hpFee} CR; tổng 4 chiếc phí {fee} → trả {payable}',
  'admin.battlePenalty.repair.shieldCoef.title': 'Hệ số phí theo Khiên',
  'admin.battlePenalty.repair.shieldCoef.desc':
    'Chi phí Credit nhân cho mỗi điểm Khiên tối đa (thua) hoặc Khiên mất (rút lui)',
  'admin.battlePenalty.repair.shieldCoef.ex':
    'Ví dụ 4.000 Khiên × {coef} = {shFee} CR; tổng 4 chiếc phí {fee} → trả {payable}',

  // Voucher WP shop (VOUCHER-a)
  'shop.voucherSection': 'Voucher ({count})',
  'shop.voucherEmpty': 'Chưa có voucher trong đợt hàng này.',
  'shop.voucherNameCredit': 'Voucher sửa chữa {value} CR',
  'shop.voucherNameExp': 'Voucher EXP {value}',
  'shop.voucherKindCredit': 'Sửa chữa (CR)',
  'shop.voucherKindExp': 'EXP',
  'shop.voucherCreditDesc':
    'Dùng để giảm phí sửa chữa sau trận thua hoặc rút lui',
  'shop.voucherExpDesc':
    'Dùng để bù hoặc cộng thêm EXP sau trận',
  'shop.voucherConfirmBuyTitle': 'Xác nhận mua Voucher',
  'shop.voucherBuyNotice': 'Đã mua {qty}× {name} (-{cost} WP).',
  'shop.voucherBuyFailed': 'Không thể mua voucher.',
  'shop.crateShopDesc': 'Mở ra vật tư ngẫu nhiên',
  'shop.crateShopGroup': 'Hòm vật tư',
  'shop.crateBuyBtn': 'Mua',
  'shop.crateConfirmBuyTitle': 'Xác nhận mua Hòm vật tư',
  'shop.crateFullCap': 'Kho hòm đã đầy ({cap}/{cap})',
  'shop.crateBuyNotice': 'Đã mua {qty}× {name} (-{cost} {currency}).',
  'shop.crateBuyPartialCapNotice':
    'Đã mua {qty}× {name} (đầy tối đa {cap}, -{cost} {currency}).',
  'shop.crateBuyFailed': 'Không thể mua hòm vật tư.',
  'shop.valueCardSection': 'Thẻ EXP / Thẻ Credit ({count})',
  'shop.valueCardEmpty':
    'Chưa có thẻ EXP hoặc thẻ Credit trong đợt hàng này.',
  'shop.valueCardKindCredit': 'Thẻ Credit',
  'shop.valueCardKindExp': 'Thẻ EXP',
  'shop.valueCardCreditDesc': 'Dùng ngay trong kho để nhận Credit',
  'shop.valueCardExpDesc': 'Dùng ngay trong kho để nhận EXP cho Mech',
  'shop.valueCardConfirmBuyTitle': 'Xác nhận mua Thẻ',
  'shop.valueCardBuyNotice': 'Đã mua {qty}× {name} (-{cost} {currency}).',
  'shop.valueCardBuyFailed': 'Không thể mua thẻ.',

  // Admin CP — Voucher (VOUCHER-a)
  'admin.voucher.sectionTitle': 'Voucher',
  'admin.voucher.sectionDesc':
    'Tỉ lệ quy đổi WP, trọng số xuất hiện, giới hạn kho và tạo voucher tùy chỉnh',
  'admin.voucher.headerNote':
    'Cấu hình giá WP, cơ chế chọn loại và tỉ lệ xuất hiện của toàn bộ voucher',
  'admin.voucher.reset': 'Khôi phục mặc định',
  'admin.voucher.creditPerWp.title': 'Tỉ lệ Credit : WP',
  'admin.voucher.creditPerWp.desc':
    'Số Credit quy đổi trên 1 WP khi định giá voucher sửa chữa',
  'admin.voucher.creditPerWp.example':
    'Ví dụ: Voucher 10.000 credit = {wp} WP',
  'admin.voucher.expPerWp.title': 'Tỉ lệ EXP : WP',
  'admin.voucher.expPerWp.desc':
    'Số EXP quy đổi trên 1 WP khi định giá voucher EXP',
  'admin.voucher.expPerWp.example':
    'Ví dụ: Voucher 10.000 EXP = {wp} WP',
  'admin.voucher.mode.title': 'Chế độ tính trọng số',
  'admin.voucher.mode.tierDecay': 'Giảm dần theo bậc (tierDecay)',
  'admin.voucher.mode.perType': 'Theo từng loại (perType)',
  'admin.voucher.modeTierDecayDesc':
    'tierDecay: trong mỗi loại xếp theo giá trị tăng dần, bậc thấp nhất = baseWeight, mỗi bậc cao hơn nhân (1 - tierDecayPct%).',
  'admin.voucher.modePerTypeDesc':
    'perType: dùng trọng số riêng của từng voucher (mặc định 100); giá trị ghi đè luôn được ưu tiên ở cả hai chế độ.',
  'admin.voucher.baseWeight.title': 'Trọng số gốc (baseWeight)',
  'admin.voucher.baseWeight.desc':
    'Trọng số của voucher giá trị thấp nhất trong chế độ giảm dần theo bậc',
  'admin.voucher.baseWeight.example':
    'Ví dụ bậc 1 → 3: {r0} / {r1} / {r2}',
  'admin.voucher.tierDecayPct.title': 'Giảm trọng số mỗi bậc (%)',
  'admin.voucher.tierDecayPct.desc':
    'Phần trăm giảm trọng số cho mỗi bậc giá trị cao hơn kế tiếp (0–100)',
  'admin.voucher.tierDecayPct.example':
    'Ví dụ: giảm {decay}%/bậc → bậc 2 còn {r1} (từ {r0})',
  'admin.voucher.typesPerRoll.title': 'Số loại mỗi đợt bán (typesPerRoll)',
  'admin.voucher.typesPerRoll.desc':
    'Số loại voucher tối đa được rút không lặp vào khu WP mỗi lần làm mới',
  'admin.voucher.typesPerRoll.example':
    'Ví dụ: mỗi đợt chọn tối đa {picked}/{eligible} loại hợp lệ (trên {total} loại)',
  'admin.voucher.tableTitle': 'Danh sách Voucher ({count})',
  'admin.voucher.colKind': 'Loại',
  'admin.voucher.colValue': 'Giá trị',
  'admin.voucher.colPriceWp': 'Giá WP',
  'admin.voucher.colWeight': 'Trọng số',
  'admin.voucher.colMaxStock': 'Kho tối đa',
  'admin.voucher.colChance': 'Tỉ lệ %',
  'admin.voucher.colAction': 'Xóa',
  'admin.voucher.systemTag': 'Hệ thống',
  'admin.voucher.customTag': 'Tùy chỉnh',
  'admin.voucher.deleteCustom': 'Xóa',
  'admin.voucher.createTitle': 'Tạo voucher mới',
  'admin.voucher.createKind': 'Loại voucher',
  'admin.voucher.createValue': 'Giá trị (CR / EXP)',
  'admin.voucher.createValueExample': 'Ví dụ giá WP: {wp} WP',
  'admin.voucher.createWeight': 'Trọng số',
  'admin.voucher.createWeightExample': 'Ví dụ tỉ lệ dự kiến: ~{pct}%',
  'admin.voucher.createMaxStock': 'Kho tối đa mỗi đợt',
  'admin.voucher.createMaxStockExample': 'Ví dụ số lượng bán mỗi đợt: 1–{max} vé',
  'admin.voucher.createSubmit': 'Tạo voucher',

  // Admin CP — Value Card Shop (CARD-SHOP-1)
  'admin.valueCardShop.sectionTitle': 'Cửa hàng thẻ EXP / Credit',
  'admin.valueCardShop.sectionDesc':
    'Tỉ lệ xuất hiện, số lượng bán theo bậc T1–T5 và giá WP/Credit cho thẻ EXP & thẻ Credit',
  'admin.valueCardShop.headerNote':
    'Cấu hình bán thẻ EXP / thẻ Credit dùng ngay trong Shop Credit và Shop WP',
  'admin.valueCardShop.reset': 'Khôi phục mặc định',
  'admin.valueCardShop.enabled.title': 'Bật bán thẻ ở cả 2 shop',
  'admin.valueCardShop.enabled.hint':
    'Tắt công tắc này sẽ ẩn toàn bộ thẻ EXP / Credit ở cả Shop Credit và Shop WP',
  'admin.valueCardShop.creditShopTitle': 'Shop Credit',
  'admin.valueCardShop.wpShopTitle': 'Shop WP',
  'admin.valueCardShop.sellsExp': 'Bán Thẻ EXP',
  'admin.valueCardShop.sellsCredit': 'Bán Thẻ Credit',
  'admin.valueCardShop.sellsHint':
    'Thẻ Credit không có giá Credit nên mặc định chỉ bán ở Shop WP',
  'admin.valueCardShop.baseRatePct.title': 'Tỉ lệ gốc T1 (%)',
  'admin.valueCardShop.baseRatePct.hint':
    'Xác suất xuất hiện của bậc T1 ở Shop Credit (0–100%)',
  'admin.valueCardShop.stepFactor.title': 'Hệ số giảm mỗi bậc',
  'admin.valueCardShop.stepFactor.hint':
    'Nhân vào tỉ lệ bậc trước cho mỗi lần tăng bậc (T1 → T5)',
  'admin.valueCardShop.minRatePct.title': 'Tỉ lệ sàn tối thiểu (%)',
  'admin.valueCardShop.minRatePct.hint':
    'Mức % tối thiểu trước khi nhân hệ số Shop WP',
  'admin.valueCardShop.rateMult.title': 'Hệ số nhân Shop WP',
  'admin.valueCardShop.rateMult.hint':
    'Nhân từ tỉ lệ Shop Credit (trần 100%)',
  'admin.valueCardShop.rateExample':
    'T3 ở Shop Credit: {crRate}% · ở Shop WP: {wpRate}%',
  'admin.valueCardShop.rateTierExample':
    'T{tier} ở Shop Credit: {crRate}% · ở Shop WP: {wpRate}%',
  'admin.valueCardShop.amountCreditTitle':
    'Số lượng khi trúng — Shop Credit (T1–T5)',
  'admin.valueCardShop.amountCreditHint':
    'Khi trúng tỉ lệ, Shop Credit quay ngẫu nhiên trong khoảng Tối thiểu–Tối đa của từng bậc',
  'admin.valueCardShop.amountWpTitle': 'Số lượng khi trúng — Shop WP (T1–T5)',
  'admin.valueCardShop.amountWpHint':
    'Shop WP quay độc lập bằng khoảng riêng bên dưới, không sao chép từ Shop Credit',
  'admin.valueCardShop.amountExample': 'T3: {min}–{max} thẻ mỗi đợt trúng',
  'admin.valueCardShop.minLabel': 'Tối thiểu',
  'admin.valueCardShop.maxLabel': 'Tối đa',
  'admin.valueCardShop.pricingTitle': 'Định giá Thẻ (T1–T5)',
  'admin.valueCardShop.expPriceWpTitle': 'Giá WP của Thẻ EXP (T1–T5)',
  'admin.valueCardShop.expPriceWpHint':
    'Giá bán bằng WP cho từng bậc Thẻ EXP; giá Credit = giá WP × tỷ giá Credit/WP',
  'admin.valueCardShop.expPriceExample': 'Thẻ EXP T2: {wp} WP hoặc {cr} CR',
  'admin.valueCardShop.creditPerWp.title': 'Tỷ giá Credit / 1 WP',
  'admin.valueCardShop.creditPerWp.hint':
    'Dùng để đổi giá WP Thẻ EXP sang CR và quy đổi giá trị Thẻ Credit sang WP',
  'admin.valueCardShop.creditPerWp.example':
    'Thẻ EXP T2: {wp} WP hoặc {cr} CR',
  'admin.valueCardShop.creditCardPremiumPct.title': 'Phụ phí Thẻ Credit (%)',
  'admin.valueCardShop.creditCardPremiumPct.hint':
    'Cộng thêm % vào giá WP khi quy đổi từ mệnh giá Thẻ Credit',
  'admin.valueCardShop.creditCardPremiumPct.example':
    'Thẻ Credit T3: {wp} WP',

  // Voucher redeem dialog & summary (VOUCHER-b)
  'voucher.redeemTitle': 'Dùng voucher?',
  'voucher.redeemSubtitle':
    'Chọn voucher để bù chi phí tín dụng hoặc EXP vừa bị trừ sau trận.',
  'voucher.sectionCredit': 'Chi phí Credit',
  'voucher.sectionExp': 'Tổn thất EXP',
  'voucher.totalCharged': 'Tổng bị trừ: {amount} {unit}',
  'voucher.refundAmount': 'Voucher giảm: {amount} {unit}',
  'voucher.remainingAmount': 'Còn lại: {amount} {unit}',
  'voucher.creditsAfterUse': 'Credit sau khi dùng voucher: {amount} CR',
  'voucher.creditsIfSkip': 'Credit nếu không dùng: {amount} CR',
  'voucher.wasteCreditWarn': 'Phần thừa {amount} CR bị bỏ',
  'voucher.ownedLabel': 'Hiện có: {qty}',
  'voucher.confirmBtn': 'Xác nhận',
  'voucher.skipBtn': 'Không dùng',
  'summary.voucherLine': 'Dùng voucher: {parts}',
  'summary.voucherCreditPart': '-{amount} credit',
  'summary.voucherExpPart': '-{amount} EXP',

  // Kho đồ — Voucher (VOUCHER-b)
  'warehouse.voucherSectionTitle': 'Voucher ({count})',
  'warehouse.voucherAutoToggle': 'Tự dùng voucher khi thua / rút lui',
  'warehouse.voucherEmpty': 'Chưa sở hữu voucher nào.',

  // Admin CP — Bản đồ (MAP-C2a)
  'admin.campaignSection.mapPack.title': 'Bản đồ',
  'admin.campaignSection.mapPack.desc':
    'Xem, xuất hoặc nhập gói bản đồ chiến dịch dạng JSON (mặc định dùng bản đồ gốc)',
  'admin.mapPack.counts': '{nodes} căn cứ · {lanes} tuyến',
  'admin.mapPack.sourceLabel': 'Nguồn:',
  'admin.mapPack.sourceBuiltin': 'gốc',
  'admin.mapPack.sourceMods': 'mods',
  'admin.mapPack.exportJson': 'Xuất JSON',
  'admin.mapPack.importJson': 'Nhập JSON',
  'admin.mapPack.restoreBuiltin': 'Khôi phục bản đồ gốc',
  'admin.mapPack.confirmTitle': 'Xác nhận áp dụng bản đồ',
  'admin.mapPack.confirmDesc':
    'Áp dụng bản đồ mới sẽ RESET thế giới (căn cứ, tiền tuyến, nhiệm vụ, đồng hồ). Nhân vật và đồ giữ nguyên.',
  'admin.mapPack.confirmCancel': 'Hủy',
  'admin.mapPack.confirmApply': 'Áp dụng & reset',
  'admin.mapPack.errJsonParse': 'File JSON không hợp lệ: {err}',
  'admin.mapPack.errValidationTitle': 'Gói bản đồ không hợp lệ:',
  'admin.mapPack.errInBattle': 'Không thể đổi bản đồ khi đang giao tranh.',
  'admin.mapPack.errAutoRepeat':
    'Không thể đổi bản đồ khi đang tự động đánh lặp.',
  'admin.mapPack.errInvalid': 'Gói bản đồ không hợp lệ.',
  'admin.mapPack.appliedMsg': 'Đã áp dụng bản đồ {name} và reset thế giới.',
  'admin.mapPack.restoredMsg': 'Đã khôi phục bản đồ gốc và reset thế giới.',
  'admin.mapPack.exportedMsg': 'Đã xuất JSON bản đồ.',

  // Admin CP — Thế giới (MAP-C3)
  'admin.campaignSection.worldGen.title': 'Thế giới',
  'admin.campaignSection.worldGen.desc':
    'Tạo bản đồ ngẫu nhiên theo số căn cứ, seed và tên thủ đô (áp dụng khi tạo thế giới mới, không đổi tên thế giới cũ), tùy chọn reset tiến trình',
  'admin.worldGen.nodeCount.title': 'Số căn cứ (12–50)',
  'admin.worldGen.nodeCount.desc':
    'Quy mô mạng căn cứ mới; bản đồ tự giãn kích thước theo số lượng',
  'admin.worldGen.nodeCount.ex':
    '{nodes} căn cứ · ~{lanes} tuyến · {contested} giao tranh lúc đầu',
  'admin.worldGen.startLayers.title': 'Số lớp phòng thủ phe ta',
  'admin.worldGen.startLayers.desc':
    'Số vòng căn cứ phe ta nắm sẵn quanh căn cứ gốc khi bắt đầu; 0 = chỉ có căn cứ gốc như trước',
  'admin.worldGen.startLayers.homePart': '{count} gốc',
  'admin.worldGen.startLayers.layerPart': '{count} lớp {layer}',
  'admin.worldGen.startLayers.ex':
    '{layers} lớp → phe ta dự kiến có {allied} căn cứ ({breakdown}) trên tổng {total}',
  'admin.worldGen.startLayers.clampedSuffix':
    ' — bản đồ này chỉ chứa tối đa {maxLayers} lớp, đã tự hạ xuống {maxLayers}',
  'admin.worldGen.gateCount.title': 'Số căn cứ cổng',
  'admin.worldGen.gateCount.desc':
    'Số căn cứ Không Gian Cổng (gate_station) đặt ngẫu nhiên trừ 2 thủ đô; mặc định 6, tối thiểu 0',
  'admin.worldGen.gateMaxPct.title': 'Tối đa % cổng trên tổng căn cứ',
  'admin.worldGen.gateMaxPct.desc':
    'Giới hạn tỉ lệ % căn cứ cổng trên tổng số căn cứ (0–100%); mặc định 20%',
  'admin.worldGen.gate.ex':
    '{total} căn cứ: tối đa {maxGates} cổng ({pct}%) → {gates} cổng đặt ngẫu nhiên, 2 thủ đô, {others} loại khác theo trọng số',
  'admin.worldGen.gate.clamped':
    'Đã nhập {requested}, chỉ tạo {actual} vì tối đa {pct}% tổng số căn cứ',
  'admin.worldGen.seed.title': 'SEED',
  'admin.worldGen.seed.desc':
    'Chuỗi hạt giống xác định vị trí, tuyến nối và phân bố căn cứ',
  'admin.worldGen.seed.random': 'Ngẫu nhiên',
  'admin.worldGen.nameSet.title': 'Bộ tên',
  'admin.worldGen.nameSet.desc':
    'Kho tên căn cứ theo khoảng cách tới thủ đô hai phe',
  'admin.worldGen.alliedCapital.title': 'Tên thủ đô phe ta',
  'admin.worldGen.enemyCapital.title': 'Tên thủ đô phe địch',
  'admin.worldGen.capitalName.desc': 'Để trống để giữ tên mặc định sẵn có',
  'admin.worldGen.capitalName.ex': 'Thủ đô sẽ tên: {name}',
  'admin.worldGen.resetProgressLabel':
    'Reset cả tiến trình nhân vật (xóa GEAR, đồ, tiền)',
  'admin.worldGen.createBtn': 'Tạo thế giới',
  'admin.worldGen.confirmTitle': 'Xác nhận tạo thế giới',
  'admin.worldGen.confirmQuestion':
    'Chỉ huy có muốn RESET thế giới về thế giới {seed} với {count} căn cứ không?',
  'admin.worldGen.resetWarning': 'Xóa toàn bộ GEAR, đồ, tiền, EXP',
  'admin.worldGen.resetTypeHint': 'Nhập RESET để xác nhận xóa tiến trình:',
  'admin.worldGen.confirmBtn': 'Xác nhận',
  'admin.worldGen.cancelBtn': 'Hủy',
  'admin.worldGen.createdMsg': 'Đã tạo thế giới {seed}: {count} căn cứ',

  // Admin CP — Vật tư ngẫu nhiên & Tặng vật tư (SUP-GEN-a)
  'admin.battleSection.supplyRewards.title': 'Vật tư ngẫu nhiên',
  'admin.battleSection.supplyRewards.desc':
    'Tỉ lệ, số lượng và khoảng bậc vật tư rơi từ thắng trận, nhiệm vụ, sự kiện và Hòm vật tư',
  'admin.supplyRewards.reset': 'Khôi phục mặc định',
  'admin.supplyRewards.tiersGroup': 'Khoảng bậc vật tư hợp lệ (Tier 1–5)',
  'admin.supplyRewards.minTier': 'Bậc tối thiểu (1–5)',
  'admin.supplyRewards.maxTier': 'Bậc tối đa (1–5)',
  'admin.supplyRewards.tierEx':
    'Ví dụ: chọn từ {count} loại T{min}–T{max} (cấp mở khóa ≤ cấp Gear cao nhất)',
  'admin.supplyRewards.srcVictory': 'Thắng trận',
  'admin.supplyRewards.srcMission': 'Nhiệm vụ thưởng',
  'admin.supplyRewards.srcEvent': 'Sự kiện',
  'admin.supplyRewards.chancePct': 'Tỉ lệ rơi % (0–100)',
  'admin.supplyRewards.qtyMin': 'SL tối thiểu',
  'admin.supplyRewards.qtyMax': 'SL tối đa',
  'admin.supplyRewards.exChance':
    '{source}: {pct}% rớt {qMin}–{qMax} vật tư, ví dụ 100 trận ~ {hits} lần rớt',
  'admin.supplyRewards.exQty': 'Ví dụ mỗi lần rơi: {qMin}–{qMax} vật tư (TB ~{avg})',
  'admin.supplyRewards.crateGroup': 'Nội dung Hòm vật tư',
  'admin.supplyRewards.crateTypesMin': 'Số loại tối thiểu (1–4)',
  'admin.supplyRewards.crateTypesMax': 'Số loại tối đa (1–4)',
  'admin.supplyRewards.exCrateTypes':
    'Ví dụ: mở 1 Hòm rơi {tMin}–{tMax} loại khác nhau ({qMin}–{qMax} cái mỗi loại)',
  'admin.supplyRewards.exCrateQty':
    'Ví dụ tổng mỗi Hòm: khoảng {totalMin}–{totalMax} vật tư',
  'admin.battleSection.supplyGive.title': 'Tặng vật tư (test)',
  'admin.battleSection.supplyGive.desc':
    'Thêm trực tiếp Hòm vật tư hoặc vật tư chiến đấu vào Kho đồ người chơi (theo trần kho vật tư)',
  'admin.supplyGive.itemLabel': 'Loại vật phẩm',
  'admin.supplyGive.randomOne': 'Ngẫu nhiên 1 vật tư',
  'admin.supplyGive.qtyLabel': 'Số lượng',
  'admin.supplyGive.qtyEx': 'Ví dụ: thêm tối đa +{qty} (trần {cap}/loại; hiện có {owned})',
  'admin.supplyGive.giveBtn': 'Tặng',
  'admin.supplyGive.confirm': 'Đã tặng {name} x{qty}',
  'admin.supplyGive.confirmOverflow': ' (kho đầy, mất {lost})',
  'admin.supplyGive.failed': 'Không có vật tư hợp lệ để tặng.',

  // Admin CP — Hòm vật tư (cửa hàng) (SUP-GEN-b)
  'admin.battleSection.crateShop.title': 'Hòm vật tư (cửa hàng)',
  'admin.battleSection.crateShop.desc':
    'Tỉ lệ xuất hiện, số ô tối đa, số lượng mỗi ô và giá Hòm vật tư trong cửa hàng WP & Credit',
  'admin.crateShop.reset': 'Khôi phục mặc định',
  'admin.crateShop.wpGroup': 'Cửa hàng WP (Chiến điểm)',
  'admin.crateShop.creditGroup': 'Cửa hàng Credit',
  'admin.crateShop.chancePct': 'Tỉ lệ % mỗi ô (0–100)',
  'admin.crateShop.maxSlots': 'Số ô tối đa (0–6)',
  'admin.crateShop.maxPerSlot': 'SL tối đa mỗi ô',
  'admin.crateShop.priceWp': 'Giá 1 hòm (WP, 1–1.000.000)',
  'admin.crateShop.priceCredit': 'Giá 1 hòm (Credit, 1–100.000.000)',
  'admin.crateShop.exChance':
    'Tỉ lệ {pct}%: mỗi lần làm mới có trung bình {avg} ô trong tối đa {slots} ô, mỗi ô 1–{perSlot} hòm',
  'admin.crateShop.exSlots':
    'Quay độc lập {slots} ô mỗi lần làm mới (TB ~{avgCrates} hòm/lần làm mới)',
  'admin.crateShop.exPerSlot':
    'Mỗi ô trúng có ngẫu nhiên 1–{max} hòm (TB {avg} hòm/ô)',
  'admin.crateShop.exPriceWp': 'Giá {price} WP',
  'admin.crateShop.exPriceCredit': 'Giá {price} credit',
  'admin.crateShop.exPriceCreditFactorActive':
    'Giá cố định: {price} credit (đang tạm thay bằng giá theo hệ số bên dưới)',
  'admin.crateShop.priceFactorEnabled':
    'Tính giá hòm Credit theo hệ số × giá trị kỳ vọng (theo cấp Gear đang xuất kích)',
  'admin.crateShop.priceFactorPct': 'Hệ số giá hòm Credit (% của giá trị kỳ vọng, 10–1000)',
  'admin.crateShop.exPriceFactor':
    'Gear Lv.20: giá trị kỳ vọng ≈ {val} CR × {pct}% = {final} CR / hòm',
  'admin.crateShop.valueHeading':
    'Giá trị kỳ vọng 1 Hòm vật tư theo cấu hình rơi đồ hiện tại:',
  'admin.crateShop.valueLine':
    'Lv.{level}: Giá trị kỳ vọng 1 hòm ≈ {value} credit (giá bán {sellValue}; WP: {wpPrice} WP; mua bằng credit: giá {creditPrice})',

  // BASE-SIEGE-a
  'summary.siegeCaptured': 'Đã chiếm căn cứ!',
  'summary.siegeCapturedTakeover':
    'Chiếm được {sector}! Bắt đầu tiếp quản: HP {hpPct}%, khiên {shieldPct}%',
  'summary.siegeCapturedLossLine':
    'Mất khi đổi chủ: công trình −{buildingsPct}%, quỹ −{lostCr} CR, {wpPart}, dân −{lostPop}',
  'summary.siegeShieldLine':
    'Căn cứ: Shield {shieldBefore} -> {shieldAfter}, HP {hpAfter}',
  'summary.siegeHpLine': 'Căn cứ: Shield 0, HP {hpBefore} -> {hpAfter}',
  'admin.campaignSection.baseTypes.title': 'Loại căn cứ',
  'admin.campaignSection.baseTypes.desc':
    '16 loại căn cứ: tên, mô tả vai trò, HP/khiên theo Level & MK, đội phòng thủ, trọng số sinh bản đồ và passive',
  'admin.baseTypes.addBtn': '+ Thêm loại',
  'admin.baseTypes.addTitle': 'Thêm loại căn cứ tùy chỉnh',
  'admin.baseTypes.addSubmit': 'Tạo loại mới',
  'admin.baseTypes.addCancel': 'Hủy',
  'admin.baseTypes.addRoleLabel': 'Vai trò giống',
  'admin.baseTypes.addRoleHint':
    'Quy tắc chiến trường/nhà/nền giữ nguyên theo loại gốc; số liệu HP, khiên, tên và trọng số lấy từ bản sao có thể chỉnh riêng',
  'admin.baseTypes.col.name': 'Tên',
  'admin.baseTypes.col.desc': 'Mô tả vai trò',
  'admin.baseTypes.col.l1': 'HP/khiên L1',
  'admin.baseTypes.col.perLevel': '+mỗi level',
  'admin.baseTypes.col.perMk': '+mỗi MK',
  'admin.baseTypes.col.defSquad': 'Đội phòng thủ',
  'admin.baseTypes.col.localPerMk': '+Phòng thủ/MK',
  'admin.baseTypes.col.patrolTypeMult': 'Hệ số tuần tra',
  'admin.baseTypes.col.spareSlotMult': 'Hệ số dự phòng',
  'admin.baseTypes.col.weights': 'Trọng số gần/giữa',
  'admin.baseTypes.col.passive': 'Passive',
  'admin.baseTypes.badge.capital': 'Thủ đô',
  'admin.baseTypes.badge.custom': 'Tùy chỉnh ({role})',
  'admin.baseTypes.editTitle': 'Chỉnh sửa: {name}',
  'admin.baseTypes.closeEdit': 'Đóng',
  'admin.baseTypes.restoreRow': 'Khôi phục mặc định',
  'admin.baseTypes.deleteCustom': 'Xóa',
  'admin.baseTypes.restoredMsg': 'Đã khôi phục mặc định: {name}',
  'admin.baseTypes.deletedMsg': 'Đã xóa loại tùy chỉnh: {name}',
  'admin.baseTypes.addedMsg': 'Đã thêm loại căn cứ: {name}',
  'admin.baseTypes.capitalBanner':
    'Thủ đô = hàng Pháo đài x {mult} (Level 12 · MK-I: {hp} HP / {shield} khiên)',
  'admin.baseTypes.capitalCell': 'x{mult} Pháo đài',
  'admin.baseTypes.liveSampleBanner':
    'Level 12 · MK-I: {hp} HP / {shield} khiên',
  'admin.baseTypes.field.nameVi': 'Tên (Tiếng Việt)',
  'admin.baseTypes.field.nameEn': 'Tên (English)',
  'admin.baseTypes.field.descVi': 'Mô tả vai trò (VI)',
  'admin.baseTypes.field.descEn': 'Mô tả vai trò (EN)',
  'admin.baseTypes.field.tokenShape': 'Hình khối trên bản đồ',
  'admin.baseTypes.shape.round': 'Tròn (round)',
  'admin.baseTypes.shape.square': 'Vuông (square)',
  'admin.baseTypes.field.battleSize': 'Cỡ trận (mỗi phe)',
  'admin.baseTypes.ex.battleSize':
    'Trận {size}v{size} (kẹp trần trận hiện tại: {eff}v{eff})',
  'admin.baseTypes.field.defenseSquad': 'Đội phòng thủ',
  'admin.baseTypes.ex.defenseSquad':
    'Tối đa {count} tàu đồn trú tham gia giữ căn cứ',
  'admin.baseTypes.field.localPerMk': '+Đội phòng thủ mỗi MK',
  'admin.baseTypes.ex.localPerMk':
    'MK-II: {base} + {perMk} × 2 = {total} GEAR đội phòng thủ',
  'admin.baseTypes.field.patrolTypeMult': 'Hệ số đội tuần tra theo loại',
  'admin.baseTypes.ex.patrolTypeMult':
    'Level 10 · MK-II: 20 × {mult} = {total} GEAR đội tuần tra',
  'admin.baseTypes.field.spareSlotMult': 'Hệ số slot GEAR dự phòng theo loại',
  'admin.baseTypes.ex.spareSlotMult':
    'Bến GEAR dự phòng cấp 2: 2 × {mult} = {total} slot',
  'admin.baseTypes.field.capitalMult': 'Hệ số nhân Thủ đô (từ Pháo đài)',
  'admin.baseTypes.ex.capitalMult':
    'Thủ đô = hàng Pháo đài x {mult} → L1: {hp} HP / {shield} khiên',
  'admin.baseTypes.field.hpL1': 'HP cơ bản (Level 1)',
  'admin.baseTypes.ex.hpL1': 'L1: {val} HP (chưa cộng thêm level/MK)',
  'admin.baseTypes.field.shieldL1': 'Khiên cơ bản (Level 1)',
  'admin.baseTypes.ex.shieldL1': 'L1: {val} khiên (chưa cộng thêm level/MK)',
  'admin.baseTypes.field.hpPerLevel': '+HP mỗi level (2..9, 11..19...)',
  'admin.baseTypes.ex.hpPerLevel': 'Level 5 · MK-0: {val} HP',
  'admin.baseTypes.field.shieldPerLevel': '+Khiên mỗi level',
  'admin.baseTypes.ex.shieldPerLevel': 'Level 5 · MK-0: {val} khiên',
  'admin.baseTypes.field.hpPerMk': '+HP mỗi MK (mỗi 10 level + Mở rộng)',
  'admin.baseTypes.ex.hpPerMk': 'Level 12 · MK-I: {val} HP',
  'admin.baseTypes.field.shieldPerMk': '+Khiên mỗi MK',
  'admin.baseTypes.ex.shieldPerMk': 'Level 12 · MK-I: {val} khiên',
  'admin.baseTypes.field.genWeightNear': 'Trọng số sinh vùng gần',
  'admin.baseTypes.ex.genWeightNear':
    'Tỉ lệ chọn ở vùng gần: {pct}% ({w}/{total})',
  'admin.baseTypes.field.genWeightMid': 'Trọng số sinh vùng giữa',
  'admin.baseTypes.ex.genWeightMid':
    'Tỉ lệ chọn ở vùng giữa: {pct}% ({w}/{total})',
  'admin.baseTypes.field.templateFrom': 'Mẫu kinh tế gốc (templateFrom)',
  'admin.baseTypes.field.passiveVi': 'Passive (mô tả text)',
  'admin.campaignSection.baseSiege.title': 'Căn cứ - Chiếm giữ',
  'admin.campaignSection.baseSiege.desc':
    'Shield căn cứ, HP chiếm giữ, sát thương mỗi trận thắng, tự hồi, sửa chữa và tập kích',
  'admin.baseSiege.resetDefaults': 'Khôi phục mặc định',
  'admin.baseSiege.resetAllPoolsBtn': 'Đặt lại máu mọi căn cứ về đầy',
  'admin.baseSiege.resetAllPoolsConfirm':
    'Xác nhận đặt lại Shield & HP toàn bộ căn cứ về mức tối đa?',
  'admin.baseSiege.resetAllPoolsDone': 'Đã đặt lại máu mọi căn cứ về đầy',
  'admin.baseSiege.confirmYes': 'Xác nhận',
  'admin.baseSiege.confirmCancel': 'Hủy',
  'admin.baseSiege.byTypeGroup': 'Máu tối đa theo loại căn cứ',
  'admin.baseSiege.type.outpost': 'Tiền đồn (căn cứ nhỏ)',
  'admin.baseSiege.type.colony': 'Thuộc địa',
  'admin.baseSiege.type.relay': 'Trạm tiếp sóng',
  'admin.baseSiege.type.fortress': 'Pháo đài',
  'admin.baseSiege.type.shipyard': 'Xưởng tàu',
  'admin.baseSiege.type.capital': 'Thủ phủ',
  'admin.baseSiege.type.logistics_hub': 'Trung tâm logistics',
  'admin.baseSiege.type.transit_station': 'Trạm trung chuyển',
  'admin.baseSiege.type.mining_station': 'Trạm khai khoáng',
  'admin.baseSiege.type.research_station': 'Trạm nghiên cứu',
  'admin.baseSiege.type.habitat_station': 'Trạm dân cư',
  'admin.baseSiege.type.hightech_station': 'Trạm công nghệ cao',
  'admin.baseSiege.type.trade_station': 'Trạm thương mại',
  'admin.baseSiege.type.gate_station': 'Cổng không gian',
  'admin.baseSiege.type.fire_platform': 'Trạm hỏa lực',
  'admin.baseSiege.type.medical_station': 'Trạm quân y',
  'admin.baseSiege.maxShield': 'Shield tối đa (1–100.000)',
  'admin.baseSiege.maxHp': 'HP tối đa (1–100.000)',
  'admin.baseSiege.typeRowEx':
    '{name}: Shield {shield} / HP {hp} -> cần {sWins} + {hWins} = {total} trận thắng để chiếm',
  'admin.baseSiege.maxShieldEx':
    'Ví dụ: {sWins} trận thắng để phá Shield ({dmg}/trận)',
  'admin.baseSiege.maxHpEx':
    'Ví dụ: {hWins} trận thắng phá HP -> tổng {total} trận để chiếm',
  'admin.baseSiege.winDamageGroup': 'Sát thương chiếm giữ mỗi trận thắng',
  'admin.baseSiege.shieldDamagePerWin': 'Trừ Shield mỗi trận thắng (1–100.000)',
  'admin.baseSiege.shieldDamagePerWinEx':
    'Ví dụ Tiền đồn ({sMax} Shield): cần {sWins} trận phá Shield; Thủ phủ ({cMax}): {cWins} trận',
  'admin.baseSiege.hpDamagePerWin': 'Trừ HP mỗi trận thắng (1–100.000)',
  'admin.baseSiege.hpDamagePerWinEx':
    'Ví dụ Tiền đồn: Shield {sMax} / HP {hMax} -> cần {sWins} + {hWins} = {total} trận thắng để chiếm',
  'admin.baseSiege.regenGroup': 'Tự hồi phục hàng tháng',
  'admin.baseSiege.regenIdleMonths': 'Số tháng không bị đánh để bắt đầu hồi (0–12)',
  'admin.baseSiege.regenIdleMonthsEx':
    'Hồi: sau {months} tháng không bị đánh, +{sPct}% shield, +{hPct}% HP mỗi tháng',
  'admin.baseSiege.regenShieldPct': '% Shield hồi mỗi tháng (0–100)',
  'admin.baseSiege.regenShieldPctEx':
    'Ví dụ: Tiền đồn +{outpostGain} Shield/tháng · Pháo đài +{fortressGain} Shield/tháng',
  'admin.baseSiege.regenHpPct': '% HP hồi mỗi tháng (0–100)',
  'admin.baseSiege.regenHpPctEx':
    'Ví dụ: Tiền đồn +{outpostGain} HP/tháng · Pháo đài +{fortressGain} HP/tháng',
  'admin.baseSiege.repairGroup': 'Sửa chữa bằng Credit',
  'admin.baseSiege.repairCooldown': 'Hồi chiêu sửa chữa (tháng, 0–12)',
  'admin.baseSiege.repairCooldownEx':
    'Ví dụ: sửa ở tháng 1 -> lần kế tiếp khả dụng từ tháng {nextMonth}',
  'admin.baseSiege.repairHpPct': 'Sửa HP: % tối đa mỗi lần (1–100)',
  'admin.baseSiege.repairHpPctEx':
    'Sửa HP: +{pct}% ({amount} HP) tốn {base} + {perLv} x cấp GEAR = {cost} credit (Lv.{lv})',
  'admin.baseSiege.repairHpCostBase': 'Sửa HP: Phí nền (credit)',
  'admin.baseSiege.repairHpCostBaseEx':
    'Ví dụ Lv.{lv}: tốn {base} + {perLv} x {lv} = {cost} credit',
  'admin.baseSiege.repairHpCostPerLv': 'Sửa HP: Phí thêm mỗi cấp GEAR',
  'admin.baseSiege.repairHpCostPerLvEx':
    'Ví dụ: Lv.1 tốn {c1} credit · Lv.10 tốn {c10} credit',
  'admin.baseSiege.repairShieldPct': 'Sửa Shield: % tối đa mỗi lần (1–100)',
  'admin.baseSiege.repairShieldPctEx':
    'Sửa Shield: +{pct}% ({amount} Shield) tốn {base} + {perLv} x cấp GEAR = {cost} credit (Lv.{lv})',
  'admin.baseSiege.repairShieldCostBase': 'Sửa Shield: Phí nền (credit)',
  'admin.baseSiege.repairShieldCostBaseEx':
    'Ví dụ Lv.{lv}: tốn {base} + {perLv} x {lv} = {cost} credit',
  'admin.baseSiege.repairShieldCostPerLv': 'Sửa Shield: Phí thêm mỗi cấp GEAR',
  'admin.baseSiege.repairShieldCostPerLvEx':
    'Ví dụ: Lv.1 tốn {c1} credit · Lv.10 tốn {c10} credit',
  'admin.baseSiege.raidGroup': 'Sát thương khi địch tập kích',
  'admin.baseSiege.raidEnabled': 'Địch tấn công căn cứ của mình (mỗi tháng)',
  'admin.baseSiege.raidEnabledOnEx':
    'Bật: mỗi tháng địch có thể báo tấn công 1 căn cứ giáp địch, sau 2 tháng căn cứ bị trừ {shield} khiên / {hp} máu.',
  'admin.baseSiege.raidEnabledOffEx':
    'Tắt: địch không tấn công căn cứ của mình, cảnh báo đang có sẽ bị huỷ.',
  'admin.baseSiege.raidShieldDamage': 'Trừ Shield khi tập kích (0–100.000)',
  'admin.baseSiege.raidShieldDamageEx':
    'Ví dụ Tiền đồn ({max} Shield): 1 lần tập kích giảm còn {after} Shield',
  'admin.baseSiege.raidHpDamage': 'Trừ HP khi tập kích (0–100.000)',
  'admin.baseSiege.raidHpDamageEx':
    'Ví dụ khi Shield = 0 (HP {max}): 1 lần giảm còn {after} HP (~{hits} lần mất căn cứ)',
  'admin.baseSiege.legacyUnused': 'cũ, không dùng',
  'admin.baseSiege.formulaGroup': 'Công thức sát thương công thành (tỉ lệ theo lực lượng)',
  'admin.baseSiege.formulaLiveSummary':
    'Trận 8 vs 8 thắng, GEAR ~{gearHp} HP: 8 x {gearHp} x {hpCoef}% + (8 x {winW} + 8) x {ptVal} = {rawD} sát thương; căn cứ Xưởng tàu MK-I L12 ({shipShield} khiên) mất {shieldLoss} khiên',
  'admin.baseSiege.hpCoefPct': 'Hệ số HP phe công (%)',
  'admin.baseSiege.hpCoefPctHint': 'Tỉ lệ % trên tổng Max HP của mọi GEAR phe tấn công cộng vào sát thương gốc.',
  'admin.baseSiege.hpCoefPctEx':
    'Ví dụ 8 GEAR ~{gearHp} HP: phần HP = {hpPart} sát thương (dùng {effCoef}% ≤ trần {maxCoef}%)',
  'admin.baseSiege.hpCoefMaxPct': 'Trần hệ số HP phe công (%)',
  'admin.baseSiege.hpCoefMaxPctHint': 'Giới hạn tối đa cho hệ số HP phe công nhằm tránh tăng quá đà.',
  'admin.baseSiege.hpCoefMaxPctEx':
    'Ví dụ: hệ số đang hiệu lực = min({hpCoef}%, {maxCoef}%) = {effCoef}%',
  'admin.baseSiege.winnerWeight': 'Trọng số mỗi GEAR phe thắng',
  'admin.baseSiege.winnerWeightHint': 'Mỗi GEAR phe thắng được tính gấp bao nhiêu lần phe thua trong điểm lực lượng.',
  'admin.baseSiege.winnerWeightEx':
    'Ví dụ 8 vs 8: (8 x {winW} + 8) x {ptVal} = {unitPart} sát thương từ quân số',
  'admin.baseSiege.pointValue': 'Giá trị mỗi điểm lực lượng',
  'admin.baseSiege.pointValueHint': 'Sát thương cộng thêm cho mỗi đơn vị điểm (phe thắng x trọng số + phe thua).',
  'admin.baseSiege.pointValueEx':
    'Ví dụ 8 vs 8: tổng {rawD} sát thương (gồm {hpPart} từ HP + {unitPart} từ quân số)',
  'admin.baseSiege.floorPct': 'Sát thương tối thiểu mỗi trận (% tối đa)',
  'admin.baseSiege.floorPctHint': 'Mọi trận thắng luôn gây ít nhất tỉ lệ % này lên Khiên (hoặc HP khi hết Khiên).',
  'admin.baseSiege.floorPctEx':
    'Ví dụ Xưởng tàu MK-I L12 ({shipShield} khiên / {shipHp} HP): tối thiểu {minShield} khiên hoặc {minHp} HP',
  'admin.baseSiege.capPct': 'Trần sát thương mỗi trận (% tối đa)',
  'admin.baseSiege.capPctHint': 'Giới hạn tối đa % Khiên và % HP (kể cả sát thương tràn) bị mất trong 1 trận.',
  'admin.baseSiege.capPctEx':
    'Ví dụ Xưởng tàu MK-I L12 ({shipShield} khiên / {shipHp} HP): tối đa {maxShield} khiên, tràn HP tối đa {maxHp}',
  'admin.baseSiege.skirmishPct': 'Tỉ lệ sát thương giao tranh nhỏ NPC (%)',
  'admin.baseSiege.skirmishPctHint': 'Phần trăm sát thương công thức gốc áp dụng cho giao tranh nhỏ NPC giữa 2 căn cứ.',
  'admin.baseSiege.skirmishPctEx':
    'Ví dụ cùng lực lượng 8 vs 8 ({shieldLoss} khiên): giao tranh NPC gây {skirmishLoss} khiên ({pct}%)',
  'warehouse.cardSectionTitle': 'Thẻ ({count})',
  'warehouse.cardEmpty': 'Chưa sở hữu thẻ nào.',
  'warehouse.cardTargetHint': 'Thẻ EXP cộng cho Gear đang xuất chiến: {gear} (Lv.{level})',
  'warehouse.cardUseOne': 'Dùng 1',
  'warehouse.cardUseAll': 'Dùng hết',
  'warehouse.cardUsedCredit': '+{value} credit',
  'warehouse.cardUsedExp': '+{value} EXP cho {gear}',
  'warehouse.cardUsedExpWasted': '+{value} EXP cho {gear} (bỏ dư {wasted} EXP)',
  'warehouse.cardUsedExpLevelUp': '+{value} EXP cho {gear}, lên Lv.{level}',
  'warehouse.cardUsedExpLevelUpWasted':
    '+{value} EXP cho {gear}, lên Lv.{level} (bỏ dư {wasted} EXP)',
  'warehouse.cardBusy': 'Đang chiến đấu hoặc tự động đánh — không thể dùng thẻ.',
  'warehouse.cardMaxLevel': '{gear} đã đạt cấp tối đa (Lv.{level}).',
  'warehouse.cardWasteConfirmTitle': 'Xác nhận dùng thẻ EXP?',
  'warehouse.cardWasteConfirmBody':
    'Còn thiếu {applied} EXP để đạt giới hạn (thẻ có {card} EXP), sẽ mất {wasted} EXP dư. Vẫn dùng?',
  'warehouse.cardWasteBatchNote': '{cards} thẻ · +{levels} cấp',
  'warehouse.cardWasteUseBtn': 'Dùng',
  'warehouse.cardWasteCancelBtn': 'Hủy',
  'admin.starterEvent.title': 'Sự kiện tân thủ',
  'admin.starterEvent.sectionDesc':
    'Gói Thẻ Credit/EXP và Voucher tặng khi mở khóa GEAR (mặc định 1 lần mỗi save).',
  'admin.starterEvent.enabled': 'Bật sự kiện tân thủ',
  'admin.starterEvent.modeLabel': 'Chế độ trao quà',
  'admin.starterEvent.modeOnce': '1 lần mỗi save (oncePerSave)',
  'admin.starterEvent.modePerGear': 'Mỗi GEAR khi mở khóa (perGear)',
  'admin.starterEvent.modeOnceDesc':
    'Chỉ trao 1 lần cho GEAR đầu tiên mở khóa trong file save (hoặc khi tạo chiến dịch mới).',
  'admin.starterEvent.modePerGearDesc':
    'Mỗi GEAR khi được mở khóa sẽ nhận trọn gói quà (nếu chưa nhận trước đó).',
  'admin.starterEvent.entriesTitle': 'Danh sách quà trong gói (tối đa 20 dòng)',
  'admin.starterEvent.addRowBtn': 'Thêm dòng',
  'admin.starterEvent.deleteRow': 'Xóa',
  'admin.starterEvent.emptyEntries': 'Chưa có dòng quà nào. Bấm "Thêm dòng" để thêm.',
  'admin.starterEvent.typeLabel': 'Loại',
  'admin.starterEvent.valueLabel': 'Mệnh giá',
  'admin.starterEvent.qtyLabel': 'Số lượng',
  'admin.starterEvent.typeCardCredit': 'Thẻ Credit',
  'admin.starterEvent.typeCardExp': 'Thẻ EXP',
  'admin.starterEvent.typeMedal': 'Huân chương',
  'admin.starterEvent.typeVoucherCredit': 'Voucher Credit',
  'admin.starterEvent.typeVoucherExp': 'Voucher EXP',
  'admin.starterEvent.typeBuffCard': 'Thẻ buff',
  'admin.starterEvent.typeSupply': 'Vật tư',
  'admin.starterEvent.cardValueHint': 'Credit: 100–10.000.000 · EXP: 100–1.000.000',
  'admin.starterEvent.customValueOption': 'Tùy chỉnh {value}',
  'admin.starterEvent.tierCreditOpt': 'T{tier}: +{value} Credit',
  'admin.starterEvent.tierExpOpt': 'T{tier}: +{value} EXP (tối đa +{lv} cấp)',
  'admin.starterEvent.tierMedalOpt': 'T{tier}: +{wp} WP',
  'admin.starterEvent.cardExpLiveEx': 'Thẻ EXP T{tier}: +{value} EXP, tối đa +{lv} cấp',
  'admin.starterEvent.cardCreditLiveEx': 'Thẻ Credit T{tier}: +{value} Credit',
  'admin.starterEvent.medalLiveEx': '{name}: +{wp} WP',
  'admin.starterEvent.qtyHint': 'Số lượng 0–999 (0 = tạm tắt)',
  'admin.starterEvent.rowExample': '{name} x{qty} = {total} {unit}',
  'admin.starterEvent.rowItemExample': '{name} x{qty}',
  'admin.starterEvent.rowDisabledNote': 'Số lượng 0 (giữ trong cấu hình, không cấp, ẩn khỏi tóm tắt)',
  'admin.starterEvent.menuGroupCards': 'Thẻ & Huân chương',
  'admin.starterEvent.menuGroupVouchers': 'Voucher',
  'admin.starterEvent.menuGroupBuffCards': 'Thẻ buff',
  'admin.starterEvent.menuGroupSupplies': 'Vật tư',
  'admin.starterEvent.pickTier': 'Bậc (Tier)',
  'admin.starterEvent.pickItem': 'Vật phẩm',
  'admin.starterEvent.totalLine':
    'Tổng: {credit} credit, {exp} EXP (≈ Lv.{lv} từ Lv.1), voucher credit {voucherCredit}, voucher EXP {voucherExp}',
  'admin.starterEvent.totalLineExtra':
    'Tổng: {credit} credit, {exp} EXP (≈ Lv.{lv} từ Lv.1), voucher credit {voucherCredit}, voucher EXP {voucherExp}, thẻ buff {buffCards}, vật tư {supplies}',
  'admin.starterEvent.grantedStatus': 'Đã cấp cho: {list}',
  'admin.starterEvent.grantedNone': 'Chưa cấp cho GEAR nào.',
  'admin.starterEvent.testGrantBtn': 'Tặng gói tân thủ (test)',
  'admin.starterEvent.testGrantDone': 'Đã tặng {count} dòng quà tân thủ vào hành trang.',
  'admin.starterEvent.allowRegrantBtn': 'Cho phép cấp lại',
  'admin.starterEvent.allowRegrantDone': 'Đã xóa dấu đã nhận gói tân thủ.',
  'admin.starterEvent.resetBtn': 'Khôi phục mặc định',
  'admin.starterEvent.resetDone': 'Đã khôi phục gói tân thủ mặc định.',

  // Buff Cards
  'buffCard.kind.exp': 'EXP',
  'buffCard.kind.max_hp': 'HP tối đa',
  'buffCard.kind.max_shield': 'Khiên tối đa',
  'buffCard.kind.max_sp': 'SP tối đa',
  'buffCard.kind.attack': 'Công kích',
  'buffCard.kind.defense': 'Phòng thủ',
  'buffCard.kind.dodge': 'Né tránh',
  'buffCard.name.exp0': 'Thẻ Tăng EXP Thường',
  'buffCard.name.exp': 'Thẻ Tăng EXP T{tier}',
  'buffCard.name.max_hp': 'Thẻ Mở rộng HP T{tier}',
  'buffCard.name.max_shield': 'Thẻ Mở rộng Khiên T{tier}',
  'buffCard.name.max_sp': 'Thẻ Mở rộng SP T{tier}',
  'buffCard.name.attack': 'Thẻ Công kích T{tier}',
  'buffCard.name.defense': 'Thẻ Phòng thủ T{tier}',
  'buffCard.name.dodge': 'Thẻ Né tránh T{tier}',
  'buffCard.effectDesc': '+{pct}% {stat} trong {battles} trận',
  'buffCard.effectPointsDesc': '+{pct} điểm {stat} trong {battles} trận',
  'buffCard.activeEntry': '{stat} +{pct}% (T{tier}) - còn {battles} trận',
  'warehouse.buffSectionTitle': 'Thẻ buff ({count})',
  'warehouse.buffEmpty': 'Chưa sở hữu thẻ buff nào.',
  'warehouse.activeBuffsTitle': 'Buff đang chạy',
  'warehouse.activeBuffsEmpty': 'Chưa có buff nào đang chạy.',
  'warehouse.buffUseOne': 'Dùng 1',
  'warehouse.buffBusy': 'Đang chiến đấu hoặc tự động đánh — không thể dùng thẻ buff.',
  'warehouse.buffMaxStack': 'Tối đa {max} trận',
  'warehouse.buffConfirmTitle': 'Xác nhận thay buff?',
  'warehouse.buffConfirmBody': 'Thay buff {old} bằng {next}? Buff cũ sẽ mất',
  'warehouse.buffConfirmBtn': 'Xác nhận',
  'warehouse.buffCancelBtn': 'Hủy',
  'warehouse.buffUsedMsg': 'Đã kích hoạt {name} (còn {battles} trận).',
  'warehouse.medalSectionTitle': 'Huân chương ({count})',
  'warehouse.medalLore': 'Liên Minh VSS phong tặng cho các anh hùng có công',
  'warehouse.medalEmpty': 'Chưa sở hữu huân chương nào.',
  'warehouse.medalUseOne': 'Dùng 1',
  'warehouse.medalUseAll': 'Dùng hết',
  'warehouse.medalUsedMsg': '+{wp} WP ({qty}× {name})',
  'warehouse.medalBusy': 'Đang chiến đấu hoặc tự động đánh — không thể dùng huân chương.',
  'admin.buffCards.title': 'Thẻ buff',
  'admin.buffCards.sectionDesc':
    'Số trận, cộng dồn tối đa, phần trăm theo bậc, giá WP và tỉ lệ xuất hiện thẻ buff.',
  'admin.buffCards.battlesPerCard': 'Số trận mỗi thẻ (1–20)',
  'admin.buffCards.battlesPerCardEx':
    '{name}: +{pct}% ATK trong {battles} trận',
  'admin.buffCards.maxStackBattles': 'Cộng dồn tối đa (1–200 trận)',
  'admin.buffCards.maxStackBattlesEx':
    'Cộng dồn tối đa {max} trận = {cards} thẻ',
  'admin.buffCards.priceMult': 'Hệ số giá WP (0.1–20)',
  'admin.buffCards.priceMultEx':
    'Thẻ Công kích T3 gốc {base} WP -> {price} WP',
  'admin.buffCards.shopBaseRate': 'Tỉ lệ cơ bản (%) (0–100)',
  'admin.buffCards.shopDecay': 'Giảm mỗi bậc (%) (0–100)',
  'admin.buffCards.shopMinRate': 'Tỉ lệ tối thiểu (%) (0–cơ bản)',
  'admin.buffCards.shopRateEx':
    'Tỉ lệ T1 {r1}% - T5 {r5}% (min {min}%)',
  'admin.buffCards.tableTitle': 'Phần trăm & Giá WP theo Loại × Bậc',
  'admin.buffCards.tablePercent': '%',
  'admin.buffCards.tableWp': 'WP',
  'admin.buffCards.tableExample':
    'Ví dụ T{tier} ({kind}): +{pct}% · {wp} WP',
  'admin.buffCards.resetBtn': 'Khôi phục mặc định',
  'admin.buffCards.resetDone': 'Đã khôi phục mặc định Thẻ buff.',
  'admin.buffCards.giftTitle': 'Tặng thẻ buff (test)',
  'admin.buffCards.giftBtn': 'Tặng',
  'admin.buffCards.giftDone': 'Đã tặng {qty}× {name} cho phi công.',
  'shop.blackMarketBadge': 'Chợ đen',
  'shop.blackMarketWpValue': 'Giá trị: +{wp} WP',
  'shop.blackMarketBuyBtn': 'Mua ({price} CR)',
  'shop.blackMarketBoughtMsg':
    'Đã mua {name} từ Chợ đen với {price} CR — mở Kho đồ để dùng.',
  'map.monthReport.title': 'Báo cáo tháng {month}',
  'map.monthReport.monthsElapsed': 'Đã qua {count} tháng',
  'map.monthReport.sectorIncome': 'Thu nhập căn cứ',
  'map.monthReport.capitalSalary': 'Lương Thủ đô',
  'map.monthReport.salaryFormula':
    'Hệ số ×{coef} ({captured}/{total} căn cứ phụ)',
  'map.monthReport.medals': 'Huân chương nhận được',
  'map.monthReport.medalsNone': 'Không có',
  'map.monthReport.basesLost': 'Căn cứ bị mất',
  'map.monthReport.basesRepaired': 'Căn cứ sửa xong',
  'map.monthReport.none': 'Không có',
  'map.monthReport.close': 'Đóng',
  'admin.cardTiersMedals.title': 'Thẻ cấp bậc & Huân chương',
  'admin.cardTiersMedals.sectionDesc':
    'Giá trị/giới hạn cấp thẻ EXP & Credit, huân chương WP, chợ đen, lương tháng & bật/tắt Báo cáo tháng.',
  'admin.cardTiersMedals.cardTiersTitle': 'Bảng cấp bậc thẻ (T1–T5)',
  'admin.cardTiersMedals.tierCol': 'Bậc',
  'admin.cardTiersMedals.expValCol': 'EXP thẻ',
  'admin.cardTiersMedals.expMaxLvlCol': 'Cấp tối đa/thẻ (1–20)',
  'admin.cardTiersMedals.creditValCol': 'Credit thẻ',
  'admin.cardTiersMedals.expTierEx':
    'Thẻ EXP T{tier} = {exp} EXP, tối đa +{lvl} cấp',
  'admin.cardTiersMedals.creditTierEx': 'Thẻ Credit T{tier} = {cr} CR',
  'admin.cardTiersMedals.previewWastePct': 'Ngưỡng cảnh báo bỏ phí EXP (%) (0–100)',
  'admin.cardTiersMedals.previewWastePctEx':
    'Hỏi xác nhận nếu bỏ phí >= {pct}% EXP thẻ',
  'admin.cardTiersMedals.showMonthReport': 'Hiển thị popup Báo cáo tháng khi qua tháng',
  'admin.cardTiersMedals.showMonthReportEx':
    'Đang {state} khi bấm Qua tháng ở Bản đồ',
  'admin.cardTiersMedals.stateOn': 'BẬT',
  'admin.cardTiersMedals.stateOff': 'TẮT',
  'admin.cardTiersMedals.medalsTitle': 'Huân chương danh dự & Chợ đen',
  'admin.cardTiersMedals.medalWpCol': 'Giá trị WP',
  'admin.cardTiersMedals.medalWpEx': 'Huân chương T{tier} = {wp} WP',
  'admin.cardTiersMedals.bmRatePct': 'Tỉ lệ xuất hiện Chợ đen (%) (0–10)',
  'admin.cardTiersMedals.bmRatePctEx':
    'Mỗi lần roll Chợ Credit có {pct}% ra 1 huân chương Chợ đen',
  'admin.cardTiersMedals.bmCreditPerWp': 'Giá Chợ đen (Credit / 1 WP)',
  'admin.cardTiersMedals.bmCreditPerWpEx': 'T1 chợ đen: {price} CR',
  'admin.cardTiersMedals.bmWeightCol': 'Tỉ trọng Chợ đen',
  'admin.cardTiersMedals.bmWeightEx': 'T{tier}: {pct}% trong Chợ đen',
  'admin.cardTiersMedals.salaryTitle': 'Lương tháng Thủ đô',
  'admin.cardTiersMedals.salaryBaseWp': 'Lương cơ bản (WP)',
  'admin.cardTiersMedals.salaryPerBaseWp': 'Cộng thêm mỗi căn cứ phụ (WP)',
  'admin.cardTiersMedals.coefBase': 'Hệ số nền',
  'admin.cardTiersMedals.coefStepPct': 'Tăng hệ số mỗi mốc (%)',
  'admin.cardTiersMedals.coefEveryPct': 'Mỗi mốc kiểm soát (%)',
  'admin.cardTiersMedals.salary620Ex':
    'Lương tháng với 6/20 căn cứ phụ: ({base}+{sub}) × {coef} = {total} WP',
  'admin.cardTiersMedals.medalDropsTitle': 'Sản lượng Huân chương/tháng & Mở khóa bậc',
  'admin.cardTiersMedals.homeMedalMin': 'Thủ đô min',
  'admin.cardTiersMedals.homeMedalMax': 'Thủ đô max',
  'admin.cardTiersMedals.homeMedalEx':
    'Thủ đô phát ngẫu nhiên {min}–{max} huân chương/tháng',
  'admin.cardTiersMedals.subBaseMedalMin': 'Căn cứ phụ min/căn cứ',
  'admin.cardTiersMedals.subBaseMedalBaseMax': 'Căn cứ phụ max nền',
  'admin.cardTiersMedals.subBaseMedalStep': 'Tăng max mỗi 10% kiểm soát',
  'admin.cardTiersMedals.medalMonthlyEx':
    'Ước tính huân chương/tháng với 20% và 60% căn cứ: {m20} / {m60} huân chương',
  'admin.cardTiersMedals.tierUnlockLabel': 'Mở khóa T{tier}: % >= / Số căn cứ >= (0 = tắt)',
  'admin.cardTiersMedals.tierUnlockEx':
    'Mở khóa T{tier} khi >= {pct}% hoặc >= {count} căn cứ (0 = tắt)',
  'admin.cardTiersMedals.wpEstimateLine':
    'Ước tính WP/tháng: 20% căn cứ ≈ {wp20} WP (Lương {s20} + HC {medWp20}) · 60% căn cứ ≈ {wp60} WP (Lương {s60} + HC {medWp60})',
  'admin.cardTiersMedals.resetBtn': 'Khôi phục mặc định',
  'admin.cardTiersMedals.resetDone': 'Đã khôi phục mặc định Thẻ cấp bậc & Huân chương.',

  // Admin CP — Bảng giá vật phẩm (PRICE-1a)
  'admin.battleSection.priceTable.title': 'Bảng giá vật phẩm',
  'admin.battleSection.priceTable.desc':
    'Xem mặc định và đặt giá riêng cho từng vật tư và thẻ kỹ năng',
  'admin.priceTable.overrideCount': 'Đang ghi đè: {count} mục',
  'admin.priceTable.resetAll': 'Đặt lại tất cả',
  'admin.priceTable.resetAllConfirm': 'Xác nhận đặt lại toàn bộ giá riêng?',
  'admin.priceTable.tab.supplies': 'Vật tư',
  'admin.priceTable.tab.skillCards': 'Thẻ kỹ năng',
  'admin.priceTable.tab.other': 'Khác',
  'admin.priceTable.searchPlaceholder': 'Tìm theo tên, mã hoặc bậc...',
  'admin.priceTable.empty': 'Không tìm thấy mục phù hợp.',
  'admin.priceTable.defaultLabel': 'Mặc định',
  'admin.priceTable.overrideInput': 'Giá riêng',
  'admin.priceTable.defaultPlaceholder': 'Mặc định',
  'admin.priceTable.finalLabel': 'Giá áp dụng',
  'admin.priceTable.resetRow': 'Đặt lại',
  'admin.priceTable.liveResaleEx': 'Giá bán lại = {pct}% = {amount} {unit}',
  'admin.priceTable.editedInSection': 'Chỉnh tại mục: {section}',
  'admin.priceTable.other.buffCards': 'Thẻ buff',
  'admin.priceTable.other.vouchers': 'Voucher',
  'admin.priceTable.other.crates': 'Rương vật tư',
  'admin.priceTable.other.expCreditCards': 'Thẻ EXP/Credit',
  'admin.priceTable.other.medals': 'Huân chương',

  // Admin CP — ADM-UI2 sections & field descriptions
  'admin.pilotSection.levelExp.title': 'Cấp độ & EXP',
  'admin.pilotSection.levelExp.desc':
    'Đặt cấp trực tiếp, đổi trần cấp tối đa và cộng thêm EXP cho Gear mục tiêu',
  'admin.pilotSection.statsGears.title': 'Điểm tiềm năng & Mở khóa Gear',
  'admin.pilotSection.statsGears.desc':
    'Đặt hoặc cộng điểm chỉ số, hoàn điểm đã cộng và mở khóa toàn bộ 4 Gear',
  'admin.pilotSection.currency.title': 'Tiền tệ (Credit & WP)',
  'admin.pilotSection.currency.desc':
    'Đặt hoặc cộng trực tiếp số dư Credit và War Points cho phi công',

  'admin.itemsSection.capacity.title': 'Sức chứa Hòm & Kho',
  'admin.itemsSection.capacity.desc':
    'Số ô tối đa của Hòm đồ và Kho đồ',
  'admin.itemsSection.generator.title': 'Tạo vật phẩm thử',
  'admin.itemsSection.generator.desc':
    'Sinh trang bị theo ô, bậc, độ hiếm, cấp yêu cầu hoặc lấp đầy túi đồ để kiểm thử',
  'admin.itemsSection.delete.title': 'Xóa toàn bộ kho đồ',
  'admin.itemsSection.delete.desc':
    'Xóa nhanh vật phẩm chưa trang bị theo bộ lọc hoặc dọn sạch toàn bộ túi',

  'admin.starterSection.general.title': 'Bật/tắt & khôi phục Bộ Starter',
  'admin.starterSection.general.desc':
    'Bật tắt cơ chế cấp đồ khởi đầu theo ô cố định và đặt lại cấu hình mặc định',
  'admin.starterSection.boost.title': 'Hỗ trợ tân thủ (% chỉ số)',
  'admin.starterSection.boost.desc':
    'Tăng thêm phần trăm chất lượng roll cho đồ Starter và chọn phạm vi áp dụng',
  'admin.starterSection.slots.title': 'Cấu hình 6 ô trang bị Starter',
  'admin.starterSection.slots.desc':
    'Chọn mẫu vật phẩm, cấp độ và chất lượng cố định cho từng ô trang bị khởi đầu',

  'admin.shopSection.stock.title': 'Kho hàng, giá & tỉ lệ hiếm',
  'admin.shopSection.stock.desc':
    'Chỉnh số món bày bán mỗi đợt, hệ số giá Credit, trọng số độ hiếm và làm mới kho',
  'admin.shopSection.wpRefresh.title': 'Làm mới Chợ WP',
  'admin.shopSection.wpRefresh.desc':
    'Số lượt làm mới tối đa mỗi tháng, lượt miễn phí đầu tháng và đơn giá WP tăng dần',
  'admin.shopSection.forceAdd.title': 'Thêm món chỉ định vào shop',
  'admin.shopSection.forceAdd.desc':
    'Đưa ngay một trang bị tùy chọn vào danh sách bày bán của cửa hàng Credit',
  'admin.shopSection.moduleDrop.title': 'Tỉ lệ rớt & trọng số Module',
  'admin.shopSection.moduleDrop.desc':
    'Điều chỉnh xác suất rơi linh kiện nâng cấp, số ô shop và trọng số từng loại chỉ số',

  'admin.skillsSection.actions.title': 'Thao tác kỹ năng & thẻ mở khóa',
  'admin.skillsSection.actions.desc':
    'Mở khóa toàn bộ kỹ năng cho Gear đang chọn, cấp hết thẻ mở khóa và đặt lại hồi chiêu',
  'admin.skillsSection.limits.title': 'Giới hạn kỹ năng',
  'admin.skillsSection.limits.desc':
    'Cấp nâng tối đa, mức tăng nội tại sau Lv.5, trần % hồi mỗi lần',

  'admin.displaySection.notice.title': 'Thông báo',
  'admin.displaySection.notice.desc':
    'Thời gian tự đóng banner thông báo',
  'admin.displaySection.extraInfo.title': 'Thông tin bổ sung cho người chơi',
  'admin.displaySection.extraInfo.desc':
    'Ẩn hoặc hiện chi tiết nội bộ (phút thật, chu kỳ sự kiện, chia quỹ, công thức) trên màn hình người chơi',

  'admin.campaignSection.month.title': 'Tháng chiến dịch & Mở bản đồ',
  'admin.campaignSection.month.desc':
    'Chỉnh nhanh tháng chiến dịch hiện tại và mở khóa toàn bộ khu vực trên bản đồ',
  'admin.campaignSection.bases.title': 'Kiểm soát căn cứ & Đột kích',
  'admin.campaignSection.bases.desc':
    'Đổi phe chiếm giữ từng căn cứ, kích hoạt địch đột kích hoặc bỏ qua luật tiền tuyến',
  'admin.campaignSection.pirates.title': 'Hải tặc không gian',
  'admin.campaignSection.pirates.desc':
    'Điều chỉnh tỉ lệ xuất hiện, thời hạn, phần thưởng và tạo nhanh sự kiện hải tặc',

  'admin.formationSection.capacities.title': 'Sức chứa 3 hàng đội hình',
  'admin.formationSection.capacities.desc':
    'Thiết lập số tàu tối thiểu (mục tiêu xếp tự động), tối đa ở hàng Tiền, Trung, Hậu và tổng số tàu mỗi phe',
  'admin.formationSection.modifiers.title': 'Hệ số chỉ số theo hàng',
  'admin.formationSection.modifiers.desc':
    'Cộng hoặc trừ phần trăm Phòng thủ, Sát thương và Sát thương tầm xa ở mỗi hàng',

  'admin.systemSection.i18n.title': 'Gỡ lỗi i18n',
  'admin.systemSection.i18n.desc':
    'Hiển thị mã khóa dịch thô trên toàn bộ giao diện để kiểm tra chuỗi ngôn ngữ',
  'admin.systemSection.save.title': 'Sao lưu, Nhập & Xóa dữ liệu lưu',
  'admin.systemSection.save.desc':
    'Sao chép hoặc tải file JSON save hiện tại, nhập lại bản lưu hoặc đặt lại từ đầu',
  'admin.systemSection.errors.title': 'Nhật ký lỗi',
  'admin.systemSection.errors.desc':
    'Theo dõi các lỗi phát sinh trong phiên chạy và xóa nhật ký khi cần',
  'admin.systemSection.inspector.title': 'Kiểm tra trạng thái (Live State)',
  'admin.systemSection.inspector.desc':
    'Xem nhanh ảnh chụp JSON của phi công, cửa hàng, trận đánh và adminConfig hiện tại',
  'admin.systemSection.contentSource.title': 'Nguồn nội dung (Thư viện)',
  'admin.systemSection.contentSource.desc':
    'Chọn bản ảnh/truyện pilot lấy từ CDN; chỉ áp dụng trên máy này.',
  'admin.systemSection.contentSource.currentHeading': 'Nguồn đang dùng',
  'admin.systemSection.contentSource.sourceLabel': 'Nguồn',
  'admin.systemSection.contentSource.tagLabel': 'Tag',
  'admin.systemSection.contentSource.commitLabel': 'Commit',
  'admin.systemSection.contentSource.dateLabel': 'Ngày',
  'admin.systemSection.contentSource.countsLabel': 'Số lượng',
  'admin.systemSection.contentSource.countsValue':
    '{pilots} pilot · {images} ảnh · {chapters} chương',
  'admin.systemSection.contentSource.staleBadge': 'Đang dùng bản đã lưu',
  'admin.systemSection.contentSource.modeAuto':
    'Tự động – bản ổn định mới nhất',
  'admin.systemSection.contentSource.modePreview': 'Bản thử (preview)',
  'admin.systemSection.contentSource.modeTag': 'Chọn bản cụ thể',
  'admin.systemSection.contentSource.modeUrl': 'Link danh sách (manifest)',
  'admin.systemSection.contentSource.urlInputLabel': 'Địa chỉ file manifest.json',
  'admin.systemSection.contentSource.urlInputPlaceholder':
    'https://.../manifest.json',
  'admin.systemSection.contentSource.urlLiveExample':
    'https://raw.githubusercontent.com/viettanpham/starfront-assets/dream-ace-v2/starfront-world-assets/manifest.json → ảnh lấy theo đường dẫn trong file, ví dụ v2/sakura/01.webp',
  'admin.systemSection.contentSource.urlLoadedCounts':
    'Đọc được {pilots} phi công · {images} ảnh',
  'admin.systemSection.contentSource.urlInvalidError':
    'Link sai: vui lòng nhập địa chỉ http:// hoặc https:// hợp lệ.',
  'admin.systemSection.contentSource.urlLoadError':
    'Không tải được danh sách: {error}',
  'admin.systemSection.contentSource.selectLabel': 'Danh sách bản phát hành',
  'admin.systemSection.contentSource.selectPlaceholder':
    'Chưa có danh sách bản phát hành',
  'admin.systemSection.contentSource.checkBtn': 'Kiểm tra cập nhật',
  'admin.systemSection.contentSource.checkingBtn': 'Đang kiểm tra...',
  'admin.systemSection.contentSource.applyBtn': 'Áp dụng',
  'admin.systemSection.contentSource.upToDate': 'Đã là bản mới nhất',
  'admin.systemSection.contentSource.newVersion': 'Có bản mới: {tag}',
  'admin.systemSection.contentSource.checkError': 'Không thể kiểm tra kênh CDN.',
  'admin.systemSection.contentSource.appliedFlash':
    'Đã áp dụng nguồn nội dung: {label}',
  'admin.systemSection.contentSource.liveExample': 'Đang chọn: {detail}',
  'admin.systemSection.contentSource.liveDetailWithCounts':
    '{tag} · {pilots} pilot · {images} ảnh',

  'admin.fieldDesc.setLevel':
    'Đặt ngay cấp hiện tại cho Gear mục tiêu trong khoảng giới hạn cho phép',
  'admin.fieldDesc.addExp':
    'Cộng thêm lượng EXP nhập vào để tăng cấp và kiểm thử tiến độ Gear',
  'admin.fieldDesc.statPoints':
    'Gán trực tiếp, cộng thêm hoặc hoàn lại toàn bộ điểm tiềm năng của Gear',
  'admin.fieldDesc.credits':
    'Gán hoặc cộng thêm Credit dùng mua trang bị, nâng cấp và sửa chữa',
  'admin.fieldDesc.warPoints':
    'Gán hoặc cộng thêm War Points dùng trong Chợ WP và mua thẻ, vật tư',
  'admin.fieldDesc.itemsReqLevel':
    'Để trống để tự động gán theo cấp Gear; nhập số để ép cấp yêu cầu',
  'admin.fieldDesc.itemsRollQuality':
    'Độ chuẩn chỉ số (1–100%); để trống để quay ngẫu nhiên theo độ hiếm',
  'admin.fieldDesc.itemsCleanupFilter':
    'Xóa đồ chưa mặc có độ hiếm và bậc từ mức chọn trở xuống, hoặc xóa toàn bộ',
  'admin.fieldDesc.starterEnabled':
    'Tắt mục này sẽ ngừng tự cấp trang bị Starter khi mở Gear mới hoặc lấp ô trống',
  'admin.fieldDesc.starterBoostScope':
    'Chỉ cộng thêm cho Gear mở khóa mới hoặc cho phép lấp nhanh các ô đang trống',
  'admin.fieldDesc.shopPriceMultiplier':
    'Nhân trực tiếp vào giá Credit của toàn bộ trang bị bày bán trong cửa hàng',
  'admin.fieldDesc.shopRarityWeights':
    'Trọng số càng cao thì độ hiếm đó xuất hiện càng nhiều (tỉ lệ tương đối)',
  'admin.fieldDesc.campaignMonth':
    'Nhảy tháng chiến dịch để kiểm thử lương tháng, hải tặc và hồi phục căn cứ',
  'admin.fieldDesc.campaignIgnoreFrontline':
    'Cho phép đánh vào mọi căn cứ bất kể đường nối tiền tuyến để kiểm thử nhanh',
  'admin.fieldDesc.formationMaxPerSide':
    'Tổng số tàu tối đa mỗi phe có thể triển khai trên cả 3 hàng trong trận',
  'admin.fieldDesc.systemRawI18n':
    'Bật để hiển thị tên khóa i18n gốc thay cho văn bản đã dịch trên giao diện',

  'admin.skillEditor.title': 'Trình soạn skill',
  'admin.skillEditor.sectionDesc':
    'Tạo, nhân bản, bật/tắt, xem trước và xuất/nhập JSON kỹ năng mod mà không sửa kỹ năng hệ thống',
  'admin.skillEditor.newMod': 'Tạo mod mới',
  'admin.skillEditor.exportJson': 'Xuất JSON',
  'admin.skillEditor.importJson': 'Nhập JSON',
  'admin.skillEditor.importSummary': 'Thêm {added} · Bỏ qua {skipped} (lỗi)',
  'admin.skillEditor.importInvalidJson': 'File JSON không hợp lệ hoặc sai định dạng danh sách skill mod',
  'admin.skillEditor.importOverwriteTitle': 'Trùng ID kỹ năng mod ({count}): {ids}',
  'admin.skillEditor.importOverwriteBtn': 'Ghi đè',
  'admin.skillEditor.importSkipDupBtn': 'Bỏ qua trùng',
  'admin.skillEditor.modsListTitle': 'Kỹ năng Mod ({count}/{max})',
  'admin.skillEditor.modsEmpty': 'Chưa có kỹ năng mod nào. Tạo mới hoặc nhân bản từ kỹ năng hệ thống.',
  'admin.skillEditor.sysListTitle': 'Kỹ năng Hệ thống (chỉ đọc · {count})',
  'admin.skillEditor.sysSearchPlaceholder': 'Tìm theo tên hoặc ID...',
  'admin.skillEditor.filterAllClasses': 'Tất cả class',
  'admin.skillEditor.filterAllTypes': 'Tất cả loại',
  'admin.skillEditor.cloneBtn': 'Nhân bản',
  'admin.skillEditor.editBtn': 'Sửa',
  'admin.skillEditor.disableBtn': 'Tắt',
  'admin.skillEditor.enableBtn': 'Bật',
  'admin.skillEditor.deleteBtn': 'Xoá',
  'admin.skillEditor.disabledTag': 'Đang tắt',
  'admin.skillEditor.readOnlyTag': 'Hệ thống',
  'admin.skillEditor.learnedDeleteBlocked': 'Không thể xoá: đã học trên {classes}',
  'admin.skillEditor.formCreateTitle': 'Tạo kỹ năng mod mới',
  'admin.skillEditor.formEditTitle': 'Chỉnh sửa mod: {id}',
  'admin.skillEditor.saveBtn': 'Lưu',
  'admin.skillEditor.cancelBtn': 'Hủy',
  'admin.skillEditor.fieldId': 'ID mod (mod_<slug>)',
  'admin.skillEditor.fieldClass': 'Class',
  'admin.skillEditor.fieldCategory': 'Loại kỹ năng',
  'admin.skillEditor.categoryActive': 'Chủ động',
  'admin.skillEditor.categoryPassive': 'Bị động',
  'admin.skillEditor.fieldNameVi': 'Tên tiếng Việt',
  'admin.skillEditor.fieldNameEn': 'Tên tiếng Anh',
  'admin.skillEditor.fieldDescVi': 'Mô tả tiếng Việt',
  'admin.skillEditor.fieldDescEn': 'Mô tả tiếng Anh',
  'admin.skillEditor.fieldIcon': 'Biểu tượng (Catalog)',
  'admin.skillEditor.iconPickerToggle': 'Chọn icon',
  'admin.skillEditor.iconSearchPlaceholder': 'Tìm theo tên, ID hoặc symbol...',
  'admin.skillEditor.fieldUnlockLevel': 'Cấp mở khóa',
  'admin.skillEditor.fieldUnlockLevelDesc': 'Cấp GEAR cần để mở khóa cấp 1 (1–100)',
  'admin.skillEditor.fieldUnlockLevelEx': 'Mở Lv.1 ở GEAR Lv.{lv}; lên Lv.{max} ở GEAR ≥ Lv.{reqMax}',
  'admin.skillEditor.fieldSpCost': 'Tiêu hao SP',
  'admin.skillEditor.fieldSpCostDesc': 'Lượng SP tiêu hao mỗi lần kích hoạt (0–200)',
  'admin.skillEditor.fieldSpCostExZero': '0 SP: dùng miễn phí không tốn năng lượng',
  'admin.skillEditor.fieldSpCostEx': 'Với 100 SP: dùng tối đa {uses} lần trước khi cạn',
  'admin.skillEditor.fieldCooldown': 'Hồi chiêu (lượt)',
  'admin.skillEditor.fieldCooldownDesc': 'Số lượt chờ trước khi dùng lại (0–10)',
  'admin.skillEditor.fieldCooldownExZero': '0 lượt: dùng liên tiếp mỗi lượt',
  'admin.skillEditor.fieldCooldownEx': 'Dùng ở lượt 1 → sẵn sàng lại ở lượt {readyTurn}',
  'admin.skillEditor.fieldTargetType': 'Mục tiêu kỹ năng',
  'admin.skillEditor.effectsTitle': 'Hiệu ứng Spec ({count}/3)',
  'admin.skillEditor.addEffectBtn': '+ Thêm hiệu ứng',
  'admin.skillEditor.removeEffectBtn': 'Bỏ',
  'admin.skillEditor.effectKind': 'Loại hiệu ứng',
  'admin.skillEditor.effectTarget': 'Áp dụng lên',
  'admin.skillEditor.effectTargetSkill': 'Mục tiêu kỹ năng',
  'admin.skillEditor.effectTargetSelf': 'Bản thân (Self)',
  'admin.skillEditor.effectKind.damage': 'Sát thương (xATK)',
  'admin.skillEditor.effectKind.heal_hp_pct': 'Hồi % Max HP',
  'admin.skillEditor.effectKind.restore_shield_pct': 'Hồi % Max Khiên',
  'admin.skillEditor.effectKind.restore_sp': 'Hồi SP cố định',
  'admin.skillEditor.effectKind.apply_status': 'Gắn trạng thái (Registry)',
  'admin.skillEditor.fieldPowerMult': 'Hệ số sát thương (0.1–5)',
  'admin.skillEditor.fieldPowerMultDesc': 'Nhân với ATK của Gear và tăng theo cấp kỹ năng',
  'admin.skillEditor.fieldPowerMultEx': 'Với 100 ATK: Lv1 = {lv1} DMG, Lv5 = {lv5} DMG',
  'admin.skillEditor.fieldPct': 'Phần trăm tối đa (1–100%)',
  'admin.skillEditor.fieldHealPctDesc': 'Hồi phần trăm Max HP mỗi lần dùng (theo giới hạn hồi phục)',
  'admin.skillEditor.fieldHealPctEx': 'Hồi {pct}% HP tối đa: Lv1 = {a} HP, Lv5 = {b} HP với GEAR 1000 HP',
  'admin.skillEditor.fieldShieldPctDesc': 'Hồi phần trăm Max Khiên và xóa Khiên nứt',
  'admin.skillEditor.fieldShieldPctEx': 'Hồi {pct}% Khiên tối đa: Lv1 = {a} SHD, Lv5 = {b} SHD với GEAR 500 SHD',
  'admin.skillEditor.fieldRestoreSp': 'Lượng SP hồi (1–200)',
  'admin.skillEditor.fieldRestoreSpDesc': 'Lượng SP cộng thêm và tăng dần theo cấp kỹ năng',
  'admin.skillEditor.fieldRestoreSpEx': 'Hồi SP: Lv1 = +{a} SP, Lv5 = +{b} SP',
  'admin.skillEditor.fieldStatusId': 'Trạng thái (lọc theo phe mục tiêu)',
  'admin.skillEditor.fieldStatusValue': 'Giá trị trạng thái (>= 0)',
  'admin.skillEditor.fieldStatusValueDesc': 'Độ lớn hiệu ứng (nhập số thập phân như 0.2 cho 20% nếu là %)',
  'admin.skillEditor.fieldStatusValueEx': 'Lv1 = {a}, Lv5 = {b}',
  'admin.skillEditor.fieldStatusDuration': 'Thời lượng (1–10 lượt)',
  'admin.skillEditor.fieldStatusDurationDesc': 'Số lượt hiệu ứng tồn tại sau khi gắn',
  'admin.skillEditor.fieldStatusDurationEx': 'Gắn ở lượt 1 → còn hiệu lực hết lượt {dur}',
  'admin.skillEditor.passiveTitle': 'Chỉ số Bị động ({count}/2)',
  'admin.skillEditor.addPassiveBtn': '+ Thêm chỉ số',
  'admin.skillEditor.passiveKey': 'Chỉ số cộng thêm',
  'admin.skillEditor.passivePerLevel': 'Giá trị mỗi cấp (>0 – 50)',
  'admin.skillEditor.passivePerLevelDesc': 'Tăng tuyến tính Lv1–5, sau Lv5 nhân hệ số scale bị động',
  'admin.skillEditor.passivePerLevelEx': 'Lv1 = +{lv1}, Lv5 = +{lv5}, Lv{max} = +{lvMax}',
  'admin.skillEditor.previewTitle': 'Xem trước thẻ kỹ năng (SkillView)',
  'admin.skillEditor.previewAtMax': 'Tối đa (Lv.{max})',
  'admin.skillEditor.err.maxMods': 'Đã đạt tối đa {max} kỹ năng mod',
  'admin.skillEditor.err.idFormat': 'ID phải có dạng mod_<slug> (chữ thường, số, _ hoặc -)',
  'admin.skillEditor.err.idClashSys': 'ID trùng với kỹ năng hệ thống có sẵn',
  'admin.skillEditor.err.idDuplicate': 'ID đã tồn tại trong danh sách mod',
  'admin.skillEditor.err.nameRequired': 'Cần nhập đầy đủ tên và mô tả tiếng Việt + tiếng Anh',
  'admin.skillEditor.err.iconInvalid': 'Icon không tồn tại trong Catalog',
  'admin.skillEditor.err.unlockLevel': 'Cấp mở khóa phải là số từ 1 đến 100',
  'admin.skillEditor.err.spCost': 'SP tiêu hao phải từ 0 đến 200',
  'admin.skillEditor.err.cooldown': 'Hồi chiêu phải từ 0 đến 10 lượt',
  'admin.skillEditor.err.spec': 'Hiệu ứng #{idx}: {code}',
  'admin.skillEditor.err.passive': 'Chỉ số bị động #{idx}: {code}',
  'admin.skillEditor.savedFlash': 'Đã lưu mod {id}',
  'admin.skillEditor.deletedFlash': 'Đã xoá mod {id}',

  // F2b-1 — Battle size up to 50 per side & reward soft cap
  'summary.battleScale': 'Quy mô {allies} vs {enemies}',
  'admin.battleSize.ceilingLabel': 'Trần số tàu mỗi bên (1–50)',
  'admin.battleSize.ceilingDesc':
    'Giới hạn tối đa số tàu mỗi bên trong mọi trận đấu (mặc định 50)',
  'admin.battleSize.overrideDesc':
    'Ép số tàu mỗi bên (1–{max}); để trống = theo luật từng khu vực',
  'admin.battleSize.overrideDefault': 'Theo khu vực',
  'admin.battleSize.rewardSoftCapLabel': 'Ngưỡng giảm thưởng địch (số tàu)',
  'admin.battleSize.rewardSoftCapDesc':
    'Tàu địch vượt quá ngưỡng này chỉ tính 50% EXP/Credit/WP (mặc định 16)',
  'admin.battleSize.sectorEditorTitle': 'Quy mô riêng theo khu vực',
  'admin.battleSize.sectorLabel': 'Khu vực',
  'admin.battleSize.modeLabel': 'Chế độ quy mô',
  'admin.battleSize.mode.default': 'Mặc định khu vực ({size}v{size})',
  'admin.battleSize.mode.fixed': 'Cố định (N vs N)',
  'admin.battleSize.mode.weights': 'Tỉ trọng (nhiều mốc)',
  'admin.battleSize.mode.wide': 'Dải rộng (Ta vs Địch)',
  'admin.battleSize.fixedSize': 'Số tàu mỗi bên',
  'admin.battleSize.weightsSizeCol': 'Số tàu',
  'admin.battleSize.weightsWeightCol': 'Tỉ trọng',
  'admin.battleSize.addWeightRow': '+ Thêm mốc',
  'admin.battleSize.removeRow': 'Xoá',
  'admin.battleSize.alliesMin': 'Ta tối thiểu',
  'admin.battleSize.alliesMax': 'Ta tối đa',
  'admin.battleSize.enemiesMin': 'Địch tối thiểu',
  'admin.battleSize.enemiesMax': 'Địch tối đa',
  'admin.battleSize.applySector': 'Áp dụng khu vực',
  'admin.battleSize.resetSector': 'Về mặc định',
  'admin.battleSize.resetAll': 'Đặt lại tất cả khu vực',
  'admin.battleSize.overrideCount': 'Đã tùy chỉnh {count} khu vực',
  'admin.battleSize.err.minGtMax': 'Giá trị tối thiểu không được lớn hơn tối đa (min <= max)',
  'admin.battleSize.err.exceedsCeiling': 'Giá trị không được vượt quá trần ({max})',
  'admin.battleSize.err.invalidSize': 'Số tàu phải là số nguyên từ 1 đến {max}',
  'admin.battleSize.err.emptyWeights': 'Cần ít nhất 1 mốc tỉ trọng > 0',
  'admin.battleSize.savedFlash': 'Đã lưu quy mô cho khu vực',

  // E1b: Admin CP Sự kiện + Top bar chip/panel + Toast
  'admin.events.sectionTitle': 'Sự kiện',
  'admin.events.sectionDesc':
    'Tạo, bật/tắt, chỉnh hiệu ứng và lịch tháng game cho sự kiện toàn cục (mẫu hệ thống không xóa được)',
  'admin.events.createBtn': 'Tạo mới',
  'admin.events.editBtn': 'Sửa',
  'admin.events.duplicateBtn': 'Nhân bản',
  'admin.events.duplicateSysBtn': 'Nhân bản thành sự kiện riêng',
  'admin.events.deleteBtn': 'Xóa',
  'admin.events.skipBtn': 'Bỏ qua sự kiện',
  'admin.events.skippedTag': 'Đã bỏ qua',
  'admin.events.empty': 'Chưa có sự kiện nào.',
  'admin.events.status.running': 'Đang chạy',
  'admin.events.status.upcoming': 'Sắp tới',
  'admin.events.status.expired': 'Hết hạn',
  'admin.events.status.disabled': 'Tắt',
  'admin.events.formTitleNew': 'Tạo sự kiện mới',
  'admin.events.formTitleEdit': 'Chỉnh sửa sự kiện',
  'admin.events.idLabel': 'Mã ID sự kiện',
  'admin.events.idReadOnlyNote': 'Mẫu hệ thống sys_* không đổi được ID',
  'admin.events.nameViLabel': 'Tên (Tiếng Việt)',
  'admin.events.nameEnLabel': 'Tên (English)',
  'admin.events.descViLabel': 'Mô tả (Tiếng Việt)',
  'admin.events.descEnLabel': 'Mô tả (English)',
  'admin.events.iconLabel': 'Biểu tượng',
  'admin.events.enabledLabel': 'Bật sự kiện',
  'admin.events.priorityLabel': 'Độ ưu tiên',
  'admin.events.priorityEx': 'Ưu tiên hiển thị: #{priority} (cao hơn đứng trước)',
  'admin.events.modifiersLabel': 'Hiệu chỉnh (Modifiers)',
  'admin.events.addModifierBtn': '+ Thêm hiệu chỉnh',
  'admin.events.removeModifierBtn': 'Bỏ',
  'admin.events.modTargetLabel': 'Chỉ số',
  'admin.events.modPercentLabel': 'Phần trăm (%)',
  'admin.events.modPercentEx': 'Ví dụ: {signed} (hệ số {mult}x)',
  'admin.events.modSideLabel': 'Phe',
  'admin.events.side.player': 'Phe ta',
  'admin.events.side.enemy': 'Phe địch',
  'admin.events.side.both': 'Cả hai phe',
  'admin.events.scopeLabel': 'Phạm vi',
  'admin.events.scopeGlobal': 'Toàn cục',
  'admin.events.scopeReadOnlyNote':
    'Phạm vi đang khóa ở chế độ chỉ đọc ({scope}); giữ nguyên hoặc chuyển về Toàn cục.',
  'admin.events.scopeResetGlobalBtn': 'Đặt thành Toàn cục',
  'admin.events.durationLabel': 'Thời hạn',
  'admin.events.durKind.worldMonths': 'Theo tháng game',
  'admin.events.durKind.combats': 'Số trận',
  'admin.events.durKind.window': 'Khoảng ngày/giờ',
  'admin.events.durKind.weekly': 'Lặp hằng tuần',
  'admin.events.durKind.untilOff': 'Tới khi tắt',
  'admin.events.durKindLegacyTag': 'giờ thật – cũ',
  'admin.events.legacyDurationHint': "Chọn 'Theo tháng game' để đổi",
  'admin.events.wmActiveLabel': 'Bật (tháng)',
  'admin.events.wmCooldownLabel': 'Nghỉ (tháng)',
  'admin.events.wmCooldownHint': 'Nghỉ tính từ lúc hết đợt bật',
  'admin.events.wmOffsetLabel': 'Bắt đầu sau (tháng)',
  'admin.events.wmRepeatLabel': 'Lặp lại',
  'admin.events.wmCycleEx':
    'Chu kỳ {months} tháng = {days} ngày game ≈ {real} thật (1 tháng = {sec} giây)',
  'admin.events.wmAlwaysOnCycleEx':
    'Bật {months} tháng liên tục (nghỉ 0, lặp lại — 1 tháng = {sec} giây)',
  'admin.events.wmSingleCycleEx':
    'Chạy 1 đợt {months} tháng = {days} ngày game ≈ {real} thật (1 tháng = {sec} giây)',
  'admin.events.wmSaveRunning': 'Save hiện tại: đang chạy, còn {time}',
  'admin.events.wmSaveAlwaysOn': 'Save hiện tại: đang chạy (luôn bật)',
  'admin.events.wmSaveStartsIn': 'Save hiện tại: bắt đầu sau {time}',
  'admin.events.wmSaveEnded': 'Save hiện tại: đã kết thúc',
  'admin.events.combatsNLabel': 'Số trận',
  'admin.events.combatsNEx': 'Áp dụng cho {n} trận hoàn tất',
  'admin.events.combatsDeadlineLabel': 'Hạn chót tùy chọn (timestamp ms, để trống = không)',
  'admin.events.windowStartLabel': 'Bắt đầu',
  'admin.events.windowEndLabel': 'Kết thúc',
  'admin.events.weeklyDaysLabel': 'Các ngày trong tuần',
  'admin.events.weeklyStartLabel': 'Giờ bắt đầu (HH:mm)',
  'admin.events.weeklyLengthLabel': 'Thời lượng (phút)',
  'admin.events.weeklyLengthEx': 'Kéo dài {mins} phút ({dur})',
  'admin.events.previewLabel': 'Xem trước',
  'admin.events.saveBtn': 'Lưu sự kiện',
  'admin.events.cancelBtn': 'Hủy',
  'admin.events.err.invalid': 'Dữ liệu sự kiện không hợp lệ.',
  'admin.events.err.noModifiers': 'Cần ít nhất 1 hiệu chỉnh (modifier).',
  'admin.events.err.duplicateId': 'ID sự kiện đã tồn tại.',
  'admin.events.err.windowRange': 'Thời điểm kết thúc phải sau thời điểm bắt đầu.',
  'admin.events.err.weeklyDays': 'Chọn ít nhất 1 ngày trong tuần.',
  'admin.events.savedFlash': 'Đã lưu sự kiện: {name}',
  'admin.events.deletedFlash': 'Đã xóa sự kiện: {name}',
  'admin.events.skippedFlash': 'Đã bỏ qua sự kiện: {name}',
  'admin.events.alwaysOnLabel': 'Luôn bật',
  'admin.events.winOnlyLabel': 'Chỉ khi thắng',
  'admin.events.winOnlyHint': 'Tắt = cộng cả khi thua',
  'admin.events.startAfterLabel': 'Bắt đầu sau (tháng)',
  'admin.events.startAfterHint':
    '0 = chạy ngay; chấp nhận số thập phân, tối đa 999999999',
  'admin.events.startAfterNowEx': 'Bắt đầu ngay (0 tháng = 0 ngày game)',
  'admin.events.startAfterEx':
    'Bắt đầu sau {months} tháng = {days} ngày game ≈ {real} thật',
  'admin.events.startAfterSaveWaiting': 'Save hiện tại: đang chờ, còn {time}',
  'admin.events.startAfterSaveStarted': 'Save hiện tại: đã bắt đầu',
  'admin.eventCaps.sectionTitle': 'Trần cộng dồn sự kiện',
  'admin.eventCaps.sectionDesc':
    'Giới hạn tối đa / tối thiểu (%) khi nhiều sự kiện cộng dồn theo từng chỉ số',
  'admin.eventCaps.unlimitedHint': '999999999 = không giới hạn (tối thiểu -100..0%)',
  'admin.eventCaps.colTarget': 'Chỉ số',
  'admin.eventCaps.colMax': 'Tối đa %',
  'admin.eventCaps.colMin': 'Tối thiểu %',
  'admin.eventCaps.resetBtn': 'Khôi phục mặc định',
  'admin.eventCaps.resetFlash': 'Đã khôi phục trần sự kiện mặc định',
  'admin.eventCaps.liveExample':
    '{goldenName} {goldenPct} + {nationalName} {nationalPct} = Credit {finalPct}',
  'admin.eventCaps.liveExampleCapped':
    '{goldenName} {goldenPct} + {nationalName} {nationalPct} = Credit {finalPct} (chặn theo trần {capPct})',
  'eventUi.chipText': '{count} sự kiện',
  'eventUi.panelTitle': 'Sự kiện đang diễn ra',
  'eventUi.upcomingTitle': 'Sắp diễn ra',
  'eventUi.activeSectionTitle': 'Đang diễn ra ({count})',
  'eventUi.upcomingSectionTitle': 'Sắp diễn ra ({count})',
  'eventUi.noneActive': 'Hiện không có sự kiện nào đang chạy.',
  'eventUi.remainingCombats': 'còn {n} trận',
  'eventUi.remainingTime': 'còn {time}',
  'eventUi.startsIn': 'Bắt đầu sau {time}',
  'eventUi.toastStart': 'Sự kiện bắt đầu: {name}',
  'eventUi.toastEnd': 'Sự kiện kết thúc: {name}',
  'eventUi.toastAutoClose': 'Tự đóng sau {sec}s',
  'eventUi.cycleLine': 'Chu kỳ: bật {active} tháng · nghỉ {cooldown} tháng',
  'eventUi.winOnlyTag': 'Chỉ khi thắng',

  // REINF-1: Admin CP Quân tiếp viện phòng thủ
  'admin.reinforcements.sectionTitle': 'Quân tiếp viện phòng thủ',
  'admin.reinforcements.sectionDesc':
    'Bên phòng thủ nhận thêm tàu NPC khi đánh căn cứ; min-max theo loại căn cứ',
  'admin.reinforcements.enabledLabel': 'Bật quân tiếp viện phòng thủ',
  'admin.reinforcements.enabledDesc':
    'Tắt = trận đấu giữ nguyên quy mô gốc, giống hệt hành vi cũ.',
  'admin.reinforcements.colBaseType': 'Loại căn cứ',
  'admin.reinforcements.colMin': 'Tối thiểu (+Min)',
  'admin.reinforcements.colMax': 'Tối đa (+Max)',
  'admin.reinforcements.minEx': 'Ít nhất +{min} → trận {base}v{base} thành {sideMin}v{base}',
  'admin.reinforcements.maxEx': 'Tối đa +{max} → trận {base}v{base} thành {sideMax}v{base}',
  'admin.reinforcements.rowEx':
    '{name}: bên thủ thêm {min} đến {max} tàu; trận {base}v{base} thành {sideMin}v{base} đến {sideMax}v{base}',
  'admin.reinforcements.resetBtn': 'Khôi phục mặc định',
  'admin.reinforcements.baseType.capital': 'Thủ đô',
  'admin.reinforcements.baseType.fortress': 'Pháo đài',
  'admin.reinforcements.baseType.shipyard': 'Xưởng tàu',
  'admin.reinforcements.baseType.outpost': 'Tiền đồn',
  'admin.reinforcements.baseType.colony': 'Thuộc địa',
  'admin.reinforcements.baseType.relay': 'Trạm tiếp sóng',
  'admin.reinforcements.baseType.logistics_hub': 'Trung tâm logistics',
  'admin.reinforcements.baseType.transit_station': 'Trạm trung chuyển',
  'admin.reinforcements.baseType.mining_station': 'Trạm khai khoáng',
  'admin.reinforcements.baseType.research_station': 'Trạm nghiên cứu',
  'admin.reinforcements.baseType.habitat_station': 'Trạm dân cư',
  'admin.reinforcements.baseType.hightech_station': 'Trạm công nghệ cao',
  'admin.reinforcements.baseType.trade_station': 'Trạm thương mại',
  'admin.reinforcements.baseType.gate_station': 'Cổng không gian',
  'admin.reinforcements.baseType.fire_platform': 'Trạm hỏa lực',
  'admin.reinforcements.baseType.medical_station': 'Trạm quân y',

  // H1a-2: Đồng hồ thế giới
  'worldClock.pausedShort': '⏸ Đã dừng',
  'worldClock.pausedLong': '⏸ Đồng hồ đang dừng',
  'worldClock.nextMonthEta': 'Tháng sau: còn {eta}',
  'worldClock.remainingShort': 'còn {dur}',
  'worldClock.tooltip': 'Tốc độ thế giới: {preset} (1 tháng = {seconds} giây)',
  'worldClock.customPreset': 'Tùy chỉnh',
  'admin.worldClock.sectionTitle': 'Đồng hồ thế giới',
  'admin.worldClock.sectionDesc':
    'Tốc độ trôi thời gian thế giới, tạm dừng, giới hạn bù ngoại tuyến và nhịp tick',
  'admin.worldClock.currentSummary':
    'Tốc độ thế giới hiện tại là {preset} với 1 tháng = {seconds} giây',
  'admin.worldClock.monthSecondsLabel': 'Số giây cho 1 tháng',
  'admin.worldClock.currentPresetHint': '(hiện tại: {preset})',
  'admin.worldClock.monthSecondsEx':
    '1 tháng = {seconds} giây = {minutes} phút thật = {days} ngày thế giới',
  'admin.worldClock.presetsTitle': 'Mức tốc độ gợi ý (bấm để điền vào ô)',
  'admin.worldClock.secondsUnit': '{seconds} giây',
  'admin.worldClock.applyBtn': 'Xác nhận thay đổi',
  'admin.worldClock.confirmTitle': 'Xác nhận đổi tốc độ thế giới',
  'admin.worldClock.confirmQuestion':
    'Chỉ huy có muốn đổi sang {preset} (1 tháng = {seconds} giây)?',
  'admin.worldClock.confirmOk': 'Xác nhận',
  'admin.worldClock.confirmCancel': 'Hủy',
  'admin.worldClock.appliedFlash':
    'Đã đổi tốc độ thế giới: {preset} (1 tháng = {seconds} giây)',
  'admin.worldClock.pausedLabel': 'Tạm dừng',
  'admin.worldClock.pausedExOn':
    'Đồng hồ đang tạm dừng — không qua ngày/tháng mới',
  'admin.worldClock.pausedExOff': 'Đồng hồ đang chạy theo thời gian thực',
  'admin.worldClock.daysPerMonthLabel': 'Số ngày thế giới / 1 tháng',
  'admin.worldClock.daysPerMonthEx':
    '1 tháng = {days} ngày = {seconds} giây thật → 1 ngày = {secPerDay} giây, 1 giờ = {secPerHour} giây',
  'admin.worldClock.maxCatchUpDaysLabel': 'Số ngày bù tối đa (maxCatchUpDays)',
  'admin.worldClock.maxCatchUpDaysEx':
    '{days} ngày = {months} tháng bù khi offline',
  'admin.worldClock.maxMonthsPerTickLabel':
    'Số tháng tối đa / lần tick (maxMonthsPerTick)',
  'admin.worldClock.maxMonthsPerTickEx':
    'Mỗi lần đồng bộ chỉ kích hoạt tối đa {months} lần qua tháng',
  'admin.worldClock.tickSecondsLabel': 'Chu kỳ kiểm tra đồng hồ (giây)',
  'admin.worldClock.tickSecondsEx': 'Bộ đếm nền đồng bộ mỗi {seconds} giây',
  'admin.worldClock.startYearLabel': 'Năm bắt đầu',
  'admin.worldClock.startYearEx': 'Tháng 1 = Năm {year1}; tháng 13 = Năm {year13}',
  'admin.worldClock.pauseInBattleLabel': 'Dừng đồng hồ khi đang đánh',
  'admin.worldClock.pauseInBattleExOn':
    'Trong trận: đồng hồ tạm dừng, ra trận chạy tiếp',
  'admin.worldClock.pauseInBattleExOff':
    'Trong trận: ngày vẫn trôi, qua tháng được xếp hàng tới khi xong trận',

  // POPUP-FRAME-1: Hiệu ứng khung tàu & Admin Hiệu ứng chiến đấu
  'admin.battleSection.frameFx.title': 'Hiệu ứng chiến đấu',
  'admin.battleSection.frameFx.desc':
    'Chọn kiểu chữ bay và nháy viền cho khung tàu trận vừa/lớn; xem trước rồi bấm Áp dụng.',
  'admin.frameFx.mediumTitle': 'Khung tàu — trận vừa',
  'admin.frameFx.largeTitle': 'Khung tàu — trận lớn',
  'admin.frameFx.inUseTag': 'Đang dùng',
  'admin.frameFx.mode.float.label': 'Bay ra ngoài khung',
  'admin.frameFx.mode.float.desc':
    'Giống card, chữ to nhất, có thể đè khung bên cạnh',
  'admin.frameFx.mode.badges.label': 'Huy hiệu hai bên',
  'admin.frameFx.mode.badges.desc':
    'Nhận vào bên trái tên, mất đi bên phải, gọn',
  'admin.frameFx.mode.nudge.label': 'Số nhích lên mép khung',
  'admin.frameFx.mode.nudge.desc': 'Nhích vài px rồi tan',
  'admin.frameFx.mode.flash.label': 'Chỉ nháy viền',
  'admin.frameFx.mode.flash.desc': 'Không chữ',
  'admin.frameFx.mode.off.label': 'Tắt',
  'admin.frameFx.mode.off.desc': 'Không hiện hiệu ứng trên khung tàu',
  'admin.frameFx.maxTotalLabel': 'Số chữ bay tối đa cùng lúc',
  'admin.frameFx.maxTotalExample':
    '{count} = nhiều nhất {count} chữ bay cùng lúc trên cả màn hình',
  'admin.frameFx.fontScaleLabel': 'Tỉ lệ cỡ chữ nổi trên khung (%)',
  'admin.frameFx.fontScaleExample': '{pct}%: chữ nổi 18 px -> {px} px',
  'battle.statusStrip.assault':
    'Vòng {round} · {side} · Cần thắng thêm {wins} trận để chiếm',
  'battle.statusStrip.defend':
    'Vòng {round} · Căn cứ {name}: khiên {shieldPct}% · HP {hpPct}%',
  'battle.statusStrip.defenseAhead': 'Thủ đang hơn',
  'battle.statusStrip.attackAhead': 'Công đang hơn',
  'battle.statusStrip.even': 'Đang ngang cơ',
  'admin.battleStatusStrip.sectionTitle': 'Thanh tình hình trận',
  'admin.battleStatusStrip.sectionDesc':
    'Thanh mỏng 1 dòng dưới hàng điều khiển trong trận công hoặc thủ căn cứ.',
  'admin.battleStatusStrip.enabledLabel': 'Hiện thanh tình hình trận',
  'admin.battleStatusStrip.enabledDesc':
    'Hiển thị vòng đánh, bên đang hơn và số trận cần thắng thêm để chiếm (ẩn ở sự kiện, tuần tra, nhiệm vụ).',
  'admin.battleStatusStrip.exampleOn':
    'Ví dụ: Vòng 7 · Thủ đang hơn · Cần thắng thêm 2 trận để chiếm',
  'admin.battleStatusStrip.exampleOff':
    'Đang tắt: không hiện thanh tình hình dưới hàng điều khiển trận.',
  'admin.frameFx.applyBtn': 'Áp dụng',
  'admin.frameFx.undoBtn': 'Hoàn tác',
  'admin.frameFx.statusDraft':
    'Đang xem nháp: Trận vừa "{medium}" · Trận lớn "{large}" · Tối đa {max} (chưa lưu)',
  'admin.frameFx.statusApplied':
    'Đã áp dụng: Trận vừa "{medium}" · Trận lớn "{large}" · Tối đa {max}',
  'admin.frameFx.statusCurrent':
    'Đang dùng: Trận vừa "{medium}" · Trận lớn "{large}" · Tối đa {max}',
  'admin.frameFx.statusImported':
    'Đã tải và áp dụng bộ hiệu ứng: Trận vừa "{medium}" · Trận lớn "{large}" · Tối đa {max}',
  'admin.frameFx.exportBtn': 'Lưu bộ hiệu ứng',
  'admin.frameFx.importBtn': 'Tải bộ hiệu ứng',
  'admin.frameFx.importInvalid':
    'Tệp bộ hiệu ứng không hợp lệ. Không có thay đổi nào được áp dụng.',
  'worldNews.security_band':
    'An ninh tại {sector} chuyển từ {fromBand} sang {toBand} ({score}).',
  'worldNews.pop_milestone':
    'Dân số tại {sector} tăng lên trên {toPct}% ({pop}).',
  'worldNews.pop_milestone_down':
    'Dân số tại {sector} giảm xuống dưới {upperBound}% ({pop}).',
  'worldNews.supply_low':
    'Tiếp tế tại {sector} giảm dưới mức thấp ({supply}%).',
  'map.raidNoticeIncoming': 'Tập kích! {sector} — còn {days} ngày tập kết',
  'worldNews.raid_started':
    'Tập kích! {sector} (từ {other}) — còn {days} ngày tập kết.',
  'worldNews.raid_auto_win':
    'Tập kích ở {sector}: hệ thống tự đánh — ta giữ vững căn cứ.',
  'worldNews.raid_auto_lose':
    'Tập kích ở {sector}: hệ thống tự đánh — ta thua (−{shieldLost} khiên).',
  'worldNews.skirmish_win':
    'Giao tranh nhỏ giữa {sector} và {other}: phe ta thắng.',
  'worldNews.skirmish_lose':
    'Giao tranh nhỏ giữa {sector} và {other}: phe ta thua (−{shieldLost} khiên).',
  'worldNews.garrison_battle':
    'Đồn trú tại {sector}: hỏng {damaged}, tổn thất {lost} GEAR.',
  'worldNews.garrison_desertion':
    'Thiếu tiền nuôi quân ở {sector}: 1 GEAR rời đi.',
  'worldNews.wp_autocover':
    '{sector} đổi {wp} WP → {cr} CR để trả lương đồn trú',
  'worldNews.aid_base':
    'Quỹ quốc gia gửi {cr} CR + {wp} WP cứu viện {sector}',
  'worldNews.pop_fix_restore': 'Dân cư các căn cứ được phục hồi sau sửa lỗi',
  'worldNews.pop_monthly_report':
    'Dân số VSS tháng {monthYear}: {total} ({pctStr}) · sinh +{born} · mất −{died} · đến +{arrived} · đi −{left}',
  'worldNews.building_done':
    'Hoàn thành {building} cấp {level} ở {sector}.',
  'worldNews.building_auto_expansion':
    'Trưởng căn cứ tự nâng Mở rộng căn cứ lên Lv{level} (−{cost} CR quỹ căn cứ)',
  'worldNews.building_auto_build':
    'Chính quyền {sector} xây {list} (−{cost} CR)',
  'govPolicy.name.khan_cap': 'Khẩn cấp',
  'govPolicy.name.tiet_kiem': 'Tiết kiệm',
  'govPolicy.name.quoc_phong': 'Quốc phòng',
  'govPolicy.name.phat_trien': 'Phát triển',
  'govPolicy.name.auto_off': 'Tắt tự xây',
  'govPolicy.reason.attack': 'Căn cứ bị tấn công',
  'govPolicy.reason.siege_hp': 'Phòng thủ căn cứ xuống thấp',
  'govPolicy.reason.supply': 'Tiếp tế căn cứ cạn kiệt',
  'govPolicy.reason.situation': 'Tình hình căn cứ thay đổi',
  'worldNews.building_gov_enter_emergency':
    '{reason}: chính quyền chuyển sang Khẩn cấp',
  'worldNews.building_gov_enter_emergency_manual':
    '{reason}: chính quyền chuyển sang Khẩn cấp (chỉ huy đang chọn {manual})',
  'worldNews.building_gov_switched_emergency':
    'Chính quyền thành phố đã đổi thành chính sách: {policy} để ứng phó với tình hình khẩn cấp của căn cứ',
  'worldNews.building_gov_leave_emergency_commander':
    'Hết khẩn cấp: trở lại {policy} theo chỉ huy',
  'worldNews.building_gov_leave_emergency_auto':
    'Hết khẩn cấp: chính quyền chuyển sang {policy}',
  'worldNews.building_gov_manual_expired':
    'Lựa chọn của chỉ huy hết hạn: chính quyền tự quyết',
  'worldNews.building_gov_policy_change':
    'Chính quyền {sector} chuyển sang {policy}',
  'worldNews.building_gov_month':
    'Chính quyền tháng {month}: {bases} căn cứ xây {builds} công trình (−{spentCr} CR) · quốc gia viện trợ {aids} công trình (−{aidCr} CR)',
  'worldNews.building_gov_emergency_aid':
    'Quốc gia chi viện khẩn cấp {sector}: {detail}',
  'worldNews.building_mk_up': '{sector} lên {mkLabel}',
  'worldNews.mission_tuan_tra':
    'Hoàn thành nhiệm vụ tuần tra quanh {sector}.',
  'worldNews.mission_ho_tong':
    'Hoàn thành hộ tống tiếp tế từ {sector} tới {other}.',
  'worldNews.mission_trinh_sat':
    'Trinh sát từ {sector} — cập nhật tình báo các căn cứ lân cận.',
  'worldNews.mission_truy_quet':
    'Hoàn thành truy quét từ {sector} vào {other}.',
  'worldNews.auto_patrol_win':
    'Tự tuần tra tại {sector}: thắng {our}v{enemy}, mất {lost} GEAR, +{cr} CR quỹ căn cứ',
  'worldNews.auto_patrol_loss':
    'Tự tuần tra tại {sector}: thua {our}v{enemy}, mất {lost} GEAR',
  'worldNews.auto_pirate_win':
    'Tự diệt cướp biển tại {sector}: thắng {our}v{enemy}, mất {lost} GEAR, +{cr} CR quỹ căn cứ',
  'worldNews.auto_pirate_loss':
    'Tự diệt cướp biển tại {sector}: thua {our}v{enemy}, mất {lost} GEAR',
  'worldNews.auto_mission_win':
    'Căn cứ tự điều quân tại {sector}: thắng {our}v{enemy}, mất {lost} GEAR, +{cr} CR quỹ căn cứ',
  'worldNews.auto_mission_loss':
    'Căn cứ tự điều quân tại {sector}: thua {our}v{enemy}, mất {lost} GEAR',
  'worldNews.manager_salary':
    'Trả lương {count} trưởng căn cứ (tháng {m}/{year}): −{amount} CR',
  'worldNews.manager_salaryFallback': 'Trả lương trưởng căn cứ: −{amount} CR',
  'worldNews.manager_unpaid_leave': '{name} rời vị trí do nợ lương.',
  'worldNews.manager_base_lost_recall':
    '{name} rút về dự bị sau khi mất {sector}.',
  'prestage.lifeStatus': 'Tình hình: {band} ({score}/100)',
  'prestage.lifeGarrison': 'Đồn trú {n} GEAR',
  'prestage.lifeChiVien': 'Chi viện: {list}',
  'prestage.lifeChiVienArrived': '{base} {n} (kịp)',
  'prestage.lifeChiVienMissed': '{base} không kịp',
  'library.title': 'Thư viện',
  'library.subtab.pilots': 'Phi công',
  'library.subtab.pilotsCount': 'Phi công · {count}',
  'library.subtab.managersCount': 'Trưởng căn cứ · {count}',
  'library.subtab.enemyCount': 'Phe địch · {count}',
  'library.subtab.admiralsCount': 'Đô đốc ({count})',
  'library.subtab.gear': 'GEAR',
  'library.subtab.map': 'Bản đồ',
  'library.comingSoon': 'Sắp có',
  'library.collapseList': 'Thu gọn danh sách',
  'library.expandList': 'Mở danh sách',
  'library.collapseDetail': 'Thu gọn hồ sơ',
  'library.expandDetail': 'Mở hồ sơ',
  'library.searchPlaceholder': 'Tìm tên, mã, vai trò...',
  'library.searchRosterPlaceholder': 'Tìm tên, mã, chức danh...',
  'library.filterAll': 'Tất cả',
  'library.imageCount': '{count} ảnh',
  'library.storyBadge': 'TRUYỆN',
  'library.noMatch': 'Không tìm thấy phi công phù hợp.',
  'library.noMatchCharacter': 'Không tìm thấy nhân vật phù hợp.',
  'library.fullscreen': 'Toàn màn hình',
  'library.zoomIn': 'Phóng to',
  'library.zoomOut': 'Thu nhỏ',
  'library.prevImage': 'Ảnh trước',
  'library.nextImage': 'Ảnh sau',
  'library.scrollLeft': 'Cuộn trái',
  'library.scrollRight': 'Cuộn phải',
  'library.noImages': 'Chưa có ảnh được xác minh',
  'library.noImagesBadge': 'Sắp có ảnh',
  'library.noImagesSoon': 'Ảnh sẽ sớm được cập nhật',
  'library.personaCode': 'Persona {code}',
  'library.callsignLabel': 'Biệt hiệu: {callsign}',
  'library.tab.overview': 'Tổng quan',
  'library.tab.story': 'Câu chuyện · {count}',
  'library.tab.gallery': 'Ảnh · {count}',
  'library.tab.upcomingHint': 'Nội dung chi tiết sẽ có ở bản cập nhật tiếp theo.',
  'library.personaHeading': 'Hồ sơ persona',
  'library.personaNote': 'Chưa áp dụng trong trận',
  'library.personaMissing': 'Phi công này chưa có bảng chỉ số persona.',
  'library.traitsHeading': 'Thiên phú',
  'library.traitPassive': 'Bị động',
  'library.traitActive': 'Chủ động',
  'library.infoHeading': 'Thông tin nhân vật',
  'library.info.fullName': 'Họ tên',
  'library.info.personaCode': 'Mã persona',
  'library.info.role': 'Vai trò',
  'library.info.gender': 'Giới tính',
  'library.info.origin': 'Xuất thân',
  'library.info.personality': 'Tính cách',
  'library.info.callsign': 'Biệt hiệu',
  'library.enemy.all': 'Tất cả',
  'library.enemy.leaders': 'Lãnh đạo',
  'library.enemy.managers': 'Trưởng căn cứ',
  'library.enemy.archonChip': 'Chấp chính',
  'library.roster.tabProfile': 'Hồ sơ',
  'library.roster.roleHeading': 'Làm gì ở căn cứ',
  'library.roster.bestAtHeading': 'Đặt ở đâu tốt nhất',
  'library.roster.buffsHeading': 'Buff căn cứ',
  'library.roster.weaknessHeading': 'Điểm yếu',
  'library.roster.statsHeading': 'Chỉ số',
  'library.roster.statsScaleNote': 'Thang 0–10',
  'library.roster.originHeading': 'Xuất thân',
  'library.roster.personalityHeading': 'Tính cách',
  'library.roster.hireSalaryLine': 'Thuê {hire} CR · Lương {salary} CR/tháng',
  'library.roster.priceAdminNote': 'Giá mặc định, Admin chỉnh được',
  'library.roster.noCombatFooter': 'Trưởng căn cứ chỉ tác động con số của căn cứ, không có kỹ năng chiến đấu',
  'library.roster.mirrorVssLink': 'Đối xứng: {code} {name}',
  'library.roster.mirrorEnemyLink': 'Đối thủ bên địch: {code} {name}',
  'library.leader.doctrineLabel': 'Học thuyết: {doctrine}',
  'library.leader.doctrineEffectHeading': 'Tác động lên phe địch',
  'library.leader.doctrineAdminNote': 'mặc định, Admin chỉnh được',
  'library.leader.termLine': 'Nhiệm kỳ 12 tháng thế giới · tái cử theo Lòng dân · tối đa 3 nhiệm kỳ liên tiếp',
  'library.loading': 'Đang tải thư viện phi công...',
  'library.errorTitle': 'Không thể tải dữ liệu thư viện.',
  'library.retry': 'Thử lại',
  'library.staleNotice': 'Đang dùng bản đã lưu',
  'library.backToList': 'Quay lại danh sách',
  'library.wideView': 'Xem rộng',
  'library.shrinkView': 'Thu nhỏ',
  'library.exitWideView': 'Thoát xem rộng',
  'library.close': 'Đóng',
  'library.story.startReading': 'Bắt đầu đọc',
  'library.story.continueReading': 'Đọc tiếp · Chương {chapter}',
  'library.story.chapterMeta': '{words} chữ · khoảng {minutes} phút đọc',
  'library.story.chapterNum': 'Chương {chapter}',
  'library.story.statusProvisional': 'Bản tạm',
  'library.story.statusApproved': 'Đã duyệt',
  'library.story.statusInProgress': 'Đang hoàn thiện',
  'library.story.empty': 'Truyện của nhân vật này đang được phát triển.',
  'library.story.prevChapter': 'Chương trước',
  'library.story.nextChapter': 'Chương sau',
  'library.story.loadingChapter': 'Đang tải nội dung chương...',
  'library.story.loadError': 'Không thể tải chương truyện này.',
  'library.story.fontSmaller': 'A-',
  'library.story.fontLarger': 'A+',
  'library.story.fontSmallerAria': 'Giảm cỡ chữ',
  'library.story.fontLargerAria': 'Tăng cỡ chữ',
  'library.story.sceneLabel': 'Cảnh minh họa',
  'library.gallery.empty': 'Chưa có ảnh nào trong mục này.',
  'library.viewer.autoplay': 'Tự phát',
  'library.viewer.pause': 'Tạm dừng',
  'library.viewer.intervalSec': '{sec}s',
  'library.viewer.intervalAria': 'Chu kỳ chuyển ảnh',
  'library.viewer.shuffle': 'Ngẫu nhiên',
  'library.viewer.pilotsBtn': 'Nhân vật ({count})',
  'library.viewer.pilotsTitle': 'Nhân vật',
  'library.viewer.selectAllPilots': 'Chọn tất cả ({count})',
  'library.viewer.currentPilotOnly': 'Chỉ nhân vật đang xem',
  'library.viewer.selectGroup': 'Chọn cả nhóm',
  'library.viewer.group.pilot': 'Phi công',
  'library.viewer.group.vss_manager': 'Trưởng căn cứ VSS',
  'library.viewer.group.enemy_leader': 'Lãnh đạo phe địch',
  'library.viewer.group.enemy_manager': 'Trưởng căn cứ phe địch',
  'library.viewer.playingFooter': 'Đang phát: {pilots} nhân vật · {images} ảnh',
  'library.viewer.fitFrame': 'Vừa khung',
  'library.viewer.zoomOut': 'Thu nhỏ',
  'library.viewer.zoomIn': 'Phóng to',
  'library.viewer.hideUi': 'Ẩn giao diện',
  'library.viewer.showUi': 'Hiện giao diện',
  'library.viewer.infoBtn': 'Thông tin ảnh',
  'library.viewer.infoTitle': 'Thông tin ảnh',
  'library.viewer.infoPilot': 'Nhân vật',
  'library.viewer.infoCategory': 'Phân loại / Tiêu đề',
  'library.viewer.infoOriginalSize': 'Kích thước gốc',
  'library.viewer.infoCurrentZoom': 'Thu phóng hiện tại',
  'library.viewer.zoomFitLabel': 'Vừa khung ({pct}%)',
  'library.viewer.emptyPlaylist': 'Chưa chọn nhân vật nào có ảnh.',
  'library.viewer.menuOpen': 'Mở menu',
  'library.viewer.menuClose': 'Đóng menu',
  'library.viewer.resetChip': '{pct}% · Đặt lại',
  'library.viewer.resetZoom': 'Đặt lại',
  'library.autoSlide.play': 'Phát tự động',
  'library.autoSlide.pause': 'Tạm dừng tự động',
  'library.autoSlide.on': 'Tự chuyển',
  'library.autoSlide.off': 'Dừng',
  'admin.baselifeSection.switches.title': 'Công tắc tổng',
  'admin.baselifeSection.switches.desc':
    'Bật/tắt từng mảng đời sống căn cứ và nhịp cập nhật theo ngày thế giới',
  'admin.baselifeSection.tiers.title': 'Cấp căn cứ',
  'admin.baselifeSection.tiers.desc':
    'Thông số 5 cấp căn cứ và cấp khởi điểm theo từng loại căn cứ',
  'admin.baselifeSection.population.title': 'Dân cư',
  'admin.baselifeSection.population.desc':
    'Tỉ lệ sinh, mất, di cư theo tháng, hệ số tình huống, tổn thất khi tập kích và nhân lực GEAR',
  'admin.baselifeSection.security.title': 'An ninh',
  'admin.baselifeSection.security.desc':
    '8 dải an ninh, tốc độ trôi điểm và các bước nhảy điểm khi có biến cố',
  'admin.baselifeSection.clashes.title': 'Giao tranh',
  'admin.baselifeSection.clashes.desc':
    'Ngưỡng giao tranh biên giới, tỉ lệ tập kích và sát thương vây hãm',
  'admin.baselife.resetBtn': 'Khôi phục mặc định',
  'admin.baselife.switchHintOff': 'Tắt = game như hiện tại',
  'admin.baselife.switches.life': 'Đời sống căn cứ (tổng)',
  'admin.baselife.switches.security': 'Điểm & dải an ninh',
  'admin.baselife.switches.clashes': 'Giao tranh & tập kích',
  'admin.baselife.switches.garrison': 'Đồn trú căn cứ',
  'admin.baselife.switches.chiVien': 'Chi viện giữa căn cứ',
  'admin.baselife.switches.economy': 'Thuế & quỹ căn cứ',
  'admin.baselife.switches.buildings': 'Công trình căn cứ',
  'admin.baselife.switches.missions': 'Nhiệm vụ căn cứ',
  'admin.baselife.switches.traits': 'Đặc điểm địa hình',
  'admin.baselife.updateEveryDaysLabel': 'Nhịp cập nhật đời sống',
  'admin.baselife.updateEvery1Day': 'Mỗi 1 ngày',
  'admin.baselife.updateEvery3Days': 'Mỗi 3 ngày',
  'admin.baselife.updateEveryEx':
    'Đang đặt: cập nhật mỗi {days} ngày thế giới',
  'admin.baselife.maxCatchUpDaysLabel': 'Số ngày bù tối đa',
  'admin.baselife.maxCatchUpDaysEx':
    'Rời lâu: tính bù tối đa {days} ngày khi quay lại',
  'admin.baselife.newsSizeLabel': 'Số tin tức lưu tối đa',
  'admin.baselife.newsSizeEx': 'Giữ tối đa {count} tin tức gần nhất',
  'admin.baselife.tiers.colTier': 'Cấp',
  'admin.baselife.tiers.colNameVi': 'Tên (VI)',
  'admin.baselife.tiers.colSlots': 'Ô công trình',
  'admin.baselife.tiers.colGarrisonStart': 'Đồn trú đầu',
  'admin.baselife.tiers.colGarrisonCap': 'Trần đồn trú',
  'admin.baselife.tiers.colPopCap': 'Trần dân số',
  'admin.baselife.tiers.colIncomeMultPct': 'Thu nhập (%)',
  'admin.baselife.tiers.colSiegeHpMultPct': 'HP vây hãm (%)',
  'admin.baselife.tiers.startTierTitle': 'Cấp khởi điểm theo loại căn cứ',
  'admin.baselife.tiers.tierOption': 'Cấp {tier} — {name}',
  'admin.baselife.tiers.liveExample':
    'Cấp 3 {name}: {slots} ô công trình, {garrisonStart}/{garrisonCap} GEAR, {popCap} dân',
  'admin.baselife.population.birthPctPerMonth': 'Sinh (%/tháng)',
  'admin.baselife.population.birthEx':
    '{stationName} {pop} dân: +{births} người/tháng ({pct}%/tháng)',
  'admin.baselife.population.deathPctPerMonth': 'Mất (%/tháng)',
  'admin.baselife.population.deathEx':
    '{stationName} {pop} dân: −{deaths} người/tháng (−{pct}%/tháng)',
  'admin.baselife.population.migrationPctPerMonth': 'Di cư (%/tháng)',
  'admin.baselife.population.migrationEx':
    '{stationName} {pop} dân / trần {cap}: tới {people} người/tháng ({pct}%/tháng)',
  'admin.baselife.population.lowSupplyBelow': 'Thiếu tiếp tế dưới (%)',
  'admin.baselife.population.lowSupplyBelowEx':
    'Tiếp tế < {threshold}%: nhân tử vong ×{mult} (~−{deaths} người/tháng)',
  'admin.baselife.population.hint.birthPctPerMonth':
    'Tỉ lệ sinh gốc theo tháng (% dân hiện có; hệ thống chia /30 mỗi ngày).',
  'admin.baselife.population.hint.deathPctPerMonth':
    'Tỉ lệ mất tự nhiên theo tháng (% dân hiện có; hệ thống chia /30 mỗi ngày).',
  'admin.baselife.population.hint.migrationPctPerMonth':
    'Tỉ lệ di cư theo tháng (% chỗ trống khi thu hút hoặc % dân khi bỏ đi).',
  'admin.baselife.population.hint.lowSupplyBelow':
    'Dưới ngưỡng tiếp tế (%) này, căn cứ chịu thêm hệ số tử vong Thiếu tiếp tế.',
  'admin.baselife.population.hint.situation':
    'Hệ số nhân sinh/tử theo tình huống căn cứ; Đang bị tấn công thay dải an ninh.',
  'admin.baselife.population.situationHeading': 'Hệ số sinh / tử theo tình huống',
  'admin.baselife.population.situationUnderAttackEx':
    'Đang bị tấn công ({stationName} {pop} dân): +{births} sinh, −{deaths} mất = {sign}{netPct}%/tháng',
  'admin.baselife.population.colSituation': 'Tình huống',
  'admin.baselife.population.colBirthMult': 'Hệ số sinh',
  'admin.baselife.population.colDeathMult': 'Hệ số tử',
  'admin.baselife.population.colSituationEx': 'Ví dụ / tháng',
  'admin.baselife.population.situationRowEx': '+{births} sinh · −{deaths} mất',
  'admin.baselife.population.situationRowLowSupplyEx': '×{deathMult} tử (~−{deaths} mất)',
  'admin.baselife.population.raidLossPct': 'Tổn thất khi bị tập kích (%)',
  'admin.baselife.population.raidLossEx':
    'Thua tập kích tại căn cứ {pop} dân: mất ~{lost} người',
  'admin.baselife.population.crewPerGear': 'Nhân lực / 1 GEAR',
  'admin.baselife.population.crewEx':
    '6 GEAR đồn trú cần {crew} người vận hành',
  'admin.baselife.population.startPopPct': 'Dân khởi điểm (% trần)',
  'admin.baselife.population.startPopEx':
    'Căn cứ trần {popCap} dân khởi đầu với {startPop} người',
  'admin.baselife.population.baseRatiosPopulationMultiple':
    'Hệ số sức chứa dân',
  'admin.baselife.population.multipleEx':
    'Hệ số {mult}x: {outpostName} {outpostBase} -> {outpostCap} dân tối đa; {capitalName} {capitalBase} -> {capitalCap}',
  'admin.baselife.population.migrationScalesWithPop':
    'Di cư theo dân hiện có',
  'admin.baselife.population.migrationLiveEx':
    '{stationName} {pop} dân / trần {cap} · Rất an toàn, tiếp tế 50: {safeSign}{safeDelta} người/ngày · Nguy hiểm cao, tiếp tế 0: {dangerSign}{dangerDelta} người/ngày',
  'admin.baselife.population.liveExample':
    '{stationName} {pop} dân, Bình thường: sinh +{births} · mất −{deaths} người/tháng ({sign}{netPct}%/tháng)',
  'admin.baselife.security.bandsHeading': 'Bảng 5 dải an ninh (0–100)',
  'admin.baselife.security.v2.heading': 'An ninh v2 (tính hàng tháng, 0–100.000)',
  'admin.baselife.security.v2.desc':
    'Bật để tính An ninh theo công thức hàng tháng (hiện diện − đe doạ + mang sang); tắt để dùng kiểu trôi điểm cũ',
  'admin.baselife.security.v2.switchOn': 'An ninh v2: BẬT',
  'admin.baselife.security.v2.switchOff': 'An ninh v2: TẮT',
  'admin.baselife.security.v2.liveExample':
    'Tiền tuyến 1 căn cứ địch kề, 6 GEAR, 10 lượt tuần tra, 2 thắng: {base} + {gear} + {patrol} + {wins} − {enemy} = {net} + {carryPct}% tháng trước',
  'admin.baselife.security.v2.baseline1Hop': 'An ninh nền (1 bước tới địch)',
  'admin.baselife.security.v2.baseline1HopEx':
    'Tiền tuyến giáp địch (1 bước): nền {pts} điểm/tháng',
  'admin.baselife.security.v2.baseline2Hop': 'An ninh nền (2 bước tới địch)',
  'admin.baselife.security.v2.baseline2HopEx':
    'Hậu phương gần (2 bước): nền {pts} điểm/tháng',
  'admin.baselife.security.v2.baseline3PlusHop': 'An ninh nền (3+ bước tới địch)',
  'admin.baselife.security.v2.baseline3PlusHopEx':
    'Nội địa sâu (3+ bước): nền {pts} điểm/tháng',
  'admin.baselife.security.v2.perStationedGear': 'Điểm / 1 GEAR đồn trú',
  'admin.baselife.security.v2.perStationedGearEx':
    '6 GEAR đồn trú: +{pts} điểm/tháng',
  'admin.baselife.security.v2.perPatrolSortie': 'Điểm / 1 lượt tuần tra',
  'admin.baselife.security.v2.perPatrolSortieEx':
    '10 lượt tuần tra trong tháng: +{pts} điểm/tháng',
  'admin.baselife.security.v2.perPirateSortie': 'Điểm / 1 lượt đánh cướp biển',
  'admin.baselife.security.v2.perPirateSortieEx':
    '4 lượt diệt cướp biển trong tháng: +{pts} điểm/tháng',
  'admin.baselife.security.v2.perWin': 'Điểm / 1 trận thắng tại căn cứ',
  'admin.baselife.security.v2.perWinEx':
    '2 trận thắng trong tháng: +{pts} điểm/tháng',
  'admin.baselife.security.v2.perRaided': 'Phạt / 1 lần bị tập kích',
  'admin.baselife.security.v2.perRaidedEx':
    '1 lần bị tập kích trong tháng: −{pts} điểm/tháng',
  'admin.baselife.security.v2.perLost': 'Phạt / 1 trận thua tại căn cứ',
  'admin.baselife.security.v2.perLostEx':
    '1 trận thua trong tháng: −{pts} điểm/tháng',
  'admin.baselife.security.v2.perAdjacentEnemy': 'Phạt / 1 căn cứ địch kề',
  'admin.baselife.security.v2.perAdjacentEnemyEx':
    'Giáp 2 căn cứ địch: −{pts} điểm/tháng',
  'admin.baselife.security.v2.perPirateUnanswered': 'Phạt / 1 cướp biển bỏ ngỏ',
  'admin.baselife.security.v2.perPirateUnansweredEx':
    '1 ổ cướp biển hết hạn không xử lý: −{pts} điểm/tháng',
  'admin.baselife.security.v2.carryPct': 'Tỉ lệ mang sang tháng sau (%)',
  'admin.baselife.security.v2.carryPctEx':
    'Tháng trước 60.000 điểm → mang sang +{pts} điểm',
  'admin.baselife.security.colBand': 'Dải',
  'admin.baselife.security.colLabelVi': 'Tên (VI)',
  'admin.baselife.security.colMin': 'Từ điểm',
  'admin.baselife.security.colColorHex': 'Màu',
  'admin.baselife.security.colAllyShips': 'Tàu ta (+/-)',
  'admin.baselife.security.colEnemyShipPct': 'Tàu địch (%)',
  'admin.baselife.security.colEnemyGear': 'GEAR địch (+/-)',
  'admin.baselife.security.driftHeading': 'Tốc độ trôi điểm mỗi lần cập nhật',
  'admin.baselife.security.enemyCapitalLabelVi': 'Nhãn thủ đô địch',
  'admin.baselife.security.enemyCapitalLabelEx':
    'Thủ đô địch luôn gắn nhãn "{label}"',
  'admin.baselife.security.ourCapitalScore': 'Điểm cố định thủ đô ta',
  'admin.baselife.security.ourCapitalScoreEx':
    'Thủ đô phe ta giữ ở mức {score}/100',
  'admin.baselife.security.perHostileNeighbour': 'Điểm / hàng xóm thù địch',
  'admin.baselife.security.perHostileNeighbourEx':
    'Giáp 2 căn cứ địch thường: +{pts} điểm/lần cập nhật',
  'admin.baselife.security.strongNeighbourMult': 'Hệ số pháo đài / thủ đô địch',
  'admin.baselife.security.strongNeighbourMultEx':
    'Giáp 1 pháo đài địch: +{pts} điểm/lần cập nhật',
  'admin.baselife.security.calmPerGarrisonGear': 'Giảm / 1 GEAR đồn trú',
  'admin.baselife.security.calmPerGarrisonGearEx':
    'Có 4 GEAR đồn trú: −{pts} điểm/lần cập nhật',
  'admin.baselife.security.supplyGoodAt': 'Ngưỡng tiếp tế tốt (%)',
  'admin.baselife.security.supplyGoodAtEx':
    'Tiếp tế từ {pct}% trở lên được tính là đủ tiếp tế',
  'admin.baselife.security.supplyGoodCalm': 'Giảm khi tiếp tế tốt',
  'admin.baselife.security.supplyGoodCalmEx':
    'Tiếp tế ≥ {at}%: giảm {pts} điểm/lần cập nhật',
  'admin.baselife.security.supplyBadBelow': 'Ngưỡng thiếu tiếp tế (%)',
  'admin.baselife.security.supplyBadBelowEx':
    'Tiếp tế dưới {pct}% bắt đầu tăng bất ổn',
  'admin.baselife.security.supplyBadStress': 'Tăng khi thiếu tiếp tế',
  'admin.baselife.security.supplyBadStressEx':
    'Tiếp tế < {below}%: tăng +{pts} điểm/lần cập nhật',
  'admin.baselife.security.jumpsHeading': 'Bước nhảy điểm theo sự kiện',
  'admin.baselife.security.jump.lostBattle': 'Thua trận tại căn cứ',
  'admin.baselife.security.jump.unansweredRaid': 'Bỏ mặc tập kích',
  'admin.baselife.security.jump.wonDefend': 'Thắng phòng thủ',
  'admin.baselife.security.jump.patrolWin': 'Thắng tuần tra',
  'admin.baselife.security.jump.supplyDelivered': 'Giao hàng tiếp tế',
  'admin.baselife.security.jump.skirmishWon': 'Thắng giao tranh nhỏ',
  'admin.baselife.security.jump.skirmishLost': 'Thua giao tranh nhỏ',
  'admin.baselife.security.jumpEx': 'Biến cố xảy ra: {signed} điểm an ninh',
  'admin.baselife.security.liveExample':
    'Căn cứ giáp 2 căn cứ địch, 4 GEAR đồn trú, tiếp tế 80: {hostilePart} {garrisonPart} {supplyPart} = {totalPart} điểm/lần cập nhật',
  'admin.baselife.clashes.minBandKey': 'Dải tối thiểu có giao tranh',
  'admin.baselife.clashes.minBandEx':
    'Từ mức "{band}" trở lên mới phát sinh giao tranh biên giới',
  'admin.baselife.clashes.clashChanceAtMaxPct':
    'Tỉ lệ giao tranh ở mức tối đa (%)',
  'admin.baselife.clashes.clashChanceEx':
    'Điểm an ninh 100: xác suất giao tranh {pct}% mỗi cặp giáp tuyến',
  'admin.baselife.clashes.raidBandKey': 'Dải bắt đầu phát động tập kích',
  'admin.baselife.clashes.raidBandEx':
    'Từ mức "{band}" trở lên địch có thể phát động tập kích',
  'admin.baselife.clashes.raidRatioPct': 'Tỉ lệ tập kích (%)',
  'admin.baselife.clashes.raidRatioEx':
    'Tối đa {pct}% số cặp giao tranh có thể thành đợt tập kích',
  'admin.baselife.clashes.raidMin': 'Số đợt tập kích tối thiểu',
  'admin.baselife.clashes.raidMinEx': 'Ít nhất {n} đợt khi kích hoạt',
  'admin.baselife.clashes.raidMax': 'Số đợt tập kích tối đa',
  'admin.baselife.clashes.raidMaxEx': 'Giới hạn trần {n} đợt cùng lúc',
  'admin.baselife.clashes.musterDays': 'Số ngày tập kết trước tập kích',
  'admin.baselife.clashes.musterDaysEx':
    'Báo động trước {days} ngày để người chơi kịp vào thủ',
  'admin.baselife.clashes.skirmishesPerUpdate':
    'Số giao tranh nhỏ tối đa / cập nhật',
  'admin.baselife.clashes.skirmishesEx':
    'Mỗi lần cập nhật xử lý tối đa {n} cặp biên giới',
  'admin.baselife.clashes.skirmishSiegeShieldDmg':
    'Sát thương Khiên vây hãm / giao tranh',
  'admin.baselife.clashes.shieldDmgEx':
    'Bên thua giao tranh nhỏ mất {dmg} Khiên vây hãm',
  'admin.baselife.clashes.skirmishSiegeHpDmg':
    'Sát thương HP vây hãm / giao tranh',
  'admin.baselife.clashes.hpDmgEx':
    'Bên thua giao tranh nhỏ mất {dmg} HP vây hãm',
  'admin.baselife.clashes.liveExample':
    '{pairs} cặp giáp nhau x {ratio}% = tối đa {cap} đợt tập kích cần đánh; tập kết {days} ngày',
  'map.life.securityScore': '{label} ({score}/100)',
  'map.life.statsLine':
    'Dân {pop} · Tiếp tế {supply}% · Quỹ {fund} CR · Đồn trú {ready}/{cap}',
  'map.life.enterBaseBtn': 'Vào căn cứ',
  'map.life.intelTitle': 'Tình báo chiến trường',
  'map.life.intelHotPairsTitle': 'Điểm nóng biên giới',
  'map.life.intelHotPairLine': '{allied} ↔ {hostile} · Căng thẳng {tension}',
  'map.life.intelNoPairs': 'Chưa có cặp biên giới nào.',
  'map.life.intelNewsTitle': 'Tin tức gần đây',
  'map.life.intelNoNews': 'Chưa có tin tức đời sống nào.',
  'map.life.intelDayPrefix': 'Ngày {day}',
  'map.life.intelFallback': '{sector}: {kind}',
  'map.life.tensionToggle': 'Hiện đường căng thẳng',
  'map.life.skirmishLineWin': 'Đụng độ ở {sector} ↔ {other}: ta thắng, địch −1 GEAR',
  'map.life.skirmishLineLose':
    'Đụng độ ở {sector} ↔ {other}: ta thua (−{shieldLost} khiên)',
  'admin.baselifeSection.garrison.title': 'Đồn trú',
  'admin.baselifeSection.garrison.desc':
    'Chi phí nuôi quân, tự bù, sửa chữa và quân hỗ trợ tại căn cứ.',
  'admin.baselifeSection.chivien.title': 'Chi viện',
  'admin.baselifeSection.chivien.desc':
    'Tỉ lệ gửi quân, giữ nhà và xác suất chi viện kịp giữa các căn cứ.',
  'admin.baselifeSection.supply.title': 'Tiếp tế',
  'admin.baselifeSection.supply.desc':
    'Mức tiếp tế khởi điểm, hao hụt theo ngày, mua bổ sung và giao hàng.',
  'admin.baselifeSection.economy.title': 'Chia thu nhập',
  'admin.baselifeSection.economy.desc':
    'Chia 3 phần thu nhập (tổng 100%) và trần trợ cấp quốc gia mỗi tháng.',
  'admin.baselifeSection.trade.title': 'Giao thương',
  'admin.baselifeSection.trade.desc':
    'Tuyến thương mại giữa các đầu mối, nguồn thu theo chặng, rủi ro an ninh/cướp biển cho cả 2 phe.',
  'admin.baselife.trade.enabledLabel': 'Bật hệ thống giao thương',
  'admin.baselife.trade.enabledDesc':
    'Tính tuyến thương mại theo tháng cho cả 2 phe và cộng thu nhập trước khi chia quỹ.',
  'admin.baselife.trade.resetBtn': 'Khôi phục mặc định',
  'admin.baselife.trade.resetDone': 'Đã khôi phục cấu hình Giao thương về mặc định.',
  'admin.baselife.trade.liveFormula':
    'Tuyến 3 chặng giữa Trạm thương mại và Thủ đô: ({base} + 3 x {perHop}) x {mult}% = {total} CR/tháng, chia 2 đầu ({half} CR/đầu)',
  'admin.baselife.trade.hubTypesTitle': 'Loại căn cứ đầu mối giao thương',
  'admin.baselife.trade.hubTypesDesc':
    'Các loại căn cứ được chọn tạo tuyến xương sống với nhau; căn cứ thường nối nhánh về đầu mối gần nhất.',
  'admin.baselife.trade.maxRouteHops': 'Số chặng tối đa mỗi tuyến (0 = không giới hạn)',
  'admin.baselife.trade.maxRouteHopsExUnlimited':
    'VD: 0 → không giới hạn số chặng cho tuyến thương mại.',
  'admin.baselife.trade.maxRouteHopsEx':
    'VD: tối đa {hops} chặng; 2 đầu mối cách {over} chặng sẽ không nối tuyến.',
  'admin.baselife.trade.baseIncome': 'Thu nhập gốc tuyến chính (CR/tháng)',
  'admin.baselife.trade.baseIncomeEx':
    'VD: tuyến chính 1 chặng đạt {val} CR/tháng (chưa nhân hệ số loại/an ninh).',
  'admin.baselife.trade.perHopIncome': 'Thưởng mỗi chặng tuyến chính (CR/chặng)',
  'admin.baselife.trade.perHopIncomeEx':
    'VD: tuyến chính 3 chặng cộng thêm {hopBonus} CR → gốc {total} CR/tháng.',
  'admin.baselife.trade.feederIncome': 'Thu nhập gốc tuyến nhánh (CR/tháng)',
  'admin.baselife.trade.feederIncomeEx':
    'VD: căn cứ thường nối về đầu mối cách 1 chặng đạt {val} CR/tháng.',
  'admin.baselife.trade.feederPerHop': 'Thưởng mỗi chặng tuyến nhánh (CR/chặng)',
  'admin.baselife.trade.feederPerHopEx':
    'VD: tuyến nhánh 2 chặng đạt {total} CR/tháng ({half} CR mỗi đầu).',
  'admin.baselife.trade.tradeStationMultPct': 'Hệ số Trạm thương mại (%)',
  'admin.baselife.trade.tradeStationMultPctEx':
    'VD: tuyến 3 chặng có Trạm thương mại nhận x{mult}% = {total} CR/tháng.',
  'admin.baselife.trade.pirateOnPathPct': 'Hệ số khi có cướp biển trên tuyến (%)',
  'admin.baselife.trade.pirateOnPathPctEx':
    'VD: tuyến {sample} CR có cướp biển trên đường còn {after} CR/tháng ({pct}%).',
  'admin.baselife.trade.pirateWeightOnRoutePct': 'Trọng số sinh cướp biển trên tuyến (%)',
  'admin.baselife.trade.pirateWeightOnRoutePctEx':
    'VD: căn cứ nằm trên tuyến hoạt động có trọng số sinh cướp biển x{mult} (100% = bình thường).',
  'admin.baselife.trade.bandMultTitle': 'Hệ số thu nhập theo mức an ninh tệ nhất trên đường (%)',
  'admin.baselife.trade.bandMultEx':
    'VD: tuyến {sample} CR đi qua vùng "{band}" còn {after} CR/tháng ({pct}%).',
  'admin.baselifeSection.buildings.title': 'Công trình',
  'admin.baselifeSection.buildings.desc':
    'Thời gian xây, nhân lực, danh mục công trình và công trình có sẵn.',
  'admin.baselifeSection.traits.title': 'Đặc điểm vị trí',
  'admin.baselifeSection.traits.desc':
    'Bảng 20 đặc điểm địa hình, giới hạn mỗi căn cứ và tỉ lệ không có.',
  'admin.baselifeSection.capitalScale.title': 'Hệ số thủ đô',
  'admin.baselifeSection.capitalScale.desc':
    'Nhân ô xây, đồn trú, dân số, MK khởi điểm và sức chứa cho thủ đô thế giới mới.',
  'admin.baselife.capitalScale.enabledLabel': 'Bật hệ số thủ đô',
  'admin.baselife.capitalScale.enabledDesc':
    'Áp dụng quy mô mở rộng riêng cho thủ đô khi khởi tạo thế giới mới.',
  'admin.baselife.capitalScale.slotMult': 'Hệ số ô xây thủ đô',
  'admin.baselife.capitalScale.slotMultEx':
    'Ô xây thủ đô = {base} × {mult} = {total} (tối đa {max})',
  'admin.baselife.capitalScale.slotMax': 'Số ô xây tối đa',
  'admin.baselife.capitalScale.slotMaxEx':
    'Giới hạn trần ô xây thủ đô: {max} ô ({base} × {mult} → {total})',
  'admin.baselife.capitalScale.gearMult': 'Hệ số đồn trú thủ đô',
  'admin.baselife.capitalScale.gearMultEx':
    'GEAR đồn trú tối đa = {base} × {mult} = {total}',
  'admin.baselife.capitalScale.popCap': 'Dân số tối đa thủ đô',
  'admin.baselife.capitalScale.popCapEx': 'Dân số tối đa {cap}',
  'admin.baselife.capitalScale.mkBelowMax': 'Số bậc MK dưới mức tối đa',
  'admin.baselife.capitalScale.mkBelowMaxEx':
    'MK thủ đô = MK tối đa {mkMax} − {below} = {mkLabel} · Level {level}',
  'admin.baselife.capitalScale.buildingCapacityMult':
    'Hệ số sức chứa công trình',
  'admin.baselife.capitalScale.buildingCapacityMultEx':
    'Sức chứa công trình ×{mult}: Doanh trại tự do L5 = 5 → {scaled}',
  'admin.baselife.capitalScale.storageCap': 'Sức chứa kho thủ đô',
  'admin.baselife.capitalScale.storageCapEx':
    'Sức chứa kho thủ đô {cap}: dùng khi có công trình kho ở PHẦN 2',
  'admin.baselife.capitalScale.note': 'Chỉ áp cho thế giới mới tạo',
  'admin.baselife.capitalScale.applyBtn': 'Áp dụng cho thế giới hiện tại',
  'admin.baselife.capitalScale.confirmTitle': 'Áp dụng hệ số thủ đô?',
  'admin.baselife.capitalScale.confirmBody':
    'Áp dụng quy mô thủ đô hiện tại cho toàn bộ thủ đô trong thế giới đang chơi.',
  'admin.baselife.capitalScale.confirmYes': 'Xác nhận áp dụng',
  'admin.baselife.capitalScale.confirmNo': 'Huỷ',
  'admin.baselife.capitalScale.applyResult': 'Đã áp cho {count} thủ đô',
  'admin.baselife.garrison.upkeepPerGearMonth': 'Bảo trì / 1 GEAR / tháng (CR)',
  'admin.baselife.garrison.upkeepEx': '{cost} CR mỗi GEAR mỗi tháng',
  'admin.baselife.garrison.recruitCost': 'Phí tuyển 1 GEAR (CR)',
  'admin.baselife.garrison.recruitEx': 'Tuyển thêm 1 GEAR tốn {cost} CR',
  'admin.baselife.garrison.autoRefill': 'Tự bù đồn trú',
  'admin.baselife.garrison.autoRefillOn': 'Tự bù: Bật',
  'admin.baselife.garrison.autoRefillOff': 'Tự bù: Tắt',
  'admin.baselife.garrison.refillEveryDays': 'Chu kỳ tự bù (ngày)',
  'admin.baselife.garrison.refillDaysEx': 'Mỗi {days} ngày hồi +1 GEAR nếu chưa đầy',
  'admin.baselife.garrison.repairFee': 'Phí sửa 1 GEAR (CR)',
  'admin.baselife.garrison.repairFeeEx': 'Sửa 1 GEAR hỏng tốn {cost} CR',
  'admin.baselife.garrison.repairDays': 'Số ngày sửa 1 GEAR',
  'admin.baselife.garrison.repairDaysEx': 'Mất {days} ngày để sửa xong',
  'admin.baselife.garrison.joinDefendMax': 'Đồn trú tối đa vào trận thủ',
  'admin.baselife.garrison.joinDefendEx': 'Tối đa {n} GEAR đồn trú tham gia thủ',
  'admin.baselife.garrison.joinDefendHint': 'không dùng khi Điều quân bật',
  'admin.baselife.garrison.supportPerBarracksLevel': 'Ô quân hỗ trợ / cấp Doanh trại',
  'admin.baselife.garrison.supportSlotsEx': 'Mỗi cấp Doanh trại mở {n} ô thuê thêm',
  'admin.baselife.garrison.supportHireCost': 'Phí thuê 1 quân hỗ trợ (CR)',
  'admin.baselife.garrison.supportHireEx': 'Thuê 1 đơn vị hỗ trợ tốn {cost} CR',
  'admin.baselife.garrison.supportUpkeepMonth': 'Duy trì quân hỗ trợ / tháng (CR)',
  'admin.baselife.garrison.supportUpkeepEx': 'Nuôi 1 quân hỗ trợ: {cost} CR/tháng',
  'admin.baselife.garrison.liveExample':
    '8 GEAR x {cost} CR = {total} CR/tháng nuôi quân',
  'admin.baselife.chivien.sendPct': 'Tỉ lệ đồn trú gửi đi (%)',
  'admin.baselife.chivien.sendEx': 'Gửi tối đa {pct}% số GEAR sẵn sàng',
  'admin.baselife.chivien.keepPct': 'Tỉ lệ giữ lại tối thiểu (%)',
  'admin.baselife.chivien.keepEx': 'Luôn giữ ít nhất {pct}% quân tại căn cứ gửi',
  'admin.baselife.chivien.baseChancePct': 'Xác suất kịp cơ bản (%)',
  'admin.baselife.chivien.baseChanceEx': 'Tỉ lệ gốc {pct}% kịp tới trận',
  'admin.baselife.chivien.perExtraHopPct': 'Trừ mỗi bước thêm (%)',
  'admin.baselife.chivien.perExtraHopEx': 'Mỗi bước xa thêm trừ {pct}%',
  'admin.baselife.chivien.perDangerBandPct': 'Trừ mỗi bậc nguy hiểm (%)',
  'admin.baselife.chivien.perDangerBandEx': 'Mỗi bậc an ninh xấu hơn trừ {pct}%',
  'admin.baselife.chivien.relayBonusPct': 'Cộng qua Trạm tiếp sóng (%)',
  'admin.baselife.chivien.relayBonusEx': 'Có Trạm tiếp sóng cộng thêm {pct}%',
  'admin.baselife.chivien.capitalHops': 'Tầm chi viện Thủ đô (bước)',
  'admin.baselife.chivien.capitalHopsEx': 'Thủ đô chi viện được trong {hops} bước',
  'admin.baselife.chivien.liveExample':
    'Hàng xóm cách 1 bước, mức Bình thường, có Trạm tiếp sóng: {base}% + {relay}% = {total}% kịp',
  'admin.baselife.chivien.keepMinPct': 'Giữ lại tối thiểu khi rất yên bình (%)',
  'admin.baselife.chivien.keepMinEx':
    'Chính quyền căn cứ điều chỉnh mức giữ quân trong khoảng {min}%–{max}%',
  'admin.baselife.chivien.keepMaxPct': 'Giữ lại tối đa khi căng thẳng (%)',
  'admin.baselife.chivien.keepMaxEx':
    'Khi nguy hiểm hoặc bị tập kích giữ tối đa {max}% quân tại căn cứ',
  'admin.baselife.chivien.lateChancePct': 'Xác suất tới muộn giữa trận (%)',
  'admin.baselife.chivien.lateEx':
    'Không kịp lúc đầu: {pct}% tới muộn ở vòng {min}-{max}',
  'admin.baselife.chivien.lateMinRound': 'Vòng tới muộn sớm nhất',
  'admin.baselife.chivien.lateMinRoundEx':
    'Chi viện tới muộn sớm nhất ở vòng {round}',
  'admin.baselife.chivien.lateMaxRound': 'Vòng tới muộn trễ nhất',
  'admin.baselife.chivien.lateMaxRoundEx':
    'Chi viện tới muộn trễ nhất ở vòng {round}',
  'admin.baselife.chivien.enemyChiVien': 'Phe địch cũng chi viện',
  'admin.baselife.chivien.enemyChiVienEx':
    'Khi ta tấn công căn cứ địch, các căn cứ địch lân cận cũng gửi chi viện',
  'admin.baselife.supply.start': 'Tiếp tế khởi điểm (%)',
  'admin.baselife.supply.startEx': 'Căn cứ mới bắt đầu ở mức {pct}%',
  'admin.baselife.supply.decayPerDay': 'Hao hụt bình thường / ngày (%)',
  'admin.baselife.supply.decayPerDayEx': 'Mỗi ngày yên bình giảm {pct}%',
  'admin.baselife.supply.decayUnderAttackPerDay': 'Hao hụt khi bị đánh / ngày (%)',
  'admin.baselife.supply.decayAttackEx': 'Khi bị tập kích giảm {pct}%/ngày',
  'admin.baselife.supply.buyCostPer10': 'Giá mua 10 tiếp tế (CR)',
  'admin.baselife.supply.buyCostEx': 'Mua 10 đơn vị tiếp tế tốn {cost} CR',
  'admin.baselife.supply.deliveredAmount': 'Lượng cộng khi giao hàng (%)',
  'admin.baselife.supply.deliveredEx': 'Hoàn thành chuyến tiếp tế: +{amount}%',
  'admin.baselife.supply.passiveLevel': 'Mức tiếp tế tự duy trì',
  'admin.baselife.supply.passiveLevelEx':
    'Không bị tấn công: tiếp tế tự về {level}; mua thêm thì hao dần về {level}',
  'admin.baselife.supply.passiveRefillPerDay': 'Tự hồi tiếp tế / ngày',
  'admin.baselife.supply.passiveRefillEx': 'Từ 20 lên {level} mất {days} ngày',
  'admin.baselife.supply.passiveRefillNoFrom20Ex':
    'Mức tự duy trì {level} ≤ 20 nên không cần tự hồi từ 20',
  'admin.baselife.supply.passiveRefillZeroEx':
    'Tự hồi = 0%/ngày (không tự hồi khi dưới {level})',
  'admin.baselife.supply.liveExample':
    '{start}% − {decay}%/ngày: 10 ngày còn {left}%',
  'admin.baselife.economy.splitBasePct': 'Quỹ căn cứ (%)',
  'admin.baselife.economy.splitNationPct': 'Quốc gia (%)',
  'admin.baselife.economy.splitCommanderPct': 'Ví chỉ huy (%)',
  'admin.baselife.economy.splitFieldEx': '{pct}% thu nhập đổ vào phần này',
  'admin.baselife.economy.subsidyCapPerMonth': 'Trần trợ cấp quốc gia / tháng (CR)',
  'admin.baselife.economy.subsidyCapEx': 'Quốc gia bù tối đa {cap} CR/tháng',
  'admin.baselife.economy.sumError':
    'Tổng 3 phần phải bằng 100% (hiện tại: {sum}%).',
  'admin.baselife.economy.saveBtn': 'Lưu chia thu nhập',
  'admin.baselife.economy.savedFlash': 'Đã lưu chia thu nhập',
  'admin.baselife.economy.liveExample':
    '1.000 CR → {base} quỹ căn cứ · {nation} quốc gia · {cmd} ví chỉ huy',
  'admin.baselife.buildings.baseBuildDays': 'Ngày xây gốc',
  'admin.baselife.buildings.baseBuildDaysEx': 'Mất {days} ngày khi đủ nhân lực',
  'admin.baselife.buildings.discountFirstN': 'Số công trình đầu được giảm',
  'admin.baselife.buildings.discountFirstNEx': '{n} công trình đầu mỗi căn cứ',
  'admin.baselife.buildings.discountPct': 'Giảm thời gian công trình đầu (%)',
  'admin.baselife.buildings.discountPctEx': 'Giảm {pct}% thời gian xây',
  'admin.baselife.buildings.staffPerLevel': 'Nhân lực mặc định / cấp',
  'admin.baselife.buildings.staffPerLevelEx': 'Cần {staff} dân làm việc mỗi cấp',
  'admin.baselife.buildings.liveExampleDiscounted':
    'Theo cấu hình: {firstN} công trình đầu chỉ mất {discounted} ngày ({keepPct}% của {base}), từ công trình thứ {nextN} mất {base} ngày',
  'admin.baselife.buildings.liveExampleFlat':
    'Theo cấu hình: mọi công trình đều mất {base} ngày',
  'admin.baselife.buildings.catalogHeading': 'Danh mục công trình',
  'admin.baselife.buildings.colName': 'Tên công trình (VI / EN)',
  'admin.baselife.buildings.colMaxLevel': 'Cấp tối đa',
  'admin.baselife.buildings.colMinTier': 'Cấp căn cứ tối thiểu',
  'admin.baselife.buildings.colCapitalOnly': 'Chỉ Thủ đô',
  'admin.baselife.buildings.colCostByLevel': 'Chi phí từng cấp (CR)',
  'admin.baselife.buildings.colStaff': 'Nhân lực / cấp',
  'admin.baselife.buildings.prebuiltHeading': 'Công trình có sẵn theo cấp căn cứ',
  'admin.baselife.buildings.prebuiltCount': '{count} công trình sẵn',
  'admin.baselife.traits.oldMapNote':
    'Đặc điểm đã tung cho căn cứ cũ giữ nguyên; bảng mới áp cho bản đồ mới',
  'admin.baselife.traits.maxPerBase': 'Số đặc điểm tối đa / căn cứ',
  'admin.baselife.traits.maxPerBaseEx': 'Mỗi căn cứ nhận tối đa {n} đặc điểm',
  'admin.baselife.traits.chanceNonePct': 'Tỉ lệ không có đặc điểm (%)',
  'admin.baselife.traits.chanceNoneEx': '{pct}% căn cứ sẽ không có đặc điểm nào',
  'admin.baselife.traits.addRowBtn': 'Thêm đặc điểm',
  'admin.baselife.traits.colNameVi': 'Tên (VI)',
  'admin.baselife.traits.colNameEn': 'Tên (EN)',
  'admin.baselife.traits.colPolarity': 'Tốt / Xấu',
  'admin.baselife.traits.colWeight': 'Độ hiếm (Weight)',
  'admin.baselife.traits.colEffects': 'Hiệu ứng số',
  'admin.baselife.traits.colDelete': 'Xoá',
  'admin.baselife.traits.positiveLabel': 'Tốt',
  'admin.baselife.traits.negativeLabel': 'Xấu',
  'admin.baselife.traits.hiddenFromIntel': 'Ẩn tình báo',
  'admin.baselife.traits.newVi': 'Đặc điểm mới',
  'admin.baselife.traits.newEn': 'New Trait',
  'admin.baselife.traits.eff.defPct': 'Thủ %',
  'admin.baselife.traits.eff.enemyShipPct': 'Tàu địch %',
  'admin.baselife.traits.eff.pirateMult': 'Cướp biển x',
  'admin.baselife.traits.eff.incomePct': 'Thu nhập %',
  'admin.baselife.traits.eff.supplyDecayPct': 'Hao tiếp tế %',
  'admin.baselife.traits.eff.popGrowthPct': 'Tăng dân %',
  'admin.baselife.traits.eff.attractionPct': 'Thu hút %',
  'admin.baselife.traits.eff.repairSpeedPct': 'Tốc độ sửa %',
  'admin.baselife.traits.eff.chiVienPct': 'Chi viện %',
  'admin.baselife.traits.eff.tensionRatePct': 'Tốc độ căng %',
  'admin.baselife.traits.eff.shieldPctBoth': 'Khiên 2 bên %',
  'admin.baselife.traits.eff.siegeShieldRegenPct': 'Hồi khiên siege %',
  'admin.baselife.traits.eff.garrisonCapPlus': 'Trần đồn trú +',
  'baseScreen.backToMap': '← Bản đồ',
  'baseScreen.tierBadge': 'Cấp {tier} {name}',
  'baseScreen.tab.overview': 'Tổng quan',
  'baseScreen.overview.statusHeading': 'Trạng thái căn cứ',
  'baseScreen.overview.securityLabel': 'An ninh',
  'baseScreen.overview.supplyLabel': 'Tiếp tế',
  'baseScreen.overview.popLine': 'Dân {pop} / {cap} ({rate}/ngày)',
  'baseScreen.overview.fundHeading': 'Tài chính căn cứ',
  'baseScreen.overview.fundAmount': 'Quỹ căn cứ {fund} CR',
  'baseScreen.overview.fundAmountWithWp': 'Quỹ: {fund} CR · {wp} WP',
  'baseScreen.overview.battleMonthLine':
    'Chiến công tháng này: +{cr} CR · +{wp} WP ({n} trận)',
  'baseScreen.overview.incomeSplitLine':
    '+{monthly}/tháng · chia {base}/{nation}/{cmd}',
  'baseScreen.overview.incomeSimpleLine': '+{monthly}/tháng',
  'baseScreen.overview.newsHeading': 'Tin tức căn cứ gần đây',
  'baseScreen.overview.noNews': 'Chưa có tin tức nào về căn cứ này.',
  'baseScreen.traitPolarity.positive': 'Đặc điểm tốt',
  'baseScreen.traitPolarity.negative': 'Đặc điểm xấu',
  'baseScreen.traitNoEffects': 'Không có chỉ số cộng thêm',
  'baseScreen.tab.forces': 'Quân',
  'baseScreen.forces.garrisonHeading': 'Đồn trú {count}/{cap}',
  'baseScreen.forces.supportHeading': 'Lực lượng hỗ trợ {count}/{cap}',
  'baseScreen.forces.supplyHeading': 'Tiếp tế {supply}%',
  'baseScreen.forces.statusReady': 'Sẵn sàng',
  'baseScreen.forces.statusRepairing': 'Đang sửa · còn {duration}',
  'baseScreen.forces.statusPilotResting': 'Phi công nghỉ · còn {duration}',
  'baseScreen.forces.statusEmpty': 'Trống',
  'baseScreen.forces.recruitBaseBtn': 'Tuyển thêm · {cost} CR (quỹ căn cứ)',
  'baseScreen.forces.buyCommanderBtn': 'Mua bằng ví chỉ huy · {cost} CR',
  'baseScreen.forces.commanderWalletLine': 'Ví chỉ huy: {amount} CR',
  'walletPayBox.balanceLine': '{label}: {amount} CR',
  'walletPayBox.afterPay': 'Sau khi trả: còn {amount} CR',
  'walletPayBox.short': 'Thiếu {amount} CR',
  'baseScreen.forces.hireBaseBtn': 'Thuê · {cost} CR (quỹ căn cứ)',
  'baseScreen.forces.buySupplyBaseBtn': 'Mua +10% · {cost} CR (quỹ căn cứ)',
  'baseScreen.forces.autoRefillLabel': 'Tự bổ sung',
  'baseScreen.forces.autoRefillOn': 'Bật',
  'baseScreen.forces.autoRefillOff': 'Tắt',
  'baseScreen.forces.autoRefillOverride': 'Riêng căn cứ',
  'baseScreen.forces.autoRefillDefault': 'Theo Admin',
  'baseScreen.forces.reasonSwitchOff': 'Chưa bật kinh tế căn cứ',
  'baseScreen.forces.reasonCapReached': 'Đủ biên chế',
  'baseScreen.forces.reasonSupplyFull': 'Tiếp tế đã đầy 100%',
  'baseScreen.forces.reasonNoCrew': 'Thiếu nhân lực (cần {need} dân)',
  'baseScreen.forces.reasonNoMoney': 'Không đủ tiền',
  'baseScreen.forces.reasonNoMoneyBase': 'Quỹ căn cứ không đủ tiền',
  'baseScreen.forces.reasonNoMoneyCmd': 'Ví chỉ huy không đủ tiền',
  'baseScreen.forces.resultRecruitOk': 'Đã tuyển 1 GEAR',
  'baseScreen.forces.resultSupportOk': 'Đã thuê 1 GEAR hỗ trợ',
  'baseScreen.forces.resultSupplyOk': 'Đã mua +10% tiếp tế',
  'baseScreen.forces.slotLevel': 'Lv.{level}',
  'baseScreen.forces.slotNumber': 'Ô #{index}',
  'baseScreen.tab.buildings': 'Công trình',
  'baseScreen.buildings.switchOff': 'Chưa bật công trình căn cứ',
  'baseScreen.buildings.staffLine':
    'Nhân sự: {needed} / {available} dân đang làm việc',
  'baseScreen.buildings.slotsLine': 'Ô xây: {used}/{total}',
  'baseScreen.buildings.levelBadge': 'Cấp {level}/{max}',
  'baseScreen.buildings.prebuiltTag': 'Có sẵn',
  'baseScreen.buildings.cardStaff': 'Nhân sự {allocated}/{needed}',
  'baseScreen.buildings.upgradeBtn': 'Nâng cấp · {cost} CR · {days} ngày',
  'baseScreen.buildings.maxLevelBtn': 'Đã đạt cấp tối đa',
  'baseScreen.buildings.inProgressText': 'Đang xây · còn {duration}',
  'baseScreen.buildings.cancelBtn': 'Huỷ (hoàn 50%)',
  'baseScreen.buildings.emptySlotTitle': 'Ô #{index} · Trống',
  'baseScreen.buildings.emptySlotsCardTitle': 'Còn {count} ô trống',
  'baseScreen.buildings.emptyAddBtn': '+ Xây',
  'baseScreen.buildings.dialogTitle': 'Chọn công trình để xây',
  'baseScreen.buildings.crewsLine': 'Đội xây dựng: {busy}/{total} đang làm',
  'baseScreen.buildings.fundReserveLine': 'Quỹ căn cứ {fund} CR · giữ lại {reserve} CR',
  'baseScreen.buildings.autoBuildLabel': 'Chính quyền tự xây',
  'baseScreen.buildings.autoBuildOn': 'Bật',
  'baseScreen.buildings.autoBuildOff': 'Tắt tới tháng sau',
  'baseScreen.buildings.policyRunningTag': '(đang chạy)',
  'baseScreen.buildings.policyCurrent': 'Hiện hành: {policy}',
  'baseScreen.buildings.effectUp': 'Tăng',
  'baseScreen.buildings.effectDown': 'Giảm',
  'baseScreen.buildings.effect.phat_trien.1': 'Ưu tiên danh sách nội địa trước',
  'baseScreen.buildings.effect.phat_trien.2': 'Giữ quỹ dự phòng thường ({upkeep} tháng duy trì, {deficit} tháng thiếu hụt)',
  'baseScreen.buildings.effect.quoc_phong.1': 'Ưu tiên công trình tiền tuyến trước',
  'baseScreen.buildings.effect.quoc_phong.2': 'Ưu tiên bổ sung GEAR phòng thủ',
  'baseScreen.buildings.effect.tiet_kiem.1': 'Không khởi công mới bằng quỹ căn cứ',
  'baseScreen.buildings.effect.tiet_kiem.2': 'Giữ tiền mặt cho căn cứ',
  'baseScreen.buildings.effect.khan_cap.1': 'Chỉ xây Kho tiếp tế, Bến tàu, Bến GEAR dự phòng',
  'baseScreen.buildings.effect.khan_cap.2': 'Chỉ giữ quỹ khẩn cấp ({months} tháng duy trì)',
  'baseScreen.buildings.emergencyBannerTitle': 'Đang {policy}: {reason}',
  'baseScreen.buildings.emergencyBannerDetail': 'Chính quyền thành phố đã đổi thành chính sách: {policy} để ứng phó với tình hình khẩn cấp của căn cứ',
  'baseScreen.buildings.nextBuildLine': 'Tiếp theo: {name} Lv{level} · {cost} CR',
  'baseScreen.buildings.nextWaitMoney': 'Chờ đủ quỹ',
  'baseScreen.buildings.nextWaitCrews': 'Các đội đều bận',
  'baseScreen.buildings.nextWaitNothing': 'Không còn gì để xây',
  'baseScreen.buildings.nextWaitOff': 'Đang tắt',
  'baseScreen.buildings.recentAutoLogsTitle': 'Nhật ký tự xây gần đây',
  'baseScreen.buildings.pinBtn': 'Ưu tiên',
  'baseScreen.buildings.pinnedBadge': 'Xây trước',
  'baseScreen.buildings.unpinBtn': 'Bỏ ưu tiên',
  'baseScreen.buildings.multiRunning': 'Đang xây {count} công trình · xong sớm nhất: {name} còn {days} ngày',
  'baseScreen.buildings.multiRunningDuration': 'Đang xây {count} công trình · xong sớm nhất: {name} còn {duration}',
  'admin.baselife.autoBuild.sectionTitle': 'Chính quyền tự xây và đội xây dựng',
  'admin.baselife.autoBuild.sectionDesc': 'Cấu hình đội xây dựng, quỹ giữ lại, chính sách tự động, khẩn cấp và thứ tự ưu tiên xây dựng.',
  'admin.baselife.autoBuild.enabled': 'Bật chính quyền tự xây',
  'admin.baselife.autoBuild.policyEnabled': 'Bật hệ thống chính sách',
  'admin.baselife.autoBuild.defaultCrews': 'Số đội mặc định',
  'admin.baselife.autoBuild.crewsEx': 'Pháo đài MK-II = {base} + {perMk} = {total} đội',
  'admin.baselife.autoBuild.crewsPerMkDefault': 'Cộng thêm mỗi MK (mặc định)',
  'admin.baselife.autoBuild.crewsTableTitle': 'Số đội xây dựng theo loại căn cứ',
  'admin.baselife.autoBuild.crewsPerMkTitle': 'Số đội cộng thêm mỗi MK theo loại căn cứ',
  'admin.baselife.autoBuild.everyDays': 'Chu kỳ kiểm tra (ngày)',
  'admin.baselife.autoBuild.everyDaysEx': 'Kiểm tra mỗi {days} ngày thế giới',
  'admin.baselife.autoBuild.reserveUpkeepMonths': 'Quỹ giữ: tháng duy trì',
  'admin.baselife.autoBuild.reserveDeficitMonths': 'Quỹ giữ: tháng thiếu hụt',
  'admin.baselife.autoBuild.reserveEx': 'Duy trì 2.000, thu 300: giữ {upkeep} × 2.000 + {deficit} × 1.700 = {total} CR',
  'admin.baselife.autoBuild.supplyBelow': 'Ngưỡng tiếp tế thấp (%)',
  'admin.baselife.autoBuild.supplyBelowEx': 'Dưới {pct}% tiếp tế ưu tiên Kho tiếp tế',
  'admin.baselife.autoBuild.cancelPauseDays': 'Tạm ngưng sau khi huỷ (ngày)',
  'admin.baselife.autoBuild.cancelPauseDaysEx': 'Huỷ xong nghỉ {days} ngày mới tự xây lại công trình đó',
  'admin.baselife.autoBuild.holdDays': 'Số ngày giữ lựa chọn của chỉ huy',
  'admin.baselife.autoBuild.holdDaysEx': 'Chỉ huy bấm lúc ngày 10 -> giữ tới ngày {until}',
  'admin.baselife.autoBuild.emergencySupply': 'Khẩn cấp: tiếp tế dưới (%)',
  'admin.baselife.autoBuild.emergencySupplyEx': 'Tiếp tế < {pct}% tự chuyển Khẩn cấp',
  'admin.baselife.autoBuild.emergencySiegeHpPct': 'Khẩn cấp: HP phòng thủ dưới (%)',
  'admin.baselife.autoBuild.emergencySiegeHpPctEx': 'HP bao vây < {pct}% tự chuyển Khẩn cấp',
  'admin.baselife.autoBuild.emergencyReserveMonths': 'Quỹ giữ khẩn cấp (tháng duy trì)',
  'admin.baselife.autoBuild.emergencyReserveMonthsEx': 'Duy trì 2.000 -> giữ {total} CR khi Khẩn cấp',
  'admin.baselife.autoBuild.emergencyCooldownDays': 'Giữ Khẩn cấp sau biến cố (ngày)',
  'admin.baselife.autoBuild.emergencyCooldownDaysEx': 'Hết tấn công vẫn giữ Khẩn cấp thêm {days} ngày',
  'admin.baselife.autoBuild.priorityFrontline': 'Thứ tự ưu tiên tiền tuyến',
  'admin.baselife.autoBuild.priorityInterior': 'Thứ tự ưu tiên nội địa',
  'admin.baselife.autoBuild.moveUp': 'Lên',
  'admin.baselife.autoBuild.moveDown': 'Xuống',
  'admin.baselife.autoBuild.aidBudgetPct': 'Viện trợ thường (% quỹ quốc gia/tháng)',
  'admin.baselife.autoBuild.aidBudgetPctEx': 'Quỹ quốc gia 1.400.000 CR x {pct}% = {amount} CR viện trợ mỗi tháng',
  'admin.baselife.autoBuild.aidEmergencyBudgetPct': 'Viện trợ khẩn cấp (% quỹ quốc gia/tháng)',
  'admin.baselife.autoBuild.aidEmergencyBudgetPctEx': 'Quỹ quốc gia 1.400.000 CR x {pct}% = {amount} CR viện trợ khẩn cấp mỗi tháng',
  'baseScreen.buildings.dialogClose': 'Đóng',
  'baseScreen.buildings.dialogEmpty': 'Không còn công trình khả dụng.',
  'baseScreen.buildings.rowCostDays': '{cost} CR · {days} ngày',
  'baseScreen.buildings.buildBaseBtn': 'Xây bằng quỹ căn cứ',
  'baseScreen.buildings.buildCmdBtn': 'Xây bằng ví chỉ huy',
  'baseScreen.buildings.resultStarted': 'Đã bắt đầu xây {name}',
  'baseScreen.buildings.resultCancelled': 'Đã huỷ xây {name} (hoàn 50%)',
  'baseScreen.buildings.reasonSwitchOff': 'Chưa bật công trình căn cứ',
  'baseScreen.buildings.reasonNoSlot': 'Hết ô xây dựng',
  'baseScreen.buildings.reasonOneAtATime': 'Đang có công trình đang xây',
  'baseScreen.buildings.reasonCrewsBusy': 'Các đội xây dựng đều đang bận',
  'baseScreen.buildings.reasonMoney': 'Không đủ tiền',
  'baseScreen.buildings.reasonMoneyBase': 'Quỹ căn cứ không đủ tiền',
  'baseScreen.buildings.reasonMoneyCmd': 'Ví chỉ huy không đủ tiền',
  'baseScreen.buildings.reasonTier': 'Chưa đủ cấp căn cứ',
  'baseScreen.buildings.reasonMkTooLow': 'Cần {mk}',
  'baseScreen.buildings.reasonCapitalOnly': 'Chỉ xây tại Thủ phủ',
  'baseScreen.buildings.reasonNotForCapital': 'Không áp dụng cho Thủ phủ',
  'baseScreen.buildings.reasonMaxLevel': 'Đã đạt cấp tối đa',
  'baseScreen.buildings.reasonUnknown': 'Công trình không tồn tại',
  'baseScreen.buildings.eff.popCapPct': '{val}% sức chứa dân',
  'baseScreen.buildings.eff.repairFeePct': '{val}% phí sửa tàu',
  'baseScreen.buildings.eff.repairDays': '{val} ngày sửa tàu',
  'baseScreen.buildings.eff.supplyDecayPct': '{val}% hao hụt tiếp tế',
  'baseScreen.buildings.eff.tierUp': '{val} cấp căn cứ hiệu lực',
  'baseScreen.buildings.eff.supportBarracks': '{val} cấp doanh trại hỗ trợ',
  'baseScreen.buildings.eff.supportSlots': '{val} ô lực lượng hỗ trợ',
  'baseScreen.buildings.eff.spareGearSlots': '{val} slot GEAR dự phòng',
  'baseScreen.buildings.eff.incomePct': '{val}% thu nhập căn cứ',
  'baseScreen.buildings.eff.popGrowthPct': '{val}% tốc độ tăng dân',
  'baseScreen.buildings.eff.attractionPct': '{val}% thu hút nhập cư',
  'baseScreen.buildings.eff.garrisonCapPlus': '{val} trần đồn trú',
  'baseScreen.buildings.eff.chiVienPct': '{val}% tỉ lệ chi viện',
  'baseScreen.buildings.eff.tensionRatePct': '{val}% tốc độ căng thẳng',
  'baseScreen.buildings.eff.defPct': '{val}% thủ căn cứ',
  'baseScreen.buildings.eff.enemyShipPct': '{val}% tàu địch',
  'baseScreen.buildings.eff.shieldPctBoth': '{val}% khiên hai bên',
  'baseScreen.buildings.eff.siegeShieldRegenPct': '{val}% hồi khiên siege',
  'baseScreen.buildings.desc.mo_rong':
    'Mở khoá cấp MK và tăng HP/khiên cùng quân tại chỗ của căn cứ. Ví dụ: MK-I cần căn cứ đạt Lv10 và Mở rộng cấp 1 (MK k cần Lv ≥ 10k và Mở rộng ≥ k).',
  'baseScreen.buildings.desc.doanh_trai':
    '+1 cấp doanh trại hỗ trợ: cho phép căn cứ thuê thêm một đội hỗ trợ. Ví dụ: xây cấp 1 cho thuê thêm 1 đội hỗ trợ, lên cấp 2 thuê thêm đội nữa.',
  'baseScreen.buildings.desc.ben_gear_du_phong':
    '+1 chỗ GEAR dự phòng: giữ thêm một GEAR chờ sửa hoặc thay thế khi tác chiến. Ví dụ: cấp 1 giữ thêm 1 GEAR dự bị chờ sửa/thay thế tại căn cứ.',
  'baseScreen.tab.missions': 'Nhiệm vụ',
  'baseScreen.missions.headerCount': 'Nhiệm vụ ({count}/{max})',
  'baseScreen.missions.empty':
    'Chưa có nhiệm vụ. Bảng nhiệm vụ làm mới mỗi 5 ngày thế giới.',
  'baseScreen.missions.kind.tuan_tra': 'Tuần tra',
  'baseScreen.missions.kind.ho_tong': 'Hộ tống tiếp tế',
  'baseScreen.missions.kind.trinh_sat': 'Trinh sát',
  'baseScreen.missions.kind.truy_quet': 'Truy quét',
  'baseScreen.missions.kind.chong_pha_hoai': 'Chống phá hoại',
  'baseScreen.missions.effect.tuan_tra': 'Trận {size} vs {size} · An ninh {jump}',
  'baseScreen.missions.effect.ho_tong': 'Chở +{amount} tiếp tế đến {target}',
  'baseScreen.missions.effect.trinh_sat':
    'Tốn {cost} CR từ quỹ căn cứ · lộ thông tin hàng xóm {days} ngày',
  'baseScreen.missions.effect.truy_quet':
    'Trận {size} vs {size} vs {target} · điểm địch −{scoreDrop}, đồn trú địch −1',
  'baseScreen.missions.effect.chong_pha_hoai':
    'Trận {size} vs {size} đánh chặn chiến dịch phá hoại tại {target}',
  'baseScreen.missions.reward': 'Thưởng {credits} CR + {wp} WP',
  'baseScreen.missions.expires': 'Hết hạn sau {duration}',
  'baseScreen.missions.deployBtn': 'Xuất kích',
  'baseScreen.missions.executeBtn': 'Thực hiện',
  'baseScreen.missions.insufficientFund': 'Quỹ căn cứ không đủ',
  'baseScreen.missions.scoutSuccess':
    'Đã trinh sát — lộ thông tin các căn cứ lân cận trong {days} ngày.',
  'baseScreen.missions.reasonSwitchOff': 'Chưa bật nhiệm vụ căn cứ',
  'baseScreen.missions.reasonNoMission': 'Nhiệm vụ không còn hiệu lực',
  'map.life.intelHostileLine':
    'Tình báo: Đồn trú {ready} GEAR · Điểm {score}/100 · còn {days} ngày',
  'map.life.hostileFundBandLine': 'Quỹ căn cứ: {band}',
  'map.life.hostileFundExactLine': 'Quỹ căn cứ: {cr} CR · đồn trú {ready}/{cap}',
  'admin.threat.sectionTitle': 'Cảnh giác & sức mạnh địch',
  'admin.threat.sectionDesc':
    'Địch mạnh lên theo số căn cứ phe ta chiếm, và hai chỉ số dùng chung cho sự kiện',
  'admin.threat.enemyCountEnabled': 'Số tàu địch (%)',
  'admin.threat.enemyGearEnabled': 'Cấp GEAR địch (+N)',
  'admin.threat.offSkipsEvents': 'Tắt = mọi sự kiện có chỉ số này bị bỏ qua',
  'admin.threat.alertEnabled': 'Cảnh giác',
  'admin.threat.statusActive':
    'Phe ta đã chiếm {captured} căn cứ → Mức {level}: +{shipPct}% tàu, GEAR +{gearPlus}',
  'admin.threat.statusBelow': 'Chưa tới mức 1 (cần {min} căn cứ)',
  'admin.threat.statusNoTiers': 'Chưa có mức cảnh giác',
  'admin.threat.tiersTitle': 'Bảng mức cảnh giác',
  'admin.threat.colMinBases': 'Từ … căn cứ',
  'admin.threat.colShipPct': '+% tàu',
  'admin.threat.colGearPlus': '+GEAR',
  'admin.threat.colExample': 'Ví dụ trực tiếp',
  'admin.threat.tierExample': 'trận 6 tàu → {out} tàu',
  'admin.threat.removeTier': 'Xoá',
  'admin.threat.addTier': '+ Thêm mức',
  'admin.threat.maxShipPct': 'Tối đa % tàu',
  'admin.threat.maxShipPctEx': 'Tối đa: trận 6 tàu → {out} tàu',
  'admin.threat.maxGearPlus': 'Tối đa GEAR +',
  'admin.threat.maxGearPlusEx': 'GEAR Lv.10 + {plus} → Lv.{out}',
  'admin.threat.minPlusOneShip': 'Luôn thêm ít nhất 1 tàu khi % > 0',
  'admin.threat.minPlusOneShipEx': '4 tàu +10% → {out} tàu',
  'admin.threat.rewardSharePct': 'Tỉ lệ thưởng (%)',
  'admin.threat.rewardSharePctEx': '+20% tàu → +{share}% EXP và Credit',
  'admin.threat.kindsTitle': 'Loại trận áp dụng Cảnh giác',
  'admin.threat.kind.assault': 'Tấn công',
  'admin.threat.kind.defend': 'Phòng thủ',
  'admin.threat.kind.patrol': 'Tuần tra',
  'admin.threat.kind.mission': 'Nhiệm vụ',
  'admin.threat.kind.event': 'Sự kiện & cướp biển',
  'admin.threat.resetBtn': 'Khôi phục mặc định',
  'admin.threat.resetFlash': 'Đã khôi phục mặc định Cảnh giác & sức mạnh địch',
  'admin.threat.globalRemovedNote':
    'Cảnh giác toàn cục đã bỏ; Cảnh giác giờ tính theo từng căn cứ',
  'admin.events.modLevelLabel': 'Giá trị (cấp)',
  'admin.events.modLevelEx': 'Hiển thị: {phrase}',
  'admin.events.threatSwitchOffWarn':
    'Chỉ số này đang TẮT ở mục Cảnh giác & sức mạnh địch',
  'admin.nationSection.switches.title': 'Công tắc Quốc gia',
  'admin.nationSection.switches.desc':
    'Bật hoặc tắt từng cơ chế Quốc gia (tắt hết = game như hiện tại)',
  'admin.nationSection.hr.title': 'Ghế & nhân sự',
  'admin.nationSection.hr.desc':
    'Số ghế theo cấp, nguồn ứng viên, lương dự bị và tự bổ nhiệm trưởng căn cứ',
  'admin.nationSection.managerEffects.title': 'Hiệu lực trưởng căn cứ',
  'admin.nationSection.managerEffects.desc':
    'Chỉnh các dòng hiệu lực cho 20 trưởng căn cứ VSS và phe địch',
  'admin.nation.resetBtn': 'Khôi phục mặc định',
  'admin.nation.switchHintOff': 'Tắt = game như hiện tại',
  'admin.nation.switches.managers': 'Trưởng căn cứ VSS',
  'admin.nation.switches.hr': 'Tuyển & điều động nhân sự',
  'admin.nation.switches.subsidyInbox': 'Hộp thư phê duyệt',
  'admin.nation.switches.withdraw': 'Rút quỹ quốc gia',
  'admin.nation.switches.policies': 'Chính sách quốc gia',
  'admin.nation.switches.council': 'Hội đồng đề xuất',
  'admin.nation.switches.enemyLeaders': 'Lãnh đạo phe địch',
  'admin.nation.switches.enemyManagers': 'Trưởng căn cứ phe địch',
  'admin.nation.switches.battleFund': 'Thưởng trận về căn cứ',
  'admin.nation.switches.wpExchange': 'Đổi WP → CR',
  'admin.nation.switches.intelMerchant': 'Thương nhân tình báo',
  'admin.nation.switches.battleFundNeedsEconomy':
    'Cần bật Kinh tế căn cứ (Admin > Căn cứ > Công tắc)',
  'admin.nation.hr.seatsTitle': 'Số ghế theo cấp căn cứ',
  'admin.nation.hr.seatsEx': 'Thủ đô {capital} ghế, căn cứ khác {other} ghế',
  'admin.nation.hr.seatsExMixed':
    'Cấp 1→5: {t1}/{t2}/{t3}/{t4}/{t5} ghế (Thủ đô {t5} ghế)',
  'admin.nation.hr.candidatesPerMonth': 'Ứng viên mới mỗi tháng',
  'admin.nation.hr.candidatesPerMonthEx': 'Mỗi tháng ra {n} ứng viên mới để tuyển',
  'admin.nation.hr.reserveSalaryPct': 'Lương dự bị (%)',
  'admin.nation.hr.reserveSalaryPctEx':
    'Dự bị nhận {pct}%: Gideon {full} → {pay} CR/tháng',
  'admin.nation.hr.transferDays': 'Ngày điều chuyển',
  'admin.nation.hr.transferDaysEx': 'Điều chuyển mất {days} ngày thế giới',
  'admin.nation.hr.unpaidMonthsToLeave': 'Số tháng nợ lương để rời',
  'admin.nation.hr.unpaidMonthsToLeaveEx':
    'Quỹ cạn: nợ lương {months} tháng thì trưởng căn cứ tự rời vị trí',
  'admin.nation.hr.autoAssign': 'Tự bổ nhiệm vào ghế trống',
  'admin.nation.hr.autoAssignOnHint':
    'Bật = cuối tháng tự bổ nhiệm vào ghế trống theo trọng số ưu tiên',
  'admin.nation.hr.autoAssignOffHint': 'Tắt = chỉ bổ nhiệm thủ công',
  'admin.nation.hr.autoHireKeepFundPct': 'Giữ quỹ tối thiểu khi tự tuyển (%)',
  'admin.nation.hr.autoHireKeepFundPctEx':
    'Quỹ 100.000 CR: giữ {keep} CR ({pct}%), chi tối đa {spend} CR',
  'admin.nation.hr.needWeightsTitle': 'Trọng số nhu cầu theo lĩnh vực',
  'admin.nation.hr.needWeightEx': 'Trọng số {val} → chiếm {share}% ưu tiên',
  'admin.nation.managerEffects.enemyMirrorNote':
    'Trưởng căn cứ phe địch dùng hiệu lực của người tương ứng (E01 = M01)',
  'admin.nation.managerEffects.count': '{count} trưởng căn cứ VSS',
  'admin.nation.managerEffects.laterTag': 'chờ PHẦN 2',
  'admin.nation.managerEffects.addBtn': '+ Thêm',
  'admin.nation.managerEffects.deleteLabel': 'Xoá dòng hiệu lực',
  'admin.nation.managerEffects.empty': 'Chưa có hiệu lực nào',
  'command.title': 'Bộ chỉ huy VSS',
  'command.tab.overview': 'Tổng quan',
  'command.tab.events': 'Sự kiện',
  'command.tab.bases': 'Căn cứ',
  'command.tab.staff': 'Nhân sự',
  'command.tab.log': 'Nhật ký chiến trường',
  'command.events.running': 'Đang chạy ({count})',
  'command.events.upcoming': 'Sắp tới ({count})',
  'command.events.ended': 'Đã qua ({count})',
  'command.events.nextLine': 'Sự kiện kế tiếp: {name} trong {wait}',
  'command.events.startsIn': 'Bắt đầu sau {wait}',
  'command.events.empty': 'Chưa có sự kiện nào',
  'command.overview.banner': 'Tổng chỉ huy · {commander} · Liên Minh VSS',
  'command.overview.nationFundLabel': 'Quỹ quốc gia',
  'command.overview.monthlySplit': '+{gain}/tháng (chia {basePct}/{nationPct}/{commanderPct})',
  'command.overview.monthlySplitSigned': '{gain}/tháng (chia {basePct}/{nationPct}/{commanderPct})',
  'command.overview.monthlySimple': '+{gain}/tháng',
  'command.overview.monthlySimpleSigned': '{gain}/tháng',
  'command.overview.alliedCount': 'Căn cứ ta {count}',
  'command.overview.raidCount': 'Bị tập kích {count}',
  'command.overview.managerSeats': 'Trưởng căn cứ {occupied}/{seats} ghế',
  'command.overview.managerSalary': 'Lương nhân sự {amount} CR/tháng',
  'command.overview.recentNewsTitle': 'Tin thế giới mới nhất',
  'command.overview.seeAll': 'Xem tất cả',
  'command.overview.emptyNews': 'Chưa có tin thế giới nào.',
  'command.bases.colBase': 'Căn cứ',
  'command.bases.colTier': 'Cấp',
  'command.bases.colPop': 'Dân số',
  'command.bases.popLastMonthTooltip':
    'Tháng {monthYear}: dân {pop} ({pctStr}) · sinh +{born} · mất −{died} · đến +{arrived} · đi −{left}',
  'command.bases.colSecurity': 'An ninh',
  'command.bases.colFund': 'Quỹ căn cứ',
  'command.bases.colMonthlyIncome': 'Thu nhập/tháng',
  'command.bases.colGarrison': 'Đồn trú',
  'command.bases.colSupply': 'Tiếp tế',
  'command.bases.colManagers': 'Trưởng căn cứ',
  'command.bases.colBuilding': 'Đang xây',
  'command.bases.colAction': 'Hành động',
  'command.bases.deputy': 'Quyền quản lý',
  'command.bases.buildingProgress': '{name}… còn {days} ngày',
  'command.bases.empty': 'Chưa có căn cứ phe ta nào.',
  'command.bases.fundCrWp': '{cr} CR · {wp} WP',
  'command.bases.incomeCrWp': '+{cr} CR · +{wp} WP',
  'command.bases.statusUnderAttack': 'Đang bị tấn công',
  'command.bases.statusBesieged': 'Bị vây',
  'command.bases.statusDanger': 'Nguy hiểm',
  'command.bases.aidBtn': 'Cứu viện khẩn cấp',
  'command.bases.aidConfirm': 'Đã gửi {cr} CR · {wp} WP cứu viện {base}.',
  'command.bases.govTitle': 'Chính quyền tự quyết',
  'command.bases.govLine1': 'Tháng này: {builds} công trình · {spent} CR chi',
  'command.bases.govLine2': 'Viện trợ: {aids} lần · {aidCr} CR (còn {remaining} CR trong tháng)',
  'command.bases.govLine3': 'Đang xin viện trợ: {count} căn cứ · {askCr} CR',
  'command.bases.govFilterWaiting': 'Chờ tiền: {count}',
  'command.bases.govFilterEmergency': 'Khẩn cấp: {count}',
  'command.bases.govFilterActive': 'đang lọc',
  'command.bases.govFilterEmpty': 'Không có căn cứ nào khớp bộ lọc.',
  'command.bases.govRowNormal': 'Quỹ {fund} · Chi {spent} · Trợ {aid}',
  'command.bases.govRowWaiting': 'Quỹ {fund} · Xin trợ {aidAsk} · Thiếu {short}',
  'command.bases.govNextBuild': 'Tiếp theo: {name}',
  'command.bases.govEmergencyReason': 'Lý do khẩn cấp: {reason}',
  'command.bases.govWaitReason': 'Trạng thái chờ: {reason}',
  'command.bases.govWaitNothing': 'Chưa có công trình cần xây',
  'command.bases.govWaitOff': 'Đang tắt tự xây',
  'command.bases.govToggleDetailAria': 'Xem chi tiết {name}',
  'command.bases.govOpenBaseAria': 'Mở căn cứ {name}',
  'command.aidDialog.title': 'Cứu viện khẩn cấp cho căn cứ {base}',
  'command.aidDialog.nationFundLine': 'Quỹ quốc gia: {cr} CR · {wp} WP',
  'command.aidDialog.baseFundLine': 'Căn cứ đang có: {cr} CR · {wp} WP',
  'command.aidDialog.maxLine':
    'Tối đa mỗi lần gửi: {pct}% quỹ hiện có = {cr} CR · {wp} WP',
  'command.aidDialog.crLabel': 'CR',
  'command.aidDialog.wpLabel': 'WP',
  'command.aidDialog.maxBtn': 'Tối đa',
  'command.aidDialog.previewLine':
    'Sau khi gửi: quỹ quốc gia còn {nationCr} CR · {nationWp} WP — căn cứ có {baseCr} CR · {baseWp} WP',
  'command.aidDialog.overCap': 'Vượt mức tối đa mỗi lần ({pct}%)',
  'command.aidDialog.submitBtn': 'Gửi hỗ trợ',
  'command.aidDialog.cancelBtn': 'Hủy',
  'command.aidDialog.reason.switch_off': 'Kinh tế căn cứ đang tắt',
  'command.aidDialog.reason.not_allied': 'Căn cứ không còn thuộc phe ta',
  'command.aidDialog.reason.invalid_amount': 'Nhập ít nhất 1 CR hoặc 1 WP để gửi',
  'command.aidDialog.reason.no_money': 'Quỹ quốc gia không đủ CR hoặc WP',
  'command.aidDialog.reason.over_cap': 'Vượt mức tối đa mỗi lần ({pct}%)',
  'command.log.filter.all': 'Tất cả',
  'command.log.filter.raid': 'Tập kích',
  'command.log.filter.clash': 'Xung đột',
  'command.log.filter.mission': 'Nhiệm vụ',
  'command.log.empty': 'Không có nhật ký phù hợp.',
  'command.chip.notVisible': 'Chưa thấy căn cứ này',
  'command.staff.autoAssign': 'Tự động bổ nhiệm',
  'command.staff.autoOn': 'Bật',
  'command.staff.autoOff': 'Tắt',
  'command.staff.groupActive': 'Đang nhiệm ({count})',
  'command.staff.groupReserve': 'Dự bị ({count})',
  'command.staff.activeHeader': 'Đang bổ nhiệm ({count} / {seats} vị trí)',
  'command.staff.hopGroup0': 'Thủ đô - {nation}',
  'command.staff.hopGroupN': '{n} căn cứ cách thủ đô {k} tuyến',
  'command.staff.baseSeats': '{base} đang bổ nhiệm {assigned}/{seats} vị trí',
  'command.staff.baseMissing': 'thiếu {missing} vị trí',
  'command.staff.reserveGroup': 'Dự bị ({count})',
  'command.staff.collapseAll': 'Thu gọn tất cả',
  'command.staff.expandAll': 'Mở rộng tất cả',
  'command.staff.groupCandidates': 'Ứng viên tháng này ({count})',
  'command.staff.emptyGroup': 'Chưa có nhân sự trong nhóm này.',
  'command.staff.showMore': 'Xem thêm ({count})',
  'command.staff.showLess': 'Thu gọn',
  'command.staff.stationedAt': 'Ở: {base} · Phù hợp {fit}%',
  'command.staff.inTransfer': 'Đang tới {base} · còn {days} ngày',
  'command.staff.salaryMonth': 'Lương {amount} CR/tháng',
  'command.staff.laterTag': 'Chưa hoạt động',
  'command.staff.stat.military': 'Quân sự',
  'command.staff.stat.economy': 'Kinh tế',
  'command.staff.stat.logistics': 'Hậu cần',
  'command.staff.stat.civil': 'Dân sinh',
  'command.staff.stat.intel': 'Tình báo',
  'command.staff.payerLabel': 'Nguồn trả',
  'command.staff.payerNation': 'Quỹ quốc gia',
  'command.staff.payerCommander': 'Ví chỉ huy',
  'command.staff.btnHire': 'Tuyển · {cost} CR',
  'command.staff.btnAssign': 'Bổ nhiệm…',
  'command.staff.btnTransfer': 'Điều chuyển…',
  'command.staff.btnRecall': 'Rút về dự bị',
  'command.staff.btnLock': 'Khoá',
  'command.staff.btnUnlock': 'Mở khoá',
  'command.staff.btnDismiss': 'Sa thải',
  'command.staff.lockedBadge': 'Đã khoá',
  'command.staff.pickerTitle': 'Chọn căn cứ bổ nhiệm · {name}',
  'command.staff.pickerClose': 'Đóng',
  'command.staff.pickerEmpty': 'Không có căn cứ phe ta khả dụng.',
  'command.staff.seatEmpty': 'ghế trống',
  'command.staff.seatReplaceable': 'thay thế được',
  'command.staff.seatCurrent': 'đang ở đây',
  'command.staff.pickerRow': '{base} · {seat} · Phù hợp {fit}%',
  'command.staff.bestFit': 'Phù hợp tốt nhất {fit}%',
  'command.staff.reason.switch_off': 'Tính năng chưa mở',
  'command.staff.reason.not_allied': 'Không phải căn cứ phe ta',
  'command.staff.reason.no_money': 'Không đủ kinh phí',
  'command.staff.reason.seat_full_locked': 'Ghế đã đầy và bị khoá',
  'command.staff.reason.in_transfer': 'Đang điều chuyển',
  'command.staff.reason.invalid_manager': 'Nhân vật không hợp lệ',
  'command.staff.reason.already_hired': 'Đã được tuyển rồi',
  'command.staff.reason.not_hired': 'Chưa được tuyển',
  'baseScreen.overview.managerPrefix': 'Trưởng căn cứ:',
  'baseScreen.overview.managerDeputy': 'Quyền quản lý (chưa có trưởng căn cứ)',
  'baseScreen.overview.locationHeading': 'Vị trí',
  'baseScreen.overview.currentTag': 'căn cứ này',
  'baseScreen.overview.factionShort.allied': 'Ta',
  'baseScreen.overview.factionShort.hostile': 'Địch',
  'baseScreen.overview.factionShort.neutral': 'Trung lập',
  'baseScreen.overview.fightingTag': 'đang giao tranh',
  'baseScreen.overview.hopCount': '{hop} chặng',
  'baseScreen.overview.miniMapThisBase': 'Căn cứ này · {faction}',
  'baseScreen.overview.miniMapThisBaseFighting':
    'Căn cứ này · {faction} · {fighting}',
  'baseScreen.overview.miniMapNeighbourMeta': '{faction} · {hop}',
  'baseScreen.overview.miniMapNeighbourMetaFighting':
    '{faction} · {hop} · {fighting}',
  'baseScreen.overview.miniMapMore': 'và {count} căn cứ khác',
  'baseScreen.overview.miniMapHint': 'Bấm vào một căn cứ để xem thông tin',
  'baseScreen.overview.miniMapAria': 'Bản đồ vị trí thu nhỏ của {name}',
  'baseScreen.overview.summaryForces':
    'Lực lượng: đồn trú {occupied}/{cap} · sẵn sàng {ready} · đang sửa {repairing}',
  'baseScreen.overview.summaryAuto': 'Nhiệm vụ tự động: {detail}',
  'baseScreen.overview.summaryAutoOff': 'đang tắt',
  'baseScreen.overview.summaryAutoOrderTimed': '{label} (còn {days} ngày)',
  'baseScreen.overview.summaryAutoOrderForever': '{label} (không thời hạn)',
  'baseScreen.overview.summaryBuildings':
    'Công trình: ô xây {used}/{total} · {building}',
  'baseScreen.overview.summaryBuildingActive': 'đang xây {name} (còn {duration})',
  'baseScreen.overview.summaryBuildingNone': 'không có công trình đang xây',
  'command.tab.fund': 'Quỹ quốc gia',
  'command.tab.inbox': 'Hộp thư',
  'command.fund.balanceLabel': 'Quỹ quốc gia hiện có',
  'command.fund.wpBalanceLine': 'Quỹ WP quốc gia: {amount} WP',
  'command.fund.commanderCredits': 'Ví chỉ huy: {amount} CR',
  'command.fund.lastMonthLine':
    'Tháng trước: {income} thu từ căn cứ · {subsidy} trợ cấp · {salary} lương nhân sự',
  'command.fund.depositTitle': 'Nạp từ ví chỉ huy',
  'command.fund.depositBtn': 'Nạp từ ví chỉ huy',
  'command.fund.withdrawTitle': 'Rút về ví chỉ huy',
  'command.fund.withdrawBtn': 'Rút về ví',
  'command.fund.amountPlaceholder': 'Nhập số CR',
  'command.fund.withdrawLimitLine':
    'Tháng này rút tối đa {limit} CR ({pct}% quỹ, trần {cap}) · đã rút {taken}',
  'command.fund.wpNote': 'WP của quốc gia không rút được',
  'command.fund.wpExchange.title': 'Đổi WP → CR',
  'command.fund.wpExchange.statusLine': 'Có thể đổi: {remaining} / {cap} WP',
  'command.fund.wpExchange.hint':
    'Hạn mức = tổng các căn cứ đang giữ · làm mới đầu tháng · 1 WP = {rate} CR',
  'command.fund.wpExchange.placeholder': 'Nhập số WP',
  'command.fund.wpExchange.preview': '{wp} WP → {cr} CR',
  'command.fund.wpExchange.btn': 'Đổi',
  'command.fund.wpExchange.exhausted': 'Hết hạn mức — tháng sau quay lại',
  'command.fund.ledgerTitle': 'Sổ cái gần nhất ({count})',
  'command.fund.ledgerEmpty': 'Chưa có giao dịch quỹ quốc gia nào.',
  'command.fund.dayLabel': 'Ngày {day}',
  'command.fund.kind.income': 'Thu từ căn cứ',
  'command.fund.kind.subsidy_auto': 'Trợ cấp tự động',
  'command.fund.kind.subsidy_inbox': 'Trợ cấp phê duyệt',
  'command.fund.kind.salary': 'Lương nhân sự',
  'command.fund.kind.hire': 'Tuyển nhân sự',
  'command.fund.kind.deposit': 'Chỉ huy nạp quỹ',
  'command.fund.kind.withdraw': 'Rút về ví chỉ huy',
  'command.fund.kind.battle_tax': 'Thuế chiến trận',
  'command.fund.kind.wp_exchange': 'Đổi WP sang CR',
  'command.fund.kind.aid_base': 'Cứu viện khẩn cấp',
  'command.fund.kind.merchant': 'Thương nhân',
  'command.fund.kind.central_budget': 'Ngân sách trung ương',
  'command.fund.kind.admin_grant': 'Admin cấp',
  'command.fund.kind.evacuation': 'Tẩu tán quỹ căn cứ',
  'command.fund.kind.build_aid': 'Viện trợ xây dựng',
  'command.fund.kind.emergency_aid': 'Chi viện khẩn cấp',
  'command.fund.kind.trade': 'Giao thương',
  'command.fund.sentence.battle_tax':
    'Trận đánh ở {base}: quỹ quốc gia được bổ sung {amounts} từ chiến lợi phẩm / GEAR / thiết bị địch bỏ lại',
  'command.fund.sentence.battle_base':
    'Trận đánh ở {base}: quỹ căn cứ được bổ sung {amounts} từ chiến lợi phẩm / GEAR / thiết bị địch bỏ lại',
  'command.fund.sentence.salary':
    'Trả lương {count} trưởng căn cứ (tháng {m}/{year}): −{amount} CR',
  'command.fund.sentence.subsidy_auto':
    'Quốc gia trợ cấp cho {base}: −{amount} {unit}',
  'command.fund.sentence.income': '{base} nộp về quỹ quốc gia: +{amount} {unit}',
  'command.fund.sentence.aid_base':
    'Quốc gia hỗ trợ cứu viện {base}: −{amount} {unit}',
  'command.fund.sentence.merchant':
    'Mua tin tình báo từ thương nhân: −{amount} {unit}',
  'command.fund.sentence.hire': 'Tuyển {name}: −{amount} {unit}',
  'command.fund.sentence.evacuation': 'Tẩu tán từ {base}: +{amount} {unit}',
  'command.fund.reserveLabel': 'dự bị',
  'command.fund.battleFrontlineLabel': 'tiền tuyến',
  'command.fund.salaryDetailsToggle': 'Chi tiết ({count})',
  'command.fund.reason.switch_off': 'Tính năng chưa mở',
  'command.fund.reason.invalid_amount': 'Số tiền không hợp lệ',
  'command.fund.reason.not_enough_money': 'Ví chỉ huy không đủ CR',
  'command.fund.reason.no_money': 'Quỹ quốc gia không đủ CR',
  'command.fund.reason.limit_exceeded': 'Vượt hạn mức rút tháng này',
  'command.fund.reason.no_wp': 'Quỹ WP trống',
  'command.fund.reason.bad_amount': 'Số WP không hợp lệ',
  'command.fund.reason.cap_reached': 'Hết hạn mức — tháng sau quay lại',
  'command.inbox.emptyOpen': 'Không có yêu cầu nào đang chờ duyệt.',
  'command.inbox.kind.subsidy': 'Xin trợ cấp',
  'command.inbox.kind.council_policy': 'Đề xuất hội đồng',
  'command.inbox.kind.council_cmdr_share': 'Đề xuất chia quỹ duy trì',
  'command.inbox.cmdrShareProposal': 'Hội đồng: quỹ quốc gia thiếu. Đề xuất giảm phần quốc gia xuống {newPct}%.',
  'command.inbox.councilPickPrefix': 'Hội đồng đề xuất:',
  'command.inbox.pick.partial': 'Duyệt {amount}',
  'command.inbox.pick.approve': 'Duyệt đủ',
  'command.inbox.pick.reject': 'Từ chối',
  'command.inbox.deadlineRemaining': 'Hạn: còn {duration}',
  'command.inbox.deadlineDue': 'Hạn: đã đến hạn',
  'command.inbox.risk.safe': 'An toàn',
  'command.inbox.risk.medium': 'Trung bình',
  'command.inbox.risk.danger': 'Nguy hiểm',
  'command.inbox.expiryRule.auto': 'Hết hạn: hội đồng tự quyết',
  'command.inbox.expiryRule.danger': 'Hết hạn: không làm gì, chờ chỉ huy quyết định',
  'command.inbox.btnCouncil': 'Theo hội đồng',
  'command.inbox.btnApprove': 'Duyệt đủ',
  'command.inbox.btnCommander': 'Ví chỉ huy trả',
  'command.inbox.btnReject': 'Từ chối',
  'command.inbox.closedToggle': 'Đã xử lý ({count})',
  'command.inbox.status.approved': 'Đã duyệt',
  'command.inbox.status.rejected': 'Đã từ chối',
  'command.inbox.status.expired': 'Hết hạn',
  'command.inbox.status.auto': 'Tự động',
  'command.inbox.resolvedBy.commander': 'Chỉ huy',
  'command.inbox.resolvedBy.council': 'Hội đồng',
  'command.inbox.resolvedBy.system': 'Hệ thống',
  'command.inbox.reason.not_found': 'Không tìm thấy yêu cầu',
  'command.inbox.reason.already_closed': 'Yêu cầu đã được xử lý',
  'command.inbox.reason.no_money': 'Không đủ CR để chi trả',
  'command.inbox.reason.not_allied': 'Căn cứ không còn thuộc phe ta',
  'command.inbox.reason.invalid_choice': 'Lựa chọn không hợp lệ',
  'command.inbox.policyTitleWithSlot': 'Đề xuất hội đồng · {group} (ô {slot})',
  'command.inbox.policyTitleNoSlot': 'Đề xuất hội đồng · {group}',
  'command.inbox.policyRunning': 'Đang chạy: {name}',
  'command.inbox.policyPropose': 'Hội đồng muốn đổi sang: {name}',
  'command.inbox.policyEmptySlot': 'ô trống',
  'command.inbox.policyClearSlot': 'bỏ trống ô',
  'command.inbox.policyGain': 'Được: {text}',
  'command.inbox.policyLoss': 'Mất: {text}',
  'command.inbox.policyVotes': 'Hội đồng: {forCount} thuận · {againstCount} chống',
  'command.inbox.policyDeadlineRemaining': 'Hạn còn {duration}',
  'command.inbox.policyDeadlineDue': 'Đã đến hạn',
  'command.inbox.policyConflictReason': 'Xung khắc: đang chạy {name}',
  'command.inbox.btnPolicyApprove': 'Chấp thuận',
  'command.inbox.btnPolicyReject': 'Từ chối',
  'command.inbox.payer.label': 'Nguồn chi',
  'command.inbox.payer.nation': 'Quỹ quốc gia',
  'command.inbox.payer.commander': 'Ví chỉ huy',
  'command.inbox.payer.chosen': 'Nguồn: {source}',
  'command.inbox.history.policySummaryTitle':
    'Đổi chính sách · {slotLabel}: {from} → {to}',
  'command.inbox.history.policySummaryNoSlot': 'Đổi chính sách: {from} → {to}',
  'command.inbox.history.slotLabel': '{group} ô {slot}',
  'command.inbox.history.proposedAt': 'Đề xuất lúc {created} · hạn {deadline}',
  'command.inbox.history.policyContent': 'Nội dung: {slotLabel}, từ {from} đến {to}',
  'command.inbox.history.policyContentNoSlot': 'Nội dung: từ {from} đến {to}',
  'command.inbox.history.councilVotes':
    'Phiếu hội đồng: {forCount} thuận · {againstCount} chống',
  'command.inbox.history.voteYes': 'thuận',
  'command.inbox.history.voteNo': 'chống',
  'command.inbox.history.resultLine': 'Kết quả: {who} · {when} · {outcome}',
  'command.inbox.history.outcomeChanged': 'đã đổi sang {target}',
  'command.inbox.history.outcomeKept': 'giữ nguyên',
  'command.inbox.history.subsidyAmount': 'Số tiền: {amount}',
  'command.inbox.history.subsidyBase': 'Căn cứ: {base}',
  'command.inbox.history.subsidyDecision': 'Quyết định: {who} · {when}',
  'command.inbox.history.subsidyPayer': 'Nguồn chi: {payer}',
  'command.dialog.title': 'Tình hình căn cứ · {base}',
  'command.dialog.close': 'Đóng',
  'command.dialog.viewOnMap': 'Xem trên bản đồ',
  'command.dialog.sectionEconomy': 'Kinh tế',
  'command.dialog.baseFund': 'Quỹ căn cứ: {amount} CR',
  'command.dialog.monthlyIncome': 'Thu hàng tháng (căn cứ): {amount} CR',
  'command.dialog.monthlyUpkeep': 'Chi phí tháng: {amount} CR',
  'command.dialog.deficit': 'Thâm hụt tháng này: {amount} CR',
  'command.dialog.garrison': 'Đồn trú: {ready}/{cap}',
  'command.dialog.supply': 'Tiếp tế: {pct}%',
  'command.dialog.sectionSecurity': 'An ninh',
  'command.dialog.sectionClash': 'Giao tranh',
  'command.dialog.activeRaid': 'Đang bị tập kích từ {other} · hạn còn {duration}',
  'command.dialog.activeRaidNoDeadline': 'Đang bị tập kích từ {other}',
  'command.dialog.noClash': 'Không có giao tranh',
  'command.dialog.frontierTension':
    'Căng thẳng biên giới với {other}: {tension} (nguy cơ {chance}%)',
  'command.dialog.sectionManager': 'Trưởng căn cứ',
  'command.infoDialog.title': 'Thông tin căn cứ · {base}',
  'command.infoDialog.sectionOverview': 'Thông tin chung',
  'command.infoDialog.baseType': 'Loại',
  'command.infoDialog.level': 'Cấp',
  'command.infoDialog.faction': 'Phe',
  'command.infoDialog.population': 'Dân số: {pop}/{cap}',
  'command.infoDialog.siege':
    'Phòng thủ: Giáp {shield}/{maxShield} · HP {hp}/{maxHp}',
  'command.infoDialog.noIntel': 'Chưa có tình báo',
  'command.infoDialog.noStatus': 'Ổn định',
  'command.infoDialog.sectionIntel': 'Tình báo',
  'command.infoDialog.noManager': 'Không rõ',
  'command.infoDialog.statusContested': 'Giao tranh',
  'command.infoDialog.statusPirate': 'Cướp biển',
  'command.infoDialog.statusRaid': 'Tập kích',
  'command.infoDialog.notVisibleOnMap': 'Chưa thấy căn cứ này trên bản đồ',
  'worldNews.policy_applied': '{name} được áp dụng',
  'worldNews.policy_council':
    '{name} được áp dụng (hội đồng {votesFor}/{votesAgainst})',
  'worldNews.policy_commander': '{name} được áp dụng (chỉ huy)',
  'worldNews.policy_auto': '{name} được áp dụng',
  'worldNews.policy_cleared': 'Đã gỡ chính sách ô {slot}',
  'command.tab.policy': 'Chính sách',
  'command.policy.activeTitle': 'Chính sách đang áp dụng ({used}/{total})',
  'command.policy.groupPosture': 'Tư thế ({total} ô)',
  'command.policy.groupDomestic': 'Nội chính ({total} ô)',
  'command.policy.groupTag.posture': 'Tư thế',
  'command.policy.groupTag.domestic': 'Nội chính',
  'command.policy.downsideLabel': 'Đánh đổi',
  'command.policy.conflictWith': 'Xung khắc với {name}',
  'command.policy.cardTitle': 'Chính sách áp dụng {num}',
  'command.policy.modeAuto': 'Tự động',
  'command.policy.modeManual': 'Chỉ huy chọn',
  'command.policy.returnAuto': 'Trả về tự động',
  'command.policy.emptySlot': 'Trống',
  'command.policy.laterTag': 'Chưa hoạt động',
  'command.policy.catalogTitle': 'Chọn chính sách',
  'command.policy.catalogEmpty': 'Chưa có chính sách nào được cấu hình',
  'command.policy.currentlyApplied': 'Đang áp dụng',
  'command.policy.applyBtn': 'Áp dụng',
  'command.policy.replaceTitle': 'Thay chính sách nào?',
  'command.policy.replaceConfirmBtn': 'Xác nhận thay',
  'command.policy.replaceCancelBtn': 'Hủy',
  'command.policy.manualConfirmNote':
    'Chính sách này sẽ do chỉ huy chọn, không tự động đổi nữa',
  'command.policy.reason.switch_off': 'Tính năng chưa mở',
  'command.policy.reason.invalid_slot': 'Vị trí chính sách không hợp lệ',
  'command.policy.reason.invalid_policy': 'Chính sách không hợp lệ',
  'command.policy.reason.wrong_group': 'Chính sách không thuộc nhóm ô này',
  'command.policy.reason.conflict': 'Xung khắc với {name}',
  'command.policy.reason.duplicate_policy':
    'Chính sách này đang được áp dụng ở vị trí khác',
  'command.policy.councilTitle': 'Hội đồng ({count} trưởng căn cứ đang nhiệm)',
  'command.policy.proposalLine':
    'Đề xuất: {from} → {to} · {votesFor} thuận / {votesAgainst} chống · {remaining}',
  'command.policy.remainingTime': 'còn {duration}',
  'command.policy.remainingDue': 'đã đến hạn',
  'command.policy.expiryAuto':
    'Hết hạn mà chỉ huy không bấm: kết quả hội đồng được áp dụng',
  'command.policy.expiryDanger': 'Hết hạn: không làm gì',
  'command.policy.vetoBtn': 'Phủ quyết',
  'command.policy.supportBtn': 'Ủng hộ',
  'command.policy.noProposal': 'Chưa có đề xuất',
  'command.policy.nextProposal': 'Đề xuất tiếp theo: tháng {month}',
  'worldNews.enemy_leader_elected_profile':
    '{faction} bầu {leader}: sở trường {specialty}, không dùng {never}',
  'worldNews.enemy_leader_reelected':
    '{faction}: {title} {leader} tái đắc cử (Lòng dân {approval})',
  'worldNews.enemy_leader_replaced':
    '{faction}: {title} {oldLeader} bị thay bởi {newLeader}',
  'admin.worldGen.enemyFaction.title': 'Tên phe địch',
  'admin.worldGen.enemyFaction.desc':
    'Để trống để hệ thống chọn ngẫu nhiên theo seed (biệt danh "The Void" vẫn giữ nguyên)',
  'admin.worldGen.enemyFaction.random': 'Chọn ngẫu nhiên tên phe địch',
  'admin.worldGen.enemyCapital.random': 'Tên ngẫu nhiên',
  'admin.worldGen.enemyFaction.exEmpty':
    'Để trống: mỗi thế giới một tên, vd {name}',
  'admin.worldGen.enemyFaction.exCustom': 'Phe địch sẽ tên: {name}',
  'worldNews.enemy_manager_withdraw': 'Trưởng căn cứ địch {name} rút khỏi {sector}',
  'worldNews.manager_force_commit_defend':
    'Trưởng căn cứ {sector} chuyển sang ưu tiên phòng thủ',
  'command.tab.intel': 'Tình báo',
  'command.overview.vssLeaderTitle': 'Tổng chỉ huy {callsign}',
  'command.overview.vssLeaderSubtitle': 'Liên Minh VSS',
  'command.overview.vssApproval': 'Lòng dân {score} (chỉ để xem)',
  'command.overview.vssApprovalSimple': 'Lòng dân {score}',
  'command.overview.enemyLeaderUnknown': '???',
  'command.overview.enemyLeaderNamed': '{title} {name} · {faction}',
  'command.overview.enemyLeaderMetrics':
    'Lòng dân {approval} · Nhiệm kỳ {term}/{max} · còn {months} tháng',
  'command.overview.enemyFactionUnknown': 'Phe địch · ???',
  'command.intel.factionLabel': 'Phe địch',
  'command.intel.leaderSectionTitle': 'Lãnh đạo phe địch',
  'command.intel.historyTitle': 'Lịch sử Chấp chính',
  'command.intel.historyEmpty': 'Chưa có lịch sử nhiệm kỳ.',
  'command.intel.historyItem': '{name} · Nhiệm kỳ {range} · {reason}',
  'command.intel.reason.reelected': 'Tái đắc cử',
  'command.intel.reason.replaced': 'Bị thay',
  'command.intel.reason.max_terms': 'Hết giới hạn nhiệm kỳ',
  'command.intel.basesTitle': 'Căn cứ địch đã biết ({count})',
  'command.intel.basesEmpty': 'Chưa có căn cứ địch nào trong tầm tình báo.',
  'command.intel.scoutDays': 'Tình báo: còn {days} ngày',
  'command.intel.noManager': 'Chưa có trưởng căn cứ',
  'command.intel.levelBadge': 'Tình báo cấp {level}',
  'command.intel.baseSiegeLine':
    'Căn cứ: HP {hp}/{maxHp} · Khiên {shield}/{maxShield}',
  'command.intel.baseBuildingsLine': 'Công trình: {list}',
  'command.intel.baseBuildingsNone': 'Chưa có',
  'command.intel.baseGarrisonLine': 'Đồn trú: {count} tàu',
  'command.intel.baseGarrisonLineOne': 'Đồn trú: 1 tàu',
  'command.intel.baseSecurityLine': 'Yên ổn: {emoji} {label} ({score})',
  'command.intel.treasuryBand.abundant': 'Dồi dào',
  'command.intel.treasuryBand.steady': 'Ổn định',
  'command.intel.treasuryBand.depleted': 'Cạn kiệt',
  'command.intel.treasuryUnknown': 'Ngân khố: ???',
  'command.intel.treasuryBandLine': 'Ngân khố: {band}',
  'command.intel.treasuryExactLine': 'Ngân khố: {cr} CR',
  'command.intel.treasuryExactWithDeltaLine':
    'Ngân khố: {cr} CR · tháng trước {net}',
  'command.intel.merchant.title': 'Thương nhân tình báo',
  'command.intel.merchant.presentHeader':
    'Thương nhân tình báo · còn {worldLeft} ({realPart})',
  'command.intel.merchant.realApprox': '≈ {time} thật',
  'command.intel.merchant.clockPaused': 'đồng hồ đang dừng',
  'command.intel.merchant.payerLabel': 'Nguồn chi trả',
  'command.intel.merchant.payerNation': 'Quỹ quốc gia · {cr} CR · {wp} WP',
  'command.intel.merchant.payerCommander': 'Ví chỉ huy · {cr} CR · {wp} WP',
  'command.intel.merchant.itemBaseVisible': 'Tin cấp {level} · {name}',
  'command.intel.merchant.itemBaseHops':
    'Tin cấp {level} · căn cứ địch cách {hops} tuyến',
  'command.intel.merchant.itemBaseUnknown': 'Tin cấp {level} · căn cứ địch',
  'command.intel.merchant.itemLeader': 'Tin Chấp chính (lãnh đạo địch)',
  'command.intel.merchant.itemDuration': 'lộ {days} ngày',
  'command.intel.merchant.itemPrice': '{cr} CR + {wp} WP',
  'command.intel.merchant.buyBtn': 'Mua',
  'command.intel.merchant.soldBadge': 'Đã bán',
  'command.intel.merchant.shortCr': 'Thiếu {amount} CR',
  'command.intel.merchant.shortWp': 'Thiếu {amount} WP',
  'command.intel.merchant.boughtBase':
    'Đã lộ {name} (cấp {level}, {days} ngày)',
  'command.intel.merchant.boughtLeader': 'Đã lộ lãnh đạo địch ({days} ngày)',
  'command.intel.merchant.errGone': 'Thương nhân đã rời đi.',
  'command.intel.merchant.errNotFound': 'Tin tình báo này không còn.',
  'command.intel.merchant.errSold': 'Tin này đã bán.',
  'command.intel.merchant.errShort': 'Không đủ tài nguyên.',
  'command.intel.merchant.eventUpgrade': '{name}: +{pct}% lên tin cấp cao',
  'command.intel.merchant.eventExtraRange': '{name}: +1~{max} tin',
  'command.intel.merchant.eventExtraExact': '{name}: {signed} tin',
  'command.intel.merchant.absentWait': 'Có thể xuất hiện sau ~{days} ngày',
  'command.intel.merchant.absentAnytime': 'Có thể xuất hiện bất cứ lúc nào',
  'command.intel.merchant.summonBtn':
    'Triệu tập thương nhân khẩn cấp (miễn phí)',
  'command.intel.merchant.summonCooldown':
    'Triệu tập lại sau {worldLeft} ({realPart})',
  'command.overview.merchantLine':
    'Thương nhân tình báo đang ở · còn {worldLeft}',
  'command.overview.merchantViewCta': 'Xem',
  'map.briefing.managerLine': 'Trưởng căn cứ: {text}',
  'map.briefing.managerDeputy': 'Quyền quản lý',
  'map.briefing.managerUnknown': '???',
  'map.briefing.managerNone': 'Chưa có trưởng căn cứ',
  // NAT-10b Admin Nation Part 2
  'admin.nationSection.inboxAuto.title': 'Trợ cấp tự động & Hộp thư',
  'admin.nationSection.inboxAuto.desc':
    'Giới hạn tự duyệt trợ cấp, phần giữ quỹ, hạn hộp thư và độ dài lịch sử.',
  'admin.nationSection.inboxRisk.title': 'Mức rủi ro hộp thư',
  'admin.nationSection.inboxRisk.desc':
    'Chọn mức An toàn / Trung bình / Nguy hiểm cho 12 hành động trong hộp thư.',
  'admin.nationSection.withdraw.title': 'Rút quỹ & sổ cái',
  'admin.nationSection.withdraw.desc':
    'Hạn mức rút từ quỹ quốc gia về ví chỉ huy mỗi tháng và kích thước sổ cái.',
  'admin.nationSection.policies.title': 'Chính sách quốc gia',
  'admin.nationSection.policies.desc':
    'Số ô chính sách tối đa và danh sách chính sách cùng hiệu lực áp dụng.',
  'admin.nationSection.council.title': 'Hội đồng',
  'admin.nationSection.council.desc':
    'Chu kỳ đề xuất, thời gian bỏ phiếu và chính sách mỗi lĩnh vực ưa thích.',
  'admin.nationSection.enemyFaction.title': 'Phe địch — Tên & nhiệm kỳ',
  'admin.nationSection.enemyFaction.desc':
    'Kho tên phe địch, biệt danh, giới hạn nhiệm kỳ và trọng số Lòng dân.',
  'admin.nationSection.enemyDoctrines.title': 'Học thuyết lãnh đạo phe địch',
  'admin.nationSection.enemyDoctrines.desc':
    'Hiệu lực áp dụng lên căn cứ phe địch khi từng lãnh đạo cầm quyền.',
  'admin.nationSection.enemyIntel.title': 'Tình báo theo cấp',
  'admin.nationSection.enemyIntel.desc':
    'Chọn những gì tình báo cấp 1, 2, 3 nhìn thấy về căn cứ, trưởng, lãnh đạo và túi vật tư địch.',

  'admin.nation.inboxAuto.bannerEx':
    'Quỹ 100.000: tự duyệt tới {autoMax}, luôn giữ {reserve}',
  'admin.nation.inboxAuto.autoMaxPct': 'Tự duyệt tối đa (% quỹ)',
  'admin.nation.inboxAuto.autoMaxPctEx':
    '{pct}% quỹ → quỹ 100.000 tự duyệt tới {amount} CR',
  'admin.nation.inboxAuto.reservePct': 'Luôn giữ lại quỹ (%)',
  'admin.nation.inboxAuto.reservePctEx':
    'Giữ {pct}% → quỹ 100.000 luôn giữ {amount} CR',
  'admin.nation.inboxAuto.deadlineSubsidy': 'Hạn hộp thư: xin trợ cấp (ngày)',
  'admin.nation.inboxAuto.deadlineCouncil': 'Hạn hộp thư: đề xuất hội đồng (ngày)',
  'admin.nation.inboxAuto.deadlineEx':
    '{days} ngày thế giới trước khi yêu cầu hết hạn',
  'admin.nation.inboxAuto.historySize': 'Số dòng lịch sử hộp thư',
  'admin.nation.inboxAuto.historySizeEx':
    'Giữ tối đa {n} yêu cầu đã xử lý gần nhất',

  'admin.nation.inboxRisk.ruleLine':
    'An toàn/Trung bình: hết hạn thì hội đồng tự quyết · Nguy hiểm: hết hạn thì không làm gì',
  'admin.nation.inboxRisk.colAction': 'Hành động',
  'admin.nation.inboxRisk.colLevel': 'Mức rủi ro',
  'admin.nation.inboxRisk.colExpiry': 'Khi hết hạn',
  'admin.nation.inboxRisk.safe': 'An toàn',
  'admin.nation.inboxRisk.medium': 'Trung bình',
  'admin.nation.inboxRisk.danger': 'Nguy hiểm',
  'admin.nation.inboxRisk.expiryCouncil': 'Hội đồng tự quyết',
  'admin.nation.inboxRisk.expiryNothing': 'Không làm gì',
  'admin.nation.inboxRisk.action.subsidy_over_cap': 'Trợ cấp vượt trần tự động',
  'admin.nation.inboxRisk.action.evacuate_base': 'Sơ tán dân căn cứ',
  'admin.nation.inboxRisk.action.refugee_relocation': 'Điều chuyển người tị nạn',
  'admin.nation.inboxRisk.action.counter_offensive': 'Phản công biên giới',
  'admin.nation.inboxRisk.action.tax_change': 'Đổi thuế suất căn cứ',
  'admin.nation.inboxRisk.action.transfer_over_cap': 'Chuyển quỹ vượt hạn mức',
  'admin.nation.inboxRisk.action.council_policy': 'Đề xuất chính sách hội đồng',
  'admin.nation.inboxRisk.action.general_offensive': 'Tổng tiến công phe địch',
  'admin.nation.inboxRisk.action.abandon_base': 'Bỏ căn cứ không giữ',
  'admin.nation.inboxRisk.action.national_policy_change': 'Đổi chính sách quốc gia khẩn',
  'admin.nation.inboxRisk.action.peace_truce': 'Đình chiến tạm thời',
  'admin.nation.inboxRisk.action.spend_over_half_fund': 'Chi vượt 50% quỹ quốc gia',

  'admin.nation.withdraw.bannerEx':
    'Quỹ 500.000 x {pct}% = {monthly}/tháng, trần {cap}',
  'admin.nation.withdraw.pctPerMonth': 'Rút tối đa mỗi tháng (% quỹ)',
  'admin.nation.withdraw.pctPerMonthEx':
    'Quỹ 500.000 x {pct}% = {monthly} CR/tháng (nếu dưới trần)',
  'admin.nation.withdraw.capPerMonth': 'Trần rút tối đa mỗi tháng (CR)',
  'admin.nation.withdraw.capPerMonthEx':
    'Dù quỹ lớn cũng không rút quá {cap} CR/tháng',
  'admin.nation.withdraw.ledgerSize': 'Số dòng sổ cái lưu giữ',
  'admin.nation.withdraw.ledgerSizeEx':
    'Hiển thị tối đa {n} giao dịch quỹ gần nhất',

  'admin.nation.policies.slots': 'Số ô chính sách tối đa',
  'admin.nation.policies.slotsEx': '{slots} = tối đa {slots} chính sách chạy cùng lúc',
  'admin.nation.policies.postureSlots': 'Số ô Tư thế',
  'admin.nation.policies.postureSlotsEx': '{slots} = tối đa {slots} chính sách Tư thế chạy cùng lúc',
  'admin.nation.policies.domesticSlots': 'Số ô Nội chính',
  'admin.nation.policies.domesticSlotsEx': '{slots} = tối đa {slots} chính sách Nội chính chạy cùng lúc',
  'admin.nation.policies.autoOffensiveAvgPct': 'Ngưỡng tự chọn Tổng tiến công (%)',
  'admin.nation.policies.autoOffensiveAvgPctEx':
    'Tự chọn Tổng tiến công khi căn cứ địch liền kề có TB HP+Khiên < {pct}%',
  'admin.nation.policies.groupLabel': 'Nhóm',
  'admin.nation.policies.groupPosture': 'Tư thế',
  'admin.nation.policies.groupDomestic': 'Nội chính',
  'admin.nation.policies.downsideViLabel': 'Mặt trái (VI)',
  'admin.nation.policies.downsideEnLabel': 'Mặt trái (EN)',
  'admin.nation.policies.conflictsLabel': 'Xung khắc với',
  'admin.nation.policies.colName': 'Tên (VI / EN)',
  'admin.nation.policies.colEffects': 'Hiệu lực',
  'admin.nation.policies.colActions': 'Xoá',
  'admin.nation.policies.nameViLabel': 'Tên tiếng Việt',
  'admin.nation.policies.nameEnLabel': 'Tên tiếng Anh',
  'admin.nation.policies.emptyEffects': 'Chưa có hiệu lực nào',
  'admin.nation.policies.addPolicyBtn': '+ Thêm chính sách',
  'admin.nation.policies.deletePolicyLabel': 'Xoá chính sách',
  'admin.nation.policies.newPolicyVi': 'Chính sách mới {n}',
  'admin.nation.policies.newPolicyEn': 'New policy {n}',
  'admin.nation.enemyProfiles.title': 'Hồ sơ chính sách lãnh đạo địch',
  'admin.nation.enemyProfiles.desc':
    'Quy định chính sách sở trường (nhân hệ số), không dùng và hệ số sở trường cho từng lãnh đạo phe địch.',
  'admin.nation.enemyProfiles.specialty': 'Sở trường',
  'admin.nation.enemyProfiles.never': 'Không dùng',
  'admin.nation.enemyProfiles.multPct': 'Hệ số sở trường (%)',
  'admin.nation.enemyProfiles.multPctEx':
    '{pct}% = hiệu ứng chính sách sở trường nhân x{mult}',

  'admin.nation.council.proposeEveryMonths': 'Chu kỳ đề xuất (tháng)',
  'admin.nation.council.proposeEveryMonthsEx':
    '{months} = cứ {months} tháng hội đồng đề xuất 1 lần',
  'admin.nation.council.voteDays': 'Thời hạn bỏ phiếu (ngày)',
  'admin.nation.council.voteDaysEx':
    '{days} = đề xuất chờ {days} ngày thế giới trước khi chốt',
  'admin.nation.council.likesTitle': 'Chính sách mỗi lĩnh vực ưa thích',
  'admin.nation.council.domainCol': 'Lĩnh vực',

  'admin.nation.enemy.namePoolTitle': 'Kho tên phe địch ({count})',
  'admin.nation.enemy.namePoolPlaceholder': 'Nhập tên phe địch mới…',
  'admin.nation.enemy.addNameBtn': '+ Thêm tên',
  'admin.nation.enemy.removeNameLabel': 'Xoá tên',
  'admin.nation.enemy.minOneNameNote': 'Phải giữ ít nhất 1 tên trong kho tên.',
  'admin.nation.enemy.voidNickname': 'Biệt danh mặc định (khi chưa lộ tên)',
  'admin.nation.enemy.termMonths': 'Độ dài mỗi nhiệm kỳ (tháng)',
  'admin.nation.enemy.termMonthsEx': '{months} = mỗi nhiệm kỳ dài {months} tháng',
  'admin.nation.enemy.maxTerms': 'Số nhiệm kỳ tối đa',
  'admin.nation.enemy.maxTermsEx':
    '{terms} = tối đa {terms} nhiệm kỳ liên tiếp rồi đổi người',
  'admin.nation.enemy.approvalThreshold': 'Ngưỡng Lòng dân tái đắc cử',
  'admin.nation.enemy.approvalThresholdEx':
    'Lòng dân ≥ {threshold}: tái đắc cử · < {threshold}: bị thay',
  'admin.nation.enemy.weightsTitle': 'Trọng số Lòng dân phe địch (tổng phải = 100%)',
  'admin.nation.enemy.weightCalm': 'Yên ổn (%)',
  'admin.nation.enemy.weightCalmEx': 'Yên ổn chiếm {pct}% điểm Lòng dân',
  'admin.nation.enemy.weightWar': 'Chiến sự (%)',
  'admin.nation.enemy.weightWarEx': 'Chiến sự chiếm {pct}% điểm Lòng dân',
  'admin.nation.enemy.weightFund': 'Quỹ địch (%)',
  'admin.nation.enemy.weightFundEx': 'Quỹ địch chiếm {pct}% điểm Lòng dân',
  'admin.nation.enemy.weightsLiveEx':
    'Yên ổn 70 x {calm}% + chiến sự 40 x {war}% + quỹ 80 x {fund}% = {score} {op} {threshold}: {result}',
  'admin.nation.enemy.resultReelect': 'tái đắc cử',
  'admin.nation.enemy.resultReplace': 'bị thay',
  'admin.nation.enemy.weightsSumError':
    'Tổng 3 trọng số phải bằng 100% (hiện tại {sum}%) — không thể lưu',
  'admin.nation.enemy.fundHealthyAmount': 'Mức quỹ khỏe phe địch (CR)',
  'admin.nation.enemy.fundHealthyAmountEx':
    'Quỹ đạt {amount} CR = điểm quỹ tối đa 100',
  'admin.nation.enemy.saveBtn': 'Lưu',
  'admin.nation.enemy.savedFlash': 'Đã lưu cấu hình phe địch',

  'admin.nation.enemyDoctrines.colLeader': 'Lãnh đạo & học thuyết',
  'admin.nation.enemyDoctrines.colEffects': 'Hiệu lực học thuyết',
  'admin.nation.enemyDoctrines.empty': 'Chưa có hiệu lực học thuyết',

  'admin.nation.enemyIntel.levelLabel': 'Cấp {level}',
  'admin.nation.enemyIntel.enableLabel': 'Bật',
  'admin.nation.enemyIntel.removeBtn': 'Xóa',
  'admin.nation.enemyIntel.addPlaceholder': '+ Thêm mục',
  'admin.nation.enemyIntel.resetBtn': 'Khôi phục mặc định',
  'admin.nation.enemyIntel.rowDisabledEx':
    'Đang tắt → không hiện ở bất kỳ cấp tình báo nào',
  'admin.nation.enemyIntel.emptyRows':
    'Chưa có mục nào trong bảng. Chọn "+ Thêm mục" hoặc "Khôi phục mặc định".',
  'admin.nation.enemyIntel.summaryLine':
    'Cấp 1 thấy: {lv1} · Cấp 2 thêm: {lv2} · Cấp 3 thêm: {lv3}',
  'admin.nation.enemyIntel.summaryNone': 'không có',
  'admin.nation.enemyIntel.feature.mgrName.name': 'Tên trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrName.short': 'tên trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrName.hint':
    'Hiện họ tên và mã trưởng căn cứ phe địch thay vì nhãn ẩn.',
  'admin.nation.enemyIntel.feature.mgrName.ex':
    'Tình báo cấp {level}+: thấy tên thật trưởng căn cứ địch',
  'admin.nation.enemyIntel.feature.mgrPortrait.name': 'Ảnh trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrPortrait.short': 'ảnh trưởng',
  'admin.nation.enemyIntel.feature.mgrPortrait.hint':
    'Hiện chân dung trưởng căn cứ phe địch khi mở khóa.',
  'admin.nation.enemyIntel.feature.mgrPortrait.ex':
    'Tình báo cấp {level}+: hiện ảnh chân dung trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrEffects.name': 'Hiệu lực trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrEffects.short': 'hiệu lực trưởng',
  'admin.nation.enemyIntel.feature.mgrEffects.hint':
    'Hiện danh sách hiệu lực điều hành mà trưởng căn cứ địch mang lại.',
  'admin.nation.enemyIntel.feature.mgrEffects.ex':
    'Tình báo cấp {level}+: thấy hiệu lực trưởng căn cứ (VD: +10% thu nhập)',
  'admin.nation.enemyIntel.feature.mgrStats.name': 'Chỉ số',
  'admin.nation.enemyIntel.feature.mgrStats.short': 'chỉ số',
  'admin.nation.enemyIntel.feature.mgrStats.hint':
    'Hiện các chỉ số năng lực chi tiết của trưởng căn cứ phe địch.',
  'admin.nation.enemyIntel.feature.mgrStats.ex':
    'Tình báo cấp {level}+: thấy chỉ số chi tiết của trưởng căn cứ',
  'admin.nation.enemyIntel.feature.mgrOrigin.name': 'Xuất thân',
  'admin.nation.enemyIntel.feature.mgrOrigin.short': 'xuất thân',
  'admin.nation.enemyIntel.feature.mgrOrigin.hint':
    'Hiện tiểu sử xuất thân của trưởng căn cứ hoặc lãnh đạo phe địch.',
  'admin.nation.enemyIntel.feature.mgrOrigin.ex':
    'Tình báo cấp {level}+: thấy tiểu sử xuất thân nhân vật phe địch',
  'admin.nation.enemyIntel.feature.mgrQuote.name': 'Lời thoại',
  'admin.nation.enemyIntel.feature.mgrQuote.short': 'lời thoại',
  'admin.nation.enemyIntel.feature.mgrQuote.hint':
    'Hiện câu thoại đặc trưng của trưởng căn cứ hoặc lãnh đạo phe địch.',
  'admin.nation.enemyIntel.feature.mgrQuote.ex':
    'Tình báo cấp {level}+: thấy lời thoại đặc trưng nhân vật địch',
  'admin.nation.enemyIntel.feature.leaderDoctrine.name': 'Học thuyết lãnh đạo',
  'admin.nation.enemyIntel.feature.leaderDoctrine.short': 'học thuyết lãnh đạo',
  'admin.nation.enemyIntel.feature.leaderDoctrine.hint':
    'Hiện tên học thuyết và hiệu lực của lãnh đạo phe địch đang cầm quyền.',
  'admin.nation.enemyIntel.feature.leaderDoctrine.ex':
    'Tình báo cấp {level}+: thấy học thuyết lãnh đạo địch trên bản đồ và tab Tình báo',
  'admin.nation.enemyIntel.feature.leaderApproval.name': 'Lòng dân + nhiệm kỳ',
  'admin.nation.enemyIntel.feature.leaderApproval.short': 'lòng dân + nhiệm kỳ',
  'admin.nation.enemyIntel.feature.leaderApproval.hint':
    'Hiện chỉ số Lòng dân và số tháng nhiệm kỳ còn lại của lãnh đạo địch.',
  'admin.nation.enemyIntel.feature.leaderApproval.ex':
    'Tình báo cấp {level}+: thấy Lòng dân (%) và số tháng nhiệm kỳ còn lại',
  'admin.nation.enemyIntel.feature.bagRecovery.name':
    'Túi vật tư: hồi máu/giáp/SP + Khác',
  'admin.nation.enemyIntel.feature.bagRecovery.short': 'túi vật tư (nhóm)',
  'admin.nation.enemyIntel.feature.bagRecovery.hint':
    'Hiện tổng số vật tư địch theo nhóm Hồi máu / Giáp / SP / Khác trước trận.',
  'admin.nation.enemyIntel.feature.bagRecovery.ex':
    'Tình báo cấp {level}+: thấy "Túi vật tư địch: Hồi máu 2 · Giáp 1 · Khác 1"',
  'admin.nation.enemyIntel.feature.bagFull.name': 'Túi vật tư đầy đủ',
  'admin.nation.enemyIntel.feature.bagFull.short': 'túi vật tư đầy đủ',
  'admin.nation.enemyIntel.feature.bagFull.hint':
    'Hiện chi tiết từng loại và cấp vật tư địch mang vào trận.',
  'admin.nation.enemyIntel.feature.bagFull.ex':
    'Tình báo cấp {level}+: thấy chi tiết từng vật tư theo loại và bậc (T1, T2…)',
  'admin.nation.enemyIntel.feature.baseSiege.name': 'HP + khiên căn cứ',
  'admin.nation.enemyIntel.feature.baseSiege.short': 'HP/khiên',
  'admin.nation.enemyIntel.feature.baseSiege.hint':
    'Hiện lượng HP và Khiên siege hiện tại/tối đa của căn cứ địch.',
  'admin.nation.enemyIntel.feature.baseSiege.ex':
    'Tình báo cấp {level}+: thấy "Căn cứ: HP 1.200/2.000 · Khiên 300/800"',
  'admin.nation.enemyIntel.feature.baseBuildings.name': 'Công trình đã xây',
  'admin.nation.enemyIntel.feature.baseBuildings.short': 'công trình',
  'admin.nation.enemyIntel.feature.baseBuildings.hint':
    'Hiện danh sách tối đa 4 công trình đã xây tại căn cứ địch.',
  'admin.nation.enemyIntel.feature.baseBuildings.ex':
    'Tình báo cấp {level}+: thấy "Công trình: Khu dân cư, Bến tàu…"',
  'admin.nation.enemyIntel.feature.baseGarrison.name': 'Đồn trú (tàu hạm đội)',
  'admin.nation.enemyIntel.feature.baseGarrison.short': 'đồn trú',
  'admin.nation.enemyIntel.feature.baseGarrison.hint':
    'Hiện tổng số tàu đồn trú đang bảo vệ căn cứ phe địch.',
  'admin.nation.enemyIntel.feature.baseGarrison.ex':
    'Tình báo cấp {level}+: thấy "Đồn trú: 6 tàu"',
  'admin.nation.enemyIntel.feature.baseSecurity.name': 'Mức yên ổn',
  'admin.nation.enemyIntel.feature.baseSecurity.short': 'yên ổn',
  'admin.nation.enemyIntel.feature.baseSecurity.hint':
    'Hiện trạng thái và điểm yên ổn của căn cứ phe địch.',
  'admin.nation.enemyIntel.feature.baseSecurity.ex':
    'Tình báo cấp {level}+: thấy "Yên ổn: 🟢 Ổn định (28)"',

  // BATTLE-FUND-d Admin Nation Battle Fund
  'admin.nationSection.battleFund.title': 'Thưởng trận về căn cứ',
  'admin.nationSection.battleFund.desc':
    'Tỉ lệ CR/WP theo loại trận, thuế quốc gia và trần tháng cho mỗi căn cứ',
  'admin.nation.battleFund.kindCol': 'Loại trận',
  'admin.nation.battleFund.crMinCol': 'CR từ (%)',
  'admin.nation.battleFund.crMaxCol': 'CR đến (%)',
  'admin.nation.battleFund.wpMinCol': 'WP từ (%)',
  'admin.nation.battleFund.wpMaxCol': 'WP đến (%)',
  'admin.nation.battleFund.kind.assault': 'Tấn công',
  'admin.nation.battleFund.kind.defend': 'Phòng thủ',
  'admin.nation.battleFund.kind.patrol': 'Tuần tra',
  'admin.nation.battleFund.kind.mission': 'Nhiệm vụ',
  'admin.nation.battleFund.kind.event': 'Sự kiện',
  'admin.nation.battleFund.fixedHint': 'Cố định: nhập hai số bằng nhau',
  'admin.nation.battleFund.taxCrPct': 'Thuế CR quốc gia (%)',
  'admin.nation.battleFund.taxWpPct': 'Thuế WP quốc gia (%)',
  'admin.nation.battleFund.taxEx':
    'Mẫu 5.520 CR + 144 WP (100%): quốc gia {taxCr} CR + {taxWp} WP, căn cứ giữ {baseCr} CR + {baseWp} WP',
  'admin.nation.battleFund.capCrPerBaseMonth': 'Trần CR/căn cứ/tháng',
  'admin.nation.battleFund.capWpPerBaseMonth': 'Trần WP/căn cứ/tháng',
  'admin.nation.battleFund.capHint': '0 = không giới hạn',
  'admin.nation.battleFund.capEx':
    'Trần tháng mỗi căn cứ: CR {crLimit} · WP {wpLimit}',
  'admin.nation.battleFund.capUnlimited': 'không giới hạn',
  'admin.nation.battleFund.sampleHeader':
    'Ví dụ trận mẫu (6 địch Lv.20, thưởng x2 = 5.520 CR + 144 WP):',
  'admin.nation.battleFund.sampleFixed':
    '{kind} {min}~{max}% → căn cứ {baseCr} CR + {baseWp} WP, quốc gia {taxCr} CR + {taxWp} WP',
  'admin.nation.battleFund.sampleRange':
    '{kind} {crMin}~{crMax}% → căn cứ {baseCrMin} ~ {baseCrMax} CR · {wpMin}~{wpMax}% WP → {baseWpMin} ~ {baseWpMax} WP',
  'admin.nation.battleFund.softCapNote':
    'Mức tối đa tính thưởng theo số địch (mặc định 50) chỉnh ở Quy mô trận',
  'admin.nation.battleFund.gotoBattleSizeBtn': 'Mở Quy mô trận',
  'admin.nation.battleFund.baseWpMonthlyMult': 'Hệ số WP hàng tháng của căn cứ',
  'admin.nation.battleFund.baseWpHint': '0 = tắt nguồn WP tháng cho căn cứ',
  'admin.nation.battleFund.baseWpEx':
    'Căn cứ nhỏ nhận 12 WP/tháng x{mult} = {totalWp} WP: căn cứ {baseWp}, quốc gia {taxWp}',

  // BATTLE-FUND-d Admin Nation WP Exchange
  'admin.nationSection.wpExchange.title': 'Đổi WP → CR',
  'admin.nationSection.wpExchange.desc':
    'Tỉ giá 1 WP → CR, hạn mức căn cứ thường/Thủ đô, tổng tỉ lệ trần và tự bù lương đồn trú',
  'admin.nation.wpExchange.rateCrPerWp': 'Tỉ giá (CR cho mỗi 1 WP)',
  'admin.nation.wpExchange.rateEx': '100 WP → {cr} CR',
  'admin.nation.wpExchange.baseTypeCol': 'Loại căn cứ',
  'admin.nation.wpExchange.baseCol': 'Gốc',
  'admin.nation.wpExchange.perLevelCol': 'Mỗi cấp',
  'admin.nation.wpExchange.perTierCol': 'Mỗi bậc',
  'admin.nation.wpExchange.rowNormal': 'Căn cứ thường',
  'admin.nation.wpExchange.rowCapital': 'Thủ đô',
  'admin.nation.wpExchange.normalEx':
    'Căn cứ cấp 2 bậc Tiền đồn: {base} + 2x{perLevel} + 1x{perTier} = {wp} WP/tháng = {cr} CR',
  'admin.nation.wpExchange.capitalEx':
    'Thủ đô cấp 3 bậc 5: {base} + 3x{perLevel} + 5x{perTier} = {wp} WP/tháng = {cr} CR',
  'admin.nation.wpExchange.totalCapRatio': 'Tổng tỉ lệ trần',
  'admin.nation.wpExchange.totalCapRatioEx':
    'Hạn mức hiện tại: {rawCap} WP x {ratio} = {scaledCap} WP',

  // BASE-AID-1 Admin Nation Base Aid
  'admin.nationSection.baseAid.title': 'Cứu viện căn cứ',
  'admin.nationSection.baseAid.desc':
    'Giới hạn % quỹ quốc gia (CR & WP) gửi hỗ trợ khẩn cấp mỗi lần cho một căn cứ',
  'admin.nation.baseAid.maxPctOfFund':
    'Tối đa mỗi lần gửi (% quỹ quốc gia hiện có)',
  'admin.nation.baseAid.maxPctEx':
    'Quỹ quốc gia 200.000 CR và 1.000 WP: mỗi lần gửi tối đa {maxCr} CR và {maxWp} WP',
  'admin.nation.wpExchange.autoCoverDeficit':
    'Căn cứ tự đổi WP để trả lương đồn trú',
  'admin.nation.wpExchange.autoCoverHint': 'Không bị hạn mức chặn',

  // NATION-INIT-1 Admin Nation Init & Starter Grant Faction Funds
  'admin.nationSection.init.title': 'Vốn khởi đầu & ngân sách trung ương',
  'admin.nationSection.init.desc':
    'Quỹ khởi đầu của quốc gia, quỹ ban đầu từng bậc căn cứ khi tạo/đặt lại thế giới và ngân sách trung ương hằng tháng từ thủ đô',
  'admin.nation.init.enabled': 'Bật vốn khởi đầu cho thế giới mới',
  'admin.nation.init.enabledHint':
    'Chỉ áp dụng khi tạo thế giới mới hoặc đặt lại thế giới; không thay đổi bản lưu cũ.',
  'admin.nation.init.nationCr': 'Quỹ CR khởi đầu quốc gia',
  'admin.nation.init.nationWp': 'Quỹ WP khởi đầu quốc gia',
  'admin.nation.init.nationCrEx':
    'Thế giới mới: quỹ quốc gia phe ta bắt đầu {cr} CR (phe địch cũng khởi đầu {cr} CR)',
  'admin.nation.init.nationWpEx':
    'Thế giới mới: quỹ WP quốc gia phe ta bắt đầu {wp} WP (phe địch cũng khởi đầu {wp} WP)',
  'admin.nation.init.baseSeedTitle': 'Vốn khởi đầu mỗi căn cứ theo bậc (CR)',
  'admin.nation.init.tierLabel': 'Bậc {tier} — {name}',
  'admin.nation.init.tierSeedEx':
    'Thế giới mới: {name} bắt đầu với quỹ căn cứ {cr} CR',
  'admin.nation.init.summaryEx':
    'Thế giới mới: quỹ quốc gia {nationCr} CR + {nationWp} WP, {tier1Name} bắt đầu {tier1Cr} CR',
  'admin.nation.init.centralTitle': 'Ngân sách trung ương hằng tháng',
  'admin.nation.init.centralEnabled': 'Bật ngân sách trung ương hằng tháng',
  'admin.nation.init.centralEnabledHint':
    'Cộng 1 lần mỗi tháng khi phe ta còn giữ thủ đô (áp dụng cho cả bản lưu cũ).',
  'admin.nation.init.centralCr': 'Ngân sách trung ương mỗi tháng (CR)',
  'admin.nation.init.centralWp': 'Ngân sách trung ương mỗi tháng (WP)',
  'admin.nation.init.centralCrEx':
    'Mỗi tháng khi phe ta còn thủ đô: cộng +{cr} CR vào quỹ quốc gia (sổ cái: Ngân sách trung ương)',
  'admin.nation.init.centralWpEx':
    'Mỗi tháng khi phe ta còn thủ đô: cộng +{wp} WP vào quỹ WP quốc gia (sổ cái: Ngân sách trung ương)',
  'admin.hint.nation-init.nationCr':
    'Số CR cấp cho quỹ quốc gia của phe ta và phe địch ngay khi bắt đầu thế giới mới.',
  'admin.hint.nation-init.nationWp':
    'Số WP cấp cho quỹ WP quốc gia của phe ta và phe địch ngay khi bắt đầu thế giới mới.',
  'admin.hint.nation-init.baseSeed':
    'Số CR khởi đầu nạp sẵn vào quỹ mỗi căn cứ (cả hai phe) theo bậc khi thế giới mới khởi tạo.',
  'admin.hint.nation-init.centralCr':
    'Số CR thủ đô rót về quỹ quốc gia phe ta mỗi tháng một lần.',
  'admin.hint.nation-init.centralWp':
    'Số WP thủ đô rót về quỹ WP quốc gia phe ta mỗi tháng một lần.',
  'admin.starterSection.grantFunds.title': 'Cấp vốn cho phe',
  'admin.starterSection.grantFunds.desc':
    'Cộng trực tiếp CR và/hoặc WP vào quỹ của Liên Minh VSS hoặc Phe địch để thử nghiệm',
  'admin.starterGrant.factionLabel': 'Phe nhận vốn',
  'admin.starterGrant.factionVss': 'Liên Minh VSS',
  'admin.starterGrant.factionEnemy': 'Phe địch',
  'admin.starterGrant.currentFunds': 'Quỹ hiện tại: {cr} CR · {wp} WP',
  'admin.starterGrant.noEnemyYet': 'Chưa có dữ liệu phe địch trong thế giới hiện tại.',
  'admin.starterGrant.crLabel': 'Số CR cấp thêm',
  'admin.starterGrant.wpLabel': 'Số WP cấp thêm',
  'admin.starterGrant.crEx': 'Nhấn Cấp sẽ cộng +{cr} CR cho {faction}',
  'admin.starterGrant.wpEx': 'Nhấn Cấp sẽ cộng +{wp} WP cho {faction}',
  'admin.starterGrant.btn': 'Cấp',
  'admin.starterGrant.resultBoth': 'Đã cấp {cr} CR + {wp} WP cho {faction}',
  'admin.starterGrant.resultCrOnly': 'Đã cấp {cr} CR cho {faction}',
  'admin.starterGrant.resultWpOnly': 'Đã cấp {wp} WP cho {faction}',
  'admin.starterGrant.errInvalid': 'Nhập ít nhất 1 CR hoặc 1 WP để cấp.',
  'admin.starterGrant.errNoEnemy':
    'Không thể cấp: chưa có dữ liệu phe địch trong bản lưu hiện tại.',
  'admin.hint.starter-grant-funds.faction':
    'Chọn phe nhận vốn: Liên Minh VSS sẽ ghi sổ cái "Admin cấp"; Phe địch cộng trực tiếp vào quỹ địch.',
  'admin.hint.starter-grant-funds.cr':
    'Số CR cộng thêm ngay lập tức (0 đến 999.999.999).',
  'admin.hint.starter-grant-funds.wp':
    'Số WP cộng thêm ngay lập tức (0 đến 999.999.999).',

  // ADMIN-DESC-1 Admin Nation Field Hints & Live Examples
  'admin.hint.nation-switches.managers':
    'Bật hệ thống trưởng căn cứ VSS bổ nhiệm vào căn cứ đồng minh và kích hoạt hiệu lực.',
  'admin.hint.nation-switches.hr':
    'Bật tuyển ứng viên mới hằng tháng, trả lương dự bị và điều chuyển giữa các căn cứ.',
  'admin.hint.nation-switches.subsidyInbox':
    'Bật hộp thư sự vụ để chỉ huy duyệt trợ cấp vượt trần hoặc đề xuất khẩn.',
  'admin.hint.nation-switches.withdraw':
    'Cho phép rút CR từ Quỹ quốc gia về ví cá nhân của chỉ huy theo hạn mức tháng.',
  'admin.hint.nation-switches.policies':
    'Bật các ô chính sách toàn quốc áp dụng hiệu lực lên toàn bộ căn cứ đồng minh.',
  'admin.hint.nation-switches.council':
    'Bật hội đồng định kỳ đề xuất và bỏ phiếu chính sách quốc gia.',
  'admin.hint.nation-switches.enemyLeaders':
    'Bật lãnh đạo phe địch theo nhiệm kỳ, Lòng dân và học thuyết áp lên căn cứ địch.',
  'admin.hint.nation-switches.enemyManagers':
    'Bật trưởng căn cứ phe địch đóng giữ các căn cứ địch và lớp sương tình báo.',
  'admin.hint.nation-switches.battleFund':
    'Chia phần thưởng CR/WP khi thắng trận về quỹ căn cứ và nộp thuế quốc gia.',
  'admin.hint.nation-switches.wpExchange':
    'Bật đổi WP sang CR ở Bộ chỉ huy theo trần tháng và tự đổi bù thiếu lương đồn trú.',
  'admin.hint.nation-switches.intelMerchant':
    'Tắt = không có thương nhân, game như cũ',
  'admin.hint.nation-hr.seatsByTier':
    'Số trưởng căn cứ tối đa (người) có thể bổ nhiệm vào mỗi căn cứ ở từng bậc 1–5.',
  'admin.hint.nation-hr.needWeights':
    'Độ ưu tiên chọn trưởng căn cứ theo lĩnh vực khi tự bổ nhiệm vào ghế trống.',
  'admin.hint.nation-policies.nameVi':
    'Tên tiếng Việt hiển thị trong tab Chính sách của Bộ chỉ huy.',
  'admin.hint.nation-policies.nameEn':
    'Tên tiếng Anh hiển thị khi người chơi đổi ngôn ngữ sang English.',
  'admin.hint.nation-council.domainLikes':
    'Hội đồng sẽ ưu tiên đề xuất và bỏ phiếu thuận các chính sách được đánh dấu.',
  'admin.hint.nation-enemy-faction.namePool':
    'Thêm tên vào danh sách để quay ngẫu nhiên cho lãnh đạo phe địch khi tạo thế giới.',
  'admin.hint.nation-enemy-faction.voidNickname':
    'Tên che phe địch hiển thị cho tới khi tình báo lộ tên lãnh đạo thật.',
  'admin.hint.nation-battle-fund.shareByKind':
    'Phần trăm (%) thưởng CR/WP sau trận thắng chia về quỹ căn cứ (ngẫu nhiên từ–đến).',
  'admin.hint.nation-battle-fund.taxCrPct':
    'Phần trăm (%) trích từ thưởng CR của căn cứ nộp về Quỹ quốc gia.',
  'admin.hint.nation-battle-fund.taxWpPct':
    'Phần trăm (%) trích từ thưởng WP của căn cứ nộp về Quỹ WP quốc gia.',
  'admin.hint.nation-battle-fund.capCrPerBaseMonth':
    'Tổng CR tối đa 1 căn cứ nhận từ thưởng trận trong 1 tháng (0 = không giới hạn).',
  'admin.hint.nation-battle-fund.capWpPerBaseMonth':
    'Tổng WP tối đa 1 căn cứ nhận từ thưởng trận trong 1 tháng (0 = không giới hạn).',
  'admin.hint.nation-battle-fund.baseWpMonthlyMult':
    'Nhân sản lượng WP tháng của mỗi căn cứ đồng minh để chia về quỹ WP căn cứ và nộp thuế WP quốc gia (0 = tắt).',
  'admin.hint.nation-wp-exchange.rateCrPerWp':
    'Số CR nhận được cho mỗi 1 WP khi đổi ở Bộ chỉ huy hoặc căn cứ tự bù lương.',
  'admin.hint.nation-wp-exchange.quotaTable':
    'Hạn mức WP mỗi căn cứ góp vào trần tháng = Gốc + Cấp x Mỗi cấp + Bậc x Mỗi bậc.',
  'admin.hint.nation-wp-exchange.totalCapRatio':
    'Hệ số nhân lên tổng hạn mức đổi WP mỗi tháng của toàn bộ căn cứ đồng minh.',
  'admin.hint.nation-base-aid.maxPctOfFund':
    'Phần trăm tối đa của quỹ quốc gia hiện có được phép gửi cứu viện cho 1 căn cứ trong mỗi lần.',
  'admin.nation.managerEffects.liveRowEx':
    'Hiệu lực này tại căn cứ: {effect} ({result})',
  'admin.nation.policies.liveRowEx':
    'Áp cho mọi căn cứ đồng minh: {effect} ({result})',

  // ADMIN-DESC-2 Admin BaseLife Field Hints & Live Examples
  'admin.hint.baselife-switches.life':
    'Công tắc tổng bật toàn bộ hệ thống dân số, an ninh, đồn trú, kinh tế và công trình căn cứ.',
  'admin.hint.baselife-switches.security':
    'Bật tính điểm an ninh 0–100 cho mỗi căn cứ và đổi số tàu/GEAR theo dải.',
  'admin.hint.baselife-switches.clashes':
    'Bật giao tranh biên giới và các đợt tập kích buộc người chơi phòng thủ căn cứ.',
  'admin.hint.baselife-switches.garrison':
    'Bật lực lượng GEAR đồn trú, bảo trì tháng, sửa chữa và tham chiến phòng thủ.',
  'admin.hint.baselife-switches.chiVien':
    'Cho phép các căn cứ đồng minh gần nhau gửi quân chi viện khi có trận phòng thủ.',
  'admin.hint.baselife-switches.economy':
    'Bật thu nhập căn cứ, chia 3 phần quỹ và trả lương đồn trú hằng tháng.',
  'admin.hint.baselife-switches.buildings':
    'Cho phép xây dựng và nâng cấp công trình trong từng căn cứ đồng minh.',
  'admin.hint.baselife-switches.missions':
    'Bật các nhiệm vụ phát sinh tại căn cứ (tuần tra, giao tiếp tế, phản công).',
  'admin.hint.baselife-switches.traits':
    'Gắn đặc điểm vị trí cố định cho mỗi căn cứ để cộng/trừ chỉ số đặc thù.',
  'admin.hint.baselife-tiers.nameVi':
    'Tên (VI): tên gọi hiển thị cho bậc căn cứ này trên bản đồ và màn hình căn cứ.',
  'admin.hint.baselife-tiers.tierCaps':
    'Ô công trình / Đồn trú đầu / Trần đồn trú / Trần dân số: giới hạn khởi tạo và sức chứa từng bậc.',
  'admin.hint.baselife-tiers.incomeMultPct':
    'Thu nhập (%): hệ số nhân thu nhập CR hằng tháng của căn cứ ở bậc này.',
  'admin.hint.baselife-tiers.siegeHpMultPct':
    'HP vây hãm (%): hệ số nhân HP và Khiên vây hãm tối đa của căn cứ ở bậc này.',
  'admin.hint.baselife-tiers.startTierByType':
    'Bậc mặc định khi khởi tạo thế giới mới cho từng loại căn cứ (Tiền đồn..Thủ đô).',
  'admin.baselife.tiers.popCapRowEx': '{base} x {mult} = {eff} dân',
  'admin.baselife.tiers.incomeRowEx': 'Thu nhập gốc 1.000 x {pct}% = {cr} CR',
  'admin.baselife.tiers.siegeHpRowEx': 'HP gốc 100 x {pct}% = {hp} HP vây hãm',
  'admin.hint.baselife-population.multiple':
    'Nhân toàn bộ trần dân số theo bậc căn cứ (mặc định 1; phải > 0).',
  'admin.hint.baselife-population.migrationScalesWithPop':
    'Bật: người bỏ đi theo số dân đang có, người tới theo chỗ trống; tắt: công thức cũ',
  'admin.hint.baselife-supply.passiveLevel':
    'Khi yên bình, tiếp tế tự hồi lên mức này nếu thấp hơn và chỉ hao xuống tới mức này (0 = tắt).',
  'admin.hint.baselife-supply.passiveRefillPerDay':
    'Số % tiếp tế tự hồi mỗi ngày khi căn cứ yên bình và tiếp tế đang dưới mức tự duy trì.',
  'admin.hint.baselife-security.bandLabelVi':
    'Tên (VI): nhãn tình trạng an ninh hiển thị ở thẻ căn cứ và tóm tắt bản đồ.',
  'admin.hint.baselife-security.bandMin':
    'Từ điểm: ngưỡng điểm bất ổn tối thiểu (0–100) để căn cứ rơi vào dải an ninh này.',
  'admin.hint.baselife-security.bandColorHex':
    'Màu: mã màu hex (#rrggbb) dùng tô chấm trạng thái và viền chip căn cứ.',
  'admin.hint.baselife-security.bandAllyShips':
    'Tàu ta (+): số tàu đồng minh cộng thêm ở trận Tuần tra / Diệt cướp biển (tối thiểu 0 — không bao giờ trừ tàu phe ta).',
  'admin.hint.baselife-security.bandEnemyShipPct':
    'Tàu địch (%): phần trăm tăng/giảm số tàu địch, chỉ áp dụng cho trận Tuần tra và Diệt cướp biển.',
  'admin.hint.baselife-security.bandEnemyGear':
    'GEAR địch: +1 cấp địch chỉ ở dải nguy hiểm nhất (chỉ áp dụng cho Tuần tra và Diệt cướp biển).',
  'admin.baselife.security.bandMinEx': 'Điểm {min}–100 vào dải này',
  'admin.baselife.security.bandAllyShipsEx': 'Trận 4 tàu → {ships} tàu ta',
  'admin.baselife.security.bandAllyShipsNote': 'Không bao giờ trừ tàu phe ta',
  'admin.baselife.security.bandEnemyShipPctEx': 'Địch 6 tàu x {pct}% = {ships} tàu',
  'admin.baselife.security.bandEnemyGearEx': 'Địch Lv.20 → vào trận Lv.{lv}',
  'admin.baselife.security.bandEnemyGearReadOnly':
    '+1 cấp địch chỉ ở dải nguy hiểm nhất',
  'admin.hint.baselife-buildings.catalogName':
    'Tên VI/EN: tên công trình hiển thị cho người chơi trong tab Công trình của căn cứ.',
  'admin.hint.baselife-buildings.maxLevel':
    'Cấp tối đa: cấp nâng cao nhất có thể xây cho công trình này.',
  'admin.hint.baselife-buildings.minTier':
    'Cấp căn cứ: bậc căn cứ thấp nhất cho phép mở khoá xây dựng công trình này.',
  'admin.hint.baselife-buildings.capitalOnly':
    'Chỉ Thủ đô: bật = công trình này chỉ được phép xây ở căn cứ Thủ đô.',
  'admin.hint.baselife-buildings.costByLevel':
    'Chi phí từng cấp: số CR trích từ quỹ căn cứ để xây hoặc nâng cấp lên đúng cấp đó.',
  'admin.hint.baselife-buildings.staffPerLevel':
    'Nhân lực/cấp: số dân cần bố trí mỗi cấp; bỏ trống sẽ dùng mức nhân lực mặc định.',
  'admin.hint.baselife-buildings.prebuiltByTier':
    'Tích chọn để căn cứ bắt đầu ở bậc tương ứng có sẵn công trình đó ở Lv.1.',
  'admin.baselife.buildings.minTierRowEx': 'Mở khi căn cứ đạt Cấp {tier}',
  'admin.baselife.buildings.costRowEx': 'Xây L{lv} tốn {cr} CR quỹ căn cứ',
  'admin.baselife.buildings.staffRowEx': 'Cấp 2 cần 2 x {each} = {total} dân',
  'admin.hint.baselife-traits.namePolarity':
    'Tên VI/EN & Tốt-Xấu: tên hiển thị và phân loại màu xanh (Tốt) hay đỏ (Xấu) của đặc điểm.',
  'admin.hint.baselife-traits.weight':
    'Độ hiếm (Weight): trọng số quay ngẫu nhiên khi gán đặc điểm lúc tạo thế giới mới.',
  'admin.hint.baselife-traits.effects':
    'Hiệu ứng số: cộng/trừ vĩnh viễn Thủ, Địch, Cướp biển, Thu, Tiếp tế, Dân, Sửa, Chi viện, Khiên, Đồn trú.',
  'admin.hint.baselife-traits.hiddenFromIntel':
    'Ẩn tình báo: bật = giấu tên và chỉ số đặc điểm này khỏi bảng tình báo phe địch.',
  'admin.baselife.traits.weightRowEx':
    'Trọng số {w} / tổng {total} → {pct}% tỉ lệ ra',
  'admin.baselife.traits.effectRowEx': 'Áp cho căn cứ có đặc điểm: {effect}',
  'admin.baselife.traits.effectRowEmpty': 'Chưa có hiệu ứng cộng/trừ nào',

  // ADMIN-DESC-3a Admin Battle (Part 1) Field Hints & Live Examples
  'admin.hint.battle-size.sectorSelect':
    'Chọn khu vực bản đồ để xem hoặc chỉnh quy mô trận riêng.',
  'admin.hint.battle-size.mode':
    'Chọn cách tính số tàu: mặc định khu vực, cố định, tỉ trọng hay dải rộng.',
  'admin.hint.battle-size.fixedSize':
    'Ép khu vực đang chọn luôn vào trận với đúng số tàu mỗi bên.',
  'admin.hint.battle-size.weights':
    'Cặp mốc số tàu và trọng số quay ngẫu nhiên cho trận ở khu vực này.',
  'admin.hint.battle-size.wide':
    'Khoảng số tàu ngẫu nhiên riêng cho Phe ta và Phe địch ở khu vực này.',
  'admin.battleSize.overrideSetEx': 'Mọi trận hiện đang ép thành {x}v{x}',
  'admin.battleSize.overrideEmptyEx':
    'Bỏ trống = theo khu vực; nhập {max} → mọi trận đều {max}v{max}',
  'admin.battleSize.ceilingEx':
    'Đặt {x} → mọi cấu hình trận không vượt quá {x}v{x}',
  'admin.battleSize.rewardSoftCapEx':
    'Trận từ {next} địch trở lên mới bắt đầu giảm thưởng mỗi tàu',
  'admin.battleSize.fixedSizeAllyPctLabel': 'Trần phe ta trận cố định (%)',
  'admin.battleSize.fixedSizeAllyPctDesc':
    'Áp dụng cho cướp biển, nhiệm vụ căn cứ và ép quy mô (không gồm Tấn công/Phòng thủ). Tối thiểu 100%.',
  'admin.battleSize.fixedSizeAllyPctEx':
    'Địch 8 -> ta tối đa {cap8}; địch 4 -> ta tối đa {cap4}; đặt 100 = ta bằng địch',
  'admin.battleSize.fixedEx': 'Khu vực {name} luôn đánh {x}v{x}',
  'admin.battleSize.weightsEx':
    'Mốc {sz}v{sz} có trọng số {wt}/{total} ({pct}%) khi quay quy mô trận',
  'admin.battleSize.wideEx':
    'Trận khu vực này ra {aMin}–{aMax} tàu ta vs {eMin}–{eMax} địch',
  'admin.hint.reinforcements.rangeByBaseType':
    'Số tàu tiếp viện ngẫu nhiên (+Min đến +Max) cộng thêm cho phe thủ theo từng loại căn cứ.',
  'admin.turnPhaseMaxStep2Ex':
    'Đặt {x} → dùng tối đa {x} skill buff trước đòn chính mỗi lượt',
  'admin.prestageCountdownEx':
    'Màn chuẩn bị tự vào trận sau {x} giây nếu không bấm',
  'admin.prestageGroupFromSizeEx':
    'Trận từ {x}v{x} trở lên tự gom đơn vị theo lớp tàu',
  'admin.battleLevelOffsetEmptyEx':
    'Bỏ trống = dùng bảng từng loại trận bên dưới',
  'admin.battleLevelOffsetSetEx':
    'Đội hình Lv.20 + lệch {off} → địch vào trận Lv.{lv}',
  'admin.hint.enemy-level.peakChancePct':
    'Xác suất đội hình địch nhảy lên cấp Đỉnh thay vì quay trong dải Min–Max.',
  'admin.hint.enemy-level.capOverMax':
    'Số cấp tối đa địch được phép vượt lên trên cấp tối đa của người chơi.',
  'admin.hint.enemy-level.ranges':
    'Độ lệch cấp tối thiểu, tối đa và Đỉnh so với cấp đội hình ở từng loại trận.',
  'admin.enemyLevelPeakChanceEx':
    '100 trận có khoảng {x} trận địch ra ở cấp Đỉnh',
  'admin.enemyLevelCapOverMaxEx': 'Trần GEAR 100 → địch tối đa Lv.{lv}',
  'admin.enemyLevelCapOverAnchor': 'Trần vượt mốc trung bình (+)',
  'admin.hint.enemy-level.capOverAnchor':
    'Cấp địch thường không bao giờ vượt quá mốc trung bình GEAR phe ta + số này (tối thiểu 0). Boss miễn trần này.',
  'admin.enemyLevelCapOverAnchorEx':
    'Mốc 72 → địch thường tối đa Lv.{capLv}',
  'admin.enemyLevelMkOffset': 'Cộng cấp theo MK căn cứ địch',
  'admin.hint.enemy-level.mkOffsetByMk':
    'Cộng thêm vào cấp địch theo MK-0/I/II/III khi đánh căn cứ do địch hoặc trung lập giữ (MK cao hơn dùng ô cuối).',
  'admin.enemyLevelMkOffsetEx':
    'Mốc 72 (trung bình GEAR phe ta): Tấn công căn cứ địch MK-I = {minLv}–{maxLv}, {peakPct}% lên {peakLv}; tối đa {capLv}',
  'admin.enemyLevelRangeEx':
    'Mốc Lv.72 → địch Lv.{minLv}–{maxLv} (đỉnh Lv.{peakLv})',
  'admin.hint.enrage.previewRound':
    'Vòng xem thử: nhập số vòng giả lập để xem trước tổng chỉ số cả 3 pha cuồng nộ.',
  'admin.hint.enrage.startRound':
    'Vòng chiến đấu đầu tiên bắt đầu tích tầng cuồng nộ của pha này.',
  'admin.hint.enrage.everyRounds':
    'Số vòng trôi qua giữa hai lần cộng thêm 1 tầng cuồng nộ mới.',
  'admin.hint.enrage.maxStacks':
    'Giới hạn số tầng tích lũy cao nhất của pha cuồng nộ này trong trận.',
  'admin.hint.enrage.rageValue':
    'Phần trăm phòng thủ bị trừ thêm cho cả hai phe ở mỗi tầng Cuồng nộ.',
  'admin.hint.enrage.frenzyValue':
    'Phần trăm sát thương gây ra cộng thêm cho cả hai phe ở mỗi tầng Frenzy.',
  'admin.hint.enrage.critStats':
    'Phần trăm tỉ lệ chí mạng và sát thương chí mạng tăng thêm mỗi tầng Berserker.',
  'admin.hint.enrage.critOverflowRatio':
    'Phần tỉ lệ crit vượt quá 100% được quy đổi thành sát thương crit cộng thêm.',
  'admin.hint.sp-economy.regenPerSpirit':
    'Lượng SP hồi thêm đầu mỗi lượt ứng với mỗi điểm chỉ số SPIRIT.',
  'admin.hint.sp-economy.costLevelPct':
    'Mức tăng chi phí SP của kỹ năng theo từng cấp nhân vật so với Lv.1.',
  'admin.hint.sp-economy.spCostMult':
    'Nhân chi phí SP của mọi kỹ năng. 1 = như cũ, 3 = tốn gấp 3. Áp dụng từ trận sau.',
  'admin.hint.sp-economy.classFactor':
    'Hệ số lớp tàu (6 lớp): nhân chi phí SP kỹ năng và ngưỡng SP riêng cho tàu thuộc lớp đó.',
  'admin.hint.sp-economy.fluxMinPerLevel':
    'Lượng SP thấp nhất truyền cho mỗi đồng đội tính theo cấp Flux Transfer.',
  'admin.hint.sp-economy.fluxAllyBelowPct':
    'Chỉ chọn truyền SP cho đồng đội có tỉ lệ SP hiện tại dưới ngưỡng này.',
  'admin.hint.sp-economy.fluxKeepSelfPct':
    'Phần trăm SP tối thiểu tàu Support giữ cho mình khi truyền Flux Transfer.',
  'admin.hint.sp-economy.fluxTable':
    'Bảng L1–L5: số mục tiêu nhận, % SP truyền đi và % SP hao phí ở từng cấp kỹ năng.',
  'admin.hint.sp-economy.lidarDetectMin':
    'Số lượt nhỏ nhất thiết bị quét giữ hiệu ứng lộ tàng hình cho mục tiêu.',
  'admin.hint.sp-economy.lidarDetectMax':
    'Số lượt lớn nhất thiết bị quét giữ hiệu ứng lộ tàng hình cho mục tiêu.',
  'admin.spEconomy.regenPerSpiritEx': 'SPIRIT 50 x {x} = +{gain} SP hồi mỗi lượt',
  'admin.spEconomy.costLevelPctEx': 'Chiêu 20 SP ở Lv.21 tăng thêm {add} SP',
  'admin.spEconomy.spCostMultEx':
    'Kỹ năng 40 SP, cấp 10, hệ số {mult}: 40 × {lvFactor} × {mult} = {cost} SP ({pct}% thanh SP 580)',
  'admin.spEconomy.classFactorEx': 'Chiêu 20 SP trên lớp này tốn {cost} SP',
  'admin.spEconomy.fluxMinPerLevelEx':
    'Flux L3 truyền tối thiểu 3 x {x} = {total} SP/người',
  'admin.spEconomy.fluxAllyBelowPctEx':
    'Đồng đội dưới {x}% SP mới được ưu tiên truyền',
  'admin.spEconomy.fluxKeepSelfPctEx':
    'Support tối đa 100 SP → luôn giữ lại ít nhất {x} SP',
  'admin.spEconomy.fluxRowEx':
    'L{lv}: chia {pct}% SP cho {targets} đồng đội (mất {fee}% phí)',
  'admin.spEconomy.lidarMinEx': 'Địch tàng hình bị quét lộ ít nhất {x} lượt',
  'admin.spEconomy.lidarMaxEx': 'Địch tàng hình bị quét lộ tối đa {x} lượt',
  'admin.hint.shield-regen.enabled':
    'Bật tự động hồi khiên đầu mỗi lượt cho tàu theo chỉ số SPIRIT.',
  'admin.hint.shield-regen.baseFormula':
    'Hồi gốc / SPIRIT / Trần: tỉ lệ hồi khiên nền, phần cộng thêm theo SPIRIT và giới hạn tối đa mỗi lượt.',
  'admin.hint.shield-regen.notHitMult':
    'Hệ số nhân tỉ lệ hồi khiên khi tàu chưa chịu đòn nào kể từ lần hồi trước.',
  'admin.hint.shield-regen.hitPenalty':
    'Giảm bị đánh / Sàn: phần trăm giảm hồi khiên mỗi đòn trúng và mức sàn tối thiểu.',
  'admin.hint.shield-regen.restartTurns':
    'Số lượt tàu phải chờ trước khi khiên bắt đầu tự hồi lại sau khi bị vỡ.',
  'admin.hint.shield-regen.aegisSunder':
    'Hệ số nhân sát thương riêng của chiêu Aegis Sunder khi đánh vào khiên.',
  'admin.hint.shield-regen.shieldCrackedMult':
    'Hệ số nhân sát thương mọi kỹ năng vào khiên khi mục tiêu đang bị Khiên nứt.',
  'admin.hint.shield-regen.shieldCrackedTurns':
    'Số lượt duy trì trạng thái Khiên nứt sau khi mục tiêu bị phá vỡ khiên.',
  'admin.shieldRegen.notHitMultEx':
    'Hồi gốc 10% x {x}% = {res}% khiên nếu chưa trúng đòn',
  'admin.shieldRegen.restartTurnsEx':
    'Vỡ khiên xong phải qua {x} lượt mới hồi lại khiên',
  'admin.shieldRegen.aegisSunderEx': 'Đòn 1.000 ST lên khiên gây {dmg} ST khiên',
  'admin.shieldRegen.crackedMultEx': 'Chiêu 1.000 ST lên khiên nứt thành {dmg} ST',
  'admin.shieldRegen.crackedTurnsEx': 'Địch vỡ khiên chịu Khiên nứt trong {x} lượt',
  'admin.hint.supply-economy.maxUses':
    'Tổng số lần một đơn vị được dùng vật tư trong cả trận đấu.',
  'admin.hint.supply-economy.spPriceMult':
    'Hệ số nhân giá bán các vật tư hồi SP trong cửa hàng vật tư.',
  'admin.hint.supply-economy.scanCount':
    'Số tàu địch tối đa bị lộ tàng hình mỗi lần kích hoạt Thiết bị quét.',
  'admin.hint.supply-economy.buffMult':
    'Phần trăm nhân thêm hiệu quả buff ATK, DEF hoặc Crit từ vật tư chiến đấu.',
  'admin.hint.supply-economy.limitMult':
    'Nhân số lần dùng vật tư tối đa mỗi trận cho từng phe theo loại trận.',
  'admin.supplyEconomy.maxUsesEx':
    'Một tàu dùng tối đa {x} lượt vật tư suốt 1 trận',
  'admin.supplyEconomy.spPriceMultEx':
    'Vật tư SP giá gốc 100 CR → bán {price} CR',
  'admin.supplyEconomy.scanCountEx':
    'Quét 1 lần làm lộ tối đa {x} mục tiêu địch',
  'admin.supplyEconomy.limitMultEx':
    'Giới hạn gốc {base} lần x {mult} = {total} lần dùng',
  'admin.battleRewards.defeatExpEx':
    'Trận thắng được 1.000 EXP → thua nhận {x} EXP',
  'admin.battleRewards.defeatCreditEx':
    'Trận thắng được 1.000 CR → thua nhận {x} CR',
  'admin.battleRewards.defeatWpEx':
    'Trận thắng được 100 WP → thua nhận {x} WP',
  'admin.battleRewards.retreatRewardEx':
    'Phần thưởng thua 100 CR → rút lui giữ {x} CR',
  'admin.rewardMultEx': 'Thắng gốc 1.000 CR → nhận {cr} CR',
  'admin.hint.supply-rewards.tiers':
    'Giới hạn bậc thấp nhất và cao nhất của vật tư rơi ngẫu nhiên.',
  'admin.hint.supply-rewards.source':
    'Xác suất rơi vật tư và số lượng tối thiểu/tối đa cho từng nguồn thưởng.',
  'admin.hint.supply-rewards.crate':
    'Số loại vật tư khác nhau và số lượng mỗi loại khi mở 1 Hòm vật tư.',
  'admin.hint.npc-supply.enabled':
    'Cho phép tàu đồng minh và địch mang theo vật tư và tự dùng trong trận.',
  'admin.hint.npc-supply.emergencyEnabled':
    'Cho phép NPC xin tiếp tế bổ sung giữa trận khi cạn vật tư hoặc nguy cấp.',
  'admin.hint.npc-supply.qtyMin':
    'Số lượng nhỏ nhất của mỗi loại vật tư mà một NPC mang khi vào trận.',
  'admin.hint.npc-supply.qtyMax':
    'Số lượng lớn nhất của mỗi loại vật tư mà một NPC mang khi vào trận.',
  'admin.hint.npc-supply.maxPerType':
    'Số lần tối đa một NPC được dùng cùng 1 loại vật tư trong 1 trận.',
  'admin.hint.npc-supply.typesMin':
    'Số loại vật tư khác nhau tối thiểu được cấp cho mỗi NPC.',
  'admin.hint.npc-supply.typesMax':
    'Số loại vật tư khác nhau tối đa được cấp cho mỗi NPC.',
  'admin.hint.npc-supply.emptyMobPct':
    'Xác suất kẻ địch thường (không phải Boss) vào trận với túi vật tư trống.',
  'admin.hint.npc-supply.threshHp':
    'Mức HP còn lại dưới ngưỡng này khiến NPC tự dùng vật tư hồi máu.',
  'admin.hint.npc-supply.threshShield':
    'Mức Khiên còn lại dưới ngưỡng này khiến NPC tự dùng vật tư hồi khiên.',
  'admin.hint.npc-supply.threshSp':
    'Mức SP còn lại dưới ngưỡng này khiến NPC tự dùng vật tư hồi SP.',
  'admin.hint.npc-supply.drain':
    'Điểm quân nhu khu vực bị trừ mỗi trận khi cấp phát vật tư cho NPC.',
  'admin.hint.npc-supply.regen':
    'Điểm quân nhu khu vực tự động phục hồi sau mỗi lần qua tháng mới.',
  'admin.npcSupply.qtyMinEx': 'Mỗi loại NPC mang ít nhất {x} cái',
  'admin.npcSupply.qtyMaxEx': 'Mỗi loại NPC mang tối đa {x} cái',
  'admin.npcSupply.maxPerTypeEx': 'Một NPC dùng tối đa {x} lần/loại/trận',
  'admin.npcSupply.typesMinEx': 'Mỗi NPC có ít nhất {x} loại vật tư khác nhau',
  'admin.npcSupply.typesMaxEx': 'Mỗi NPC có tối đa {x} loại vật tư khác nhau',
  'admin.npcSupply.emptyMobPctEx':
    '100 quái thường có khoảng {x} con không mang vật tư',
  'admin.npcSupply.threshHpEx': 'HP tụt dưới {x}% → NPC tự dùng vật tư hồi',
  'admin.npcSupply.threshShieldEx':
    'Khiên tụt dưới {x}% → NPC tự dùng vật tư hồi',
  'admin.npcSupply.threshSpEx': 'SP tụt dưới {x}% → NPC tự dùng vật tư hồi',
  'admin.npcSupply.drainEx': 'Kho 100 điểm sau 1 trận còn {rem} điểm',
  'admin.npcSupply.regenEx': 'Qua 1 tháng kho khu vực hồi thêm +{x} điểm',
  'admin.hint.npc-buff-cards.enabled':
    'Bật ngẫu nhiên các thẻ buff đầu trận cho tàu NPC cả hai phe.',
  'admin.hint.npc-buff-cards.includeStructure':
    'Cho phép pháo đài và công trình phòng thủ cũng nhận thẻ buff đầu trận.',
  'admin.hint.npc-buff-cards.allyChance':
    'Xác suất mỗi tàu NPC đồng minh được kích hoạt thẻ buff khi vào trận.',
  'admin.hint.npc-buff-cards.enemyChance':
    'Xác suất mỗi tàu NPC phe địch được kích hoạt thẻ buff khi vào trận.',
  'admin.hint.npc-buff-cards.minLevel':
    'Cấp GEAR nhỏ nhất để NPC bắt đầu có cơ hội mang thẻ buff đầu trận.',
  'admin.hint.npc-buff-cards.maxTier':
    'Bậc thẻ buff cao nhất (T1–T5) mà NPC có thể quay ra trong trận.',
  'admin.hint.npc-buff-cards.levelPerTier':
    'Số cấp GEAR cần tăng để trần bậc thẻ buff của NPC tăng thêm +1 bậc.',
  'admin.hint.npc-buff-cards.maxKindsPerUnit':
    'Số loại thẻ buff tối đa một tàu NPC có thể sở hữu cùng lúc.',
  'admin.hint.npc-buff-cards.kinds':
    'Tích chọn những loại buff NPC được phép quay ra khi vào trận.',
  'admin.hint.voice-lines.enabled':
    'Bật bong bóng thoại ngắn của phi công khi xảy ra tình huống trong trận.',
  'admin.hint.voice-lines.cooldown':
    'Số hành động giãn cách tối thiểu trước khi cùng một tàu nói tiếp.',
  'admin.hint.voice-lines.maxPerRound':
    'Tổng số câu thoại tối đa được phép hiển thị trong một vòng chiến đấu.',
  'admin.hint.voice-lines.chances':
    'Phần trăm xác suất kích hoạt câu thoại khi tình huống chiến đấu tương ứng xảy ra.',
  'admin.hint.campaign-world-clock.monthSeconds':
    'Số giây thời gian thật cho 1 tháng: 120 giây = 2 phút thật sang tháng mới.',
  'admin.hint.campaign-world-clock.daysPerMonth':
    'Quy đổi 1 tháng thành bao nhiêu ngày lịch; đặt 30 → mỗi tháng 30 ngày.',
  'admin.hint.campaign-world-clock.maxCatchUpDays':
    'Số ngày thế giới tối đa tự chạy bù khi mở lại game; đặt 90 → bù tối đa 90 ngày.',
  'admin.hint.campaign-world-clock.maxMonthsPerTick':
    'Giới hạn số tháng xử lý gộp mỗi nhịp; đặt 3 → tối đa 3 tháng một lần.',
  'admin.hint.campaign-world-clock.tickSeconds':
    'Khoảng thời gian giữa 2 lần đồng bộ đồng hồ; đặt 5 → cập nhật mỗi 5 giây.',
  'admin.hint.campaign-world-clock.startYear':
    'Năm hiển thị ở Tháng 1 khi bắt đầu chiến dịch mới; ví dụ đặt 2150.',
  'admin.campaignMonthEx':
    'Nhập {x} và bấm Đặt tháng → chiến dịch chuyển sang Tháng {x}',
  'admin.hint.events.actions':
    'Có thể đổi tên và sửa mọi sự kiện; tạo mới, nhân bản, xóa sự kiện tự tạo hoặc bỏ qua kỳ.',
  'admin.hint.events.listToggle':
    'Nút ON/OFF bật tắt nhanh từng sự kiện; Sửa/Nhân bản/Xóa/Bỏ qua điều chỉnh danh sách.',
  'admin.hint.events.id':
    'Mã định danh duy nhất dùng lưu trạng thái (mẫu sys_ giữ nguyên mã, vẫn đổi tên được).',
  'admin.hint.events.priority':
    'Số ưu tiên càng lớn càng lên đầu; ví dụ đặt 90 sẽ xếp trên sự kiện ưu tiên 50.',
  'admin.hint.events.nameVi':
    'Tên tiếng Việt trên thẻ và danh sách; có thể đổi tên mọi sự kiện.',
  'admin.hint.events.nameEn':
    'Tên tiếng Anh khi chuyển ngôn ngữ; có thể đổi tên mọi sự kiện.',
  'admin.hint.events.descVi':
    'Mô tả ngắn tiếng Việt về hiệu ứng; có thể chỉnh sửa ở mọi sự kiện.',
  'admin.hint.events.descEn':
    'Mô tả ngắn tiếng Anh hiển thị trong tooltip chi tiết sự kiện.',
  'admin.hint.events.icon':
    'Chọn biểu tượng và màu sắc hiển thị của sự kiện trên thanh HUD và thông báo.',
  'admin.hint.events.enabled':
    'Cho phép sự kiện có hiệu lực khi đang nằm trong thời hạn quy định.',
  'admin.hint.events.modTarget':
    'Chọn chỉ số chịu tác động (EXP, Credit, WP, giá shop, ATK/HP/Khiên, cấp/số địch).',
  'admin.hint.events.modPercent':
    'Không giới hạn: số nhập vào là số áp dụng (+50 thành x1.5, -20 thành x0.8).',
  'admin.hint.events.modSide':
    'Chọn phe nhận hiệu ứng (Phe ta, Phe địch hoặc Cả hai; số/cấp địch khóa phe Địch).',
  'admin.hint.events.durationKind':
    'Chọn cách kết thúc: theo số trận, khoảng ngày giờ, lịch lặp tuần hay bật tới khi tắt.',
  'admin.hint.events.combatsN':
    'Số trận đánh có hiệu lực trước khi tự tắt; ví dụ đặt 5 → áp dụng trong 5 trận.',
  'admin.hint.events.combatsDeadline':
    'Mốc thời gian hết hạn tối đa (timestamp ms); bỏ trống nếu chỉ đếm đủ số trận.',
  'admin.hint.events.windowStart':
    'Thời điểm bắt đầu bật hiệu lực sự kiện theo giờ địa phương.',
  'admin.hint.events.windowEnd':
    'Thời điểm sự kiện tự hết hạn và tắt theo giờ địa phương.',
  'admin.hint.events.weeklyDays':
    'Chọn các thứ trong tuần sự kiện tự động kích hoạt lặp lại.',
  'admin.hint.events.weeklyStart':
    'Giờ bắt đầu lặp mỗi ngày (HH:mm); ví dụ 20:00 kích hoạt lúc 8 giờ tối.',
  'admin.hint.events.weeklyLength':
    'Thời lượng kéo dài mỗi lần lặp (phút); ví dụ 120 phút = kéo dài 2 giờ.',
  'admin.hint.threat.alertEnabled':
    'Tự tăng quân và cấp GEAR địch dựa trên số căn cứ phe ta đã chiếm.',
  'admin.hint.threat.tierMinBases':
    'Từ ... căn cứ: số căn cứ đồng minh tối thiểu để kích hoạt mức này; ví dụ 3 căn cứ.',
  'admin.hint.threat.tierShipPct':
    '+% tàu: phần trăm số lượng tàu địch tăng thêm; ví dụ 20% trên 6 tàu thành 7 tàu.',
  'admin.hint.threat.tierGearPlus':
    '+GEAR: số cấp cộng thêm cho toàn bộ tàu địch; ví dụ +2 khiến địch Lv.20 thành Lv.22.',
  'admin.hint.threat.maxShipPct':
    'Trần % số tàu địch tăng tối đa; ví dụ 50% khiến trận 6 tàu tối đa thành 9 tàu.',
  'admin.hint.threat.maxGearPlus':
    'Trần cấp GEAR địch cộng thêm tối đa; ví dụ đặt 5 → không cộng quá +5 cấp.',
  'admin.hint.threat.minPlusOneShip':
    'Khi >0% tàu nhưng làm tròn vẫn =0 thì ép cộng ít nhất +1 tàu địch vào trận.',
  'admin.hint.threat.rewardSharePct':
    'Tỉ lệ thưởng EXP/Credit cộng thêm theo % quân địch tăng; 50% từ +20% tàu → +10%.',
  'admin.hint.threat.kinds':
    'Đánh dấu những loại trận sẽ chịu tăng sức mạnh địch từ Cảnh giác.',
  'admin.threat.tierMinBasesEx': 'Giữ ≥ {x} căn cứ kích hoạt mức này',
  'admin.threat.tierGearPlusEx': 'Địch Lv.20 → Lv.{lv}',
  'admin.hint.campaign-base-siege.maxShield':
    'Khiên tối đa bảo vệ căn cứ (vd 1000): phải đánh vỡ về 0 trước khi trừ được vào máu HP.',
  'admin.hint.campaign-base-siege.maxHp':
    'Máu chiếm giữ căn cứ (vd 1000): cần đánh xuống 0 mới chiếm hoặc mất quyền kiểm soát.',
  'admin.hint.campaign-base-siege.shieldDamagePerWin':
    'Lượng Khiên căn cứ địch mất mỗi trận thắng; đặt 400 với Khiên 1000 → cần thắng 3 trận.',
  'admin.hint.campaign-base-siege.hpDamagePerWin':
    'Lượng HP căn cứ địch mất mỗi trận thắng khi hết Khiên; đặt 400 với 1000 HP → cần 3 trận.',
  'admin.hint.campaign-base-siege.regenIdleMonths':
    'Số tháng yên tĩnh trước khi căn cứ tự hồi; đặt 1 → sang tháng mới không đánh sẽ bắt đầu hồi.',
  'admin.hint.campaign-base-siege.regenShieldPct':
    'Phần trăm Khiên tối đa tự hồi mỗi tháng yên tĩnh; đặt 25% trên Khiên 1000 → hồi 250/tháng.',
  'admin.hint.campaign-base-siege.regenHpPct':
    'Phần trăm HP tối đa tự hồi mỗi tháng yên tĩnh; đặt 15% trên 1000 HP → hồi 150 HP/tháng.',
  'admin.hint.campaign-base-siege.repairCooldown':
    'Số tháng chờ giữa 2 lần tự sửa căn cứ bằng Credit; đặt 1 → sửa xong phải đợi qua tháng sau.',
  'admin.hint.campaign-base-siege.repairHpPct':
    'Phần trăm HP tối đa hồi mỗi lần bấm Sửa HP; đặt 50% trên tiền đồn 1000 HP → hồi +500 HP.',
  'admin.hint.campaign-base-siege.repairHpCostBase':
    'Phí Credit cố định cho mỗi lần sửa HP; đặt 200 → cộng thêm phần nhân theo cấp GEAR cao nhất.',
  'admin.hint.campaign-base-siege.repairHpCostPerLv':
    'Credit cộng thêm mỗi cấp GEAR khi sửa HP; đặt 40 ở Lv.10 + phí gốc 200 → tổng 600 CR.',
  'admin.hint.campaign-base-siege.repairShieldPct':
    'Phần trăm Khiên tối đa hồi mỗi lần sửa Khiên; đặt 50% trên Khiên 1000 → hồi +500 Khiên.',
  'admin.hint.campaign-base-siege.repairShieldCostBase':
    'Phí Credit cố định cho mỗi lần sửa Khiên; đặt 150 → cộng thêm phần nhân theo cấp GEAR.',
  'admin.hint.campaign-base-siege.repairShieldCostPerLv':
    'Credit cộng thêm mỗi cấp GEAR khi sửa Khiên; đặt 30 ở Lv.10 + phí gốc 150 → tổng 450 CR.',
  'admin.hint.campaign-base-siege.raidEnabled':
    'Bật/tắt việc địch tự động tập kích bào Khiên và HP các căn cứ phe ta khi qua tháng mới.',
  'admin.hint.campaign-base-siege.raidShieldDamage':
    'Lượng Khiên căn cứ phe ta bị trừ mỗi đợt tập kích; đặt 300 trên Khiên 1000 → còn 700.',
  'admin.hint.campaign-base-siege.raidHpDamage':
    'Lượng HP căn cứ phe ta bị trừ mỗi đợt tập kích khi Khiên về 0; đặt 300 trên 1000 HP → 4 đợt.',
  'admin.hint.campaign-pirates.enabled':
    'Bật các ổ cướp biển xuất hiện ngẫu nhiên quanh căn cứ phe ta để đánh kiếm thưởng.',
  'admin.hint.campaign-pirates.ensureIdle':
    'Tự động sinh 1 ổ cướp biển mới nếu bản đồ đang trống và không còn điểm nào.',
  'admin.hint.campaign-pirates.maxActive':
    'Giới hạn số ổ cướp biển tồn tại cùng lúc trên bản đồ; ví dụ đặt 3 → tối đa 3 điểm.',
  'admin.hint.campaign-pirates.spawnChance':
    'Xác suất (0.0–1.0) sinh thêm 1 điểm cướp biển mỗi tháng mới; đặt 0.3 → 30%/tháng.',
  'admin.hint.campaign-pirates.expiryMonths':
    'Số tháng ổ cướp biển tồn tại trước khi tự biến mất; đặt 3 ở Tháng 1 → hết Tháng 4.',
  'admin.hint.campaign-pirates.rewardMult':
    'Hệ số nhân EXP, CR và WP khi thắng cướp biển; đặt 1.5 trận 1.000 CR → nhận 1.500.',
  'admin.hint.campaign-pirates.sizeWeights':
    'Trọng số quay kích thước trận (4v4/6v6/8v8); ví dụ đặt 50 trên tổng 100 → tỉ lệ 50%.',
  'admin.pirates.maxActiveEx': 'Trên bản đồ có tối đa {x} ổ cướp biển cùng lúc',
  'admin.pirates.spawnChanceEx': 'Tỉ lệ {x} → khoảng {pct}% sinh cướp biển mỗi tháng',
  'admin.pirates.expiryMonthsEx': 'Xuất hiện ở Tháng 1 → hết hạn ở Tháng {endMonth}',
  'admin.pirates.rewardMultEx': 'Trận thường 1.000 CR → thắng cướp biển nhận {cr} CR',
  'admin.pirates.sizeWeightEx': 'Trọng số {w}/{total} → tỉ lệ ra trận {sz}v{sz} là {pct}%',
  'admin.hint.skill-editor.id':
    'Mã định danh duy nhất của kỹ năng do admin tạo (không dấu, viết liền).',
  'admin.hint.skill-editor.classScope':
    'Chọn lớp GEAR được phép học và dùng kỹ năng này.',
  'admin.hint.skill-editor.category':
    'Chọn Chủ động (bấm dùng trong trận) hay Nội tại (tự kích hoạt).',
  'admin.hint.skill-editor.nameVi':
    'Tên tiếng Việt hiển thị cho người chơi trên thẻ kỹ năng và chiến đấu.',
  'admin.hint.skill-editor.nameEn':
    'Tên tiếng Anh hiển thị khi người chơi chuyển sang ngôn ngữ tiếng Anh.',
  'admin.hint.skill-editor.descVi':
    'Dòng mô tả ngắn tiếng Việt giải thích tác dụng của kỹ năng.',
  'admin.hint.skill-editor.descEn':
    'Dòng mô tả ngắn tiếng Anh hiển thị trong chi tiết kỹ năng.',
  'admin.hint.skill-editor.iconSearch':
    'Lọc nhanh biểu tượng hiển thị cho kỹ năng theo từ khóa.',
  'admin.hint.skill-editor.targetType':
    'Chọn phạm vi mục tiêu: bản thân, 1 đồng minh/địch, hàng hay toàn đội.',
  'admin.hint.skill-editor.effectKind':
    'Chọn loại tác dụng: gây sát thương, hồi HP/Khiên/SP hay gắn trạng thái.',
  'admin.hint.skill-editor.effectTarget':
    'Chọn phe nhận hiệu ứng: mục tiêu của kỹ năng hay chính bản thân.',
  'admin.hint.skill-editor.statusId':
    'Chọn trạng thái buff hoặc debuff đi kèm khi kỹ năng kích hoạt.',
  'admin.hint.skill-editor.passiveKey':
    'Chọn chỉ số GEAR được cộng thêm khi trang bị kỹ năng nội tại này.',
  'admin.hint.skill-editor.sysSearch':
    'Tìm nhanh kỹ năng hệ thống trong danh sách theo tên hoặc mã ID.',
  'admin.hint.skill-editor.sysClassFilter':
    'Lọc danh sách kỹ năng hệ thống theo lớp GEAR hoặc nhóm Chung.',
  'admin.hint.skill-editor.sysTypeFilter':
    'Lọc danh sách kỹ năng hệ thống theo loại Chủ động hoặc Nội tại.',
  'admin.hint.skill-tiers.creditCount':
    'Số kỹ năng cấp đầu của nhóm này được mua bằng Credit.',
  'admin.hint.skill-tiers.cardCount':
    'Số kỹ năng bậc giữa của nhóm này phải mở bằng Thẻ kỹ năng.',
  'admin.passiveSlotsEveryLevelsEx':
    'Cứ +{x} cấp mở thêm 1 ô → ô tiếp theo mở ở GEAR Lv.{nextLv}',
  'admin.pilot.setLevelEx':
    'Bấm Áp dụng → Gear đang chọn chuyển ngay sang Lv.{x}',
  'admin.pilot.maxLevelEx':
    'Giới hạn mọi Gear chỉ lên tối đa tới Lv.{x}',
  'admin.pilot.addExpEx':
    'Bấm +{x} → cộng thêm {x} EXP cho Gear đang chọn',
  'admin.pilot.statPointsEx':
    'Bấm Set = {x} điểm hoặc +{x} cộng thêm điểm tiềm năng',
  'admin.pilot.creditsEx':
    'Bấm Set = {x} CR hoặc +CR để cộng thêm {x} CR vào ví',
  'admin.pilot.wpEx':
    'Bấm Set = {x} WP hoặc +WP để cộng thêm {x} WP vào ví',
  'admin.hint.items-generator.slot':
    'Chọn vị trí trang bị cần tạo (Vũ khí, Giáp, Động cơ, v.v.).',
  'admin.hint.items-generator.tier':
    'Chọn bậc trang bị (T1–T4); bậc càng cao chỉ số gốc càng mạnh.',
  'admin.hint.items-generator.rarity':
    'Chọn phẩm chất (Thường → Thần thoại) quyết định số dòng phụ.',
  'admin.hint.items-generator.qty':
    'Số lượng món trang bị sinh ra mỗi lần bấm nút Tạo đồ.',
  'admin.items.boxCapacityEx':
    'Hòm đồ chứa tối đa {x} món (đang dùng {used}/{x} ô)',
  'admin.items.warehouseCapacityEx':
    'Kho đồ chứa tối đa {x} món (đang dùng {used}/{x} ô)',
  'admin.items.genReqLevelEx':
    'Món tạo ra yêu cầu tối thiểu GEAR Lv.{x} để trang bị',
  'admin.items.genQualityEx':
    'Chỉ số dòng roll đạt khoảng {x}% mức tối đa của bậc đó',
  'admin.items.genQtyEx':
    'Mỗi lần bấm tạo thêm {x} món vào Hòm đồ',
  // ADMIN-DESC-6: starter-event
  'admin.hint.starter-event.enabled':
    'Tự động gửi gói quà tân thủ (Thẻ, Voucher, Buff, Vật tư) khi vào game hoặc mở Gear.',
  'admin.hint.starter-event.menuBuffKind':
    'Chọn loại thẻ buff cần chèn thêm vào gói quà tân thủ.',
  'admin.hint.starter-event.menuBuffTier':
    'Chọn bậc thẻ buff trước khi bấm + để thêm vào danh sách quà.',
  'admin.hint.starter-event.menuSupply':
    'Chọn món vật tư cần chèn thêm vào gói quà tân thủ.',
  'admin.hint.starter-event.entryType':
    'Chọn nhóm vật phẩm tặng cho dòng quà này (Thẻ Credit/EXP, Huy chương, Voucher, Buff, Vật tư).',
  'admin.hint.starter-event.entryValue':
    'Chọn mệnh giá, bậc thẻ hoặc món vật tư cụ thể sẽ trao ở dòng này.',
  'admin.hint.starter-event.entryQty':
    'Số lượng vật phẩm của dòng này được phát trong mỗi lần nhận quà.',
  // ADMIN-DESC-6: starter-slots
  'admin.hint.starter-slots.template':
    'Mẫu trang bị: Chọn món trang bị mẫu sẽ cấp cho ô này trong bộ Starter.',
  'admin.hint.starter-slots.level':
    'Cấp: Cấp độ yêu cầu/cấp món đồ của ô này khi cấp bộ Starter.',
  'admin.hint.starter-slots.quality':
    'Chất lượng (%): Độ chuẩn chỉ số roll của trang bị Starter ở ô này.',
  'admin.starterSlots.levelEx':
    'Đồ ở ô này được tạo ở Lv.{x}',
  'admin.starterSlots.qualityEx':
    'Chỉ số dòng roll đạt {x}% mức tối đa của mẫu đồ',
  // ADMIN-DESC-7a: shop-stock
  'admin.hint.shop-stock.minStock':
    'Số trang bị ít nhất được bày trong mỗi đợt làm mới cửa hàng.',
  'admin.hint.shop-stock.maxStock':
    'Số trang bị nhiều nhất được bày trong mỗi đợt làm mới cửa hàng.',
  'admin.shopStock.minStockEx':
    'Mỗi lần restock có ít nhất {x} món trang bị',
  'admin.shopStock.maxStockEx':
    'Mỗi lần restock có tối đa {x} món trang bị',
  'admin.shopStock.priceMultEx':
    'Món giá gốc 1.000 CR → bán trong shop giá {val} CR',
  'admin.shopStock.rarityWeightEx':
    'Trọng số {x} quyết định tỉ lệ ra món độ hiếm này khi roll',
  // TEXT-FIX-1 C4: shop-wp-refresh
  'admin.hint.shop-wp-refresh.maxRefresh':
    'Số lần làm mới Chợ WP tối đa cho phép trong mỗi tháng thế giới.',
  'admin.hint.shop-wp-refresh.freeRefresh':
    'Số lần làm mới Chợ WP đầu tiên mỗi tháng có giá 0 WP.',
  'admin.hint.shop-wp-refresh.basePrice':
    'Giá WP cho lượt làm mới trả phí đầu tiên sau khi hết lượt miễn phí.',
  'admin.hint.shop-wp-refresh.stepPrice':
    'Số WP cộng thêm sau mỗi lần làm mới trả phí liên tiếp trong tháng.',
  'admin.wpRefresh.maxRefresh': 'Số lượt làm mới tối đa / tháng',
  'admin.wpRefresh.freeRefresh': 'Số lượt miễn phí đầu tháng',
  'admin.wpRefresh.basePrice': 'Giá lượt trả phí đầu tiên (WP)',
  'admin.wpRefresh.stepPrice': 'Bước tăng mỗi lượt thêm (WP)',
  'admin.wpRefresh.maxExPaid':
    'Tối đa {max} lần/tháng · tổng #{paidStart}–#{max} = {total} WP',
  'admin.wpRefresh.maxExFreeOnly':
    'Tối đa {max} lần/tháng · đều miễn phí (0 WP)',
  'admin.wpRefresh.freeEx': 'Miễn phí {free} lần đầu, từ lần {next} tính WP',
  'admin.wpRefresh.freeExNone':
    'Không có lượt miễn phí · lần 1 đã tính WP',
  'admin.wpRefresh.baseEx15': 'Lần làm mới thứ 15 trong tháng: {cost} WP',
  'admin.wpRefresh.stepEx': 'Lần #{n1}: {c1} WP → Lần #{n2}: {c2} WP (+{step} WP)',
  // ADMIN-DESC-7a: price-table
  'admin.hint.price-table.search':
    'Lọc nhanh danh sách vật tư hoặc thẻ kỹ năng trong bảng giá.',
  'admin.hint.price-table.overrideCr':
    'Giá ghi đè (CR): Ép giá mua cố định (CR) thay công thức mặc định; bỏ trống dùng giá gốc.',
  'admin.hint.price-table.overrideWp':
    'Giá ghi đè (WP): Ép giá mua cố định (WP) thay công thức mặc định; bỏ trống dùng giá gốc.',
  // ADMIN-DESC-7a: shop-module-drop
  'admin.hint.shop-module-drop.factorPct':
    'Xác suất rơi module nâng cấp thay cho trang bị thường sau trận thắng.',
  'admin.hint.shop-module-drop.shopCount':
    'Số module cố định bày thêm vào cửa hàng mỗi đợt làm mới.',
  'admin.hint.shop-module-drop.statWeights':
    'Trọng số quay ngẫu nhiên module cộng nhóm chỉ số này.',
  'admin.hint.shop-module-drop.traitWeights':
    'Trọng số quay ngẫu nhiên module mang đặc tính kỹ thuật này.',
  'admin.moduleDrop.factorPctEx':
    'Với {x}%, cứ 100 lượt rơi đồ có khoảng {x} module',
  'admin.moduleDrop.shopCountEx':
    'Mỗi đợt restock shop có thêm {x} module',
  'admin.moduleDrop.statWeightEx':
    'Trọng số {x} trên tổng quyết định tỉ lệ ra nhóm chỉ số này',
  'admin.moduleDrop.traitWeightEx':
    'Trọng số {x} trên tổng quyết định tỉ lệ ra đặc tính này',
  // ADMIN-DESC-7a: shop-force-add
  'admin.hint.shop-force-add.selectors':
    'Chọn vị trí, mẫu, bậc và độ hiếm của món đồ muốn ép thêm vào shop.',
  // ADMIN-DESC-7a: supply-shop
  'admin.hint.supply-shop.minTypes':
    'Số loại vật tư ít nhất xuất hiện trong shop Credit mỗi đợt.',
  'admin.hint.supply-shop.maxTypes':
    'Số loại vật tư nhiều nhất xuất hiện trong shop Credit mỗi đợt.',
  'admin.hint.supply-shop.minQty':
    'Số lượng tồn kho ít nhất cho mỗi loại vật tư khi restock.',
  'admin.hint.supply-shop.maxQty':
    'Số lượng tồn kho nhiều nhất cho mỗi loại vật tư khi restock.',
  'admin.hint.supply-shop.maxRefreshes':
    'Số lượt bấm làm mới shop vật tư bằng CR tối đa mỗi chu kỳ.',
  'admin.hint.supply-shop.refreshBaseCost':
    'Chi phí CR ban đầu cho lần bấm làm mới shop vật tư đầu tiên.',
  'admin.hint.supply-shop.wpPriceDivisor':
    'Số chia từ giá CR sang giá WP khi bán vật tư trong Chợ WP.',
  'admin.hint.supply-shop.wpMinTier':
    'Bậc vật tư nhỏ nhất được phép xuất hiện trong Chợ WP.',
  'admin.hint.supply-shop.wpDupWeight':
    'Trọng số ưu tiên giảm/tăng khả năng ra trùng loại vật tư ở Chợ WP.',
  'admin.hint.supply-shop.wpMaxCopies':
    'Giới hạn số ô tối đa cho cùng 1 loại vật tư trong 1 đợt Chợ WP.',
  'admin.supplyShop.minTypesEx':
    'Mỗi đợt shop Credit bày ít nhất {x} loại vật tư',
  'admin.supplyShop.maxTypesEx':
    'Mỗi đợt shop Credit bày tối đa {x} loại vật tư',
  'admin.supplyShop.minQtyEx':
    'Mỗi ô vật tư có ít nhất {x} bình',
  'admin.supplyShop.maxQtyEx':
    'Mỗi ô vật tư có tối đa {x} bình',
  'admin.supplyShop.maxRefreshesEx':
    'Người chơi làm mới shop vật tư tối đa {x} lần',
  'admin.supplyShop.refreshBaseCostEx':
    'Bấm làm mới lần đầu tốn {x} CR',
  'admin.supplyShop.wpPriceDivisorEx':
    'Món giá 1.000 CR → quy đổi còn khoảng {val} WP',
  'admin.supplyShop.wpMinTierEx':
    'Chợ WP chỉ bán vật tư từ bậc T{x} trở lên',
  'admin.supplyShop.wpDupWeightEx':
    'Trọng số {x} điều chỉnh độ lặp lại cùng loại trong Chợ WP',
  'admin.supplyShop.wpMaxCopiesEx':
    'Cùng 1 loại vật tư xuất hiện tối đa {x} ô trong Chợ WP',
  'admin.hint.crate-shop.chancePct':
    'Xác suất mỗi ô hàng trống xuất hiện Hòm tiếp tế khi restock.',
  'admin.hint.crate-shop.maxSlots':
    'Số ô hàng có thể quay ra Hòm tiếp tế trong mỗi đợt restock.',
  'admin.hint.crate-shop.maxPerSlot':
    'Số lượng hòm ngẫu nhiên trên mỗi ô hòm xuất hiện (từ 1 trở lên).',
  'admin.hint.crate-shop.price':
    'Giá bán cố định cho 1 Hòm tiếp tế trên quầy WP hoặc quầy Credit.',
  'admin.hint.crate-shop.factorEnabled':
    'Tự tính giá hòm Credit theo phần trăm giá trị ước tính ở cấp hiện tại.',
  'admin.hint.crate-shop.factorPct':
    'Phần trăm nhân với giá trị kỳ vọng của hòm để ra giá bán Credit.',
  'admin.hint.card-shop.enabled':
    'Bật quầy bán thẻ mở khóa kỹ năng bằng War Points trong Chợ WP.',
  'admin.hint.card-shop.baseRatePct':
    'Tỉ lệ xuất hiện cơ bản của thẻ kỹ năng mở khóa ở cấp 1.',
  'admin.hint.card-shop.stepPct':
    'Mức giảm % tỉ lệ xuất hiện sau mỗi nấc cấp mở khóa kỹ năng.',
  'admin.hint.card-shop.stepLevels':
    'Số cấp mở khóa kỹ năng tương ứng với 1 nấc giảm tỉ lệ.',
  'admin.hint.card-shop.minRatePct':
    'Tỉ lệ xuất hiện thấp nhất để thẻ cấp cao vẫn có cơ hội lên kệ.',
  'admin.hint.card-shop.chestsEnabled':
    'Cho phép xuất hiện rương mở ngẫu nhiên nhiều thẻ kỹ năng.',
  'admin.hint.card-shop.chestFactor':
    'Hệ số nhân tỉ lệ xuất hiện rương so với tỉ lệ nền của thẻ.',
  'admin.hint.card-shop.chestPriceMult':
    'Hệ số nhân giá WP của rương so với tổng giá thẻ bên trong.',
  'admin.hint.buff-cards.battlesPerCard':
    'Số trận chiến được hưởng buff mỗi khi kích hoạt 1 thẻ.',
  'admin.hint.buff-cards.maxStackBattles':
    'Tổng số trận buff tích dồn cho phép cho cùng một loại thẻ.',
  'admin.hint.buff-cards.priceMult':
    'Hệ số nhân trực tiếp vào giá WP gốc của toàn bộ thẻ buff.',
  'admin.hint.buff-cards.shopRates':
    'Tỉ lệ xuất hiện thẻ buff T1, mức giảm theo bậc và tỉ lệ sàn.',
  'admin.hint.buff-cards.tablePercent':
    'Phần trăm tăng chỉ số (hoặc +EXP) của từng loại thẻ buff theo bậc.',
  'admin.hint.buff-cards.tableWp':
    'Giá WP gốc trước khi nhân hệ số của từng loại thẻ buff theo bậc.',
  'admin.hint.buff-cards.giftSelect':
    'Chọn loại thẻ buff và bậc muốn cấp thử vào túi người chơi.',
  'admin.hint.buff-cards.giftQty':
    'Số lượng thẻ buff cấp thêm ngay vào túi khi bấm Tặng thẻ.',
  'admin.hint.card-tiers-medals.expValues':
    'Lượng EXP nhận được khi dùng Thẻ EXP bậc T1–T5.',
  'admin.hint.card-tiers-medals.expMaxLevels':
    'Mức cấp Gear còn được nhận trọn EXP từ thẻ bậc T1–T5.',
  'admin.hint.card-tiers-medals.creditValues':
    'Lượng Credit nhận được khi dùng Thẻ Credit bậc T1–T5.',
  'admin.hint.card-tiers-medals.previewWastePct':
    'Ngưỡng cảnh báo lãng phí EXP khi dùng thẻ sắp vượt cấp.',
  'admin.hint.card-tiers-medals.showMonthReport':
    'Bật/tắt bảng báo cáo thu nhập WP & huy chương mỗi đầu tháng mới.',
  'admin.hint.card-tiers-medals.medalWp':
    'Số War Points nhận được khi đổi Huy chương bậc T1–T5.',
  'admin.hint.card-tiers-medals.bmWeights':
    'Trọng số xuất hiện Huy chương bậc này khi quầy chợ đen mở bán.',
  'admin.hint.card-tiers-medals.blackMarket':
    'Xác suất ra Huy chương ở chợ đen và đơn giá CR cho mỗi 1 WP.',
  'admin.hint.card-tiers-medals.salaryFormula':
    'Thông số công thức tính lương WP hằng tháng theo số căn cứ giữ.',
  'admin.hint.card-tiers-medals.medalDrops':
    'Số lượng huy chương thưởng mỗi tháng từ căn cứ chính và căn cứ phụ.',
  'admin.hint.card-tiers-medals.tierUnlock':
    'Ngưỡng % bản đồ hoặc số căn cứ cần chiếm để mở rớt huy chương T3–T5.',
  'admin.hint.vouchers.createKind':
    'Chọn loại voucher mới sẽ quy đổi sang Credit hay EXP.',
  'admin.hint.vouchers.createFields':
    'Mệnh giá nhận được, trọng số quay và số lượng bày bán mỗi đợt.',
  'admin.hint.vouchers.tableWeight':
    'Trọng số quay xuất hiện của voucher này trong Chợ WP (0 = tắt).',
  'admin.hint.vouchers.tableMaxStock':
    'Số lượng voucher này có thể mua trong 1 đợt restock.',
  'admin.voucher.tableMaxStockEx':
    'Mỗi đợt restock bày bán 1–{x} voucher này',
  'admin.hint.frame-fx.maxTotal':
    'Số khung tàu phát hiệu ứng cùng một nhịp trong trận.',
  'admin.hint.frame-fx.fontScalePct':
    'Tỉ lệ phần trăm (0–100%) thu phóng chữ nổi trên khung tàu; không đổi cỡ số bay trên thẻ.',
  'admin.hint.card-popup.staggerMs':
    'Khoảng chờ (mili-giây) giữa 2 popup số sát thương/hồi phục liên tiếp.',
  'admin.cardPopup.staggerMsEx':
    '2 popup ra cùng nhịp bay cách nhau {x} ms',
  'admin.hint.card-popup.flightMs':
    'Tổng thời gian (mili-giây) mỗi popup bay từ lúc hiện tới khi biến mất.',
  'admin.cardPopup.flightMsEx':
    'Mỗi popup hiện trên màn hình trong {x} ms',
  'admin.hint.card-popup.maxConcurrent':
    'Số popup được phép hiển thị đồng thời trên một khung tàu.',
  'admin.cardPopup.maxConcurrentEx':
    'Cho phép hiện cùng lúc {x} popup trên 1 khung tàu',
  'admin.hint.card-popup.zoneWidthPct':
    'Tỉ lệ chiều rộng vùng phát popup so với khung thẻ tàu.',
  'admin.cardPopup.zoneWidthEx':
    'Khung rộng 200px → vùng popup rộng {px}px',
  'admin.hint.card-popup.zoneHeightPct':
    'Tỉ lệ chiều cao vùng phát popup so với khung thẻ tàu.',
  'admin.cardPopup.zoneHeightEx':
    'Khung cao 100px → vùng popup cao {px}px',
  'admin.hint.card-popup.startScalePct':
    'Kích thước ban đầu của popup so với cỡ chữ chuẩn khi vừa xuất hiện.',
  'admin.hint.card-popup.endScalePct':
    'Kích thước popup ở cuối quãng bay trước khi mờ dần.',
  'admin.hint.card-popup.lanesEnabled':
    'Tách popup mất/hồi HP, Khiên, Buff và Debuff sang các vùng cố định riêng.',
  'admin.hint.card-popup.laneMap':
    'Chọn ô vùng cố định trên thẻ tàu nơi loại popup này xuất hiện.',
  'admin.hint.card-popup.fontMinPx':
    'Cỡ chữ (px) dưới hạn của popup khi thẻ tàu bị thu hẹp.',
  'admin.hint.card-popup.fontNormalPx':
    'Cỡ chữ (px) mặc định của popup trên khung kích thước bình thường.',
  'admin.hint.card-popup.fontMaxPx':
    'Cỡ chữ (px) cho các popup đòn chí mạng hoặc số lớn.',
  'admin.hint.card-popup.radarStartScalePct':
    'Kích thước (%) ban đầu của số popup trên lưới radar 2D khi vừa hiện.',
  'admin.cardPopup.radarStartScaleEx':
    'Cỡ gốc 14px → vừa hiện trên radar cỡ {px}px',
  'admin.hint.card-popup.radarSmallScalePct':
    'Kích thước (%) cuối của số popup trên radar ở trận quy mô lớn.',
  'admin.cardPopup.radarSmallScaleEx':
    'Cỡ gốc 14px → trận đông tàu co còn {px}px',
  'admin.hint.card-popup.radarLargeScalePct':
    'Kích thước (%) cuối của số popup trên radar ở trận ít tàu.',
  'admin.cardPopup.radarLargeScaleEx':
    'Cỡ gốc 14px → trận ít tàu phóng thành {px}px',
  'admin.hint.card-popup.radarBigMaxUnits':
    'Ngưỡng số tàu dùng tỉ lệ popup lớn trên radar; nhiều tàu hơn dùng tỉ lệ nhỏ.',
  'admin.cardPopup.radarBigMaxUnitsEx':
    'Trận từ {x} tàu trở xuống dùng popup cỡ lớn',
  'admin.hint.card-frames.desktop':
    'Số khung thẻ tàu xếp trên 1 hàng ở màn hình máy tính.',
  'admin.hint.card-frames.phone':
    'Số khung thẻ tàu xếp trên 1 hàng ở màn hình điện thoại.',
  'admin.statusDefaults.rowsEx':
    'Hiện {x} hàng badge trạng thái trên thẻ trước khi ẩn gọn',
  'admin.hint.log-rounds.recent':
    'Số vòng đấu mới nhất tự động mở rộng trong nhật ký chiến đấu.',
  'admin.noticeBanner.durationEx':
    '{x} giây: thông báo hiện {x} giây rồi tự tắt (nút × vẫn đóng ngay)',
  'admin.noticeBanner.durationOffEx':
    '0 giây: thông báo không tự tắt (nút × vẫn đóng ngay)',
  'admin.bannerOpacityPct': 'Độ đậm nền thông báo / banner (%)',
  'admin.fieldDesc.bannerOpacityPct':
    'Độ đậm của nền các thông báo và banner nổi (0% = trong suốt hoàn toàn, 100% = đặc hoàn toàn); chữ và viền vẫn rõ.',
  'admin.hint.noticeBanner.opacity':
    'Chỉ chỉnh độ mờ của lớp nền, không làm mờ chữ, biểu tượng hoặc viền khung.',
  'admin.noticeBanner.opacityEx':
    '{x}%: nền thông báo hơi trong suốt, thấy mờ phần nội dung phía sau; 100% = đặc hoàn toàn',
  'admin.noticeBanner.resetBtn': 'Khôi phục mặc định',
  'admin.extraInfo.toggleLabel': 'Hiện thông tin bổ sung cho người chơi',
  'admin.hint.player-extra-info.toggle':
    'Bật để hiện chú thích thời gian thật, chu kỳ sự kiện, tỉ lệ chia quỹ và công thức nội bộ.',
  'admin.extraInfo.exOff':
    'Tắt: ẩn chữ như (≈ 2 phút thật), Chu kỳ..., (chia 70/25/5), (chỉ để xem)',
  'admin.extraInfo.exOn':
    'Đang bật: hiện thêm (≈ N phút thật), Chu kỳ..., (chia X/Y/Z), (chỉ để xem) và công thức',
  'admin.noticeBanner.resetDone':
    'Đã khôi phục mặc định cấu hình Thông báo (5 giây, 80%).',
  'admin.hint.formation-capacities.rowMax':
    'Số tàu được phép xếp vào mỗi hàng trong đội hình chiến đấu.',
  'admin.hint.formation-capacities.rowMin':
    'Số tàu ít nhất bắt buộc có ở hàng này trước khi tự động điền hàng khác.',
  'admin.hint.formation-modifiers.def':
    'Phần trăm cộng/trừ chỉ số Phòng thủ cho tàu đứng ở hàng này.',
  'admin.formation.modDefEx':
    'DEF gốc 100 → Tiền {f}, Trung {m}, Hậu {b}',
  'admin.hint.formation-modifiers.dmg':
    'Phần trăm cộng/trừ sát thương đòn đánh của tàu đứng ở hàng này.',
  'admin.formation.modDmgEx':
    'Đòn 1.000 ST → Tiền {f}, Trung {m}, Hậu {b} ST',
  'admin.hint.formation-modifiers.rangedDmg':
    'Phần trăm cộng/trừ sát thương nhận vào từ chiêu tầm xa ở hàng này.',
  'admin.formation.modRangedEx':
    'Nhận 1.000 ST tầm xa → Tiền {f}, Trung {m}, Hậu {b} ST',
  'admin.liveBattle.skipRoundEx':
    'Bấm Bỏ qua → trận đấu tua nhanh tới Vòng {x}',
  'admin.hint.supply-give-test.item':
    'Chọn loại Hòm vật tư hoặc bình vật tư muốn cấp thẳng vào túi.',
  'admin.hint.supply-give-test.qty':
    'Số lượng vật tư cấp thêm mỗi lần bấm nút Cấp.',
  'admin.hint.system-save.importJson':
    'Dán chuỗi JSON dữ liệu lưu đã xuất trước đó rồi bấm Nhập save để khôi phục.',
  'admin.hint.contentSource.mode':
    'Chọn lấy dữ liệu Thư viện từ kênh ổn định, bản thử nghiệm hay tag cố định.',
  'admin.hint.contentSource.tag':
    'Chọn mã phát hành cụ thể khi khóa Thư viện về một phiên bản cố định.',
  'summary.starterSupportLine': 'Hỗ trợ chiến binh VSS: {parts}',
  'summary.starterSupportLossPart': '+{exp} EXP (mất {hp} HP × {ratio})',
  'summary.starterSupportWinPart': '+{exp} EXP (thắng {winExp} × {pct}%)',
  'eventUi.starterSupportCapLine':
    'Hỗ trợ tới cấp {maxLevel} · GEAR đang dùng cấp {gearLevel}',
  'admin.starterSupport.sectionTitle': 'Hỗ trợ chiến binh VSS',
  'admin.starterSupport.sectionDesc':
    'Cộng thêm EXP theo máu mất và % EXP thắng cho GEAR dưới cấp hỗ trợ.',
  'admin.starterSupport.enabled': 'Bật hỗ trợ chiến binh VSS',
  'admin.starterSupport.resetBtn': 'Khôi phục mặc định',
  'admin.starterSupport.resetDone': 'Đã khôi phục mặc định Hỗ trợ chiến binh VSS.',
  'admin.starterSupport.lossHpRatio': 'EXP theo HP mất (hệ số)',
  'admin.starterSupport.winExpPct': '% EXP thắng cộng thêm',
  'admin.starterSupport.baseLevel': 'Cấp gốc',
  'admin.starterSupport.worldLevel': 'Cấp thế giới (nhập tay)',
  'admin.starterSupport.worldLevelPct': '% cấp thế giới được tính',
  'admin.starterSupport.includeRetreat': 'Tính cả khi rút lui',
  'admin.hint.starterSupport.lossHpRatio':
    'Hệ số nhân trên lượng máu tàu (HP) bị mất trong trận.',
  'admin.hint.starterSupport.winExpRatio':
    'Phần trăm EXP gốc nhận thêm khi thắng (nhập 50 = hệ số 0,5).',
  'admin.hint.starterSupport.baseLevel':
    'Mức cấp nền của ngưỡng cấp tối đa được hỗ trợ.',
  'admin.hint.starterSupport.worldLevel':
    'Cấp thế giới nhập tay để cộng thêm vào ngưỡng hỗ trợ.',
  'admin.hint.starterSupport.worldLevelPct':
    'Tỷ lệ phần trăm của Cấp thế giới được cộng vào Cấp gốc.',
  'admin.hint.starterSupport.includeRetreat':
    'Khi bật, rút lui vẫn nhận phần EXP hỗ trợ theo máu tàu đã mất.',
  'admin.starterSupport.lossHpEx': 'Mất {hp} HP → +{exp} EXP',
  'admin.starterSupport.winExpEx': 'Thắng nhận {winExp} EXP → +{exp} EXP',
  'admin.starterSupport.baseLevelEx': 'Cấp gốc = {base}',
  'admin.starterSupport.worldLevelEx': 'Cấp thế giới {world} × {pct}% = +{bonus} cấp',
  'admin.starterSupport.worldLevelPctEx': '{world} × {pct}% = +{bonus} cấp ngưỡng',
  'admin.starterSupport.liveCapLine':
    'Cấp tối đa = {base} + {world} × {pct}% = {maxLevel} (GEAR dưới cấp {maxLevel} mới được hỗ trợ)',
  'admin.starterSupport.liveExpLine':
    'Thua mất {hp} HP → +{lossExp} EXP · Thắng nhận {winExp} EXP → +{winBonus} EXP',
  'worldNews.intel_merchant_arrived':
    'Thương nhân tình báo xuất hiện (ở lại {days} ngày)',
  'worldNews.intel_merchant_sold_out':
    'Thương nhân tình báo đã bán hết hàng và rời đi.',
  'worldNews.intel_merchant_left': 'Thương nhân tình báo đã rời đi.',
  'admin.worldLevel.sectionTitle': 'Cấp thế giới',
  'admin.worldLevel.sectionDesc':
    'Cấp chung của thế giới = trung bình cấp các quốc gia; mỗi quốc gia tính từ thời gian, đội GEAR và lãnh thổ. Dùng cho Hỗ trợ chiến binh VSS và cấp tối thiểu của địch.',
  'admin.worldLevel.resetBtn': 'Khôi phục mặc định',
  'admin.worldLevel.resetDone': 'Đã khôi phục mặc định Cấp thế giới.',
  'admin.worldLevel.none': 'Không có',
  'admin.worldLevel.liveDisabled':
    'Cấp thế giới đang tắt: Hỗ trợ VSS dùng số nhập tay và cấp địch dùng luật BR-2 như hiện tại.',
  'admin.worldLevel.liveRookieLine':
    'Đang giai đoạn tân thủ (năm {year}/{startAfterYears}): chưa tính cấp thế giới',
  'admin.worldLevel.liveActiveLine':
    'Hiện tại: Năm {year} · Cấp thế giới {world} (phe ta {ally} · phe địch {enemy}) · địch tối thiểu cấp {floor} trong {kinds} (không quá TB đội +{gapMax}) · Hỗ trợ VSS tới cấp {supportCap}',
  'admin.worldLevel.enabled': 'Bật Cấp thế giới',
  'admin.hint.worldLevel.enabled':
    'Bật để tự động tính Cấp thế giới sau giai đoạn tân thủ; tắt để giữ nguyên toàn bộ luật cũ.',
  'admin.worldLevel.enabledExActive':
    'Đang hoạt động: Cấp thế giới hiện là {world}.',
  'admin.worldLevel.enabledExWaiting':
    'Đang bật nhưng còn giai đoạn tân thủ (năm {year}/{start}): chưa áp dụng.',
  'admin.worldLevel.enabledExOff': 'Đang tắt: không can thiệp Hỗ trợ VSS hay cấp địch.',
  'admin.worldLevel.startAfterYears': 'Bắt đầu sau số năm',
  'admin.hint.worldLevel.startAfterYears':
    'Từ năm 0 đến mốc này là giai đoạn tân thủ, chưa tính Cấp thế giới.',
  'admin.worldLevel.startAfterYearsEx':
    'Năm 0–{start} là giai đoạn tân thủ: chưa tính, chưa hiện (hiện tại năm {currYear})',
  'admin.worldLevel.timeBase': 'Mốc thời gian ban đầu',
  'admin.hint.worldLevel.timeBase':
    'Điểm nền của phần thời gian (T) ngay khi vượt mốc tân thủ.',
  'admin.worldLevel.perYear': 'Tăng thêm mỗi năm',
  'admin.hint.worldLevel.perYear':
    'Số cấp cộng thêm vào phần thời gian (T) cho mỗi năm vượt mốc tân thủ.',
  'admin.worldLevel.timeFormulaEx':
    'Năm {year} → {base} + {perYear} × {delta} = {total}',
  'admin.worldLevel.gearTopN': 'Top N GEAR sở hữu',
  'admin.hint.worldLevel.gearTopN':
    'Phe địch tạm dùng cùng số này cho tới khi có hạm đội địch',
  'admin.worldLevel.plusGear': 'Cộng/trừ thêm vào phần GEAR',
  'admin.hint.worldLevel.plusGear':
    'Số cộng thêm vào TB top N GEAR (có thể nhập số âm để giảm; mỗi quốc gia vẫn không thấp hơn phần thời gian).',
  'admin.worldLevel.gearFormulaEx':
    'GEAR {gears} → TB {avg} {plus} = {total}',
  'admin.worldLevel.territory.enabled': 'Tính phần lãnh thổ',
  'admin.hint.worldLevel.territory.enabled':
    'Khi tắt, phần lãnh thổ = 0 cho mọi quốc gia (bỏ qua số cộng cuối).',
  'admin.worldLevel.territory.enabledEx':
    'Phần lãnh thổ hiện tại: phe ta {ally} · phe địch {enemy}',
  'admin.worldLevel.territory.mode': 'Cách tính lãnh thổ',
  'admin.hint.worldLevel.territory.mode':
    'Chọn tính theo số căn cứ chiếm được từ phe kia hoặc theo mỗi 10% lãnh thổ đang nắm giữ.',
  'admin.worldLevel.territory.modePerBase': 'Theo số căn cứ chiếm được',
  'admin.worldLevel.territory.modePerTenPct': 'Theo mỗi 10% lãnh thổ đang giữ',
  'admin.worldLevel.territory.perBaseLevels': 'Cấp / 1 căn cứ chiếm',
  'admin.hint.worldLevel.territory.perBaseLevels':
    'Số cấp cộng thêm cho mỗi căn cứ chiếm được từ đối phương ở chế độ theo căn cứ.',
  'admin.worldLevel.territory.perBaseEx':
    'Phe ta chiếm {captured} căn cứ × {perBase} {plus} = {total}',
  'admin.worldLevel.territory.perTenPctLevels': 'Cấp / mỗi 10% lãnh thổ',
  'admin.hint.worldLevel.territory.perTenPctLevels':
    'Số cấp cộng thêm cho mỗi mốc 10% tổng số căn cứ bản đồ mà phe đó đang giữ.',
  'admin.worldLevel.territory.perTenPctEx':
    'Phe ta giữ {pct}% ({buckets} mốc 10%) × {perTen} {plus} = {total}',
  'admin.worldLevel.territory.plusFinal': 'Cộng/trừ cuối phần lãnh thổ',
  'admin.hint.worldLevel.territory.plusFinal':
    'Số cộng thêm vào kết quả phần lãnh thổ (có thể âm; kết quả luôn ≥ 0).',
  'admin.worldLevel.territory.plusFinalEx':
    'Sau cộng/trừ (không âm): phe ta {ally} · phe địch {enemy}',
  'admin.worldLevel.weights.timePct': 'Trọng số thời gian (%)',
  'admin.hint.worldLevel.weights.timePct':
    'Phần trăm phần thời gian (T) đóng góp vào cấp quốc gia.',
  'admin.worldLevel.weights.playerPct': 'Trọng số đội GEAR (%)',
  'admin.hint.worldLevel.weights.playerPct':
    'Phần trăm phần đội GEAR đóng góp vào cấp quốc gia.',
  'admin.worldLevel.weights.territoryPct': 'Trọng số lãnh thổ (%)',
  'admin.hint.worldLevel.weights.territoryPct':
    'Phần trăm phần lãnh thổ đóng góp vào cấp quốc gia (có thể > 100%).',
  'admin.worldLevel.weights.partEx':
    '{base} × {pct}% = {contrib} cấp đóng góp',
  'admin.worldLevel.neverDecrease': 'Không bao giờ giảm (giữ đỉnh)',
  'admin.hint.worldLevel.neverDecrease':
    'Bán GEAR / mất căn cứ không làm giảm; số cộng thêm âm vẫn giảm được nhưng không thấp hơn phần thời gian',
  'admin.worldLevel.neverDecreaseEx':
    'Đỉnh đã ghi nhận: TB GEAR {peakGear} · phe ta chiếm {peakAlly} · phe địch chiếm {peakEnemy}',
  'admin.worldLevel.useForStarterSupport': 'Dùng cho Hỗ trợ chiến binh VSS',
  'admin.hint.worldLevel.useForStarterSupport':
    'Khi Cấp thế giới đang hoạt động, thay thế số nhập tay trong Hỗ trợ chiến binh VSS.',
  'admin.worldLevel.useForStarterSupportEx':
    'Hỗ trợ VSS tới cấp {cap} ({source})',
  'admin.worldLevel.sourceAuto': 'từ Cấp thế giới {world}',
  'admin.worldLevel.sourceManual': 'từ số nhập tay {world}',
  'admin.worldLevel.enemyFloor.enabled': 'Bật cấp tối thiểu của địch',
  'admin.hint.worldLevel.enemyFloor.enabled':
    'Nâng cấp địch thường lên tối thiểu theo Cấp thế giới trong các loại trận đã chọn (không áp dụng Thủ hộ/boss).',
  'admin.worldLevel.enemyFloor.enabledEx':
    'Với Cấp thế giới {world}: cấp địch tối thiểu = {floor}',
  'admin.worldLevel.enemyFloor.pct': '% Cấp thế giới làm sàn địch',
  'admin.hint.worldLevel.enemyFloor.pct':
    'Tỷ lệ phần trăm của Cấp thế giới làm cấp tối thiểu cho địch.',
  'admin.worldLevel.enemyFloor.pctEx':
    'Cấp thế giới {world} × {pct}% = cấp địch tối thiểu {floor}',
  'admin.worldLevel.enemyFloor.gapMax': 'Trần lệch tối đa trên TB đội ta',
  'admin.hint.worldLevel.enemyFloor.gapMax':
    'Sàn địch không bao giờ kéo cấp địch vượt quá TB đội phe ta + mốc này.',
  'admin.worldLevel.enemyFloor.gapMaxEx':
    'Cấp địch tối thiểu {floor} nhưng không quá TB đội ta + {gapMax}: đội TB {anchor} → địch tối đa {capped}',
  'admin.worldLevel.enemyFloor.kinds': 'Loại trận áp dụng sàn địch',
  'admin.hint.worldLevel.enemyFloor.kinds':
    'Chỉ các loại trận được tick mới áp dụng cấp tối thiểu của địch.',
  'admin.worldLevel.enemyFloor.kindsEx': 'Đang áp dụng cho: {kinds}',
  'admin.worldLevel.kind.assault': 'Tấn công',
  'admin.worldLevel.kind.defend': 'Phòng thủ',
  'admin.worldLevel.kind.patrol': 'Tuần tra',
  'admin.worldLevel.kind.pirate': 'Diệt cướp biển',
  'admin.worldLevel.kind.mission': 'Nhiệm vụ',
  'admin.worldLevel.kind.event': 'Sự kiện',
  'command.overview.worldLevelTitle': 'Cấp thế giới',
  'command.overview.worldLevelYear': '(Năm {year})',
  'command.overview.worldLevelNations': '{allyName} {allyValue} · {enemyName} {enemyValue}',
  'command.overview.worldLevelEnemyFloor': 'Địch trong {kinds}: tối thiểu cấp {floor}',
  'prestage.worldLevelFloorLine': 'Cấp thế giới {worldLevel} · địch tối thiểu cấp {enemyFloor}',
  'worldNews.world_level': 'Cấp thế giới tăng lên {level}',
  'worldNews.capture':
    '{winner} chiếm {sector}: công trình −{buildingsPct}%, quỹ −{fundCrPct}% CR (tẩu tán {evacuatedCr} CR về quỹ {loser}), {wpPart}, dân −{popPct}%',
  'worldNews.captureWpAll': 'WP quỹ mất hết',
  'worldNews.captureWpPct': 'WP quỹ −{fundWpPct}%',
  'worldNews.captureFactionAllied': 'Phe ta',
  'worldNews.captureFactionHostile': 'Phe địch',
  'worldNews.takeover_start':
    'Bắt đầu tiếp quản {sector} (tối đa {days} ngày)',
  'worldNews.takeover_step':
    'Tiếp quản: sửa chữa siêu cấp {step}/{total} +{hpPct}% HP, +{shieldPct}% khiên ({mode})',
  'worldNews.takeover_mode_player': 'chỉ huy bấm',
  'worldNews.takeover_mode_auto': 'tự động',
  'worldNews.takeover_done_early':
    'Xong tiếp quản {sector} sau {days} ngày: HP {hpPct}%, khiên {shieldPct}%',
  'worldNews.takeover_done_timeout':
    'Hết {days} ngày tiếp quản: HP {hpPct}%, khiên {shieldPct}%',
  'worldNews.takeover_unused_suffix': ' (còn {count} lượt chưa dùng)',
  'takeover.statusPrefix': 'Đang tiếp quản (còn {days} ngày)',
  'takeover.badgeLabel': 'Tiếp quản',
  'takeover.repairBtnReady':
    'Sửa chữa siêu cấp (còn {available}/{max} lượt · +{pct}% HP, +{pct}% khiên)',
  'takeover.repairBtnNext':
    'Sửa chữa siêu cấp (hết lượt · lượt tiếp theo ngày {nextDay}, còn {leftDays} ngày)',
  'takeover.repairBtnFull': 'Sửa chữa siêu cấp (căn cứ đã đầy)',
  'takeover.autoUseHint':
    'Tự dùng 1 lượt khi HP và khiên trung bình dưới {pct}%',
  'takeover.repairFlash': 'Đã sửa chữa siêu cấp (còn {available}/{max} lượt)',
  'captureBanner.alliedWon':
    '{nation} đã giành lại {sector} thành công và bắt đầu tiếp quản căn cứ',
  'captureBanner.enemyWon':
    '{nation} đã chiếm đóng {sector} thành công và bắt đầu tiếp quản căn cứ',
  'rookieBoost.cardName': 'Thẻ nâng cấp tân binh (huyền thoại)',
  'rookieBoost.cardDesc':
    'Thẻ module chức năng hỗ trợ nâng cấp GEAR lên một cấp nhất định.',
  'rookieBoost.bannerAdded':
    'Thẻ nâng cấp tân binh (huyền thoại) đã được thêm vào hòm đồ của bạn',
  'admin.rookieBoost.sectionTitle': 'Thẻ nâng cấp tân binh',
  'admin.rookieBoost.sectionDesc':
    'Thẻ huyền thoại giúp GEAR cấp thấp đuổi kịp Cấp thế giới, tự tặng theo mốc/mở khóa và mở bán hiếm trong cửa hàng WP.',
  'admin.rookieBoost.resetBtn': 'Khôi phục mặc định',
  'admin.rookieBoost.resetDone': 'Đã khôi phục mặc định Thẻ nâng cấp tân binh.',
  'admin.rookieBoost.stockPresentLine':
    'Hàng hiếm cửa hàng WP: đang mở bán · còn {months} tháng · {refreshes} lần làm mới · giá {wp} WP + {cr} CR',
  'admin.rookieBoost.stockEmptyLine':
    'Hàng hiếm cửa hàng WP: hiện chưa xuất hiện.',
  'admin.rookieBoost.ownedLine':
    'Số thẻ trong hòm đồ chỉ huy hiện tại: {count}',
  'admin.rookieBoost.enabled': 'Bật Thẻ nâng cấp tân binh',
  'admin.hint.rookieBoost.enabled':
    'Bật để cho phép dùng thẻ, tự tặng thẻ theo mốc/mở khóa và mở bán hiếm trong cửa hàng WP.',
  'admin.rookieBoost.enabledExOn':
    'Đang bật: Cấp thế giới {world} × {pct}% = mục tiêu cấp {target}.',
  'admin.rookieBoost.enabledExOff':
    'Đang tắt: không thể dùng thẻ, không tự tặng và không xuất hiện hàng hiếm.',
  'admin.rookieBoost.pct': '% Cấp thế giới làm cấp mục tiêu',
  'admin.hint.rookieBoost.pct':
    'Thẻ nâng GEAR lên floor(Cấp thế giới × %), không vượt quá GEAR cao nhất đang sở hữu và trần cấp tối đa.',
  'admin.rookieBoost.pctEx': 'Cấp thế giới {world} × {pct}% = {target}',
  'admin.rookieBoost.giftAtWorldLevel': 'Mốc Cấp thế giới tự tặng lần đầu',
  'admin.hint.rookieBoost.giftAtWorldLevel':
    'Khi Cấp thế giới lần đầu đạt mốc này, hệ thống tặng thẻ 1 lần cho mỗi GEAR phe ta đang thấp hơn cấp mục tiêu.',
  'admin.rookieBoost.giftAtWorldLevelEx':
    'Khi Cấp thế giới đạt {world} (mục tiêu cấp {target}), hệ thống kiểm tra và tặng 1 lần duy nhất.',
  'admin.rookieBoost.giftPerLowGear': 'Số thẻ tặng / mỗi GEAR cấp thấp',
  'admin.hint.rookieBoost.giftPerLowGear':
    'Số thẻ cộng thêm cho từng GEAR phe ta có cấp < cấp mục tiêu khi chạm mốc lần đầu.',
  'admin.rookieBoost.giftPerLowGearEx':
    'Có {gears} GEAR dưới mục tiêu × {perGear} = tặng {total} thẻ.',
  'admin.rookieBoost.unlockGiftMinWorldLevel':
    'Cấp thế giới tối thiểu để tặng khi mở GEAR mới',
  'admin.hint.rookieBoost.unlockGiftMinWorldLevel':
    'Khi chỉ huy mở khóa GEAR mới lúc Cấp thế giới đạt mốc này trở lên, hệ thống tặng kèm thẻ.',
  'admin.rookieBoost.unlockGiftMinWorldLevelEx':
    'Mở GEAR mới khi Cấp thế giới ≥ {world} → tặng {count} thẻ.',
  'admin.rookieBoost.unlockGiftCount': 'Số thẻ tặng khi mở GEAR mới',
  'admin.hint.rookieBoost.unlockGiftCount':
    'Số thẻ tặng cho chỉ huy mỗi lần mở khóa GEAR mới đủ điều kiện.',
  'admin.rookieBoost.unlockGiftCountEx':
    'Mỗi lần mở khóa GEAR mới đủ mốc sẽ nhận +{count} thẻ vào hòm đồ.',
  'admin.rookieBoost.shop.enabled': 'Mở bán hiếm trong cửa hàng WP',
  'admin.hint.rookieBoost.shop.enabled':
    'Mỗi lần làm mới cửa hàng WP sẽ quay xác suất xuất hiện 1 suất thẻ hiếm (không ảnh hưởng các dòng hàng khác).',
  'admin.rookieBoost.shop.enabledExOn':
    'Đang bật: khi xuất hiện cần trả đủ {wp} WP và {cr} CR để mua 1 thẻ.',
  'admin.rookieBoost.shop.enabledExOff':
    'Đang tắt: làm mới cửa hàng WP sẽ không quay ra thẻ hiếm.',
  'admin.rookieBoost.shop.chancePct': 'Tỷ lệ xuất hiện mỗi lần làm mới (%)',
  'admin.hint.rookieBoost.shop.chancePct':
    'Xác suất xuất hiện hàng hiếm khi làm mới cửa hàng WP (0–100, hỗ trợ số thập phân).',
  'admin.rookieBoost.shop.chancePctEx':
    '{pct}% ≈ 1 lần mỗi {avg} lần làm mới',
  'admin.rookieBoost.shop.chancePctZeroEx': '0% → không bao giờ xuất hiện.',
  'admin.rookieBoost.shop.priceWp': 'Giá bán (WP)',
  'admin.hint.rookieBoost.shop.priceWp':
    'Số WP cần trả (phải đủ cả WP và CR mới mua được).',
  'admin.rookieBoost.shop.priceWpEx':
    'Cần {wp} WP (và {cr} CR) để mua 1 thẻ hiếm.',
  'admin.rookieBoost.shop.priceCr': 'Giá bán (CR)',
  'admin.hint.rookieBoost.shop.priceCr':
    'Số CR cần trả (phải đủ cả WP và CR mới mua được).',
  'admin.rookieBoost.shop.priceCrEx':
    'Cần {cr} CR (và {wp} WP) để mua 1 thẻ hiếm.',
  'admin.rookieBoost.shop.stayMonths': 'Số tháng lưu lại cửa hàng',
  'admin.hint.rookieBoost.shop.stayMonths':
    'Hàng hiếm tự biến mất sau số tháng thế giới này kể từ ngày xuất hiện.',
  'admin.rookieBoost.shop.maxRefreshes': 'Số lần làm mới tối đa',
  'admin.hint.rookieBoost.shop.maxRefreshes':
    'Mỗi lần làm mới cửa hàng WP trừ 1 lượt; về 0 thì hàng hiếm biến mất.',
  'admin.rookieBoost.shop.stayEx':
    'Ở lại {months} tháng hoặc {refreshes} lần làm mới',
  'admin.rookieBoost.grantTitle': 'Tặng thẻ cho chỉ huy',
  'admin.hint.rookieBoost.grant':
    'Thêm trực tiếp N Thẻ nâng cấp tân binh (huyền thoại) vào hòm đồ và hiện thông báo.',
  'admin.rookieBoost.grantBtn': 'Tặng thẻ',
  'admin.rookieBoost.grantDone':
    'Đã tặng {count} Thẻ nâng cấp tân binh (huyền thoại).',
  'admin.rookieBoost.grantEx':
    'Tặng {qty} thẻ → tổng trong hòm đồ sẽ là {after} thẻ.',
  'rookieBoost.legendaryTag': 'Huyền thoại',
  'rookieBoost.useBtn': 'Dùng',
  'rookieBoost.pickerTitle': 'Chọn GEAR để nâng cấp',
  'rookieBoost.pickerSubtitle': 'Thẻ nâng cấp tân binh (huyền thoại)',
  'rookieBoost.levelJump': 'Lv {from} → Lv {to}',
  'rookieBoost.reason.at_target': 'Đã đạt mức nâng',
  'rookieBoost.reason.not_active':
    'Cấp thế giới chưa kích hoạt (giai đoạn tân thủ)',
  'rookieBoost.reason.switch_off': 'Tính năng thẻ nâng cấp tân binh đang tắt',
  'rookieBoost.reason.no_card': 'Chỉ huy không còn thẻ trong hòm đồ',
  'rookieBoost.reason.not_owned': 'Phe ta chưa sở hữu GEAR này',
  'rookieBoost.confirmBody':
    'Bạn có muốn dùng thẻ này không? Khi tích hợp vào GEAR {gear}, GEAR sẽ nâng từ Lv {from} → Lv {to}. Đây là vật phẩm đặc biệt hiếm, bạn có muốn dùng không?',
  'rookieBoost.btnCancel': 'HỦY',
  'rookieBoost.btnConfirm': 'XÁC NHẬN',
  'rookieBoost.btnLater': 'Để sau',
  'rookieBoost.btnClose': 'Đóng',
  'rookieBoost.successHeadline': 'Đã nâng {gear}: Lv {from} → Lv {to}',
  'rookieBoost.successStatPoints': '+{points} điểm chỉ số chưa phân bổ',
  'rookieBoost.btnAllocateStats': 'Phân bổ chỉ số',
  'rookieBoost.refusedPrefix': 'Không thể dùng thẻ: {reason}',
  'rookieBoost.premiumZoneTitle': 'Khu Cao cấp',
  'rookieBoost.premiumZoneDesc':
    'Hàng hiếm xuất hiện ngẫu nhiên khi làm mới cửa hàng WP',
  'rookieBoost.premiumPriceLine': '{wp} WP + {cr} CR',
  'rookieBoost.premiumTimeLine':
    'Còn {months} tháng · còn {refreshes} lần làm mới',
  'rookieBoost.premiumBuyBtn': 'Mua',
  'rookieBoost.missingCr': 'Thiếu {amount} CR',
  'rookieBoost.missingWp': 'Thiếu {amount} WP',
  'rookieBoost.premiumConfirmTitle': 'Xác nhận mua Khu Cao cấp',
  'rookieBoost.premiumConfirmBody': 'Mua thẻ với {wp} WP + {cr} CR?',
  'rookieBoost.premiumBoughtSuccess':
    'Đã mua Thẻ nâng cấp tân binh (huyền thoại) và chuyển vào hòm đồ của chỉ huy.',
  'rookieBoost.premiumBuyFailed': 'Không thể mua thẻ: {reason}',
  'rookieBoost.premiumFailReason.switch_off': 'Cửa hàng hiếm đang tắt',
  'rookieBoost.premiumFailReason.none': 'Hàng hiếm không còn trong cửa hàng',
  'rookieBoost.premiumFailReason.no_wp': 'Không đủ WP',
  'rookieBoost.premiumFailReason.no_cr': 'Không đủ CR',
  'admin.nationSection.intelMerchant.title': 'Thương nhân tình báo',
  'admin.nationSection.intelMerchant.desc':
    'Chỉnh tần suất xuất hiện, loại tin, giá bán và nút triệu tập Thương nhân tình báo.',
  'admin.intelMerchant.resetDone':
    'Đã khôi phục mặc định Thương nhân tình báo.',
  'admin.intelMerchant.group.appear': '(a) Xuất hiện & thời gian lưu lại',
  'admin.intelMerchant.group.types': '(b) Loại tin & thời hạn lộ thông tin',
  'admin.intelMerchant.group.price': '(c) Giá bán tin',
  'admin.intelMerchant.group.summon': '(d) Triệu tập thương nhân',
  'admin.intelMerchant.appearChancePctPerDay': 'Tỷ lệ xuất hiện mỗi ngày (%)',
  'admin.hint.intelMerchant.appearChancePctPerDay':
    'Xác suất nền để thương nhân xuất hiện vào mỗi ngày thế giới khi đang hết thời gian nghỉ.',
  'admin.intelMerchant.bonusPerHeldBasePct': 'Cộng thêm mỗi căn cứ đang giữ (%)',
  'admin.hint.intelMerchant.bonusPerHeldBasePct':
    'Phe ta giữ càng nhiều căn cứ, tỷ lệ thương nhân xuất hiện mỗi ngày càng tăng thêm.',
  'admin.intelMerchant.bonusCapPct': 'Trần cộng thêm theo căn cứ (%)',
  'admin.hint.intelMerchant.bonusCapPct':
    'Mức cộng tối đa từ số căn cứ phe ta đang giữ.',
  'admin.intelMerchant.appearEx':
    'Chỉ huy giữ {bases} căn cứ: {base}% + {bases} × {perBase}% = {total}%/ngày (trần +{cap}%)',
  'admin.intelMerchant.stayDays': 'Số ngày ở lại',
  'admin.hint.intelMerchant.stayDays':
    'Thời gian thương nhân mở sạp bán tin trước khi rời đi.',
  'admin.intelMerchant.pauseDays': 'Số ngày nghỉ sau khi rời đi',
  'admin.hint.intelMerchant.pauseDays':
    'Khoảng thời gian chờ tối thiểu trước khi thương nhân có thể xuất hiện trở lại.',
  'admin.intelMerchant.minStayAfterBattleDays':
    'Ở tối thiểu sau khi kết thúc trận (ngày)',
  'admin.hint.intelMerchant.minStayAfterBattleDays':
    'Nếu đang đánh trận thì thương nhân chưa rời đi; đánh xong vẫn ở thêm ít nhất số ngày này.',
  'admin.intelMerchant.stayEx':
    'Ở {stay} ngày, đang đánh trận thì chưa đi, đánh xong còn ở ít nhất {minAfter} ngày, rồi nghỉ {pause} ngày',
  'admin.intelMerchant.itemsMin': 'Số món tối thiểu mỗi đợt',
  'admin.hint.intelMerchant.itemsMin':
    'Số tin tình báo tối thiểu trong sạp hàng bình thường.',
  'admin.intelMerchant.itemsMax': 'Số món tối đa mỗi đợt',
  'admin.hint.intelMerchant.itemsMax':
    'Số tin tình báo tối đa trong sạp hàng bình thường (chưa tính đợt cao điểm).',
  'admin.intelMerchant.itemsEx':
    'Đợt thường có từ {min} đến {max} món tin tình báo',
  'admin.intelMerchant.peakChancePct': 'Tỷ lệ đợt cao điểm (%)',
  'admin.hint.intelMerchant.peakChancePct':
    'Xác suất đợt bán hàng có thêm nhiều tin tình báo hơn bình thường.',
  'admin.intelMerchant.peakExtraMin': 'Số món thêm tối thiểu khi cao điểm',
  'admin.hint.intelMerchant.peakExtraMin':
    'Số món cộng thêm ít nhất khi gặp đợt cao điểm.',
  'admin.intelMerchant.peakExtraMax': 'Số món thêm tối đa khi cao điểm',
  'admin.hint.intelMerchant.peakExtraMax':
    'Số món cộng thêm nhiều nhất khi gặp đợt cao điểm.',
  'admin.intelMerchant.peakEx':
    '{chance}% lần có thêm {extraMin}~{extraMax} món: tối đa {peakTotal} món',
  'admin.intelMerchant.maxHops': 'Khoảng cách bước nối tối đa',
  'admin.hint.intelMerchant.maxHops':
    'Chỉ bán tin về các căn cứ địch nằm trong phạm vi số bước nối này tính từ căn cứ phe ta.',
  'admin.intelMerchant.maxHopsEx':
    'Chỉ rao bán tin các căn cứ địch cách phe ta tối đa {hops} bước nối',
  'admin.intelMerchant.colType': 'Loại tin',
  'admin.intelMerchant.colWeight': 'Trọng số (0–100)',
  'admin.intelMerchant.colDuration': 'Số ngày lộ',
  'admin.intelMerchant.typeL2': 'Tin cấp 2',
  'admin.intelMerchant.typeL3': 'Tin cấp 3',
  'admin.intelMerchant.typeLeader': 'Tin Chấp chính',
  'admin.hint.intelMerchant.table':
    'Trọng số quyết định tỷ lệ xuất hiện từng loại tin; số ngày lộ là thời gian hiển thị sau khi mua.',
  'admin.intelMerchant.weightsSumOk': 'Tổng trọng số = {sum}',
  'admin.intelMerchant.weightsSumWarn':
    'Tổng trọng số = {sum} (khác 100 — game sẽ tự chỉnh về 100 khi chạy)',
  'admin.intelMerchant.durationEx':
    'Tin cấp 2 lộ {d2} ngày · Tin cấp 3 lộ {d3} ngày · Tin Chấp chính lộ {dLeader} ngày',
  'admin.intelMerchant.shiftPerHeldBasePts':
    'Tăng điểm tin cao cấp / căn cứ giữ',
  'admin.hint.intelMerchant.shiftPerHeldBasePts':
    'Mỗi căn cứ phe ta nắm giữ dịch chuyển trọng số từ Tin cấp 2 sang Tin cấp 3 và Tin Chấp chính.',
  'admin.intelMerchant.shiftCapPts': 'Trần dịch chuyển điểm tin cao cấp',
  'admin.hint.intelMerchant.shiftCapPts':
    'Giới hạn tối đa số điểm dịch chuyển sang tin cao cấp.',
  'admin.intelMerchant.shiftEx':
    'Giữ {bases} căn cứ: tin cao cấp tăng {shift} điểm, trần {cap}',
  'admin.intelMerchant.basePriceCr': 'Giá gốc Tin cấp 2 (CR)',
  'admin.hint.intelMerchant.basePriceCr':
    'Số CR để mua 1 Tin cấp 2 (Tin cấp 3 và Chấp chính nhân theo hệ số).',
  'admin.intelMerchant.basePriceWp': 'Giá gốc Tin cấp 2 (WP)',
  'admin.hint.intelMerchant.basePriceWp':
    'Số WP để mua 1 Tin cấp 2 (Tin cấp 3 và Chấp chính nhân theo hệ số).',
  'admin.intelMerchant.multL3': 'Hệ số giá Tin cấp 3',
  'admin.hint.intelMerchant.multL3':
    'Nhân với giá gốc để ra giá Tin cấp 3 (hỗ trợ số thập phân).',
  'admin.intelMerchant.multLeader': 'Hệ số giá Tin Chấp chính',
  'admin.hint.intelMerchant.multLeader':
    'Nhân với giá gốc để ra giá Tin Chấp chính (hỗ trợ số thập phân).',
  'admin.intelMerchant.priceRowL2': 'Tin cấp 2: {cr} CR + {wp} WP',
  'admin.intelMerchant.priceRowL3': 'Tin cấp 3: {cr} CR + {wp} WP',
  'admin.intelMerchant.priceRowLeader': 'Tin Chấp chính: {cr} CR + {wp} WP',
  'admin.intelMerchant.summon.enabled': 'Bật nút Triệu tập thương nhân',
  'admin.hint.intelMerchant.summon.enabled':
    'Cho phép chỉ huy gọi thương nhân xuất hiện ngay theo thời gian hồi.',
  'admin.intelMerchant.summon.cooldownMonths': 'Thời gian hồi triệu tập (tháng)',
  'admin.hint.intelMerchant.summon.cooldownMonths':
    'Số tháng game phải chờ trước khi có thể bấm Triệu tập lần tiếp theo.',
  'admin.intelMerchant.summon.minItems': 'Số món tối thiểu khi triệu tập',
  'admin.hint.intelMerchant.summon.minItems':
    'Đảm bảo thương nhân được triệu tập luôn mang ít nhất số món tin này.',
  'admin.intelMerchant.summonEx':
    'Nút miễn phí, {months} tháng game mới dùng lại, luôn có ít nhất {minItems} món',
  'admin.intelMerchant.summonOffEx': 'Đang tắt nút triệu tập thương nhân.',
  'admin.intelMerchant.eventsNote':
    'Sự kiện Ngày hội do thám / Cuộc thi trinh sát chỉnh ở mục Sự kiện',

  // STUN-1 (CC02 Stun + Boss Stun Resist + Admin)
  'battle.stunnedTurn': 'Tê liệt — mất lượt',
  'log.stunnedSkip': '{actor} bị Tê liệt — mất lượt',
  'log.controlResistedBoss': '{target} kháng {status} (còn {remaining})',
  'log.bossStunResistRestored': '{actor} hồi Kháng tê liệt x{stacks}',
  'popup.stunned': 'TÊ LIỆT',
  'popup.resist': 'KHÁNG',
  'popup.imm_control': 'MIỄN KHỐNG CHẾ',
  'admin.stun.sectionTitle': 'Tê liệt (CC02)',
  'admin.stun.sectionDesc':
    'Bật/tắt hiệu ứng Tê liệt mất lượt, miễn khống chế sau đó và kháng tê liệt cho Boss.',
  'admin.stun.enabledLabel': 'Bật luật Tê liệt (CC02)',
  'admin.stun.enabledDesc':
    'Đơn vị bị Tê liệt mất lượt hành động tiếp theo; Boss khởi đầu với lớp Kháng tê liệt.',
  'admin.stun.resetBtn': 'Đặt lại mặc định',
  'admin.stun.immunityTurnsLabel': 'Số lượt Miễn khống chế sau Tê liệt',
  'admin.hint.stun.immunityTurnsAfter':
    'Số lượt tự thân mà mục tiêu được Miễn khống chế sau khi hết Tê liệt (0 = không miễn).',
  'admin.stun.immunityTurnsEx':
    'Hết Tê liệt → Miễn khống chế trong {turns} lượt tiếp theo (không thể bị Tê liệt liên tiếp).',
  'admin.stun.immunityTurnsOffEx':
    '0 lượt: không cấp Miễn khống chế sau khi hết Tê liệt.',
  'admin.stun.bossDefaultTitle': 'Kháng tê liệt mặc định cho Boss',
  'admin.stun.bossSummaryEx':
    'Boss {stacks} lớp kháng: {stacks} lần Tê liệt đầu bị kháng; hết lớp thì dính được; hồi đủ {stacks} lớp sau {cooldown} lượt',
  'admin.stun.maxStacksLabel': 'Số lớp Kháng tê liệt',
  'admin.hint.stun.maxStacks':
    'Số lần Tê liệt đầu tiên mà Boss tự động kháng khi bắt đầu trận (0 = không có kháng).',
  'admin.stun.maxStacksEx':
    'Bắt đầu trận với Kháng tê liệt x{stacks} (lần thứ {nextHit} mới dính).',
  'admin.stun.cooldownTurnsLabel': 'Số lượt hồi Kháng tê liệt',
  'admin.hint.stun.cooldownTurns':
    'Số lượt tự thân của Boss sau khi cạn lớp kháng để hồi đủ lại khi không bị Tê liệt.',
  'admin.stun.cooldownTurnsEx':
    'Cạn lớp kháng → chờ {cooldown} lượt tự thân (và hết Tê liệt) để hồi đủ lớp.',
  'admin.stun.perBossTitle': 'Thiết lập riêng theo từng loại Boss',
  'admin.hint.stun.perBoss':
    'Ghi đè số lớp kháng và thời gian hồi cho từng bossId cụ thể.',
  'admin.stun.bossIdCol': 'Mã Boss (bossId)',
  'admin.stun.maxStacksShort': 'Số lớp kháng',
  'admin.stun.cooldownShort': 'Lượt hồi',
  'admin.stun.addRowBtn': 'Thêm Boss',
  'admin.stun.removeRowBtn': 'Xóa',
  'admin.stun.perBossEmpty':
    'Chưa có cấu hình riêng; mọi Boss đang dùng mức mặc định ở trên.',

  // BR-6: Base buffs UI & Admin
  'baseBuffs.empty': 'Chưa có buff căn cứ',
  'baseBuffs.title': 'Buff căn cứ',
  'baseBuffs.titleCount': 'Buff căn cứ ({count})',
  'admin.nation.enemyIntel.feature.baseBuffRank.name': 'Buff căn cứ địch: rank',
  'admin.nation.enemyIntel.feature.baseBuffRank.short': 'buff căn cứ (rank)',
  'admin.nation.enemyIntel.feature.baseBuffRank.hint':
    'Hiện danh sách buff căn cứ địch, cấp rank và hiệu ứng chỉ số của từng buff.',
  'admin.nation.enemyIntel.feature.baseBuffRank.ex':
    'Tình báo cấp {level}+: thấy buff căn cứ địch và rank (VD: [Cảnh giác R3] +15% HP…)',
  'admin.nation.enemyIntel.feature.baseBuffReason.name': 'Buff căn cứ địch: lý do',
  'admin.nation.enemyIntel.feature.baseBuffReason.short': 'buff căn cứ (lý do)',
  'admin.nation.enemyIntel.feature.baseBuffReason.hint':
    'Hiện dòng lý do vì sao buff căn cứ địch có rank đó (số trận, chi viện, hư hại…).',
  'admin.nation.enemyIntel.feature.baseBuffReason.ex':
    'Tình báo cấp {level}+: thấy dòng lý do dưới mỗi buff căn cứ địch',
  'command.bases.colBuff': 'Buff',
  'command.bases.buffLinePrefix': 'Buff:',
  'command.bases.buffMoreAria': 'Xem chi tiết {count} buff căn cứ',
  'prestage.baseBuffsLine': 'Buff căn cứ · {sector} · phe hưởng: {holder}',
  'prestage.baseBuffsHolderAlly': 'Phe ta',
  'prestage.baseBuffsToggleAria': 'Mở hoặc thu gọn chi tiết buff căn cứ',
  'prestage.tangVienEnemyLine': 'Địch có Tăng viện x{stacks}: thêm {range} GEAR',
  'prestage.tangVienPirateLine':
    'Cướp biển có Tăng viện x{stacks}: thêm {range} GEAR',
  'prestage.tangVienAllyLine': 'Phe ta có Tăng viện x{stacks}: thêm {range} GEAR',
  'prestage.spareGearLine': 'GEAR dự phòng: {n} chiếc ({pct}% chỉ số)',
  'prestage.useSpareGearSwitch': 'Dùng GEAR dự phòng',
  'admin.campaignSection.baseBuffs.title': 'Buff căn cứ',
  'admin.campaignSection.baseBuffs.desc':
    'Buff theo từng căn cứ: tăng rank khi có trận tại căn cứ, giảm mỗi tháng',
  'admin.baseBuffs.switchOnLabel': 'Bật buff căn cứ',
  'admin.baseBuffs.switchOnDesc':
    'Cho phép các căn cứ tích lũy rank buff khi xảy ra trận đánh hoặc sự kiện, và áp dụng hiệu ứng trong trận.',
  'admin.baseBuffs.npcRankFactorLabel': 'Hệ số rank trận NPC',
  'admin.hint.baseBuffs.npcRankFactor':
    'Hệ số nhân cho lượng rank tăng từ trận NPC giao tranh hoặc tập kích NPC (làm tròn lên, 0 = không tăng).',
  'admin.baseBuffs.npcRankFactorEx':
    '1: trận NPC giao tranh thua tại căn cứ -> Cảnh giác +3 như trận chỉ huy; 0,5 -> +2 (làm tròn lên). Hiện tại ({factor}): +{scaled}',
  'admin.baseBuffs.colName': 'Tên',
  'admin.baseBuffs.colEnabled': 'Bật',
  'admin.baseBuffs.colGain': 'Tăng rank khi',
  'admin.baseBuffs.colPerRank': 'Hiệu ứng mỗi rank',
  'admin.baseBuffs.colDecay': 'Giảm',
  'admin.baseBuffs.colRankMax': 'Rank tối đa',
  'admin.baseBuffs.rankMaxUnlimited': '0 = không giới hạn',
  'admin.baseBuffs.decayMonthly': 'Mỗi tháng chia đôi',
  'admin.baseBuffs.decayIdle': 'Chia đôi sau {months} tháng không có sự kiện',
  'admin.baseBuffs.gainWin': 'Thắng',
  'admin.baseBuffs.gainDraw': 'Hòa/rút',
  'admin.baseBuffs.gainLose': 'Thua',
  'admin.baseBuffs.gainTrigger': 'Kích hoạt',
  'admin.baseBuffs.trigger.canh_giac': 'Trận tại căn cứ',
  'admin.baseBuffs.trigger.si_khi': 'Thắng trận tại căn cứ',
  'admin.baseBuffs.trigger.cong_su': 'Mất ≥ 10% HP công thành',
  'admin.baseBuffs.trigger.tiep_te': 'Nhận chi viện / viện trợ',
  'admin.baseBuffs.trigger.hau_thuan': 'Căn cứ kề thất thủ',
  'admin.baseBuffs.trigger.tuan_phong': 'Thắng tuần tra tại căn cứ',
  'admin.baseBuffs.trigger.truy_quet': 'Thắng cướp biển tại căn cứ',
  'admin.baseBuffs.trigger.custom': 'Theo sự kiện kích hoạt',
  'admin.baseBuffs.enabledLabel': 'Bật buff này',
  'admin.baseBuffs.gainSectionLabel': 'Tăng rank khi (số rank mỗi lần)',
  'admin.baseBuffs.perRankSectionLabel': 'Hiệu ứng mỗi rank (chỉ số + giá trị)',
  'admin.baseBuffs.addStatBtn': '+ Thêm chỉ số',
  'admin.baseBuffs.removeStatBtn': 'Xóa',
  'admin.baseBuffs.idleMonthsLabel': 'Số tháng không có sự kiện trước khi chia đôi',
  'admin.baseBuffs.rankMaxLabel': 'Rank tối đa (0 = không giới hạn)',
  'admin.baseBuffs.livePreviewEmpty': 'R3: chưa có chỉ số hiệu ứng',
  'admin.baseBuffs.resetRowBtn': 'Khôi phục mặc định',
  'admin.baseBuffs.tangVien.title': 'Tăng viện (cộng GEAR theo trận thua tại căn cứ)',
  'admin.baseBuffs.tangVien.switchLabel': 'Bật Tăng viện',
  'admin.baseBuffs.tangVien.switchDesc':
    'Thua trận tại một căn cứ sẽ giúp bên thắng nhận +1 tầng Tăng viện ở căn cứ đó; bên còn lại thắng 1 trận tại đó sẽ xóa sạch tầng.',
  'admin.baseBuffs.tangVien.maxStacksLabel': 'Số tầng tối đa',
  'admin.baseBuffs.tangVien.maxStacksHint':
    'Số tầng Tăng viện tối đa mỗi bên tích được tại một căn cứ (0..999999999).',
  'admin.baseBuffs.tangVien.maxStacksEx':
    'Tối đa x{max}: thua thêm cũng giữ nguyên mức x{max}',
  'admin.baseBuffs.tangVien.gearMinLabel': 'GEAR thêm tối thiểu mỗi tầng',
  'admin.baseBuffs.tangVien.gearMinHint':
    'Số GEAR cộng thêm ít nhất cho mỗi tầng Tăng viện ở đầu trận (0..999999999).',
  'admin.baseBuffs.tangVien.gearMinEx':
    '{sampleStacks} tầng nhận tối thiểu +{minTotal} GEAR',
  'admin.baseBuffs.tangVien.gearMaxLabel': 'GEAR thêm tối đa mỗi tầng',
  'admin.baseBuffs.tangVien.gearMaxHint':
    'Số GEAR cộng thêm nhiều nhất cho mỗi tầng Tăng viện ở đầu trận (0..999999999, ≥ tối thiểu).',
  'admin.baseBuffs.tangVien.gearMaxEx':
    '{sampleStacks} tầng nhận tối đa +{maxTotal} GEAR',
  'admin.baseBuffs.tangVien.summaryEx':
    'Thua {sampleStacks} trận ở Tân Hải: địch Tăng viện x{sampleStacks} = thêm {range} GEAR ở mọi trận tại Tân Hải; ta thắng 1 trận ở đó thì mất hết',
  'admin.baseBuffs.tangVien.resetBtn': 'Khôi phục mặc định',
  'admin.hint.baseBuffs.gain':
    'Số rank buff tăng thêm khi điều kiện xảy ra (0..999999999).',
  'admin.hint.baseBuffs.perRankPct':
    'Phần trăm cộng thêm mỗi rank cho chỉ số này (0..100).',
  'admin.hint.baseBuffs.perRankCount':
    'Số lượng cộng thêm theo mốc 3 rank (0..999999999).',
  'admin.hint.baseBuffs.idleMonths':
    'Số tháng liên tiếp không có sự kiện tăng rank trước khi chia đôi (0 = mỗi tháng chia đôi).',
  'admin.hint.baseBuffs.rankMax':
    'Rank tối đa mỗi căn cứ có thể đạt cho buff này (0 = không giới hạn).',
  'admin.baseBuffs.gainEx': 'Kích hoạt điều kiện này -> +{val} rank',
  'admin.baseBuffs.idleMonthsEx':
    '{months} tháng không có sự kiện -> rank hiện tại giảm còn một nửa',
  'admin.baseBuffs.idleMonthsZeroEx': '0 -> mỗi tháng chia đôi bất kể hoạt động',
  'admin.baseBuffs.rankMaxEx': 'Trần tối đa R{max} (0 = không giới hạn)',
  'admin.baseBuffs.stat.maxHpPct': 'HP tối đa (%)',
  'admin.baseBuffs.stat.maxShieldPct': 'Khiên tối đa (%)',
  'admin.baseBuffs.stat.defPct': 'DEF (%)',
  'admin.baseBuffs.stat.atkPct': 'Công (%)',
  'admin.baseBuffs.stat.evaPct': 'Né (%)',
  'admin.baseBuffs.stat.shieldRegenPct': 'Hồi khiên (%)',
  'admin.baseBuffs.stat.spStartPct': 'SP đầu trận (%)',
  'admin.baseBuffs.stat.healPct': 'Hồi phục (%)',
  'admin.baseBuffs.stat.shipsPer3Ranks': 'Tàu / 3 rank',
  'admin.baseBuffs.stat.speedPct': 'Tốc độ (%)',
  'admin.baseBuffs.stat.damageVsPiratePct': 'Công vs cướp biển (%)',
  'admin.baseBuffs.stat.pirateCreditPct': 'Credit cướp biển (%)',

  // BR-13 — ForceCommitPanel, Map auto runs, Base auto orders & doctrine
  'map.optionLabel.mission': 'Nhiệm vụ {size}v{size}',
  'forceCommit.panel.title': 'Thế trận quân lực',
  'forceCommit.panel.allyHeader': 'PHE TA {n} GEAR',
  'forceCommit.panel.enemyHeader': 'PHE ĐỊCH {n} GEAR (theo tình báo)',
  'forceCommit.panel.enemyHeaderApprox': 'PHE ĐỊCH ~{n} GEAR (theo tình báo)',
  'forceCommit.panel.cmdEscorts': 'Chỉ huy + hộ vệ',
  'forceCommit.panel.enemyApprox': '~{n} GEAR',
  'forceCommit.panel.noBaseForces': 'Không có quân căn cứ',
  'forceCommit.panel.stayedHome': '{n} GEAR ở nhà (đủ {cap})',
  'forceCommit.panel.toggleAria': 'Mở hoặc thu gọn thế trận quân lực',
  'forceCommit.group.local': 'Quân tại chỗ',
  'forceCommit.group.garrison': 'Quân phòng thủ',
  'forceCommit.group.orbital': 'Chi viện quỹ đạo',
  'forceCommit.group.patrol': 'Đội tuần tra',
  'forceCommit.group.fleet': 'Hạm đội',
  'forceCommit.layer.admin': 'VSS',
  'forceCommit.layer.enemyFallback': 'Địch',
  'forceCommit.layer.nation': 'Quốc gia',
  'forceCommit.layer.base': 'Căn cứ',
  'forceCommit.layer.commander': 'Chỉ huy',
  'forceCommit.layer.fleet': 'Hạm đội',
  'map.autoRun.autoDeployBtn': 'Tự điều quân',
  'map.autoRun.autoDeployBtnHours': 'Tự điều quân (~{hours} giờ)',
  'map.autoRun.infoBtnAria': 'Giải thích tự điều quân',
  'map.autoRun.infoText':
    'Tự điều quân sẽ chia trận thành nhiều lượt đánh tự động trong ~{hours} giờ thế giới. Chỉ huy có thể vào trận hoặc hủy bất cứ lúc nào.',
  'map.autoRun.runningTag': 'Đang tự điều quân',
  'map.autoRun.joinDeployBtn': 'Xuất kích (vào trận)',
  'map.autoRun.runningHeader': 'Trận đang chạy ({n})',
  'map.autoRun.runningRow':
    '⚔ {kind} · {our}v{enemy} · lượt {round}/{rounds} · còn {enemyLeft} địch',
  'map.autoRun.runningRowHours':
    '⚔ {kind} · {our}v{enemy} · lượt {round}/{rounds} · còn {hours} giờ · còn {enemyLeft} địch',
  'map.life.autoOrderChipDays': 'Lệnh tự động: còn {n} ngày',
  'map.life.autoOrderChipForever': 'Lệnh tự động: không thời hạn',
  'map.autoRun.joinBtn': 'Xuất kích',
  'map.autoRun.kind.patrol': 'Tự tuần tra',
  'map.autoRun.kind.pirate': 'Tự diệt cướp biển',
  'map.autoRun.kind.mission': 'Nhiệm vụ tự điều quân',
  'map.autoRun.readinessLine':
    'Sẵn sàng {ready}/{total} · Đang sửa {repairing} · Phi công nghỉ {resting}',
  'map.autoRun.failReason': 'Không thể tự điều quân: {reason}',
  'map.autoRun.reason.switch_off': 'Chế độ tự điều quân đang tắt',
  'map.autoRun.reason.invalid_base': 'Căn cứ không hợp lệ',
  'map.autoRun.reason.no_life': 'Căn cứ chưa sẵn sàng lực lượng',
  'map.autoRun.reason.no_ready_gear': 'Không đủ GEAR sẵn sàng để điều quân',
  'map.autoRun.noReadyGearDisabled':
    'Không có GEAR sẵn sàng (đang sửa / phi công nghỉ)',
  'map.autoRun.reason.already_running': 'Nhiệm vụ này đang tự điều quân rồi',
  'map.autoRun.reason.invalid_mission': 'Không tìm thấy nhiệm vụ hợp lệ',
  'fleetSupport.cmdrWalletLine':
    '{fleet}: +{cr} CR, +{wp} WP, +{exp} EXP vào ví chỉ huy',
  'fleetSupport.cmdrShareNote':
    'trong đó nhờ hạm VSS Commander ({cmdr}/{total} GEAR)',
  'map.forces.toggle': 'Lực lượng',
  'map.forces.legendBtnAria': 'Chú thích lực lượng',
  'map.forces.legendTitle': 'Chú thích lực lượng',
  'map.forces.legendSubtitle':
    'Mỗi biểu tượng có hình riêng để nhận biết nhanh lực lượng quanh căn cứ và trên tuyến đường.',
  'map.forces.legendClose': 'Đóng',
  'map.forces.cardTitle': 'Lực lượng',
  'map.forces.cardLine.commander': 'Hạm VSS Commander trên quỹ đạo: {n} GEAR',
  'map.forces.cardLine.national': 'Hạm quốc gia trên quỹ đạo: {n} GEAR',
  'map.forces.cardLine.base': 'Hạm thường trên quỹ đạo: {n} GEAR',
  'map.forces.cardLine.garrison': 'Quân đồn trú: {n} GEAR',
  'map.forces.cardLine.patrol': 'Đang tuần tra: {n} GEAR',
  'map.forces.cardLine.pirateHunt': 'Đang đi diệt cướp biển: {n} GEAR',
  'map.forces.cardLine.besiegers': 'Quân địch đang bao vây: {n} GEAR',
  'map.forces.cardLine.march': 'Hành quân tới {to}: {n} GEAR',
  'map.forces.tooltip.commander': 'Hạm VSS Commander trên quỹ đạo: {n} GEAR',
  'map.forces.tooltip.national': 'Hạm quốc gia trên quỹ đạo: {n} GEAR',
  'map.forces.tooltip.base': 'Hạm thường trên quỹ đạo: {n} GEAR',
  'map.forces.tooltip.garrison': 'Quân đồn trú: {n} GEAR',
  'map.forces.tooltip.patrol': 'Đang tuần tra: {n} GEAR',
  'map.forces.tooltip.pirateHunt': 'Đang đi diệt cướp biển: {n} GEAR',
  'map.forces.tooltip.besieged': 'Đang bị bao vây: {n} GEAR địch',
  'map.forces.tooltip.hidden': 'Còn {n} nhóm lực lượng ẩn (chạm căn cứ để xem)',
  'map.forces.tooltip.march': 'Đang hành quân: {n} GEAR',
  'map.forces.legend.orbitCommander':
    'Vòng nét đứt + huy chương vàng (ngôi sao): Hạm VSS Commander trên quỹ đạo',
  'map.forces.legend.orbitNational':
    'Huy chương bạc (lá cờ): Hạm quốc gia trên quỹ đạo',
  'map.forces.legend.orbitBase':
    'Huy chương đồng (chấm tròn): Hạm thường trên quỹ đạo',
  'map.forces.legend.garrison': 'Khiên: Quân đồn trú tại căn cứ',
  'map.forces.legend.patrol': 'Radar: Đội đang tuần tra quanh căn cứ',
  'map.forces.legend.pirateHunt': 'Tâm ngắm: Đội đang đi diệt cướp biển',
  'map.forces.legend.pirate': 'Đầu lâu: Căn cứ đang có cướp biển quấy nhiễu',
  'map.forces.legend.besieged':
    'Vòng đỏ liền + kiếm chéo đỏ: Căn cứ đang bị địch bao vây',
  'map.forces.legend.march':
    'Đường nét đứt + huy chương giữa tuyến: Hạm đội đang hành quân',
  'map.forces.legend.more':
    '+N: Số nhóm lực lượng còn lại chưa hiện hết trên bản đồ',
  'baseScreen.missions.autoOrders.title': 'Lệnh tự động',
  'baseScreen.missions.autoOrders.patrol': 'Tự tuần tra',
  'baseScreen.missions.autoOrders.pirate': 'Tự diệt cướp biển',
  'baseScreen.missions.autoOrders.on': 'Bật',
  'baseScreen.missions.autoOrders.off': 'Tắt',
  'baseScreen.missions.autoOrders.dur1m': '1 tháng',
  'baseScreen.missions.autoOrders.dur3m': '3 tháng',
  'baseScreen.missions.autoOrders.dur6m': '6 tháng',
  'baseScreen.missions.autoOrders.durForever': 'Không thời hạn',
  'baseScreen.missions.autoOrders.setByLabel': 'Đặt bởi: {who}',
  'baseScreen.missions.autoOrders.setBy.commander': 'Chỉ huy',
  'baseScreen.missions.autoOrders.setBy.manager': 'Trưởng căn cứ',
  'baseScreen.missions.autoOrders.setBy.default': 'Mặc định',
  'baseScreen.missions.autoOrders.remainingDays': 'còn {n} ngày',
  'baseScreen.missions.autoOrders.activeStrip': 'Đang chạy tự động: {list}',
  'baseScreen.missions.autoOrders.noneActiveStrip':
    'Chưa có lệnh tự động nào đang bật',
  'baseScreen.missions.autoOrders.stateOn': 'Đang bật',
  'baseScreen.missions.autoOrders.stateOff': 'Đang tắt',
  'baseScreen.missions.autoOrders.runningCount': 'Đang xuất kích: {n} trận',
  'baseScreen.missions.autoOrders.standby': 'Đang chờ',
  'baseScreen.missions.autoOrders.lastRunDay': 'Lần gần nhất: ngày {day}',
  'baseScreen.missions.autoOrders.lastRunNever': 'Lần gần nhất: chưa chạy',
  'baseScreen.missions.history.title': 'Lịch sử nhiệm vụ ({count})',
  'baseScreen.missions.history.empty': 'Chưa có nhiệm vụ tự động nào',
  'baseScreen.missions.history.dayLabel': 'Ngày {day}',
  'baseScreen.missions.history.won': 'Thắng',
  'baseScreen.missions.history.lost': 'Thua',
  'baseScreen.missions.history.shipsLost': 'Mất {n} tàu',
  'baseScreen.missions.history.baseCr': '+{cr} CR quỹ căn cứ',
  'baseScreen.forces.doctrine.title': 'Thế trận của căn cứ',
  'baseScreen.forces.doctrine.managerAutoSwitch':
    'Trưởng căn cứ tự chuyển sang thủ',
  'baseScreen.forces.doctrine.thresholdLabel': 'Khi căn cứ còn dưới ...%',
  'baseScreen.forces.doctrine.thresholdExample':
    'Ví dụ: căn cứ còn {ex}% HP+khiên (< {pct}%) -> trưởng căn cứ kích hoạt chuyển phòng thủ',
  'baseScreen.forces.doctrine.shiftLabel': 'Chuyển ... điểm sang phòng thủ',
  'baseScreen.forces.doctrine.shiftExample':
    'Ví dụ: căn cứ còn 60% HP+khiên -> trưởng căn cứ chuyển {pts} điểm quân từ tấn công sang phòng thủ',
  'baseScreen.forces.doctrine.sourceBase': 'Cài đặt riêng căn cứ này',
  'baseScreen.forces.doctrine.sourceShared': 'Đang dùng cài đặt chung',
  'baseScreen.forces.doctrine.useSharedBtn': 'Dùng cài đặt chung',
  'baseScreen.forces.doctrine.fillOrderTitle': 'Thứ tự điền quân',
  'baseScreen.forces.doctrine.fillOrderSourceBase': 'Thứ tự riêng căn cứ này',
  'baseScreen.forces.doctrine.fillOrderSourceShared': 'Đang dùng thứ tự chung',
  'baseScreen.forces.doctrine.useSharedOrderBtn': 'Dùng thứ tự chung',
  'baseScreen.forces.doctrine.moveUpAria': 'Đưa {group} lên trên',
  'baseScreen.forces.doctrine.moveDownAria': 'Đưa {group} xuống dưới',
  'baseScreen.forces.doctrine.fillPctLabel': 'Dùng tối đa',
  'baseScreen.forces.doctrine.fillPctAria': 'Dùng tối đa % cho {group}',
  'baseScreen.forces.doctrine.fillPctExample': 'Sẵn sàng 20 → dùng tối đa {take}',
  'tophud.nationBuffsChip': 'Buff quốc gia ({count})',
  'tophud.creditsWalletTooltip': 'Ví chỉ huy: {amount} CR',
  'tophud.creditsWalletAria': 'Ví chỉ huy (Credits): {amount} CR',
  'nationBuffs.popoverTitle': 'Buff quốc gia & Chính sách',
  'nationBuffs.noneActive': 'Chưa có buff hoạt động',
  'nationBuffs.factionAlly': 'Phe ta',
  'nationBuffs.factionEnemy': 'Phe địch',
  'nationBuffs.kindPolicy': 'Chính sách',
  'nationBuffs.kindBuff': 'Buff',
  'prestage.nationBuffsLabel': 'Buff quốc gia:',
  'worldNews.nationBuff_on': '[{nation}] {buff} bật (R{rank})',
  'worldNews.nationBuff_off': '[{nation}] {buff} tắt',
  'worldNews.guardian_killed': 'Thủ hộ {nation} đã bị hạ tại {capital}',
  'worldNews.fleet_enemy_reinforce': '{nation} tăng viện tới {sector}',
  'worldNews.trade': 'Giao thương: {routes} tuyến, +{credits} CR',
  'worldNews.trade_blocked': 'Giao thương: {routes} tuyến, +{credits} CR ({blocked} bị chặn)',
  'worldNews.trade_hostile': '[{nation}] Giao thương: {routes} tuyến, +{credits} CR',
  'worldNews.trade_hostile_blocked':
    '[{nation}] Giao thương: {routes} tuyến, +{credits} CR ({blocked} bị chặn)',
  'worldNews.world_op_kind_tong_tan_cong': 'Tổng tấn công',
  'worldNews.world_op_kind_pha_hoai': 'Phá hoại',
  'worldNews.world_op_sub_phong_toa_tiep_te': 'Phá hoại (Phong tỏa tiếp tế)',
  'worldNews.world_op_sub_gay_nhieu_radar': 'Phá hoại (Gây nhiễu radar)',
  'worldNews.world_op_sub_tang_vien_tien_tuyen': 'Phá hoại (Tăng viện tiền tuyến)',
  'worldNews.world_op_buy': '[{nation}] Khởi động chiến dịch {op} nhắm vào {sector}',
  'worldNews.world_op_activate': '[{nation}] Chiến dịch {op} đã kích hoạt tại {sector}',
  'worldNews.world_op_counter': 'Chiến dịch {op} của {nation} tại {sector} đã bị đánh chặn',
  'worldNews.world_op_end': '[{nation}] Chiến dịch {op} tại {sector} đã kết thúc',
  'worldNews.nationBuff_change': '[{nation}] {buff} R{from} → R{to}',
  'admin.campaignSection.nationBuffs.title': 'Buff quốc gia (BR-15)',
  'admin.campaignSection.nationBuffs.desc':
    'Thủ vệ Thủ đô, Hỗ trợ Quốc gia, Khí thế, Phục thù (chỉ huy) và sàn giảm tối thiểu toàn game.',
  'admin.nationBuffs.switchOnLabel': 'Bật hệ thống Buff quốc gia',
  'admin.nationBuffs.switchOnDesc':
    'Áp dụng Thủ vệ Thủ đô, Hỗ trợ Quốc gia, Khí thế (cả 2 phe) và Phục thù (chỉ huy).',
  'admin.nationBuffs.resetBtn': 'Khôi phục mặc định',
  'admin.nationBuffs.resetDone': 'Đã khôi phục mặc định Buff quốc gia.',
  'admin.nationBuffs.floorGroupTitle': 'Sàn giảm chi phí / thời gian toàn game',
  'admin.nationBuffs.floorPct': 'Sàn tối thiểu còn lại (%)',
  'admin.nationBuffs.floorPctEx':
    'Ví dụ: tổng giảm −140% trên 10 ngày sửa còn {days} ngày; chiêu mộ 1.500 CR còn {cost} CR (sàn {pct}%).',
  'admin.nationBuffs.guardGroupTitle': 'Thủ vệ Thủ đô (theo từng thủ đô)',
  'admin.nationBuffs.guard.triggerAvgPct': 'Ngưỡng bật theo TB HP% & khiên% (%)',
  'admin.nationBuffs.guard.triggerAvgPctEx':
    'Ví dụ: kiểm tra mỗi ngày, khi TB(HP%, khiên%) thủ đô < {pct}% -> tự bật R1.',
  'admin.nationBuffs.guard.rankMax': 'Bậc tối đa',
  'admin.nationBuffs.guard.rankMaxEx':
    'Ví dụ: tối đa R{max} -> phòng thủ GEAR tại thủ đô +{defMax}% DEF.',
  'admin.nationBuffs.guard.gainDefend': 'Cộng bậc mỗi trận thủ',
  'admin.nationBuffs.guard.gainDefendEx':
    'Ví dụ: mỗi trận phòng thủ thủ đô cộng +{val} bậc.',
  'admin.nationBuffs.guard.gainLost': 'Cộng bậc khi thua tại thủ đô',
  'admin.nationBuffs.guard.gainLostEx':
    'Ví dụ: địch thắng 1 trận tại thủ đô phe ta -> bật ngay R{val} hoặc cộng +{val} bậc.',
  'admin.nationBuffs.guard.defFirstPct': 'DEF cộng ở R1 (%)',
  'admin.nationBuffs.guard.defFirstPctEx':
    'Ví dụ: R1 cộng +{val}% DEF cho GEAR phe giữ thủ đô.',
  'admin.nationBuffs.guard.defPerRankPct': 'DEF cộng thêm mỗi bậc từ R2 (%)',
  'admin.nationBuffs.guard.defPerRankPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R7 đạt +{r7}% DEF.',
  'admin.nationBuffs.guard.alertRankMult': 'Hệ số tăng bậc Cảnh giác (%)',
  'admin.nationBuffs.guard.alertRankMultEx':
    'Ví dụ: {val}% -> bậc Cảnh giác tại thủ đô tăng x{mult}.',
  'admin.nationBuffs.guard.repairTimePct': 'Giảm thời gian sửa GEAR tại thủ đô R1 (%)',
  'admin.nationBuffs.guard.repairTimePctEx':
    'Ví dụ: tại R1 thời gian sửa GEAR ở thủ đô {val}%.',
  'admin.nationBuffs.guard.repairExtraPer5Pct': 'Giảm thêm mỗi 5 bậc (%)',
  'admin.nationBuffs.guard.repairExtraPer5PctEx':
    'Ví dụ: mỗi 5 bậc cộng thêm {val}% -> tại R5 đạt {r5}%.',
  'admin.nationBuffs.guard.repairMaxPct': 'Trần giảm thời gian sửa (%)',
  'admin.nationBuffs.guard.repairMaxPctEx':
    'Ví dụ: thời gian sửa từ Thủ vệ không giảm vượt quá {val}%.',
  'admin.nationBuffs.supportGroupTitle': 'Hỗ trợ Quốc gia (toàn phe)',
  'admin.nationBuffs.support.rankMax': 'Bậc tối đa (ngưỡng căn cứ)',
  'admin.nationBuffs.support.rankMaxEx':
    'Ví dụ: còn {max} căn cứ -> R1; còn 1 căn cứ (chỉ thủ đô) -> R{max}.',
  'admin.nationBuffs.support.recruitPctPerRank': 'Giảm phí chiêu mộ / thuê mỗi bậc (%)',
  'admin.nationBuffs.support.recruitPctPerRankEx':
    'Ví dụ: {val}% mỗi bậc -> tại R{max} chiêu mộ 1.500 CR còn {atMax} CR (qua sàn).',
  'admin.nationBuffs.support.repairTimePctPerRank': 'Giảm thời gian sửa mỗi bậc (%)',
  'admin.nationBuffs.support.repairTimePctPerRankEx':
    'Ví dụ: {val}% mỗi bậc -> tại R{max} sửa 10 ngày còn {atMax} ngày (qua sàn).',
  'admin.nationBuffs.support.frontFundPctPerRank': 'Tăng tiền quốc gia cho tiền tuyến mỗi bậc (%)',
  'admin.nationBuffs.support.frontFundPctPerRankEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} trợ cấp / viện trợ căn cứ tiền tuyến +{total}%.',
  'admin.nationBuffs.support.hauThuanGainPctPerRank': 'Tăng tốc độ lên bậc Hậu thuẫn mỗi bậc (%)',
  'admin.nationBuffs.support.hauThuanGainPctPerRankEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} bậc Hậu thuẫn tăng +{total}%.',
  'admin.nationBuffs.momentumGroupTitle': 'Khí thế (toàn phe)',
  'admin.nationBuffs.momentum.rankMax': 'Bậc tối đa',
  'admin.nationBuffs.momentum.rankMaxEx':
    'Ví dụ: chiếm {max} căn cứ đạt R{max} (+{total}% ATK khi công).',
  'admin.nationBuffs.momentum.atkPctPerRank': 'ATK cộng mỗi bậc trong trận công (%)',
  'admin.nationBuffs.momentum.atkPctPerRankEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R3 cộng +{r3}% ATK trong trận công.',
  'admin.nationBuffs.momentum.idleMonths': 'Số tháng không chiếm để giảm một nửa',
  'admin.nationBuffs.momentum.idleMonthsEx':
    'Ví dụ: {months} tháng liên tiếp không chiếm được căn cứ -> bậc giảm một nửa.',
  'admin.nationBuffs.revengeGroupTitle': 'Phục thù (riêng chỉ huy)',
  'admin.nationBuffs.revenge.rankMax': 'Chuỗi thua tối đa',
  'admin.nationBuffs.revenge.rankMaxEx':
    'Ví dụ: chỉ huy thua/rút tối đa {max} trận liên tiếp (thắng về 0).',
  'admin.nationBuffs.revenge.cmdAtkPct': 'ATK GEAR chỉ huy mỗi bậc (%)',
  'admin.nationBuffs.revenge.cmdAtkPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} chỉ huy nhận +{total}% ATK.',
  'admin.nationBuffs.revenge.cmdHpPct': 'HP tối đa GEAR chỉ huy mỗi bậc (%)',
  'admin.nationBuffs.revenge.cmdHpPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} chỉ huy nhận +{total}% HP tối đa.',
  'admin.nationBuffs.revenge.cmdExpPct': 'EXP chỉ huy mỗi bậc (%)',
  'admin.nationBuffs.revenge.cmdExpPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} chỉ huy nhận +{total}% EXP.',
  'admin.nationBuffs.revenge.sideAtkPct': 'ATK đồng đội phe ta mỗi bậc (%)',
  'admin.nationBuffs.revenge.sideAtkPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} đơn vị phe ta nhận +{total}% ATK.',
  'admin.nationBuffs.revenge.sideHpPct': 'HP tối đa đồng đội phe ta mỗi bậc (%)',
  'admin.nationBuffs.revenge.sideHpPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} đơn vị phe ta nhận +{total}% HP tối đa.',
  'admin.nationBuffs.revenge.sideExpPct': 'EXP đồng đội phe ta mỗi bậc (%)',
  'admin.nationBuffs.revenge.sideExpPctEx':
    'Ví dụ: +{val}% mỗi bậc -> tại R{max} đơn vị phe ta nhận +{total}% EXP.',

  // BR-18a: VSS regular fleets
  'fleets.role.defend': 'Thủ',
  'fleets.role.assault': 'Công',
  'fleets.role.patrol': 'Tuần tra',
  'fleets.role.pirate': 'Cướp',
  'fleets.role.reserve': 'Dự bị',
  'fleets.flagship.cruiser': 'Tuần dương hạm',
  'fleets.flagship.battleship': 'Thiết giáp hạm',
  'fleets.flagship.carrier': 'Tàu sân bay',
  'fleets.status.capital': 'Đóng quân tại thủ đô',
  'fleets.status.moving': 'Đang hành quân → {base} (còn {days} ngày)',
  'fleets.status.atBase': 'Đang ở căn cứ {base}',
  'fleets.status.inBattle': 'Đang trong trận tại {base}',
  'fleets.baseRoleLabel': 'Hạm đội {role} VSS-{base}',
  'fleets.pool.title': 'Kho hạm đội thủ đô',
  'fleets.pool.cap': 'Giới hạn kho',
  'fleets.pool.inFleets': 'Trong hạm đội',
  'fleets.pool.reserve': 'Dự bị thủ đô',

  // BR-18b: Bộ Tư lệnh, lệnh chỉ huy, hành quân & nhật ký hạm đội
  'fleets.log.orderAuto': 'Bộ Tư lệnh tự điều {fleet} → {base} ({role}): {reason}',
  'fleets.log.orderCmd': 'Lệnh chỉ huy: {fleet} → {base} ({role})',
  'fleets.log.orderCmdMissionPct': 'Lệnh chỉ huy: {fleet} chỉnh tỉ lệ tham chiến ({summary})',
  'fleets.log.arrive': '{fleet} đã đến {base} ({role})',
  'fleets.log.battle': '{fleet} tham chiến tại {base} (tổn thất {losses} GEAR)',
  'fleets.reason.capitalGuard': 'Thủ vệ Thủ đô',
  'fleets.reason.defend': 'Phòng thủ chiều sâu',
  'fleets.reason.attack': 'Tổng tiến công',
  'fleets.reason.border': 'Cảnh giới biên phòng',
  'fleets.reason.reserve': 'Phát triển hòa bình',
  'fleets.reason.noPosture': 'Không có chủ trương',
  'fleets.enemyMove.unknown': 'hạm đội không rõ → {base}',
  'fleets.enemyMove.known': '{fleet} → {base} (còn {days} ngày)',

  // BR-19: Hành quân, Cổng phụ không gian & chuyển GEAR căn cứ
  'travel.leg.flight': 'bay {days} ngày',
  'travel.leg.gate': 'cổng {days} ngày',
  'travel.leg.subgate': 'cổng phụ {days} ngày',
  'travel.lostRoute': 'Mất đường hành quân, dừng tại {base}',
  'travel.orderedBy.commander': 'Chỉ huy',
  'travel.orderedBy.auto': 'Bộ Tư lệnh',
  'travel.gearTransferLabel': '{count} GEAR ({group})',
  'travel.subGate.name': 'Cổng phụ không gian',
  'travel.subGate.desc':
    'Cho phép hạm đội và GEAR nhảy cổng giữa các căn cứ có cổng của phe ta (nhanh gấp 5 lần + 1 lần mỗi MK).',

  // BR-17: Thủ hộ battle UI
  'guardian.classLabel': 'Mẫu hạm',
  'guardian.radarLabel': 'Thủ hộ',
  'guardian.chip.multiTarget': 'Đa mục tiêu ×{count}',
  'guardian.chip.frenzy': 'Cuồng bạo R{stacks} +{pct}% công',
  'guardian.chip.overlord': 'OVER LORD · {mode}',
  'guardian.detail.hpPct': 'HP {pct}%',
  'guardian.detail.shieldPct': 'Khiên {pct}%',
  'guardian.detail.spPct': 'SP {pct}%',
  'guardian.detail.close': 'Đóng',
  'guardian.banner.title': 'OVER LORD · {mode}',
  'guardian.prestage.capitalPrefix': 'Thủ đô {name}',
  'guardian.prestage.stepRedAlert': 'Báo động đỏ',
  'guardian.prestage.stepRoyalReinforce': 'Viện binh hoàng gia (+{count} GEAR)',
  'guardian.prestage.stepLastStand': 'Tử thủ',
  'guardian.prestage.stepGuardian': 'Thủ hộ xuất trận',
  'guardian.result.killTitle': 'Hạ gục {name}!',
  'guardian.result.rewardCr': 'Credits (CR)',
  'guardian.result.rewardWp': 'Chiến công (WP)',
  'guardian.result.rewardExpCard': 'Thẻ EXP',
  'guardian.result.rewardCreditCard': 'Thẻ Credit',
  'guardian.result.rewardSkillChestActive': 'Rương thẻ Kỹ năng Chủ động',
  'guardian.result.rewardSkillChestPassive': 'Rương thẻ Kỹ năng Bị động',
  'guardian.result.rewardSkippedNote': 'Chưa có trong game (bỏ qua): {items}',
  'admirals.displayName': 'Đô đốc {name} · Chuyên môn: {className}',
  'admirals.groupLabel': 'Đô đốc hạm đội',
  'admirals.tier.legendary': 'Huyền thoại',
  'admirals.tier.recruit': 'Tuyển dụng',
  'admirals.scope.fleet': 'Hạm đội',
  'admirals.scope.side': 'Toàn phe (tại trận)',
  'admirals.scope.base': 'Căn cứ đóng quân',
  'admirals.scope.nation': 'Toàn quốc gia',
  'admirals.scope.commander': 'Theo chỉ huy',
  'admirals.err.disabled': 'Hệ thống Đô đốc đang tắt.',
  'admirals.err.notFound': 'Không tìm thấy Đô đốc hoặc Hạm đội.',
  'admirals.err.alreadyAssigned': 'Đô đốc này đã được bổ nhiệm cho hạm đội khác.',
  'admirals.err.insufficientFund': 'Quỹ quốc gia không đủ CR để tuyển Đô đốc.',
  'admirals.err.invalidClass': 'Chuyên môn Đô đốc không hợp lệ.',

  // BR-21: Bộ Tư lệnh tab UI
  'command.tab.fleet': 'Bộ Tư lệnh',
  'command.fleet.title': 'Bộ Tư lệnh Hạm đội',
  'command.fleet.summaryLine':
    '{fleets} hạm đội chính quy · {inFleets}/{cap} GEAR ({ready} sẵn sàng) · Dự bị: {reserve} · Đang hành quân: {moving} · Đô đốc tự do: {freeAdmirals}',
  'command.fleet.statusBarLabel': 'Phân bổ trạng thái hạm đội',
  'command.fleet.statusCount.capital': 'Tại thủ đô: {count}',
  'command.fleet.statusCount.atBase': 'Tại căn cứ: {count}',
  'command.fleet.statusCount.moving': 'Đang hành quân: {count}',
  'command.fleet.statusCount.inBattle': 'Đang trong trận: {count}',
  'command.fleet.collapseAll': 'Thu gọn tất cả',
  'command.fleet.expandAll': 'Mở rộng tất cả',
  'command.fleet.section.regular': 'Hạm đội chính quy ({count})',
  'command.fleet.section.marching': 'Hành quân ({count})',
  'command.fleet.section.reserve': 'Dự bị ({reserve} GEAR)',
  'command.fleet.section.admirals': 'Đô đốc ({assigned}/{total})',
  'command.fleet.section.log': 'Nhật ký ({count})',
  'command.fleet.disabled': 'Hệ thống Hạm đội chính quy đang tắt trong cấu hình Admin.',
  'command.fleet.createBtn': '+ Tạo hạm đội',
  'command.fleet.noAdmiral': 'Chưa bổ nhiệm đô đốc',
  'command.fleet.gearSummary': '{ready}/{total} GEAR',
  'command.fleet.role.defend': 'Phòng thủ',
  'command.fleet.role.assault': 'Tấn công',
  'command.fleet.role.patrol': 'Tuần tra',
  'command.fleet.role.pirate': 'Truy quét',
  'command.fleet.role.reserve': 'Dự bị',
  'command.fleet.roleLabel': 'Vai trò: {role}',
  'command.fleet.autoOn': 'Tự điều BẬT',
  'command.fleet.autoOff': 'Tự điều TẮT',
  'command.fleet.expandDetails': 'Chi tiết & Lệnh',
  'command.fleet.collapseDetails': 'Thu gọn',
  'command.fleet.readinessLine': 'Sẵn sàng: {ready} · Đang sửa: {repairing} · Đang nghỉ: {resting}',
  'command.fleet.avgLevelLine': 'Cấp GEAR trung bình: Lv.{level}',
  'command.fleet.admiralBuffsTitle': 'Buff Đô đốc',
  'command.fleet.noAdmiralBuffs': 'Chưa có buff (chưa bổ nhiệm đô đốc)',
  'command.fleet.missionPctTitle': 'Tỉ lệ nhiệm vụ trực tiếp',
  'command.fleet.missionPctRow': '{role} {pct}% → {count}/{total} GEAR',
  'command.fleet.pendingFlagship': 'Đang đổi kỳ hạm → {name} (xong ngày {day})',
  'command.fleet.statusPrefix.capital': 'Đóng quân tại thủ đô',
  'command.fleet.statusPrefix.atBase': 'Đang ở căn cứ',
  'command.fleet.statusPrefix.moving': 'Đang hành quân →',
  'command.fleet.statusSuffix.moving': '(còn {days} ngày)',
  'command.fleet.statusPrefix.inBattle': 'Đang trong trận tại',
  'command.fleet.btn.move': 'Điều tới căn cứ',
  'command.fleet.btn.role': 'Đổi vai trò',
  'command.fleet.btn.recall': 'Thu hồi về thủ đô',
  'command.fleet.btn.transferGear': 'Chuyển GEAR',
  'command.fleet.btn.admiral': 'Đổi đô đốc',
  'command.fleet.btn.flagship': 'Đổi kỳ hạm',
  'command.fleet.btn.rename': 'Đổi tên',
  'command.fleet.btn.missionPct': 'Chỉnh % nhiệm vụ',
  'command.fleet.flagshipCapitalNote': 'mất {days} ngày · chỉ ở thủ đô',
  'command.fleet.dialog.moveTitle': 'Điều hạm đội {name} tới căn cứ',
  'command.fleet.dialog.targetBase': 'Căn cứ phe ta',
  'command.fleet.dialog.assignRole': 'Vai trò tại căn cứ',
  'command.fleet.dialog.routePreview': 'Tổng thời gian hành quân: {days} ngày',
  'command.fleet.dialog.routeAlreadyThere': 'Hạm đội đang ở căn cứ này (0 ngày)',
  'command.fleet.dialog.routeUnreachable': 'Không tìm thấy tuyến hành quân tới căn cứ này',
  'command.fleet.dialog.roleTitle': 'Đổi vai trò · {name}',
  'command.fleet.dialog.gearTitle': 'Chuyển GEAR · {name}',
  'command.fleet.dialog.fromSource': 'Từ nguồn',
  'command.fleet.dialog.toTarget': 'Tới đích',
  'command.fleet.dialog.gearAmount': 'Số lượng GEAR',
  'command.fleet.dialog.reserveOption': 'Dự bị thủ đô ({count} GEAR)',
  'command.fleet.dialog.admiralTitle': 'Đổi đô đốc · {name}',
  'command.fleet.dialog.unassignAdmiral': 'Tháo đô đốc (để trống)',
  'command.fleet.dialog.flagshipTitle': 'Đổi kỳ hạm · {name}',
  'command.fleet.dialog.flagshipDaysHint': 'Đổi kỳ hạm tại thủ đô mất {days} ngày.',
  'command.fleet.dialog.renameTitle': 'Đổi tên hạm đội',
  'command.fleet.dialog.missionPctTitle': 'Chỉnh tỉ lệ nhiệm vụ · {name}',
  'command.fleet.dialog.createTitle': 'Tạo hạm đội mới',
  'command.fleet.dialog.fleetName': 'Tên hạm đội',
  'command.fleet.dialog.suggestName': 'Gợi ý ngẫu nhiên',
  'command.fleet.dialog.flagship': 'Kỳ hạm',
  'command.fleet.dialog.admiral': 'Đô đốc',
  'command.fleet.dialog.autoAdmiral': 'Tự bổ nhiệm đô đốc phù hợp',
  'command.fleet.dialog.noAdmiralOption': 'Chưa bổ nhiệm',
  'command.fleet.dialog.gearFromReserve': 'GEAR từ dự bị (tối đa {max})',
  'command.fleet.dialog.confirm': 'Xác nhận',
  'command.fleet.dialog.cancel': 'Huỷ',
  'command.fleet.emptyFleets': 'Chưa có hạm đội chính quy nào.',
  'command.fleet.marching.empty': 'Không có hạm đội hay đội GEAR nào đang hành quân.',
  'command.fleet.marching.kindFleet': 'Hạm đội',
  'command.fleet.marching.kindTransfer': 'Chuyển GEAR căn cứ',
  'command.fleet.marching.etaRemain': 'còn {days} ngày {hours} giờ',
  'command.fleet.marching.etaArrival': 'Dự kiến tới: {date}',
  'command.fleet.marching.orderedBy': 'Lệnh: {by}',
  'command.fleet.marching.orderedAuto': 'Bộ Tư lệnh tự điều',
  'command.fleet.marching.recall': 'Thu hồi',
  'command.fleet.marching.enemyTitle': 'Phe địch (theo tình báo)',
  'command.fleet.reserve.desc':
    'Dự bị tại thủ đô {capital} (MK {mk}): {reserve} GEAR dự bị · {inFleets}/{cap} GEAR đang biên chế.',
  'command.fleet.reserve.newFleet': 'Lập hạm đội mới',
  'command.fleet.reserve.reinforceFleet': 'Bổ sung cho hạm đội',
  'command.fleet.admirals.recruitBtn': 'Tuyển đô đốc ({cost} CR)',
  'command.fleet.admirals.assignBtn': 'Bổ nhiệm',
  'command.fleet.admirals.profileBtn': 'Hồ sơ',
  'command.fleet.admirals.profileHint': 'Mở hồ sơ Đô đốc trong Thư viện',
  'library.admiral.specialtyLine': 'Chuyên môn: {className}',
  'library.admiral.statusFree': 'Rảnh',
  'library.admiral.legendaryHeading': '20 Đô đốc huyền thoại',
  'library.admiral.legendarySub':
    'Đô đốc huyền thoại Liên minh VSS — hiệu ứng buff tối đa 100%',
  'library.admiral.recruitsHeading': 'Đô đốc tuyển',
  'library.admiral.recruitsSub':
    '20 chuyên môn tuyển dụng — buff ở mức {pct}% và danh sách đô đốc đã tuyển bên phe mình',
  'library.admiral.sexAgeLine': '{sex} · {age} tuổi',
  'library.admiral.sexM': 'Nam',
  'library.admiral.sexF': 'Nữ',
  'library.admiral.classHeading': 'Chuyên môn',
  'library.admiral.buffsHeading': 'Hiệu ứng Đô đốc',
  'library.admiral.personalityHeading': 'Tính cách & Điều hành',
  'library.admiral.descriptionHeading': 'Mô tả & Xuất thân',
  'library.admiral.currentFleetHeading': 'Hạm đội hiện tại',
  'library.admiral.goToFleetCommand': 'Mở trong Bộ Tư lệnh',
  'library.admiral.backToGrid': 'Quay lại danh sách Đô đốc',
  'library.admiral.recruitRowNone': 'Chưa tuyển đô đốc chuyên môn này',
  'library.admiral.recruitBadge': 'Đô đốc tuyển · {pct}%',
  'library.admiral.legendaryBadge': 'Huyền thoại · {code}',
  'library.admiral.classArtHidden': 'Ảnh đại diện chuyên môn · Ẩn mặt',
  'library.admiral.personalityFollowCmd':
    'Luôn điều hạm đội theo sát căn cứ Chỉ huy đang chiến đấu',
  'library.admiral.personalityStayCapital':
    'Ưu tiên giữ Thủ đô và phòng thủ hậu phương',
  'library.admiral.personalityJoinFleets':
    'Ưu tiên phối hợp tại căn cứ có từ 2 hạm đội phe mình trở lên',
  'library.admiral.personalityPrefer': 'Ưu tiên vai trò: {roles}',
  'library.admiral.personalityAvoid': 'Tránh tình huống: {avoid}',
  'library.admiral.avoid.retreat_early': 'rút lui sớm',
  'library.admiral.avoid.outnumbered': 'trận áp đảo bất lợi',
  'command.fleet.admirals.freeStatus': 'Tự do',
  'command.fleet.admirals.assignedTo': 'Hạm đội: {fleet}',
  'command.fleet.admirals.classLabel': 'Chọn chuyên môn để tuyển',
  'command.fleet.admirals.assignDialogTitle': 'Bổ nhiệm {name}',
  'command.fleet.admirals.pickFleet': 'Chọn hạm đội',
  'command.fleet.log.empty': 'Chưa có dòng nhật ký phù hợp bộ lọc.',
  'command.fleet.log.filter.order_cmd': 'Lệnh của Chỉ huy',
  'command.fleet.log.filter.order_auto': 'Tự điều',
  'command.fleet.log.filter.arrive': 'Hành quân',
  'command.fleet.log.filter.battle': 'Trận',
  'command.fleet.error.generic': 'Không thể thực hiện thao tác ({reason}).',
  'command.fleet.error.noFleetTarget': 'Không có hạm đội nào khả dụng để bổ sung.',
  'baseScreen.v2.factionAllied': 'Vệ Tinh Liên Minh (VSS)',
  'baseScreen.v2.collapseAll': 'Thu gọn tất cả',
  'baseScreen.v2.expandAll': 'Mở rộng tất cả',
  'baseScreen.v2.section.activeOps': 'Nhiệm vụ / trận đang chạy',
  'baseScreen.v2.section.manager': 'Trưởng căn cứ',
  'baseScreen.v2.section.history': 'Diễn biến 30 ngày',
  'baseScreen.v2.section.buffs': 'Buff căn cứ',
  'baseScreen.v2.section.fund': 'Quỹ căn cứ',
  'baseScreen.v2.section.overviewInfo': 'Vị trí, an ninh & tin tức',
  'baseScreen.v2.section.forcesOld': 'Lực lượng (cũ)',
  'baseScreen.v2.section.buildings': 'Công trình',
  'baseScreen.v2.section.missions': 'Nhiệm vụ',
  'baseScreen.v2.activeOps.underAttack': 'Đang bị bao vây / tấn công',
  'baseScreen.v2.activeOps.raidCountdown': 'Đếm ngược tập kích: còn {months} tháng',
  'baseScreen.v2.activeOps.pirate': 'Cướp biển đang quấy nhiễu căn cứ',
  'baseScreen.v2.activeOps.autoCount': '{count} lệnh tự động đang chạy',
  'baseScreen.v2.manager.deputySummary': 'Phó căn cứ',
  'baseScreen.v2.manager.buffCount': '{count} buff',
  'baseScreen.v2.manager.changeBtn': 'Đổi trưởng',
  'baseScreen.v2.manager.profileHint': 'Xem hồ sơ trưởng căn cứ',
  'baseScreen.v2.manager.buffsHeading': 'Hiệu ứng & năng lực',
  'baseScreen.v2.manager.quirkLabel': 'Điểm yếu / Khuyết điểm:',
  'baseScreen.v2.manager.personalityLabel': 'Tính cách:',
  'baseScreen.v2.manager.monthsInOffice': 'Thâm niên tại vị: {months} tháng',
  'baseScreen.v2.manager.autoActionsHeading': '3 hành động tự động gần nhất',
  'baseScreen.v2.manager.autoActionsEmpty': 'Chưa có hành động tự động gần đây.',
  'baseScreen.v2.manager.switchOffNote': 'Tính năng Trưởng căn cứ đang tắt.',
  'baseScreen.v2.history.empty': 'Chưa có dữ liệu',
  'baseScreen.v2.history.summary': 'HP {hp}% ({delta}% / {days} ngày)',
  'baseScreen.v2.history.hpLabel': 'HP%',
  'baseScreen.v2.history.shieldLabel': 'Khiên%',
  'baseScreen.v2.history.dayTick': 'N{day}',
  'baseScreen.v2.history.ariaLabel': 'Biểu đồ HP% và Khiên% 30 ngày gần nhất',
  'baseScreen.v2.buffs.moreChips': '+{count}',
  'baseScreen.v2.fund.summary': 'Quỹ {cr} CR · {delta} / tháng',
  'baseScreen.v2.fund.wpLine': '{wp} WP quỹ căn cứ',
  'baseScreen.v2.fund.thisMonthInOut': 'Thu / Chi tháng gần nhất',
  'baseScreen.v2.fund.inLabel': 'Thu: {amount} CR',
  'baseScreen.v2.fund.outLabel': 'Chi: {amount} CR',
  'baseScreen.v2.fund.wpInLabel': 'WP vào: +{amount} WP',
  'baseScreen.v2.fund.trendHeading': 'Xu hướng 6 tháng gần nhất',
  'baseScreen.v2.fund.monthTick': 'T{month}',
  'baseScreen.v2.fund.legendIn': 'Thu CR',
  'baseScreen.v2.fund.legendOut': 'Chi CR',
  'baseScreen.v2.overviewInfo.summary': 'An ninh {score}/100 · Tiếp tế {supply}% · {newsCount} tin',
  'baseScreen.v2.section.forces': 'Lực lượng',
  'baseScreen.v2.section.actions': 'Hành động căn cứ / quốc gia',
  'baseScreen.v2.section.log': 'Log căn cứ',
  'baseScreen.v2.forces.summary': 'Sẵn sàng {ready} · Nhiệm vụ {mission} · Đang sửa {repair} · Dự phòng {spare}',
  'baseScreen.v2.forces.poolBarTitle': 'Tổng quan phân bổ GEAR',
  'baseScreen.v2.forces.pool.ready': 'Sẵn sàng: {n}',
  'baseScreen.v2.forces.pool.mission': 'Làm nhiệm vụ: {n}',
  'baseScreen.v2.forces.pool.repairing': 'Đang sửa: {n}',
  'baseScreen.v2.forces.pool.spare': 'Dự phòng: {n}',
  'baseScreen.v2.forces.commitTitle': 'Bảng điều quân theo nhiệm vụ',
  'baseScreen.v2.forces.priorityRule': 'Ưu tiên: Hạm đội > Căn cứ > Quốc gia > Admin',
  'baseScreen.v2.forces.editBaseBtn': 'Chỉnh tỉ lệ căn cứ',
  'baseScreen.v2.forces.resetDefaultBtn': 'Về mặc định',
  'baseScreen.v2.forces.editFleetBtn': 'Chỉnh tỉ lệ hạm đội',
  'baseScreen.v2.forces.col.group': 'Đội / Hạm đội',
  'baseScreen.v2.forces.col.defend': 'Phòng thủ',
  'baseScreen.v2.forces.col.assault': 'Tấn công',
  'baseScreen.v2.forces.col.patrol': 'Tuần tra',
  'baseScreen.v2.forces.col.pirate': 'Diệt CB',
  'baseScreen.v2.forces.theoLabel': 'Theo {layer}',
  'baseScreen.v2.forces.cellValue': '{pct}% ({count})',
  'baseScreen.v2.forces.layer.admin': 'Admin',
  'baseScreen.v2.forces.layer.nation': 'Quốc gia',
  'baseScreen.v2.forces.layer.base': 'Căn cứ',
  'baseScreen.v2.forces.layer.commander': 'Chỉ huy',
  'baseScreen.v2.forces.layer.fleet': 'Hạm đội',
  'baseScreen.v2.forces.rowGroup.local': 'Đội phòng thủ căn cứ ({n})',
  'baseScreen.v2.forces.rowGroup.garrison': 'Đội đồn trú ({n})',
  'baseScreen.v2.forces.rowGroup.orbital': 'Đội quỹ đạo ({n})',
  'baseScreen.v2.forces.rowGroup.patrol': 'Đội tuần tra ({n})',
  'baseScreen.v2.forces.fleetRowTitle': 'Hạm đội {name} ({count}) · Đô đốc {admiral} · vai {role} · {flagship}',
  'baseScreen.v2.forces.noAdmiral': 'Chưa có',
  'baseScreen.v2.forces.editorTitle': 'Chỉnh tỉ lệ căn cứ (lớp Chỉ huy)',
  'baseScreen.v2.forces.editorBudgetNote': 'Tổng hàng: {sum}% / Ngân sách {budget}%. Nếu tổng khác {budget}%, khi lưu hệ thống tự chia lại theo tỉ lệ.',
  'baseScreen.v2.forces.editorSave': 'Lưu tỉ lệ căn cứ',
  'baseScreen.v2.forces.editorCancel': 'Đóng',
  'baseScreen.v2.forces.noFleets': 'Chưa có hạm đội nào đóng tại căn cứ này.',
  'baseScreen.v2.ops.summaryNone': 'Không có trận hoặc lệnh tự động',
  'baseScreen.v2.ops.runningAutoHeading': 'Nhiệm vụ tự động đang chạy ({count})',
  'baseScreen.v2.ops.runningAutoLine': '{kind} · Hiệp {round}/{rounds} · Phe ta {our}/{ourStart} vs Địch {enemy}/{enemyStart}',
  'baseScreen.v2.ops.deployAutoRunBtn': 'Xuất kích',
  'baseScreen.v2.ops.autoDispatchBtn': 'Tự điều quân',
  'baseScreen.v2.ops.autoDispatchDone': 'Đã mở nhiệm vụ tự điều quân ({kind}).',
  'baseScreen.v2.ops.autoDispatchFail': 'Không thể tự điều quân ({reason}).',
  'baseScreen.v2.buildings.summaryLineLocked': '{name} · Lv.{level}/{max} · Cần {mk}',
  'baseScreen.v2.buildings.summaryLineActive': '{name} · Lv.{level}/{max} · Đang xây (còn {duration})',
  'baseScreen.v2.buildings.summaryLineOk': '{name} · Lv.{level}/{max}',
  'baseScreen.v2.buildings.showAllBtn': 'Xem tất cả',
  'baseScreen.v2.buildings.hideAllBtn': 'Thu gọn danh sách',
  'baseScreen.v2.actions.summary': 'Căn cứ & Quốc gia',
  'baseScreen.v2.actions.baseHeading': 'Hành động căn cứ',
  'baseScreen.v2.actions.nationHeading': 'Hành động quốc gia',
  'baseScreen.v2.actions.supportMission': 'Nhiệm vụ hỗ trợ',
  'baseScreen.v2.actions.hireGarrison': 'Thuê GEAR đồn trú',
  'baseScreen.v2.actions.moveGear': 'Điều quân',
  'baseScreen.v2.actions.repair': 'Sửa chữa / Xây lại',
  'baseScreen.v2.actions.callFleet': 'Gọi hạm đội tới',
  'baseScreen.v2.actions.reserveFleet': 'Quân dự bị',
  'baseScreen.v2.actions.mercenary': 'Lính đánh thuê QG',
  'baseScreen.v2.actions.comingSoon': 'Sắp có',
  'baseScreen.v2.actions.emergencyAid': 'Viện trợ khẩn',
  'baseScreen.v2.actions.moveGearTitle': 'Điều quân từ {base}',
  'baseScreen.v2.actions.moveGearTarget': 'Căn cứ phe ta đích',
  'baseScreen.v2.actions.moveGearGroup': 'Nhóm quân',
  'baseScreen.v2.actions.moveGearCount': 'Số lượng (sẵn sàng: {ready})',
  'baseScreen.v2.actions.moveGearRouteDays': 'Hành trình dự kiến: {days} ngày',
  'baseScreen.v2.actions.moveGearNoRoute': 'Không có tuyến đường khả dụng.',
  'baseScreen.v2.actions.moveGearSubmit': 'Xác nhận điều quân',
  'baseScreen.v2.actions.moveGearSuccess': 'Đã điều {count} GEAR sang {target} ({days} ngày).',
  'baseScreen.v2.actions.moveGearFail': 'Không thể điều quân ({reason}).',
  'baseScreen.v2.actions.callFleetTitle': 'Gọi hạm đội tới {base}',
  'baseScreen.v2.actions.callFleetSelect': 'Chọn hạm đội phe ta',
  'baseScreen.v2.actions.callFleetRole': 'Vai trò khi tới',
  'baseScreen.v2.actions.callFleetSubmit': 'Điều hạm đội tới',
  'baseScreen.v2.actions.callFleetEmpty': 'Không có hạm đội phe ta nào khác để điều động.',
  'baseScreen.v2.actions.callFleetSuccess': 'Đã điều {fleet} tới {base}.',
  'baseScreen.v2.actions.callFleetFail': 'Không thể điều hạm đội ({reason}).',
  'baseScreen.v2.actions.reserveTitle': 'Điều quân dự bị từ Thủ đô tới {base}',
  'baseScreen.v2.actions.reserveAvailable': 'Quân dự bị thủ đô hiện có: {n} GEAR',
  'baseScreen.v2.actions.reserveFleetName': 'Tên hạm đội mới',
  'baseScreen.v2.actions.reserveFlagship': 'Kỳ hạm',
  'baseScreen.v2.actions.reserveGearCount': 'Số GEAR điều động',
  'baseScreen.v2.actions.reserveRole': 'Vai trò tại {base}',
  'baseScreen.v2.actions.reserveSubmit': 'Lập hạm đội & điều tới',
  'baseScreen.v2.actions.reserveEmpty': 'Quân dự bị thủ đô hiện không còn GEAR.',
  'baseScreen.v2.actions.reserveSuccess': 'Đã lập {fleet} ({count} GEAR) và điều tới {base}.',
  'baseScreen.v2.actions.reserveFail': 'Không thể lập hạm đội ({reason}).',
  'baseScreen.v2.actions.repairPanelTitle': 'Sửa chữa / Xây lại — {base}',
  'baseScreen.v2.actions.repairNoneNeeded': 'Căn cứ đang ở trạng thái đầy đủ.',
  'baseScreen.v2.actions.repairHpBtn': 'Sửa HP căn cứ',
  'baseScreen.v2.actions.repairShieldBtn': 'Nạp Khiên căn cứ',
  'baseScreen.v2.actions.repairBaseBtn': 'Khôi phục căn cứ',
  'baseScreen.v2.actions.repairDone': 'Đã thực hiện sửa chữa.',
  'baseScreen.v2.actions.repairFail': 'Không thể sửa ({reason}).',
  'baseScreen.v2.log.summary': '{count} sự kiện',
  'baseScreen.v2.log.filter.all': 'Tất cả',
  'baseScreen.v2.log.filter.battle': 'Trận',
  'baseScreen.v2.log.filter.takeover': 'Tiếp quản',
  'baseScreen.v2.log.filter.auto': 'Tự động',
  'baseScreen.v2.log.filter.building': 'Công trình',
  'baseScreen.v2.log.empty': 'Không có nhật ký phù hợp bộ lọc.',
  'admin.fleetHire.sectionTitle': 'Tuyển GEAR chính quy',
  'admin.fleetHire.sectionDesc': 'Hệ số giá GEAR theo lực lượng (căn cứ / quốc gia / chỉ huy) và tự tuyển hàng tháng cho AI.',
  'admin.fleetHire.enabledLabel': 'Bật tuyển GEAR chính quy',
  'admin.fleetHire.enabledDesc': 'Cho phép dùng quỹ quốc gia tuyển thêm GEAR chính quy vào dự bị tại Thủ đô.',
  'admin.fleetHire.aiEnabledLabel': 'Bật AI tự tuyển hàng tháng',
  'admin.fleetHire.aiEnabledDesc': 'Mỗi tháng thế giới, cả hai phe (phe người chơi chỉ khi Bộ Tư lệnh tự điều BẬT) chi nửa phần quỹ vượt mức giữ để tuyển GEAR.',
  'admin.fleetHire.resetBtn': 'Khôi phục mặc định',
  'admin.fleetHire.multBase': 'Hệ số giá — Lực lượng căn cứ',
  'admin.fleetHire.multBaseEx': 'VD: {mult} × {basePrice} = {price} CR / GEAR căn cứ',
  'admin.fleetHire.multNational': 'Hệ số giá — Hạm đội quốc gia',
  'admin.fleetHire.multNationalEx': 'VD: {mult} × {basePrice} = {price} CR / GEAR quốc gia',
  'admin.fleetHire.multCommander': 'Hệ số giá — Lực lượng chỉ huy',
  'admin.fleetHire.multCommanderEx': 'VD: {mult} × {basePrice} = {price} CR / GEAR chỉ huy',
  'admin.fleetHire.aiKeepFundPctLabel': 'Tỷ lệ quỹ AI giữ lại (%)',
  'admin.fleetHire.aiKeepFundPctEx': 'VD: Quỹ {fund} CR · giữ {pct}% ({keep} CR) · chi nửa phần dư = {half} CR (~{hired} GEAR)',
  'command.fleet.reserve.hireTitle': 'Tuyển GEAR chính quy (tại Thủ đô)',
  'command.fleet.reserve.hireBtn': 'Tuyển',
  'command.fleet.reserve.hireLiveLine': '{amount} GEAR × {price} CR = {cost} CR từ quỹ quốc gia · dự bị sau khi tuyển: {reserveAfter} · tổng {totalAfter} / trần {ceiling}',
  'command.fleet.reserve.hireDisabled': 'đã tắt tuyển GEAR',
  'command.fleet.reserve.hireInvalid': 'nhập số nguyên ≥ 1',
  'command.fleet.reserve.hireOverCeiling': 'vượt trần',
  'command.fleet.reserve.hireNoFunds': 'thiếu quỹ',
  'admin.worldGen.startFleets.title': 'Số hạm đội ban đầu',
  'admin.worldGen.startGearPerFleet.title': 'GEAR mỗi hạm đội',
  'admin.worldGen.startFleets.ex': '{fleets} × {gear} = {total} GEAR mỗi phe',
  'baseScreen.forces.summaryMoreGear': '{count} GEAR khác',
  'baseScreen.forces.summaryMoreEmpty': '{count} chỗ trống',
  'baseScreen.forces.summaryPrefix': '… và {details}',

  // FOE-ECON-1: Kinh tế phe địch
  'admin.nationSection.enemyEconomy.title': 'Kinh tế phe địch',
  'admin.nationSection.enemyEconomy.desc':
    'Thu nhập căn cứ địch, phí duy trì, dự trữ theo học thuyết, tự tuyển đồn trú, tiếp tế và ngày hành quân tuyển mới',
  'admin.nation.enemyEconomy.enabled': 'Bật kinh tế phe địch',
  'admin.nation.enemyEconomy.enabledHint':
    'Tắt = căn cứ địch giữ nguyên như trước (không thu nhập/duy trì/chi tiêu tự động).',
  'admin.nation.enemyEconomy.battleFundEnabled': 'Thưởng quỹ trận cho phe địch',
  'admin.nation.enemyEconomy.battleFundHint':
    'Khi phe địch thắng phòng thủ hoặc đánh thắng cuộc đột kích, căn cứ địch gần nhất nhận quỹ trận.',
  'admin.nation.enemyEconomy.incomeMultPct': 'Hệ số thu nhập phe địch (%)',
  'admin.nation.enemyEconomy.incomeMultEx':
    'Căn cứ địch thu 1.000 CR/tháng × {pct}% → {base} quỹ căn cứ, {nation} ngân khố địch',
  'admin.nation.enemyEconomy.reserveTitle': 'Dự trữ ngân khố theo học thuyết lãnh đạo (%)',
  'admin.nation.enemyEconomy.reserveNote':
    'Chính sách Tổng động viên trừ thêm 10 điểm % khi đang bật (tối thiểu 0%).',
  'admin.nation.enemyEconomy.reserve.hieu_chien': 'Hiếu chiến (Varnus)',
  'admin.nation.enemyEconomy.reserve.phong_thu': 'Phòng thủ (Seraphine)',
  'admin.nation.enemyEconomy.reserve.kinh_te': 'Kinh tế (Morgana)',
  'admin.nation.enemyEconomy.reserve.can_bang': 'Cân bằng (Evangeline)',
  'admin.nation.enemyEconomy.reserveEx':
    'Giữ dự trữ {pct}%: ngân khố 50.000 thì chỉ chi tới {spendable}',
  'admin.nation.enemyEconomy.refillMaxPerMonth': 'Tối đa tuyển đồn trú / căn cứ / tháng',
  'admin.nation.enemyEconomy.refillMaxUnlimitedEx':
    '0 = không giới hạn (tuyển tối đa tới trần nếu còn quỹ và dân)',
  'admin.nation.enemyEconomy.refillMaxLimitedEx':
    'Mỗi căn cứ địch tuyển tối đa {max} GEAR đồn trú mỗi tháng',
  'admin.nation.enemyEconomy.supplyBuyBelow': 'Mua tiếp tế khi dưới (%)',
  'admin.nation.enemyEconomy.supplyBuyBelowEx':
    'Khi tiếp tế dưới {pct}%, căn cứ địch mua từng gói +10 cho tới ≥ {pct}%',
  'admin.nation.enemyEconomy.marchDaysPerHop': 'Ngày hành quân mỗi bước (tuyển mới, cả 2 phe)',
  'admin.nation.enemyEconomy.marchInstantEx':
    '0 = GEAR tuyển mới sẵn sàng ngay lập tức tại mọi căn cứ',
  'admin.nation.enemyEconomy.marchDaysEx':
    'Căn cứ cách Thủ đô 2 bước: GEAR tuyển mới đến sau {days} ngày (Thủ đô sẵn sàng ngay)',
  'admin.nation.enemyEconomy.resetBtn': 'Đặt lại mặc định',
  'admin.nationSection.storyteller.title': 'Người kể chuyện & chiến dịch',
  'admin.nationSection.storyteller.desc':
    'Điểm chiến dịch, 3 nhịp tung đòn và bảng chiến dịch thế giới (Tổng tấn công, Phá hoại) cho cả 2 phe.',
  'admin.storyteller.enabled': 'Bật Người kể chuyện & chiến dịch thế giới',
  'admin.storyteller.enabledDesc':
    'Khi tắt, hệ thống không tích điểm, không tạo chiến dịch và không làm thay đổi hạt giống thế giới.',
  'admin.storyteller.modeTitle': 'Nhịp chiến dịch',
  'admin.storyteller.mode.deu_dan': 'Đều đặn',
  'admin.storyteller.mode.don_dap': 'Dồn dập',
  'admin.storyteller.mode.ngau_nhien': 'Ngẫu nhiên',
  'admin.storyteller.modeMeaning.deu_dan': 'Đều đặn: mua từng chiến dịch khi đủ điểm',
  'admin.storyteller.modeMeaning.don_dap': 'Dồn dập: tích điểm rồi tung một đợt',
  'admin.storyteller.modeMeaning.ngau_nhien': 'Ngẫu nhiên: mỗi ngày 30% thử mua',
  'admin.storyteller.pointsPerDay': 'Điểm chiến dịch / ngày',
  'admin.storyteller.pointsPerDayEx':
    '{pts} điểm/ngày x Hiếu chiến {mult}% = {eff}/ngày: Phá hoại ({cost}) ~{days} ngày một lần',
  'admin.storyteller.growthPctPerYear': 'Tăng trưởng điểm / năm (%)',
  'admin.storyteller.growthPctPerYearEx':
    'Sau 2 năm: hệ số tốc độ x{mult} ({eff} điểm/ngày trước học thuyết)',
  'admin.storyteller.quietDaysAfterBig': 'Ngày yên lặng sau chiến dịch lớn',
  'admin.storyteller.quietDaysAfterBigEx':
    'Sau Tổng tấn công ở ngày 10: tạm nghỉ mua tới ngày {until}',
  'admin.storyteller.quietDaysAfterSmall': 'Ngày yên lặng sau chiến dịch nhỏ',
  'admin.storyteller.quietDaysAfterSmallEx':
    'Sau Phá hoại ở ngày 10: tạm nghỉ mua tới ngày {until}',
  'admin.storyteller.maxActiveOps': 'Tối đa chiến dịch đang chạy / phe (0 = không giới hạn)',
  'admin.storyteller.maxActiveOpsUnlimitedEx':
    '0 = không giới hạn số chiến dịch chạy cùng lúc',
  'admin.storyteller.maxActiveOpsLimitedEx':
    'Mỗi phe có tối đa {max} chiến dịch đang đếm ngược/kích hoạt cùng lúc',
  'admin.storyteller.doctrineMultTitle': 'Hệ số điểm theo học thuyết lãnh đạo địch (%)',
  'admin.storyteller.doctrineMultEx':
    '{pts} điểm/ngày x {mult}% = {eff} điểm/ngày',
  'admin.storyteller.policyMultTitle': 'Hệ số điểm theo chính sách Thế trận VSS (%)',
  'admin.storyteller.policy.tong_tien_cong': 'Tổng tiến công',
  'admin.storyteller.policy.phong_thu_chieu_sau': 'Phòng thủ chiều sâu',
  'admin.storyteller.policy.canh_gioi_bien_phong': 'Cảnh giới biên phòng',
  'admin.storyteller.policy.phat_trien_hoa_binh': 'Phát triển hòa bình',
  'admin.storyteller.policyMultEx':
    '{pts} điểm/ngày x {mult}% = {eff} điểm/ngày cho VSS',
  'admin.storyteller.opsTitle': 'Bảng chiến dịch thế giới',
  'admin.storyteller.opEnabled': 'Bật',
  'admin.storyteller.opWeight': 'Trọng số',
  'admin.storyteller.opWeightEx': 'Tỷ lệ chọn ~{pct}% (trọng số {w}/{total})',
  'admin.storyteller.opCost': 'Chi phí điểm',
  'admin.storyteller.opCostEx': 'Với {eff} điểm/ngày: tích đủ sau ~{days} ngày',
  'admin.storyteller.opCountdown': 'Ngày đếm ngược',
  'admin.storyteller.opCountdownEx':
    '0 = kích hoạt ngay; {days} ngày cho phe bị nhắm đánh chặn trước khi kích hoạt',
  'admin.storyteller.opDuration': 'Thời lượng (ngày)',
  'admin.storyteller.opDurationEx': 'Hiệu lực kéo dài {days} ngày kể từ khi kích hoạt',
  'admin.storyteller.param.raidsCount': 'Số căn cứ bị đột kích cùng lúc',
  'admin.storyteller.param.raidsCountEx': 'Mở đồng loạt tới {n} cuộc đột kích trong khu vực (vượt trần đột kích)',
  'admin.storyteller.param.shipPct': 'Tăng số tàu trong khu vực (%)',
  'admin.storyteller.param.shipPctEx': 'Trận 10 tàu -> +{extra} tàu phe phát động trong khu vực',
  'admin.storyteller.param.clashMultPct': 'Hệ số xác suất giao tranh VSS (%)',
  'admin.storyteller.param.clashMultPctEx': 'Xác suất 20% -> {after}% trên các cặp biên giới trong khu vực',
  'admin.storyteller.param.supplyDecayPct': 'Tăng tiêu hao tiếp tế (%)',
  'admin.storyteller.param.supplyDecayPctEx': 'Tiêu hao 10/ngày -> {after}/ngày tại căn cứ bị phong tỏa',
  'admin.storyteller.param.incomePct': 'Thay đổi thu nhập căn cứ (%)',
  'admin.storyteller.param.incomePctEx': 'Thu 10.000 CR -> {after} CR trong thời gian phong tỏa',
  'admin.storyteller.param.radarDamagePct': 'Thay đổi sát thương (Gây nhiễu radar, %)',
  'admin.storyteller.param.radarDamagePctEx': 'Đòn 1.000 ST -> {after} ST trong khu vực bị nhiễu',
  'admin.storyteller.param.radarCritRatePct': 'Thay đổi tỷ lệ chí mạng (%)',
  'admin.storyteller.param.radarCritRatePctEx': 'Chí mạng 25% -> {after}% trong khu vực bị nhiễu',
  'admin.storyteller.param.reinforceLevelPlus': 'Cộng cấp tàu (Tăng viện tiền tuyến)',
  'admin.storyteller.param.reinforceLevelPlusEx': 'Tàu cấp 20 -> cấp {after} tại căn cứ được tăng viện',
  'admin.storyteller.testTitle': 'Thử nghiệm nhanh chiến dịch',
  'admin.storyteller.testFactionHostile': 'Phe địch',
  'admin.storyteller.testFactionAllied': 'Phe ta (VSS)',
  'admin.storyteller.spawnNowBtn': 'Tạo chiến dịch ngay',
  'admin.storyteller.clearAllBtn': 'Xóa hết',
  'admin.storyteller.spawnOk': 'Đã tạo chiến dịch {op} ({faction}).',
  'admin.storyteller.spawnFail': 'Không tìm thấy mục tiêu biên giới hợp lệ để tạo chiến dịch.',
  'admin.storyteller.cleared': 'Đã xóa toàn bộ chiến dịch đang chạy.',
  'admin.storyteller.activeSummary': 'Đang chạy: {active} chiến dịch · Điểm địch: {hostilePts} · Điểm VSS: {alliedPts}',
  'admin.storyteller.resetDone': 'Đã khôi phục mặc định Người kể chuyện & chiến dịch.',

  // CMDR-2a1: Tab Hạm đội VSS Commander
  'command.tab.cmdr': 'Hạm đội VSS Commander',
  'command.cmdr.title': 'Hạm đội VSS Commander',
  'command.cmdr.countsLine':
    '{total} hạm (tối đa {max}) · Đi cùng {escort} · Chờ ở thủ đô {waiting} · Đang đi {moving} · Đóng ở căn cứ {posted}',
  'command.cmdr.joiningCountNote': '({count} đang tới gia nhập)',
  'command.cmdr.poolLine': 'Bể GEAR: {used}/{cap} (còn {free})',
  'command.cmdr.speedLine': 'Tốc độ x{mult}',
  'command.cmdr.manualOnlyLine': 'Chỉ chỉ huy được điều động',
  'command.cmdr.createBtn': 'Lập hạm đội',
  'command.cmdr.maxReached': 'Đã đạt tối đa ({total}/{max})',
  'command.cmdr.disabled': 'Hạm đội VSS Commander đang tắt.',
  'command.cmdr.funding.title': 'Quỹ nuôi quân hằng tháng',
  'command.cmdr.funding.summary':
    'Phí nuôi quân mỗi tháng: {total} CR (quốc gia {nation} · ví chỉ huy {wallet})',
  'command.cmdr.funding.sliderLabel': 'Phần quốc gia: {pct}%',
  'command.cmdr.funding.sliderEx':
    'Ví dụ: phí 100.000 CR/tháng → quốc gia {nation} CR · ví chỉ huy {wallet} CR',
  'command.cmdr.funding.walletAllBtn': '100% quỹ chỉ huy',
  'command.cmdr.funding.walletAllActive': 'Đang bật 100% quỹ chỉ huy (quốc gia 0%)',
  'command.cmdr.funding.capLeft': 'Hạn mức quốc gia còn lại: {left} CR / {cap} CR',
  'command.cmdr.funding.walletEnough':
    'Ví chỉ huy đủ trả ({wallet} CR ≥ {need} CR)',
  'command.cmdr.funding.walletShort':
    'Ví chỉ huy không đủ ({wallet} CR < {need} CR) — quốc gia trả thay tới hạn mức ({cap} CR), phần còn lại ghi nợ',
  'command.cmdr.funding.debtLine': 'Đang nợ quốc gia: {debt} CR',
  'command.cmdr.funding.payDebtBtn': 'Trả nợ',
  'command.cmdr.funding.openProposal':
    'Hội đồng đề xuất giảm phần quốc gia xuống {pct}% · còn {days} ngày, không trả lời thì tự duyệt',
  'command.cmdr.escort.title': 'Đi cùng chỉ huy ({count})',
  'command.cmdr.escort.posExact':
    'Chỉ huy đang ở {base} do trận đánh gần nhất ở đây',
  'command.cmdr.escort.posNear': 'Chỉ huy đang ở {base} (gần trận đánh gần nhất)',
  'command.cmdr.escort.posCapital':
    'Chỉ huy đang ở {base} (thủ đô, chưa có trận nào)',
  'command.cmdr.escort.moveHint':
    'Muốn đổi chỗ: đánh một trận ở căn cứ khác, hoặc điều hạm từ tab này',
  'command.cmdr.escort.countLabel': 'Số hạm đi cùng',
  'command.cmdr.escort.minLabel': 'Tối thiểu: {min}',
  'command.cmdr.escort.empty': 'Chưa có hạm đội nào đang đi cùng chỉ huy.',
  'command.cmdr.escort.up': 'Đưa lên',
  'command.cmdr.escort.down': 'Đưa xuống',
  'command.cmdr.escort.leaveBtn': 'Rời đoàn',
  'command.cmdr.escort.leaveConfirm': 'Điều đi',
  'command.cmdr.escort.joiningRow': 'Đang tới gia nhập, còn {days} ngày',
  'command.cmdr.gearRow': '{ready}/{total} GEAR (tối đa {max})',
  'command.cmdr.buyGearBtn': 'Mua GEAR',
  'command.cmdr.share.title': 'Chia quân với căn cứ',
  'command.cmdr.share.defend': 'Phòng thủ',
  'command.cmdr.share.assault': 'Tấn công',
  'command.cmdr.share.patrol': 'Tuần tra',
  'command.cmdr.share.pirate': 'Diệt cướp biển',
  'command.cmdr.share.mission': 'Nhiệm vụ',
  'command.cmdr.share.example':
    'Ví dụ 20 suất → hạm chỉ huy {cmdr} · căn cứ {base}',
  'command.cmdr.waiting.title': 'Chờ ở thủ đô ({count})',
  'command.cmdr.waiting.empty': 'Không có hạm đội nào đang chờ ở thủ đô.',
  'command.cmdr.waiting.selectAll': 'Chọn tất cả',
  'command.cmdr.waiting.unselectAll': 'Bỏ chọn hết',
  'command.cmdr.waiting.joinBtn': 'Đi cùng chỉ huy',
  'command.cmdr.dispatch.targetLabel': 'Căn cứ đích',
  'command.cmdr.dispatch.roleLabel': 'Vai trò',
  'command.cmdr.dispatch.tagUnderAttack': 'Đang bị đánh',
  'command.cmdr.dispatch.tagPirate': 'Có cướp biển',
  'command.cmdr.dispatch.tagDays': '{days} ngày',
  'command.cmdr.dispatch.previewNone': 'Chọn hạm đội để xem ngày tới nơi.',
  'command.cmdr.dispatch.previewOk':
    'Đến nơi theo hạm chậm nhất: {days} ngày (tới {base})',
  'command.cmdr.dispatch.previewBlocked': 'Không thể điều: {reason}',
  'command.cmdr.dispatch.btn': 'Điều {count} hạm đi',
  'command.cmdr.moving.title': 'Đang đi ({count})',
  'command.cmdr.moving.empty': 'Không có hạm đội nào đang di chuyển.',
  'command.cmdr.moving.daysLeft': 'còn {days} ngày',
  'command.cmdr.moving.recallBtn': 'Thu hồi',
  'command.cmdr.posted.title': 'Đóng ở căn cứ ({count})',
  'command.cmdr.posted.empty': 'Không có hạm đội nào đang đóng ở căn cứ.',
  'command.cmdr.posted.returnCapitalBtn': 'Về thủ đô',
  'command.cmdr.posted.moveOtherBtn': 'Điều đi nơi khác',
  'command.cmdr.dialog.createTitle': 'Lập Hạm đội VSS Commander',
  'command.cmdr.dialog.nameLabel': 'Tên hạm đội',
  'command.cmdr.dialog.suggestBtn': 'Đổi tên',
  'command.cmdr.dialog.flagshipLabel': 'Soái hạm',
  'command.cmdr.dialog.admiralLabel': 'Đô đốc rảnh',
  'command.cmdr.dialog.admiralAuto': 'Tự chọn đô đốc rảnh',
  'command.cmdr.dialog.admiralNone': 'Không bổ nhiệm',
  'command.cmdr.dialog.maxGearLabel': 'Số GEAR tối đa',
  'command.cmdr.dialog.createConfirm': 'Lập hạm đội',
  'command.cmdr.dialog.buyTitle': 'Mua GEAR cho hạm đội chỉ huy',
  'command.cmdr.dialog.pickFleetLabel': 'Chọn hạm đội',
  'command.cmdr.dialog.amountLabel': 'Số lượng GEAR',
  'command.cmdr.dialog.maxBtn': 'Tối đa',
  'command.cmdr.dialog.costLine':
    '{amount} × {price} CR = {cost} CR',
  'command.cmdr.dialog.upkeepAddLine':
    'Phí nuôi quân tăng thêm: +{cost} CR/tháng',
  'command.cmdr.dialog.buyConfirm': 'Mua {amount} GEAR',
  'command.cmdr.dialog.noEligibleFleet':
    'Không có hạm đội chỉ huy nào đang đứng yên để mua GEAR.',
  'command.cmdr.error.escort_min':
    'Phải giữ ít nhất {min} hạm đi cùng chỉ huy.',
  'command.cmdr.error.max_fleets': 'Đã đạt số hạm đội chỉ huy tối đa.',
  'command.cmdr.error.no_credits': 'Ví chỉ huy không đủ Credits.',
  'command.cmdr.error.over_max': 'Vượt số GEAR tối đa của hạm đội.',
  'command.cmdr.error.over_pool': 'Vượt bể GEAR chỉ huy.',
  'command.cmdr.error.busy': 'Hạm đội đang bận (đang đi, gia nhập hoặc giao chiến).',
  'command.cmdr.error.invalid_amount': 'Nhập số nguyên ≥ 1.',
  'command.cmdr.error.unreachable': 'Không có đường tới căn cứ đã chọn.',
  'command.cmdr.error.disabled': 'Tính năng đang tắt.',
  'command.cmdr.error.no_debt': 'Không còn nợ để trả.',
  'command.cmdr.error.generic': 'Không thể thực hiện ({reason}).',
};



