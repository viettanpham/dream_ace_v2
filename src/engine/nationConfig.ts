import { getCachedConfig, setCachedConfig } from './configCache';
import {
  cloneManagerEffectsTable,
  DEFAULT_MANAGER_EFFECTS,
} from '../data/managerEffects';
import type {
  BattleKind,
  EnemyLeaderPolicyProfile,
  FleetPosture,
  IntelFeatureKey,
  NationBaseAidConfig,
  NationBattleFundConfig,
  NationBattleFundKindShare,
  NationCentralBudgetConfig,
  NationConfig,
  NationCouncilConfig,
  NationDomain,
  NationEnemyConfig,
  NationEnemyEconomyConfig,
  NationEnemyEconomyReservePct,
  NationEnemyWeightsConfig,
  NationGearSubsidyConfig,
  NationInboxActionKey,
  NationInboxConfig,
  NationInboxKind,
  NationInitConfig,
  NationIntelFeatureRow,
  NationIntelMerchantConfig,
  NationIntelMerchantDurationConfig,
  NationIntelMerchantSummonConfig,
  NationIntelMerchantWeightsConfig,
  NationManagersConfig,
  NationPoliciesConfig,
  NationPolicyDef,
  NationPolicyEffect,
  NationRiskLevel,
  NationSwitchesConfig,
  NationWithdrawConfig,
  NationWpExchangeConfig,
  NationWpExchangeQuotaRule,
  PolicyGroup,
} from '../types/game';

const BATTLE_FUND_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
  'raid',
];

const NATION_DOMAINS: readonly NationDomain[] = [
  'military',
  'economy',
  'logistics',
  'civil',
  'intel',
];

export const INTEL_FEATURE_KEYS: readonly IntelFeatureKey[] = [
  'mgrName',
  'mgrPortrait',
  'mgrEffects',
  'mgrStats',
  'mgrOrigin',
  'mgrQuote',
  'leaderDoctrine',
  'leaderApproval',
  'bagRecovery',
  'bagFull',
  'baseSiege',
  'baseBuildings',
  'baseGarrison',
  'baseSecurity',
  'baseBuffRank',
  'baseBuffReason',
];

const INTEL_FEATURE_KEY_SET = new Set<string>(INTEL_FEATURE_KEYS);

export const DEFAULT_INTEL_FEATURES: readonly NationIntelFeatureRow[] = [
  { key: 'mgrName', minLevel: 1, enabled: true },
  { key: 'mgrPortrait', minLevel: 2, enabled: true },
  { key: 'mgrEffects', minLevel: 2, enabled: true },
  { key: 'mgrStats', minLevel: 3, enabled: true },
  { key: 'mgrOrigin', minLevel: 3, enabled: true },
  { key: 'mgrQuote', minLevel: 3, enabled: true },
  { key: 'leaderDoctrine', minLevel: 2, enabled: true },
  { key: 'leaderApproval', minLevel: 3, enabled: true },
  { key: 'bagRecovery', minLevel: 2, enabled: true },
  { key: 'bagFull', minLevel: 3, enabled: true },
  { key: 'baseSiege', minLevel: 1, enabled: true },
  { key: 'baseBuildings', minLevel: 2, enabled: true },
  { key: 'baseGarrison', minLevel: 3, enabled: true },
  { key: 'baseSecurity', minLevel: 3, enabled: true },
  { key: 'baseBuffRank', minLevel: 1, enabled: true },
  { key: 'baseBuffReason', minLevel: 2, enabled: true },
];

const DEFAULT_INTEL_FEATURE_BY_KEY = new Map<
  IntelFeatureKey,
  NationIntelFeatureRow
>(DEFAULT_INTEL_FEATURES.map((r) => [r.key, r]));

const NATION_INBOX_KINDS: readonly NationInboxKind[] = [
  'subsidy',
  'council_policy',
  'council_op',
  'council_cmdr_share',
  'cmdr_help',
  'gear_aid',
  'base_event',
  'nation_event',
  'reinforce_request',
];

const NATION_INBOX_ACTION_KEYS: readonly NationInboxActionKey[] = [
  'subsidy_over_cap',
  'evacuate_base',
  'refugee_relocation',
  'counter_offensive',
  'tax_change',
  'transfer_over_cap',
  'council_policy',
  'general_offensive',
  'abandon_base',
  'national_policy_change',
  'peace_truce',
  'spend_over_half_fund',
  'cmdr_help',
];

const VALID_RISK_LEVELS: ReadonlySet<NationRiskLevel> = new Set([
  'safe',
  'medium',
  'danger',
]);

export const DEFAULT_INTEL_MERCHANT_CONFIG: NationIntelMerchantConfig = {
  appearChancePctPerDay: 5,
  bonusPerHeldBasePct: 0.5,
  bonusCapPct: 20,
  stayDays: 30,
  pauseDays: 30,
  minStayAfterBattleDays: 5,
  itemsMin: 1,
  itemsMax: 5,
  peakChancePct: 20,
  peakExtraMin: 1,
  peakExtraMax: 3,
  weights: {
    l2: 70,
    l3: 25,
    leader: 5,
  },
  shiftPerHeldBasePts: 0.5,
  shiftCapPts: 15,
  maxHops: 3,
  durationDays: {
    l2: 10,
    l3: 10,
    leader: 30,
  },
  basePriceCr: 100000,
  basePriceWp: 1000,
  multL3: 2,
  multLeader: 3,
  summon: {
    enabled: true,
    cooldownMonths: 12,
    minItems: 3,
  },
};

export const DEFAULT_NATION_INIT_CONFIG: NationInitConfig = {
  enabled: true,
  nationCr: 10_000_000,
  nationWp: 100_000,
  baseSeedCrByTier: [100_000, 250_000, 500_000, 1_000_000, 2_000_000],
  centralBudget: {
    enabled: true,
    cr: 500_000,
    wp: 2_000,
  },
};

export const DEFAULT_NATION_CONFIG: NationConfig = {
  switches: {
    managers: true,
    hr: true,
    subsidyInbox: true,
    withdraw: true,
    policies: true,
    council: true,
    enemyLeaders: true,
    enemyManagers: true,
    battleFund: true,
    wpExchange: true,
    intelMerchant: true,
  },
  managers: {
    seatsByTier: [1, 1, 1, 1, 3],
    candidatesPerMonth: 6,
    reserveSalaryPct: 50,
    transferDays: 3,
    unpaidMonthsToLeave: 1,
    autoAssign: true,
    autoHireKeepFundPct: 20,
    needWeights: {
      military: 1,
      economy: 1,
      logistics: 1,
      civil: 1,
      intel: 1,
    },
  },
  inbox: {
    autoMaxPctOfFund: 10,
    reservePct: 20,
    deadlineDaysByKind: {
      subsidy: 3,
      council_policy: 3,
      council_op: 3,
      council_cmdr_share: 7,
      cmdr_help: 3,
      gear_aid: 3,
      base_event: 30,
      nation_event: 7,
      reinforce_request: 3,
    },
    riskByAction: {
      subsidy_over_cap: 'safe',
      evacuate_base: 'safe',
      refugee_relocation: 'safe',
      counter_offensive: 'medium',
      tax_change: 'medium',
      transfer_over_cap: 'medium',
      council_policy: 'medium',
      general_offensive: 'danger',
      abandon_base: 'danger',
      national_policy_change: 'danger',
      peace_truce: 'danger',
      spend_over_half_fund: 'danger',
      cmdr_help: 'danger',
    },
    historySize: 50,
  },
  withdraw: {
    pctPerMonth: 3,
    capPerMonth: 1000000,
  },
  ledgerSize: 50,
  policies: {
    postureSlots: 2,
    domesticSlots: 2,
    slots: 4,
    autoOffensiveAvgPct: 50,
    list: [
      // Tư thế (posture)
      {
        id: 'tong_tien_cong',
        nameVi: 'Tổng tiến công',
        nameEn: 'All-Out Offensive',
        group: 'posture',
        conflictsWith: ['phong_thu_chieu_sau', 'phat_trien_hoa_binh'],
        downsideVi: 'Tăng rank Cảnh giác x0,75; Thu nhập căn cứ -10%',
        downsideEn: 'Vigilance rank gain x0.75; Base income -10%',
        fleetPosture: 'attack',
        effects: [
          { key: 'rankMult_si_khi', value: 150 },
          { key: 'atkPctAssault', value: 5 },
          { key: 'siegeDealtPct', value: 15 },
          { key: 'commitShiftAll_assault', value: 30 },
          { key: 'commitShiftAll_defend', value: -20 },
          { key: 'commitShiftAll_patrol', value: -10 },
          { key: 'rankMult_canh_giac', value: 75 },
          { key: 'incomePct', value: -10 },
        ],
      },
      {
        id: 'phong_thu_chieu_sau',
        nameVi: 'Phòng thủ chiều sâu',
        nameEn: 'Defense in Depth',
        group: 'posture',
        conflictsWith: ['tong_tien_cong'],
        downsideVi: 'Tăng rank Sĩ khí x0,75; ATK khi công -5%',
        downsideEn: 'Morale rank gain x0.75; Assault ATK -5%',
        fleetPosture: 'defend',
        effects: [
          { key: 'rankMult_canh_giac', value: 150 },
          { key: 'rankMult_cong_su', value: 150 },
          { key: 'siegeTakenPct', value: -10 },
          { key: 'defPctOwnBases', value: 5 },
          { key: 'commitShiftAll_defend', value: 20 },
          { key: 'commitShiftAll_assault', value: -20 },
          { key: 'rankMult_si_khi', value: 75 },
          { key: 'atkPctAssault', value: -5 },
        ],
      },
      {
        id: 'canh_gioi_bien_phong',
        nameVi: 'Cảnh giới biên phòng',
        nameEn: 'Border Watch',
        group: 'posture',
        conflictsWith: [],
        downsideVi: 'Phí duy trì đồn trú +10%',
        downsideEn: 'Garrison upkeep +10%',
        fleetPosture: 'border',
        effects: [
          { key: 'rankMult_tuan_phong', value: 125 },
          { key: 'rankMult_canh_giac', value: 125 },
          { key: 'raidWarnDays', value: 1 },
          { key: 'raidChancePct', value: -10 },
          { key: 'commitShiftAll_defend', value: 10 },
          { key: 'commitShiftAll_assault', value: -10 },
          { key: 'garrisonUpkeepPct', value: 10 },
        ],
      },
      {
        id: 'phat_trien_hoa_binh',
        nameVi: 'Phát triển hòa bình',
        nameEn: 'Peaceful Development',
        group: 'posture',
        conflictsWith: ['tong_tien_cong'],
        downsideVi: 'Tăng rank Sĩ khí x0,5; ATK khi công -5%; Ngân sách huy động -30',
        downsideEn: 'Morale rank gain x0.5; Assault ATK -5%; Commit budget -30',
        fleetPosture: 'reserve',
        effects: [
          { key: 'incomePct', value: 15 },
          { key: 'buildTimePct', value: -15 },
          { key: 'popGrowthPct', value: 10 },
          { key: 'tensionRatePct', value: -20 },
          { key: 'commitBudgetDelta', value: -30 },
          { key: 'rankMult_si_khi', value: 50 },
          { key: 'atkPctAssault', value: -5 },
        ],
      },
      // Nội chính (domestic)
      {
        id: 'tong_dong_vien',
        nameVi: 'Tổng động viên',
        nameEn: 'Total Mobilization',
        group: 'domestic',
        conflictsWith: [],
        downsideVi: 'Thu nhập căn cứ -10%',
        downsideEn: 'Base income -10%',
        effects: [
          { key: 'recruitCostPct', value: -50 },
          { key: 'incomePct', value: -10 },
          { key: 'rankMult_canh_giac', value: 150 },
          { key: 'rankMult_hau_thuan', value: 150 },
          { key: 'commitBudgetDelta', value: 20 },
        ],
      },
      {
        id: 'uu_tien_kinh_te',
        nameVi: 'Ưu tiên kinh tế',
        nameEn: 'Economy First',
        group: 'domestic',
        conflictsWith: [],
        downsideVi: 'Tốc độ căng thẳng +10%; Ngân sách huy động -20',
        downsideEn: 'Tension rate +10%; Commit budget -20',
        effects: [
          { key: 'incomePct', value: 10 },
          { key: 'tensionRatePct', value: 10 },
          { key: 'rankMult_tiep_te', value: 125 },
          { key: 'commitBudgetDelta', value: -20 },
        ],
      },
      {
        id: 'tang_cuong_tuan_tra',
        nameVi: 'Tăng cường tuần tra',
        nameEn: 'Stepped-up Patrols',
        group: 'domestic',
        conflictsWith: [],
        downsideVi: 'Phí duy trì đồn trú +15%; Huy động công -20',
        downsideEn: 'Garrison upkeep +15%; Assault commit -20',
        effects: [
          { key: 'rankMult_tuan_phong', value: 150 },
          { key: 'rankMult_truy_quet', value: 150 },
          { key: 'commitShiftAll_assault', value: -20 },
          { key: 'commitShiftAll_patrol', value: 10 },
          { key: 'commitShiftAll_pirate', value: 10 },
          { key: 'securityPresencePct', value: 25 },
          { key: 'pirateUnansweredPenaltyPct', value: -50 },
          { key: 'garrisonUpkeepPct', value: 15 },
        ],
      },
      {
        id: 'mo_cua_nhap_cu',
        nameVi: 'Mở cửa nhập cư',
        nameEn: 'Open Immigration',
        group: 'domestic',
        conflictsWith: [],
        downsideVi: 'Hao tiếp tế +10%',
        downsideEn: 'Supply decay +10%',
        effects: [
          { key: 'attractionPct', value: 50 },
          { key: 'supplyDecayPct', value: 10 },
        ],
      },
      {
        id: 'an_sinh_xa_hoi',
        nameVi: 'An sinh xã hội',
        nameEn: 'Social Welfare',
        group: 'domestic',
        conflictsWith: [],
        downsideVi: 'Quỹ quốc gia chịu 50% chi phí an sinh căn cứ',
        downsideEn: 'Nation fund pays 50% of base welfare costs',
        effects: [
          { key: 'welfareNationPayPct', value: 50 },
          { key: 'welfareCancelPct', value: 100 },
        ],
      },
    ],
  },
  council: {
    proposeEveryMonths: 3,
    voteDays: 3,
    domainLikes: {
      military: [
        'tong_tien_cong',
        'phong_thu_chieu_sau',
        'tong_dong_vien',
        'tang_cuong_tuan_tra',
      ],
      economy: ['phat_trien_hoa_binh', 'uu_tien_kinh_te'],
      logistics: ['phong_thu_chieu_sau', 'tang_cuong_tuan_tra'],
      civil: ['phat_trien_hoa_binh', 'mo_cua_nhap_cu', 'an_sinh_xa_hoi'],
      intel: ['canh_gioi_bien_phong', 'tang_cuong_tuan_tra'],
    },
  },
  enemy: {
    namePool: ['Đế quốc Umbra', 'Đế quốc Karthos', 'Đế quốc Valdros'],
    voidNickname: 'The Void',
    termMonths: 12,
    maxTerms: 3,
    approvalThreshold: 50,
    weights: {
      calm: 60,
      war: 30,
      fund: 10,
    },
    fundHealthyAmount: 50000,
    doctrines: {
      'l1-varnus': [
        { key: 'raidChancePct', value: 20 },
        { key: 'pairTensionPct', value: 25 },
      ],
      'l2-seraphine': [
        { key: 'siegeShieldRegenPct', value: 15 },
        { key: 'garrisonCapPlus', value: 1 },
        { key: 'raidChancePct', value: -20 },
      ],
      'l3-morgana': [
        { key: 'incomePct', value: 15 },
        { key: 'buildTimePct', value: -10 },
        { key: 'raidChancePct', value: -10 },
      ],
      'l4-evangeline': [
        { key: 'incomePct', value: 5 },
        { key: 'defPct', value: 5 },
      ],
    },
    policyProfiles: {
      'l1-varnus': {
        specialty: ['tong_tien_cong', 'tong_dong_vien'],
        never: ['phat_trien_hoa_binh', 'phong_thu_chieu_sau', 'mo_cua_nhap_cu'],
        specialtyMultPct: 125,
      },
      'l2-seraphine': {
        specialty: ['phong_thu_chieu_sau', 'canh_gioi_bien_phong'],
        never: ['tong_tien_cong', 'mo_cua_nhap_cu'],
        specialtyMultPct: 125,
      },
      'l3-morgana': {
        specialty: ['uu_tien_kinh_te', 'phat_trien_hoa_binh'],
        never: ['tong_dong_vien', 'tong_tien_cong'],
        specialtyMultPct: 125,
      },
      'l4-evangeline': {
        specialty: ['tang_cuong_tuan_tra', 'mo_cua_nhap_cu'],
        never: [],
        specialtyMultPct: 125,
      },
    },
    economy: {
      enabled: true,
      incomeMultPct: 100,
      reservePctByDoctrine: {
        hieu_chien: 10,
        phong_thu: 25,
        kinh_te: 30,
        can_bang: 20,
      },
      refillMaxPerMonth: 0,
      supplyBuyBelow: 50,
      battleFundEnabled: true,
    },
  },
  managerEffects: cloneManagerEffectsTable(DEFAULT_MANAGER_EFFECTS),
  battleFund: {
    shareByKind: {
      assault: { crMin: 30, crMax: 30, wpMin: 30, wpMax: 30 },
      defend: { crMin: 100, crMax: 100, wpMin: 100, wpMax: 100 },
      patrol: { crMin: 10, crMax: 30, wpMin: 10, wpMax: 30 },
      mission: { crMin: 30, crMax: 70, wpMin: 30, wpMax: 70 },
      event: { crMin: 30, crMax: 80, wpMin: 30, wpMax: 80 },
      raid: { crMin: 0, crMax: 0, wpMin: 0, wpMax: 0 },
    },
    taxCrPct: 30,
    taxWpPct: 30,
    capCrPerBaseMonth: 0,
    capWpPerBaseMonth: 0,
    baseWpMonthlyMult: 10,
  },
  wpExchange: {
    rateCrPerWp: 20,
    normal: { base: 10000, perLevel: 100, perTier: 500 },
    capital: { base: 300000, perLevel: 1000, perTier: 10000 },
    totalCapRatio: 1.0,
    autoCoverDeficit: true,
  },
  baseAid: {
    maxPctOfFund: 30,
  },
  intelFeatures: DEFAULT_INTEL_FEATURES.map((r) => ({ ...r })),
  intelDefaultsV2: true,
  intelBaseBuffRowsAdded: true,
  intelMerchant: {
    ...DEFAULT_INTEL_MERCHANT_CONFIG,
    weights: { ...DEFAULT_INTEL_MERCHANT_CONFIG.weights },
    durationDays: { ...DEFAULT_INTEL_MERCHANT_CONFIG.durationDays },
    summon: { ...DEFAULT_INTEL_MERCHANT_CONFIG.summon },
  },
  init: {
    ...DEFAULT_NATION_INIT_CONFIG,
    baseSeedCrByTier: [...DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier],
    centralBudget: { ...DEFAULT_NATION_INIT_CONFIG.centralBudget },
  },
  gearSubsidy: {
    enabled: true,
    pct: 30,
    budgetPerMonth: 0,
  },
};

function cloneEffects(list: readonly NationPolicyEffect[]): NationPolicyEffect[] {
  return list.map((e) => ({ key: e.key, value: e.value }));
}

function clonePolicyList(list: readonly NationPolicyDef[]): NationPolicyDef[] {
  return list.map((p) => ({
    id: p.id,
    nameVi: p.nameVi,
    nameEn: p.nameEn,
    ...(p.group ? { group: p.group } : {}),
    ...(Array.isArray(p.conflictsWith) ? { conflictsWith: [...p.conflictsWith] } : {}),
    ...(p.downsideVi !== undefined ? { downsideVi: p.downsideVi } : {}),
    ...(p.downsideEn !== undefined ? { downsideEn: p.downsideEn } : {}),
    ...(p.fleetPosture ? { fleetPosture: p.fleetPosture } : {}),
    effects: cloneEffects(p.effects),
  }));
}

function clonePolicyProfiles(
  profiles?: Record<string, EnemyLeaderPolicyProfile>
): Record<string, EnemyLeaderPolicyProfile> {
  const src = profiles ?? DEFAULT_NATION_CONFIG.enemy.policyProfiles ?? {};
  const out: Record<string, EnemyLeaderPolicyProfile> = {};
  for (const [leaderId, prof] of Object.entries(src)) {
    out[leaderId] = {
      specialty: [...(prof.specialty ?? [])],
      never: [...(prof.never ?? [])],
      specialtyMultPct: prof.specialtyMultPct ?? 125,
    };
  }
  return out;
}

function cloneDoctrines(
  doctrines: Record<string, NationPolicyEffect[]>
): Record<string, NationPolicyEffect[]> {
  const out: Record<string, NationPolicyEffect[]> = {};
  for (const [leaderId, effects] of Object.entries(doctrines)) {
    out[leaderId] = cloneEffects(effects);
  }
  return out;
}

export function cloneNationConfig(
  cfg: NationConfig = DEFAULT_NATION_CONFIG
): NationConfig {
  const domainLikes = {} as Record<NationDomain, string[]>;
  for (const domain of NATION_DOMAINS) {
    domainLikes[domain] = [...cfg.council.domainLikes[domain]];
  }
  return {
    switches: { ...cfg.switches },
    managers: {
      ...cfg.managers,
      seatsByTier: [...cfg.managers.seatsByTier],
      needWeights: { ...cfg.managers.needWeights },
    },
    inbox: {
      ...cfg.inbox,
      deadlineDaysByKind: { ...cfg.inbox.deadlineDaysByKind },
      riskByAction: { ...cfg.inbox.riskByAction },
    },
    withdraw: { ...cfg.withdraw },
    ledgerSize: cfg.ledgerSize,
    policies: {
      postureSlots: cfg.policies.postureSlots ?? DEFAULT_NATION_CONFIG.policies.postureSlots,
      domesticSlots: cfg.policies.domesticSlots ?? DEFAULT_NATION_CONFIG.policies.domesticSlots,
      slots: cfg.policies.slots,
      autoOffensiveAvgPct:
        cfg.policies.autoOffensiveAvgPct ??
        DEFAULT_NATION_CONFIG.policies.autoOffensiveAvgPct ??
        50,
      list: clonePolicyList(cfg.policies.list),
    },
    council: {
      proposeEveryMonths: cfg.council.proposeEveryMonths,
      voteDays: cfg.council.voteDays,
      domainLikes,
    },
    enemy: {
      ...cfg.enemy,
      namePool: [...cfg.enemy.namePool],
      weights: { ...cfg.enemy.weights },
      doctrines: cloneDoctrines(cfg.enemy.doctrines),
      policyProfiles: clonePolicyProfiles(cfg.enemy.policyProfiles),
      economy: cloneEnemyEconomyConfig(cfg.enemy.economy),
    },
    managerEffects: cloneManagerEffectsTable(
      cfg.managerEffects ?? DEFAULT_MANAGER_EFFECTS
    ),
    battleFund: {
      shareByKind: {
        assault: { ...(cfg.battleFund?.shareByKind?.assault ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.assault) },
        defend: { ...(cfg.battleFund?.shareByKind?.defend ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.defend) },
        patrol: { ...(cfg.battleFund?.shareByKind?.patrol ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.patrol) },
        mission: { ...(cfg.battleFund?.shareByKind?.mission ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.mission) },
        event: { ...(cfg.battleFund?.shareByKind?.event ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.event) },
        raid: { ...(cfg.battleFund?.shareByKind?.raid ?? DEFAULT_NATION_CONFIG.battleFund.shareByKind.raid) },
      },
      taxCrPct: cfg.battleFund?.taxCrPct ?? DEFAULT_NATION_CONFIG.battleFund.taxCrPct,
      taxWpPct: cfg.battleFund?.taxWpPct ?? DEFAULT_NATION_CONFIG.battleFund.taxWpPct,
      capCrPerBaseMonth:
        cfg.battleFund?.capCrPerBaseMonth ?? DEFAULT_NATION_CONFIG.battleFund.capCrPerBaseMonth,
      capWpPerBaseMonth:
        cfg.battleFund?.capWpPerBaseMonth ?? DEFAULT_NATION_CONFIG.battleFund.capWpPerBaseMonth,
      baseWpMonthlyMult:
        cfg.battleFund?.baseWpMonthlyMult ??
        DEFAULT_NATION_CONFIG.battleFund.baseWpMonthlyMult ??
        10,
    },
    wpExchange: {
      rateCrPerWp:
        cfg.wpExchange?.rateCrPerWp ?? DEFAULT_NATION_CONFIG.wpExchange.rateCrPerWp,
      normal: {
        ...(cfg.wpExchange?.normal ?? DEFAULT_NATION_CONFIG.wpExchange.normal),
      },
      capital: {
        ...(cfg.wpExchange?.capital ?? DEFAULT_NATION_CONFIG.wpExchange.capital),
      },
      totalCapRatio:
        cfg.wpExchange?.totalCapRatio ??
        DEFAULT_NATION_CONFIG.wpExchange.totalCapRatio,
      autoCoverDeficit:
        cfg.wpExchange?.autoCoverDeficit ??
        DEFAULT_NATION_CONFIG.wpExchange.autoCoverDeficit,
    },
    baseAid: {
      maxPctOfFund:
        cfg.baseAid?.maxPctOfFund ??
        DEFAULT_NATION_CONFIG.baseAid!.maxPctOfFund,
    },
    intelFeatures: (cfg.intelFeatures ?? DEFAULT_INTEL_FEATURES).map((r) => ({
      key: r.key,
      minLevel: r.minLevel,
      enabled: r.enabled,
    })),
    intelDefaultsV2: cfg.intelDefaultsV2,
    intelBaseBuffRowsAdded: cfg.intelBaseBuffRowsAdded,
    intelMerchant: cloneIntelMerchantConfig(cfg.intelMerchant),
    init: cloneNationInitConfig(cfg.init),
    gearSubsidy: sanitizeNationGearSubsidyConfig(cfg.gearSubsidy),
  };
}

export function cloneNationInitConfig(
  cfg?: NationInitConfig | null
): NationInitConfig {
  const src = cfg ?? DEFAULT_NATION_INIT_CONFIG;
  const srcTiers = Array.isArray(src.baseSeedCrByTier)
    ? src.baseSeedCrByTier
    : DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier;
  return {
    enabled:
      typeof src.enabled === 'boolean'
        ? src.enabled
        : DEFAULT_NATION_INIT_CONFIG.enabled,
    nationCr: src.nationCr ?? DEFAULT_NATION_INIT_CONFIG.nationCr,
    nationWp: src.nationWp ?? DEFAULT_NATION_INIT_CONFIG.nationWp,
    baseSeedCrByTier: [
      srcTiers[0] ?? DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[0],
      srcTiers[1] ?? DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[1],
      srcTiers[2] ?? DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[2],
      srcTiers[3] ?? DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[3],
      srcTiers[4] ?? DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[4],
    ],
    centralBudget: {
      ...(src.centralBudget ?? DEFAULT_NATION_INIT_CONFIG.centralBudget),
    },
  };
}

export function cloneIntelMerchantConfig(
  cfg?: NationIntelMerchantConfig | null
): NationIntelMerchantConfig {
  const src = cfg ?? DEFAULT_INTEL_MERCHANT_CONFIG;
  return {
    ...src,
    weights: { ...(src.weights ?? DEFAULT_INTEL_MERCHANT_CONFIG.weights) },
    durationDays: {
      ...(src.durationDays ?? DEFAULT_INTEL_MERCHANT_CONFIG.durationDays),
    },
    summon: { ...(src.summon ?? DEFAULT_INTEL_MERCHANT_CONFIG.summon) },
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

function sanitizeEffects(
  raw: unknown,
  fallback: readonly NationPolicyEffect[]
): NationPolicyEffect[] {
  if (!Array.isArray(raw)) {
    return cloneEffects(fallback);
  }
  const out: NationPolicyEffect[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<NationPolicyEffect>;
    if (typeof row.key !== 'string' || row.key.trim().length === 0) continue;
    const val = typeof row.value === 'number' ? row.value : Number(row.value);
    out.push({
      key: row.key.trim(),
      value: Number.isFinite(val) ? val : 0,
    });
  }
  return out;
}

function sanitizeManagerEffectRows(
  raw: unknown,
  fallback: readonly NationPolicyEffect[]
): NationPolicyEffect[] {
  if (!Array.isArray(raw)) {
    return cloneEffects(fallback);
  }
  const out: NationPolicyEffect[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<NationPolicyEffect>;
    if (typeof row.key !== 'string' || row.key.trim().length === 0) continue;
    if (typeof row.value !== 'number' || !Number.isFinite(row.value)) continue;
    out.push({ key: row.key.trim(), value: row.value });
  }
  return out;
}

const VALID_POLICY_GROUPS: ReadonlySet<PolicyGroup> = new Set([
  'posture',
  'domestic',
]);

const VALID_FLEET_POSTURES: ReadonlySet<FleetPosture> = new Set([
  'attack',
  'defend',
  'border',
  'reserve',
]);

function sanitizeStringIdList(raw: unknown, fallback: readonly string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function sanitizePolicies(raw: unknown): NationPoliciesConfig {
  const def = DEFAULT_NATION_CONFIG.policies;
  const r = raw && typeof raw === 'object' ? (raw as Partial<NationPoliciesConfig>) : {};
  const postureSlots = clampInt(r.postureSlots, def.postureSlots, 0);
  const domesticSlots = clampInt(r.domesticSlots, def.domesticSlots, 0);
  const slots =
    r.slots !== undefined
      ? clampInt(r.slots, postureSlots + domesticSlots, 0)
      : postureSlots + domesticSlots;
  const autoOffensiveAvgPct = clampFloat(
    r.autoOffensiveAvgPct,
    def.autoOffensiveAvgPct ?? 50,
    0,
    100
  );
  if (!Array.isArray(r.list)) {
    return {
      postureSlots,
      domesticSlots,
      slots,
      autoOffensiveAvgPct,
      list: clonePolicyList(def.list),
    };
  }
  const defById = new Map(def.list.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const list: NationPolicyDef[] = [];
  for (let i = 0; i < r.list.length; i += 1) {
    const rawRow = r.list[i];
    if (!rawRow || typeof rawRow !== 'object') continue;
    const row = rawRow as Partial<NationPolicyDef>;
    const id = cleanString(row.id, '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const matchedDef = defById.get(id);
    const effects = sanitizeEffects(row.effects, matchedDef?.effects ?? []);
    const group: PolicyGroup =
      typeof row.group === 'string' &&
      VALID_POLICY_GROUPS.has(row.group as PolicyGroup)
        ? (row.group as PolicyGroup)
        : matchedDef?.group ?? 'domestic';
    const conflictsWith = sanitizeStringIdList(
      row.conflictsWith,
      matchedDef?.conflictsWith ?? []
    );
    const downsideVi =
      typeof row.downsideVi === 'string'
        ? row.downsideVi
        : matchedDef?.downsideVi;
    const downsideEn =
      typeof row.downsideEn === 'string'
        ? row.downsideEn
        : matchedDef?.downsideEn;
    const fleetPosture: FleetPosture | undefined =
      typeof row.fleetPosture === 'string' &&
      VALID_FLEET_POSTURES.has(row.fleetPosture as FleetPosture)
        ? (row.fleetPosture as FleetPosture)
        : matchedDef?.fleetPosture;

    list.push({
      id,
      nameVi: cleanString(row.nameVi, matchedDef?.nameVi ?? id),
      nameEn: cleanString(row.nameEn, matchedDef?.nameEn ?? id),
      group,
      conflictsWith,
      ...(downsideVi !== undefined ? { downsideVi } : {}),
      ...(downsideEn !== undefined ? { downsideEn } : {}),
      ...(fleetPosture !== undefined ? { fleetPosture } : {}),
      effects,
    });
  }
  if (r.welfarePolicyApplied !== true && !seen.has('an_sinh_xa_hoi')) {
    const defWelfare = defById.get('an_sinh_xa_hoi');
    if (defWelfare) {
      list.push({
        ...defWelfare,
        conflictsWith: [...(defWelfare.conflictsWith ?? [])],
        effects: defWelfare.effects.map((e) => ({ ...e })),
      });
    }
  }
  return {
    postureSlots,
    domesticSlots,
    slots,
    autoOffensiveAvgPct,
    welfarePolicyApplied: true,
    list,
  };
}

export const DEFAULT_NATION_ENEMY_ECONOMY: NationEnemyEconomyConfig = {
  enabled: true,
  incomeMultPct: 100,
  reservePctByDoctrine: {
    hieu_chien: 10,
    phong_thu: 25,
    kinh_te: 30,
    can_bang: 20,
  },
  refillMaxPerMonth: 0,
  supplyBuyBelow: 50,
  battleFundEnabled: true,
};

export function cloneEnemyEconomyConfig(
  cfg: NationEnemyEconomyConfig | undefined
): NationEnemyEconomyConfig {
  const src = cfg ?? DEFAULT_NATION_ENEMY_ECONOMY;
  const r = src.reservePctByDoctrine ?? DEFAULT_NATION_ENEMY_ECONOMY.reservePctByDoctrine;
  return {
    enabled: src.enabled,
    incomeMultPct: src.incomeMultPct,
    reservePctByDoctrine: {
      hieu_chien: r.hieu_chien,
      phong_thu: r.phong_thu,
      kinh_te: r.kinh_te,
      can_bang: r.can_bang,
    },
    refillMaxPerMonth: src.refillMaxPerMonth,
    supplyBuyBelow: src.supplyBuyBelow,
    battleFundEnabled: src.battleFundEnabled,
  };
}

export function sanitizeEnemyEconomyConfig(raw: unknown): NationEnemyEconomyConfig {
  const def = DEFAULT_NATION_ENEMY_ECONOMY;
  const r =
    raw && typeof raw === 'object'
      ? (raw as Partial<NationEnemyEconomyConfig>)
      : {};
  const rawRes =
    r.reservePctByDoctrine && typeof r.reservePctByDoctrine === 'object'
      ? (r.reservePctByDoctrine as Partial<NationEnemyEconomyReservePct>)
      : {};
  const reservePctByDoctrine: NationEnemyEconomyReservePct = {
    hieu_chien: clampInt(rawRes.hieu_chien, def.reservePctByDoctrine.hieu_chien, 0, 100),
    phong_thu: clampInt(rawRes.phong_thu, def.reservePctByDoctrine.phong_thu, 0, 100),
    kinh_te: clampInt(rawRes.kinh_te, def.reservePctByDoctrine.kinh_te, 0, 100),
    can_bang: clampInt(rawRes.can_bang, def.reservePctByDoctrine.can_bang, 0, 100),
  };
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    incomeMultPct: clampInt(r.incomeMultPct, def.incomeMultPct, 0),
    reservePctByDoctrine,
    refillMaxPerMonth: clampInt(r.refillMaxPerMonth, def.refillMaxPerMonth, 0),
    supplyBuyBelow: clampInt(r.supplyBuyBelow, def.supplyBuyBelow, 0, 100),
    battleFundEnabled:
      typeof r.battleFundEnabled === 'boolean'
        ? r.battleFundEnabled
        : def.battleFundEnabled,
  };
}

function sanitizeEnemyWeights(raw: unknown): NationEnemyWeightsConfig {
  const def = DEFAULT_NATION_CONFIG.enemy.weights;
  const r = raw && typeof raw === 'object' ? (raw as Partial<NationEnemyWeightsConfig>) : {};
  let calm = clampInt(r.calm, def.calm, 0, 100);
  let war = clampInt(r.war, def.war, 0, 100);
  if (calm + war > 100) {
    const total = calm + war;
    calm = Math.round((calm * 100) / total);
    war = 100 - calm;
  }
  const fund = Math.max(0, 100 - calm - war);
  return { calm, war, fund };
}

function sanitizeIntelMerchantWeights(
  raw: unknown
): NationIntelMerchantWeightsConfig {
  const def = DEFAULT_INTEL_MERCHANT_CONFIG.weights;
  const r =
    raw && typeof raw === 'object'
      ? (raw as Partial<NationIntelMerchantWeightsConfig>)
      : {};
  const rawL2 = clampFloat(r.l2, def.l2, 0);
  const rawL3 = clampFloat(r.l3, def.l3, 0);
  const rawLeader = clampFloat(r.leader, def.leader, 0);
  const total = rawL2 + rawL3 + rawLeader;
  if (total <= 0) {
    return { ...def };
  }
  let l2 = Math.round((rawL2 * 100) / total);
  let l3 = Math.round((rawL3 * 100) / total);
  if (l2 + l3 > 100) {
    const excess = l2 + l3 - 100;
    if (l2 >= l3) l2 -= excess;
    else l3 -= excess;
  }
  const leader = Math.max(0, 100 - l2 - l3);
  return { l2, l3, leader };
}

export function sanitizeIntelMerchantConfig(
  raw?: unknown
): NationIntelMerchantConfig {
  const def = DEFAULT_INTEL_MERCHANT_CONFIG;
  const r =
    raw && typeof raw === 'object'
      ? (raw as Partial<NationIntelMerchantConfig>)
      : {};
  const rawDur =
    r.durationDays && typeof r.durationDays === 'object'
      ? (r.durationDays as Partial<NationIntelMerchantDurationConfig>)
      : {};
  const rawSummon =
    r.summon && typeof r.summon === 'object'
      ? (r.summon as Partial<NationIntelMerchantSummonConfig>)
      : {};

  const itemsMin = clampInt(r.itemsMin, def.itemsMin, 0, 999_999_999);
  const itemsMax = Math.max(
    itemsMin,
    clampInt(r.itemsMax, def.itemsMax, 0, 999_999_999)
  );
  const peakExtraMin = clampInt(
    r.peakExtraMin,
    def.peakExtraMin,
    0,
    999_999_999
  );
  const peakExtraMax = Math.max(
    peakExtraMin,
    clampInt(r.peakExtraMax, def.peakExtraMax, 0, 999_999_999)
  );

  return {
    appearChancePctPerDay: clampFloat(
      r.appearChancePctPerDay,
      def.appearChancePctPerDay,
      0,
      100
    ),
    bonusPerHeldBasePct: clampFloat(
      r.bonusPerHeldBasePct,
      def.bonusPerHeldBasePct,
      0,
      100
    ),
    bonusCapPct: clampFloat(r.bonusCapPct, def.bonusCapPct, 0, 100),
    stayDays: clampInt(r.stayDays, def.stayDays, 0, 999_999_999),
    pauseDays: clampInt(r.pauseDays, def.pauseDays, 0, 999_999_999),
    minStayAfterBattleDays: clampInt(
      r.minStayAfterBattleDays,
      def.minStayAfterBattleDays,
      0,
      999_999_999
    ),
    itemsMin,
    itemsMax,
    peakChancePct: clampFloat(r.peakChancePct, def.peakChancePct, 0, 100),
    peakExtraMin,
    peakExtraMax,
    weights: sanitizeIntelMerchantWeights(r.weights),
    shiftPerHeldBasePts: clampFloat(
      r.shiftPerHeldBasePts,
      def.shiftPerHeldBasePts,
      0,
      100
    ),
    shiftCapPts: clampFloat(r.shiftCapPts, def.shiftCapPts, 0, 100),
    maxHops: clampInt(r.maxHops, def.maxHops, 0, 999_999_999),
    durationDays: {
      l2: clampInt(rawDur.l2, def.durationDays.l2, 0, 999_999_999),
      l3: clampInt(rawDur.l3, def.durationDays.l3, 0, 999_999_999),
      leader: clampInt(rawDur.leader, def.durationDays.leader, 0, 999_999_999),
    },
    basePriceCr: clampInt(r.basePriceCr, def.basePriceCr, 0, 999_999_999),
    basePriceWp: clampInt(r.basePriceWp, def.basePriceWp, 0, 999_999_999),
    multL3: clampFloat(r.multL3, def.multL3, 0, 999_999_999),
    multLeader: clampFloat(r.multLeader, def.multLeader, 0, 999_999_999),
    summon: {
      enabled:
        typeof rawSummon.enabled === 'boolean'
          ? rawSummon.enabled
          : def.summon.enabled,
      cooldownMonths: clampInt(
        rawSummon.cooldownMonths,
        def.summon.cooldownMonths,
        0,
        999_999_999
      ),
      minItems: clampInt(rawSummon.minItems, def.summon.minItems, 0, 999_999_999),
    },
  };
}

export function sanitizeNationInitConfig(raw?: unknown): NationInitConfig {
  const def = DEFAULT_NATION_INIT_CONFIG;
  const r =
    raw && typeof raw === 'object' ? (raw as Partial<NationInitConfig>) : {};
  const rawTiers = Array.isArray(r.baseSeedCrByTier) ? r.baseSeedCrByTier : [];
  const baseSeedCrByTier: [number, number, number, number, number] = [
    clampInt(rawTiers[0], def.baseSeedCrByTier[0], 0),
    clampInt(rawTiers[1], def.baseSeedCrByTier[1], 0),
    clampInt(rawTiers[2], def.baseSeedCrByTier[2], 0),
    clampInt(rawTiers[3], def.baseSeedCrByTier[3], 0),
    clampInt(rawTiers[4], def.baseSeedCrByTier[4], 0),
  ];
  const rawCentral =
    r.centralBudget && typeof r.centralBudget === 'object'
      ? (r.centralBudget as Partial<NationCentralBudgetConfig>)
      : {};
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled,
    nationCr: clampInt(r.nationCr, def.nationCr, 0),
    nationWp: clampInt(r.nationWp, def.nationWp, 0),
    baseSeedCrByTier,
    centralBudget: {
      enabled:
        typeof rawCentral.enabled === 'boolean'
          ? rawCentral.enabled
          : def.centralBudget.enabled,
      cr: clampInt(rawCentral.cr, def.centralBudget.cr, 0),
      wp: clampInt(rawCentral.wp, def.centralBudget.wp, 0),
    },
  };
}

const nationConfigCache = new WeakMap<object, NationConfig>();

export function sanitizeNationConfig(raw?: unknown): NationConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneNationConfig(DEFAULT_NATION_CONFIG);
  }
  const cached = getCachedConfig(nationConfigCache, raw);
  if (cached) return cached;
  const obj = raw as Partial<NationConfig>;
  const def = DEFAULT_NATION_CONFIG;

  const rawSwitches =
    obj.switches && typeof obj.switches === 'object'
      ? (obj.switches as Partial<NationSwitchesConfig>)
      : {};
  const switches: NationSwitchesConfig = {
    managers:
      typeof rawSwitches.managers === 'boolean'
        ? rawSwitches.managers
        : def.switches.managers,
    hr:
      typeof rawSwitches.hr === 'boolean' ? rawSwitches.hr : def.switches.hr,
    subsidyInbox:
      typeof rawSwitches.subsidyInbox === 'boolean'
        ? rawSwitches.subsidyInbox
        : def.switches.subsidyInbox,
    withdraw:
      typeof rawSwitches.withdraw === 'boolean'
        ? rawSwitches.withdraw
        : def.switches.withdraw,
    policies:
      typeof rawSwitches.policies === 'boolean'
        ? rawSwitches.policies
        : def.switches.policies,
    council:
      typeof rawSwitches.council === 'boolean'
        ? rawSwitches.council
        : def.switches.council,
    enemyLeaders:
      typeof rawSwitches.enemyLeaders === 'boolean'
        ? rawSwitches.enemyLeaders
        : def.switches.enemyLeaders,
    enemyManagers:
      typeof rawSwitches.enemyManagers === 'boolean'
        ? rawSwitches.enemyManagers
        : def.switches.enemyManagers,
    battleFund:
      typeof rawSwitches.battleFund === 'boolean'
        ? rawSwitches.battleFund
        : def.switches.battleFund,
    wpExchange:
      typeof rawSwitches.wpExchange === 'boolean'
        ? rawSwitches.wpExchange
        : def.switches.wpExchange,
    intelMerchant:
      typeof rawSwitches.intelMerchant === 'boolean'
        ? rawSwitches.intelMerchant
        : def.switches.intelMerchant,
  };

  const rawManagers =
    obj.managers && typeof obj.managers === 'object'
      ? (obj.managers as Partial<NationManagersConfig>)
      : {};
  const seatsByTier = def.managers.seatsByTier.map((defSeat, idx) =>
    Array.isArray(rawManagers.seatsByTier)
      ? clampInt(rawManagers.seatsByTier[idx], defSeat, 0)
      : defSeat
  );
  const rawNeedWeights =
    rawManagers.needWeights && typeof rawManagers.needWeights === 'object'
      ? (rawManagers.needWeights as Partial<Record<NationDomain, unknown>>)
      : {};
  const needWeights = {} as Record<NationDomain, number>;
  for (const domain of NATION_DOMAINS) {
    needWeights[domain] = clampFloat(
      rawNeedWeights[domain],
      def.managers.needWeights[domain],
      0
    );
  }
  const managers: NationManagersConfig = {
    seatsByTier,
    candidatesPerMonth: clampInt(
      rawManagers.candidatesPerMonth,
      def.managers.candidatesPerMonth,
      0
    ),
    reserveSalaryPct: clampInt(
      rawManagers.reserveSalaryPct,
      def.managers.reserveSalaryPct,
      0,
      100
    ),
    transferDays: clampInt(rawManagers.transferDays, def.managers.transferDays, 0),
    unpaidMonthsToLeave: clampInt(
      rawManagers.unpaidMonthsToLeave,
      def.managers.unpaidMonthsToLeave,
      0
    ),
    autoAssign:
      typeof rawManagers.autoAssign === 'boolean'
        ? rawManagers.autoAssign
        : def.managers.autoAssign,
    autoHireKeepFundPct: clampInt(
      rawManagers.autoHireKeepFundPct,
      def.managers.autoHireKeepFundPct,
      0,
      100
    ),
    needWeights,
  };

  const rawInbox =
    obj.inbox && typeof obj.inbox === 'object'
      ? (obj.inbox as Partial<NationInboxConfig>)
      : {};
  const rawDeadlines =
    rawInbox.deadlineDaysByKind && typeof rawInbox.deadlineDaysByKind === 'object'
      ? (rawInbox.deadlineDaysByKind as Partial<Record<NationInboxKind, unknown>>)
      : {};
  const deadlineDaysByKind = {} as Record<NationInboxKind, number>;
  for (const kind of NATION_INBOX_KINDS) {
    deadlineDaysByKind[kind] = clampInt(
      rawDeadlines[kind],
      def.inbox.deadlineDaysByKind[kind],
      0
    );
  }
  const rawRisks =
    rawInbox.riskByAction && typeof rawInbox.riskByAction === 'object'
      ? (rawInbox.riskByAction as Partial<Record<NationInboxActionKey, unknown>>)
      : {};
  const riskByAction = {} as Record<NationInboxActionKey, NationRiskLevel>;
  for (const action of NATION_INBOX_ACTION_KEYS) {
    const val = rawRisks[action];
    riskByAction[action] =
      typeof val === 'string' && VALID_RISK_LEVELS.has(val as NationRiskLevel)
        ? (val as NationRiskLevel)
        : def.inbox.riskByAction[action];
  }
  const inbox: NationInboxConfig = {
    autoMaxPctOfFund: clampInt(
      rawInbox.autoMaxPctOfFund,
      def.inbox.autoMaxPctOfFund,
      0,
      100
    ),
    reservePct: clampInt(rawInbox.reservePct, def.inbox.reservePct, 0, 100),
    deadlineDaysByKind,
    riskByAction,
    historySize: clampInt(rawInbox.historySize, def.inbox.historySize, 0),
  };

  const rawWithdraw =
    obj.withdraw && typeof obj.withdraw === 'object'
      ? (obj.withdraw as Partial<NationWithdrawConfig>)
      : {};
  const withdraw: NationWithdrawConfig = {
    pctPerMonth: clampInt(rawWithdraw.pctPerMonth, def.withdraw.pctPerMonth, 0, 100),
    capPerMonth: clampInt(rawWithdraw.capPerMonth, def.withdraw.capPerMonth, 0),
  };

  const ledgerSize = clampInt(obj.ledgerSize, def.ledgerSize, 0);
  const policies = sanitizePolicies(obj.policies);

  const rawCouncil =
    obj.council && typeof obj.council === 'object'
      ? (obj.council as Partial<NationCouncilConfig>)
      : {};
  const rawDomainLikes =
    rawCouncil.domainLikes && typeof rawCouncil.domainLikes === 'object'
      ? (rawCouncil.domainLikes as Partial<Record<NationDomain, unknown>>)
      : {};
  const domainLikes = {} as Record<NationDomain, string[]>;
  for (const domain of NATION_DOMAINS) {
    const list = rawDomainLikes[domain];
    domainLikes[domain] = Array.isArray(list)
      ? list
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim())
      : [...def.council.domainLikes[domain]];
  }
  const council: NationCouncilConfig = {
    proposeEveryMonths: clampInt(
      rawCouncil.proposeEveryMonths,
      def.council.proposeEveryMonths,
      0
    ),
    voteDays: clampInt(rawCouncil.voteDays, def.council.voteDays, 0),
    domainLikes,
  };

  const rawEnemy =
    obj.enemy && typeof obj.enemy === 'object'
      ? (obj.enemy as Partial<NationEnemyConfig>)
      : {};
  const cleanedNamePool = Array.isArray(rawEnemy.namePool)
    ? rawEnemy.namePool
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];
  const namePool =
    cleanedNamePool.length > 0 ? cleanedNamePool : [...def.enemy.namePool];

  const doctrines: Record<string, NationPolicyEffect[]> = {};
  const rawDoctrines =
    rawEnemy.doctrines && typeof rawEnemy.doctrines === 'object'
      ? (rawEnemy.doctrines as Record<string, unknown>)
      : {};
  for (const [leaderId, defEffects] of Object.entries(def.enemy.doctrines)) {
    doctrines[leaderId] = sanitizeEffects(rawDoctrines[leaderId], defEffects);
  }
  for (const [leaderId, rawEffects] of Object.entries(rawDoctrines)) {
    if (leaderId.trim().length === 0 || leaderId in doctrines) continue;
    doctrines[leaderId.trim()] = sanitizeEffects(rawEffects, []);
  }

  const policyProfiles: Record<string, EnemyLeaderPolicyProfile> = {};
  const rawProfiles =
    rawEnemy.policyProfiles && typeof rawEnemy.policyProfiles === 'object'
      ? (rawEnemy.policyProfiles as Record<string, unknown>)
      : {};
  const defProfiles = def.enemy.policyProfiles ?? {};
  const sanitizeOneProfile = (
    rawProf: unknown,
    fallback?: EnemyLeaderPolicyProfile
  ): EnemyLeaderPolicyProfile => {
    const p =
      rawProf && typeof rawProf === 'object'
        ? (rawProf as Partial<EnemyLeaderPolicyProfile>)
        : {};
    return {
      specialty: sanitizeStringIdList(p.specialty, fallback?.specialty ?? []),
      never: sanitizeStringIdList(p.never, fallback?.never ?? []),
      specialtyMultPct: clampFloat(
        p.specialtyMultPct,
        fallback?.specialtyMultPct ?? 125,
        0
      ),
    };
  };
  for (const [leaderId, defProf] of Object.entries(defProfiles)) {
    policyProfiles[leaderId] = sanitizeOneProfile(rawProfiles[leaderId], defProf);
  }
  for (const [leaderId, rawProf] of Object.entries(rawProfiles)) {
    const cleanId = leaderId.trim();
    if (!cleanId || cleanId in policyProfiles) continue;
    policyProfiles[cleanId] = sanitizeOneProfile(rawProf);
  }

  const enemy: NationEnemyConfig = {
    namePool,
    voidNickname: cleanString(rawEnemy.voidNickname, def.enemy.voidNickname),
    termMonths: clampInt(rawEnemy.termMonths, def.enemy.termMonths, 0),
    maxTerms: clampInt(rawEnemy.maxTerms, def.enemy.maxTerms, 0),
    approvalThreshold: clampInt(
      rawEnemy.approvalThreshold,
      def.enemy.approvalThreshold,
      0,
      100
    ),
    weights: sanitizeEnemyWeights(rawEnemy.weights),
    fundHealthyAmount: clampInt(
      rawEnemy.fundHealthyAmount,
      def.enemy.fundHealthyAmount,
      0
    ),
    doctrines,
    policyProfiles,
    economy: sanitizeEnemyEconomyConfig(rawEnemy.economy),
  };

  const rawManagerEffects =
    obj.managerEffects && typeof obj.managerEffects === 'object'
      ? (obj.managerEffects as Record<string, unknown>)
      : {};
  const managerEffects: Record<string, NationPolicyEffect[]> = {};
  for (const [code, defRows] of Object.entries(DEFAULT_MANAGER_EFFECTS)) {
    managerEffects[code] = sanitizeManagerEffectRows(
      rawManagerEffects[code],
      defRows
    );
  }
  for (const [code, rawRows] of Object.entries(rawManagerEffects)) {
    const cleanCode = code.trim();
    if (!cleanCode || cleanCode in managerEffects) continue;
    managerEffects[cleanCode] = sanitizeManagerEffectRows(rawRows, []);
  }

  const rawBattleFund =
    obj.battleFund && typeof obj.battleFund === 'object'
      ? (obj.battleFund as Partial<NationBattleFundConfig>)
      : {};
  const rawShareByKind =
    rawBattleFund.shareByKind && typeof rawBattleFund.shareByKind === 'object'
      ? (rawBattleFund.shareByKind as Partial<
          Record<BattleKind, Partial<NationBattleFundKindShare>>
        >)
      : {};
  const shareByKind = {} as Record<BattleKind, NationBattleFundKindShare>;
  for (const kind of BATTLE_FUND_KINDS) {
    const row =
      rawShareByKind[kind] && typeof rawShareByKind[kind] === 'object'
        ? rawShareByKind[kind]!
        : {};
    const defRow = def.battleFund.shareByKind[kind];
    let crMin = clampInt(row.crMin, defRow.crMin, 0, 100);
    let crMax = clampInt(row.crMax, defRow.crMax, 0, 100);
    if (crMin > crMax) [crMin, crMax] = [crMax, crMin];
    let wpMin = clampInt(row.wpMin, defRow.wpMin, 0, 100);
    let wpMax = clampInt(row.wpMax, defRow.wpMax, 0, 100);
    if (wpMin > wpMax) [wpMin, wpMax] = [wpMax, wpMin];
    shareByKind[kind] = { crMin, crMax, wpMin, wpMax };
  }
  const battleFund: NationBattleFundConfig = {
    shareByKind,
    taxCrPct: clampInt(rawBattleFund.taxCrPct, def.battleFund.taxCrPct, 0, 100),
    taxWpPct: clampInt(rawBattleFund.taxWpPct, def.battleFund.taxWpPct, 0, 100),
    capCrPerBaseMonth: clampInt(
      rawBattleFund.capCrPerBaseMonth,
      def.battleFund.capCrPerBaseMonth,
      0
    ),
    capWpPerBaseMonth: clampInt(
      rawBattleFund.capWpPerBaseMonth,
      def.battleFund.capWpPerBaseMonth,
      0
    ),
    baseWpMonthlyMult: clampFloat(
      rawBattleFund.baseWpMonthlyMult,
      def.battleFund.baseWpMonthlyMult ?? 10,
      0
    ),
  };

  const rawWpExchange =
    obj.wpExchange && typeof obj.wpExchange === 'object'
      ? (obj.wpExchange as Partial<NationWpExchangeConfig>)
      : {};
  const sanitizeQuotaRule = (
    rawRule: unknown,
    defRule: NationWpExchangeQuotaRule
  ): NationWpExchangeQuotaRule => {
    const r =
      rawRule && typeof rawRule === 'object'
        ? (rawRule as Partial<NationWpExchangeQuotaRule>)
        : {};
    return {
      base: clampInt(r.base, defRule.base, 0),
      perLevel: clampInt(r.perLevel, defRule.perLevel, 0),
      perTier: clampInt(r.perTier, defRule.perTier, 0),
    };
  };
  const wpExchange: NationWpExchangeConfig = {
    rateCrPerWp: clampInt(
      rawWpExchange.rateCrPerWp,
      def.wpExchange.rateCrPerWp,
      0
    ),
    normal: sanitizeQuotaRule(rawWpExchange.normal, def.wpExchange.normal),
    capital: sanitizeQuotaRule(rawWpExchange.capital, def.wpExchange.capital),
    totalCapRatio: clampFloat(
      rawWpExchange.totalCapRatio,
      def.wpExchange.totalCapRatio,
      0
    ),
    autoCoverDeficit:
      typeof rawWpExchange.autoCoverDeficit === 'boolean'
        ? rawWpExchange.autoCoverDeficit
        : def.wpExchange.autoCoverDeficit,
  };

  const rawBaseAid =
    obj.baseAid && typeof obj.baseAid === 'object'
      ? (obj.baseAid as Partial<NationBaseAidConfig>)
      : {};
  const defBaseAid = def.baseAid ?? { maxPctOfFund: 30 };
  const baseAid: NationBaseAidConfig = {
    maxPctOfFund: clampInt(rawBaseAid.maxPctOfFund, defBaseAid.maxPctOfFund, 0, 100),
  };

  const hadIntelDefaultsV2 = obj.intelDefaultsV2 === true;
  let intelFeatures: NationIntelFeatureRow[];
  if (!Array.isArray(obj.intelFeatures)) {
    intelFeatures = DEFAULT_INTEL_FEATURES.map((r) => ({ ...r }));
  } else {
    const seenKeys = new Set<IntelFeatureKey>();
    intelFeatures = [];
    for (const rawRow of obj.intelFeatures) {
      if (!rawRow || typeof rawRow !== 'object') continue;
      const r = rawRow as Partial<NationIntelFeatureRow>;
      if (typeof r.key !== 'string' || !INTEL_FEATURE_KEY_SET.has(r.key)) {
        continue;
      }
      const key = r.key as IntelFeatureKey;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const defRow = DEFAULT_INTEL_FEATURE_BY_KEY.get(key)!;
      let minLevel = clampInt(r.minLevel, defRow.minLevel, 1, 3) as 1 | 2 | 3;
      if (!hadIntelDefaultsV2) {
        if (key === 'baseSiege' && minLevel === 3) minLevel = 1;
        else if (key === 'baseBuildings' && minLevel === 3) minLevel = 2;
        else if (key === 'baseGarrison' && minLevel === 2) minLevel = 3;
      }
      const enabled = typeof r.enabled === 'boolean' ? r.enabled : defRow.enabled;
      intelFeatures.push({ key, minLevel, enabled });
    }
    if (obj.intelBaseBuffRowsAdded !== true) {
      for (const k of ['baseBuffRank', 'baseBuffReason'] as const) {
        if (!seenKeys.has(k)) {
          const defRow = DEFAULT_INTEL_FEATURE_BY_KEY.get(k)!;
          intelFeatures.push({ ...defRow });
          seenKeys.add(k);
        }
      }
    }
  }

  return setCachedConfig(nationConfigCache, raw, {
    switches,
    managers,
    inbox,
    withdraw,
    ledgerSize,
    policies,
    council,
    enemy,
    managerEffects,
    battleFund,
    wpExchange,
    baseAid,
    intelFeatures,
    intelDefaultsV2: true,
    intelBaseBuffRowsAdded: true,
    intelMerchant: sanitizeIntelMerchantConfig(obj.intelMerchant),
    init: sanitizeNationInitConfig(obj.init),
    gearSubsidy: sanitizeNationGearSubsidyConfig(obj.gearSubsidy),
  });
}

export const DEFAULT_NATION_GEAR_SUBSIDY_CONFIG: NationGearSubsidyConfig = {
  enabled: true,
  pct: 30,
  budgetPerMonth: 0,
};

export function sanitizeNationGearSubsidyConfig(
  raw?: unknown
): NationGearSubsidyConfig {
  const def = DEFAULT_NATION_GEAR_SUBSIDY_CONFIG;
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<NationGearSubsidyConfig>)
      : {};
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    pct: clampFloat(src.pct, def.pct, 0, 100),
    budgetPerMonth: clampInt(
      src.budgetPerMonth,
      def.budgetPerMonth,
      0,
      999_999_999
    ),
  };
}

