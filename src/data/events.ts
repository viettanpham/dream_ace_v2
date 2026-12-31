import type {
  EventCapRule,
  EventModifierTarget,
  EventScaleDef,
  EventSystemConfig,
  GameEvent,
} from '../types/game';

export const DEFAULT_EVENT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_EVENT_CAP_MAX_PCT = 999_999_999;
export const DEFAULT_EVENT_CAP_MIN_PCT = -100;

export const DEFAULT_EVENT_SCALES: readonly EventScaleDef[] = [
  {
    id: 'normal',
    nameVi: 'Bình thường',
    nameEn: 'Normal',
    effectMult: 1,
    feeMult: 1,
  },
  {
    id: 'big',
    nameVi: 'Lớn',
    nameEn: 'Big',
    effectMult: 2,
    feeMult: 5,
  },
  {
    id: 'huge',
    nameVi: 'Siêu lớn',
    nameEn: 'Huge',
    effectMult: 3,
    feeMult: 10,
  },
];

export const DEFAULT_EVENT_SYSTEM_CONFIG: EventSystemConfig = {
  enabled: true,
  councilIntervalMonths: 3,
  councilScandalEndFundPct: 5,
  aiMaxScaleFundPct: 10,
  frontlineLossThreshold: 2,
  baseEventChancePct: 5,
  baseEventCardDeadlineDays: 30,
  baseAutoFundMonthsUpkeep: 3,
  festivalPeoplePerCr: 100,
  medicinePeoplePerCr: 50,
  spyExchangeCr: 20000,
  spyInterrogateIntelLevel: 3,
  spyInterrogateDays: 30,
  securityMonthBaseFee: 100000,
  securityMonthStationedFee: 10000,
  securityMonthEliteFee: 30000,
  securityMonthExtendDays: 30,
  shoppingMonthFundMinNormal: 500000,
  shoppingMonthFundMinBig: 1000000,
  shoppingMonthFundMinHuge: 1500000,
  quocKhanhMonth: 9,
};

export function cloneDefaultEventScales(): EventScaleDef[] {
  return DEFAULT_EVENT_SCALES.map((s) => ({ ...s }));
}

export function cloneDefaultEventSystemConfig(): EventSystemConfig {
  return { ...DEFAULT_EVENT_SYSTEM_CONFIG };
}

export const EVENT_MODIFIER_TARGETS: readonly EventModifierTarget[] = [
  'exp',
  'credits',
  'wp',
  'damage',
  'def',
  'hp',
  'shield',
  'spRegen',
  'critRate',
  'dropRate',
  'shopPrice',
  'enemyCount',
  'enemyGear',
  'merchantUpgradePct',
  'merchantExtraItems',
  'ifPoints',
  'raidBoxRate',
] as const;

export const EVENT_ICON_IDS: readonly string[] = [
  'EV01',
  'EV02',
  'EV03',
  'EV04',
  'EV05',
  'EV06',
  'EV07',
  'EV08',
  'EV09',
  'EV10',
  'EV11',
  'EV12',
  'EV13',
  'EV14',
  'EV15',
  'EV16',
] as const;

export const EVENT_ICON_ID_SET = new Set<string>(EVENT_ICON_IDS);

export const DEFAULT_EVENT_CAPS: Record<EventModifierTarget, EventCapRule> = {
  exp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  credits: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  wp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  damage: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  def: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  hp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  shield: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  spRegen: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  critRate: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  dropRate: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  shopPrice: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  enemyCount: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  enemyGear: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  merchantUpgradePct: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  merchantExtraItems: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  ifPoints: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  raidBoxRate: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
};

export const SYS_EVENT_GOLDEN_HOUR_ID = 'sys_golden_hour';
export const SYS_EVENT_NATIONAL_SUPPORT_ID = 'sys_national_support';
export const SYS_EVENT_WP_WEEK_ID = 'sys_wp_week';
export const SYS_EVENT_ENEMY_REINFORCE_ID = 'sys_enemy_reinforce';
export const SYS_EVENT_INTEL_FESTIVAL_ID = 'sys_intel_festival';
export const SYS_EVENT_SCOUT_CONTEST_ID = 'sys_scout_contest';
export const SYS_EVENT_GALACTIC_FEDERATION_ID = 'sys_galactic_federation';

// EVENT3-ALL IDs
export const EVENT3_MUA_THIEN_THACH_ID = 'mua_thien_thach';
export const EVENT3_THI_TRUONG_GEAR_ID = 'thi_truong_gear';
export const EVENT3_KHUNG_HOANG_NANG_LUONG_ID = 'khung_hoang_nang_luong';
export const EVENT3_HOI_CHO_VU_KHI_ID = 'hoi_cho_vu_khi';
export const EVENT3_MUA_DI_CU_ID = 'mua_di_cu';
export const EVENT3_CON_SOT_KHOANG_SAN_ID = 'con_sot_khoang_san';

export const EVENT3_CHUC_MUNG_NAM_MOI_ID = 'chuc_mung_nam_moi';
export const EVENT3_HOA_DANG_ID = 'hoa_dang';
export const EVENT3_TRUONG_SINH_ID = 'truong_sinh';
export const EVENT3_QUOC_KHANH_ID = 'quoc_khanh';
export const EVENT3_UNG_HO_TIEN_TUYEN_ID = 'ung_ho_tien_tuyen';
export const EVENT3_MUNG_CHIEN_THANG_ID = 'mung_chien_thang';
export const EVENT3_QUOC_TANG_ID = 'quoc_tang';
export const EVENT3_NAM_BOI_THU_ID = 'nam_boi_thu';
export const EVENT3_BE_BOI_TAI_CHINH_ID = 'be_boi_tai_chinh';
export const EVENT3_NGAY_HOI_TUYEN_QUAN_ID = 'ngay_hoi_tuyen_quan';
export const EVENT3_THANG_SAN_XUAT_ID = 'thang_san_xuat';

export const EVENT3_LE_HOI_MUA_VU_ID = 'le_hoi_mua_vu';
export const EVENT3_DICH_BENH_ID = 'dich_benh';
export const EVENT3_DINH_CONG_ID = 'dinh_cong';
export const EVENT3_LAN_SONG_NHAP_CU_ID = 'lan_song_nhap_cu';
export const EVENT3_MO_MOI_ID = 'mo_moi';
export const EVENT3_SU_CO_CONG_TRINH_ID = 'su_co_cong_trinh';
export const EVENT3_DOAN_THUONG_NHAN_ID = 'doan_thuong_nhan';
export const EVENT3_PHI_CONG_TRE_ID = 'phi_cong_tre';
export const EVENT3_BAT_GIAN_DIEP_ID = 'bat_gian_diep';

export const EVENT3_TO_CHUC_LE_HOI_ID = 'to_chuc_le_hoi';
export const EVENT3_HOI_CHO_GEAR_ID = 'hoi_cho_gear';
export const EVENT3_TUYEN_QUAN_ID = 'tuyen_quan';
export const EVENT3_NGAY_HOI_VIEC_LAM_ID = 'ngay_hoi_viec_lam';
export const EVENT3_THANG_TRI_AN_ID = 'thang_tri_an';
export const EVENT3_THANG_MUA_SAM_ID = 'thang_mua_sam';

/**
 * Default system event templates (World / Nation / Base).
 */
export const SYS_EVENT_TEMPLATES: readonly GameEvent[] = [
  // ---- WORLD (existing + new) ----
  {
    id: SYS_EVENT_GOLDEN_HOUR_ID,
    nameVi: 'Giờ vàng',
    nameEn: 'Golden Hour',
    descriptionVi:
      'Giờ cao điểm của chiến trường: mọi chiến thắng đều được thưởng gấp đôi EXP, Credit và WP.',
    descriptionEn:
      'Peak battlefield hours: every victory awards double EXP, Credits, and WP.',
    iconId: 'EV10',
    enabled: true,
    modifiers: [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 100, side: 'player' },
      { target: 'wp', percent: 100, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 100,
    winOnly: true,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: SYS_EVENT_GALACTIC_FEDERATION_ID,
    nameVi: 'Liên Minh Liên Bang Ngân Hà',
    nameEn: 'Galactic Federation Alliance',
    descriptionVi:
      'Các thế lực ngoại xâm lăm le đe dọa sự sống còn của nhân loại. Dưới áp lực đó, Liên minh được thành lập và quyết tâm đánh lui mọi thế lực ngoại xâm.',
    descriptionEn:
      'Hostile invaders threaten humanity\'s survival. Under that pressure, the Alliance is formed, determined to drive back every invading force.',
    iconId: 'EV07',
    enabled: true,
    modifiers: [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 100, side: 'player' },
      { target: 'wp', percent: 100, side: 'player' },
      { target: 'ifPoints', percent: 100, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 24,
      cooldownMonths: 6,
      offsetMonths: 0,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 98,
    layer: 'world',
    faction: 'allied',
    trigger: 'calendar',
  },
  {
    id: SYS_EVENT_NATIONAL_SUPPORT_ID,
    nameVi: 'Trợ cấp quốc gia',
    nameEn: 'National subsidy',
    descriptionVi:
      '<quốc gia> trích ngân sách thưởng thêm cho các chiến binh: thắng trận nhận thêm EXP, Credit, WP.',
    descriptionEn:
      '<quốc gia> allocates budget to reward warriors: victories earn bonus EXP, Credits, and WP.',
    iconId: 'EV07',
    enabled: true,
    modifiers: [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 200, side: 'player' },
      { target: 'wp', percent: 100, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 9,
      cooldownMonths: 18,
      offsetMonths: 3,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 95,
    winOnly: true,
    layer: 'nation',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: SYS_EVENT_WP_WEEK_ID,
    nameVi: 'Tuần WP',
    nameEn: 'WP Week',
    descriptionVi:
      'Bộ chỉ huy tăng gấp đôi điểm chiến công (WP) cho mọi trận đánh của các chiến binh.',
    descriptionEn:
      'Command doubles War Points (WP) earned from every battle fought by warriors.',
    iconId: 'EV09',
    enabled: true,
    modifiers: [{ target: 'wp', percent: 100, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 90,
    startAfterMonths: 3,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: SYS_EVENT_ENEMY_REINFORCE_ID,
    nameVi: 'Địch tăng viện',
    nameEn: 'Enemy reinforcements',
    descriptionVi: 'Mẫu sự kiện: chỉ bật tay trong Admin',
    descriptionEn: 'Event template: manual toggle only in Admin',
    iconId: 'EV11',
    enabled: false,
    modifiers: [
      { target: 'enemyCount', percent: 30, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
    ],
    scope: 'global',
    duration: { kind: 'combats', n: 5 },
    createdBy: 'sys',
    priority: 80,
    layer: 'world',
    faction: 'hostile',
    trigger: 'auto',
  },
  {
    id: SYS_EVENT_INTEL_FESTIVAL_ID,
    nameVi: 'Ngày hội do thám',
    nameEn: 'Intel festival',
    descriptionVi:
      'Giới tình báo tụ họp, thương nhân tình báo mang theo nhiều tin cấp cao hơn thường lệ.',
    descriptionEn:
      'Intelligence brokers gather; the intel merchant carries more high-tier items than usual.',
    iconId: 'EV13',
    enabled: true,
    modifiers: [{ target: 'merchantUpgradePct', percent: 15, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 10,
      offsetMonths: 1,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 75,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: SYS_EVENT_SCOUT_CONTEST_ID,
    nameVi: 'Cuộc thi trinh sát',
    nameEn: 'Scout contest',
    descriptionVi:
      'Các đội trinh sát thi tài, thương nhân tình báo mang thêm hàng mỗi lần ghé.',
    descriptionEn:
      'Recon teams compete; the intel merchant brings extra items on every visit.',
    iconId: 'EV14',
    enabled: true,
    modifiers: [{ target: 'merchantExtraItems', percent: 2, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 10,
      offsetMonths: 7,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 74,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  // ---- WORLD NEW (random + calendar) ----
  {
    id: EVENT3_MUA_THIEN_THACH_ID,
    nameVi: 'Mưa thiên thạch khoáng',
    nameEn: 'Mineral meteor shower',
    descriptionVi:
      'Một trận mưa thiên thạch giàu khoáng chất rơi xuống <căn cứ> và vùng lân cận, các mỏ khai thác làm việc hết công suất.',
    descriptionEn:
      'A mineral-rich meteor shower falls across <căn cứ> and nearby sectors; mines run at full output.',
    iconId: 'EV01',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'nmOutputPct', value: 50 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 70,
    layer: 'world',
    faction: 'both',
    trigger: 'random',
    chancePerMonth: 10,
    durationMonths: 1,
    radiusHops: 2,
  },
  {
    id: EVENT3_THI_TRUONG_GEAR_ID,
    nameVi: 'Thị trường GEAR sôi động',
    nameEn: 'Booming GEAR market',
    descriptionVi:
      'Nhu cầu GEAR tăng vọt khắp thiên hà, xưởng nào có hàng cũng bán được giá cao.',
    descriptionEn:
      'Galaxy-wide demand for GEAR surges; every factory with stock commands higher sale prices.',
    iconId: 'EV02',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'gearSale', value: 20 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 69,
    layer: 'world',
    faction: 'both',
    trigger: 'random',
    chancePerMonth: 8,
    durationMonths: 1,
  },
  {
    id: EVENT3_KHUNG_HOANG_NANG_LUONG_ID,
    nameVi: 'Khủng hoảng năng lượng',
    nameEn: 'Energy crisis',
    descriptionVi:
      'Nguồn năng lượng khan hiếm, chi phí duy trì công trình ở mọi nơi tăng cao.',
    descriptionEn:
      'Energy supplies run scarce; facility maintenance costs climb everywhere.',
    iconId: 'EV03',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'upkeep', value: 20 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 68,
    layer: 'world',
    faction: 'both',
    trigger: 'random',
    chancePerMonth: 5,
    durationMonths: 1,
  },
  {
    id: EVENT3_HOI_CHO_VU_KHI_ID,
    nameVi: 'Hội chợ vũ khí',
    nameEn: 'Arms fair',
    descriptionVi:
      'Hội chợ vũ khí liên thiên hà khai mạc, các nhà buôn săn lùng GEAR với giá hời cho người bán.',
    descriptionEn:
      'The intergalactic arms fair opens; dealers hunt for GEAR at generous prices for sellers.',
    iconId: 'EV04',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'gearSale', value: 30 }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 10,
      offsetMonths: 4,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 67,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: EVENT3_MUA_DI_CU_ID,
    nameVi: 'Mùa di cư',
    nameEn: 'Migration season',
    descriptionVi:
      'Mùa di cư lớn bắt đầu, dòng người đổ về những căn cứ an toàn và nhiều cơ hội.',
    descriptionEn:
      'Great migration season begins; settlers stream toward safe bases with strong opportunities.',
    iconId: 'EV05',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'attractionPct', value: 30 }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 5,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 66,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },
  {
    id: EVENT3_CON_SOT_KHOANG_SAN_ID,
    nameVi: 'Cơn sốt khoáng sản',
    nameEn: 'Mineral rush',
    descriptionVi:
      'Giá khoáng sản tăng mạnh, các mỏ đẩy mạnh khai thác Vật liệu nano.',
    descriptionEn:
      'Mineral prices spike; mines ramp up Nano Material extraction.',
    iconId: 'EV06',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'nmOutputPct', value: 50 }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 8,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 65,
    layer: 'world',
    faction: 'both',
    trigger: 'calendar',
  },

  // ---- NATION NEW ----
  {
    id: EVENT3_CHUC_MUNG_NAM_MOI_ID,
    nameVi: 'Chúc mừng năm mới',
    nameEn: 'Happy New Year',
    descriptionVi:
      'Chúc mừng năm mới - năm mới đến rồi, mọi người hãy cùng quây quần bên gia đình, cầm ly rượu chúc mừng năm mới, chúc cho 1 năm an lành và thắng lợi đến với chúng ta... các sự kiện năm mới tổ chức trên khắp mọi nơi trên <quốc gia>.',
    descriptionEn:
      'Happy New Year — families gather to toast a peaceful and victorious year ahead as New Year festivities unfold across <quốc gia>.',
    iconId: 'EV10',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 100 },
      { key: 'securityPerDay', value: 300 },
      { key: 'battleCrPct', value: 100 },
      { key: 'battleWpPct', value: 100 },
      { key: 'battleExpPct', value: 200 },
      { key: 'incomePct', value: 100 },
      { key: 'baseWpIncomePct', value: 100 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 92,
    layer: 'nation',
    faction: 'both',
    trigger: 'calendar',
    calendar: { month: 1, fromDay: 1, toDay: 15 },
    durationDays: 15,
  },
  {
    id: EVENT3_HOA_DANG_ID,
    nameVi: 'Lễ hội hoa đăng',
    nameEn: 'Lantern Festival',
    descriptionVi:
      'Lễ hội truyền thống hoa đăng của <quốc gia>, nơi người dân vui chơi đón lễ hội hoa đăng truyền thống của VSS... mọi nơi trên VSS đều tổ chức như 1 truyền thống văn hóa lâu đời... nghe các bậc tiền bối nói, nếu bạn thả hoa đăng trong lúc ước nguyện thì có thể điều ước sẽ thành hiện thực...',
    descriptionEn:
      'The traditional Lantern Festival of <quốc gia>, celebrated across VSS as a cherished cultural heritage where wishes released with floating lanterns are said to come true.',
    iconId: 'EV12',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 10 },
      { key: 'securityPerDay', value: 100 },
      { key: 'battleCrPct', value: 100 },
      { key: 'battleWpPct', value: 100 },
      { key: 'battleExpPct', value: 100 },
      { key: 'incomePct', value: 100 },
      { key: 'baseWpIncomePct', value: 100 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 88,
    layer: 'nation',
    faction: 'allied',
    trigger: 'calendar',
    calendar: { month: 6, fromDay: 1, toDay: 15 },
    durationDays: 15,
  },
  {
    id: EVENT3_TRUONG_SINH_ID,
    nameVi: 'Lễ hội Trường Sinh',
    nameEn: 'Longevity Festival',
    descriptionVi:
      'Lễ hội Trường Sinh truyền thống của <quốc gia>: người dân cầu chúc trường thọ, khắp nơi rực rỡ đèn hoa, chiến binh được thưởng hậu hĩnh.',
    descriptionEn:
      'The traditional Longevity Festival of <quốc gia>: citizens celebrate with glowing lanterns and warriors receive generous rewards.',
    iconId: 'EV12',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 10 },
      { key: 'securityPerDay', value: 100 },
      { key: 'battleCrPct', value: 100 },
      { key: 'battleWpPct', value: 100 },
      { key: 'battleExpPct', value: 100 },
      { key: 'incomePct', value: 100 },
      { key: 'baseWpIncomePct', value: 100 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 88,
    layer: 'nation',
    faction: 'hostile',
    trigger: 'calendar',
    calendar: { month: 6, fromDay: 1, toDay: 15 },
    durationDays: 15,
  },
  {
    id: EVENT3_QUOC_KHANH_ID,
    nameVi: 'Lễ quốc khánh',
    nameEn: 'National Day',
    descriptionVi:
      'Ngày quốc khánh <quốc gia>: cờ hoa khắp các căn cứ, người dân hân hoan và quyên góp nhiều hơn cho đất nước.',
    descriptionEn:
      'National Day of <quốc gia>: banners fly across every base as joyful citizens donate more to the nation.',
    iconId: 'EV07',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 5 },
      { key: 'donationPct', value: 50 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 86,
    layer: 'nation',
    faction: 'both',
    trigger: 'calendar',
    calendar: { month: 9, fromDay: 1, toDay: 30 },
    durationMonths: 1,
  },
  {
    id: EVENT3_UNG_HO_TIEN_TUYEN_ID,
    nameVi: 'Phong trào ủng hộ tiền tuyến',
    nameEn: 'Frontline Support Drive',
    descriptionVi:
      '<quốc gia> vừa mất căn cứ, người dân khắp nơi đồng lòng quyên góp cho tiền tuyến.',
    descriptionEn:
      '<quốc gia> has suffered base losses; citizens everywhere unite to donate to the frontline.',
    iconId: 'EV08',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'donationPct', value: 100 },
      { key: 'loyaltyPlus', value: 5 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 85,
    layer: 'nation',
    faction: 'both',
    trigger: 'auto',
    durationMonths: 1,
    frontOnly: true,
  },
  {
    id: EVENT3_MUNG_CHIEN_THANG_ID,
    nameVi: 'Mừng chiến thắng',
    nameEn: 'Victory Celebration',
    descriptionVi:
      '<quốc gia> vừa chiếm được <căn cứ>, cả nước mừng chiến thắng.',
    descriptionEn:
      '<quốc gia> has captured <căn cứ>; the entire nation celebrates victory.',
    iconId: 'EV10',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'happinessPlus', value: 5 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 84,
    layer: 'nation',
    faction: 'both',
    trigger: 'auto',
    durationMonths: 1,
  },
  {
    id: EVENT3_QUOC_TANG_ID,
    nameVi: 'Quốc tang',
    nameEn: 'National Mourning',
    descriptionVi:
      '<quốc gia> mất <căn cứ>, cả nước để tang những người đã ngã xuống; người dân quyên góp giúp đỡ gia đình họ.',
    descriptionEn:
      '<quốc gia> lost <căn cứ>; the nation mourns the fallen and citizens donate to support their families.',
    iconId: 'EV11',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: -5 },
      { key: 'donationPct', value: 50 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 84,
    layer: 'nation',
    faction: 'both',
    trigger: 'auto',
    durationMonths: 1,
  },
  {
    id: EVENT3_NAM_BOI_THU_ID,
    nameVi: 'Năm bội thu',
    nameEn: 'Bumper Year',
    descriptionVi:
      'Kinh tế <quốc gia> phát đạt, mọi ngành nghề làm ăn thuận lợi, thuế thu về nhiều hơn.',
    descriptionEn:
      'The economy of <quốc gia> thrives across all sectors, bringing higher tax revenue.',
    iconId: 'EV07',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'taxOutputPct', value: 10 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 82,
    layer: 'nation',
    faction: 'both',
    trigger: 'random',
    chancePerYear: 10,
    durationMonths: 3,
  },
  {
    id: EVENT3_BE_BOI_TAI_CHINH_ID,
    nameVi: 'Bê bối tài chính',
    nameEn: 'Financial Scandal',
    descriptionVi:
      'Một vụ bê bối tài chính bị phanh phui, ngân khố <quốc gia> thất thu. Hội đồng có thể chi tiền để dập vụ việc sớm.',
    descriptionEn:
      'A financial scandal breaks out, draining revenue from the <quốc gia> treasury. The council may spend funds to end it early.',
    iconId: 'EV03',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'nationIncome', value: -10 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 82,
    layer: 'nation',
    faction: 'both',
    trigger: 'random',
    chancePerYear: 5,
    durationMonths: 2,
  },
  {
    id: EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
    nameVi: 'Ngày hội tuyển quân',
    nameEn: 'National Recruitment Drive',
    descriptionVi:
      '<quốc gia> mở ngày hội tuyển quân toàn quốc, thanh niên nô nức nhập ngũ, chi phí tuyển GEAR giảm mạnh.',
    descriptionEn:
      '<quốc gia> holds a nationwide recruitment drive; eager volunteers enlist and GEAR recruitment costs drop sharply.',
    iconId: 'EV09',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'recruitCostPct', value: -30 },
      { key: 'happinessPlus', value: 3 },
      { key: 'loyaltyPlus', value: 2 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 81,
    layer: 'nation',
    faction: 'both',
    trigger: 'council',
    feeCr: 500000,
    durationMonths: 2,
    cooldownMonths: 12,
  },
  {
    id: EVENT3_THANG_SAN_XUAT_ID,
    nameVi: 'Tháng sản xuất vũ khí',
    nameEn: 'Arms Production Month',
    descriptionVi:
      '<quốc gia> phát động tháng thi đua sản xuất, các xưởng làm việc ngày đêm.',
    descriptionEn:
      '<quốc gia> launches an arms production drive; factories work around the clock.',
    iconId: 'EV04',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'gearOutput', value: 50 },
      { key: 'nmOutputPct', value: 20 },
      { key: 'taxOutputPct', value: 5 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 81,
    layer: 'nation',
    faction: 'both',
    trigger: 'council',
    feeCr: 500000,
    durationMonths: 2,
    cooldownMonths: 12,
  },

  // ---- BASE RANDOM / CARDS ----
  {
    id: EVENT3_LE_HOI_MUA_VU_ID,
    nameVi: 'Lễ hội mùa vụ',
    nameEn: 'Harvest Festival',
    descriptionVi:
      'Người dân <căn cứ> ấm no, hạnh phúc, tổ chức lễ hội mừng mùa bội thu.',
    descriptionEn:
      'Prosperous and happy residents of <căn cứ> hold a festival celebrating a bountiful season.',
    iconId: 'EV05',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'incomePct', value: 10 },
      { key: 'happinessPlus', value: 3 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'random',
    weight: 10,
    polarity: 'good',
    durationMonths: 1,
  },
  {
    id: EVENT3_DICH_BENH_ID,
    nameVi: 'Dịch bệnh',
    nameEn: 'Epidemic',
    descriptionVi:
      'Dịch bệnh bùng phát tại <căn cứ>. Chính quyền cần chọn cách xử lý.',
    descriptionEn:
      'An epidemic breaks out at <căn cứ>. The administration must choose how to respond.',
    iconId: 'EV03',
    enabled: true,
    modifiers: [],
    baseEffects: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'card',
    weight: 10,
    polarity: 'bad',
    durationMonths: 1,
  },
  {
    id: EVENT3_DINH_CONG_ID,
    nameVi: 'Đình công',
    nameEn: 'Workers Strike',
    descriptionVi:
      'Công nhân <căn cứ> đình công đòi cải thiện đời sống. Chính quyền cần chọn cách xử lý.',
    descriptionEn:
      'Workers at <căn cứ> strike for better living conditions. The administration must choose how to respond.',
    iconId: 'EV03',
    enabled: true,
    modifiers: [],
    baseEffects: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'card',
    weight: 10,
    polarity: 'bad',
    durationDays: 15,
  },
  {
    id: EVENT3_LAN_SONG_NHAP_CU_ID,
    nameVi: 'Làn sóng nhập cư',
    nameEn: 'Immigration Wave',
    descriptionVi:
      '<căn cứ> nổi tiếng là nơi đáng sống, người dân khắp nơi tìm đến định cư.',
    descriptionEn:
      '<căn cứ> gains a reputation as a great place to live; newcomers arrive from everywhere.',
    iconId: 'EV05',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'popGrowthPct', value: 2 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'random',
    weight: 10,
    polarity: 'good',
    durationMonths: 1,
  },
  {
    id: EVENT3_MO_MOI_ID,
    nameVi: 'Phát hiện mỏ mới',
    nameEn: 'New Mineral Vein',
    descriptionVi:
      'Kỹ sư <căn cứ> phát hiện một mạch khoáng mới, sản lượng Vật liệu nano tăng vọt.',
    descriptionEn:
      'Engineers at <căn cứ> discover a new mineral vein, sharply boosting Nano Material output.',
    iconId: 'EV06',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'nmOutputPct', value: 100 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'random',
    weight: 10,
    polarity: 'good',
    durationMonths: 2,
    needsBuildingId: 'mo_khai_thac',
  },
  {
    id: EVENT3_SU_CO_CONG_TRINH_ID,
    nameVi: 'Sự cố công trình',
    nameEn: 'Facility Malfunction',
    descriptionVi:
      'Một công trình tại <căn cứ> gặp sự cố. Chính quyền cần chọn cách xử lý.',
    descriptionEn:
      'A facility at <căn cứ> suffers a malfunction. The administration must choose how to respond.',
    iconId: 'EV03',
    enabled: true,
    modifiers: [],
    baseEffects: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'card',
    weight: 10,
    polarity: 'bad',
    durationDays: 10,
  },
  {
    id: EVENT3_DOAN_THUONG_NHAN_ID,
    nameVi: 'Đoàn thương nhân ghé',
    nameEn: 'Merchant Caravan',
    descriptionVi:
      'Một đoàn thương nhân lớn ghé <căn cứ>, hàng hóa dồi dào, giá cả dễ chịu.',
    descriptionEn:
      'A large merchant caravan visits <căn cứ> with abundant goods and favorable prices.',
    iconId: 'EV02',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'supplyCostPct', value: -30 },
      { key: 'gearSale', value: 20 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'random',
    weight: 10,
    polarity: 'good',
    durationMonths: 1,
  },
  {
    id: EVENT3_PHI_CONG_TRE_ID,
    nameVi: 'Phi công trẻ tài năng',
    nameEn: 'Talented Young Pilots',
    descriptionVi:
      'Vài phi công trẻ tài năng tìm đến <căn cứ> xin làm freelancer.',
    descriptionEn:
      'Several talented young pilots arrive at <căn cứ> looking for freelance work.',
    iconId: 'EV08',
    enabled: true,
    modifiers: [],
    baseEffects: [{ key: 'idleFreelancers', value: 3 }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'random',
    weight: 10,
    polarity: 'good',
    durationMonths: 1,
  },
  {
    id: EVENT3_BAT_GIAN_DIEP_ID,
    nameVi: 'Bắt được gián điệp',
    nameEn: 'Spy Captured',
    descriptionVi:
      'Lực lượng an ninh <căn cứ> bắt được gián điệp địch. Chính quyền cần chọn cách xử lý.',
    descriptionEn:
      'Security forces at <căn cứ> capture an enemy spy. The administration must choose how to respond.',
    iconId: 'EV13',
    enabled: true,
    modifiers: [],
    baseEffects: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 60,
    layer: 'base',
    faction: 'both',
    trigger: 'card',
    weight: 10,
    polarity: 'neutral',
    durationMonths: 1,
  },

  // ---- BASE PAID ----
  {
    id: EVENT3_TO_CHUC_LE_HOI_ID,
    nameVi: 'Tổ chức lễ hội',
    nameEn: 'Host Festival',
    descriptionVi:
      'Chính quyền <căn cứ> tổ chức lễ hội cho người dân vui chơi, gắn kết cộng đồng.',
    descriptionEn:
      'The administration of <căn cứ> hosts a community festival for residents to celebrate together.',
    iconId: 'EV12',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 10 },
      { key: 'loyaltyPlus', value: 2 },
      { key: 'donationPct', value: 20 },
      { key: 'attractionPct', value: 10 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    peoplePerCr: 100,
    cooldownMonths: 6,
    durationMonths: 1,
  },
  {
    id: EVENT3_HOI_CHO_GEAR_ID,
    nameVi: 'Hội chợ GEAR',
    nameEn: 'GEAR Fair',
    descriptionVi:
      '<căn cứ> mở hội chợ GEAR, thương nhân khắp nơi đến mua hàng của xưởng.',
    descriptionEn:
      '<căn cứ> opens a GEAR fair, attracting dealers from across the sector to buy factory stock.',
    iconId: 'EV04',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'gearSale', value: 20 },
      { key: 'incomePct', value: 10 },
      { key: 'attractionPct', value: 5 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    feeCr: 30000,
    needsBuildingId: 'xuong_che_tao',
    repeatPenaltyDays: 90,
    durationMonths: 1,
  },
  {
    id: EVENT3_TUYEN_QUAN_ID,
    nameVi: 'Chiến dịch tuyển quân',
    nameEn: 'Recruitment Campaign',
    descriptionVi:
      '<căn cứ> mở chiến dịch tuyển quân, thanh niên địa phương đăng ký nhập ngũ.',
    descriptionEn:
      '<căn cứ> launches a local recruitment campaign as young residents sign up to serve.',
    iconId: 'EV09',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'recruitCostPct', value: -30 },
      { key: 'gearOutput', value: 10 },
      { key: 'loyaltyPlus', value: 1 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    feeCr: 15000,
    repeatPenaltyDays: 90,
    durationMonths: 1,
  },
  {
    id: EVENT3_NGAY_HOI_VIEC_LAM_ID,
    nameVi: 'Ngày hội việc làm',
    nameEn: 'Job Fair',
    descriptionVi:
      'Ngày hội việc làm: nơi giới thiệu việc làm cho mọi tầng lớp, phi công, kỹ sư... gặp gỡ các công ty, tập đoàn, hạm đội. Chính quyền chi phí quảng bá và đi lại để thu hút ứng viên tới <căn cứ>.',
    descriptionEn:
      'Job Fair connecting pilots, engineers, and residents with corporations and fleets; the administration funds outreach and travel to attract candidates to <căn cứ>.',
    iconId: 'EV15',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'loyaltyPlus', value: 2 },
      { key: 'battleCrPct', value: 30 },
      { key: 'battleExpPct', value: 30 },
      { key: 'incomePct', value: 30 },
      { key: 'candidateChance', value: 30 },
      { key: 'candidateCount', value: 30 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    feeCr: 100000,
    cooldownMonths: 1,
    durationMonths: 1,
  },
  {
    id: EVENT3_THANG_TRI_AN_ID,
    nameVi: 'Tháng trị an',
    nameEn: 'Security Month',
    descriptionVi:
      'Chính quyền ra quân tháng cao điểm tăng cường tuần tra, trấn áp cướp biển, đảm bảo an ninh khu vực <căn cứ>, nhờ hỗ trợ của quốc gia, thuê freelancer... Thời gian đồn trú của các hạm đội được gia hạn thêm tới 30 ngày.',
    descriptionEn:
      'A peak security campaign boosting patrols and pirate suppression around <căn cứ> with national backing; stationed fleet deployments may be extended by 30 days.',
    iconId: 'EV16',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'securityPerDay', value: 500 },
      { key: 'happinessPlus', value: 10 },
      { key: 'loyaltyPlus', value: 3 },
      { key: 'patrolFreqMult', value: 2 },
      { key: 'patrolGearPlus', value: 2 },
      { key: 'stationedArrival', value: 30 },
      { key: 'nationFleetChance', value: 10 },
      { key: 'stationedExtendDays', value: 30 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    feeCr: 100000,
    cooldownMonths: 2,
    durationMonths: 1,
  },
  {
    id: EVENT3_THANG_MUA_SAM_ID,
    nameVi: 'Tháng mua sắm',
    nameEn: 'Shopping Month',
    descriptionVi:
      'Chính phủ <quốc gia> hỗ trợ toàn dân mua sắm, mọi mặt hàng được giảm giá (trợ giá bởi chính quyền). Người dân mua đồ trong tháng SALE này được nhiều lợi ích.',
    descriptionEn:
      'The <quốc gia> administration subsidizes a month-long shopping sale with steep discounts across goods.',
    iconId: 'EV02',
    enabled: true,
    modifiers: [],
    baseEffects: [
      { key: 'happinessPlus', value: 10 },
      { key: 'loyaltyPlus', value: 3 },
      { key: 'attractionPct', value: 10 },
      { key: 'buyPrice', value: -30 },
    ],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 55,
    layer: 'base',
    faction: 'both',
    trigger: 'paid',
    feeCr: 100000,
    cooldownMonths: 3,
    durationDays: 30,
  },
];

export function cloneGameEvent(ev: GameEvent): GameEvent {
  return {
    ...ev,
    modifiers: ev.modifiers.map((m) => ({ ...m })),
    ...(ev.baseEffects
      ? { baseEffects: ev.baseEffects.map((e) => ({ ...e })) }
      : {}),
    ...(ev.calendar ? { calendar: { ...ev.calendar } } : {}),
    scope:
      ev.scope === 'global'
        ? 'global'
        : 'base' in ev.scope
          ? { base: ev.scope.base }
          : { region: ev.scope.region },
    duration:
      ev.duration.kind === 'weekly'
        ? { ...ev.duration, days: [...ev.duration.days] }
        : { ...ev.duration },
  };
}

export function cloneDefaultEvents(): GameEvent[] {
  return SYS_EVENT_TEMPLATES.map(cloneGameEvent);
}

export function cloneDefaultEventCaps(): Record<
  EventModifierTarget,
  EventCapRule
> {
  const out = {} as Record<EventModifierTarget, EventCapRule>;
  for (const target of EVENT_MODIFIER_TARGETS) {
    out[target] = { ...DEFAULT_EVENT_CAPS[target] };
  }
  return out;
}
