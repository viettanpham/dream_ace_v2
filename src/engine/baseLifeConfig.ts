import { getCachedConfig, setCachedConfig } from './configCache';
import {
  cloneBaseBuildingCatalog,
  clonePrebuiltByTier,
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_PREBUILT_BY_TIER,
  sanitizeBaseBuildingCatalog,
  sanitizePrebuiltByTier,
} from '../data/baseBuildings';
import {
  cloneBaseTraitsTable,
  DEFAULT_BASE_TRAITS,
  sanitizeBaseTraitsTable,
} from '../data/baseTraits';
import type {
  BaseLifeAutoBuildAidConfig,
  BaseLifeAutoBuildAidPriorityConfig,
  BaseLifeAutoBuildConfig,
  BaseLifeAutoBuildPolicyConfig,
  BaseLifeBuildingsConfig,
  BaseLifeBuildingsCrewsConfig,
  BaseLifeBuildingsRulesConfig,
  BaseLifeBuildingTypeRule,
  BaseLifeCampConfig,
  BaseLifeCampFeedTier,
  BaseLifeCapitalScaleConfig,
  BaseLifeChiVienConfig,
  BaseLifeClashesConfig,
  BaseLifeConfig,
  BaseLifeEconomyConfig,
  BaseLifeGarrisonConfig,
  BaseLifeJobsConfig,
  BaseLifeJobsPurchaseTaxConfig,
  BaseLifeJobsWelfareConfig,
  BaseLifeMigration2Config,
  BaseLifeMoodBandTerms,
  BaseLifeMoodConfig,
  BaseLifeNanoConfig,
  BaseLifePopSituationKey,
  BaseLifePopSituationRow,
  BaseLifePopulationConfig,
  BaseLifeProductionConfig,
  BaseLifeRelocationConfig,
  BaseProductionSurplusMode,
  BaseLifeSecurityBand,
  BaseLifeSecurityBandKey,
  BaseLifeSecurityConfig,
  BaseLifeSecurityJumpsConfig,
  BaseLifeSecurityV2Config,
  BaseLifeSupplyConfig,
  BaseLifeSwitchesConfig,
  BaseLifeTierConfig,
  BaseLifeTradeConfig,
  BaseLifeTraitsConfig,
  BaseLifeTransportConfig,
  BaseType,
  BuildingJobGroup,
} from '../types/game';

export const DEFAULT_BASE_LIFE_BUILDING_RULES: BaseLifeBuildingsRulesConfig = {
  bacTimeMult: [1, 1.5, 1.75, 2, 2.5],
  byType: {
    capital: { buildTimePct: -50 },
    habitat_station: { buildTimePct: -25 },
    fortress: { buildTimePct: -25 },
    shipyard: { buildTimePct: -25 },
    logistics_hub: { buildTimePct: -25 },
    transit_station: { buildTimePct: -25 },
    mining_station: { buildTimePct: -25 },
  },
};

export const DEFAULT_BASE_LIFE_SECURITY_V2: BaseLifeSecurityV2Config = {
  baseline1Hop: 20000,
  baseline2Hop: 30000,
  baseline3PlusHop: 40000,
  perStationedGear: 100,
  perPatrolSortie: 500,
  perPirateSortie: 1500,
  perWin: 2000,
  perRaided: 8000,
  perLost: 5000,
  perAdjacentEnemy: 3000,
  perPirateUnanswered: 5000,
  carryPct: 50,
};

export const LEGACY_SECURITY_BAND_LABELS: Readonly<
  Record<string, { labelVi: string; labelEn: string }>
> = {
  binh_thuong: { labelVi: 'Bình thường', labelEn: 'Normal' },
  nguy_co_thap: { labelVi: 'Nguy cơ thấp', labelEn: 'Low Risk' },
  nguy_co_cao: { labelVi: 'Nguy cơ cao', labelEn: 'High Risk' },
  cang_thang_cao: { labelVi: 'Căng thẳng cao', labelEn: 'High Tension' },
  bi_de_doa: { labelVi: 'Bị đe doạ', labelEn: 'Threatened' },
};

const V2_BAND_KEYS: ReadonlySet<BaseLifeSecurityBandKey> = new Set([
  'rat_an_toan',
  'an_toan',
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
]);

const VALID_BAND_KEYS: ReadonlySet<BaseLifeSecurityBandKey> = new Set([
  'rat_an_toan',
  'an_toan',
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
  'binh_thuong',
  'nguy_co_thap',
  'nguy_co_cao',
  'cang_thang_cao',
  'bi_de_doa',
]);

import { ALL_BASE_TYPES } from './baseTypes';

const BASE_TYPES: readonly BaseType[] = ALL_BASE_TYPES;

export const LEGACY_TIER_POP_CAPS = [
  2000, 5000, 12000, 25000, 60000,
] as const;

export function getTierPopCap(
  cfg: Pick<BaseLifeConfig, 'population'>,
  tierRow: Pick<BaseLifeTierConfig, 'popCap'> | undefined
): number {
  const rawCap = Math.max(0, tierRow?.popCap ?? 0);
  const rawMult = cfg.population?.baseRatiosPopulationMultiple;
  const mult =
    typeof rawMult === 'number' && Number.isFinite(rawMult) && rawMult > 0
      ? Math.min(999_999_999, rawMult)
      : 1;
  return Math.max(0, Math.round(rawCap * mult));
}

export const DEFAULT_BASE_LIFE_CONFIG: BaseLifeConfig = {
  switches: {
    life: true,
    security: true,
    clashes: true,
    garrison: true,
    chiVien: true,
    economy: true,
    buildings: true,
    missions: true,
    traits: true,
  },
  updateEveryDays: 1,
  maxCatchUpDays: 30,
  newsSize: 100,
  tiers: [
    {
      nameVi: 'Tiền đồn',
      nameEn: 'Outpost',
      slots: 2,
      garrisonStart: 2,
      garrisonCap: 4,
      popCap: 100000,
      incomeMultPct: 80,
      siegeHpMultPct: 80,
    },
    {
      nameVi: 'Trạm',
      nameEn: 'Station',
      slots: 3,
      garrisonStart: 4,
      garrisonCap: 6,
      popCap: 1000000,
      incomeMultPct: 100,
      siegeHpMultPct: 100,
    },
    {
      nameVi: 'Căn cứ',
      nameEn: 'Base',
      slots: 4,
      garrisonStart: 6,
      garrisonCap: 8,
      popCap: 3000000,
      incomeMultPct: 120,
      siegeHpMultPct: 120,
    },
    {
      nameVi: 'Pháo đài',
      nameEn: 'Fortress',
      slots: 6,
      garrisonStart: 8,
      garrisonCap: 10,
      popCap: 10000000,
      incomeMultPct: 140,
      siegeHpMultPct: 150,
    },
    {
      nameVi: 'Thủ đô',
      nameEn: 'Capital',
      slots: 8,
      garrisonStart: 10,
      garrisonCap: 12,
      popCap: 100000000,
      incomeMultPct: 200,
      siegeHpMultPct: 200,
    },
  ],
  startTierByType: {
    outpost: 1,
    relay: 1,
    colony: 2,
    shipyard: 3,
    fortress: 4,
    capital: 5,
    logistics_hub: 1,
    transit_station: 1,
    mining_station: 1,
    research_station: 1,
    habitat_station: 1,
    hightech_station: 1,
    trade_station: 1,
    gate_station: 1,
    fire_platform: 1,
    medical_station: 1,
  },
  population: {
    birthPctPerMonth: 9,
    deathPctPerMonth: 3,
    migrationPctPerMonth: 12,
    raidLossPct: 3,
    crewPerGear: 50,
    startPopPct: 50,
    baseRatiosPopulationMultiple: 1,
    migrationScalesWithPop: true,
    lowSupplyBelow: 20,
    situation: [
      {
        key: 'very_safe',
        labelVi: 'Rất an toàn / An toàn',
        labelEn: 'Very Safe / Safe',
        birthMult: 1.2,
        deathMult: 1,
      },
      {
        key: 'normal',
        labelVi: 'Bình thường / Nguy cơ thấp',
        labelEn: 'Normal / Low Risk',
        birthMult: 1,
        deathMult: 1,
      },
      {
        key: 'danger',
        labelVi: 'Nguy cơ cao trở lên',
        labelEn: 'High Risk & Worse',
        birthMult: 0.7,
        deathMult: 1.5,
      },
      {
        key: 'under_attack',
        labelVi: 'Đang bị tấn công',
        labelEn: 'Under Attack',
        birthMult: 0.5,
        deathMult: 3,
      },
      {
        key: 'low_supply',
        labelVi: 'Thiếu tiếp tế',
        labelEn: 'Low Supply',
        birthMult: 1,
        deathMult: 1.5,
      },
    ],
  },
  security: {
    v2Enabled: true,
    bandsV2Applied: true,
    v2: { ...DEFAULT_BASE_LIFE_SECURITY_V2 },
    bands: [
      {
        key: 'rat_an_toan',
        labelVi: 'Rất an toàn',
        labelEn: 'Very Safe',
        min: 0,
        colorHex: '#34d399',
        allyShips: 2,
        enemyShipPct: -20,
        enemyGear: 0,
      },
      {
        key: 'an_toan',
        labelVi: 'An toàn',
        labelEn: 'Safe',
        min: 20,
        colorHex: '#4ade80',
        allyShips: 1,
        enemyShipPct: -10,
        enemyGear: 0,
      },
      {
        key: 'trung_binh',
        labelVi: 'Trung bình',
        labelEn: 'Moderate',
        min: 40,
        colorHex: '#facc15',
        allyShips: 0,
        enemyShipPct: 0,
        enemyGear: 0,
      },
      {
        key: 'nguy_hiem',
        labelVi: 'Nguy hiểm',
        labelEn: 'Dangerous',
        min: 60,
        colorHex: '#fb923c',
        allyShips: 0,
        enemyShipPct: 25,
        enemyGear: 0,
      },
      {
        key: 'nguy_hiem_cao',
        labelVi: 'Nguy hiểm cao',
        labelEn: 'High Danger',
        min: 80,
        colorHex: '#ef4444',
        allyShips: 0,
        enemyShipPct: 50,
        enemyGear: 1,
      },
    ],
    enemyCapitalLabelVi: 'Cực kỳ nguy hiểm',
    enemyCapitalLabelEn: 'Extremely Dangerous',
    ourCapitalScore: 5,
    perHostileNeighbour: 3,
    strongNeighbourMult: 2,
    calmPerGarrisonGear: 0.5,
    supplyGoodAt: 70,
    supplyGoodCalm: 2,
    supplyBadBelow: 30,
    supplyBadStress: 3,
    jumps: {
      lostBattle: 15,
      unansweredRaid: 20,
      wonDefend: -20,
      patrolWin: -15,
      supplyDelivered: -10,
      skirmishWon: -8,
      skirmishLost: 10,
    },
  },
  clashes: {
    minBandKey: 'trung_binh',
    clashChanceAtMaxPct: 60,
    raidBandKey: 'nguy_hiem',
    raidRatioPct: 25,
    raidMin: 1,
    raidMax: 8,
    musterDays: 2,
    skirmishesPerUpdate: 12,
    skirmishSiegeShieldDmg: 100,
    skirmishSiegeHpDmg: 0,
  },
  garrison: {
    upkeepPerGearMonth: 200,
    recruitCost: 1500,
    autoRefill: true,
    refillEveryDays: 5,
    repairFee: 400,
    repairDays: 3,
    joinDefendMax: 4,
    supportPerBarracksLevel: 2,
    supportHireCost: 1000,
    supportUpkeepMonth: 150,
    marchDaysPerHop: 3,
  },
  chiVien: {
    sendPct: 30,
    keepPct: 30,
    keepMinPct: 5,
    keepMaxPct: 90,
    baseChancePct: 70,
    perExtraHopPct: 15,
    perDangerBandPct: 10,
    relayBonusPct: 15,
    capitalHops: 2,
    lateChancePct: 50,
    lateMinRound: 2,
    lateMaxRound: 5,
    enemyChiVien: true,
  },
  supply: {
    start: 70,
    decayPerDay: 2,
    decayUnderAttackPerDay: 5,
    buyCostPer10: 300,
    deliveredAmount: 40,
    passiveLevel: 40,
    passiveRefillPerDay: 2,
  },
  economy: {
    splitBasePct: 70,
    splitNationPct: 25,
    splitCommanderPct: 5,
    subsidyCapPerMonth: 2000,
  },
  buildings: {
    baseBuildDays: 30,
    discountFirstN: 2,
    discountPct: 50,
    staffPerLevel: 200,
    catalog: cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS),
    prebuiltByTier: clonePrebuiltByTier(DEFAULT_PREBUILT_BY_TIER),
    crews: {
      byType: {
        capital: 10,
        fortress: 2,
        shipyard: 2,
        logistics_hub: 2,
        transit_station: 2,
        mining_station: 2,
        habitat_station: 2,
      },
      defaultCrews: 1,
      crewsPerMk: {
        default: 1,
        capital: 2,
      },
    },
    buildingRules: {
      bacTimeMult: [...DEFAULT_BASE_LIFE_BUILDING_RULES.bacTimeMult],
      byType: {
        capital: { buildTimePct: -50 },
        habitat_station: { buildTimePct: -25 },
        fortress: { buildTimePct: -25 },
        shipyard: { buildTimePct: -25 },
        logistics_hub: { buildTimePct: -25 },
        transit_station: { buildTimePct: -25 },
        mining_station: { buildTimePct: -25 },
      },
    },
    autoBuildSkipInactive: true,
    buildingsV2Applied: true,
    buildingsCatalogV2Applied: true,
  },
  traits: {
    maxPerBase: 2,
    chanceNonePct: 30,
    table: cloneBaseTraitsTable(DEFAULT_BASE_TRAITS),
  },
  capitalScale: {
    enabled: true,
    slotMult: 10,
    slotMax: 1000,
    gearMult: 100_000,
    gearNeedMult: 10,
    campIncomePct: 10,
    buildingCapacityMult: 10_000,
    storageCap: 100_000_000_000,
    popCap: 100_000_000_000,
    mkBelowMax: 1,
  },
  autoBuild: {
    enabled: true,
    everyDays: 5,
    reserveUpkeepMonths: 3,
    reserveDeficitMonths: 12,
    supplyBelow: 30,
    cancelPauseDays: 30,
    priorityFrontline: [
      'ben_gear_du_phong',
      'ben_tau',
      'kho_tiep_te',
      'khu_dan_cu',
      'doanh_trai',
      'cong_phu_khong_gian',
    ],
    priorityInterior: [
      'khu_dan_cu',
      'kho_tiep_te',
      'ben_tau',
      'doanh_trai',
      'ben_gear_du_phong',
      'cong_phu_khong_gian',
    ],
    policy: {
      enabled: true,
      emergencySupply: 15,
      emergencySiegeHpPct: 50,
      emergencyReserveMonths: 1,
      emergencyCooldownDays: 5,
      overrideMinDays: 1,
    },
  },
  trade: {
    enabled: true,
    hubTypes: ['capital', 'logistics_hub', 'trade_station'],
    maxRouteHops: 4,
    baseIncome: 800,
    perHopIncome: 200,
    feederIncome: 400,
    feederPerHop: 100,
    typeMultPct: {
      trade_station: 150,
    },
    bandMultPct: {
      rat_an_toan: 100,
      an_toan: 100,
      trung_binh: 100,
      nguy_hiem: 50,
      nguy_hiem_cao: 25,
    },
    pirateOnPathPct: 50,
    pirateWeightOnRoutePct: 150,
  },
  nano: {
    enabled: true,
    nameVi: 'Vật liệu nano',
    shortVi: 'NM',
    storageBase: 200000,
    capitalStorageBase: 100000000000,
    lootPerEnemyLevelMin: 2,
    lootPerEnemyLevelMax: 5,
    crPerNm: 50,
    industryCrPerNm: 20,
    marketFeePct: 10,
    sharePctPerMonth: 10,
    shareBelowPct: 30,
  },
  jobs: {
    enabled: true,
    workforcePct: 60,
    minStaffPct: 30,
    outputPer1000: {
      mining: 20,
      industry: 30,
      trade: 25,
      service: 15,
      leisure: 20,
      research: 10,
      military: 0,
    },
    nationalTaxPct: {
      mining: 10,
      industry: 10,
      trade: 10,
      service: 10,
      leisure: 10,
      research: 10,
      military: 10,
    },
    localTaxMin: 0,
    localTaxMax: 100,
    autoTaxMin: 0,
    autoTaxMax: 30,
    heavyTaxWarnPct: 50,
    autoStepPerMonth: 1,
    autoLowerBelowHappiness: 40,
    autoRaiseAboveHappiness: 70,
    fundTargetMonths: 6,
    welfare: {
      costPer1000PerMonth: 5,
      cancelPctAt100: 50,
      extraHappinessPer100Above200: 3,
      maxLevelPct: 300,
    },
    purchaseTax: {
      basePct: 5,
      nationPct: 0,
    },
    nationInterestEnabled: true,
  },
  mood: {
    enabled: true,
    startHappiness: 50,
    driftPerDay: 1,
    bandTerm: {
      rat_an_toan: 10,
      an_toan: 5,
      trung_binh: 0,
      nguy_hiem: -10,
      nguy_hiem_cao: -15,
    },
    underAttackTerm: -20,
    supplyPerPoint: 4,
    taxPerPoint: 1,
    unemploymentStepPct: 5,
    unemploymentStepPoints: 3,
    unrestWeight: 20,
    strikeBelow: 30,
    strikeOutputPct: 70,
    enthusiasmAbove: 70,
    enthusiasmOutputPct: 125,
    attractionPerPoint: 0.4,
    unhappyPushBelow: 40,
    unhappyPushWeight: 0.3,
    settleMonths: 12,
    settledPushMult: 0.5,
    initialSettledPct: 70,
    unrestYearlyPct: 50,
  },
  migration2: {
    enabled: true,
    warStayPct: 80,
    warStayHappyBonusMax: 20,
    unemploymentPullPerPoint: 1,
    jobsPushWeight: 0.3,
    capitalBonusPct: 20,
    daysPerHop: 3,
    minTravelDays: 1,
    outsideRefugeePctPerMonth: 0.3,
    outsideRefugeeHops: 2,
    policyAuto: true,
    reputationPerMonth: 1,
    reputationAttractionPct: 0.2,
    policyLoyaltyPoints: 5,
    policyLoyaltyMonths: 12,
  },
  camp: {
    enabled: true,
    feedTiers: [
      { upToPct: 10, peoplePerCr: 100 },
      { upToPct: 30, peoplePerCr: 200 },
      { upToPct: 50, peoplePerCr: 300 },
      { upToPct: 80, peoplePerCr: 500 },
      { upToPct: 100, peoplePerCr: 1000 },
    ],
    socialFund: {
      enabled: true,
      nameVi: 'Quỹ xã hội hóa',
      monthlyPoolPct: 3,
      bizDonationPct: 2,
      campShareDefaultPct: 70,
      campaignEnabled: true,
      campaignTakePct: 35,
      campaignMonths: 1,
      cooldownMonths: 3,
      refuseBelowWillingness: 0.1,
    },
    happinessPer10Pct: -1,
    supplyDecayPer10Pct: 5,
    deathRatePer10Pct: 1,
    autoUpgradeFrontlinePct: 50,
    autoUpgradeInteriorPct: 80,
  },
  transport: {
    enabled: true,
    crewPerFleet: 500,
    fleetsPerMk: 2,
    logisticsTypes: ['logistics_hub', 'transit_station', 'gate_station'],
    capitalStartFleets: 50,
    capitalPerModuleLevel: 1,
    capitalPerMk: 10,
    hubPerBac: 1,
    logisticsCenterAtBac: [3, 5],
  },
  relocation: {
    enabled: true,
    pctPerFleetPerDay: 3,
    days: 10,
    costPer100: 1,
    consentBase: 30,
    consentLowLoyalty: 40,
    consentHappyTarget: 30,
    consentPerHopMinus: 5,
    consentMin: 5,
    pirateLegDays: 1,
    pirateLegPctMinus: 0.5,
    dangerLegDays: 1,
    ministryAuto: true,
  },
  production: {
    enabled: true,
    crPerLevel: 1000,
    crPerHp: 2,
    crPerShield: 1,
    crPerAvg: 2,
    nmPctOfCr: 10,
    nmMin: 100,
    saleMultPct: 150,
    surplusMode: 'sell',
  },
};

export const DEFAULT_BASE_LIFE_BUILDINGS_CREWS: BaseLifeBuildingsCrewsConfig = {
  byType: {
    capital: 10,
    fortress: 2,
    shipyard: 2,
    logistics_hub: 2,
    transit_station: 2,
    mining_station: 2,
    habitat_station: 2,
  },
  defaultCrews: 1,
  crewsPerMk: {
    default: 1,
    capital: 2,
  },
};

export function cloneBuildingsCrewsConfig(
  raw?: Partial<BaseLifeBuildingsCrewsConfig> | null
): BaseLifeBuildingsCrewsConfig {
  const def = DEFAULT_BASE_LIFE_BUILDINGS_CREWS;
  return {
    byType: { ...def.byType, ...(raw?.byType ?? {}) },
    defaultCrews:
      typeof raw?.defaultCrews === 'number' && Number.isFinite(raw.defaultCrews)
        ? raw.defaultCrews
        : def.defaultCrews,
    crewsPerMk: {
      ...def.crewsPerMk,
      ...(raw?.crewsPerMk ?? {}),
    },
  };
}

export function cloneBuildingsRulesConfig(
  raw?: Partial<BaseLifeBuildingsRulesConfig> | null
): BaseLifeBuildingsRulesConfig {
  const def = DEFAULT_BASE_LIFE_BUILDING_RULES;
  const byType: Partial<Record<BaseType, BaseLifeBuildingTypeRule>> = {};
  for (const [k, v] of Object.entries(def.byType)) {
    if (v) byType[k as BaseType] = { buildTimePct: v.buildTimePct };
  }
  if (raw?.byType && typeof raw.byType === 'object') {
    for (const [k, v] of Object.entries(raw.byType)) {
      if (v && typeof v.buildTimePct === 'number' && Number.isFinite(v.buildTimePct)) {
        byType[k as BaseType] = { buildTimePct: v.buildTimePct };
      }
    }
  }
  const bacTimeMult =
    Array.isArray(raw?.bacTimeMult) && raw.bacTimeMult.length > 0
      ? raw.bacTimeMult.map((n, i) =>
          typeof n === 'number' && Number.isFinite(n)
            ? n
            : (def.bacTimeMult[i] ?? def.bacTimeMult[def.bacTimeMult.length - 1] ?? 1)
        )
      : [...def.bacTimeMult];
  return { bacTimeMult, byType };
}

export function sanitizeBuildingsRulesConfig(
  raw?: unknown
): BaseLifeBuildingsRulesConfig {
  const def = DEFAULT_BASE_LIFE_BUILDING_RULES;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneBuildingsRulesConfig(def);
  }
  const r = raw as Partial<BaseLifeBuildingsRulesConfig>;
  const rawMults = Array.isArray(r.bacTimeMult) ? r.bacTimeMult : [];
  const bacTimeMult = def.bacTimeMult.map((fb, idx) =>
    clampFloat(rawMults[idx], fb, 0.1, 100)
  );
  const rawByType =
    r.byType && typeof r.byType === 'object' && !Array.isArray(r.byType)
      ? (r.byType as Partial<Record<BaseType, unknown>>)
      : {};
  const byType: Partial<Record<BaseType, BaseLifeBuildingTypeRule>> = {};
  for (const bt of BASE_TYPES) {
    const provided = rawByType[bt];
    const defRule = def.byType[bt];
    if (provided && typeof provided === 'object' && !Array.isArray(provided)) {
      const p = provided as Partial<BaseLifeBuildingTypeRule>;
      const pct = clampFloat(p.buildTimePct, defRule?.buildTimePct ?? 0, -100, 100);
      byType[bt] = { buildTimePct: pct };
    } else if (defRule) {
      byType[bt] = { buildTimePct: defRule.buildTimePct };
    }
  }
  return { bacTimeMult, byType };
}

export function sanitizeBuildingsCrewsConfig(
  raw?: unknown
): BaseLifeBuildingsCrewsConfig {
  const def = DEFAULT_BASE_LIFE_BUILDINGS_CREWS;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneBuildingsCrewsConfig(def);
  }
  const r = raw as Partial<BaseLifeBuildingsCrewsConfig>;
  const rawByType =
    r.byType && typeof r.byType === 'object' && !Array.isArray(r.byType)
      ? (r.byType as Partial<Record<BaseType, unknown>>)
      : {};
  const byType: Partial<Record<BaseType, number>> = {};
  for (const bt of BASE_TYPES) {
    const defVal = def.byType[bt];
    const provided = rawByType[bt];
    if (provided !== undefined && provided !== null) {
      const n = typeof provided === 'number' ? provided : Number(provided);
      if (Number.isFinite(n)) {
        byType[bt] = Math.max(0, Math.round(n));
        continue;
      }
    }
    if (defVal !== undefined) {
      byType[bt] = defVal;
    }
  }

  const rawPerMk =
    r.crewsPerMk &&
    typeof r.crewsPerMk === 'object' &&
    !Array.isArray(r.crewsPerMk)
      ? (r.crewsPerMk as Record<string, unknown>)
      : {};
  const crewsPerMk: { default: number } & Partial<Record<BaseType, number>> = {
    default: clampFloat(rawPerMk.default, def.crewsPerMk.default, 0),
  };
  for (const bt of BASE_TYPES) {
    const defVal = def.crewsPerMk[bt];
    const provided = rawPerMk[bt];
    if (provided !== undefined && provided !== null) {
      const n = typeof provided === 'number' ? provided : Number(provided);
      if (Number.isFinite(n)) {
        crewsPerMk[bt] = Math.max(0, n);
        continue;
      }
    }
    if (defVal !== undefined) {
      crewsPerMk[bt] = defVal;
    }
  }

  return {
    byType,
    defaultCrews: clampInt(r.defaultCrews, def.defaultCrews, 0),
    crewsPerMk,
  };
}

export const DEFAULT_BASE_LIFE_CAPITAL_SCALE: BaseLifeCapitalScaleConfig = {
  enabled: true,
  slotMult: 10,
  slotMax: 1000,
  gearMult: 100_000,
  gearNeedMult: 10,
  campIncomePct: 10,
  buildingCapacityMult: 10_000,
  storageCap: 100_000_000_000,
  popCap: 100_000_000_000,
  mkBelowMax: 1,
};

export function sanitizeCapitalScaleConfig(
  raw?: unknown
): BaseLifeCapitalScaleConfig {
  const def = DEFAULT_BASE_LIFE_CAPITAL_SCALE;
  if (!raw || typeof raw !== 'object') {
    return { ...def };
  }
  const r = raw as Partial<BaseLifeCapitalScaleConfig>;
  const nonNeg = (val: unknown, fallback: number): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.round(n));
  };
  const nonNegFloat = (val: unknown, fallback: number): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, n);
  };
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    slotMult: nonNegFloat(r.slotMult, def.slotMult),
    slotMax: nonNeg(r.slotMax, def.slotMax),
    gearMult: nonNegFloat(r.gearMult, def.gearMult),
    gearNeedMult: nonNegFloat(r.gearNeedMult, def.gearNeedMult),
    campIncomePct: Math.min(100, nonNegFloat(r.campIncomePct, def.campIncomePct)),
    buildingCapacityMult: nonNegFloat(
      r.buildingCapacityMult,
      def.buildingCapacityMult
    ),
    storageCap: nonNeg(r.storageCap, def.storageCap),
    popCap: nonNeg(r.popCap, def.popCap),
    mkBelowMax: nonNeg(r.mkBelowMax, def.mkBelowMax),
  };
}

export const DEFAULT_BASE_LIFE_AUTO_BUILD_POLICY: BaseLifeAutoBuildPolicyConfig = {
  enabled: true,
  emergencySupply: 15,
  emergencySiegeHpPct: 50,
  emergencyReserveMonths: 1,
  emergencyCooldownDays: 5,
  overrideMinDays: 1,
};

export function sanitizeAutoBuildPolicyConfig(
  raw?: unknown
): BaseLifeAutoBuildPolicyConfig {
  const def = DEFAULT_BASE_LIFE_AUTO_BUILD_POLICY;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...def, holdDaysMigrated: true };
  }
  const r = raw as Partial<BaseLifeAutoBuildPolicyConfig>;
  const alreadyMigrated = r.holdDaysMigrated === true;
  const migratedHoldDays =
    !alreadyMigrated && r.overrideMinDays === 15
      ? 1
      : clampInt(r.overrideMinDays, def.overrideMinDays, 0);
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    emergencySupply: clampFloat(r.emergencySupply, def.emergencySupply, 0, 100),
    emergencySiegeHpPct: clampFloat(
      r.emergencySiegeHpPct,
      def.emergencySiegeHpPct,
      0,
      100
    ),
    emergencyReserveMonths: clampFloat(
      r.emergencyReserveMonths,
      def.emergencyReserveMonths,
      0
    ),
    emergencyCooldownDays: clampInt(
      r.emergencyCooldownDays,
      def.emergencyCooldownDays,
      0
    ),
    overrideMinDays: migratedHoldDays,
    holdDaysMigrated: true,
  };
}

export const DEFAULT_BASE_LIFE_AUTO_BUILD_AID_PRIORITY: BaseLifeAutoBuildAidPriorityConfig =
  {
    enabled: true,
    camp: 100,
    siegeHpPct: 50,
    supplyCritical: 10,
    housingHighPct: 90,
    supplyLow: 30,
    deathMult: 1.5,
    happinessBelow: 40,
    unemploymentPct: 15,
    basicLevel: 3,
  };

export function sanitizeAutoBuildAidPriorityConfig(
  raw?: unknown
): BaseLifeAutoBuildAidPriorityConfig {
  const def = DEFAULT_BASE_LIFE_AUTO_BUILD_AID_PRIORITY;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...def };
  }
  const r = raw as Partial<BaseLifeAutoBuildAidPriorityConfig>;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    camp: clampFloat(r.camp, def.camp, 0),
    siegeHpPct: clampFloat(r.siegeHpPct, def.siegeHpPct, 0),
    supplyCritical: clampFloat(r.supplyCritical, def.supplyCritical, 0),
    housingHighPct: clampFloat(r.housingHighPct, def.housingHighPct, 0),
    supplyLow: clampFloat(r.supplyLow, def.supplyLow, 0),
    deathMult: clampFloat(r.deathMult, def.deathMult, 0),
    happinessBelow: clampFloat(r.happinessBelow, def.happinessBelow, 0),
    unemploymentPct: clampFloat(r.unemploymentPct, def.unemploymentPct, 0),
    basicLevel: clampInt(r.basicLevel, def.basicLevel, 0),
  };
}

export const DEFAULT_BASE_LIFE_AUTO_BUILD_AID: BaseLifeAutoBuildAidConfig = {
  enabled: true,
  budgetPctPerMonth: 5,
  emergencyBudgetPctPerMonth: 5,
  peacePolicyBonusPct: 50,
  essentialLevel: 3,
  emergencyLevel: 3,
  reliefUpkeepMonths: 1,
  priority: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_AID_PRIORITY },
};

export function sanitizeAutoBuildAidConfig(
  raw?: unknown
): BaseLifeAutoBuildAidConfig {
  const def = DEFAULT_BASE_LIFE_AUTO_BUILD_AID;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...def,
      priority: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_AID_PRIORITY },
    };
  }
  const r = raw as Partial<BaseLifeAutoBuildAidConfig>;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    budgetPctPerMonth: clampFloat(
      r.budgetPctPerMonth,
      def.budgetPctPerMonth,
      0,
      100
    ),
    emergencyBudgetPctPerMonth: clampFloat(
      r.emergencyBudgetPctPerMonth,
      def.emergencyBudgetPctPerMonth,
      0,
      100
    ),
    peacePolicyBonusPct: clampFloat(
      r.peacePolicyBonusPct,
      def.peacePolicyBonusPct,
      0,
      100
    ),
    essentialLevel: clampInt(r.essentialLevel, def.essentialLevel, 0),
    emergencyLevel: clampInt(r.emergencyLevel, def.emergencyLevel, 0),
    reliefUpkeepMonths: clampFloat(
      r.reliefUpkeepMonths,
      def.reliefUpkeepMonths,
      0
    ),
    priority: sanitizeAutoBuildAidPriorityConfig(r.priority),
  };
}

export const DEFAULT_BASE_LIFE_AUTO_BUILD: BaseLifeAutoBuildConfig = {
  enabled: true,
  everyDays: 5,
  reserveUpkeepMonths: 3,
  reserveDeficitMonths: 12,
  supplyBelow: 30,
  cancelPauseDays: 30,
  priorityFrontline: [
    'ben_gear_du_phong',
    'ben_tau',
    'kho_tiep_te',
    'khu_dan_cu',
    'doanh_trai',
    'cong_phu_khong_gian',
  ],
  priorityInterior: [
    'khu_dan_cu',
    'kho_tiep_te',
    'ben_tau',
    'doanh_trai',
    'ben_gear_du_phong',
    'cong_phu_khong_gian',
  ],
  policy: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_POLICY },
  aid: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_AID },
};

function sanitizePriorityList(
  raw: unknown,
  fallback: readonly string[]
): string[] {
  if (!Array.isArray(raw)) {
    return [...fallback];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const id = entry.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function sanitizeAutoBuildConfig(
  raw?: unknown
): BaseLifeAutoBuildConfig {
  const def = DEFAULT_BASE_LIFE_AUTO_BUILD;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...def,
      priorityFrontline: [...def.priorityFrontline],
      priorityInterior: [...def.priorityInterior],
      policy: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_POLICY },
      aid: {
        ...DEFAULT_BASE_LIFE_AUTO_BUILD_AID,
        priority: { ...DEFAULT_BASE_LIFE_AUTO_BUILD_AID_PRIORITY },
      },
    };
  }
  const r = raw as Partial<BaseLifeAutoBuildConfig>;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    everyDays: clampInt(r.everyDays, def.everyDays, 1),
    reserveUpkeepMonths: clampFloat(
      r.reserveUpkeepMonths,
      def.reserveUpkeepMonths,
      0
    ),
    reserveDeficitMonths: clampFloat(
      r.reserveDeficitMonths,
      def.reserveDeficitMonths,
      0
    ),
    supplyBelow: clampFloat(r.supplyBelow, def.supplyBelow, 0),
    cancelPauseDays: clampInt(r.cancelPauseDays, def.cancelPauseDays, 0),
    priorityFrontline: sanitizePriorityList(
      r.priorityFrontline,
      def.priorityFrontline
    ),
    priorityInterior: sanitizePriorityList(
      r.priorityInterior,
      def.priorityInterior
    ),
    policy: sanitizeAutoBuildPolicyConfig(r.policy),
    aid: sanitizeAutoBuildAidConfig(r.aid),
  };
}

export function cloneBaseLifeConfig(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): BaseLifeConfig {
  return {
    switches: { ...cfg.switches },
    updateEveryDays: cfg.updateEveryDays,
    maxCatchUpDays: cfg.maxCatchUpDays,
    newsSize: cfg.newsSize,
    tiers: cfg.tiers.map((t) => ({ ...t })),
    startTierByType: { ...cfg.startTierByType },
    population: { ...cfg.population },
    security: {
      ...cfg.security,
      v2: {
        ...DEFAULT_BASE_LIFE_SECURITY_V2,
        ...(cfg.security.v2 ?? {}),
      },
      bands: cfg.security.bands.map((b) => ({ ...b })),
      jumps: { ...cfg.security.jumps },
    },
    clashes: { ...cfg.clashes },
    garrison: { ...cfg.garrison },
    chiVien: { ...cfg.chiVien },
    supply: { ...cfg.supply },
    economy: { ...cfg.economy },
    buildings: {
      ...cfg.buildings,
      catalog: cloneBaseBuildingCatalog(cfg.buildings.catalog),
      prebuiltByTier: clonePrebuiltByTier(cfg.buildings.prebuiltByTier),
      crews: cloneBuildingsCrewsConfig(cfg.buildings.crews),
      buildingRules: cloneBuildingsRulesConfig(cfg.buildings.buildingRules),
      autoBuildSkipInactive: cfg.buildings.autoBuildSkipInactive !== false,
      ...(cfg.buildings.buildingsV2Applied !== undefined
        ? { buildingsV2Applied: cfg.buildings.buildingsV2Applied }
        : {}),
      ...(cfg.buildings.buildingsCatalogV2Applied !== undefined
        ? { buildingsCatalogV2Applied: cfg.buildings.buildingsCatalogV2Applied }
        : {}),
    },
    traits: {
      ...cfg.traits,
      table: cloneBaseTraitsTable(cfg.traits.table),
    },
    capitalScale: sanitizeCapitalScaleConfig(cfg.capitalScale),
    autoBuild: sanitizeAutoBuildConfig(cfg.autoBuild),
    trade: sanitizeBaseLifeTradeConfig(cfg.trade),
    nano: sanitizeBaseLifeNanoConfig(cfg.nano),
    jobs: sanitizeBaseLifeJobsConfig(cfg.jobs),
    mood: sanitizeBaseLifeMoodConfig(cfg.mood),
    migration2: sanitizeBaseLifeMigration2Config(cfg.migration2),
    camp: sanitizeBaseLifeCampConfig(cfg.camp),
    transport: sanitizeBaseLifeTransportConfig(cfg.transport),
    relocation: sanitizeBaseLifeRelocationConfig(cfg.relocation),
    production: sanitizeBaseLifeProductionConfig(cfg.production),
  };
}

function clampInt(raw: unknown, fallback: number, min: number, max?: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  if (rounded < min) return min;
  if (max !== undefined && rounded > max) return max;
  return rounded;
}

function clampFloat(raw: unknown, fallback: number, min: number, max?: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (max !== undefined && n > max) return max;
  return n;
}

function cleanString(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : fallback;
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeTierRow(
  raw: unknown,
  def: BaseLifeTierConfig,
  tierIdx: number
): BaseLifeTierConfig {
  const r = raw && typeof raw === 'object' ? (raw as Partial<BaseLifeTierConfig>) : {};
  const legacyCap = LEGACY_TIER_POP_CAPS[tierIdx];
  const rawPopCap =
    typeof r.popCap === 'number' &&
    Number.isFinite(r.popCap) &&
    legacyCap !== undefined &&
    Math.round(r.popCap) === legacyCap
      ? def.popCap
      : clampInt(r.popCap, def.popCap, 0);
  return {
    nameVi: cleanString(r.nameVi, def.nameVi),
    nameEn: cleanString(r.nameEn, def.nameEn),
    slots: clampInt(r.slots, def.slots, 0),
    garrisonStart: clampInt(r.garrisonStart, def.garrisonStart, 0),
    garrisonCap: clampInt(r.garrisonCap, def.garrisonCap, 0),
    popCap: rawPopCap,
    incomeMultPct: clampInt(r.incomeMultPct, def.incomeMultPct, 0),
    siegeHpMultPct: clampInt(r.siegeHpMultPct, def.siegeHpMultPct, 0),
  };
}

function sanitizeTiers(raw: unknown): BaseLifeTierConfig[] {
  const defaults = DEFAULT_BASE_LIFE_CONFIG.tiers;
  if (!Array.isArray(raw)) {
    return defaults.map((t) => ({ ...t }));
  }
  return defaults.map((def, idx) => sanitizeTierRow(raw[idx], def, idx));
}

function sanitizeSecurityBand(
  raw: unknown,
  def: BaseLifeSecurityBand
): BaseLifeSecurityBand {
  const r = raw && typeof raw === 'object' ? (raw as Partial<BaseLifeSecurityBand>) : {};
  const key =
    typeof r.key === 'string' && VALID_BAND_KEYS.has(r.key as BaseLifeSecurityBandKey)
      ? (r.key as BaseLifeSecurityBandKey)
      : def.key;
  return {
    key,
    labelVi: cleanString(r.labelVi, def.labelVi),
    labelEn: cleanString(r.labelEn, def.labelEn),
    min: clampInt(r.min, def.min, 0, 100),
    colorHex: sanitizeHexColor(r.colorHex, def.colorHex),
    allyShips: clampInt(r.allyShips, def.allyShips, 0, 999999999),
    enemyShipPct: clampInt(r.enemyShipPct, def.enemyShipPct, -100, 100),
    enemyGear: clampInt(r.enemyGear, def.enemyGear, 0, 1),
  };
}

function sanitizeSecurityBands(raw: unknown): BaseLifeSecurityBand[] {
  const defaults = DEFAULT_BASE_LIFE_CONFIG.security.bands;
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaults.map((b) => ({ ...b }));
  }
  const byKey = new Map<BaseLifeSecurityBandKey, unknown>();
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const k = (item as Partial<BaseLifeSecurityBand>).key;
      if (typeof k === 'string' && VALID_BAND_KEYS.has(k as BaseLifeSecurityBandKey) && !byKey.has(k as BaseLifeSecurityBandKey)) {
        byKey.set(k as BaseLifeSecurityBandKey, item);
      }
    }
  }
  const bands = defaults.map((def, idx) => {
    const matched = byKey.get(def.key) ?? raw[idx];
    const sanitized = sanitizeSecurityBand(matched, def);
    return { ...sanitized, key: def.key };
  });
  const sorted = bands.sort((a, b) => a.min - b.min);
  const lastIdx = sorted.length - 1;
  return sorted.map((b, idx) => ({
    ...b,
    enemyGear: idx === lastIdx ? 1 : 0,
  }));
}

function mapLegacyClashBandKey(
  key: BaseLifeSecurityBandKey,
  role: 'min' | 'raid'
): BaseLifeSecurityBandKey {
  if (V2_BAND_KEYS.has(key)) return key;
  if (key === 'binh_thuong' || key === 'nguy_co_thap') return 'trung_binh';
  if (key === 'nguy_co_cao' || key === 'cang_thang_cao' || key === 'bi_de_doa') {
    return 'nguy_hiem';
  }
  return role === 'min' ? 'trung_binh' : 'nguy_hiem';
}

function sanitizeSecurityV2(raw: unknown): BaseLifeSecurityV2Config {
  const def = DEFAULT_BASE_LIFE_SECURITY_V2;
  const r =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeSecurityV2Config>)
      : {};
  return {
    baseline1Hop: clampInt(r.baseline1Hop, def.baseline1Hop, 0, 999999999),
    baseline2Hop: clampInt(r.baseline2Hop, def.baseline2Hop, 0, 999999999),
    baseline3PlusHop: clampInt(r.baseline3PlusHop, def.baseline3PlusHop, 0, 999999999),
    perStationedGear: clampInt(r.perStationedGear, def.perStationedGear, 0, 999999999),
    perPatrolSortie: clampInt(r.perPatrolSortie, def.perPatrolSortie, 0, 999999999),
    perPirateSortie: clampInt(r.perPirateSortie, def.perPirateSortie, 0, 999999999),
    perWin: clampInt(r.perWin, def.perWin, 0, 999999999),
    perRaided: clampInt(r.perRaided, def.perRaided, 0, 999999999),
    perLost: clampInt(r.perLost, def.perLost, 0, 999999999),
    perAdjacentEnemy: clampInt(r.perAdjacentEnemy, def.perAdjacentEnemy, 0, 999999999),
    perPirateUnanswered: clampInt(
      r.perPirateUnanswered,
      def.perPirateUnanswered,
      0,
      999999999
    ),
    carryPct: clampInt(r.carryPct, def.carryPct, 0, 100),
  };
}

function sanitizeBandKey(
  raw: unknown,
  fallback: BaseLifeSecurityBandKey
): BaseLifeSecurityBandKey {
  return typeof raw === 'string' && VALID_BAND_KEYS.has(raw as BaseLifeSecurityBandKey)
    ? (raw as BaseLifeSecurityBandKey)
    : fallback;
}

function sanitizeEconomy(raw: unknown): BaseLifeEconomyConfig {
  const def = DEFAULT_BASE_LIFE_CONFIG.economy;
  const r = raw && typeof raw === 'object' ? (raw as Partial<BaseLifeEconomyConfig>) : {};
  let splitBasePct = clampInt(r.splitBasePct, def.splitBasePct, 0, 100);
  let splitNationPct = clampInt(r.splitNationPct, def.splitNationPct, 0, 100);
  if (splitBasePct + splitNationPct > 100) {
    const total = splitBasePct + splitNationPct;
    splitBasePct = Math.round((splitBasePct * 100) / total);
    splitNationPct = 100 - splitBasePct;
  }
  const splitCommanderPct = Math.max(0, 100 - splitBasePct - splitNationPct);
  return {
    splitBasePct,
    splitNationPct,
    splitCommanderPct,
    subsidyCapPerMonth: clampInt(r.subsidyCapPerMonth, def.subsidyCapPerMonth, 0),
  };
}

const baseLifeConfigCache = new WeakMap<object, BaseLifeConfig>();

export function sanitizeBaseLifeConfig(raw?: unknown): BaseLifeConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  }
  const cached = getCachedConfig(baseLifeConfigCache, raw);
  if (cached) return cached;
  const obj = raw as Partial<BaseLifeConfig>;
  const def = DEFAULT_BASE_LIFE_CONFIG;

  const rawSwitches =
    obj.switches && typeof obj.switches === 'object'
      ? (obj.switches as Partial<BaseLifeSwitchesConfig>)
      : {};
  const switches: BaseLifeSwitchesConfig = {
    life:
      typeof rawSwitches.life === 'boolean'
        ? rawSwitches.life
        : def.switches.life,
    security:
      typeof rawSwitches.security === 'boolean'
        ? rawSwitches.security
        : def.switches.security,
    clashes:
      typeof rawSwitches.clashes === 'boolean'
        ? rawSwitches.clashes
        : def.switches.clashes,
    garrison:
      typeof rawSwitches.garrison === 'boolean'
        ? rawSwitches.garrison
        : def.switches.garrison,
    chiVien:
      typeof rawSwitches.chiVien === 'boolean'
        ? rawSwitches.chiVien
        : def.switches.chiVien,
    economy:
      typeof rawSwitches.economy === 'boolean'
        ? rawSwitches.economy
        : def.switches.economy,
    buildings:
      typeof rawSwitches.buildings === 'boolean'
        ? rawSwitches.buildings
        : def.switches.buildings,
    missions:
      typeof rawSwitches.missions === 'boolean'
        ? rawSwitches.missions
        : def.switches.missions,
    traits:
      typeof rawSwitches.traits === 'boolean'
        ? rawSwitches.traits
        : def.switches.traits,
  };

  const updateEveryDays: 1 | 3 = obj.updateEveryDays === 3 ? 3 : 1;
  const maxCatchUpDays = clampInt(obj.maxCatchUpDays, def.maxCatchUpDays, 0);
  const newsSize = clampInt(obj.newsSize, def.newsSize, 0);

  const rawStartTiers =
    obj.startTierByType && typeof obj.startTierByType === 'object'
      ? (obj.startTierByType as Partial<Record<BaseType, unknown>>)
      : {};
  const startTierByType = {} as Record<BaseType, number>;
  for (const bt of BASE_TYPES) {
    startTierByType[bt] = clampInt(rawStartTiers[bt], def.startTierByType[bt], 1, 5);
  }

  const rawPop =
    obj.population && typeof obj.population === 'object'
      ? (obj.population as Partial<BaseLifePopulationConfig>)
      : {};
  const rawMult =
    typeof rawPop.baseRatiosPopulationMultiple === 'number'
      ? rawPop.baseRatiosPopulationMultiple
      : Number(rawPop.baseRatiosPopulationMultiple);
  const baseRatiosPopulationMultiple =
    Number.isFinite(rawMult) && rawMult > 0
      ? Math.min(999_999_999, rawMult)
      : (def.population.baseRatiosPopulationMultiple ?? 1);
  const migrationScalesWithPop =
    typeof rawPop.migrationScalesWithPop === 'boolean'
      ? rawPop.migrationScalesWithPop
      : (def.population.migrationScalesWithPop ?? true);
  const sanitizeMonthlyRate = (
    monthlyRaw: unknown,
    legacyDailyRaw: unknown,
    fallback: number
  ): number => {
    const m = typeof monthlyRaw === 'number' ? monthlyRaw : Number(monthlyRaw);
    if (monthlyRaw !== undefined && monthlyRaw !== null && Number.isFinite(m)) {
      return clampFloat(m, fallback, 0, 100);
    }
    const d =
      typeof legacyDailyRaw === 'number' ? legacyDailyRaw : Number(legacyDailyRaw);
    if (
      legacyDailyRaw !== undefined &&
      legacyDailyRaw !== null &&
      Number.isFinite(d)
    ) {
      const converted = Math.round(d * 30 * 1e6) / 1e6;
      return clampFloat(converted, fallback, 0, 100);
    }
    return fallback;
  };
  const defSituations: BaseLifePopSituationRow[] =
    def.population.situation ?? [];
  const rawSituations = Array.isArray(rawPop.situation)
    ? (rawPop.situation as Partial<BaseLifePopSituationRow>[])
    : [];
  const situation: BaseLifePopSituationRow[] = defSituations.map((defRow) => {
    const found = rawSituations.find((r) => r && r.key === defRow.key);
    return {
      key: defRow.key as BaseLifePopSituationKey,
      labelVi: cleanString(found?.labelVi, defRow.labelVi),
      labelEn: cleanString(found?.labelEn, defRow.labelEn ?? defRow.labelVi),
      birthMult: clampFloat(found?.birthMult, defRow.birthMult, 0),
      deathMult: clampFloat(found?.deathMult, defRow.deathMult, 0),
    };
  });
  const lowSupplyBelow = clampInt(
    rawPop.lowSupplyBelow,
    def.population.lowSupplyBelow ?? 20,
    0,
    100
  );
  const population: BaseLifePopulationConfig = {
    birthPctPerMonth: sanitizeMonthlyRate(
      rawPop.birthPctPerMonth,
      rawPop.birthPctPerDay,
      def.population.birthPctPerMonth
    ),
    deathPctPerMonth: sanitizeMonthlyRate(
      rawPop.deathPctPerMonth,
      rawPop.deathPctPerDay,
      def.population.deathPctPerMonth
    ),
    migrationPctPerMonth: sanitizeMonthlyRate(
      rawPop.migrationPctPerMonth,
      rawPop.migrationPctPerDay,
      def.population.migrationPctPerMonth
    ),
    raidLossPct: clampFloat(rawPop.raidLossPct, def.population.raidLossPct, 0, 100),
    crewPerGear: clampInt(rawPop.crewPerGear, def.population.crewPerGear, 0),
    startPopPct: clampFloat(rawPop.startPopPct, def.population.startPopPct, 0, 100),
    baseRatiosPopulationMultiple,
    migrationScalesWithPop,
    lowSupplyBelow,
    situation,
  };

  const rawSec =
    obj.security && typeof obj.security === 'object'
      ? (obj.security as Partial<BaseLifeSecurityConfig>)
      : {};
  const rawJumps =
    rawSec.jumps && typeof rawSec.jumps === 'object'
      ? (rawSec.jumps as Partial<BaseLifeSecurityJumpsConfig>)
      : {};
  const alreadyMigratedBandsV2 = rawSec.bandsV2Applied === true;
  const rawBandsArr = Array.isArray(rawSec.bands) ? rawSec.bands : null;
  const isLegacyBandsInput =
    !alreadyMigratedBandsV2 &&
    rawBandsArr !== null &&
    (rawBandsArr.length !== def.security.bands.length ||
      rawBandsArr.some(
        (b) =>
          !b ||
          typeof b !== 'object' ||
          !V2_BAND_KEYS.has((b as Partial<BaseLifeSecurityBand>).key as BaseLifeSecurityBandKey)
      ));
  const sanitizedBands = isLegacyBandsInput
    ? def.security.bands.map((b) => ({ ...b }))
    : sanitizeSecurityBands(rawSec.bands);

  const security: BaseLifeSecurityConfig = {
    v2Enabled:
      typeof rawSec.v2Enabled === 'boolean'
        ? rawSec.v2Enabled
        : (def.security.v2Enabled ?? true),
    bandsV2Applied: true,
    v2: sanitizeSecurityV2(rawSec.v2),
    bands: sanitizedBands,
    enemyCapitalLabelVi: cleanString(
      rawSec.enemyCapitalLabelVi,
      def.security.enemyCapitalLabelVi
    ),
    enemyCapitalLabelEn: cleanString(
      rawSec.enemyCapitalLabelEn,
      def.security.enemyCapitalLabelEn ?? 'Extremely Dangerous'
    ),
    ourCapitalScore: clampInt(rawSec.ourCapitalScore, def.security.ourCapitalScore, 0, 100),
    perHostileNeighbour: clampInt(
      rawSec.perHostileNeighbour,
      def.security.perHostileNeighbour,
      0
    ),
    strongNeighbourMult: clampFloat(
      rawSec.strongNeighbourMult,
      def.security.strongNeighbourMult,
      0
    ),
    calmPerGarrisonGear: clampFloat(
      rawSec.calmPerGarrisonGear,
      def.security.calmPerGarrisonGear,
      0
    ),
    supplyGoodAt: clampInt(rawSec.supplyGoodAt, def.security.supplyGoodAt, 0, 100),
    supplyGoodCalm: clampFloat(rawSec.supplyGoodCalm, def.security.supplyGoodCalm, 0),
    supplyBadBelow: clampInt(rawSec.supplyBadBelow, def.security.supplyBadBelow, 0, 100),
    supplyBadStress: clampFloat(rawSec.supplyBadStress, def.security.supplyBadStress, 0),
    jumps: {
      lostBattle: clampInt(rawJumps.lostBattle, def.security.jumps.lostBattle, -100, 100),
      unansweredRaid: clampInt(
        rawJumps.unansweredRaid,
        def.security.jumps.unansweredRaid,
        -100,
        100
      ),
      wonDefend: clampInt(rawJumps.wonDefend, def.security.jumps.wonDefend, -100, 100),
      patrolWin: clampInt(rawJumps.patrolWin, def.security.jumps.patrolWin, -100, 100),
      supplyDelivered: clampInt(
        rawJumps.supplyDelivered,
        def.security.jumps.supplyDelivered,
        -100,
        100
      ),
      skirmishWon: clampInt(
        rawJumps.skirmishWon,
        def.security.jumps.skirmishWon,
        -100,
        100
      ),
      skirmishLost: clampInt(
        rawJumps.skirmishLost,
        def.security.jumps.skirmishLost,
        -100,
        100
      ),
    },
  };

  const rawClashes =
    obj.clashes && typeof obj.clashes === 'object'
      ? (obj.clashes as Partial<BaseLifeClashesConfig>)
      : {};
  const raidMin = clampInt(rawClashes.raidMin, def.clashes.raidMin, 0);
  const raidMax = Math.max(raidMin, clampInt(rawClashes.raidMax, def.clashes.raidMax, 0));
  const rawMinBandKey = sanitizeBandKey(rawClashes.minBandKey, def.clashes.minBandKey);
  const rawRaidBandKey = sanitizeBandKey(rawClashes.raidBandKey, def.clashes.raidBandKey);
  const minBandKey = alreadyMigratedBandsV2
    ? rawMinBandKey
    : isLegacyBandsInput
      ? 'trung_binh'
      : mapLegacyClashBandKey(rawMinBandKey, 'min');
  const raidBandKey = alreadyMigratedBandsV2
    ? rawRaidBandKey
    : isLegacyBandsInput
      ? 'nguy_hiem'
      : mapLegacyClashBandKey(rawRaidBandKey, 'raid');
  const clashes: BaseLifeClashesConfig = {
    minBandKey,
    clashChanceAtMaxPct: clampInt(
      rawClashes.clashChanceAtMaxPct,
      def.clashes.clashChanceAtMaxPct,
      0,
      100
    ),
    raidBandKey,
    raidRatioPct: clampInt(rawClashes.raidRatioPct, def.clashes.raidRatioPct, 0, 100),
    raidMin,
    raidMax,
    musterDays: clampInt(rawClashes.musterDays, def.clashes.musterDays, 0),
    skirmishesPerUpdate: clampInt(
      rawClashes.skirmishesPerUpdate,
      def.clashes.skirmishesPerUpdate,
      0
    ),
    skirmishSiegeShieldDmg: clampInt(
      rawClashes.skirmishSiegeShieldDmg,
      def.clashes.skirmishSiegeShieldDmg,
      0
    ),
    skirmishSiegeHpDmg: clampInt(
      rawClashes.skirmishSiegeHpDmg,
      def.clashes.skirmishSiegeHpDmg,
      0
    ),
  };

  const rawGarrison =
    obj.garrison && typeof obj.garrison === 'object'
      ? (obj.garrison as Partial<BaseLifeGarrisonConfig>)
      : {};
  const garrison: BaseLifeGarrisonConfig = {
    upkeepPerGearMonth: clampInt(
      rawGarrison.upkeepPerGearMonth,
      def.garrison.upkeepPerGearMonth,
      0
    ),
    recruitCost: clampInt(rawGarrison.recruitCost, def.garrison.recruitCost, 0),
    autoRefill:
      typeof rawGarrison.autoRefill === 'boolean'
        ? rawGarrison.autoRefill
        : def.garrison.autoRefill,
    refillEveryDays: clampInt(
      rawGarrison.refillEveryDays,
      def.garrison.refillEveryDays,
      0
    ),
    repairFee: clampInt(rawGarrison.repairFee, def.garrison.repairFee, 0),
    repairDays: clampInt(rawGarrison.repairDays, def.garrison.repairDays, 0),
    joinDefendMax: clampInt(rawGarrison.joinDefendMax, def.garrison.joinDefendMax, 0),
    supportPerBarracksLevel: clampInt(
      rawGarrison.supportPerBarracksLevel,
      def.garrison.supportPerBarracksLevel,
      0
    ),
    supportHireCost: clampInt(
      rawGarrison.supportHireCost,
      def.garrison.supportHireCost,
      0
    ),
    supportUpkeepMonth: clampInt(
      rawGarrison.supportUpkeepMonth,
      def.garrison.supportUpkeepMonth,
      0
    ),
    marchDaysPerHop: clampInt(
      rawGarrison.marchDaysPerHop,
      def.garrison.marchDaysPerHop ?? 3,
      0
    ),
  };

  const rawChiVien =
    obj.chiVien && typeof obj.chiVien === 'object'
      ? (obj.chiVien as Partial<BaseLifeChiVienConfig>)
      : {};
  const keepMinPct = clampInt(
    rawChiVien.keepMinPct,
    def.chiVien.keepMinPct,
    0,
    100
  );
  const keepMaxPct = Math.max(
    keepMinPct,
    clampInt(rawChiVien.keepMaxPct, def.chiVien.keepMaxPct, 0, 100)
  );
  const lateMinRound = clampInt(
    rawChiVien.lateMinRound,
    def.chiVien.lateMinRound,
    2
  );
  const lateMaxRound = Math.max(
    lateMinRound,
    clampInt(rawChiVien.lateMaxRound, def.chiVien.lateMaxRound, 2)
  );
  const chiVien: BaseLifeChiVienConfig = {
    sendPct: clampInt(rawChiVien.sendPct, def.chiVien.sendPct, 0, 100),
    keepPct: clampInt(rawChiVien.keepPct, def.chiVien.keepPct, 0, 100),
    keepMinPct,
    keepMaxPct,
    baseChancePct: clampInt(rawChiVien.baseChancePct, def.chiVien.baseChancePct, 0, 100),
    perExtraHopPct: clampInt(
      rawChiVien.perExtraHopPct,
      def.chiVien.perExtraHopPct,
      0,
      100
    ),
    perDangerBandPct: clampInt(
      rawChiVien.perDangerBandPct,
      def.chiVien.perDangerBandPct,
      0,
      100
    ),
    relayBonusPct: clampInt(rawChiVien.relayBonusPct, def.chiVien.relayBonusPct, 0, 100),
    capitalHops: clampInt(rawChiVien.capitalHops, def.chiVien.capitalHops, 0),
    lateChancePct: clampInt(
      rawChiVien.lateChancePct,
      def.chiVien.lateChancePct,
      0,
      100
    ),
    lateMinRound,
    lateMaxRound,
    enemyChiVien:
      typeof rawChiVien.enemyChiVien === 'boolean'
        ? rawChiVien.enemyChiVien
        : def.chiVien.enemyChiVien,
  };

  const rawSupply =
    obj.supply && typeof obj.supply === 'object'
      ? (obj.supply as Partial<BaseLifeSupplyConfig>)
      : {};
  const supply: BaseLifeSupplyConfig = {
    start: clampInt(rawSupply.start, def.supply.start, 0, 100),
    decayPerDay: clampInt(rawSupply.decayPerDay, def.supply.decayPerDay, 0),
    decayUnderAttackPerDay: clampInt(
      rawSupply.decayUnderAttackPerDay,
      def.supply.decayUnderAttackPerDay,
      0
    ),
    buyCostPer10: clampInt(rawSupply.buyCostPer10, def.supply.buyCostPer10, 0),
    deliveredAmount: clampInt(rawSupply.deliveredAmount, def.supply.deliveredAmount, 0),
    passiveLevel: clampInt(
      rawSupply.passiveLevel,
      def.supply.passiveLevel ?? 40,
      0,
      100
    ),
    passiveRefillPerDay: clampFloat(
      rawSupply.passiveRefillPerDay,
      def.supply.passiveRefillPerDay ?? 2,
      0
    ),
  };

  const economy = sanitizeEconomy(obj.economy);

  const rawBuildings =
    obj.buildings && typeof obj.buildings === 'object'
      ? (obj.buildings as Partial<BaseLifeBuildingsConfig>)
      : {};
  const catalog = sanitizeBaseBuildingCatalog(rawBuildings.catalog, {
    buildingsV2Applied: rawBuildings.buildingsV2Applied,
    buildingsCatalogV2Applied: rawBuildings.buildingsCatalogV2Applied,
  });
  const buildings: BaseLifeBuildingsConfig = {
    baseBuildDays: clampInt(rawBuildings.baseBuildDays, def.buildings.baseBuildDays, 0),
    discountFirstN: clampInt(
      rawBuildings.discountFirstN,
      def.buildings.discountFirstN,
      0
    ),
    discountPct: clampInt(rawBuildings.discountPct, def.buildings.discountPct, 0, 100),
    staffPerLevel: clampInt(rawBuildings.staffPerLevel, def.buildings.staffPerLevel, 0),
    catalog,
    prebuiltByTier: sanitizePrebuiltByTier(rawBuildings.prebuiltByTier, catalog),
    crews: sanitizeBuildingsCrewsConfig(rawBuildings.crews),
    buildingRules: sanitizeBuildingsRulesConfig(rawBuildings.buildingRules),
    autoBuildSkipInactive:
      typeof rawBuildings.autoBuildSkipInactive === 'boolean'
        ? rawBuildings.autoBuildSkipInactive
        : true,
    buildingsV2Applied: true,
    buildingsCatalogV2Applied: true,
  };

  const rawTraits =
    obj.traits && typeof obj.traits === 'object'
      ? (obj.traits as Partial<BaseLifeTraitsConfig>)
      : {};
  const traits: BaseLifeTraitsConfig = {
    maxPerBase: clampInt(rawTraits.maxPerBase, def.traits.maxPerBase, 0),
    chanceNonePct: clampInt(rawTraits.chanceNonePct, def.traits.chanceNonePct, 0, 100),
    table: sanitizeBaseTraitsTable(rawTraits.table),
  };

  return setCachedConfig(baseLifeConfigCache, raw, {
    switches,
    updateEveryDays,
    maxCatchUpDays,
    newsSize,
    tiers: sanitizeTiers(obj.tiers),
    startTierByType,
    population,
    security,
    clashes,
    garrison,
    chiVien,
    supply,
    economy,
    buildings,
    traits,
    capitalScale: sanitizeCapitalScaleConfig(obj.capitalScale),
    autoBuild: sanitizeAutoBuildConfig(obj.autoBuild),
    trade: sanitizeBaseLifeTradeConfig(obj.trade),
    nano: sanitizeBaseLifeNanoConfig(obj.nano),
    jobs: sanitizeBaseLifeJobsConfig(obj.jobs),
    mood: sanitizeBaseLifeMoodConfig(obj.mood),
    migration2: sanitizeBaseLifeMigration2Config(obj.migration2),
    camp: sanitizeBaseLifeCampConfig(obj.camp),
    transport: sanitizeBaseLifeTransportConfig(obj.transport),
    relocation: sanitizeBaseLifeRelocationConfig(obj.relocation),
    production: sanitizeBaseLifeProductionConfig(obj.production),
  });
}

export const TRADE_MAX_NUMBER = 999_999_999;

export const DEFAULT_BASE_LIFE_TRADE_CONFIG: BaseLifeTradeConfig = {
  enabled: true,
  hubTypes: ['capital', 'logistics_hub', 'trade_station'],
  maxRouteHops: 4,
  baseIncome: 800,
  perHopIncome: 200,
  feederIncome: 400,
  feederPerHop: 100,
  typeMultPct: {
    trade_station: 150,
  },
  bandMultPct: {
    rat_an_toan: 100,
    an_toan: 100,
    trung_binh: 100,
    nguy_hiem: 50,
    nguy_hiem_cao: 25,
  },
  pirateOnPathPct: 50,
  pirateWeightOnRoutePct: 150,
};

export function cloneBaseLifeTradeConfig(
  cfg: BaseLifeTradeConfig = DEFAULT_BASE_LIFE_TRADE_CONFIG
): BaseLifeTradeConfig {
  return {
    enabled: Boolean(cfg.enabled),
    hubTypes: [...cfg.hubTypes],
    maxRouteHops: cfg.maxRouteHops,
    baseIncome: cfg.baseIncome,
    perHopIncome: cfg.perHopIncome,
    feederIncome: cfg.feederIncome,
    feederPerHop: cfg.feederPerHop,
    typeMultPct: { ...cfg.typeMultPct },
    bandMultPct: { ...cfg.bandMultPct },
    pirateOnPathPct: cfg.pirateOnPathPct,
    pirateWeightOnRoutePct: cfg.pirateWeightOnRoutePct,
  };
}

export function sanitizeBaseLifeTradeConfig(
  raw?: Partial<BaseLifeTradeConfig> | null
): BaseLifeTradeConfig {
  const def = DEFAULT_BASE_LIFE_TRADE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseLifeTradeConfig(def);
  }
  const src = raw as Partial<BaseLifeTradeConfig>;
  const validTypeSet = new Set<string>(BASE_TYPES);

  let hubTypes: BaseType[];
  if (Array.isArray(src.hubTypes)) {
    const seen = new Set<BaseType>();
    hubTypes = [];
    for (const entry of src.hubTypes) {
      if (typeof entry === 'string' && validTypeSet.has(entry)) {
        const bt = entry as BaseType;
        if (!seen.has(bt)) {
          seen.add(bt);
          hubTypes.push(bt);
        }
      }
    }
  } else {
    hubTypes = [...def.hubTypes];
  }

  const typeMultPct: Partial<Record<BaseType, number>> = {};
  if (src.typeMultPct && typeof src.typeMultPct === 'object' && !Array.isArray(src.typeMultPct)) {
    for (const [k, v] of Object.entries(src.typeMultPct)) {
      if (!validTypeSet.has(k)) continue;
      typeMultPct[k as BaseType] = clampInt(v, 100, 0, TRADE_MAX_NUMBER);
    }
  } else {
    Object.assign(typeMultPct, def.typeMultPct);
  }

  const bandMultPct: Record<string, number> = { ...def.bandMultPct };
  if (src.bandMultPct && typeof src.bandMultPct === 'object' && !Array.isArray(src.bandMultPct)) {
    for (const [k, v] of Object.entries(src.bandMultPct)) {
      const key = String(k).trim();
      if (!key) continue;
      const fallback = def.bandMultPct[key] ?? 100;
      bandMultPct[key] = clampInt(v, fallback, 0, 100);
    }
  }

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    hubTypes,
    maxRouteHops: clampInt(src.maxRouteHops, def.maxRouteHops, 0, TRADE_MAX_NUMBER),
    baseIncome: clampInt(src.baseIncome, def.baseIncome, 0, TRADE_MAX_NUMBER),
    perHopIncome: clampInt(src.perHopIncome, def.perHopIncome, 0, TRADE_MAX_NUMBER),
    feederIncome: clampInt(src.feederIncome, def.feederIncome, 0, TRADE_MAX_NUMBER),
    feederPerHop: clampInt(src.feederPerHop, def.feederPerHop, 0, TRADE_MAX_NUMBER),
    typeMultPct,
    bandMultPct,
    pirateOnPathPct: clampInt(src.pirateOnPathPct, def.pirateOnPathPct, 0, 100),
    pirateWeightOnRoutePct: clampInt(
      src.pirateWeightOnRoutePct,
      def.pirateWeightOnRoutePct,
      0,
      TRADE_MAX_NUMBER
    ),
  };
}

export const NANO_MAX_STORAGE = 1_000_000_000_000;

export const DEFAULT_BASE_LIFE_NANO: BaseLifeNanoConfig = {
  enabled: true,
  nameVi: 'Vật liệu nano',
  shortVi: 'NM',
  storageBase: 200_000,
  capitalStorageBase: 100_000_000_000,
  lootPerEnemyLevelMin: 2,
  lootPerEnemyLevelMax: 5,
  crPerNm: 50,
  industryCrPerNm: 20,
  marketFeePct: 10,
  sharePctPerMonth: 10,
  shareBelowPct: 30,
};

export function cloneBaseLifeNanoConfig(
  cfg: BaseLifeNanoConfig = DEFAULT_BASE_LIFE_NANO
): BaseLifeNanoConfig {
  return { ...cfg };
}

export function sanitizeBaseLifeNanoConfig(
  raw?: Partial<BaseLifeNanoConfig> | null
): BaseLifeNanoConfig {
  const def = DEFAULT_BASE_LIFE_NANO;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseLifeNanoConfig(def);
  }
  const src = raw as Partial<BaseLifeNanoConfig>;
  const lootMin = clampFloat(src.lootPerEnemyLevelMin, def.lootPerEnemyLevelMin, 0);
  const lootMax = Math.max(
    lootMin,
    clampFloat(src.lootPerEnemyLevelMax, def.lootPerEnemyLevelMax, 0)
  );
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    nameVi: cleanString(src.nameVi, def.nameVi),
    shortVi: cleanString(src.shortVi, def.shortVi),
    storageBase: clampInt(src.storageBase, def.storageBase, 0, NANO_MAX_STORAGE),
    capitalStorageBase: clampInt(
      src.capitalStorageBase,
      def.capitalStorageBase,
      0,
      NANO_MAX_STORAGE
    ),
    lootPerEnemyLevelMin: lootMin,
    lootPerEnemyLevelMax: lootMax,
    crPerNm: clampInt(src.crPerNm, def.crPerNm, 0),
    industryCrPerNm: clampInt(src.industryCrPerNm, def.industryCrPerNm, 0),
    marketFeePct: clampFloat(src.marketFeePct, def.marketFeePct, 0, 100),
    sharePctPerMonth: clampFloat(src.sharePctPerMonth, def.sharePctPerMonth, 0, 100),
    shareBelowPct: clampFloat(src.shareBelowPct, def.shareBelowPct, 0, 100),
  };
}

export const ALL_JOB_GROUPS: readonly BuildingJobGroup[] = [
  'mining',
  'industry',
  'trade',
  'service',
  'leisure',
  'research',
  'military',
];

export const DEFAULT_BASE_LIFE_JOBS: BaseLifeJobsConfig = {
  enabled: true,
  workforcePct: 60,
  minStaffPct: 30,
  outputPer1000: {
    mining: 20,
    industry: 30,
    trade: 25,
    service: 15,
    leisure: 20,
    research: 10,
    military: 0,
  },
  nationalTaxPct: {
    mining: 10,
    industry: 10,
    trade: 10,
    service: 10,
    leisure: 10,
    research: 10,
    military: 10,
  },
  localTaxMin: 0,
  localTaxMax: 100,
  autoTaxMin: 0,
  autoTaxMax: 30,
  heavyTaxWarnPct: 50,
  autoStepPerMonth: 1,
  autoLowerBelowHappiness: 40,
  autoRaiseAboveHappiness: 70,
  fundTargetMonths: 6,
  welfare: {
    costPer1000PerMonth: 5,
    cancelPctAt100: 50,
    extraHappinessPer100Above200: 3,
    maxLevelPct: 300,
  },
  purchaseTax: {
    basePct: 5,
    nationPct: 0,
  },
  nationInterestEnabled: true,
};

export function cloneBaseLifeJobsConfig(
  cfg: BaseLifeJobsConfig = DEFAULT_BASE_LIFE_JOBS
): BaseLifeJobsConfig {
  return {
    ...cfg,
    outputPer1000: { ...cfg.outputPer1000 },
    nationalTaxPct: { ...cfg.nationalTaxPct },
    welfare: { ...cfg.welfare },
    purchaseTax: { ...cfg.purchaseTax },
  };
}

export function sanitizeBaseLifeJobsConfig(
  raw?: Partial<BaseLifeJobsConfig> | null
): BaseLifeJobsConfig {
  const def = DEFAULT_BASE_LIFE_JOBS;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseLifeJobsConfig(def);
  }
  const src = raw as Partial<BaseLifeJobsConfig>;
  const rawOut =
    src.outputPer1000 && typeof src.outputPer1000 === 'object'
      ? (src.outputPer1000 as Partial<Record<BuildingJobGroup, unknown>>)
      : {};
  const outputPer1000 = {} as Record<BuildingJobGroup, number>;
  for (const g of ALL_JOB_GROUPS) {
    outputPer1000[g] = clampFloat(rawOut[g], def.outputPer1000[g], 0, 999_999_999);
  }

  const rawNat =
    src.nationalTaxPct && typeof src.nationalTaxPct === 'object'
      ? (src.nationalTaxPct as Partial<Record<BuildingJobGroup, unknown>>)
      : {};
  const nationalTaxPct = {} as Record<BuildingJobGroup, number>;
  for (const g of ALL_JOB_GROUPS) {
    nationalTaxPct[g] = clampFloat(rawNat[g], def.nationalTaxPct[g], 0, 100);
  }

  const localTaxMin = clampFloat(src.localTaxMin, def.localTaxMin, 0, 100);
  const localTaxMax = Math.max(
    localTaxMin,
    clampFloat(src.localTaxMax, def.localTaxMax, 0, 100)
  );
  const autoTaxMin = clampFloat(src.autoTaxMin, def.autoTaxMin, 0, 100);
  const autoTaxMax = Math.max(
    autoTaxMin,
    clampFloat(src.autoTaxMax, def.autoTaxMax, 0, 100)
  );

  const rawWelfare =
    src.welfare && typeof src.welfare === 'object'
      ? (src.welfare as Partial<BaseLifeJobsWelfareConfig>)
      : {};
  const welfare: BaseLifeJobsWelfareConfig = {
    costPer1000PerMonth: clampFloat(
      rawWelfare.costPer1000PerMonth,
      def.welfare.costPer1000PerMonth,
      0,
      999_999_999
    ),
    cancelPctAt100: clampFloat(
      rawWelfare.cancelPctAt100,
      def.welfare.cancelPctAt100,
      0,
      100
    ),
    extraHappinessPer100Above200: clampFloat(
      rawWelfare.extraHappinessPer100Above200,
      def.welfare.extraHappinessPer100Above200,
      0,
      100
    ),
    maxLevelPct: clampInt(
      rawWelfare.maxLevelPct,
      def.welfare.maxLevelPct,
      0,
      999_999_999
    ),
  };

  const rawPt =
    src.purchaseTax && typeof src.purchaseTax === 'object'
      ? (src.purchaseTax as Partial<BaseLifeJobsPurchaseTaxConfig>)
      : {};
  const purchaseTax: BaseLifeJobsPurchaseTaxConfig = {
    basePct: clampFloat(rawPt.basePct, def.purchaseTax.basePct, 0, 100),
    nationPct: clampFloat(rawPt.nationPct, def.purchaseTax.nationPct, 0, 100),
  };

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    workforcePct: clampFloat(src.workforcePct, def.workforcePct, 0, 100),
    minStaffPct: clampFloat(src.minStaffPct, def.minStaffPct, 0, 100),
    outputPer1000,
    nationalTaxPct,
    localTaxMin,
    localTaxMax,
    autoTaxMin,
    autoTaxMax,
    heavyTaxWarnPct: clampFloat(src.heavyTaxWarnPct, def.heavyTaxWarnPct, 0, 100),
    autoStepPerMonth: clampFloat(src.autoStepPerMonth, def.autoStepPerMonth, 0, 100),
    autoLowerBelowHappiness: clampFloat(
      src.autoLowerBelowHappiness,
      def.autoLowerBelowHappiness,
      0,
      100
    ),
    autoRaiseAboveHappiness: clampFloat(
      src.autoRaiseAboveHappiness,
      def.autoRaiseAboveHappiness,
      0,
      100
    ),
    fundTargetMonths: clampFloat(
      src.fundTargetMonths,
      def.fundTargetMonths,
      0,
      999_999_999
    ),
    welfare,
    purchaseTax,
    nationInterestEnabled:
      typeof src.nationInterestEnabled === 'boolean'
        ? src.nationInterestEnabled
        : def.nationInterestEnabled,
  };
}

export const DEFAULT_BASE_LIFE_MOOD_CONFIG: BaseLifeMoodConfig = {
  enabled: true,
  startHappiness: 50,
  driftPerDay: 1,
  bandTerm: {
    rat_an_toan: 10,
    an_toan: 5,
    trung_binh: 0,
    nguy_hiem: -10,
    nguy_hiem_cao: -15,
  },
  underAttackTerm: -20,
  supplyPerPoint: 4,
  taxPerPoint: 1,
  unemploymentStepPct: 5,
  unemploymentStepPoints: 3,
  unrestWeight: 20,
  strikeBelow: 30,
  strikeOutputPct: 70,
  enthusiasmAbove: 70,
  enthusiasmOutputPct: 125,
  attractionPerPoint: 0.4,
  unhappyPushBelow: 40,
  unhappyPushWeight: 0.3,
  settleMonths: 12,
  settledPushMult: 0.5,
  initialSettledPct: 70,
  unrestYearlyPct: 50,
};

export function sanitizeBaseLifeMoodConfig(raw?: unknown): BaseLifeMoodConfig {
  const def = DEFAULT_BASE_LIFE_MOOD_CONFIG;
  const src =
    raw && typeof raw === 'object' ? (raw as Partial<BaseLifeMoodConfig>) : {};
  const rawBand =
    src.bandTerm && typeof src.bandTerm === 'object'
      ? (src.bandTerm as Partial<BaseLifeMoodBandTerms>)
      : {};
  const bandTerm: BaseLifeMoodBandTerms = {
    rat_an_toan: clampFloat(rawBand.rat_an_toan, def.bandTerm.rat_an_toan, -100, 100),
    an_toan: clampFloat(rawBand.an_toan, def.bandTerm.an_toan, -100, 100),
    trung_binh: clampFloat(rawBand.trung_binh, def.bandTerm.trung_binh, -100, 100),
    nguy_hiem: clampFloat(rawBand.nguy_hiem, def.bandTerm.nguy_hiem, -100, 100),
    nguy_hiem_cao: clampFloat(
      rawBand.nguy_hiem_cao,
      def.bandTerm.nguy_hiem_cao,
      -100,
      100
    ),
  };

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    startHappiness: clampFloat(src.startHappiness, def.startHappiness, 0, 100),
    driftPerDay: clampFloat(src.driftPerDay, def.driftPerDay, 0, 100),
    bandTerm,
    underAttackTerm: clampFloat(src.underAttackTerm, def.underAttackTerm, -100, 100),
    supplyPerPoint: clampFloat(src.supplyPerPoint, def.supplyPerPoint, 0.01, 100),
    taxPerPoint: clampFloat(src.taxPerPoint, def.taxPerPoint, 0, 100),
    unemploymentStepPct: clampFloat(
      src.unemploymentStepPct,
      def.unemploymentStepPct,
      0.01,
      100
    ),
    unemploymentStepPoints: clampFloat(
      src.unemploymentStepPoints,
      def.unemploymentStepPoints,
      0,
      100
    ),
    unrestWeight: clampFloat(src.unrestWeight, def.unrestWeight, 0, 100),
    strikeBelow: clampFloat(src.strikeBelow, def.strikeBelow, 0, 100),
    strikeOutputPct: clampFloat(
      src.strikeOutputPct,
      def.strikeOutputPct,
      0,
      999_999_999
    ),
    enthusiasmAbove: clampFloat(src.enthusiasmAbove, def.enthusiasmAbove, 0, 100),
    enthusiasmOutputPct: clampFloat(
      src.enthusiasmOutputPct,
      def.enthusiasmOutputPct,
      0,
      999_999_999
    ),
    attractionPerPoint: clampFloat(
      src.attractionPerPoint,
      def.attractionPerPoint,
      0,
      100
    ),
    unhappyPushBelow: clampFloat(
      src.unhappyPushBelow,
      def.unhappyPushBelow,
      0,
      100
    ),
    unhappyPushWeight: clampFloat(
      src.unhappyPushWeight,
      def.unhappyPushWeight,
      0,
      100
    ),
    settleMonths: clampInt(src.settleMonths, def.settleMonths, 1, 999_999_999),
    settledPushMult: clampFloat(src.settledPushMult, def.settledPushMult, 0, 1),
    initialSettledPct: clampFloat(
      src.initialSettledPct,
      def.initialSettledPct,
      0,
      100
    ),
    unrestYearlyPct: clampFloat(
      src.unrestYearlyPct,
      def.unrestYearlyPct,
      0,
      100
    ),
  };
}

export const DEFAULT_BASE_LIFE_MIGRATION2_CONFIG: BaseLifeMigration2Config = {
  enabled: true,
  warStayPct: 80,
  warStayHappyBonusMax: 20,
  unemploymentPullPerPoint: 1,
  jobsPushWeight: 0.3,
  capitalBonusPct: 20,
  daysPerHop: 3,
  minTravelDays: 1,
  outsideRefugeePctPerMonth: 0.3,
  outsideRefugeeHops: 2,
  policyAuto: true,
  reputationPerMonth: 1,
  reputationAttractionPct: 0.2,
  policyLoyaltyPoints: 5,
  policyLoyaltyMonths: 12,
};

export function sanitizeBaseLifeMigration2Config(
  raw?: unknown
): BaseLifeMigration2Config {
  const def = DEFAULT_BASE_LIFE_MIGRATION2_CONFIG;
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeMigration2Config>)
      : {};
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    warStayPct: clampFloat(src.warStayPct, def.warStayPct, 0, 100),
    warStayHappyBonusMax: clampFloat(
      src.warStayHappyBonusMax,
      def.warStayHappyBonusMax,
      0,
      100
    ),
    unemploymentPullPerPoint: clampFloat(
      src.unemploymentPullPerPoint,
      def.unemploymentPullPerPoint,
      0,
      100
    ),
    jobsPushWeight: clampFloat(src.jobsPushWeight, def.jobsPushWeight, 0, 100),
    capitalBonusPct: clampFloat(
      src.capitalBonusPct,
      def.capitalBonusPct,
      0,
      100
    ),
    daysPerHop: clampFloat(src.daysPerHop, def.daysPerHop, 0, 999_999_999),
    minTravelDays: clampInt(
      src.minTravelDays,
      def.minTravelDays,
      0,
      999_999_999
    ),
    outsideRefugeePctPerMonth: clampFloat(
      src.outsideRefugeePctPerMonth,
      def.outsideRefugeePctPerMonth,
      0,
      100
    ),
    outsideRefugeeHops: clampInt(
      src.outsideRefugeeHops,
      def.outsideRefugeeHops,
      0,
      999_999_999
    ),
    policyAuto:
      typeof src.policyAuto === 'boolean' ? src.policyAuto : def.policyAuto,
    reputationPerMonth: clampFloat(
      src.reputationPerMonth,
      def.reputationPerMonth,
      0,
      100
    ),
    reputationAttractionPct: clampFloat(
      src.reputationAttractionPct,
      def.reputationAttractionPct,
      0,
      100
    ),
    policyLoyaltyPoints: clampFloat(
      src.policyLoyaltyPoints,
      def.policyLoyaltyPoints,
      0,
      100
    ),
    policyLoyaltyMonths: clampInt(
      src.policyLoyaltyMonths,
      def.policyLoyaltyMonths,
      0,
      999_999_999
    ),
  };
}

export const DEFAULT_BASE_LIFE_CAMP_CONFIG: BaseLifeCampConfig = {
  enabled: true,
  feedTiers: [
    { upToPct: 10, peoplePerCr: 100 },
    { upToPct: 30, peoplePerCr: 200 },
    { upToPct: 50, peoplePerCr: 300 },
    { upToPct: 80, peoplePerCr: 500 },
    { upToPct: 100, peoplePerCr: 1000 },
  ],
  socialFund: {
    enabled: true,
    nameVi: 'Quỹ xã hội hóa',
    monthlyPoolPct: 3,
    bizDonationPct: 2,
    campShareDefaultPct: 70,
    campaignEnabled: true,
    campaignTakePct: 35,
    campaignMonths: 1,
    cooldownMonths: 3,
    refuseBelowWillingness: 0.1,
  },
  happinessPer10Pct: -1,
  supplyDecayPer10Pct: 5,
  deathRatePer10Pct: 1,
  autoUpgradeFrontlinePct: 50,
  autoUpgradeInteriorPct: 80,
};

export function sanitizeBaseLifeCampConfig(
  raw: unknown
): BaseLifeCampConfig {
  const def = DEFAULT_BASE_LIFE_CAMP_CONFIG;
  const src =
    raw && typeof raw === 'object' ? (raw as Partial<BaseLifeCampConfig>) : {};

  let feedTiers: BaseLifeCampFeedTier[] = def.feedTiers.map((t) => ({ ...t }));
  if (Array.isArray(src.feedTiers) && src.feedTiers.length > 0) {
    const cleaned: BaseLifeCampFeedTier[] = [];
    for (const item of src.feedTiers) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Partial<BaseLifeCampFeedTier>;
      const upToPct = clampFloat(t.upToPct, 0, 0, 100);
      const peoplePerCr = clampInt(t.peoplePerCr, 100, 1, 999_999_999);
      if (upToPct > 0) {
        cleaned.push({ upToPct, peoplePerCr });
      }
    }
    if (cleaned.length > 0) {
      cleaned.sort((a, b) => a.upToPct - b.upToPct);
      feedTiers = cleaned;
    }
  }

  const sfRaw =
    src.socialFund && typeof src.socialFund === 'object'
      ? (src.socialFund as Partial<BaseLifeCampConfig['socialFund']>)
      : {};

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    feedTiers,
    socialFund: {
      enabled:
        typeof sfRaw.enabled === 'boolean'
          ? sfRaw.enabled
          : def.socialFund.enabled,
      nameVi: cleanString(sfRaw.nameVi, def.socialFund.nameVi),
      monthlyPoolPct: clampFloat(
        sfRaw.monthlyPoolPct,
        def.socialFund.monthlyPoolPct,
        0,
        100
      ),
      bizDonationPct: clampFloat(
        sfRaw.bizDonationPct,
        def.socialFund.bizDonationPct,
        0,
        100
      ),
      campShareDefaultPct: clampFloat(
        sfRaw.campShareDefaultPct,
        def.socialFund.campShareDefaultPct,
        0,
        100
      ),
      campaignEnabled:
        typeof sfRaw.campaignEnabled === 'boolean'
          ? sfRaw.campaignEnabled
          : def.socialFund.campaignEnabled,
      campaignTakePct: clampFloat(
        sfRaw.campaignTakePct,
        def.socialFund.campaignTakePct,
        0,
        100
      ),
      campaignMonths: clampInt(
        sfRaw.campaignMonths,
        def.socialFund.campaignMonths,
        1,
        24
      ),
      cooldownMonths: clampInt(
        sfRaw.cooldownMonths,
        def.socialFund.cooldownMonths,
        0,
        60
      ),
      refuseBelowWillingness: clampFloat(
        sfRaw.refuseBelowWillingness,
        def.socialFund.refuseBelowWillingness,
        0,
        1
      ),
    },
    happinessPer10Pct: clampFloat(
      src.happinessPer10Pct,
      def.happinessPer10Pct,
      -100,
      100
    ),
    supplyDecayPer10Pct: clampFloat(
      src.supplyDecayPer10Pct,
      def.supplyDecayPer10Pct,
      0,
      100
    ),
    deathRatePer10Pct: clampFloat(
      src.deathRatePer10Pct,
      def.deathRatePer10Pct,
      0,
      100
    ),
    autoUpgradeFrontlinePct: clampFloat(
      src.autoUpgradeFrontlinePct,
      def.autoUpgradeFrontlinePct,
      0,
      100
    ),
    autoUpgradeInteriorPct: clampFloat(
      src.autoUpgradeInteriorPct,
      def.autoUpgradeInteriorPct,
      0,
      100
    ),
  };
}

export const DEFAULT_BASE_LIFE_TRANSPORT_CONFIG: BaseLifeTransportConfig = {
  enabled: true,
  crewPerFleet: 500,
  fleetsPerMk: 2,
  logisticsTypes: ['logistics_hub', 'transit_station', 'gate_station'],
  capitalStartFleets: 50,
  capitalPerModuleLevel: 1,
  capitalPerMk: 10,
  hubPerBac: 1,
  logisticsCenterAtBac: [3, 5],
};

export function sanitizeBaseLifeTransportConfig(
  raw: unknown
): BaseLifeTransportConfig {
  const def = DEFAULT_BASE_LIFE_TRANSPORT_CONFIG;
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeTransportConfig>)
      : {};

  let logisticsTypes: BaseType[] = [...def.logisticsTypes];
  if (Array.isArray(src.logisticsTypes)) {
    const valid = src.logisticsTypes.filter((t): t is BaseType =>
      (ALL_BASE_TYPES as readonly string[]).includes(String(t))
    );
    logisticsTypes = Array.from(new Set(valid));
  }

  let logisticsCenterAtBac: number[] = [...def.logisticsCenterAtBac];
  if (Array.isArray(src.logisticsCenterAtBac)) {
    const cleaned = src.logisticsCenterAtBac
      .map((v) => clampInt(v, 0, 1, 999_999_999))
      .filter((v) => v >= 1);
    logisticsCenterAtBac = Array.from(new Set(cleaned)).sort((a, b) => a - b);
  }

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    crewPerFleet: clampInt(src.crewPerFleet, def.crewPerFleet, 0, 999_999_999),
    fleetsPerMk: clampInt(src.fleetsPerMk, def.fleetsPerMk, 0, 999_999_999),
    logisticsTypes,
    capitalStartFleets: clampInt(
      src.capitalStartFleets,
      def.capitalStartFleets,
      0,
      999_999_999
    ),
    capitalPerModuleLevel: clampInt(
      src.capitalPerModuleLevel,
      def.capitalPerModuleLevel,
      0,
      999_999_999
    ),
    capitalPerMk: clampInt(src.capitalPerMk, def.capitalPerMk, 0, 999_999_999),
    hubPerBac: clampInt(src.hubPerBac, def.hubPerBac, 0, 999_999_999),
    logisticsCenterAtBac,
  };
}

export const DEFAULT_BASE_LIFE_RELOCATION_CONFIG: BaseLifeRelocationConfig = {
  enabled: true,
  pctPerFleetPerDay: 3,
  days: 10,
  costPer100: 1,
  consentBase: 30,
  consentLowLoyalty: 40,
  consentHappyTarget: 30,
  consentPerHopMinus: 5,
  consentMin: 5,
  pirateLegDays: 1,
  pirateLegPctMinus: 0.5,
  dangerLegDays: 1,
  ministryAuto: true,
};

export function sanitizeBaseLifeRelocationConfig(
  raw: unknown
): BaseLifeRelocationConfig {
  const def = DEFAULT_BASE_LIFE_RELOCATION_CONFIG;
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeRelocationConfig>)
      : {};

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    pctPerFleetPerDay: clampFloat(
      src.pctPerFleetPerDay,
      def.pctPerFleetPerDay,
      0,
      100
    ),
    days: clampInt(src.days, def.days, 1, 999_999_999),
    costPer100: clampFloat(src.costPer100, def.costPer100, 0, 999_999_999),
    consentBase: clampFloat(src.consentBase, def.consentBase, 0, 100),
    consentLowLoyalty: clampFloat(
      src.consentLowLoyalty,
      def.consentLowLoyalty,
      0,
      100
    ),
    consentHappyTarget: clampFloat(
      src.consentHappyTarget,
      def.consentHappyTarget,
      0,
      100
    ),
    consentPerHopMinus: clampFloat(
      src.consentPerHopMinus,
      def.consentPerHopMinus,
      0,
      100
    ),
    consentMin: clampFloat(src.consentMin, def.consentMin, 0, 100),
    pirateLegDays: clampInt(
      src.pirateLegDays,
      def.pirateLegDays,
      0,
      999_999_999
    ),
    pirateLegPctMinus: clampFloat(
      src.pirateLegPctMinus,
      def.pirateLegPctMinus,
      0,
      100
    ),
    dangerLegDays: clampInt(
      src.dangerLegDays,
      def.dangerLegDays,
      0,
      999_999_999
    ),
    ministryAuto:
      typeof src.ministryAuto === 'boolean'
        ? src.ministryAuto
        : def.ministryAuto,
  };
}

export const DEFAULT_BASE_LIFE_PRODUCTION_CONFIG: BaseLifeProductionConfig = {
  enabled: true,
  crPerLevel: 1000,
  crPerHp: 2,
  crPerShield: 1,
  crPerAvg: 2,
  nmPctOfCr: 10,
  nmMin: 100,
  saleMultPct: 150,
  surplusMode: 'sell',
};

export function sanitizeBaseLifeProductionConfig(
  raw: unknown
): BaseLifeProductionConfig {
  const def = DEFAULT_BASE_LIFE_PRODUCTION_CONFIG;
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeProductionConfig>)
      : {};
  const surplusMode: BaseProductionSurplusMode =
    src.surplusMode === 'send' ? 'send' : 'sell';

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    crPerLevel: clampInt(src.crPerLevel, def.crPerLevel, 0, 999_999_999),
    crPerHp: clampFloat(src.crPerHp, def.crPerHp, 0, 999_999_999),
    crPerShield: clampFloat(src.crPerShield, def.crPerShield, 0, 999_999_999),
    crPerAvg: clampFloat(src.crPerAvg, def.crPerAvg, 0, 999_999_999),
    nmPctOfCr: clampFloat(src.nmPctOfCr, def.nmPctOfCr, 0, 100),
    nmMin: clampInt(src.nmMin, def.nmMin, 0, 999_999_999),
    saleMultPct: clampFloat(src.saleMultPct, def.saleMultPct, 0, 999),
    surplusMode,
  };
}







