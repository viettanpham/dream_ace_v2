import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingEffects,
  BaseLifeConfig,
  BaseLifePrebuiltByTier,
  BuildingCategory,
  BuildingEffectFormula,
  BuildingJobGroup,
  NationPolicyEffect,
} from '../types/game';

export const DEFAULT_BUILDING_MAX_LEVEL = 15;
export const DEFAULT_BUILDING_COST_GROWTH_PCT = 25;
export const DEFAULT_BUILDING_NM_PER_BAC = 1000;
export const DEFAULT_BUILDING_WP_PER_BAC = 50;
export const DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL = 1;
export const BUILDING_MAX_AMOUNT = 999_999_999;

export const CORE_BUILDING_IDS: readonly string[] = [
  'khu_dan_cu',
  'cho',
  'trung_tam_chi_huy',
];

export const SUB_PREBUILT_BUILDING_IDS: readonly string[] = ['tram_van_tai'];

export const COMBAT_SKILL_PENDING_VI = 'Kỹ năng chiến đấu: chờ cập nhật';
export const COMBAT_SKILL_PENDING_EN = 'Combat skills: pending update';

function makeV2Row(
  def: Omit<
    BaseLifeBuildingDef,
    'maxLevel' | 'capitalOnly' | 'costGrowthPct' | 'nmPerBac' | 'wpPerBac' | 'costByLevel' | 'effectsByLevel'
  > & {
    capitalOnly?: boolean;
    maxLevel?: number;
  }
): BaseLifeBuildingDef {
  return {
    ...def,
    maxLevel: def.maxLevel ?? DEFAULT_BUILDING_MAX_LEVEL,
    capitalOnly: def.capitalOnly ?? false,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    costByLevel: [],
    effectsByLevel: [],
  };
}

const VALID_BUILDING_CATEGORIES: ReadonlySet<BuildingCategory> = new Set([
  'core',
  'economy',
  'welfare',
  'military',
  'logistics',
  'capital',
  'sub',
]);

const VALID_BUILDING_JOB_GROUPS: ReadonlySet<BuildingJobGroup> = new Set([
  'mining',
  'industry',
  'trade',
  'service',
  'leisure',
  'research',
  'military',
]);

export const DEFAULT_BASE_BUILDINGS: readonly BaseLifeBuildingDef[] = [
  {
    id: 'khu_dan_cu',
    nameVi: 'Khu dân cư',
    nameEn: 'Residential District',
    category: 'core',
    namesByBac: [
      'Khu dân cư',
      'Khu dân cư',
      'Khu dân cư',
      'Khu nhà ở cao cấp',
      'Khu nhà ở cao cấp',
    ],
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { popCapPct: 20 },
      { popCapPct: 40 },
      { popCapPct: 60 },
    ],
    effects: [{ key: 'popCapPct', atL1: 20, perLevel: 20, perBac: 0 }],
  },
  {
    id: 'ben_tau',
    nameVi: 'Xưởng sửa chữa',
    nameEn: 'Repair Yard',
    category: 'logistics',
    jobGroup: 'service',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { repairFeePct: -20, repairDays: -1 },
      { repairFeePct: -40, repairDays: -2 },
      { repairFeePct: -60, repairDays: -3 },
    ],
    effects: [
      { key: 'repairFeePct', atL1: -20, perLevel: -2, perBac: 0 },
      { key: 'repairDays', atL1: -1, perLevel: 0, perBac: -1 },
    ],
  },
  {
    id: 'kho_tiep_te',
    nameVi: 'Kho tiếp tế',
    nameEn: 'Supply Depot',
    category: 'logistics',
    namesByBac: [
      'Kho lớn',
      'Kho lớn',
      'Mega storage',
      'Mega storage',
      'Giga storage',
    ],
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { supplyDecayPct: -20 },
      { supplyDecayPct: -40 },
      { supplyDecayPct: -60 },
    ],
    effects: [
      { key: 'supplyDecayPct', atL1: -20, perLevel: -2, perBac: 0 },
      { key: 'supplyCapPlus', atL1: 0, perLevel: 5, perBac: 0 },
      { key: 'nmStorageCapPlus', atL1: 100000, perLevel: 100000, perBac: 0 },
    ],
  },
  {
    id: 'mo_rong',
    nameVi: 'Mở rộng căn cứ',
    nameEn: 'Base Expansion',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [
      3000, 6000, 12000, 18000, 24000, 30000, 36000, 42000, 48000, 54000, 60000,
      66000, 72000, 78000, 84000,
    ],
    effectsByLevel: Array.from({ length: 15 }, () => ({})),
  },
  {
    id: 'doanh_trai',
    nameVi: 'Trung tâm Freelancer',
    nameEn: 'Freelancer Center',
    category: 'military',
    jobGroup: 'military',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 2500,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [2500, 5000, 7500, 10000, 12500],
    effectsByLevel: [
      { supportBarracks: 1 },
      { supportBarracks: 2 },
      { supportBarracks: 3 },
      { supportBarracks: 4 },
      { supportBarracks: 5 },
    ],
    effects: [{ key: 'supportBarracks', atL1: 1, perLevel: 1, perBac: 0 }],
  },
  {
    id: 'ben_gear_du_phong',
    nameVi: 'Bến GEAR dự phòng',
    nameEn: 'Spare GEAR Dock',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [
      3000, 6000, 12000, 18000, 24000, 30000, 36000, 42000, 48000, 54000,
      60000, 66000, 72000, 78000, 84000,
    ],
    effectsByLevel: Array.from({ length: 15 }, (_, idx) => ({
      spareGearSlots: idx + 1,
    })),
  },
  {
    id: 'cong_phu_khong_gian',
    nameVi: 'Cổng phụ không gian',
    nameEn: 'Subspace Aux Gate',
    maxLevel: 1,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [20000],
    effectsByLevel: [{ subGate: 1 }],
  },
  {
    id: 'cho',
    nameVi: 'Chợ',
    nameEn: 'Market',
    category: 'core',
    jobGroup: 'trade',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [],
    effectsByLevel: [],
    effects: [{ key: 'marketTaxPct', atL1: 2, perLevel: 2, perBac: 0 }],
  },
  {
    id: 'trung_tam_chi_huy',
    nameVi: 'Trung tâm chỉ huy',
    nameEn: 'Command Center',
    category: 'core',
    jobGroup: 'service',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 4000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [],
    effectsByLevel: [],
    effects: [
      { key: 'buildQueuePlus', atL1: 0, perLevel: 0, perBac: 1 },
      { key: 'managerSeatsPlus', atL1: 0, perLevel: 0, perBac: 0.5 },
    ],
  },
  // P2-1b Catalog v2 — 38 new rows (indices 9..46)
  // Economy (8)
  makeV2Row({
    id: 'mo_khai_thac',
    nameVi: 'Mỏ khai thác',
    nameEn: 'Mining Extractor',
    category: 'economy',
    jobGroup: 'mining',
    minTier: 1,
    costL1: 3000,
    jobsPctPerLevel: 1,
    effects: [{ key: 'nmPerMonth', atL1: 1000, perLevel: 1000, perBac: 1000 }],
  }),
  makeV2Row({
    id: 'khu_am_thuc',
    nameVi: 'Khu ẩm thực',
    nameEn: 'Food Court',
    category: 'economy',
    jobGroup: 'trade',
    minTier: 1,
    costL1: 2000,
    jobsPctPerLevel: 0.8,
    effects: [{ key: 'happinessPlus', atL1: 0.5, perLevel: 0.5, perBac: 1 }],
  }),
  makeV2Row({
    id: 'tram_thuong_mai',
    nameVi: 'Trạm thương mại',
    nameEn: 'Trade Station',
    category: 'economy',
    jobGroup: 'trade',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 1,
    effects: [{ key: 'incomePct', atL1: 2, perLevel: 2, perBac: 0 }],
  }),
  makeV2Row({
    id: 'xuong_che_tao',
    nameVi: 'Xưởng chế tạo',
    nameEn: 'Manufacturing Plant',
    category: 'economy',
    jobGroup: 'industry',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 1.2,
    effects: [{ key: 'gearPerMonth', atL1: 1, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'trung_tam_tai_chinh',
    nameVi: 'Trung tâm tài chính',
    nameEn: 'Financial Center',
    category: 'economy',
    jobGroup: 'trade',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 0.8,
    effects: [
      { key: 'taxOutputPct', atL1: 2, perLevel: 2, perBac: 0 },
      { key: 'nationInterestPct', atL1: 0.1, perLevel: 0, perBac: 0.1 },
    ],
  }),
  makeV2Row({
    id: 'mega_transport_hub',
    nameVi: 'Mega Transport Hub',
    nameEn: 'Mega Transport Hub',
    category: 'economy',
    jobGroup: 'service',
    minTier: 3,
    costL1: 10000,
    jobsPctPerLevel: 1,
    effects: [
      { key: 'transportSpeedPct', atL1: 5, perLevel: 5, perBac: 0 },
      { key: 'chiVienPct', atL1: 1, perLevel: 1, perBac: 0 },
      { key: 'groupOutputPct.service', atL1: 2, perLevel: 2, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'nha_may_cong_nghiep',
    nameVi: 'Nhà máy công nghiệp',
    nameEn: 'Industrial Factory',
    category: 'economy',
    jobGroup: 'industry',
    minTier: 4,
    costL1: 12000,
    jobsPctPerLevel: 2,
    effects: [
      { key: 'groupOutputPct.industry', atL1: 3, perLevel: 3, perBac: 0 },
      { key: 'happinessPlus', atL1: -0.5, perLevel: -0.5, perBac: 0 },
      { key: 'nmIndustryPerMonth', atL1: 200, perLevel: 200, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'trung_tam_thuong_mai',
    nameVi: 'Trung tâm thương mại',
    nameEn: 'Commercial Center',
    category: 'economy',
    jobGroup: 'trade',
    minTier: 4,
    costL1: 12000,
    jobsPctPerLevel: 1.5,
    effects: [
      { key: 'marketTaxPct', atL1: 2, perLevel: 2, perBac: 0 },
      { key: 'attractionPct', atL1: 1, perLevel: 1, perBac: 0 },
    ],
  }),
  // Welfare (10)
  makeV2Row({
    id: 'tram_y_te',
    nameVi: 'Trạm y tế',
    nameEn: 'Medical Station',
    category: 'welfare',
    jobGroup: 'service',
    namesByBac: [
      'Trạm y tế',
      'Trạm y tế',
      'Bệnh viện',
      'Bệnh viện',
      'Trung tâm y khoa',
    ],
    namesByBacEn: [
      'Medical Station',
      'Medical Station',
      'Hospital',
      'Hospital',
      'Medical Center',
    ],
    minTier: 1,
    costL1: 3000,
    jobsPctPerLevel: 0.6,
    effects: [
      { key: 'deathPct', atL1: -2, perLevel: -2, perBac: 0 },
      { key: 'happinessPlus', atL1: 0.3, perLevel: 0.3, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'truong_hoc',
    nameVi: 'Trường học',
    nameEn: 'School',
    category: 'welfare',
    jobGroup: 'research',
    minTier: 1,
    costL1: 3000,
    jobsPctPerLevel: 0.6,
    effects: [
      { key: 'popGrowthPct', atL1: 1, perLevel: 1, perBac: 0 },
      { key: 'happinessPlus', atL1: 0.3, perLevel: 0.3, perBac: 0 },
      { key: 'loyaltyPlus', atL1: 0.3, perLevel: 0.3, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'cong_vien_sinh_thai',
    nameVi: 'Công viên sinh thái',
    nameEn: 'Eco Park',
    category: 'welfare',
    jobGroup: 'leisure',
    minTier: 1,
    costL1: 2500,
    jobsPctPerLevel: 0.3,
    effects: [
      { key: 'happinessPlus', atL1: 0.5, perLevel: 0.5, perBac: 0 },
      { key: 'attractionPct', atL1: 0.5, perLevel: 0.5, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'dich_vu_dan_sinh',
    nameVi: 'Trạm dịch vụ dân sinh',
    nameEn: 'Civic Service Station',
    category: 'welfare',
    jobGroup: 'service',
    minTier: 1,
    costL1: 2500,
    jobsPctPerLevel: 0.6,
    effects: [
      { key: 'happinessPlus', atL1: 0.4, perLevel: 0.4, perBac: 0 },
      { key: 'supplyDecayPct', atL1: -1, perLevel: -1, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'khu_vui_choi',
    nameVi: 'Khu vui chơi giải trí',
    nameEn: 'Entertainment Complex',
    category: 'welfare',
    jobGroup: 'leisure',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 1,
    effects: [
      { key: 'happinessPlus', atL1: 0.8, perLevel: 0.8, perBac: 0 },
      { key: 'groupOutputPct.leisure', atL1: 2, perLevel: 2, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'trung_tam_van_hoa',
    nameVi: 'Trung tâm văn hóa',
    nameEn: 'Cultural Center',
    category: 'welfare',
    jobGroup: 'leisure',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 0.5,
    effects: [
      { key: 'happinessPlus', atL1: 0.4, perLevel: 0.4, perBac: 0 },
      { key: 'loyaltyPlus', atL1: 0.8, perLevel: 0.8, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'hoc_vien',
    nameVi: 'Học viện',
    nameEn: 'Academy',
    category: 'welfare',
    jobGroup: 'research',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 0.5,
    effects: [{ key: 'gearLevelPlus', atL1: 1, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'truong_bay_dan_su',
    nameVi: 'Trường bay dân sự',
    nameEn: 'Civil Flight School',
    category: 'welfare',
    jobGroup: 'research',
    minTier: 1,
    costL1: 2500,
    jobsPctPerLevel: 0.5,
    effects: [
      { key: 'civilGraduatesPerLevelMonth', atL1: 1, perLevel: 0, perBac: 0 },
      { key: 'civilLevelOffset', atL1: -5, perLevel: 0, perBac: 1, cap: -3 },
      { key: 'civilPromoteChancePct', atL1: 10, perLevel: 0, perBac: 0 },
      { key: 'happinessPlus', atL1: 0.2, perLevel: 0.2, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'khu_nghi_duong',
    nameVi: 'Khu nghỉ dưỡng',
    nameEn: 'Resort District',
    category: 'welfare',
    jobGroup: 'leisure',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 1,
    effects: [
      { key: 'attractionPct', atL1: 1, perLevel: 1, perBac: 0 },
      { key: 'groupOutputPct.leisure', atL1: 3, perLevel: 3, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'dau_truong_hologram',
    nameVi: 'Đấu trường hologram',
    nameEn: 'Hologram Arena',
    category: 'welfare',
    jobGroup: 'leisure',
    minTier: 3,
    costL1: 10000,
    jobsPctPerLevel: 1,
    effects: [{ key: 'happinessPlus', atL1: 1, perLevel: 1, perBac: 0 }],
  }),
  // Military (10)
  makeV2Row({
    id: 'may_phat_khien',
    nameVi: 'Máy phát khiên',
    nameEn: 'Shield Generator',
    category: 'military',
    jobGroup: 'military',
    namesByBac: [
      'Máy phát khiên Nhỏ',
      'Máy phát khiên Vừa',
      'Máy phát khiên Lớn',
      'Máy phát khiên Đặc biệt',
      'Máy phát khiên Đặc biệt',
    ],
    namesByBacEn: [
      'Small Shield Generator',
      'Medium Shield Generator',
      'Large Shield Generator',
      'Special Shield Generator',
      'Special Shield Generator',
    ],
    minTier: 1,
    costL1: 4000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#3', '#4'],
    descriptionVi: `Tăng khiên tối đa và hồi khiên căn cứ. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Increases base max shield and shield regen. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [
      { key: 'siegeShieldMaxPct', atL1: 2, perLevel: 2, perBac: 5 },
      { key: 'siegeShieldRegenPct', atL1: 3, perLevel: 3, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'thap_laser',
    nameVi: 'Tháp laser',
    nameEn: 'Laser Tower',
    category: 'military',
    jobGroup: 'military',
    namesByBac: [
      'Tháp laser Mk I',
      'Tháp laser Mk II',
      'Tháp laser Mk III',
      'Tháp laser Mk IV',
      'Tháp laser Mk V',
    ],
    namesByBacEn: [
      'Laser Tower Mk I',
      'Laser Tower Mk II',
      'Laser Tower Mk III',
      'Laser Tower Mk IV',
      'Laser Tower Mk V',
    ],
    minTier: 1,
    costL1: 4000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#1', '#2'],
    descriptionVi: `Tăng HP phòng thủ căn cứ. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Increases base defense HP. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'siegeHpPlus', atL1: 200, perLevel: 50, perBac: 200 }],
  }),
  makeV2Row({
    id: 'tru_so_ham_doi',
    nameVi: 'Trụ sở hạm đội địa phương',
    nameEn: 'Local Fleet HQ',
    category: 'military',
    jobGroup: 'military',
    minTier: 2,
    costL1: 6000,
    jobsPctPerLevel: 0.3,
    descriptionVi: `Mở rộng sức chứa hạm đội đồn trú địa phương. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Expands local garrison fleet capacity. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'garrisonCapPlus', atL1: 1, perLevel: 0, perBac: 2 }],
  }),
  makeV2Row({
    id: 'luoi_min',
    nameVi: 'Lưới mìn',
    nameEn: 'Minefield Grid',
    category: 'military',
    jobGroup: 'military',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 0.2,
    skillIds: ['#13'],
    descriptionVi: `Lưới mìn phòng thủ không gian. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Orbital defensive minefield. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'tram_gay_nhieu',
    nameVi: 'Trạm gây nhiễu',
    nameEn: 'Jamming Station',
    category: 'military',
    jobGroup: 'military',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 0.2,
    skillIds: ['#11', '#12'],
    descriptionVi: `Gây nhiễu cảm biến và liên lạc địch. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Jams enemy sensors and communications. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'be_ten_lua_phong_khong',
    nameVi: 'Bệ tên lửa phòng không',
    nameEn: 'Anti-Air Missile Pad',
    category: 'military',
    jobGroup: 'military',
    minTier: 2,
    costL1: 5000,
    jobsPctPerLevel: 0.2,
    skillIds: ['#9', '#10'],
    descriptionVi: `Bệ phóng tên lửa đánh chặn. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Interceptor missile battery. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'phao_railgun',
    nameVi: 'Pháo railgun',
    nameEn: 'Railgun Battery',
    category: 'military',
    jobGroup: 'military',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#5', '#6'],
    descriptionVi: `Pháo điện từ phòng thủ căn cứ. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Electromagnetic defense railgun. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'ten_lua_tam_xa',
    nameVi: 'Tên lửa tầm xa',
    nameEn: 'Long-Range Missile',
    category: 'military',
    jobGroup: 'military',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#7', '#8'],
    descriptionVi: `Tổ hợp tên lửa tầm xa. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Long-range missile complex. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'tt_uav_drone',
    nameVi: 'Trung tâm tác chiến UAV/Drone',
    nameEn: 'UAV/Drone Ops Center',
    category: 'military',
    jobGroup: 'military',
    minTier: 3,
    costL1: 8000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#14'],
    descriptionVi: `Điều phối đàn UAV/Drone phòng thủ. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Coordinates defensive UAV/Drone swarms. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'defPct', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'ten_lua_hanh_trinh',
    nameVi: 'Tên lửa hành trình',
    nameEn: 'Cruise Missile',
    category: 'military',
    jobGroup: 'military',
    minTier: 4,
    costL1: 12000,
    jobsPctPerLevel: 0.3,
    descriptionVi: `Vũ khí tấn công chiến lược (chờ kích hoạt). ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Strategic strike weapon (pending activation). ${COMBAT_SKILL_PENDING_EN}`,
    effects: [],
  }),
  // Logistics (2)
  makeV2Row({
    id: 'tram_radar',
    nameVi: 'Trạm radar',
    nameEn: 'Radar Station',
    category: 'logistics',
    jobGroup: 'military',
    minTier: 1,
    costL1: 3000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#16'],
    descriptionVi: `Cảnh báo sớm raid và mở rộng tầm tình báo. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Early raid warning and extended intel range. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [
      { key: 'raidWarnDaysPlus', atL1: 1, perLevel: 0, perBac: 0 },
      { key: 'intelRangePlus', atL1: 0, perLevel: 0, perBac: 0.5 },
    ],
  }),
  makeV2Row({
    id: 'trung_tam_logistics',
    nameVi: 'Trung tâm logistics',
    nameEn: 'Logistics Center',
    category: 'logistics',
    jobGroup: 'service',
    minTier: 2,
    costL1: 6000,
    jobsPctPerLevel: 0.6,
    skillIds: ['#17'],
    descriptionVi: `Giảm hao tiếp tế và tăng tỉ lệ chi viện. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Reduces supply decay and boosts reinforcements. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [
      { key: 'supplyDecayPct', atL1: -2, perLevel: -2, perBac: 0 },
      { key: 'chiVienPct', atL1: 2, perLevel: 2, perBac: 0 },
    ],
  }),
  // Capital (5)
  makeV2Row({
    id: 'tong_hanh_dinh',
    nameVi: 'Tổng hành dinh',
    nameEn: 'High Command',
    category: 'capital',
    jobGroup: 'service',
    minTier: 5,
    capitalOnly: true,
    costL1: 20000,
    jobsPctPerLevel: 0.3,
    effects: [{ key: 'managerSeatsPlus', atL1: 0, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'cang_tau_chien',
    nameVi: 'Cảng tàu chiến',
    nameEn: 'Warship Port',
    category: 'capital',
    jobGroup: 'industry',
    minTier: 5,
    capitalOnly: true,
    costL1: 20000,
    jobsPctPerLevel: 1.5,
    effects: [{ key: 'gearPerMonth', atL1: 2, perLevel: 0, perBac: 2 }],
  }),
  makeV2Row({
    id: 'la_chan_thu_do',
    nameVi: 'Lá chắn thủ đô',
    nameEn: 'Capital Shield',
    category: 'capital',
    jobGroup: 'military',
    minTier: 5,
    capitalOnly: true,
    costL1: 20000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#18'],
    descriptionVi: `Tăng cường khiên tối đa cho Thủ phủ. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Reinforces Capital max shield. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [{ key: 'siegeShieldMaxPct', atL1: 5, perLevel: 5, perBac: 0 }],
  }),
  makeV2Row({
    id: 'toa_tham_phan_cap_cao',
    nameVi: 'Tòa thẩm phán cấp cao',
    nameEn: 'High Tribunal',
    category: 'capital',
    jobGroup: 'military',
    minTier: 5,
    capitalOnly: true,
    uniqueFaction: 'allied',
    costL1: 25000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#19'],
    descriptionVi: `Công trình đặc quyền Thủ phủ phe đồng minh. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Allied Capital exclusive structure. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [],
  }),
  makeV2Row({
    id: 'trung_tam_ket_gioi',
    nameVi: 'Trung tâm kết giới',
    nameEn: 'Barrier Core',
    category: 'capital',
    jobGroup: 'military',
    minTier: 5,
    capitalOnly: true,
    uniqueFaction: 'allied',
    costL1: 25000,
    jobsPctPerLevel: 0.3,
    skillIds: ['#20'],
    descriptionVi: `Hệ thống kết giới đặc quyền Thủ phủ phe đồng minh. ${COMBAT_SKILL_PENDING_VI}`,
    descriptionEn: `Allied Capital exclusive barrier core. ${COMBAT_SKILL_PENDING_EN}`,
    effects: [],
  }),
  // Sub (3) — no build slot
  makeV2Row({
    id: 'tram_van_tai',
    nameVi: 'Trạm vận tải',
    nameEn: 'Transport Station',
    category: 'sub',
    jobGroup: 'service',
    minTier: 1,
    costL1: 5000,
    jobsPctPerLevel: 0.2,
    effects: [{ key: 'transportFleets', atL1: 2, perLevel: 0, perBac: 1 }],
  }),
  makeV2Row({
    id: 'kho_phu',
    nameVi: 'Kho phụ (Giga storage)',
    nameEn: 'Auxiliary Storage (Giga)',
    category: 'sub',
    jobGroup: 'service',
    minTier: 2,
    costL1: 8000,
    jobsPctPerLevel: 0.2,
    effects: [
      { key: 'nmStorageCapPlus', atL1: 100000, perLevel: 100000, perBac: 0 },
    ],
  }),
  makeV2Row({
    id: 'trai_tam_cu',
    nameVi: 'Trại tạm cư',
    nameEn: 'Temporary Camp',
    category: 'sub',
    jobGroup: 'service',
    minTier: 1,
    deployOnly: true,
    costL1: 3000,
    jobsPctPerLevel: 0.3,
    effects: [{ key: 'campCapacityPct', atL1: 30, perLevel: 10, perBac: 7.5 }],
  }),
];

export const SUB_GATE_BUILDING_ID = 'cong_phu_khong_gian';

export const DEFAULT_PREBUILT_BY_TIER: BaseLifePrebuiltByTier = {
  '1': ['khu_dan_cu'],
  '2': ['khu_dan_cu', 'ben_tau'],
  '3': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
  '4': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
  '5': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
};

const BUILDING_EFFECT_KEYS: readonly (keyof BaseLifeBuildingEffects)[] = [
  'popCapPct',
  'repairFeePct',
  'repairDays',
  'repairDaysMinus',
  'supplyDecayPct',
  'supplyCapPlus',
  'tierUp',
  'supportBarracks',
  'supportSlots',
  'spareGearSlots',
  'incomePct',
  'popGrowthPct',
  'attractionPct',
  'garrisonCapPlus',
  'chiVienPct',
  'tensionRatePct',
  'defPct',
  'enemyShipPct',
  'shieldPctBoth',
  'siegeShieldRegenPct',
  'siegeShieldMaxPct',
  'siegeHpPlus',
  'managerSeatsPlus',
  'buildQueuePlus',
  'marketTaxPct',
  'nmStorageCapPlus',
  'subGate',
];

export function getBuildingBac(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.max(1, Math.ceil(safeLevel / 3));
}

export function getBuildingDisplayName(
  def: Pick<BaseLifeBuildingDef, 'nameVi' | 'namesByBac'>,
  level = 1
): string {
  const bac = getBuildingBac(level);
  const byBac = Array.isArray(def.namesByBac) ? def.namesByBac[bac - 1] : undefined;
  if (typeof byBac === 'string' && byBac.trim().length > 0) {
    return byBac.trim();
  }
  return def.nameVi;
}

export function getBuildingEffectFormulaValue(
  formula: Pick<BuildingEffectFormula, 'atL1' | 'perLevel' | 'perBac' | 'cap'>,
  level: number
): number {
  const L = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const b = getBuildingBac(L);
  const atL1 = Number.isFinite(formula.atL1) ? formula.atL1 : 0;
  const perLevel = Number.isFinite(formula.perLevel) ? formula.perLevel : 0;
  const perBac = Number.isFinite(formula.perBac) ? formula.perBac : 0;
  const value = atL1 + perLevel * (L - 1) + perBac * (b - 1);
  if (typeof formula.cap === 'number' && Number.isFinite(formula.cap)) {
    return Math.min(formula.cap, value);
  }
  return value;
}

/**
 * Resolves all effect rows `{ key, value }` of a building at `level` (1-indexed).
 * - If `effectsByLevel` covers `level` (`level <= effectsByLevel.length`), returns those exact values unchanged.
 * - If `level > effectsByLevel.length` and `effectsByLevel.length > 0`, starts from the last array value
 *   and continues by `effects` formula deltas (`perLevel * (L - N) + perBac * (b - bN)`).
 * - If `effectsByLevel` is empty, computes directly from `effects` via `atL1 + perLevel*(L-1) + perBac*(b-1)`.
 */
export function getBuildingLevelEffectRows(
  def: Pick<BaseLifeBuildingDef, 'effectsByLevel' | 'effects'>,
  level: number
): NationPolicyEffect[] {
  const L = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  if (L <= 0) return [];

  const arr = Array.isArray(def.effectsByLevel) ? def.effectsByLevel : [];
  const formulas = Array.isArray(def.effects) ? def.effects : [];

  if (arr.length > 0 && L <= arr.length) {
    const eff = arr[L - 1];
    if (!eff || typeof eff !== 'object') return [];
    const rows: NationPolicyEffect[] = [];
    for (const [key, val] of Object.entries(eff)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        rows.push({ key, value: val });
      }
    }
    return rows;
  }

  if (arr.length > 0 && L > arr.length) {
    const N = arr.length;
    const bN = getBuildingBac(N);
    const bL = getBuildingBac(L);
    const merged: Record<string, number> = {};
    const lastEff = arr[N - 1];
    if (lastEff && typeof lastEff === 'object') {
      for (const [key, val] of Object.entries(lastEff)) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          merged[key] = val;
        }
      }
    }
    for (const f of formulas) {
      if (!f || typeof f.key !== 'string' || !f.key.trim()) continue;
      const key = f.key.trim();
      const baseVal =
        typeof merged[key] === 'number' && Number.isFinite(merged[key])
          ? merged[key]
          : 0;
      const perLevel = Number.isFinite(f.perLevel) ? f.perLevel : 0;
      const perBac = Number.isFinite(f.perBac) ? f.perBac : 0;
      merged[key] = baseVal + perLevel * (L - N) + perBac * (bL - bN);
    }
    const rows: NationPolicyEffect[] = [];
    for (const [key, value] of Object.entries(merged)) {
      if (Number.isFinite(value)) {
        rows.push({ key, value });
      }
    }
    return rows;
  }

  const rows: NationPolicyEffect[] = [];
  for (const f of formulas) {
    if (!f || typeof f.key !== 'string' || !f.key.trim()) continue;
    const value = getBuildingEffectFormulaValue(f, L);
    if (Number.isFinite(value)) {
      rows.push({ key: f.key.trim(), value });
    }
  }
  return rows;
}

/**
 * Raw CR cost for building/upgrading to `level` (1-indexed), before `buildCostPct`.
 * - Uses `costByLevel[L-1]` when present.
 * - If `costByLevel` has N entries and `L > N`, continues by growth formula from `costByLevel[N-1]`.
 * - Otherwise uses `round(costL1 * (1 + costGrowthPct/100)^(L-1))`.
 */
export function getBuildingRawCostAtLevel(
  def: Pick<BaseLifeBuildingDef, 'costByLevel' | 'costL1' | 'costGrowthPct'>,
  level: number
): number {
  const L = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const arr = Array.isArray(def.costByLevel) ? def.costByLevel : [];
  if (L - 1 < arr.length) {
    const v = arr[L - 1];
    if (typeof v === 'number' && Number.isFinite(v)) {
      return Math.max(0, Math.round(v));
    }
  }

  const growthPct =
    typeof def.costGrowthPct === 'number' && Number.isFinite(def.costGrowthPct)
      ? Math.max(0, Math.min(100, def.costGrowthPct))
      : DEFAULT_BUILDING_COST_GROWTH_PCT;
  const factor = 1 + growthPct / 100;

  if (arr.length > 0) {
    const last = arr[arr.length - 1];
    const base =
      typeof last === 'number' && Number.isFinite(last) ? Math.max(0, last) : 0;
    const steps = Math.max(0, L - arr.length);
    return Math.max(0, Math.round(base * Math.pow(factor, steps)));
  }

  const costL1 =
    typeof def.costL1 === 'number' && Number.isFinite(def.costL1)
      ? Math.max(0, def.costL1)
      : 0;
  return Math.max(0, Math.round(costL1 * Math.pow(factor, L - 1)));
}

function sanitizeBuildingEffects(raw: unknown): BaseLifeBuildingEffects {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: BaseLifeBuildingEffects = {};
  for (const key of BUILDING_EFFECT_KEYS) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = v;
    }
  }
  return out;
}

function sanitizeEffectFormulas(
  raw: unknown
): BuildingEffectFormula[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: BuildingEffectFormula[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const f = item as Partial<BuildingEffectFormula>;
    const key = typeof f.key === 'string' ? f.key.trim() : '';
    if (!key) continue;
    out.push({
      key,
      atL1:
        typeof f.atL1 === 'number' && Number.isFinite(f.atL1) ? f.atL1 : 0,
      perLevel:
        typeof f.perLevel === 'number' && Number.isFinite(f.perLevel)
          ? f.perLevel
          : 0,
      perBac:
        typeof f.perBac === 'number' && Number.isFinite(f.perBac)
          ? f.perBac
          : 0,
      ...(typeof f.cap === 'number' && Number.isFinite(f.cap)
        ? { cap: f.cap }
        : {}),
    });
  }
  return out;
}

function sanitizeNamesByBac(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  for (let i = 0; i < 5; i++) {
    const item = raw[i];
    out.push(typeof item === 'string' ? item.trim() : '');
  }
  return out.some((s) => s.length > 0) ? out : undefined;
}

function clampAmount(raw: unknown, fallback: number | undefined): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(BUILDING_MAX_AMOUNT, Math.round(raw)));
  }
  return fallback;
}

function clampPct(raw: unknown, fallback: number | undefined): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(100, raw));
  }
  return fallback;
}

export function cloneBuildingDef(b: BaseLifeBuildingDef): BaseLifeBuildingDef {
  return {
    ...b,
    ...(Array.isArray(b.namesByBac) ? { namesByBac: [...b.namesByBac] } : {}),
    ...(Array.isArray(b.namesByBacEn)
      ? { namesByBacEn: [...b.namesByBacEn] }
      : {}),
    ...(Array.isArray(b.skillIds) ? { skillIds: [...b.skillIds] } : {}),
    costByLevel: [...b.costByLevel],
    effectsByLevel: b.effectsByLevel.map((e) => ({ ...e })),
    ...(Array.isArray(b.effects)
      ? { effects: b.effects.map((f) => ({ ...f })) }
      : {}),
  };
}

export function cloneBaseBuildingCatalog(
  catalog: readonly BaseLifeBuildingDef[] = DEFAULT_BASE_BUILDINGS
): BaseLifeBuildingDef[] {
  return catalog.map(cloneBuildingDef);
}

export function clonePrebuiltByTier(
  prebuilt: BaseLifePrebuiltByTier = DEFAULT_PREBUILT_BY_TIER
): BaseLifePrebuiltByTier {
  const out: BaseLifePrebuiltByTier = {};
  for (const tierKey of ['1', '2', '3', '4', '5']) {
    const list = prebuilt[tierKey] ?? DEFAULT_PREBUILT_BY_TIER[tierKey] ?? [];
    out[tierKey] = [...list];
  }
  return out;
}

const V2_UPGRADED_OLD_IDS = new Set([
  'khu_dan_cu',
  'ben_tau',
  'kho_tiep_te',
  'doanh_trai',
]);

export interface SanitizeCatalogOptions {
  buildingsV2Applied?: boolean;
  buildingsCatalogV2Applied?: boolean;
}

export function sanitizeBaseBuildingCatalog(
  raw: unknown,
  options?: SanitizeCatalogOptions
): BaseLifeBuildingDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS);
  }
  const applyV2Once = options?.buildingsV2Applied !== true;
  const applyCatalogV2Once = options?.buildingsCatalogV2Applied !== true;
  const byDefaultId = new Map(DEFAULT_BASE_BUILDINGS.map((b) => [b.id, b]));
  const seen = new Set<string>();
  const cleaned: BaseLifeBuildingDef[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<BaseLifeBuildingDef>;
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const fb = byDefaultId.get(id);

    const isLegacyDefaultMoRong =
      id === 'mo_rong' &&
      r.maxLevel === 3 &&
      r.notForCapital === true &&
      Array.isArray(r.effectsByLevel) &&
      r.effectsByLevel.some(
        (e) =>
          e &&
          typeof e === 'object' &&
          typeof (e as BaseLifeBuildingEffects).tierUp === 'number'
      );

    let maxLevel = isLegacyDefaultMoRong
      ? 15
      : typeof r.maxLevel === 'number' && Number.isFinite(r.maxLevel)
        ? Math.max(1, Math.round(r.maxLevel))
        : (fb?.maxLevel ?? DEFAULT_BUILDING_MAX_LEVEL);

    const minTier =
      typeof r.minTier === 'number' && Number.isFinite(r.minTier)
        ? Math.max(1, Math.min(5, Math.round(r.minTier)))
        : (fb?.minTier ?? 1);

    let nameVi =
      typeof r.nameVi === 'string' && r.nameVi.trim()
        ? r.nameVi.trim()
        : (fb?.nameVi ?? id);
    let nameEn =
      typeof r.nameEn === 'string' && r.nameEn.trim()
        ? r.nameEn.trim()
        : (fb?.nameEn ?? nameVi);

    let category: BuildingCategory | undefined =
      typeof r.category === 'string' &&
      VALID_BUILDING_CATEGORIES.has(r.category as BuildingCategory)
        ? (r.category as BuildingCategory)
        : fb?.category;

    let jobGroup: BuildingJobGroup | undefined =
      typeof r.jobGroup === 'string' &&
      VALID_BUILDING_JOB_GROUPS.has(r.jobGroup as BuildingJobGroup)
        ? (r.jobGroup as BuildingJobGroup)
        : fb?.jobGroup;

    let namesByBac =
      sanitizeNamesByBac(r.namesByBac) ??
      (fb?.namesByBac ? [...fb.namesByBac] : undefined);
    const namesByBacEn =
      sanitizeNamesByBac(r.namesByBacEn) ??
      (fb?.namesByBacEn ? [...fb.namesByBacEn] : undefined);
    const uniqueFaction: 'allied' | 'hostile' | undefined =
      r.uniqueFaction === 'allied' || r.uniqueFaction === 'hostile'
        ? r.uniqueFaction
        : fb?.uniqueFaction;
    const deployOnly =
      typeof r.deployOnly === 'boolean' ? r.deployOnly : fb?.deployOnly;
    const skillIds = Array.isArray(r.skillIds)
      ? r.skillIds
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim())
      : fb?.skillIds
        ? [...fb.skillIds]
        : undefined;
    const descriptionVi =
      typeof r.descriptionVi === 'string' && r.descriptionVi.trim()
        ? r.descriptionVi.trim()
        : fb?.descriptionVi;
    const descriptionEn =
      typeof r.descriptionEn === 'string' && r.descriptionEn.trim()
        ? r.descriptionEn.trim()
        : fb?.descriptionEn;

    const capitalOnly =
      typeof r.capitalOnly === 'boolean'
        ? r.capitalOnly
        : (fb?.capitalOnly ?? false);
    const notForCapital = isLegacyDefaultMoRong
      ? false
      : typeof r.notForCapital === 'boolean'
        ? r.notForCapital
        : fb?.notForCapital;
    const staffPerLevel =
      typeof r.staffPerLevel === 'number' && Number.isFinite(r.staffPerLevel)
        ? Math.max(0, Math.round(r.staffPerLevel))
        : fb?.staffPerLevel;

    let costByLevel: number[];
    if (isLegacyDefaultMoRong && fb) {
      costByLevel = [...fb.costByLevel];
    } else if (Array.isArray(r.costByLevel)) {
      const limit = Math.min(maxLevel, r.costByLevel.length);
      costByLevel = [];
      for (let i = 0; i < limit; i++) {
        const rawCost = r.costByLevel[i];
        const fbCost =
          fb?.costByLevel[i] ??
          fb?.costByLevel[fb.costByLevel.length - 1] ??
          3000 * (i + 1);
        costByLevel.push(
          typeof rawCost === 'number' && Number.isFinite(rawCost)
            ? Math.max(0, Math.min(BUILDING_MAX_AMOUNT, Math.round(rawCost)))
            : fbCost
        );
      }
    } else if (r.costL1 !== undefined) {
      costByLevel = [];
    } else if (fb) {
      costByLevel = [...fb.costByLevel];
    } else {
      costByLevel = [];
    }

    let effectsByLevel: BaseLifeBuildingEffects[];
    if (isLegacyDefaultMoRong && fb) {
      effectsByLevel = fb.effectsByLevel.map((e) => ({ ...e }));
    } else if (Array.isArray(r.effectsByLevel)) {
      const limit = Math.min(maxLevel, r.effectsByLevel.length);
      effectsByLevel = [];
      for (let i = 0; i < limit; i++) {
        const rawEff = r.effectsByLevel[i];
        const fbEff = fb?.effectsByLevel[i] ?? {};
        effectsByLevel.push(
          rawEff && typeof rawEff === 'object'
            ? sanitizeBuildingEffects(rawEff)
            : { ...fbEff }
        );
      }
    } else if (Array.isArray(r.effects)) {
      effectsByLevel = [];
    } else if (fb) {
      effectsByLevel = fb.effectsByLevel.map((e) => ({ ...e }));
    } else {
      effectsByLevel = [];
    }

    let costL1 = clampAmount(r.costL1, fb?.costL1 ?? costByLevel[0]);
    const costGrowthPct = clampPct(r.costGrowthPct, fb?.costGrowthPct);
    const nmPerBac = clampAmount(r.nmPerBac, fb?.nmPerBac);
    const wpPerBac = clampAmount(r.wpPerBac, fb?.wpPerBac);
    const jobsPctPerLevel = clampPct(r.jobsPctPerLevel, fb?.jobsPctPerLevel);

    let effects =
      sanitizeEffectFormulas(r.effects) ??
      (fb?.effects ? fb.effects.map((f) => ({ ...f })) : undefined);

    // P2-1a ITEM 5: One-time migration for the 4 legacy rows (preserving L1-L3 arrays).
    if (applyV2Once && V2_UPGRADED_OLD_IDS.has(id) && fb) {
      maxLevel = 15;
      if (id === 'ben_tau') {
        nameVi = fb.nameVi;
        nameEn = fb.nameEn;
        category = fb.category;
        jobGroup = fb.jobGroup;
      } else if (id === 'kho_tiep_te') {
        category = fb.category;
        namesByBac = fb.namesByBac ? [...fb.namesByBac] : namesByBac;
      } else if (id === 'khu_dan_cu') {
        category = fb.category;
        namesByBac = fb.namesByBac ? [...fb.namesByBac] : namesByBac;
      } else if (id === 'doanh_trai') {
        category = fb.category;
        jobGroup = fb.jobGroup;
      }
      if (costL1 === undefined) {
        costL1 = costByLevel[0] ?? fb.costL1;
      }
      if (!effects || effects.length === 0) {
        effects = fb.effects ? fb.effects.map((f) => ({ ...f })) : undefined;
      }
    }

    // P2-1b once-only addition on kho_tiep_te: nmStorageCapPlus 100000/100000/0
    if (applyCatalogV2Once && id === 'kho_tiep_te') {
      const nextEffects = effects ? [...effects] : [];
      if (!nextEffects.some((f) => f.key === 'nmStorageCapPlus')) {
        nextEffects.push({
          key: 'nmStorageCapPlus',
          atL1: 100000,
          perLevel: 100000,
          perBac: 0,
        });
      }
      effects = nextEffects;
    }

    const row: BaseLifeBuildingDef = {
      id,
      nameVi,
      nameEn,
      ...(category !== undefined ? { category } : {}),
      ...(jobGroup !== undefined ? { jobGroup } : {}),
      ...(namesByBac !== undefined ? { namesByBac } : {}),
      ...(namesByBacEn !== undefined ? { namesByBacEn } : {}),
      maxLevel,
      minTier,
      capitalOnly,
      ...(notForCapital !== undefined ? { notForCapital } : {}),
      ...(uniqueFaction !== undefined ? { uniqueFaction } : {}),
      ...(deployOnly !== undefined ? { deployOnly } : {}),
      ...(skillIds !== undefined && skillIds.length > 0 ? { skillIds } : {}),
      ...(descriptionVi !== undefined ? { descriptionVi } : {}),
      ...(descriptionEn !== undefined ? { descriptionEn } : {}),
      ...(costL1 !== undefined ? { costL1 } : {}),
      ...(costGrowthPct !== undefined ? { costGrowthPct } : {}),
      ...(nmPerBac !== undefined ? { nmPerBac } : {}),
      ...(wpPerBac !== undefined ? { wpPerBac } : {}),
      ...(jobsPctPerLevel !== undefined ? { jobsPctPerLevel } : {}),
      costByLevel,
      ...(staffPerLevel !== undefined ? { staffPerLevel } : {}),
      effectsByLevel,
      ...(effects !== undefined ? { effects } : {}),
    };
    cleaned.push(row);
  }

  // Inject new default core buildings into standard legacy catalogs once.
  if (applyV2Once && cleaned.length > 0 && seen.has('khu_dan_cu')) {
    for (const coreId of ['cho', 'trung_tam_chi_huy']) {
      if (!seen.has(coreId)) {
        const coreDef = byDefaultId.get(coreId);
        if (coreDef) {
          seen.add(coreId);
          cleaned.push(cloneBuildingDef(coreDef));
        }
      }
    }
  }

  // Inject P2-1b 38 new rows into standard legacy catalogs once.
  if (applyCatalogV2Once && cleaned.length > 0 && seen.has('khu_dan_cu')) {
    for (const def of DEFAULT_BASE_BUILDINGS) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        cleaned.push(cloneBuildingDef(def));
      }
    }
  }

  if (
    cleaned.length > 0 &&
    !seen.has('ben_gear_du_phong') &&
    seen.has('khu_dan_cu') &&
    seen.has('ben_tau')
  ) {
    const spareDef = byDefaultId.get('ben_gear_du_phong');
    if (spareDef) {
      cleaned.push(cloneBuildingDef(spareDef));
    }
  }

  if (
    cleaned.length > 0 &&
    !seen.has('cong_phu_khong_gian') &&
    seen.has('khu_dan_cu') &&
    seen.has('ben_tau')
  ) {
    const subGateDef = byDefaultId.get('cong_phu_khong_gian');
    if (subGateDef) {
      cleaned.push(cloneBuildingDef(subGateDef));
    }
  }

  return cleaned.length > 0
    ? cleaned
    : cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS);
}

export function sanitizePrebuiltByTier(
  raw: unknown,
  catalog: readonly BaseLifeBuildingDef[] = DEFAULT_BASE_BUILDINGS
): BaseLifePrebuiltByTier {
  const validIds = new Set(catalog.map((b) => b.id));
  const src =
    raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : undefined;
  const out: BaseLifePrebuiltByTier = {};
  for (const tierKey of ['1', '2', '3', '4', '5']) {
    const rawList = src ? src[tierKey] : undefined;
    if (Array.isArray(rawList)) {
      const seen = new Set<string>();
      const ids: string[] = [];
      for (const item of rawList) {
        if (typeof item !== 'string') continue;
        const id = item.trim();
        if (!id || !validIds.has(id) || seen.has(id)) continue;
        seen.add(id);
        ids.push(id);
      }
      out[tierKey] = ids;
    } else {
      out[tierKey] = (DEFAULT_PREBUILT_BY_TIER[tierKey] ?? []).filter((id) =>
        validIds.has(id)
      );
    }
  }
  return out;
}

export function getPrebuiltBuildingsForTier(
  tier: number,
  cfg?: Pick<BaseLifeConfig, 'buildings'> | null
): string[] {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  const map = cfg?.buildings?.prebuiltByTier ?? DEFAULT_PREBUILT_BY_TIER;
  return map[String(clamped)] ?? map['3'] ?? [];
}
