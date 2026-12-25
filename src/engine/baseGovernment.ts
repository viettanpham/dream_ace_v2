import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseGovEmergencyReason,
  BaseGovManualPolicyId,
  BaseGovPolicyChangeReason,
  BaseGovPolicyId,
  BaseGovPolicySource,
  BaseLifeAutoBuildAidConfig,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGovManualOverride,
  BaseLifeGovState,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BaseTypesConfig,
  EnemyFundLedgerEntry,
  FactionGovAidMonthState,
  GovMonthlyReportEntry,
  NationBuffsConfig,
  NationConfig,
  NationLedgerKind,
  PilotAccount,
  PilotGovAidState,
  SectorDefinition,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';
import { getBaseAdmiralMods } from './admirals';
import {
  canBuild,
  getBaseBuildCrews,
  isBuildingAllEffectsInactive,
  startBaseBuild,
} from './baseBuildingsEngine';
import {
  computeBaseLifeMonthlyCredits,
  computeBaseMonthlyUpkeep,
} from './baseEconomy';
import {
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildConfig,
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import {
  getBaseLevel,
  getBaseMk,
  getExpansionBuildingLevel,
} from './baseTypes';
import { isFrontlineForFaction } from './frontline';
import { DEFAULT_NATION_CONFIG } from './nationConfig';
import { appendNationLedger } from './nationInbox';
import { getActivePolicyEntriesForSide } from './nationPolicies';

export const EMERGENCY_BUILDING_IDS: readonly string[] = [
  'kho_tiep_te',
  'ben_tau',
  'ben_gear_du_phong',
];

const EMERGENCY_BUILDING_ID_SET = new Set<string>(EMERGENCY_BUILDING_IDS);

export interface BaseGovernmentContext {
  nationCfg?: Partial<NationConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  worldTimeCfg?: Partial<WorldTimeConfig> | null;
}

export interface EffectivePolicyResult {
  policy: BaseGovPolicyId;
  source: BaseGovPolicySource;
  emergencyReason: BaseGovEmergencyReason | null;
  manualActive: boolean;
  autoBuildOff: boolean;
}

export interface PickNextBuildResult {
  action: 'build' | 'wait_money' | 'none';
  buildingId?: string;
  level?: number;
  cost?: number;
  days?: number;
  mustSave?: boolean;
}

export interface StartedGovBuildItem {
  buildingId: string;
  nameVi: string;
  nameEn: string;
  level: number;
  cost: number;
}

export interface RunBaseGovernmentResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  startedBySector: Record<string, StartedGovBuildItem[]>;
}

export type GovernmentWaitReason = 'money' | 'crews' | 'nothing' | 'off' | null;

export interface GovernmentStatus {
  on: boolean;
  crewsTotal: number;
  crewsBusy: number;
  reserve: number;
  next: { buildingId: string; level: number; cost: number } | null;
  waitReason: GovernmentWaitReason;
  policy: BaseGovPolicyId;
  source: BaseGovPolicySource;
  manualPolicy: BaseGovManualPolicyId | null;
  manualUntilDay: number | null;
  emergencyReason: BaseGovEmergencyReason | null;
  policyChangedBy: 'commander' | 'government';
  policyChangedReason?: BaseGovPolicyChangeReason;
}

export interface BaseGovLine {
  policy: BaseGovPolicyId;
  source: BaseGovPolicySource;
  building: number;
  waitReason: GovernmentWaitReason;
  fund: number;
  spent: number;
  aid: number;
  aidAsk: number;
  short: number;
  nextName: string | null;
}

/**
 * Computes when a commander manual override expires using `holdDays` semantics:
 * `untilDay = day + holdDays` (no month-start rounding).
 */
export function computeManualOverrideUntilDay(
  day: number,
  _daysPerMonth = 30,
  holdDays = 1
): number {
  const safeDay = Math.max(0, Math.floor(day));
  const safeHold =
    typeof holdDays === 'number' &&
    Number.isFinite(holdDays) &&
    holdDays >= 0
      ? Math.floor(holdDays)
      : 1;
  return safeDay + safeHold;
}

/**
 * Normalizes a priority list against the active building catalog:
 * - Unknown IDs are ignored.
 * - `mo_rong` is excluded (handled separately in its MK-raising & last-choice slots).
 * - Catalog IDs missing from the list are appended at the end in catalog order.
 */
export function resolveAutoBuildPriorityList(
  rawList: readonly string[],
  catalog: readonly BaseLifeBuildingDef[]
): string[] {
  const catalogIds = new Set(catalog.map((b) => b.id));
  const seen = new Set<string>();
  const out: string[] = [];

  for (const id of rawList) {
    if (id === 'mo_rong' || seen.has(id) || !catalogIds.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const def of catalog) {
    if (def.id === 'mo_rong' || seen.has(def.id)) continue;
    seen.add(def.id);
    out.push(def.id);
  }
  return out;
}

function wouldMoRongRaiseMk(
  life: BaseLifeState,
  baseType: BaseType
): boolean {
  const currentMk = getBaseMk(life, baseType);
  const existing = life.buildings.find((b) => b.id === 'mo_rong');
  const nextBuildings: BaseLifeBuildingState[] = existing
    ? life.buildings.map((b) =>
        b.id === 'mo_rong' ? { ...b, level: b.level + 1, doneDay: null } : b
      )
    : [...life.buildings, { id: 'mo_rong', level: 1, doneDay: null }];
  const nextMk = getBaseMk({ ...life, buildings: nextBuildings }, baseType);
  return nextMk > currentMk;
}

/**
 * ITEM 2 (1b): Reserve CR a base government must keep in `life.fund` after starting a build:
 * `reserveUpkeepMonths * upkeep + reserveDeficitMonths * max(0, upkeep - baseCrShare)`
 * where `baseCrShare = computeBaseLifeMonthlyCredits * splitBasePct / 100`.
 */
export function getBuildReserve(
  life: BaseLifeState,
  sector: SectorDefinition,
  state: BaseRuntimeState,
  rawCfg?: Partial<BaseLifeConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const upkeep = computeBaseMonthlyUpkeep(life, cfg);
  const faction: 'allied' | 'hostile' =
    state.faction === 'hostile' ? 'hostile' : 'allied';
  const monthlyCr = computeBaseLifeMonthlyCredits(
    sector,
    { ...state, life },
    cfg,
    faction
  );
  const baseCrShare = (monthlyCr * Math.max(0, cfg.economy.splitBasePct)) / 100;
  const deficit = Math.max(0, upkeep - baseCrShare);
  return Math.max(
    0,
    Math.round(
      ab.reserveUpkeepMonths * upkeep + ab.reserveDeficitMonths * deficit
    )
  );
}

function getEmergencyReserve(
  life: BaseLifeState,
  cfg: BaseLifeConfig
): number {
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  const upkeep = computeBaseMonthlyUpkeep(life, cfg);
  return Math.max(0, Math.round(policyCfg.emergencyReserveMonths * upkeep));
}

function getLiveEmergencyReason(
  sector: SectorDefinition,
  state: BaseRuntimeState,
  cfg: BaseLifeConfig,
  ctx?: BaseGovernmentContext
): BaseGovEmergencyReason | null {
  const life = state.life;
  if (!life) return null;
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  if (state.underAttack) {
    return 'attack';
  }
  const siege = getBaseSiege(
    state,
    sector.baseType,
    ctx?.baseSiegeCfg,
    cfg,
    ctx?.baseTypesCfg,
    sector.baseTypeVariant
  );
  const { hpPct } = getSiegePct(siege);
  if (hpPct < policyCfg.emergencySiegeHpPct) {
    return 'siege_hp';
  }
  if (life.supply < policyCfg.emergencySupply) {
    return 'supply';
  }
  return null;
}

function isPhongThuChieuSauActive(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  nationCfg?: Partial<NationConfig> | null
): boolean {
  return getActivePolicyEntriesForSide(pilot, faction, nationCfg).some(
    (entry) => entry.def.id === 'phong_thu_chieu_sau'
  );
}

function isPhatTrienHoaBinhActive(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  nationCfg?: Partial<NationConfig> | null
): boolean {
  return getActivePolicyEntriesForSide(pilot, faction, nationCfg).some(
    (entry) => entry.def.id === 'phat_trien_hoa_binh'
  );
}

const GOV_REPORT_CAP = 12;
const ENEMY_FUND_LEDGER_CAP = 20;

export function sanitizePilotGovReport(
  raw: unknown
): GovMonthlyReportEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const nonNeg = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
  const out: GovMonthlyReportEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<GovMonthlyReportEntry>;
    if (
      typeof r.month !== 'number' ||
      !Number.isFinite(r.month) ||
      r.month < 1
    ) {
      continue;
    }
    const bases =
      typeof r.bases === 'number' && Number.isFinite(r.bases) && r.bases >= 0
        ? Math.floor(r.bases)
        : undefined;
    out.push({
      month: Math.floor(r.month),
      builds: nonNeg(r.builds),
      spentCr: nonNeg(r.spentCr),
      aids: nonNeg(r.aids),
      aidCr: nonNeg(r.aidCr),
      emergencies: nonNeg(r.emergencies),
      reliefCr: nonNeg(r.reliefCr),
      waiting: nonNeg(r.waiting),
      ...(bases !== undefined ? { bases } : {}),
    });
  }
  return out.length > GOV_REPORT_CAP ? out.slice(out.length - GOV_REPORT_CAP) : out;
}

function sanitizeFactionAidMonth(
  raw: unknown
): FactionGovAidMonthState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Partial<FactionGovAidMonthState>;
  if (typeof r.month !== 'number' || !Number.isFinite(r.month) || r.month < 1) {
    return undefined;
  }
  const cleanStrList = (arr: unknown): string[] => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const v of arr) {
      if (typeof v !== 'string') continue;
      const s = v.trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
    }
    return out;
  };
  return {
    month: Math.floor(r.month),
    fundSnapshot:
      typeof r.fundSnapshot === 'number' &&
      Number.isFinite(r.fundSnapshot) &&
      r.fundSnapshot >= 0
        ? Math.round(r.fundSnapshot)
        : 0,
    normalSpent:
      typeof r.normalSpent === 'number' &&
      Number.isFinite(r.normalSpent) &&
      r.normalSpent >= 0
        ? Math.round(r.normalSpent)
        : 0,
    emergencySpent:
      typeof r.emergencySpent === 'number' &&
      Number.isFinite(r.emergencySpent) &&
      r.emergencySpent >= 0
        ? Math.round(r.emergencySpent)
        : 0,
    buildingGrants: cleanStrList(r.buildingGrants),
    reliefBases: cleanStrList(r.reliefBases),
  };
}

export function sanitizePilotGovAidState(
  raw: unknown
): PilotGovAidState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Partial<PilotGovAidState>;
  const allied = sanitizeFactionAidMonth(r.allied);
  const hostile = sanitizeFactionAidMonth(r.hostile);
  const alliedBuiltSectors = Array.isArray(r.alliedBuiltSectors)
    ? Array.from(
        new Set(
          r.alliedBuiltSectors
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim())
        )
      )
    : undefined;
  const alliedBuiltMonth =
    typeof r.alliedBuiltMonth === 'number' &&
    Number.isFinite(r.alliedBuiltMonth) &&
    r.alliedBuiltMonth >= 1
      ? Math.floor(r.alliedBuiltMonth)
      : undefined;
  const lastReportedMonth =
    typeof r.lastReportedMonth === 'number' &&
    Number.isFinite(r.lastReportedMonth) &&
    r.lastReportedMonth >= 1
      ? Math.floor(r.lastReportedMonth)
      : undefined;
  const out: PilotGovAidState = {
    ...(allied !== undefined ? { allied } : {}),
    ...(hostile !== undefined ? { hostile } : {}),
    ...(alliedBuiltSectors && alliedBuiltSectors.length > 0
      ? { alliedBuiltSectors }
      : {}),
    ...(alliedBuiltMonth !== undefined ? { alliedBuiltMonth } : {}),
    ...(lastReportedMonth !== undefined ? { lastReportedMonth } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

function getFactionNationFund(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile'
): number {
  if (faction === 'allied') {
    return Math.max(0, Math.round(pilot.nationFund ?? 0));
  }
  return Math.max(0, Math.round(pilot.enemyFaction?.fund ?? 0));
}

export function computeAidBudgets(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  monthState: FactionGovAidMonthState,
  aidCfg: BaseLifeAutoBuildAidConfig,
  nationCfg?: Partial<NationConfig> | null
): {
  normalCap: number;
  emergencyCap: number;
  normalRemaining: number;
  emergencyRemaining: number;
} {
  const baseNormal = Math.floor(
    (monthState.fundSnapshot * aidCfg.budgetPctPerMonth) / 100
  );
  const peaceActive = isPhatTrienHoaBinhActive(pilot, faction, nationCfg);
  const normalCap = peaceActive
    ? Math.floor(baseNormal * (1 + aidCfg.peacePolicyBonusPct / 100))
    : baseNormal;
  const emergencyCap = Math.floor(
    (monthState.fundSnapshot * aidCfg.emergencyBudgetPctPerMonth) / 100
  );
  return {
    normalCap,
    emergencyCap,
    normalRemaining: Math.max(0, normalCap - monthState.normalSpent),
    emergencyRemaining: Math.max(0, emergencyCap - monthState.emergencySpent),
  };
}

function chargeFactionNationFund(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  amount: number,
  safeDay: number,
  currentMonth: number,
  sectorId: string,
  alliedLedgerKind: NationLedgerKind,
  nationCfg?: Partial<NationConfig> | null
): PilotAccount {
  const spend = Math.max(0, Math.round(amount));
  if (spend <= 0) return pilot;
  if (faction === 'allied') {
    const prevFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
    const nextFund = Math.max(0, prevFund - spend);
    const ledgerSize =
      typeof nationCfg?.ledgerSize === 'number' &&
      Number.isFinite(nationCfg.ledgerSize)
        ? Math.max(0, Math.floor(nationCfg.ledgerSize))
        : DEFAULT_NATION_CONFIG.ledgerSize;
    const nextLedger = appendNationLedger(
      pilot.nationLedger,
      {
        day: safeDay,
        kind: alliedLedgerKind,
        amount: -spend,
        sectorId,
      },
      ledgerSize
    );
    return {
      ...pilot,
      nationFund: nextFund,
      nationLedger: nextLedger,
    };
  }
  const foe = pilot.enemyFaction;
  if (!foe) return pilot;
  const prevFund = Math.max(0, Math.round(foe.fund ?? 0));
  const nextFund = Math.max(0, prevFund - spend);
  const prevLedger: EnemyFundLedgerEntry[] = Array.isArray(foe.fundLedger)
    ? foe.fundLedger
    : [];
  const existingIdx = prevLedger.findIndex((r) => r.month === currentMonth);
  const mergedLedger: EnemyFundLedgerEntry[] =
    existingIdx >= 0
      ? prevLedger.map((r, idx) =>
          idx === existingIdx ? { ...r, spent: r.spent + spend } : r
        )
      : [
          ...prevLedger,
          {
            month: currentMonth,
            income: 0,
            upkeep: 0,
            spent: spend,
            subsidy: 0,
          },
        ];
  const nextLedger = mergedLedger.slice(-ENEMY_FUND_LEDGER_CAP);
  return {
    ...pilot,
    enemyFaction: {
      ...foe,
      fund: nextFund,
      ...(foe.fundCr !== undefined ? { fundCr: nextFund } : {}),
      fundLedger: nextLedger,
    },
  };
}

function getEssentialAidCandidates(
  life: BaseLifeState,
  sector: SectorDefinition,
  isAllied: boolean,
  isFrontline: boolean,
  supplyBelow: number,
  essentialLevel: number,
  catalogIds: ReadonlySet<string>
): string[] {
  const levelById = new Map<string, number>();
  for (const b of life.buildings) {
    levelById.set(b.id, Math.max(0, Math.round(b.level)));
  }
  const essentialSet = new Set<string>();
  if (
    catalogIds.has('mo_rong') &&
    !life.capitalScaled &&
    wouldMoRongRaiseMk(life, sector.baseType)
  ) {
    essentialSet.add('mo_rong');
  }
  if (catalogIds.has('kho_tiep_te') && life.supply < supplyBelow) {
    essentialSet.add('kho_tiep_te');
  }
  if (
    catalogIds.has('khu_dan_cu') &&
    (levelById.get('khu_dan_cu') ?? 0) < essentialLevel
  ) {
    essentialSet.add('khu_dan_cu');
  }
  if (
    isFrontline &&
    catalogIds.has('ben_gear_du_phong') &&
    (levelById.get('ben_gear_du_phong') ?? 0) < essentialLevel
  ) {
    essentialSet.add('ben_gear_du_phong');
  }

  const ordered: string[] = [];
  const push = (id: string) => {
    if (essentialSet.has(id) && !ordered.includes(id)) {
      ordered.push(id);
    }
  };
  if (isAllied && life.gov?.pinned) {
    push(life.gov.pinned);
  }
  push('mo_rong');
  push('kho_tiep_te');
  push('khu_dan_cu');
  push('ben_gear_du_phong');
  return ordered;
}

function upsertGovReportEntry(
  report: readonly GovMonthlyReportEntry[],
  month: number,
  updater: (entry: GovMonthlyReportEntry) => GovMonthlyReportEntry
): GovMonthlyReportEntry[] {
  const idx = report.findIndex((r) => r.month === month);
  if (idx >= 0) {
    return report.map((r, i) => (i === idx ? updater(r) : r));
  }
  const fresh: GovMonthlyReportEntry = updater({
    month,
    builds: 0,
    spentCr: 0,
    aids: 0,
    aidCr: 0,
    emergencies: 0,
    reliefCr: 0,
    waiting: 0,
    bases: 0,
  });
  const next = [...report, fresh];
  return next.length > GOV_REPORT_CAP
    ? next.slice(next.length - GOV_REPORT_CAP)
    : next;
}

function getActiveAlliedManual(
  state: BaseRuntimeState,
  safeDay: number,
  daysPerMonth: number,
  overrideMinDays: number
): BaseLifeGovManualOverride | null {
  if (state.faction !== 'allied') return null;
  const gov = state.life?.gov;
  if (!gov) return null;
  if (gov.manual) {
    return safeDay < gov.manual.untilDay ? gov.manual : null;
  }
  if (gov.autoBuild === false) {
    return {
      autoBuildOff: true,
      untilDay: computeManualOverrideUntilDay(
        safeDay,
        daysPerMonth,
        overrideMinDays
      ),
    };
  }
  return null;
}

/**
 * AUTO-BUILD-1d ITEM 2: Resolves a base's effective spending policy and its source.
 * Priority: (1) emergency > (2) commander manual override (allied only) > (3) auto.
 */
export function getEffectivePolicy(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  ctx?: BaseGovernmentContext
): EffectivePolicyResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  const node = getMapNodeById(sectorId);
  const state = pilot.baseStates?.[sectorId];
  const life = state?.life;
  if (
    !node ||
    !state ||
    !life ||
    (state.faction !== 'allied' && state.faction !== 'hostile')
  ) {
    return {
      policy: 'phat_trien',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }

  const faction: 'allied' | 'hostile' = state.faction;
  const safeDay = Math.max(0, Math.floor(day));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const activeManual = getActiveAlliedManual(
    state,
    safeDay,
    daysPerMonth,
    policyCfg.overrideMinDays
  );

  // When policy system is disabled, keep 1b auto frontline/interior behavior
  if (!policyCfg.enabled) {
    const legacyOff =
      faction === 'allied' &&
      (life.gov?.autoBuild === false || life.gov?.manual?.autoBuildOff === true);
    const isFront = isFrontlineForFaction(pilot, sectorId, faction);
    return {
      policy: isFront ? 'quoc_phong' : 'phat_trien',
      source: legacyOff ? 'commander' : 'auto',
      emergencyReason: null,
      manualActive: legacyOff,
      autoBuildOff: legacyOff,
    };
  }

  // (1) Emergency: live trigger OR still inside emergency cooldown
  const liveReason = getLiveEmergencyReason(node, state, cfg, ctx);
  if (liveReason !== null) {
    return {
      policy: 'khan_cap',
      source: 'emergency',
      emergencyReason: liveReason,
      manualActive: activeManual !== null,
      autoBuildOff: false,
    };
  }
  const emUntil = life.gov?.emergencyUntilDay;
  if (emUntil !== undefined && safeDay < emUntil) {
    return {
      policy: 'khan_cap',
      source: 'emergency',
      emergencyReason: life.gov?.emergencyReason ?? 'attack',
      manualActive: activeManual !== null,
      autoBuildOff: false,
    };
  }

  // (2) Commander override (allied only, not expired)
  if (activeManual !== null) {
    const autoBuildOff = activeManual.autoBuildOff === true;
    const policy: BaseGovPolicyId = activeManual.policy ?? 'tiet_kiem';
    return {
      policy,
      source: 'commander',
      emergencyReason: null,
      manualActive: true,
      autoBuildOff,
    };
  }

  // (3) Auto: tiet_kiem when fund < reserve; quoc_phong when frontline; else phat_trien
  // Nation policy `phong_thu_chieu_sau` turns phat_trien into quoc_phong.
  const reserve = getBuildReserve(life, node, state, cfg);
  if (life.fund < reserve) {
    return {
      policy: 'tiet_kiem',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }
  if (isFrontlineForFaction(pilot, sectorId, faction)) {
    return {
      policy: 'quoc_phong',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }
  const depthDefense = isPhongThuChieuSauActive(pilot, faction, ctx?.nationCfg);
  return {
    policy: depthDefense ? 'quoc_phong' : 'phat_trien',
    source: 'auto',
    emergencyReason: null,
    manualActive: false,
    autoBuildOff: false,
  };
}

/**
 * ITEM 2 (1b + 1d): Deterministic next-build picker for a single base.
 * Respects effective spending policy when `autoBuild.policy.enabled` is true.
 */
export function pickNextBuild(
  pilot: PilotAccount,
  sector: SectorDefinition,
  state: BaseRuntimeState,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext,
  effectivePolicyOverride?: EffectivePolicyResult
): PickNextBuildResult {
  const life = state.life;
  if (!life) return { action: 'none' };
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.buildings) return { action: 'none' };

  const faction: 'allied' | 'hostile' | null =
    state.faction === 'allied'
      ? 'allied'
      : state.faction === 'hostile'
        ? 'hostile'
        : null;
  if (!faction) return { action: 'none' };

  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
  const safeDay = Math.max(0, Math.floor(day));

  const eff: EffectivePolicyResult | null = policyCfg.enabled
    ? (effectivePolicyOverride ??
      getEffectivePolicy(
        {
          ...pilot,
          baseStates: {
            ...pilot.baseStates,
            [sector.id]: state,
          },
        },
        sector.id,
        safeDay,
        cfg,
        ctx
      ))
    : null;

  if (eff && eff.policy === 'tiet_kiem') {
    return { action: 'none' };
  }

  const isEmergency = eff?.policy === 'khan_cap';
  const reserve = isEmergency
    ? getEmergencyReserve(life, cfg)
    : getBuildReserve(life, sector, state, cfg);
  const catalog = cfg.buildings.catalog;
  const catalogById = new Map(catalog.map((b) => [b.id, b]));
  const catalogIds = new Set(catalog.map((b) => b.id));
  const skipInactive = cfg.buildings.autoBuildSkipInactive !== false;
  const hasMkFloor = (life.mkFloor ?? 0) > 0;
  const moRongAllowed =
    catalogIds.has('mo_rong') &&
    (!hasMkFloor || wouldMoRongRaiseMk(life, sector.baseType));

  const candidates: Array<{ buildingId: string; mustSave: boolean }> = [];
  const seen = new Set<string>();
  const pushCandidate = (buildingId: string, mustSave: boolean) => {
    if (!buildingId || seen.has(buildingId) || !catalogIds.has(buildingId)) {
      return;
    }
    const def = catalogById.get(buildingId);
    if (def?.uniqueFaction && def.uniqueFaction !== faction) {
      return;
    }
    if (skipInactive && def && isBuildingAllEffectsInactive(def)) {
      return;
    }
    if (isEmergency && !EMERGENCY_BUILDING_ID_SET.has(buildingId)) {
      return;
    }
    if (buildingId === 'mo_rong' && !moRongAllowed) {
      return;
    }
    seen.add(buildingId);
    candidates.push({ buildingId, mustSave });
  };

  if (isEmergency) {
    // Emergency: ONLY kho_tiep_te, ben_tau, ben_gear_du_phong may start
    if (
      faction === 'allied' &&
      life.gov?.pinned &&
      EMERGENCY_BUILDING_ID_SET.has(life.gov.pinned)
    ) {
      pushCandidate(life.gov.pinned, true);
    }
    if (life.supply < ab.supplyBelow) {
      pushCandidate('kho_tiep_te', true);
    }
    const levelById = new Map<string, number>();
    for (const b of life.buildings) {
      levelById.set(b.id, Math.max(0, Math.round(b.level)));
    }
    const emergencyOrder = EMERGENCY_BUILDING_IDS.map((id, idx) => ({
      id,
      idx,
      lvl: levelById.get(id) ?? 0,
    })).sort((a, b) => (a.lvl !== b.lvl ? a.lvl - b.lvl : a.idx - b.idx));
    for (const entry of emergencyOrder) {
      pushCandidate(entry.id, false);
    }
  } else {
    // 1) Pinned (allied only)
    if (faction === 'allied' && life.gov?.pinned) {
      pushCandidate(life.gov.pinned, true);
    }

    // 2) MK-raising mo_rong
    const level = getBaseLevel(life);
    const mk = getBaseMk(life, sector.baseType);
    const expLevel = getExpansionBuildingLevel(life);
    if (level + 1 >= 10 * (mk + 1) && expLevel < mk + 1) {
      pushCandidate('mo_rong', true);
    }

    // 3) Low-supply kho_tiep_te
    if (life.supply < ab.supplyBelow) {
      pushCandidate('kho_tiep_te', true);
    }

    // 4) Policy-driven (or frontline/interior) list sorted by LOWEST current level first
    const useFrontlineList = eff
      ? eff.policy === 'quoc_phong'
      : isFrontlineForFaction(pilot, sector.id, faction);
    const rawPriority = useFrontlineList
      ? ab.priorityFrontline
      : ab.priorityInterior;
    const orderedList = resolveAutoBuildPriorityList(rawPriority, catalog);
    const levelById = new Map<string, number>();
    for (const b of life.buildings) {
      levelById.set(b.id, Math.max(0, Math.round(b.level)));
    }
    const sortedList = orderedList
      .map((id, idx) => ({ id, idx, lvl: levelById.get(id) ?? 0 }))
      .sort((a, b) => (a.lvl !== b.lvl ? a.lvl - b.lvl : a.idx - b.idx));
    for (const entry of sortedList) {
      pushCandidate(entry.id, false);
    }

    // 5) mo_rong as the last choice
    pushCandidate('mo_rong', false);
  }

  const admBaseMods = getBaseAdmiralMods(pilot, sector.id);
  const admiralBuildTimePct =
    admBaseMods.baseBuildSpeedPct > 0 ? -admBaseMods.baseBuildSpeedPct : 0;
  const pausedUntil = life.gov?.pausedUntil;

  let firstMoneyBlocked: {
    buildingId: string;
    level: number;
    cost: number;
    days: number;
  } | null = null;

  for (const cand of candidates) {
    // Emergency overrides pausedUntil for the 3 emergency buildings
    if (!isEmergency) {
      const until = pausedUntil?.[cand.buildingId];
      if (until !== undefined && safeDay < until) {
        continue;
      }
    }

    const nationWpAvail =
      faction === 'allied'
        ? Math.max(0, Math.floor(pilot.nationWp ?? 0))
        : Math.max(0, Math.floor(pilot.enemyFaction?.fundWp ?? 0));
    const check = canBuild(life, cand.buildingId, cfg, safeDay, {
      baseType: sector.baseType,
      faction,
      payer: 'base',
      nationWp: nationWpAvail,
      ...(typeof life.nmStock === 'number' ? { nmStock: life.nmStock } : {}),
      nationBuffsCfg,
      admiralBuildTimePct,
    });
    if (!check.ok && check.reason !== 'not_enough_money') {
      continue;
    }
    if (check.wpCost > Math.max(0, Math.floor(life.fundWp ?? 0)) + nationWpAvail) {
      continue;
    }
    if (
      check.nmCost > 0 &&
      Math.max(0, life.nmStock ?? 0) < check.nmCost
    ) {
      continue;
    }

    const existing = life.buildings.find((b) => b.id === cand.buildingId);
    const nextLevel =
      (existing ? Math.max(0, Math.round(existing.level)) : 0) + 1;
    const canAfford = check.ok && life.fund - check.cost >= reserve;

    if (canAfford) {
      return {
        action: 'build',
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
        mustSave: cand.mustSave,
      };
    }

    if (!firstMoneyBlocked) {
      firstMoneyBlocked = {
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
      };
    }

    // Saving rule: pinned, MK-raising, or low-supply candidate stops this check to save up
    if (cand.mustSave) {
      return {
        action: 'wait_money',
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
        mustSave: true,
      };
    }
  }

  if (firstMoneyBlocked) {
    return {
      action: 'wait_money',
      buildingId: firstMoneyBlocked.buildingId,
      level: firstMoneyBlocked.level,
      cost: firstMoneyBlocked.cost,
      days: firstMoneyBlocked.days,
      mustSave: false,
    };
  }

  return { action: 'none' };
}

function patchBaseGov(
  pilot: PilotAccount,
  sectorId: string,
  updater: (prev: BaseLifeGovState | undefined) => BaseLifeGovState | undefined
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  if (!st || !life) return pilot;
  const nextGov = updater(life.gov);
  const nextLife: BaseLifeState = { ...life };
  if (nextGov && Object.keys(nextGov).length > 0) {
    nextLife.gov = nextGov;
  } else {
    delete nextLife.gov;
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };
}

/**
 * ITEM 3 (1b + 1d): Runs deterministic base government policy evaluation & auto-building
 * across every allied & hostile base with `life`. Paid strictly from each base's own `life.fund`.
 */
export function runBaseGovernment(
  pilot: PilotAccount,
  day: number,
  rawLifeCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext
): RunBaseGovernmentResult {
  const cfg = sanitizeBaseLifeConfig(rawLifeCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
  const aidCfg = sanitizeAutoBuildAidConfig(ab.aid);
  if (!cfg.switches.buildings || !ab.enabled) {
    return { pilot, news: [], startedBySector: {} };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const everyDays = Math.max(1, Math.floor(ab.everyDays));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const catalogById = new Map(cfg.buildings.catalog.map((b) => [b.id, b]));
  const catalogIds = new Set(cfg.buildings.catalog.map((b) => b.id));

  let working = pilot;
  const emittedNews: WorldNewsEntry[] = [];
  const startedBySector: Record<string, StartedGovBuildItem[]> = {};

  // When aid.enabled is false, preserve 100% identical 1b/1d behavior
  if (!aidCfg.enabled) {
    for (const node of getMapNodes()) {
      const initialState = working.baseStates?.[node.id];
      const initialLife = initialState?.life;
      if (!initialState || !initialLife) continue;
      if (
        initialState.faction !== 'allied' &&
        initialState.faction !== 'hostile'
      ) {
        continue;
      }

      const isAllied = initialState.faction === 'allied';

      // Legacy 1b mode when policy.enabled is false
      if (!policyCfg.enabled) {
        if (
          isAllied &&
          (initialLife.gov?.autoBuild === false ||
            initialLife.gov?.manual?.autoBuildOff === true)
        ) {
          continue;
        }
        const lastCheck = initialLife.gov?.lastCheckDay;
        if (lastCheck !== undefined && safeDay - lastCheck < everyDays) {
          continue;
        }
        const startedHere: StartedGovBuildItem[] = [];
        const crewsCap = Math.max(
          1,
          getBaseBuildCrews(initialLife, node.baseType, cfg)
        );
        for (let step = 0; step < crewsCap; step++) {
          const curState = working.baseStates?.[node.id];
          const curLife = curState?.life;
          if (!curState || !curLife) break;
          const crewsTotal = getBaseBuildCrews(curLife, node.baseType, cfg);
          const crewsBusy = curLife.buildings.filter(
            (b) => b.doneDay !== null && b.doneDay !== undefined
          ).length;
          if (crewsBusy >= crewsTotal) break;
          const pick = pickNextBuild(
            working,
            node,
            curState,
            safeDay,
            cfg,
            nationBuffsCfg,
            ctx
          );
          if (pick.action !== 'build' || !pick.buildingId) break;
          const reserve = getBuildReserve(curLife, node, curState, cfg);
          const expectedCost = pick.cost ?? 0;
          if (curLife.fund - expectedCost < reserve) break;
          const res = startBaseBuild(
            working,
            node.id,
            pick.buildingId,
            'base',
            cfg,
            safeDay,
            { allowAnyFaction: true, nationBuffsCfg }
          );
          if (!res.ok || !res.pilot) break;
          working = res.pilot;
          const def = catalogById.get(pick.buildingId);
          startedHere.push({
            buildingId: pick.buildingId,
            nameVi: def?.nameVi ?? pick.buildingId,
            nameEn: def?.nameEn ?? pick.buildingId,
            level: pick.level ?? 1,
            cost: res.cost ?? expectedCost,
          });
        }
        working = patchBaseGov(working, node.id, (prev) => ({
          ...(prev ?? {}),
          lastCheckDay: safeDay,
        }));
        if (startedHere.length > 0) {
          startedBySector[node.id] = startedHere;
          if (isAllied) {
            const totalCost = startedHere.reduce((acc, s) => acc + s.cost, 0);
            emittedNews.push({
              day: safeDay,
              kind: 'building',
              sectorId: node.id,
              params: {
                type: 'auto_build',
                listVi: startedHere
                  .map((s) => `${s.nameVi} Lv${s.level}`)
                  .join(', '),
                listEn: startedHere
                  .map((s) => `${s.nameEn} Lv${s.level}`)
                  .join(', '),
                cost: totalCost,
                count: startedHere.length,
              },
            });
          }
        }
        continue;
      }

      // --- AUTO-BUILD-1d policy-aware evaluation ---
      const prevGov = initialLife.gov;
      const prevPolicy = prevGov?.lastPolicy;
      const prevSource = prevGov?.lastPolicySource;
      const lastCheck = prevGov?.lastCheckDay;
      const dueByCadence =
        lastCheck === undefined || safeDay - lastCheck >= everyDays;

      let migratedManual: BaseLifeGovManualOverride | undefined =
        prevGov?.manual;
      let govMutated = false;
      let stripLegacyAutoBuild = false;
      if (prevGov && prevGov.autoBuild !== undefined) {
        stripLegacyAutoBuild = true;
        govMutated = true;
        if (isAllied && prevGov.autoBuild === false && !migratedManual) {
          migratedManual = {
            autoBuildOff: true,
            untilDay: computeManualOverrideUntilDay(
              safeDay,
              daysPerMonth,
              policyCfg.overrideMinDays
            ),
          };
        }
      }

      let manualJustExpired = false;
      if (isAllied && migratedManual && safeDay >= migratedManual.untilDay) {
        migratedManual = undefined;
        manualJustExpired = true;
        govMutated = true;
      }

      const liveReason = getLiveEmergencyReason(node, initialState, cfg, ctx);
      let nextEmergencyUntilDay = prevGov?.emergencyUntilDay;
      let nextEmergencyReason = prevGov?.emergencyReason;
      if (liveReason !== null) {
        const refreshedUntil = safeDay + policyCfg.emergencyCooldownDays;
        if (
          nextEmergencyUntilDay !== refreshedUntil ||
          nextEmergencyReason !== liveReason
        ) {
          nextEmergencyUntilDay = refreshedUntil;
          nextEmergencyReason = liveReason;
          govMutated = true;
        }
      } else if (
        nextEmergencyUntilDay !== undefined &&
        safeDay >= nextEmergencyUntilDay
      ) {
        nextEmergencyUntilDay = undefined;
        nextEmergencyReason = undefined;
        govMutated = true;
      }

      const justEnteredEmergency =
        liveReason !== null && prevSource !== 'emergency';
      const emergencyEndedNow =
        prevSource === 'emergency' &&
        liveReason === null &&
        nextEmergencyUntilDay === undefined;

      // AUTO-BUILD-1c ITEM 0(c): When government enters or leaves emergency,
      // clear any manual policy choice so it never returns to the commander's old choice.
      // Preserve manual.autoBuildOff so paused bases resume being paused after emergency.
      if (
        isAllied &&
        (justEnteredEmergency || emergencyEndedNow) &&
        migratedManual &&
        migratedManual.policy !== undefined
      ) {
        migratedManual = undefined;
        govMutated = true;
      }

      if (
        !dueByCadence &&
        !justEnteredEmergency &&
        !emergencyEndedNow &&
        !manualJustExpired
      ) {
        if (govMutated) {
          working = patchBaseGov(working, node.id, (prev) => {
            const next: BaseLifeGovState = { ...(prev ?? {}) };
            if (stripLegacyAutoBuild) delete next.autoBuild;
            if (migratedManual) {
              next.manual = migratedManual;
            } else {
              delete next.manual;
            }
            if (nextEmergencyUntilDay !== undefined) {
              next.emergencyUntilDay = nextEmergencyUntilDay;
            } else {
              delete next.emergencyUntilDay;
            }
            if (nextEmergencyReason !== undefined) {
              next.emergencyReason = nextEmergencyReason;
            } else {
              delete next.emergencyReason;
            }
            return next;
          });
        }
        continue;
      }

      if (govMutated) {
        working = patchBaseGov(working, node.id, (prev) => {
          const next: BaseLifeGovState = { ...(prev ?? {}) };
          if (stripLegacyAutoBuild) delete next.autoBuild;
          if (migratedManual) {
            next.manual = migratedManual;
          } else {
            delete next.manual;
          }
          if (nextEmergencyUntilDay !== undefined) {
            next.emergencyUntilDay = nextEmergencyUntilDay;
          } else {
            delete next.emergencyUntilDay;
          }
          if (nextEmergencyReason !== undefined) {
            next.emergencyReason = nextEmergencyReason;
          } else {
            delete next.emergencyReason;
          }
          return next;
        });
      }

      const eff = getEffectivePolicy(working, node.id, safeDay, cfg, ctx);
      let nextChangedBy: 'commander' | 'government' | undefined =
        prevGov?.policyChangedBy;
      let nextChangedReason: BaseGovPolicyChangeReason | undefined =
        prevGov?.policyChangedReason;

      if (isAllied) {
        const enteringEmergency =
          prevSource !== 'emergency' && eff.source === 'emergency';
        const leavingEmergency =
          prevSource === 'emergency' && eff.source !== 'emergency';

        if (enteringEmergency) {
          nextChangedBy = 'government';
          nextChangedReason = eff.emergencyReason ?? 'attack';
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'enter_emergency',
              reason: eff.emergencyReason ?? 'attack',
            },
          });
        } else if (leavingEmergency) {
          nextChangedBy = 'government';
          nextChangedReason = prevGov?.emergencyReason ?? 'situation';
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'switched_emergency',
              policy: eff.policy,
            },
          });
        } else if (manualJustExpired) {
          nextChangedBy = 'government';
          nextChangedReason = undefined;
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'manual_expired',
              policy: eff.policy,
            },
          });
        } else if (
          prevPolicy !== undefined &&
          (prevPolicy !== eff.policy || prevSource !== eff.source)
        ) {
          if (eff.source === 'auto') {
            nextChangedBy = 'government';
            nextChangedReason = 'situation';
          }
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'policy_change',
              policy: eff.policy,
              source: eff.source,
            },
          });
        }
      }

      const shouldRunBuilds =
        (dueByCadence || justEnteredEmergency) &&
        eff.policy !== 'tiet_kiem' &&
        (eff.source === 'emergency' || !eff.autoBuildOff);

      const startedHere: StartedGovBuildItem[] = [];
      if (shouldRunBuilds) {
        const curInitialLife = working.baseStates?.[node.id]?.life;
        const crewsCap = curInitialLife
          ? Math.max(1, getBaseBuildCrews(curInitialLife, node.baseType, cfg))
          : 0;

        for (let step = 0; step < crewsCap; step++) {
          const curState = working.baseStates?.[node.id];
          const curLife = curState?.life;
          if (!curState || !curLife) break;

          const crewsTotal = getBaseBuildCrews(curLife, node.baseType, cfg);
          const crewsBusy = curLife.buildings.filter(
            (b) => b.doneDay !== null && b.doneDay !== undefined
          ).length;
          if (crewsBusy >= crewsTotal) break;

          const stepEff = getEffectivePolicy(
            working,
            node.id,
            safeDay,
            cfg,
            ctx
          );
          if (
            stepEff.policy === 'tiet_kiem' ||
            (stepEff.source !== 'emergency' && stepEff.autoBuildOff)
          ) {
            break;
          }

          const pick = pickNextBuild(
            working,
            node,
            curState,
            safeDay,
            cfg,
            nationBuffsCfg,
            ctx,
            stepEff
          );
          if (pick.action !== 'build' || !pick.buildingId) {
            break;
          }

          const reserve =
            stepEff.policy === 'khan_cap'
              ? getEmergencyReserve(curLife, cfg)
              : getBuildReserve(curLife, node, curState, cfg);
          const expectedCost = pick.cost ?? 0;
          if (curLife.fund - expectedCost < reserve) {
            break;
          }

          const res = startBaseBuild(
            working,
            node.id,
            pick.buildingId,
            'base',
            cfg,
            safeDay,
            { allowAnyFaction: true, nationBuffsCfg }
          );
          if (!res.ok || !res.pilot) {
            break;
          }

          working = res.pilot;
          const def = catalogById.get(pick.buildingId);
          startedHere.push({
            buildingId: pick.buildingId,
            nameVi: def?.nameVi ?? pick.buildingId,
            nameEn: def?.nameEn ?? pick.buildingId,
            level: pick.level ?? 1,
            cost: res.cost ?? expectedCost,
          });
        }
      }

      const legacyMonth = Math.floor(safeDay / daysPerMonth) + 1;
      const legacySpentThisCheck = startedHere.reduce((acc, s) => acc + s.cost, 0);
      working = patchBaseGov(working, node.id, (prev) => {
        const sameMonth = prev?.monthKey === legacyMonth;
        const next: BaseLifeGovState = {
          ...(prev ?? {}),
          ...(dueByCadence || justEnteredEmergency
            ? { lastCheckDay: safeDay }
            : {}),
          lastPolicy: eff.policy,
          lastPolicySource: eff.source,
          monthKey: legacyMonth,
          monthSpentCr: (sameMonth ? (prev?.monthSpentCr ?? 0) : 0) + legacySpentThisCheck,
          monthAidCr: sameMonth ? (prev?.monthAidCr ?? 0) : 0,
          aidAskCr: 0,
          shortCr: 0,
        };
        if (nextChangedBy !== undefined) {
          next.policyChangedBy = nextChangedBy;
        }
        if (nextChangedReason !== undefined) {
          next.policyChangedReason = nextChangedReason;
        } else {
          delete next.policyChangedReason;
        }
        return next;
      });

      if (startedHere.length > 0) {
        startedBySector[node.id] = startedHere;
        if (isAllied) {
          const totalCost = startedHere.reduce((acc, s) => acc + s.cost, 0);
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'auto_build',
              listVi: startedHere
                .map((s) => `${s.nameVi} Lv${s.level}`)
                .join(', '),
              listEn: startedHere
                .map((s) => `${s.nameEn} Lv${s.level}`)
                .join(', '),
              cost: totalCost,
              count: startedHere.length,
            },
          });
        }
      }
    }

    if (emittedNews.length > 0) {
      const newsCap = Math.max(0, Math.floor(cfg.newsSize));
      const merged = [...(working.worldNews ?? []), ...emittedNews];
      const nextWorldNews =
        newsCap === 0
          ? []
          : merged.length > newsCap
            ? merged.slice(merged.length - newsCap)
            : merged;
      working = {
        ...working,
        worldNews: nextWorldNews,
      };
    }

    return { pilot: working, news: emittedNews, startedBySector };
  }

  // --- AUTO-BUILD-1f: policy + nation council aid & emergency relief ---
  const currentMonth = Math.floor(safeDay / daysPerMonth) + 1;
  let govReport: GovMonthlyReportEntry[] = sanitizePilotGovReport(
    working.govReport
  ) ?? [];
  const aidState: PilotGovAidState = {
    ...(sanitizePilotGovAidState(working.govAidState) ?? {}),
  };

  // Emit ONE allied monthly summary ('gov_month') when crossing into a new month
  const lastReportEntry =
    govReport.length > 0 ? govReport[govReport.length - 1] : undefined;
  if (
    lastReportEntry &&
    lastReportEntry.month < currentMonth &&
    (aidState.lastReportedMonth ?? 0) < lastReportEntry.month
  ) {
    if (
      lastReportEntry.builds > 0 ||
      lastReportEntry.aids > 0 ||
      lastReportEntry.reliefCr > 0
    ) {
      emittedNews.push({
        day: safeDay,
        kind: 'building',
        sectorId: 'nation',
        params: {
          type: 'gov_month',
          scope: 'nation',
          month: lastReportEntry.month,
          bases: lastReportEntry.bases ?? 0,
          builds: lastReportEntry.builds,
          spentCr: lastReportEntry.spentCr,
          aids: lastReportEntry.aids,
          aidCr: lastReportEntry.aidCr,
          emergencies: lastReportEntry.emergencies,
          reliefCr: lastReportEntry.reliefCr,
        },
      });
    }
    aidState.lastReportedMonth = lastReportEntry.month;
  }

  // Reset allied unique built-sectors list on new month
  if (aidState.alliedBuiltMonth !== currentMonth) {
    aidState.alliedBuiltMonth = currentMonth;
    aidState.alliedBuiltSectors = [];
  }
  const alliedBuiltSet = new Set<string>(aidState.alliedBuiltSectors ?? []);

  const ensureFactionAidMonth = (
    faction: 'allied' | 'hostile'
  ): FactionGovAidMonthState => {
    const existing = faction === 'allied' ? aidState.allied : aidState.hostile;
    if (existing && existing.month === currentMonth) {
      return existing;
    }
    const fresh: FactionGovAidMonthState = {
      month: currentMonth,
      fundSnapshot: getFactionNationFund(working, faction),
      normalSpent: 0,
      emergencySpent: 0,
      buildingGrants: [],
      reliefBases: [],
    };
    if (faction === 'allied') {
      aidState.allied = fresh;
    } else {
      aidState.hostile = fresh;
    }
    return fresh;
  };

  interface ActiveGovBaseEntry {
    node: SectorDefinition;
    nodeIndex: number;
    faction: 'allied' | 'hostile';
    isAllied: boolean;
    eff: EffectivePolicyResult;
    dueByCadence: boolean;
    justEnteredEmergency: boolean;
    isEmergency: boolean;
    isFrontline: boolean;
    mk: number;
  }

  // Phase 1: Evaluate policy transitions, manual expiry & emergency cooldowns for all bases
  const activeBases: ActiveGovBaseEntry[] = [];
  const allNodes = getMapNodes();
  for (let nodeIndex = 0; nodeIndex < allNodes.length; nodeIndex++) {
    const node = allNodes[nodeIndex];
    const initialState = working.baseStates?.[node.id];
    const initialLife = initialState?.life;
    if (!initialState || !initialLife) continue;
    if (
      initialState.faction !== 'allied' &&
      initialState.faction !== 'hostile'
    ) {
      continue;
    }
    const faction: 'allied' | 'hostile' = initialState.faction;
    const isAllied = faction === 'allied';

    if (!policyCfg.enabled) {
      const lastCheck = initialLife.gov?.lastCheckDay;
      const dueByCadence =
        lastCheck === undefined || safeDay - lastCheck >= everyDays;
      if (!dueByCadence) continue;
      const eff = getEffectivePolicy(working, node.id, safeDay, cfg, ctx);
      activeBases.push({
        node,
        nodeIndex,
        faction,
        isAllied,
        eff,
        dueByCadence: true,
        justEnteredEmergency: false,
        isEmergency: false,
        isFrontline: isFrontlineForFaction(working, node.id, faction),
        mk: getBaseMk(initialLife, node.baseType),
      });
      continue;
    }

    const prevGov = initialLife.gov;
    const prevPolicy = prevGov?.lastPolicy;
    const prevSource = prevGov?.lastPolicySource;
    const lastCheck = prevGov?.lastCheckDay;
    const dueByCadence =
      lastCheck === undefined || safeDay - lastCheck >= everyDays;

    let migratedManual: BaseLifeGovManualOverride | undefined = prevGov?.manual;
    let govMutated = false;
    let stripLegacyAutoBuild = false;
    if (prevGov && prevGov.autoBuild !== undefined) {
      stripLegacyAutoBuild = true;
      govMutated = true;
      if (isAllied && prevGov.autoBuild === false && !migratedManual) {
        migratedManual = {
          autoBuildOff: true,
          untilDay: computeManualOverrideUntilDay(
            safeDay,
            daysPerMonth,
            policyCfg.overrideMinDays
          ),
        };
      }
    }

    let manualJustExpired = false;
    if (isAllied && migratedManual && safeDay >= migratedManual.untilDay) {
      migratedManual = undefined;
      manualJustExpired = true;
      govMutated = true;
    }

    const liveReason = getLiveEmergencyReason(node, initialState, cfg, ctx);
    let nextEmergencyUntilDay = prevGov?.emergencyUntilDay;
    let nextEmergencyReason = prevGov?.emergencyReason;
    if (liveReason !== null) {
      const refreshedUntil = safeDay + policyCfg.emergencyCooldownDays;
      if (
        nextEmergencyUntilDay !== refreshedUntil ||
        nextEmergencyReason !== liveReason
      ) {
        nextEmergencyUntilDay = refreshedUntil;
        nextEmergencyReason = liveReason;
        govMutated = true;
      }
    } else if (
      nextEmergencyUntilDay !== undefined &&
      safeDay >= nextEmergencyUntilDay
    ) {
      nextEmergencyUntilDay = undefined;
      nextEmergencyReason = undefined;
      govMutated = true;
    }

    const justEnteredEmergency =
      liveReason !== null && prevSource !== 'emergency';
    const emergencyEndedNow =
      prevSource === 'emergency' &&
      liveReason === null &&
      nextEmergencyUntilDay === undefined;

    if (
      isAllied &&
      (justEnteredEmergency || emergencyEndedNow) &&
      migratedManual &&
      migratedManual.policy !== undefined
    ) {
      migratedManual = undefined;
      govMutated = true;
    }

    if (
      !dueByCadence &&
      !justEnteredEmergency &&
      !emergencyEndedNow &&
      !manualJustExpired
    ) {
      if (govMutated) {
        working = patchBaseGov(working, node.id, (prev) => {
          const next: BaseLifeGovState = { ...(prev ?? {}) };
          if (stripLegacyAutoBuild) delete next.autoBuild;
          if (migratedManual) {
            next.manual = migratedManual;
          } else {
            delete next.manual;
          }
          if (nextEmergencyUntilDay !== undefined) {
            next.emergencyUntilDay = nextEmergencyUntilDay;
          } else {
            delete next.emergencyUntilDay;
          }
          if (nextEmergencyReason !== undefined) {
            next.emergencyReason = nextEmergencyReason;
          } else {
            delete next.emergencyReason;
          }
          return next;
        });
      }
      continue;
    }

    if (govMutated) {
      working = patchBaseGov(working, node.id, (prev) => {
        const next: BaseLifeGovState = { ...(prev ?? {}) };
        if (stripLegacyAutoBuild) delete next.autoBuild;
        if (migratedManual) {
          next.manual = migratedManual;
        } else {
          delete next.manual;
        }
        if (nextEmergencyUntilDay !== undefined) {
          next.emergencyUntilDay = nextEmergencyUntilDay;
        } else {
          delete next.emergencyUntilDay;
        }
        if (nextEmergencyReason !== undefined) {
          next.emergencyReason = nextEmergencyReason;
        } else {
          delete next.emergencyReason;
        }
        return next;
      });
    }

    const eff = getEffectivePolicy(working, node.id, safeDay, cfg, ctx);
    let nextChangedBy: 'commander' | 'government' | undefined =
      prevGov?.policyChangedBy;
    let nextChangedReason: BaseGovPolicyChangeReason | undefined =
      prevGov?.policyChangedReason;

    if (isAllied) {
      const enteringEmergency =
        prevSource !== 'emergency' && eff.source === 'emergency';
      const leavingEmergency =
        prevSource === 'emergency' && eff.source !== 'emergency';

      if (enteringEmergency) {
        nextChangedBy = 'government';
        nextChangedReason = eff.emergencyReason ?? 'attack';
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'enter_emergency',
            reason: eff.emergencyReason ?? 'attack',
          },
        });
      } else if (leavingEmergency) {
        nextChangedBy = 'government';
        nextChangedReason = prevGov?.emergencyReason ?? 'situation';
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'switched_emergency',
            policy: eff.policy,
          },
        });
      } else if (manualJustExpired) {
        nextChangedBy = 'government';
        nextChangedReason = undefined;
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'manual_expired',
            policy: eff.policy,
          },
        });
      } else if (
        prevPolicy !== undefined &&
        (prevPolicy !== eff.policy || prevSource !== eff.source)
      ) {
        if (eff.source === 'auto') {
          nextChangedBy = 'government';
          nextChangedReason = 'situation';
        }
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'policy_change',
            policy: eff.policy,
            source: eff.source,
          },
        });
      }
    }

    if (
      nextChangedBy !== prevGov?.policyChangedBy ||
      nextChangedReason !== prevGov?.policyChangedReason
    ) {
      working = patchBaseGov(working, node.id, (prev) => {
        const next: BaseLifeGovState = { ...(prev ?? {}) };
        if (nextChangedBy !== undefined) {
          next.policyChangedBy = nextChangedBy;
        }
        if (nextChangedReason !== undefined) {
          next.policyChangedReason = nextChangedReason;
        } else {
          delete next.policyChangedReason;
        }
        return next;
      });
    }

    const curLife = working.baseStates?.[node.id]?.life ?? initialLife;
    activeBases.push({
      node,
      nodeIndex,
      faction,
      isAllied,
      eff,
      dueByCadence,
      justEnteredEmergency,
      isEmergency: eff.policy === 'khan_cap',
      isFrontline: isFrontlineForFaction(working, node.id, faction),
      mk: getBaseMk(curLife, node.baseType),
    });
  }

  // Phase 2: Serve order inside one check: emergency > frontline > lowest MK > node order
  activeBases.sort((a, b) => {
    const emDiff = (a.isEmergency ? 0 : 1) - (b.isEmergency ? 0 : 1);
    if (emDiff !== 0) return emDiff;
    const frontDiff = (a.isFrontline ? 0 : 1) - (b.isFrontline ? 0 : 1);
    if (frontDiff !== 0) return frontDiff;
    if (a.mk !== b.mk) return a.mk - b.mk;
    return a.nodeIndex - b.nodeIndex;
  });

  let alliedWaitingCount = 0;
  let alliedReportTouched = false;

  for (const item of activeBases) {
    const { node, faction, isAllied, eff, dueByCadence, justEnteredEmergency } =
      item;
    const shouldCheckBuilds = dueByCadence || justEnteredEmergency;
    const startedBasePaid: StartedGovBuildItem[] = [];
    const startedNormalAid: StartedGovBuildItem[] = [];
    const startedEmergencyAid: StartedGovBuildItem[] = [];
    let reliefGiven = 0;
    let waitingAtBase = false;
    let aidAskThisCheck = 0;
    let shortThisCheck = 0;

    if (shouldCheckBuilds) {
      const factionAid = ensureFactionAidMonth(faction);
      const canRunBuildsOrAid = eff.source === 'emergency' || !eff.autoBuildOff;

      if (canRunBuildsOrAid) {
        const curInitialLife = working.baseStates?.[node.id]?.life;
        const crewsCap = curInitialLife
          ? Math.max(1, getBaseBuildCrews(curInitialLife, node.baseType, cfg))
          : 0;
        const admBaseMods = getBaseAdmiralMods(working, node.id);
        const admiralBuildTimePct =
          admBaseMods.baseBuildSpeedPct > 0
            ? -admBaseMods.baseBuildSpeedPct
            : 0;

        for (let step = 0; step < crewsCap; step++) {
          const curState = working.baseStates?.[node.id];
          const curLife = curState?.life;
          if (!curState || !curLife) break;

          const crewsTotal = getBaseBuildCrews(curLife, node.baseType, cfg);
          const crewsBusy = curLife.buildings.filter(
            (b) => b.doneDay !== null && b.doneDay !== undefined
          ).length;
          if (crewsBusy >= crewsTotal) break;

          const stepEff = policyCfg.enabled
            ? getEffectivePolicy(working, node.id, safeDay, cfg, ctx)
            : eff;
          if (stepEff.source !== 'emergency' && stepEff.autoBuildOff) {
            break;
          }

          const isEm = policyCfg.enabled && stepEff.policy === 'khan_cap';
          const reserve = isEm
            ? getEmergencyReserve(curLife, cfg)
            : getBuildReserve(curLife, node, curState, cfg);

          // Step A: Base-paid build (when not in tiet_kiem)
          let startedInStep = false;
          if (stepEff.policy !== 'tiet_kiem') {
            const pick = pickNextBuild(
              working,
              node,
              curState,
              safeDay,
              cfg,
              nationBuffsCfg,
              ctx,
              policyCfg.enabled ? stepEff : undefined
            );
            if (pick.action === 'build' && pick.buildingId) {
              const expectedCost = pick.cost ?? 0;
              if (curLife.fund - expectedCost >= reserve) {
                const res = startBaseBuild(
                  working,
                  node.id,
                  pick.buildingId,
                  'base',
                  cfg,
                  safeDay,
                  { allowAnyFaction: true, nationBuffsCfg }
                );
                if (res.ok && res.pilot) {
                  working = res.pilot;
                  const def = catalogById.get(pick.buildingId);
                  startedBasePaid.push({
                    buildingId: pick.buildingId,
                    nameVi: def?.nameVi ?? pick.buildingId,
                    nameEn: def?.nameEn ?? pick.buildingId,
                    level: pick.level ?? 1,
                    cost: res.cost ?? expectedCost,
                  });
                  startedInStep = true;
                }
              }
            }
          }

          if (startedInStep) continue;

          // Step B: Nation council aid in the SAME step for eligible unaffordable builds
          const budgets = computeAidBudgets(
            working,
            faction,
            factionAid,
            aidCfg,
            ctx?.nationCfg
          );
          const currentNationFund = getFactionNationFund(working, faction);

          if (isEm) {
            // ITEM 3(a): Emergency building aid (kho_tiep_te, ben_tau, ben_gear_du_phong < emergencyLevel)
            const levelById = new Map<string, number>();
            for (const b of curLife.buildings) {
              levelById.set(b.id, Math.max(0, Math.round(b.level)));
            }
            const emOrder: string[] = [];
            if (
              isAllied &&
              curLife.gov?.pinned &&
              EMERGENCY_BUILDING_ID_SET.has(curLife.gov.pinned)
            ) {
              emOrder.push(curLife.gov.pinned);
            }
            if (
              curLife.supply < ab.supplyBelow &&
              !emOrder.includes('kho_tiep_te')
            ) {
              emOrder.push('kho_tiep_te');
            }
            const sortedEm = EMERGENCY_BUILDING_IDS.map((id, idx) => ({
              id,
              idx,
              lvl: levelById.get(id) ?? 0,
            })).sort((a, b) => (a.lvl !== b.lvl ? a.lvl - b.lvl : a.idx - b.idx));
            for (const entry of sortedEm) {
              if (!emOrder.includes(entry.id)) emOrder.push(entry.id);
            }

            let aidedEm = false;
            const totalEmAvail =
              budgets.emergencyRemaining + budgets.normalRemaining;
            for (const candId of emOrder) {
              if (!catalogIds.has(candId)) continue;
              const curLvl = levelById.get(candId) ?? 0;
              if (curLvl >= aidCfg.emergencyLevel) continue;
              const grantKey = `${node.id}::${candId}`;
              if (factionAid.buildingGrants.includes(grantKey)) continue;

              const emNationWp =
                faction === 'allied'
                  ? Math.max(0, Math.floor(working.nationWp ?? 0))
                  : Math.max(0, Math.floor(working.enemyFaction?.fundWp ?? 0));
              const check = canBuild(curLife, candId, cfg, safeDay, {
                baseType: node.baseType,
                faction,
                payer: 'base',
                nationWp: emNationWp,
                ...(typeof curLife.nmStock === 'number'
                  ? { nmStock: curLife.nmStock }
                  : {}),
                nationBuffsCfg,
                admiralBuildTimePct,
              });
              if (!check.ok && check.reason !== 'not_enough_money') continue;
              if (
                check.wpCost >
                Math.max(0, Math.floor(curLife.fundWp ?? 0)) + emNationWp
              ) {
                continue;
              }
              if (
                check.nmCost > 0 &&
                Math.max(0, curLife.nmStock ?? 0) < check.nmCost
              ) {
                continue;
              }
              const failsMoneyOrReserve =
                !check.ok || curLife.fund - check.cost < reserve;
              if (!failsMoneyOrReserve || check.cost <= 0) continue;

              if (
                check.cost <= totalEmAvail &&
                check.cost <= currentNationFund
              ) {
                const res = startBaseBuild(
                  working,
                  node.id,
                  candId,
                  'nation',
                  cfg,
                  safeDay,
                  { allowAnyFaction: true, nationBuffsCfg }
                );
                if (res.ok && res.pilot) {
                  const paid = res.cost ?? check.cost;
                  const fromEmergency = Math.min(
                    paid,
                    budgets.emergencyRemaining
                  );
                  const fromNormal = paid - fromEmergency;
                  factionAid.emergencySpent += fromEmergency;
                  factionAid.normalSpent += fromNormal;
                  factionAid.buildingGrants.push(grantKey);
                  working = chargeFactionNationFund(
                    res.pilot,
                    faction,
                    paid,
                    safeDay,
                    currentMonth,
                    node.id,
                    'emergency_aid',
                    ctx?.nationCfg
                  );
                  const def = catalogById.get(candId);
                  startedEmergencyAid.push({
                    buildingId: candId,
                    nameVi: def?.nameVi ?? candId,
                    nameEn: def?.nameEn ?? candId,
                    level: curLvl + 1,
                    cost: paid,
                  });
                  aidedEm = true;
                  break;
                }
              } else {
                waitingAtBase = true;
                const availForBase = Math.max(0, curLife.fund - reserve);
                aidAskThisCheck = Math.max(aidAskThisCheck, check.cost);
                shortThisCheck = Math.max(
                  shortThisCheck,
                  Math.max(0, check.cost - availForBase)
                );
              }
            }
            if (!aidedEm) break;
          } else {
            // ITEM 2: Normal aid for essential builds failing only on money/reserve
            const essentialIds = getEssentialAidCandidates(
              curLife,
              node,
              isAllied,
              item.isFrontline,
              ab.supplyBelow,
              aidCfg.essentialLevel,
              catalogIds
            );
            const pausedUntil = curLife.gov?.pausedUntil;
            let aidedNormal = false;

            for (const candId of essentialIds) {
              const until = pausedUntil?.[candId];
              if (until !== undefined && safeDay < until) continue;
              const grantKey = `${node.id}::${candId}`;
              if (factionAid.buildingGrants.includes(grantKey)) continue;

              const normNationWp =
                faction === 'allied'
                  ? Math.max(0, Math.floor(working.nationWp ?? 0))
                  : Math.max(0, Math.floor(working.enemyFaction?.fundWp ?? 0));
              const check = canBuild(curLife, candId, cfg, safeDay, {
                baseType: node.baseType,
                faction,
                payer: 'base',
                nationWp: normNationWp,
                ...(typeof curLife.nmStock === 'number'
                  ? { nmStock: curLife.nmStock }
                  : {}),
                nationBuffsCfg,
                admiralBuildTimePct,
              });
              if (!check.ok && check.reason !== 'not_enough_money') continue;
              if (
                check.wpCost >
                Math.max(0, Math.floor(curLife.fundWp ?? 0)) + normNationWp
              ) {
                continue;
              }
              if (
                check.nmCost > 0 &&
                Math.max(0, curLife.nmStock ?? 0) < check.nmCost
              ) {
                continue;
              }
              const failsMoneyOrReserve =
                !check.ok || curLife.fund - check.cost < reserve;
              if (!failsMoneyOrReserve || check.cost <= 0) continue;

              if (
                check.cost <= budgets.normalRemaining &&
                check.cost <= currentNationFund
              ) {
                const res = startBaseBuild(
                  working,
                  node.id,
                  candId,
                  'nation',
                  cfg,
                  safeDay,
                  { allowAnyFaction: true, nationBuffsCfg }
                );
                if (res.ok && res.pilot) {
                  const paid = res.cost ?? check.cost;
                  factionAid.normalSpent += paid;
                  factionAid.buildingGrants.push(grantKey);
                  working = chargeFactionNationFund(
                    res.pilot,
                    faction,
                    paid,
                    safeDay,
                    currentMonth,
                    node.id,
                    'build_aid',
                    ctx?.nationCfg
                  );
                  const existing = curLife.buildings.find(
                    (b) => b.id === candId
                  );
                  const nextLvl =
                    (existing ? Math.max(0, Math.round(existing.level)) : 0) +
                    1;
                  const def = catalogById.get(candId);
                  startedNormalAid.push({
                    buildingId: candId,
                    nameVi: def?.nameVi ?? candId,
                    nameEn: def?.nameEn ?? candId,
                    level: nextLvl,
                    cost: paid,
                  });
                  aidedNormal = true;
                  break;
                }
              } else {
                waitingAtBase = true;
                const availForBase = Math.max(0, curLife.fund - reserve);
                aidAskThisCheck = Math.max(aidAskThisCheck, check.cost);
                shortThisCheck = Math.max(
                  shortThisCheck,
                  Math.max(0, check.cost - availForBase)
                );
              }
            }
            if (!aidedNormal) break;
          }
        }
      }

      // ITEM 3(b): Emergency cash relief (once per base per month while khan_cap)
      if (
        policyCfg.enabled &&
        eff.policy === 'khan_cap' &&
        !factionAid.reliefBases.includes(node.id)
      ) {
        const curState = working.baseStates?.[node.id];
        const curLife = curState?.life;
        if (curState && curLife) {
          const upkeep = computeBaseMonthlyUpkeep(curLife, cfg);
          const targetFund = Math.max(
            0,
            Math.round(aidCfg.reliefUpkeepMonths * upkeep)
          );
          const currentBaseFund = Math.max(0, Math.round(curLife.fund));
          const needed = Math.max(0, targetFund - currentBaseFund);
          if (needed > 0) {
            const budgets = computeAidBudgets(
              working,
              faction,
              factionAid,
              aidCfg,
              ctx?.nationCfg
            );
            const currentNationFund = getFactionNationFund(working, faction);
            const avail = budgets.emergencyRemaining + budgets.normalRemaining;
            const grant = Math.min(needed, avail, currentNationFund);
            if (grant > 0) {
              const fromEmergency = Math.min(grant, budgets.emergencyRemaining);
              const fromNormal = grant - fromEmergency;
              factionAid.emergencySpent += fromEmergency;
              factionAid.normalSpent += fromNormal;
              factionAid.reliefBases.push(node.id);
              working = {
                ...working,
                baseStates: {
                  ...working.baseStates,
                  [node.id]: {
                    ...curState,
                    life: {
                      ...curLife,
                      fund: currentBaseFund + grant,
                    },
                  },
                },
              };
              working = chargeFactionNationFund(
                working,
                faction,
                grant,
                safeDay,
                currentMonth,
                node.id,
                'emergency_aid',
                ctx?.nationCfg
              );
              reliefGiven = grant;
            } else {
              waitingAtBase = true;
              aidAskThisCheck = Math.max(aidAskThisCheck, needed);
              shortThisCheck = Math.max(shortThisCheck, needed);
            }
          }
        }
      }
    }

    const baseSpentThisCheck = startedBasePaid.reduce(
      (acc, s) => acc + s.cost,
      0
    );
    const baseAidThisCheck =
      startedNormalAid.reduce((acc, s) => acc + s.cost, 0) +
      startedEmergencyAid.reduce((acc, s) => acc + s.cost, 0) +
      reliefGiven;

    // Record latest policy/source, lastCheckDay & per-base monthly counters
    working = patchBaseGov(working, node.id, (prev) => {
      const sameMonth = prev?.monthKey === currentMonth;
      return {
        ...(prev ?? {}),
        ...(shouldCheckBuilds ? { lastCheckDay: safeDay } : {}),
        ...(policyCfg.enabled
          ? { lastPolicy: eff.policy, lastPolicySource: eff.source }
          : {}),
        monthKey: currentMonth,
        monthSpentCr:
          (sameMonth ? (prev?.monthSpentCr ?? 0) : 0) + baseSpentThisCheck,
        monthAidCr:
          (sameMonth ? (prev?.monthAidCr ?? 0) : 0) + baseAidThisCheck,
        aidAskCr: shouldCheckBuilds
          ? waitingAtBase
            ? aidAskThisCheck
            : 0
          : sameMonth
            ? (prev?.aidAskCr ?? 0)
            : 0,
        shortCr: shouldCheckBuilds
          ? waitingAtBase
            ? shortThisCheck
            : 0
          : sameMonth
            ? (prev?.shortCr ?? 0)
            : 0,
      };
    });

    const allStartedHere = [
      ...startedBasePaid,
      ...startedNormalAid,
      ...startedEmergencyAid,
    ];
    if (allStartedHere.length > 0) {
      startedBySector[node.id] = allStartedHere;
    }

    if (isAllied) {
      if (waitingAtBase) {
        alliedWaitingCount += 1;
      }
      if (startedBasePaid.length > 0) {
        const baseSpent = startedBasePaid.reduce((acc, s) => acc + s.cost, 0);
        alliedBuiltSet.add(node.id);
        alliedReportTouched = true;
        govReport = upsertGovReportEntry(govReport, currentMonth, (r) => ({
          ...r,
          builds: r.builds + startedBasePaid.length,
          spentCr: r.spentCr + baseSpent,
          bases: alliedBuiltSet.size,
        }));
        // Per-check 'auto_build' stays only in the base's own log (scope: 'base')
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'auto_build',
            scope: 'base',
            listVi: startedBasePaid
              .map((s) => `${s.nameVi} Lv${s.level}`)
              .join(', '),
            listEn: startedBasePaid
              .map((s) => `${s.nameEn} Lv${s.level}`)
              .join(', '),
            cost: baseSpent,
            count: startedBasePaid.length,
          },
        });
      }
      if (startedNormalAid.length > 0) {
        const normalAidCost = startedNormalAid.reduce(
          (acc, s) => acc + s.cost,
          0
        );
        alliedReportTouched = true;
        govReport = upsertGovReportEntry(govReport, currentMonth, (r) => ({
          ...r,
          aids: r.aids + startedNormalAid.length,
          aidCr: r.aidCr + normalAidCost,
        }));
      }
      if (startedEmergencyAid.length > 0 || reliefGiven > 0) {
        const emAidCost = startedEmergencyAid.reduce(
          (acc, s) => acc + s.cost,
          0
        );
        alliedReportTouched = true;
        govReport = upsertGovReportEntry(govReport, currentMonth, (r) => ({
          ...r,
          aids: r.aids + startedEmergencyAid.length,
          aidCr: r.aidCr + emAidCost,
          emergencies: r.emergencies + 1,
          reliefCr: r.reliefCr + reliefGiven,
        }));
        const listVi = startedEmergencyAid
          .map((s) => `${s.nameVi} Lv${s.level}`)
          .join(', ');
        const listEn = startedEmergencyAid
          .map((s) => `${s.nameEn} Lv${s.level}`)
          .join(', ');
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_emergency_aid',
            scope: 'nation',
            ...(listVi ? { listVi, listEn } : {}),
            ...(reliefGiven > 0 ? { reliefCr: reliefGiven } : {}),
          },
        });
      }
    }
  }

  if (alliedReportTouched || alliedWaitingCount > 0) {
    govReport = upsertGovReportEntry(govReport, currentMonth, (r) => ({
      ...r,
      waiting: alliedWaitingCount,
    }));
  }

  aidState.alliedBuiltSectors = Array.from(alliedBuiltSet);
  const cleanAidState = sanitizePilotGovAidState(aidState);
  working = {
    ...working,
    ...(govReport.length > 0 ? { govReport } : {}),
    ...(cleanAidState !== undefined ? { govAidState: cleanAidState } : {}),
  };

  if (emittedNews.length > 0) {
    const newsCap = Math.max(0, Math.floor(cfg.newsSize));
    const merged = [...(working.worldNews ?? []), ...emittedNews];
    const nextWorldNews =
      newsCap === 0
        ? []
        : merged.length > newsCap
          ? merged.slice(merged.length - newsCap)
          : merged;
    working = {
      ...working,
      worldNews: nextWorldNews,
    };
  }

  return { pilot: working, news: emittedNews, startedBySector };
}

/**
 * ITEM 5 (1b) + ITEM 4 (1d): UI helper exposing current base government auto-build state,
 * crew usage, CR reserve, next planned build, wait reason, and active policy metadata.
 */
export function getGovernmentStatus(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext
): GovernmentStatus {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
  const node = getMapNodeById(sectorId);
  const state = pilot.baseStates?.[sectorId];
  const life = state?.life;
  if (!node || !state || !life) {
    return {
      on: false,
      crewsTotal: 0,
      crewsBusy: 0,
      reserve: 0,
      next: null,
      waitReason: 'off',
      policy: 'phat_trien',
      source: 'auto',
      manualPolicy: null,
      manualUntilDay: null,
      emergencyReason: null,
      policyChangedBy: 'government',
    };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const crewsTotal = getBaseBuildCrews(life, node.baseType, cfg);
  const crewsBusy = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const eff = getEffectivePolicy(pilot, sectorId, day, cfg, ctx);
  const activeManual = getActiveAlliedManual(
    state,
    day,
    daysPerMonth,
    policyCfg.overrideMinDays
  );
  const reserve =
    policyCfg.enabled && eff.policy === 'khan_cap'
      ? getEmergencyReserve(life, cfg)
      : getBuildReserve(life, node, state, cfg);

  const manualPolicy: BaseGovManualPolicyId | null =
    activeManual?.policy ?? null;
  const manualUntilDay: number | null = activeManual?.untilDay ?? null;
  const emergencyReason: BaseGovEmergencyReason | null =
    eff.source === 'emergency' ? eff.emergencyReason : null;
  const policyChangedBy: 'commander' | 'government' =
    eff.source === 'commander' ? 'commander' : 'government';
  const policyChangedReason: BaseGovPolicyChangeReason | undefined =
    eff.source === 'emergency'
      ? (eff.emergencyReason ?? 'attack')
      : eff.source === 'auto'
      ? life.gov?.policyChangedReason
      : undefined;
  const policyMeta = {
    policyChangedBy,
    ...(policyChangedReason !== undefined ? { policyChangedReason } : {}),
  };

  const baseEnabled = cfg.switches.buildings && ab.enabled;
  const on =
    baseEnabled &&
    (policyCfg.enabled
      ? eff.source === 'emergency' || !eff.autoBuildOff
      : life.gov?.autoBuild !== false &&
        life.gov?.manual?.autoBuildOff !== true);

  if (!on) {
    return {
      on: false,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: 'off',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
      ...policyMeta,
    };
  }

  if (policyCfg.enabled && eff.policy === 'tiet_kiem') {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: eff.source === 'auto' ? 'money' : 'nothing',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
      ...policyMeta,
    };
  }

  if (crewsBusy >= crewsTotal) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: 'crews',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
      ...policyMeta,
    };
  }

  const pick = pickNextBuild(
    pilot,
    node,
    state,
    day,
    cfg,
    nationBuffsCfg,
    ctx,
    policyCfg.enabled ? eff : undefined
  );
  if (pick.action === 'build' && pick.buildingId) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: {
        buildingId: pick.buildingId,
        level: pick.level ?? 1,
        cost: pick.cost ?? 0,
      },
      waitReason: null,
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
      ...policyMeta,
    };
  }
  if (pick.action === 'wait_money' && pick.buildingId) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: {
        buildingId: pick.buildingId,
        level: pick.level ?? 1,
        cost: pick.cost ?? 0,
      },
      waitReason: 'money',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
      ...policyMeta,
    };
  }

  return {
    on: true,
    crewsTotal,
    crewsBusy,
    reserve,
    next: null,
    waitReason: 'nothing',
    policy: eff.policy,
    source: eff.source,
    manualPolicy,
    manualUntilDay,
    emergencyReason,
    ...policyMeta,
  };
}

/**
 * AUTO-BUILD-1e: Pure helper returning compact per-base government summary
 * for the given world day. Absent fields or older monthKey read as 0.
 */
export function getBaseGovLine(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext,
  lang: 'vi' | 'en' = 'vi'
): BaseGovLine {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const safeDay = Math.max(0, Math.floor(day));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const currentMonth = Math.floor(safeDay / daysPerMonth) + 1;
  const pilotAtDay: PilotAccount = {
    ...pilot,
    worldClock: {
      ...(pilot.worldClock ?? {
        worldDay: safeDay,
        lastTickAt: null,
        speedMode: 'normal',
        secondsPerDay: 60,
        paused: false,
      }),
      worldDay: safeDay,
    },
  };
  const status = getGovernmentStatus(
    pilotAtDay,
    sectorId,
    cfg,
    nationBuffsCfg,
    ctx
  );
  const life = pilot.baseStates?.[sectorId]?.life;
  const gov = life?.gov;
  const sameMonth = gov?.monthKey === currentMonth;
  const fund = Math.max(0, Math.round(life?.fund ?? 0));
  const spent = sameMonth ? Math.max(0, Math.round(gov?.monthSpentCr ?? 0)) : 0;
  const aid = sameMonth ? Math.max(0, Math.round(gov?.monthAidCr ?? 0)) : 0;
  const aidAsk = sameMonth ? Math.max(0, Math.round(gov?.aidAskCr ?? 0)) : 0;
  const short = sameMonth ? Math.max(0, Math.round(gov?.shortCr ?? 0)) : 0;
  let nextName: string | null = null;
  if (status.next) {
    const def = cfg.buildings.catalog.find(
      (d) => d.id === status.next!.buildingId
    );
    nextName = def
      ? lang === 'en'
        ? def.nameEn
        : def.nameVi
      : status.next.buildingId;
  }
  return {
    policy: status.policy,
    source: status.source,
    building: status.crewsBusy,
    waitReason: status.waitReason,
    fund,
    spent,
    aid,
    aidAsk,
    short,
    nextName,
  };
}
