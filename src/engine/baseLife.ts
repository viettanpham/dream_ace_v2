import { getPrebuiltBuildingsForTier } from '../data/baseBuildings';
import { rollBaseTraits } from '../data/baseTraits';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseBuffsConfig,
  BaseCaptureConfig,
  BaseFaction,
  BaseHistoryDayPoint,
  BaseHistoryMonthPoint,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeGovState,
  BaseLifeHistory,
  BaseLifeLastGearMonth,
  BaseLifeLastJobsGroupEntry,
  BaseLifeLastJobsMonth,
  BaseLifeLastNmMonth,
  BaseLifeLastPopMonth,
  BaseLifePopMonthCounters,
  BaseLifePopSituationKey,
  BaseLifeSecMonthCounters,
  BaseLifeSecurityBand,
  BaseLifeSecurityJumpsConfig,
  BaseLifeState,
  BaseLifeTaxMode,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BaseTypesConfig,
  BuildingJobGroup,
  ForceCommitConfig,
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
  WorldNewsKind,
  WorldTimeConfig,
} from '../types/game';
import {
  ALL_JOB_GROUPS,
  DEFAULT_BASE_LIFE_CONFIG,
  DEFAULT_BASE_LIFE_SECURITY_V2,
  getTierPopCap,
  NANO_MAX_STORAGE,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeMigration2Config,
  sanitizeBaseLifeMoodConfig,
  sanitizeCapitalScaleConfig,
} from './baseLifeConfig';
export { getTierPopCap } from './baseLifeConfig';
import { computeBuildingJobAllocations } from './baseJobs';
import {
  applyPopulationDeltasToSettled,
  ensureBaseSettledInitialized,
  resolvePolicyWelfareCancelPct,
  stepBaseHappiness,
} from './residentMood';
import {
  ensurePilotResidents,
  generateOutsideRefugeesForDay,
  getReputationAttractionBonusPct,
  isBaseWarFront,
  mergeTransitEntry,
  processResidentTransitArrivals,
  routeBaseLeaversForDay,
} from './residentMigration';
import {
  getCampEffectsForBase,
  maybeQueueCampAutoUpgrade,
  maybeRequestCampRelief,
  runDailyCampStep,
} from './refugeeCamp';
import {
  runGovernmentAutoSocialCampaigns,
  tickSocialFundCampaignsForDay,
} from './socialFundCampaign';
import {
  runDailyRelocationStep,
  runMinistryAutoRelocation,
} from './relocation';
import { getBaseEffectivePopCap, getCapitalMkFloor } from './capitalScale';
import {
  completeFinishedBuildingsForLife,
  ensureCoreBuildingsOnLife,
  ensureTramVanTaiOnLife,
} from './baseBuildingsEngine';
import { runBaseGovernment } from './baseGovernment';
import { tickTakeoversForDay } from './baseCapture';
import {
  applyReductionFloor,
  checkDailyCapitalGuardTrigger,
  getSupportRecruitCostPct,
} from './nationBuffs';
import {
  computeBaseSiegePctForHistory,
  registerFleetSupportProvider,
  resolveClashesForDay,
} from './baseClashes';
import {
  computeBaseMonthlyCrShare,
  computeRecruitTravelDays,
  tryAutoRefillBaseGarrison,
} from './baseEconomy';
import {
  refreshBaseEffects,
  sanitizeBaseEffectRows,
  sumEffectRows,
} from './baseEffects';
import {
  recoverPoolForDay,
  recoverSpareSlotsForDay,
  sanitizeRecoveryPool,
  sanitizeSpareDamagedUntil,
} from './gearRecovery';
import {
  applyMissionBattleWin,
  refreshBaseMissionsForDay,
} from './baseMissions';
import {
  createDefaultBaseAutoOrders,
  tickAutoMissionsForDay,
} from './autoMissions';
import { getBaseModifiers } from './baseModifiers';
import {
  ensureLifeLocalAndPatrolSquads,
  sanitizeForceCommitReservations,
  syncBaseSquadGrowth,
  tickForceCommitManagerAutoForDay,
} from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  getEligibleFleetsForSector,
  tickFleetsForDayWithEvents,
} from './fleets';
import {
  getBaseAdmiralMods,
  tickAdmiralTrainingForMonth,
} from './admirals';
import { runDailyFleetCommandPassWithEvents } from './fleetCommand';
import { FLEET_SUPPORT_CLASH_PROVIDER } from './fleetSupport';
import './detachments';
import './taskForces';
import { tickGearTransfersForDay } from './travel';
import { processManagerTransferArrivals } from './managers';
import { syncEnemyManagers } from './enemyFaction';
import { sanitizeNationConfig, sanitizeNationInitConfig } from './nationConfig';
import { expireInbox } from './nationInbox';
import { runStorytellerForDay } from './worldOps';
import { tickWorldFxForDay } from './worldFx';
import { runAutoDeployOrder } from './autoDeployAll';
import { tickBaseReinforcementsForDay } from './baseReinforce';
import {
  sanitizeBaseFreelancersState,
  tickCivilForceForDay,
  tickCivilForceForMonth,
} from './civilForce';
import { runSupplyConvoysForDay } from './supplyConvoys';
import { runFleetEventsForDay } from './fleetEvents';
import {
  sanitizeGearStockBuckets,
  tickGearMarketAutoForDay,
  tickGearShipmentsForDay,
} from './gearMarket';
import { runDailyCruiseMissileAutoFire } from './cruiseMissile';
import {
  getEventSecurityPresenceForMonth,
  tickMonthlyWorldAndNationEvents,
} from './event3';
import { tickBaseEventsForDay } from './baseEvents';
import type { RaidStrikeResult } from './mapWorld';

registerFleetSupportProvider(FLEET_SUPPORT_CLASH_PROVIDER);

const VALID_MISSION_KINDS: ReadonlySet<BaseMissionKind> = new Set([
  'tuan_tra',
  'ho_tong',
  'ho_tong_gear',
  'trinh_sat',
  'truy_quet',
  'chong_pha_hoai',
  'phan_cong',
  'chan_doan_dich',
  'sao_huyet',
  'tau_me',
]);

const VALID_NEWS_KINDS: ReadonlySet<WorldNewsKind> = new Set([
  'security_band',
  'pop_milestone',
  'supply_low',
  'skirmish',
  'raid',
  'garrison',
  'building',
  'economy',
  'mission',
  'managers',
  'policy',
  'enemy_leader',
  'intel',
  'world_level',
  'capture',
  'takeover',
  'nation_buff',
  'guardian_killed',
  'fleet',
  'trade',
  'world_op',
  'residents',
  'cruise_missile',
  'convoy',
  'fleet_event',
  'gear_shipment',
]);

const INITIAL_OWNER_THREAT_BASELINE = 25;
const NEUTRAL_BASE_SECURITY_SCORE = 40;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeGarrisonState(raw: unknown): BaseLifeGarrisonState {
  return sanitizeRecoveryPool(raw);
}

function sanitizeBuildingStates(raw: unknown): BaseLifeBuildingState[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BaseLifeBuildingState[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const b = item as Partial<BaseLifeBuildingState>;
    const id = typeof b.id === 'string' ? b.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const level =
      typeof b.level === 'number' && Number.isFinite(b.level)
        ? Math.max(0, Math.round(b.level))
        : 0;
    const doneDay =
      typeof b.doneDay === 'number' && Number.isFinite(b.doneDay) && b.doneDay >= 0
        ? Math.floor(b.doneDay)
        : null;
    const buildPayer =
      b.buildPayer === 'base' ||
      b.buildPayer === 'commander' ||
      b.buildPayer === 'nation'
        ? b.buildPayer
        : undefined;
    const buildCost =
      typeof b.buildCost === 'number' && Number.isFinite(b.buildCost) && b.buildCost >= 0
        ? Math.round(b.buildCost)
        : undefined;
    const buildDays =
      typeof b.buildDays === 'number' && Number.isFinite(b.buildDays) && b.buildDays >= 0
        ? Math.round(b.buildDays)
        : undefined;
    const buildNmCost =
      typeof b.buildNmCost === 'number' &&
      Number.isFinite(b.buildNmCost) &&
      b.buildNmCost >= 0
        ? Math.round(b.buildNmCost)
        : undefined;
    const buildWpCost =
      typeof b.buildWpCost === 'number' &&
      Number.isFinite(b.buildWpCost) &&
      b.buildWpCost >= 0
        ? Math.round(b.buildWpCost)
        : undefined;
    const buildWpNationPaid =
      typeof b.buildWpNationPaid === 'number' &&
      Number.isFinite(b.buildWpNationPaid) &&
      b.buildWpNationPaid >= 0
        ? Math.round(b.buildWpNationPaid)
        : undefined;
    const buildWpCommanderPaid =
      typeof b.buildWpCommanderPaid === 'number' &&
      Number.isFinite(b.buildWpCommanderPaid) &&
      b.buildWpCommanderPaid >= 0
        ? Math.round(b.buildWpCommanderPaid)
        : undefined;
    out.push({
      id,
      level,
      doneDay,
      ...(typeof b.prebuilt === 'boolean' ? { prebuilt: b.prebuilt } : {}),
      ...(buildPayer !== undefined ? { buildPayer } : {}),
      ...(buildCost !== undefined ? { buildCost } : {}),
      ...(buildDays !== undefined ? { buildDays } : {}),
      ...(buildNmCost !== undefined ? { buildNmCost } : {}),
      ...(buildWpCost !== undefined ? { buildWpCost } : {}),
      ...(buildWpNationPaid !== undefined ? { buildWpNationPaid } : {}),
      ...(buildWpCommanderPaid !== undefined ? { buildWpCommanderPaid } : {}),
    });
  }
  return out;
}

function sanitizeBaseMissions(raw: unknown): BaseMission[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: BaseMission[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Partial<BaseMission>;
    const id = typeof m.id === 'string' ? m.id.trim() : '';
    if (!id || seen.has(id)) continue;
    if (
      typeof m.kind !== 'string' ||
      !VALID_MISSION_KINDS.has(m.kind as BaseMissionKind)
    ) {
      continue;
    }
    const expiresDay =
      typeof m.expiresDay === 'number' &&
      Number.isFinite(m.expiresDay) &&
      m.expiresDay >= 0
        ? Math.floor(m.expiresDay)
        : -1;
    if (expiresDay < 0) continue;
    const targetId =
      typeof m.targetId === 'string' && m.targetId.trim().length > 0
        ? m.targetId.trim()
        : undefined;
    const size =
      typeof m.size === 'number' && Number.isFinite(m.size) && m.size >= 1
        ? Math.floor(m.size)
        : undefined;
    const rewardCredits =
      typeof m.rewardCredits === 'number' &&
      Number.isFinite(m.rewardCredits) &&
      m.rewardCredits >= 0
        ? Math.round(m.rewardCredits)
        : 0;
    const rewardWp =
      typeof m.rewardWp === 'number' &&
      Number.isFinite(m.rewardWp) &&
      m.rewardWp >= 0
        ? Math.round(m.rewardWp)
        : 0;
    const opId =
      typeof m.opId === 'string' && m.opId.trim().length > 0
        ? m.opId.trim()
        : undefined;
    const convoyId =
      typeof m.convoyId === 'string' && m.convoyId.trim().length > 0
        ? m.convoyId.trim()
        : undefined;
    const fleetEventId =
      typeof m.fleetEventId === 'string' && m.fleetEventId.trim().length > 0
        ? m.fleetEventId.trim()
        : undefined;
    const gearShipmentId =
      typeof m.gearShipmentId === 'string' && m.gearShipmentId.trim().length > 0
        ? m.gearShipmentId.trim()
        : undefined;
    const forceCount =
      typeof m.forceCount === 'number' &&
      Number.isFinite(m.forceCount) &&
      m.forceCount >= 0
        ? Math.round(m.forceCount)
        : undefined;
    const rewardMult =
      typeof m.rewardMult === 'number' &&
      Number.isFinite(m.rewardMult) &&
      m.rewardMult > 0
        ? m.rewardMult
        : undefined;
    seen.add(id);
    out.push({
      id,
      kind: m.kind as BaseMissionKind,
      ...(targetId !== undefined ? { targetId } : {}),
      ...(opId !== undefined ? { opId } : {}),
      ...(convoyId !== undefined ? { convoyId } : {}),
      ...(fleetEventId !== undefined ? { fleetEventId } : {}),
      ...(gearShipmentId !== undefined ? { gearShipmentId } : {}),
      ...(forceCount !== undefined ? { forceCount } : {}),
      ...(rewardMult !== undefined ? { rewardMult } : {}),
      expiresDay,
      ...(size !== undefined ? { size } : {}),
      rewardCredits,
      rewardWp,
    });
  }
  return out.length > 0 ? out : undefined;
}

export const BASE_HISTORY_DAYS_CAP = 30;
export const BASE_HISTORY_MONTHS_CAP = 6;

export function sanitizeBaseLifeHistory(
  raw: unknown
): BaseLifeHistory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<BaseLifeHistory>;
  const dayMap = new Map<number, BaseHistoryDayPoint>();
  if (Array.isArray(src.days)) {
    for (const item of src.days) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Partial<BaseHistoryDayPoint>;
      if (
        typeof p.day !== 'number' ||
        !Number.isFinite(p.day) ||
        p.day < 0 ||
        typeof p.hpPct !== 'number' ||
        !Number.isFinite(p.hpPct) ||
        typeof p.shieldPct !== 'number' ||
        !Number.isFinite(p.shieldPct)
      ) {
        continue;
      }
      const day = Math.floor(p.day);
      dayMap.set(day, {
        day,
        hpPct: round2(clamp(p.hpPct, 0, 100)),
        shieldPct: round2(clamp(p.shieldPct, 0, 100)),
      });
    }
  }
  const days = Array.from(dayMap.values())
    .sort((a, b) => a.day - b.day)
    .slice(-BASE_HISTORY_DAYS_CAP);

  const monthMap = new Map<number, BaseHistoryMonthPoint>();
  if (Array.isArray(src.months)) {
    for (const item of src.months) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Partial<BaseHistoryMonthPoint>;
      if (
        typeof p.month !== 'number' ||
        !Number.isFinite(p.month) ||
        p.month < 1
      ) {
        continue;
      }
      const month = Math.floor(p.month);
      const crIn =
        typeof p.crIn === 'number' && Number.isFinite(p.crIn)
          ? Math.max(0, Math.round(p.crIn))
          : 0;
      const crOut =
        typeof p.crOut === 'number' && Number.isFinite(p.crOut)
          ? Math.max(0, Math.round(p.crOut))
          : 0;
      const wpIn =
        typeof p.wpIn === 'number' && Number.isFinite(p.wpIn)
          ? Math.max(0, Math.round(p.wpIn))
          : 0;
      monthMap.set(month, { month, crIn, crOut, wpIn });
    }
  }
  const months = Array.from(monthMap.values())
    .sort((a, b) => a.month - b.month)
    .slice(-BASE_HISTORY_MONTHS_CAP);

  if (days.length === 0 && months.length === 0) return undefined;
  return { days, months };
}

export function appendBaseHistoryDay(
  prev: BaseLifeHistory | undefined,
  point: BaseHistoryDayPoint
): BaseLifeHistory {
  const safeDay = Math.max(0, Math.floor(point.day));
  const nextPoint: BaseHistoryDayPoint = {
    day: safeDay,
    hpPct: round2(clamp(point.hpPct, 0, 100)),
    shieldPct: round2(clamp(point.shieldPct, 0, 100)),
  };
  const existing = Array.isArray(prev?.days) ? prev!.days : [];
  const filtered = existing.filter((d) => d.day !== safeDay);
  filtered.push(nextPoint);
  filtered.sort((a, b) => a.day - b.day);
  return {
    days: filtered.slice(-BASE_HISTORY_DAYS_CAP),
    months: Array.isArray(prev?.months) ? prev!.months : [],
  };
}

export function appendBaseHistoryMonth(
  prev: BaseLifeHistory | undefined,
  point: BaseHistoryMonthPoint
): BaseLifeHistory {
  const safeMonth = Math.max(1, Math.floor(point.month));
  const nextPoint: BaseHistoryMonthPoint = {
    month: safeMonth,
    crIn: Math.max(0, Math.round(point.crIn)),
    crOut: Math.max(0, Math.round(point.crOut)),
    wpIn: Math.max(0, Math.round(point.wpIn)),
  };
  const existing = Array.isArray(prev?.months) ? prev!.months : [];
  const filtered = existing.filter((m) => m.month !== safeMonth);
  filtered.push(nextPoint);
  filtered.sort((a, b) => a.month - b.month);
  return {
    days: Array.isArray(prev?.days) ? prev!.days : [],
    months: filtered.slice(-BASE_HISTORY_MONTHS_CAP),
  };
}

export function sanitizeBaseLifeState(
  raw: unknown,
  baseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): BaseLifeState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<BaseLifeState>;
  const tierCount = Math.max(1, cfg.tiers.length);
  const defaultTier = cfg.startTierByType[baseType] ?? 1;
  const tier =
    typeof src.tier === 'number' && Number.isFinite(src.tier)
      ? clamp(Math.round(src.tier), 1, tierCount)
      : clamp(defaultTier, 1, tierCount);
  const effectRows = sanitizeBaseEffectRows(src.effectRows);
  const supplyCapBonus =
    effectRows && effectRows.length > 0
      ? (sumEffectRows(effectRows).active.supplyCapPlus ?? 0)
      : 0;
  const maxSupply = Math.max(0, 100 + supplyCapBonus);
  const pop =
    typeof src.pop === 'number' && Number.isFinite(src.pop)
      ? Math.max(0, Math.round(src.pop))
      : 0;
  const popCarry =
    typeof src.popCarry === 'number' && Number.isFinite(src.popCarry)
      ? clamp(src.popCarry, 0, 1)
      : 0;
  const supply =
    typeof src.supply === 'number' && Number.isFinite(src.supply)
      ? round2(clamp(src.supply, 0, maxSupply))
      : cfg.supply.start;
  const score =
    typeof src.score === 'number' && Number.isFinite(src.score)
      ? round2(clamp(src.score, 0, 100))
      : NEUTRAL_BASE_SECURITY_SCORE;
  const security =
    typeof src.security === 'number' && Number.isFinite(src.security)
      ? clamp(Math.round(src.security), 0, 100000)
      : undefined;
  const rawSecMonth =
    src.secMonth && typeof src.secMonth === 'object'
      ? (src.secMonth as Partial<BaseLifeSecMonthCounters>)
      : undefined;
  const secMonth: BaseLifeSecMonthCounters | undefined = rawSecMonth
    ? {
        patrolSorties:
          typeof rawSecMonth.patrolSorties === 'number' &&
          Number.isFinite(rawSecMonth.patrolSorties) &&
          rawSecMonth.patrolSorties >= 0
            ? Math.floor(rawSecMonth.patrolSorties)
            : 0,
        pirateSorties:
          typeof rawSecMonth.pirateSorties === 'number' &&
          Number.isFinite(rawSecMonth.pirateSorties) &&
          rawSecMonth.pirateSorties >= 0
            ? Math.floor(rawSecMonth.pirateSorties)
            : 0,
        wins:
          typeof rawSecMonth.wins === 'number' &&
          Number.isFinite(rawSecMonth.wins) &&
          rawSecMonth.wins >= 0
            ? Math.floor(rawSecMonth.wins)
            : 0,
        raided:
          typeof rawSecMonth.raided === 'number' &&
          Number.isFinite(rawSecMonth.raided) &&
          rawSecMonth.raided >= 0
            ? Math.floor(rawSecMonth.raided)
            : 0,
        lost:
          typeof rawSecMonth.lost === 'number' &&
          Number.isFinite(rawSecMonth.lost) &&
          rawSecMonth.lost >= 0
            ? Math.floor(rawSecMonth.lost)
            : 0,
        pirateUnanswered:
          typeof rawSecMonth.pirateUnanswered === 'number' &&
          Number.isFinite(rawSecMonth.pirateUnanswered) &&
          rawSecMonth.pirateUnanswered >= 0
            ? Math.floor(rawSecMonth.pirateUnanswered)
            : 0,
      }
    : undefined;
  const traits = Array.isArray(src.traits)
    ? Array.from(
        new Set(
          src.traits
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim())
        )
      )
    : [];
  const fund =
    typeof src.fund === 'number' && Number.isFinite(src.fund)
      ? Math.round(src.fund)
      : 0;
  const fundWp =
    typeof src.fundWp === 'number' && Number.isFinite(src.fundWp)
      ? Math.max(0, Math.round(src.fundWp))
      : undefined;
  const nmStock =
    typeof src.nmStock === 'number' && Number.isFinite(src.nmStock)
      ? Math.max(0, Math.min(NANO_MAX_STORAGE, Math.round(src.nmStock)))
      : undefined;
  const rawLastNm =
    src.lastNmMonth && typeof src.lastNmMonth === 'object'
      ? (src.lastNmMonth as Partial<BaseLifeLastNmMonth>)
      : undefined;
  const nonNegNm = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0
      ? Math.min(NANO_MAX_STORAGE, Math.round(v))
      : 0;
  const signedNm = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(-NANO_MAX_STORAGE, Math.min(NANO_MAX_STORAGE, Math.round(v)))
      : 0;
  const lastNmMonth: BaseLifeLastNmMonth | undefined = rawLastNm
    ? {
        mined: nonNegNm(rawLastNm.mined),
        industry: nonNegNm(rawLastNm.industry),
        loot: nonNegNm(rawLastNm.loot),
        shared: signedNm(rawLastNm.shared),
        spent: nonNegNm(rawLastNm.spent),
        sold: nonNegNm(rawLastNm.sold),
        ...(typeof rawLastNm.month === 'number' &&
        Number.isFinite(rawLastNm.month) &&
        rawLastNm.month >= 0
          ? { month: Math.floor(rawLastNm.month) }
          : {}),
      }
    : undefined;
  const rawLastGear =
    src.lastGearMonth && typeof src.lastGearMonth === 'object'
      ? (src.lastGearMonth as Partial<BaseLifeLastGearMonth>)
      : undefined;
  const nonNegGearStat = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0
      ? Math.min(999_999_999, Math.round(v))
      : 0;
  const lastGearMonth: BaseLifeLastGearMonth | undefined = rawLastGear
    ? {
        made: nonNegGearStat(rawLastGear.made),
        toGarrison: nonNegGearStat(rawLastGear.toGarrison),
        sent: nonNegGearStat(rawLastGear.sent),
        sold: nonNegGearStat(rawLastGear.sold),
        spentCr: nonNegGearStat(rawLastGear.spentCr),
        spentNm: nonNegGearStat(rawLastGear.spentNm),
        subsidy: nonNegGearStat(rawLastGear.subsidy),
      }
    : undefined;
  const rawBm =
    src.battleMonth && typeof src.battleMonth === 'object'
      ? src.battleMonth
      : undefined;
  const battleMonth =
    rawBm && typeof rawBm.month === 'number' && Number.isFinite(rawBm.month)
      ? {
          month: Math.max(0, Math.floor(rawBm.month)),
          cr:
            typeof rawBm.cr === 'number' && Number.isFinite(rawBm.cr)
              ? Math.max(0, Math.round(rawBm.cr))
              : 0,
          wp:
            typeof rawBm.wp === 'number' && Number.isFinite(rawBm.wp)
              ? Math.max(0, Math.round(rawBm.wp))
              : 0,
          n:
            typeof rawBm.n === 'number' && Number.isFinite(rawBm.n)
              ? Math.max(0, Math.floor(rawBm.n))
              : 0,
        }
      : undefined;
  const lastUpdateDay =
    typeof src.lastUpdateDay === 'number' &&
    Number.isFinite(src.lastUpdateDay) &&
    src.lastUpdateDay >= 0
      ? Math.floor(src.lastUpdateDay)
      : 0;
  const lastPopMilestonePct =
    typeof src.lastPopMilestonePct === 'number' &&
    Number.isFinite(src.lastPopMilestonePct)
      ? clamp(Math.floor(src.lastPopMilestonePct / 10) * 10, 0, 100)
      : undefined;
  const buildsStarted =
    typeof src.buildsStarted === 'number' &&
    Number.isFinite(src.buildsStarted) &&
    src.buildsStarted >= 0
      ? Math.floor(src.buildsStarted)
      : undefined;
  const autoRefill =
    typeof src.autoRefill === 'boolean' ? src.autoRefill : undefined;
  const missions = sanitizeBaseMissions(src.missions);
  const intelUntil =
    typeof src.intelUntil === 'number' &&
    Number.isFinite(src.intelUntil) &&
    src.intelUntil >= 0
      ? Math.floor(src.intelUntil)
      : undefined;
  const intelLv2Until =
    typeof src.intelLv2Until === 'number' &&
    Number.isFinite(src.intelLv2Until) &&
    src.intelLv2Until >= 0
      ? Math.floor(src.intelLv2Until)
      : undefined;

  const sanitizePopCounters = (
    rawVal: unknown
  ): BaseLifePopMonthCounters | undefined => {
    if (!rawVal || typeof rawVal !== 'object') return undefined;
    const obj = rawVal as Partial<BaseLifePopMonthCounters>;
    const num = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
    return {
      born: num(obj.born),
      died: num(obj.died),
      arrived: num(obj.arrived),
      left: num(obj.left),
      ...(obj.refugeesIn !== undefined ? { refugeesIn: num(obj.refugeesIn) } : {}),
      ...(obj.refugeesRefused !== undefined
        ? { refugeesRefused: num(obj.refugeesRefused) }
        : {}),
      ...(obj.movedOut !== undefined ? { movedOut: num(obj.movedOut) } : {}),
      ...(obj.movedIn !== undefined ? { movedIn: num(obj.movedIn) } : {}),
    };
  };
  const popMonth = sanitizePopCounters(src.popMonth);
  const rawLastPopMonth =
    src.lastPopMonth && typeof src.lastPopMonth === 'object'
      ? (src.lastPopMonth as Partial<BaseLifeLastPopMonth>)
      : undefined;
  const baseLastPop = sanitizePopCounters(rawLastPopMonth);
  const lastPopMonth: BaseLifeLastPopMonth | undefined = baseLastPop
    ? {
        ...baseLastPop,
        ...(typeof rawLastPopMonth?.endPop === 'number' &&
        Number.isFinite(rawLastPopMonth.endPop) &&
        rawLastPopMonth.endPop >= 0
          ? { endPop: Math.round(rawLastPopMonth.endPop) }
          : {}),
        ...(typeof rawLastPopMonth?.monthIndex === 'number' &&
        Number.isFinite(rawLastPopMonth.monthIndex) &&
        rawLastPopMonth.monthIndex >= 1
          ? { monthIndex: Math.floor(rawLastPopMonth.monthIndex) }
          : {}),
      }
    : undefined;

  const capitalScaled =
    typeof src.capitalScaled === 'boolean' ? src.capitalScaled : undefined;
  const mkFloor =
    typeof src.mkFloor === 'number' &&
    Number.isFinite(src.mkFloor) &&
    src.mkFloor >= 0
      ? Math.floor(src.mkFloor)
      : undefined;
  const gov = sanitizeBaseLifeGov(src.gov);
  const chiVienKeepPct =
    typeof src.chiVienKeepPct === 'number' && Number.isFinite(src.chiVienKeepPct)
      ? clamp(Math.round(src.chiVienKeepPct), 0, 100)
      : undefined;

  // P2-3: Optional jobs/tax/welfare fields
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  let tax: Partial<Record<BuildingJobGroup, number>> | undefined;
  if (src.tax && typeof src.tax === 'object') {
    const cleanTax: Partial<Record<BuildingJobGroup, number>> = {};
    for (const g of ALL_JOB_GROUPS) {
      const v = (src.tax as Record<string, unknown>)[g];
      if (typeof v === 'number' && Number.isFinite(v)) {
        cleanTax[g] = clamp(Math.round(v), jobsCfg.localTaxMin, jobsCfg.localTaxMax);
      }
    }
    if (Object.keys(cleanTax).length > 0) tax = cleanTax;
  }
  let taxAuto: Partial<Record<BuildingJobGroup, number>> | undefined;
  if (src.taxAuto && typeof src.taxAuto === 'object') {
    const cleanAuto: Partial<Record<BuildingJobGroup, number>> = {};
    for (const g of ALL_JOB_GROUPS) {
      const v = (src.taxAuto as Record<string, unknown>)[g];
      if (typeof v === 'number' && Number.isFinite(v)) {
        cleanAuto[g] = clamp(Math.round(v), jobsCfg.autoTaxMin, jobsCfg.autoTaxMax);
      }
    }
    if (Object.keys(cleanAuto).length > 0) taxAuto = cleanAuto;
  }
  const welfareLevelPct =
    typeof src.welfareLevelPct === 'number' &&
    Number.isFinite(src.welfareLevelPct)
      ? clamp(Math.round(src.welfareLevelPct), 0, jobsCfg.welfare.maxLevelPct)
      : undefined;
  const welfareManual =
    typeof src.welfareManual === 'boolean' ? src.welfareManual : undefined;

  let lastJobsMonth: BaseLifeLastJobsMonth | undefined;
  if (src.lastJobsMonth && typeof src.lastJobsMonth === 'object') {
    const rawJm = src.lastJobsMonth as Partial<BaseLifeLastJobsMonth>;
    const rawGroups =
      rawJm.groups && typeof rawJm.groups === 'object'
        ? (rawJm.groups as Partial<Record<BuildingJobGroup, Partial<BaseLifeLastJobsGroupEntry>>>)
        : {};
    const cleanGroups = {} as Record<BuildingJobGroup, BaseLifeLastJobsGroupEntry>;
    for (const g of ALL_JOB_GROUPS) {
      const rg = rawGroups[g];
      const mode: BaseLifeTaxMode = rg?.mode === 'manual' ? 'manual' : 'auto';
      cleanGroups[g] = {
        jobs:
          typeof rg?.jobs === 'number' && Number.isFinite(rg.jobs) && rg.jobs >= 0
            ? Math.floor(rg.jobs)
            : 0,
        filled:
          typeof rg?.filled === 'number' && Number.isFinite(rg.filled) && rg.filled >= 0
            ? Math.floor(rg.filled)
            : 0,
        output:
          typeof rg?.output === 'number' && Number.isFinite(rg.output) && rg.output >= 0
            ? round2(rg.output)
            : 0,
        rate:
          typeof rg?.rate === 'number' && Number.isFinite(rg.rate)
            ? clamp(Math.round(rg.rate), 0, 100)
            : jobsCfg.nationalTaxPct[g],
        mode,
        tax:
          typeof rg?.tax === 'number' && Number.isFinite(rg.tax) && rg.tax >= 0
            ? Math.floor(rg.tax)
            : 0,
      };
    }
    lastJobsMonth = {
      workforce:
        typeof rawJm.workforce === 'number' &&
        Number.isFinite(rawJm.workforce) &&
        rawJm.workforce >= 0
          ? Math.floor(rawJm.workforce)
          : 0,
      unemploymentPct:
        typeof rawJm.unemploymentPct === 'number' &&
        Number.isFinite(rawJm.unemploymentPct)
          ? round2(clamp(rawJm.unemploymentPct, 0, 100))
          : 0,
      stoppedBuildings: Array.isArray(rawJm.stoppedBuildings)
        ? rawJm.stoppedBuildings.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        : [],
      groups: cleanGroups,
      taxIncome:
        typeof rawJm.taxIncome === 'number' &&
        Number.isFinite(rawJm.taxIncome) &&
        rawJm.taxIncome >= 0
          ? Math.floor(rawJm.taxIncome)
          : 0,
      welfareCost:
        typeof rawJm.welfareCost === 'number' &&
        Number.isFinite(rawJm.welfareCost) &&
        rawJm.welfareCost >= 0
          ? Math.floor(rawJm.welfareCost)
          : 0,
      ...(typeof rawJm.month === 'number' &&
      Number.isFinite(rawJm.month) &&
      rawJm.month >= 0
        ? { month: Math.floor(rawJm.month) }
        : {}),
    };
  }

  const happiness =
    typeof src.happiness === 'number' && Number.isFinite(src.happiness)
      ? clamp(src.happiness, 0, 100)
      : undefined;
  const settled =
    typeof src.settled === 'number' && Number.isFinite(src.settled)
      ? Math.max(0, Math.floor(src.settled))
      : undefined;
  const cohorts = Array.isArray(src.cohorts)
    ? src.cohorts.map((c) =>
        typeof c === 'number' && Number.isFinite(c) ? Math.max(0, Math.floor(c)) : 0
      )
    : undefined;
  const unrest =
    typeof src.unrest === 'number' && Number.isFinite(src.unrest)
      ? Math.max(0, Math.floor(src.unrest))
      : undefined;
  const settledV1Applied = src.settledV1Applied === true ? true : undefined;
  let refugeePolicy: BaseLifeState['refugeePolicy'] = undefined;
  if (src.refugeePolicy && typeof src.refugeePolicy === 'object') {
    const rp = src.refugeePolicy as Partial<NonNullable<BaseLifeState['refugeePolicy']>>;
    const mode = rp.mode === 'manual' ? 'manual' : 'auto';
    const value =
      rp.value === 'nhan_dao' || rp.value === 'dong_cua' || rp.value === 'can_bang'
        ? rp.value
        : 'can_bang';
    const loyaltyDelta =
      typeof rp.loyaltyDelta === 'number' && Number.isFinite(rp.loyaltyDelta)
        ? clamp(rp.loyaltyDelta, -100, 100)
        : undefined;
    const loyaltyMonthsLeft =
      typeof rp.loyaltyMonthsLeft === 'number' &&
      Number.isFinite(rp.loyaltyMonthsLeft) &&
      rp.loyaltyMonthsLeft > 0
        ? Math.floor(rp.loyaltyMonthsLeft)
        : undefined;
    refugeePolicy = {
      mode,
      value,
      ...(loyaltyDelta !== undefined && loyaltyMonthsLeft !== undefined
        ? { loyaltyDelta, loyaltyMonthsLeft }
        : {}),
    };
  }
  let camp: BaseLifeState['camp'] = undefined;
  if (src.camp && typeof src.camp === 'object') {
    const rawCamp = src.camp as Partial<NonNullable<BaseLifeState['camp']>>;
    const campPop =
      typeof rawCamp.pop === 'number' && Number.isFinite(rawCamp.pop)
        ? Math.max(0, Math.floor(rawCamp.pop))
        : 0;
    if (campPop > 0) {
      const openedDay =
        typeof rawCamp.openedDay === 'number' && Number.isFinite(rawCamp.openedDay)
          ? Math.max(0, Math.floor(rawCamp.openedDay))
          : 0;
      const deathCarry =
        typeof rawCamp.deathCarry === 'number' &&
        Number.isFinite(rawCamp.deathCarry) &&
        rawCamp.deathCarry > 0
          ? rawCamp.deathCarry
          : undefined;
      const lastReliefMonth =
        typeof rawCamp.lastReliefMonth === 'number' &&
        Number.isFinite(rawCamp.lastReliefMonth) &&
        rawCamp.lastReliefMonth >= 0
          ? Math.floor(rawCamp.lastReliefMonth)
          : undefined;
      camp = {
        pop: campPop,
        openedDay,
        ...(deathCarry !== undefined ? { deathCarry } : {}),
        ...(lastReliefMonth !== undefined ? { lastReliefMonth } : {}),
      };
    }
  }
  const socialFund =
    typeof src.socialFund === 'number' && Number.isFinite(src.socialFund)
      ? Math.max(0, Math.round(src.socialFund))
      : undefined;
  const socialFundPool =
    typeof src.socialFundPool === 'number' && Number.isFinite(src.socialFundPool)
      ? Math.max(0, Math.round(src.socialFundPool))
      : undefined;
  const socialFundPoolYear =
    typeof src.socialFundPoolYear === 'number' &&
    Number.isFinite(src.socialFundPoolYear)
      ? Math.floor(src.socialFundPoolYear)
      : undefined;
  const campSharePct =
    typeof src.campSharePct === 'number' && Number.isFinite(src.campSharePct)
      ? clamp(src.campSharePct, 0, 100)
      : undefined;
  const campShareManual = src.campShareManual === true ? true : undefined;
  let socialFundCampaign: BaseLifeState['socialFundCampaign'] = undefined;
  if (src.socialFundCampaign && typeof src.socialFundCampaign === 'object') {
    const rawC = src.socialFundCampaign as Partial<
      NonNullable<BaseLifeState['socialFundCampaign']>
    >;
    const validPurpose =
      rawC.purpose === 'quoc_phong' ||
      rawC.purpose === 'cuu_tro' ||
      rawC.purpose === 'xay_dung';
    const validBy = rawC.by === 'commander' || rawC.by === 'government';
    if (
      validPurpose &&
      validBy &&
      typeof rawC.startDay === 'number' &&
      Number.isFinite(rawC.startDay) &&
      typeof rawC.endDay === 'number' &&
      Number.isFinite(rawC.endDay)
    ) {
      const startDay = Math.max(0, Math.floor(rawC.startDay));
      const endDay = Math.max(startDay, Math.floor(rawC.endDay));
      const faction =
        rawC.faction === 'allied' || rawC.faction === 'hostile'
          ? rawC.faction
          : undefined;
      socialFundCampaign = {
        purpose: rawC.purpose!,
        by: rawC.by!,
        startDay,
        endDay,
        ...(faction !== undefined ? { faction } : {}),
      };
    }
  }
  const lastSocialCampaignStartDay =
    typeof src.lastSocialCampaignStartDay === 'number' &&
    Number.isFinite(src.lastSocialCampaignStartDay) &&
    src.lastSocialCampaignStartDay >= 0
      ? Math.floor(src.lastSocialCampaignStartDay)
      : undefined;
  let socialFundTags: BaseLifeState['socialFundTags'] = undefined;
  if (src.socialFundTags && typeof src.socialFundTags === 'object') {
    const rawTags = src.socialFundTags as Record<string, unknown>;
    const cleanedTags: NonNullable<BaseLifeState['socialFundTags']> = {};
    for (const k of ['quoc_phong', 'cuu_tro', 'xay_dung'] as const) {
      const v = rawTags[k];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanedTags[k] = Math.round(v);
      }
    }
    if (Object.keys(cleanedTags).length > 0) {
      socialFundTags = cleanedTags;
    }
  }
  let busyFleets: BaseLifeState['busyFleets'] = undefined;
  if (Array.isArray(src.busyFleets) && src.busyFleets.length > 0) {
    const cleanedBusy: NonNullable<BaseLifeState['busyFleets']> = [];
    for (const item of src.busyFleets) {
      if (!item || typeof item !== 'object') continue;
      const b = item as { orderId?: unknown; untilDay?: unknown };
      if (typeof b.orderId !== 'string' || b.orderId.length === 0) continue;
      if (typeof b.untilDay !== 'number' || !Number.isFinite(b.untilDay)) continue;
      cleanedBusy.push({
        orderId: b.orderId,
        untilDay: Math.max(0, Math.floor(b.untilDay)),
      });
    }
    if (cleanedBusy.length > 0) busyFleets = cleanedBusy;
  }

  const eventFund =
    typeof src.eventFund === 'number' && Number.isFinite(src.eventFund)
      ? Math.round(src.eventFund)
      : undefined;
  const shoppingDiscountUsedCr =
    typeof src.shoppingDiscountUsedCr === 'number' &&
    Number.isFinite(src.shoppingDiscountUsedCr) &&
    src.shoppingDiscountUsedCr >= 0
      ? Math.round(src.shoppingDiscountUsedCr)
      : undefined;
  let buildingPausedUntil: Record<string, number> | undefined;
  if (
    src.buildingPausedUntil &&
    typeof src.buildingPausedUntil === 'object' &&
    !Array.isArray(src.buildingPausedUntil)
  ) {
    const cleanedPaused: Record<string, number> = {};
    for (const [k, v] of Object.entries(
      src.buildingPausedUntil as Record<string, unknown>
    )) {
      if (k.trim() && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanedPaused[k.trim()] = Math.floor(v);
      }
    }
    if (Object.keys(cleanedPaused).length > 0) {
      buildingPausedUntil = cleanedPaused;
    }
  }
  const welfareOverrideUntil =
    typeof src.welfareOverrideUntil === 'number' &&
    Number.isFinite(src.welfareOverrideUntil) &&
    src.welfareOverrideUntil >= 0
      ? Math.floor(src.welfareOverrideUntil)
      : undefined;
  const welfareOverridePct =
    typeof src.welfareOverridePct === 'number' &&
    Number.isFinite(src.welfareOverridePct) &&
    src.welfareOverridePct >= 0
      ? Math.round(src.welfareOverridePct)
      : undefined;

  return {
    tier,
    pop,
    popCarry,
    ...(popMonth !== undefined ? { popMonth } : {}),
    ...(lastPopMonth !== undefined ? { lastPopMonth } : {}),
    supply,
    score,
    ...(security !== undefined ? { security } : {}),
    ...(secMonth !== undefined ? { secMonth } : {}),
    traits,
    fund,
    ...(fundWp !== undefined ? { fundWp } : {}),
    ...(nmStock !== undefined ? { nmStock } : {}),
    ...(lastNmMonth !== undefined ? { lastNmMonth } : {}),
    ...(lastGearMonth !== undefined ? { lastGearMonth } : {}),
    ...(tax !== undefined ? { tax } : {}),
    ...(taxAuto !== undefined ? { taxAuto } : {}),
    ...(welfareLevelPct !== undefined ? { welfareLevelPct } : {}),
    ...(welfareManual !== undefined ? { welfareManual } : {}),
    ...(lastJobsMonth !== undefined ? { lastJobsMonth } : {}),
    ...(happiness !== undefined ? { happiness } : {}),
    ...(settled !== undefined ? { settled } : {}),
    ...(cohorts !== undefined ? { cohorts } : {}),
    ...(unrest !== undefined ? { unrest } : {}),
    ...(settledV1Applied !== undefined ? { settledV1Applied } : {}),
    ...(refugeePolicy !== undefined ? { refugeePolicy } : {}),
    ...(camp !== undefined ? { camp } : {}),
    ...(socialFund !== undefined ? { socialFund } : {}),
    ...(socialFundPool !== undefined ? { socialFundPool } : {}),
    ...(socialFundPoolYear !== undefined ? { socialFundPoolYear } : {}),
    ...(campSharePct !== undefined ? { campSharePct } : {}),
    ...(campShareManual !== undefined ? { campShareManual } : {}),
    ...(socialFundCampaign !== undefined ? { socialFundCampaign } : {}),
    ...(lastSocialCampaignStartDay !== undefined
      ? { lastSocialCampaignStartDay }
      : {}),
    ...(socialFundTags !== undefined ? { socialFundTags } : {}),
    ...(busyFleets !== undefined ? { busyFleets } : {}),
    ...(battleMonth !== undefined ? { battleMonth } : {}),
    ...(eventFund !== undefined ? { eventFund } : {}),
    ...(src.freelancers !== undefined
      ? { freelancers: sanitizeBaseFreelancersState(src.freelancers, 0) }
      : {}),
    ...(shoppingDiscountUsedCr !== undefined ? { shoppingDiscountUsedCr } : {}),
    ...(buildingPausedUntil !== undefined ? { buildingPausedUntil } : {}),
    ...(welfareOverrideUntil !== undefined ? { welfareOverrideUntil } : {}),
    ...(welfareOverridePct !== undefined ? { welfareOverridePct } : {}),
    garrison: sanitizeGarrisonState(src.garrison),
    support: sanitizeGarrisonState(src.support),
    ...(src.localSquad !== undefined
      ? { localSquad: sanitizeGarrisonState(src.localSquad) }
      : {}),
    ...(src.patrolSquad !== undefined
      ? { patrolSquad: sanitizeGarrisonState(src.patrolSquad) }
      : {}),
    ...(() => {
      const cleanRes = sanitizeForceCommitReservations(src.reservations);
      return cleanRes ? { reservations: cleanRes } : {};
    })(),
    ...(() => {
      const cleanSpareDmg = sanitizeSpareDamagedUntil(src.spareDamagedUntil);
      return cleanSpareDmg ? { spareDamagedUntil: cleanSpareDmg } : {};
    })(),
    buildings: sanitizeBuildingStates(src.buildings),
    lastUpdateDay,
    ...(lastPopMilestonePct !== undefined ? { lastPopMilestonePct } : {}),
    ...(buildsStarted !== undefined ? { buildsStarted } : {}),
    ...(autoRefill !== undefined ? { autoRefill } : {}),
    ...(missions !== undefined ? { missions } : {}),
    ...(intelUntil !== undefined ? { intelUntil } : {}),
    ...(intelLv2Until !== undefined ? { intelLv2Until } : {}),
    ...(effectRows !== undefined ? { effectRows } : {}),
    ...(capitalScaled !== undefined ? { capitalScaled } : {}),
    ...(mkFloor !== undefined ? { mkFloor } : {}),
    ...(gov !== undefined ? { gov } : {}),
    ...(chiVienKeepPct !== undefined ? { chiVienKeepPct } : {}),
    ...(() => {
      const cleanGearStock = sanitizeGearStockBuckets(src.gearStock);
      return cleanGearStock ? { gearStock: cleanGearStock } : {};
    })(),
    ...(typeof src.gearMarketAuto === 'boolean'
      ? { gearMarketAuto: src.gearMarketAuto }
      : {}),
    ...(typeof src.gearPriceOverridePct === 'number' &&
    Number.isFinite(src.gearPriceOverridePct) &&
    src.gearPriceOverridePct > 0
      ? {
          gearPriceOverridePct: Math.min(
            999_999_999,
            Math.max(1, Math.round(src.gearPriceOverridePct))
          ),
        }
      : {}),
    ...(() => {
      const cleanHistory = sanitizeBaseLifeHistory(src.history);
      return cleanHistory ? { history: cleanHistory } : {};
    })(),
  };
}

/**
 * CV-MID-a ITEM 0: Dynamic daily chi viện home-reserve percentage (both factions),
 * clamped within [cfg.chiVien.keepMinPct, cfg.chiVien.keepMaxPct]:
 * - Start from cfg.chiVien.keepPct (default 30)
 * - +20 per security band worse than Trung bình (bandIndex > 2)
 * - +20 if a pirate incident or raid (underAttack) is active at the sender
 * - +10 per enemy neighbour
 * - -15 if Rất an toàn (bandIndex === 0) and no enemy neighbour
 */
export function computeDailyChiVienKeepPct(
  pilot: Pick<PilotAccount, 'baseStates' | 'pirateIncidents'>,
  sectorId: string,
  faction: BaseFaction,
  score: number,
  underAttack: boolean,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const minPct = clamp(Math.round(cfg.chiVien.keepMinPct ?? 5), 0, 100);
  const maxPct = Math.max(
    minPct,
    clamp(Math.round(cfg.chiVien.keepMaxPct ?? 90), 0, 100)
  );
  let pct = Number.isFinite(cfg.chiVien.keepPct) ? cfg.chiVien.keepPct : 30;

  const bandIndex = getSecurityBand(score, cfg).index;
  if (bandIndex > 2) {
    pct += (bandIndex - 2) * 20;
  }

  const hasActivePirate = Array.isArray(pilot.pirateIncidents)
    ? pilot.pirateIncidents.some((inc) => inc.nodeId === sectorId)
    : false;
  if (underAttack || hasActivePirate) {
    pct += 20;
  }

  let enemyNeighbours = 0;
  if (faction === 'allied' || faction === 'hostile') {
    const oppFaction: BaseFaction = faction === 'allied' ? 'hostile' : 'allied';
    for (const nid of neighbours(sectorId)) {
      if (getSectorFaction(pilot, nid) === oppFaction) {
        enemyNeighbours += 1;
      }
    }
  }
  pct += enemyNeighbours * 10;

  if (bandIndex === 0 && enemyNeighbours === 0) {
    pct -= 15;
  }

  return clamp(Math.round(pct), minPct, maxPct);
}

export function sanitizeBaseLifeGov(raw: unknown): BaseLifeGovState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const src = raw as Partial<BaseLifeGovState>;
  const out: BaseLifeGovState = {};
  if (typeof src.autoBuild === 'boolean') {
    out.autoBuild = src.autoBuild;
  }
  if (typeof src.pinned === 'string' && src.pinned.trim().length > 0) {
    out.pinned = src.pinned.trim();
  }
  if (
    src.pausedUntil &&
    typeof src.pausedUntil === 'object' &&
    !Array.isArray(src.pausedUntil)
  ) {
    const cleanPaused: Record<string, number> = {};
    for (const [k, v] of Object.entries(src.pausedUntil)) {
      const id = k.trim();
      if (!id) continue;
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanPaused[id] = Math.floor(v);
      }
    }
    if (Object.keys(cleanPaused).length > 0) {
      out.pausedUntil = cleanPaused;
    }
  }
  if (
    typeof src.lastCheckDay === 'number' &&
    Number.isFinite(src.lastCheckDay) &&
    src.lastCheckDay >= 0
  ) {
    out.lastCheckDay = Math.floor(src.lastCheckDay);
  }
  if (
    src.manual &&
    typeof src.manual === 'object' &&
    !Array.isArray(src.manual)
  ) {
    const m = src.manual;
    const untilDay =
      typeof m.untilDay === 'number' &&
      Number.isFinite(m.untilDay) &&
      m.untilDay >= 0
        ? Math.floor(m.untilDay)
        : undefined;
    const policy =
      m.policy === 'phat_trien' ||
      m.policy === 'quoc_phong' ||
      m.policy === 'tiet_kiem'
        ? m.policy
        : undefined;
    const autoBuildOff = m.autoBuildOff === true ? true : undefined;
    if (untilDay !== undefined && (policy !== undefined || autoBuildOff)) {
      out.manual = {
        ...(policy !== undefined ? { policy } : {}),
        ...(autoBuildOff ? { autoBuildOff: true } : {}),
        untilDay,
      };
    }
  }
  if (
    typeof src.emergencyUntilDay === 'number' &&
    Number.isFinite(src.emergencyUntilDay) &&
    src.emergencyUntilDay >= 0
  ) {
    out.emergencyUntilDay = Math.floor(src.emergencyUntilDay);
  }
  if (
    src.emergencyReason === 'attack' ||
    src.emergencyReason === 'siege_hp' ||
    src.emergencyReason === 'supply'
  ) {
    out.emergencyReason = src.emergencyReason;
  }
  if (
    src.lastPolicy === 'khan_cap' ||
    src.lastPolicy === 'tiet_kiem' ||
    src.lastPolicy === 'quoc_phong' ||
    src.lastPolicy === 'phat_trien'
  ) {
    out.lastPolicy = src.lastPolicy;
  }
  if (
    src.lastPolicySource === 'emergency' ||
    src.lastPolicySource === 'commander' ||
    src.lastPolicySource === 'auto'
  ) {
    out.lastPolicySource = src.lastPolicySource;
  }
  if (
    typeof src.monthKey === 'number' &&
    Number.isFinite(src.monthKey) &&
    src.monthKey >= 0
  ) {
    out.monthKey = Math.floor(src.monthKey);
  }
  if (
    typeof src.monthSpentCr === 'number' &&
    Number.isFinite(src.monthSpentCr) &&
    src.monthSpentCr >= 0
  ) {
    out.monthSpentCr = Math.floor(src.monthSpentCr);
  }
  if (
    typeof src.monthAidCr === 'number' &&
    Number.isFinite(src.monthAidCr) &&
    src.monthAidCr >= 0
  ) {
    out.monthAidCr = Math.floor(src.monthAidCr);
  }
  if (
    typeof src.aidAskCr === 'number' &&
    Number.isFinite(src.aidAskCr) &&
    src.aidAskCr >= 0
  ) {
    out.aidAskCr = Math.floor(src.aidAskCr);
  }
  if (
    typeof src.shortCr === 'number' &&
    Number.isFinite(src.shortCr) &&
    src.shortCr >= 0
  ) {
    out.shortCr = Math.floor(src.shortCr);
  }
  if (
    src.monthAidLevel === 'khan_cap' ||
    src.monthAidLevel === 'cao' ||
    src.monthAidLevel === 'binh_thuong' ||
    src.monthAidLevel === 'thap'
  ) {
    out.monthAidLevel = src.monthAidLevel;
  }
  if (
    src.aidAskLevel === 'khan_cap' ||
    src.aidAskLevel === 'cao' ||
    src.aidAskLevel === 'binh_thuong' ||
    src.aidAskLevel === 'thap'
  ) {
    out.aidAskLevel = src.aidAskLevel;
  }
  if (
    typeof src.aidWaitSinceDay === 'number' &&
    Number.isFinite(src.aidWaitSinceDay) &&
    src.aidWaitSinceDay >= 0
  ) {
    out.aidWaitSinceDay = Math.floor(src.aidWaitSinceDay);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeWorldNews(
  raw: unknown,
  newsSize: number = DEFAULT_BASE_LIFE_CONFIG.newsSize
): WorldNewsEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) return [];
  const cleaned: WorldNewsEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<WorldNewsEntry>;
    if (
      typeof e.kind !== 'string' ||
      !VALID_NEWS_KINDS.has(e.kind as WorldNewsKind) ||
      typeof e.sectorId !== 'string' ||
      !e.sectorId.trim()
    ) {
      continue;
    }
    const day =
      typeof e.day === 'number' && Number.isFinite(e.day) && e.day >= 0
        ? Math.floor(e.day)
        : 0;
    const otherId =
      typeof e.otherId === 'string' && e.otherId.trim().length > 0
        ? e.otherId.trim()
        : undefined;
    let params: Record<string, string | number | boolean> | undefined;
    if (e.params && typeof e.params === 'object') {
      const nextParams: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(e.params)) {
        if (
          typeof v === 'string' ||
          (typeof v === 'number' && Number.isFinite(v)) ||
          typeof v === 'boolean'
        ) {
          nextParams[k] = v;
        }
      }
      if (Object.keys(nextParams).length > 0) {
        params = nextParams;
      }
    }
    cleaned.push({
      day,
      kind: e.kind as WorldNewsKind,
      sectorId: e.sectorId.trim(),
      ...(otherId ? { otherId } : {}),
      ...(params ? { params } : {}),
    });
  }
  return cleaned.length > cap ? cleaned.slice(cleaned.length - cap) : cleaned;
}

export function getSecurityBand(
  score: number,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): { band: BaseLifeSecurityBand; index: number } {
  const bands =
    cfg.security.bands.length > 0
      ? cfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  const safeScore = clamp(Number.isFinite(score) ? score : 0, 0, 100);
  let matchedIndex = 0;
  for (let i = 0; i < bands.length; i++) {
    if (bands[i].min <= safeScore) {
      matchedIndex = i;
    }
  }
  return { band: bands[matchedIndex], index: matchedIndex };
}

function isOpposingFaction(owner: BaseFaction, other: BaseFaction): boolean {
  if (owner === 'allied') return other === 'hostile';
  if (owner === 'hostile') return other === 'allied';
  return false;
}

export interface SecurityExtraEffects {
  securityCalmPct?: number;
  securityDeltaPerUpdate?: number;
  securityOffset?: number;
  presencePct?: number;
  securityPresencePct?: number;
  pirateUnansweredPct?: number;
  pirateUnansweredPenaltyPct?: number;
  /** EVENT3-ALL: securityPerDay x active days in the rolled month added directly to presence. */
  securityEventPoints?: number;
}

export function isSecurityV2Enabled(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): boolean {
  return cfg.security?.v2Enabled !== false;
}

export function createEmptySecMonth(): BaseLifeSecMonthCounters {
  return {
    patrolSorties: 0,
    pirateSorties: 0,
    wins: 0,
    raided: 0,
    lost: 0,
    pirateUnanswered: 0,
  };
}

/**
 * BR-18a: returns ready fleet GEAR stationed at `sectorId` for its owner faction.
 */
export function getFleetGearAt(
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets'>,
  sectorId: string
): number {
  if (!pilot.fleets) return 0;
  const owner = getSectorFaction(pilot, sectorId);
  if (owner === 'neutral') return 0;
  const faction = owner === 'allied' ? 'ally' : 'enemy';
  const eligible = getEligibleFleetsForSector(pilot, faction, sectorId);
  return eligible.reduce((sum, f) => sum + Math.max(0, f.pool.ready), 0);
}

export function initBaseSecurityFromScore(
  score: number,
  faction: BaseFaction,
  baseType: BaseType
): number {
  if (faction === 'neutral') {
    return 60000;
  }
  if (baseType === 'capital') {
    return 100000;
  }
  const safeScore = clamp(Number.isFinite(score) ? score : NEUTRAL_BASE_SECURITY_SCORE, 0, 100);
  const ownerThreat =
    faction === 'hostile' ? clamp(100 - safeScore, 0, 100) : clamp(safeScore, 0, 100);
  return clamp(Math.round((100 - ownerThreat) * 1000), 0, 100000);
}

export function deriveScoreFromSecurity(
  security: number,
  faction: BaseFaction,
  baseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  if (faction === 'neutral') {
    return NEUTRAL_BASE_SECURITY_SCORE;
  }
  if (baseType === 'capital') {
    return faction === 'allied' ? cfg.security.ourCapitalScore : 100;
  }
  const safeSec = clamp(Number.isFinite(security) ? security : 0, 0, 100000);
  const ownerThreat = 100 - safeSec / 1000;
  const vssScore = faction === 'hostile' ? 100 - ownerThreat : ownerThreat;
  return round2(clamp(vssScore, 0, 100));
}

export function countAdjacentOpposingBases(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  ownerFaction: BaseFaction
): number {
  if (ownerFaction === 'neutral') return 0;
  let count = 0;
  for (const nid of neighbours(sectorId)) {
    const nFaction = getSectorFaction(pilot, nid);
    if (isOpposingFaction(ownerFaction, nFaction)) {
      count += 1;
    }
  }
  return count;
}

export function getHopsToNearestOpposingBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  ownerFaction: BaseFaction
): number {
  if (ownerFaction === 'neutral') return Infinity;
  const visited = new Set<string>([sectorId]);
  const queue: Array<{ id: string; depth: number }> = [{ id: sectorId, depth: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nid of neighbours(cur.id)) {
      if (visited.has(nid)) continue;
      visited.add(nid);
      const nextDepth = cur.depth + 1;
      const nFaction = getSectorFaction(pilot, nid);
      if (isOpposingFaction(ownerFaction, nFaction)) {
        return nextDepth;
      }
      queue.push({ id: nid, depth: nextDepth });
    }
  }
  return Infinity;
}

export interface MonthlySecurityV2StepResult {
  security: number;
  score: number;
  presence: number;
  threat: number;
  baseline: number;
  hops: number;
  adjacentEnemies: number;
}

export function computeMonthlySecurityV2Step(params: {
  pilot: Pick<PilotAccount, 'baseStates'>;
  sectorId: string;
  faction: BaseFaction;
  baseType: BaseType;
  life: BaseLifeState;
  cfg: BaseLifeConfig;
  extra?: SecurityExtraEffects;
  fleetGearOverride?: number;
}): MonthlySecurityV2StepResult {
  const { pilot, sectorId, faction, baseType, life, cfg, extra, fleetGearOverride } = params;
  if (faction === 'neutral') {
    return {
      security: 60000,
      score: NEUTRAL_BASE_SECURITY_SCORE,
      presence: 0,
      threat: 0,
      baseline: 0,
      hops: Infinity,
      adjacentEnemies: 0,
    };
  }
  if (baseType === 'capital') {
    return {
      security: 100000,
      score: faction === 'allied' ? cfg.security.ourCapitalScore : 100,
      presence: 100000,
      threat: 0,
      baseline: 100000,
      hops: Infinity,
      adjacentEnemies: 0,
    };
  }

  const v2 = {
    ...DEFAULT_BASE_LIFE_SECURITY_V2,
    ...(cfg.security.v2 ?? {}),
  };
  const hops = getHopsToNearestOpposingBase(pilot, sectorId, faction);
  const baseline =
    hops <= 1
      ? v2.baseline1Hop
      : hops === 2
        ? v2.baseline2Hop
        : v2.baseline3PlusHop;
  const fleetGear =
    fleetGearOverride !== undefined
      ? Math.max(0, fleetGearOverride)
      : getFleetGearAt(pilot, sectorId);
  const stationedGear =
    Math.max(0, life.garrison.ready) +
    Math.max(0, life.support.ready) +
    fleetGear;
  const sm = life.secMonth ?? createEmptySecMonth();

  const rawPresence =
    baseline +
    stationedGear * v2.perStationedGear +
    sm.patrolSorties * v2.perPatrolSortie +
    sm.pirateSorties * v2.perPirateSortie +
    sm.wins * v2.perWin;

  const presenceBonusPct =
    (extra?.securityCalmPct ?? 0) +
    (extra?.presencePct ?? 0) +
    (extra?.securityPresencePct ?? 0);
  const presenceMult = Math.max(0, 1 + presenceBonusPct / 100);
  const eventSecurityPts =
    typeof extra?.securityEventPoints === 'number' &&
    Number.isFinite(extra.securityEventPoints)
      ? extra.securityEventPoints
      : 0;
  const presence = rawPresence * presenceMult + eventSecurityPts;

  const offsetBonus = -(extra?.securityOffset ?? 0) * 1000;
  const adjacentEnemies = countAdjacentOpposingBases(pilot, sectorId, faction);
  const piratePenaltyMult = Math.max(
    0,
    1 +
      ((extra?.pirateUnansweredPct ?? 0) +
        (extra?.pirateUnansweredPenaltyPct ?? 0)) /
        100
  );
  const threat =
    sm.raided * v2.perRaided +
    sm.lost * v2.perLost +
    adjacentEnemies * v2.perAdjacentEnemy +
    sm.pirateUnanswered * v2.perPirateUnanswered * piratePenaltyMult;

  const lastSecurity =
    life.security !== undefined
      ? clamp(life.security, 0, 100000)
      : initBaseSecurityFromScore(life.score, faction, baseType);
  const carry = (clamp(v2.carryPct, 0, 100) / 100) * lastSecurity;

  let nextSecurity = clamp(
    Math.round(presence + offsetBonus - threat + carry),
    0,
    100000
  );

  // Floor hook (inactive until BR-18): a base with fleet GEAR > 0 never drops below Trung bình band
  if (fleetGear > 0) {
    const bands =
      cfg.security.bands.length > 0
        ? cfg.security.bands
        : DEFAULT_BASE_LIFE_CONFIG.security.bands;
    const tbIdx = bands.findIndex((b) => b.key === 'trung_binh');
    const nextBand = tbIdx >= 0 ? bands[tbIdx + 1] : undefined;
    const dangerUpper = nextBand ? nextBand.min : 60;
    const floorSecurity = clamp(
      Math.round((100 - dangerUpper) * 1000) + 10,
      0,
      100000
    );
    if (nextSecurity < floorSecurity) {
      nextSecurity = floorSecurity;
    }
  }

  const nextScore = deriveScoreFromSecurity(nextSecurity, faction, baseType, cfg);
  return {
    security: nextSecurity,
    score: nextScore,
    presence,
    threat,
    baseline,
    hops,
    adjacentEnemies,
  };
}

export function computeOwnerThreatDelta(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  ownerFaction: BaseFaction,
  life: BaseLifeState,
  tensionRatePct: number,
  cfg: BaseLifeConfig,
  extra?: SecurityExtraEffects
): number {
  let hostileStress = 0;
  for (const nid of neighbours(sectorId)) {
    const nFaction = getSectorFaction(pilot, nid);
    if (!isOpposingFaction(ownerFaction, nFaction)) continue;
    const nDef = getMapNodeById(nid);
    const isStrong =
      nDef?.baseType === 'fortress' || nDef?.baseType === 'capital';
    hostileStress +=
      cfg.security.perHostileNeighbour *
      (isStrong ? cfg.security.strongNeighbourMult : 1);
  }

  const garrisonCalm = life.garrison.ready * cfg.security.calmPerGarrisonGear;
  const supplyCalm =
    life.supply >= cfg.security.supplyGoodAt ? cfg.security.supplyGoodCalm : 0;
  const securityCalmPct = extra?.securityCalmPct ?? 0;
  const calmMult =
    securityCalmPct !== 0 ? Math.max(0, 1 + securityCalmPct / 100) : 1;
  const totalCalm = (garrisonCalm + supplyCalm) * calmMult;
  const supplyStress =
    life.supply < cfg.security.supplyBadBelow
      ? cfg.security.supplyBadStress
      : 0;

  const rawDelta = hostileStress - totalCalm + supplyStress;
  const securityDeltaPerUpdate = extra?.securityDeltaPerUpdate ?? 0;
  return rawDelta * (1 + tensionRatePct / 100) + securityDeltaPerUpdate;
}

export function resolveVssSecurityScore(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  baseType: BaseType,
  life: BaseLifeState,
  tensionRatePct: number,
  cfg: BaseLifeConfig,
  isInitial: boolean,
  extra?: SecurityExtraEffects
): number {
  const faction = getSectorFaction(pilot, sectorId);
  if (faction === 'neutral') {
    return NEUTRAL_BASE_SECURITY_SCORE;
  }
  if (baseType === 'capital') {
    return faction === 'allied' ? cfg.security.ourCapitalScore : 100;
  }

  const prevOwnerThreat = isInitial
    ? INITIAL_OWNER_THREAT_BASELINE
    : faction === 'hostile'
      ? clamp(100 - life.score, 0, 100)
      : clamp(life.score, 0, 100);

  const delta = computeOwnerThreatDelta(
    pilot,
    sectorId,
    faction,
    life,
    tensionRatePct,
    cfg,
    extra
  );
  const nextOwnerThreat = clamp(prevOwnerThreat + delta, 0, 100);
  const securityOffset = extra?.securityOffset ?? 0;
  const adjustedOwnerThreat =
    securityOffset !== 0
      ? clamp(nextOwnerThreat + securityOffset, 0, 100)
      : nextOwnerThreat;
  const vssScore =
    faction === 'hostile' ? 100 - adjustedOwnerThreat : adjustedOwnerThreat;
  return round2(clamp(vssScore, 0, 100));
}

function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[],
  pausedUntil?: Record<string, number>
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.level <= 0) continue;
    if (pausedUntil && typeof pausedUntil[b.id] === 'number' && pausedUntil[b.id] > 0) {
      continue;
    }
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

function computePopMilestoneBucket(pop: number, popCap: number): number {
  if (popCap <= 0) return 0;
  const pct = clamp((pop / popCap) * 100, 0, 100);
  return Math.floor(pct / 10) * 10;
}

/**
 * Initializes `BaseRuntimeState.life` on every map node that does not have it yet.
 * Traits are deterministically seeded from mapId + node id so they remain stable.
 */
export function initBaseLife(
  pilot: PilotAccount,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  _rng?: () => number,
  seedKey?: string,
  initDay?: number,
  rawNationCfg?: Partial<NationConfig> | null,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): PilotAccount {
  const nodes = getMapNodes();
  const mapSeed = seedKey ?? getActiveMap().mapId;
  const currentDay = Math.max(
    0,
    Math.floor(initDay !== undefined ? initDay : (pilot.worldClock?.worldDay ?? 0))
  );
  const resolvedNationCfg = sanitizeNationConfig(rawNationCfg);
  const initCfg = sanitizeNationInitConfig(resolvedNationCfg.init);
  const applySeedFund = Boolean(pilot.nationInitApplied) && initCfg.enabled;

  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };

  const capitalScaleCfg = sanitizeCapitalScaleConfig(cfg.capitalScale);
  const capitalMkFloor = getCapitalMkFloor(cfg);

  for (const node of nodes) {
    const existing = nextBaseStates[node.id];
    if (existing?.life) continue;

    const scaleThisCapital =
      node.baseType === 'capital' && capitalScaleCfg.enabled;
    const mkFloor = scaleThisCapital ? capitalMkFloor : undefined;
    const tier = scaleThisCapital
      ? clamp(capitalMkFloor + 1, 1, Math.min(5, Math.max(1, cfg.tiers.length)))
      : clamp(
          cfg.startTierByType[node.baseType] ?? 1,
          1,
          Math.max(1, cfg.tiers.length)
        );
    const tierRow = cfg.tiers[tier - 1] ?? cfg.tiers[0];
    const nodeRng = mulberry32(hashSeedString(`${mapSeed}::${node.id}`));
    const traits = rollBaseTraits(nodeRng, cfg, node.baseType === 'capital');
    const prebuiltIds = getPrebuiltBuildingsForTier(tier, cfg);
    const buildings: BaseLifeBuildingState[] = prebuiltIds.map((id) => ({
      id,
      level: 1,
      doneDay: null,
      prebuilt: true,
    }));

    const basePopCap = scaleThisCapital
      ? getBaseEffectivePopCap(
          {
            tier,
            buildings,
            capitalScaled: true,
            mkFloor,
          },
          node.baseType,
          cfg,
          100
        )
      : getTierPopCap(cfg, tierRow);
    const startPop = Math.round(
      basePopCap * (cfg.population.startPopPct / 100)
    );

    const baseState: BaseRuntimeState = existing
      ? {
          ...existing,
          ...(existing.autoOrders
            ? {}
            : { autoOrders: createDefaultBaseAutoOrders() }),
        }
      : {
          faction: node.initialFaction,
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
          autoOrders: createDefaultBaseAutoOrders(),
        };

    const seedFund = applySeedFund
      ? Math.max(
          0,
          Math.round(
            initCfg.baseSeedCrByTier[
              Math.max(0, Math.min(initCfg.baseSeedCrByTier.length - 1, tier - 1))
            ] ?? 0
          )
        )
      : 0;

    const draftLifeBase: BaseLifeState = ensureLifeLocalAndPatrolSquads(
      {
        tier,
        pop: startPop,
        supply: round2(clamp(cfg.supply.start, 0, 100)),
        score: NEUTRAL_BASE_SECURITY_SCORE,
        traits,
        fund: seedFund,
        garrison: {
          ready: tierRow.garrisonStart,
          damagedUntil: [],
        },
        support: {
          ready: 0,
          damagedUntil: [],
        },
        buildings,
        lastUpdateDay: currentDay,
        ...(scaleThisCapital
          ? { capitalScaled: true, mkFloor }
          : {}),
      },
      node,
      forceCommitCfg,
      baseTypesCfg
    );
    const draftLife: BaseLifeState = ensureTramVanTaiOnLife(
      ensureCoreBuildingsOnLife(draftLifeBase, cfg),
      cfg
    );

    const mods = getBaseModifiers(
      {
        baseType: node.baseType,
        tier: draftLife.tier,
        traits: draftLife.traits,
        buildings: toCompletedBuildingInputs(draftLife.buildings),
        pop: draftLife.pop,
        effects: draftLife.effectRows,
        mkFloor: draftLife.mkFloor,
        capitalScaled: draftLife.capitalScaled,
      },
      cfg
    );
    const effectivePopCap = Math.max(
      1,
      getBaseEffectivePopCap(draftLife, node.baseType, cfg, mods.popCapMultPct)
    );
    draftLife.score = resolveVssSecurityScore(
      pilot,
      node.id,
      node.baseType,
      draftLife,
      mods.tensionRatePct,
      cfg,
      true,
      mods.extra
    );
    if (isSecurityV2Enabled(cfg)) {
      const initSec = initBaseSecurityFromScore(
        draftLife.score,
        baseState.faction,
        node.baseType
      );
      draftLife.security = initSec;
      draftLife.secMonth = createEmptySecMonth();
      draftLife.score = deriveScoreFromSecurity(
        initSec,
        baseState.faction,
        node.baseType,
        cfg
      );
    }
    draftLife.lastPopMilestonePct = computePopMilestoneBucket(
      draftLife.pop,
      effectivePopCap
    );
    const moodInitCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
    if (
      moodInitCfg.enabled &&
      (baseState.faction === 'allied' || baseState.faction === 'hostile')
    ) {
      draftLife.happiness = moodInitCfg.startHappiness;
      const settledInit = ensureBaseSettledInitialized(draftLife, cfg);
      draftLife.settled = settledInit.settled;
      draftLife.cohorts = settledInit.cohorts;
      draftLife.unrest = settledInit.unrest;
      draftLife.settledV1Applied = true;
    }

    baseState.life = draftLife;
    nextBaseStates[node.id] = baseState;
    changed = true;
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
    coreBuildingsV2Applied: true,
    tramVanTaiV2Applied: true,
  };
}

function repairPool(
  pool: BaseLifeGarrisonState,
  day: number
): BaseLifeGarrisonState {
  return recoverPoolForDay(pool, day);
}

export interface LifeUpdateResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  raidNotices?: RaidStrikeResult[];
}

// BR-9 SECURITY v2 replaces this input
export function getOwnerViewScore(
  life: Pick<BaseLifeState, 'score'>,
  faction: BaseFaction
): number {
  return faction === 'hostile' ? 100 - life.score : life.score;
}

export interface PopulationStepParams {
  pop: number;
  popCarry?: number;
  maxPop: number;
  basePopCap: number;
  ownerScore: number;
  supply: number;
  underAttack?: boolean;
  days: number;
  cfg: BaseLifeConfig;
  attractionPct?: number;
  popGrowthPct?: number;
  deathPct?: number;
  /** P2-4 ITEM 3: Base happiness 0..100 (used when cfg.mood.enabled). */
  happiness?: number;
  /** P2-4 ITEM 3: Settled residents count (used when cfg.mood.enabled). */
  settled?: number;
  /** P2-5 ITEM 2: Unemployment % 0..100 (used when cfg.migration2.enabled). */
  unemploymentPct?: number;
  /** P2-5 ITEM 6: Faction reputation attraction bonus % to outside arrivals. */
  reputationAttractionBonusPct?: number;
  /** P2-5 ITEM 3: True when base touches opposing faction or is under attack. */
  isWarFront?: boolean;
}

export interface PopulationStepResult {
  pop: number;
  popCarry: number;
  births: number;
  deaths: number;
  arrived: number;
  left: number;
  naturalDelta: number;
  migrationDelta: number;
  /** P2-4 ITEM 3: Unhappy push term returned separately (0 when mood disabled or happy). */
  pushUnhappy: number;
  /** P2-5 ITEM 2: Jobs push term (0 when migration2 disabled). */
  pushJobs?: number;
  /** P2-5 ITEM 3: Portion of leavers driven by war danger at a front/attacked base. */
  warLeft?: number;
  /** P2-5 ITEM 3: Portion of leavers driven by living reasons (supply/unhappy/jobs/interior danger). */
  livingLeft?: number;
}

export function getPopulationSituationMultipliers(params: {
  ownerScore: number;
  supply: number;
  underAttack?: boolean;
  cfg: BaseLifeConfig;
}): {
  key: BaseLifePopSituationKey;
  birthMult: number;
  deathMult: number;
  lowSupplyApplied: boolean;
} {
  const { ownerScore, supply, underAttack = false, cfg } = params;
  const rows =
    cfg.population.situation && cfg.population.situation.length > 0
      ? cfg.population.situation
      : (DEFAULT_BASE_LIFE_CONFIG.population.situation ?? []);
  const findRow = (k: BaseLifePopSituationKey) =>
    rows.find((r) => r.key === k) ??
    DEFAULT_BASE_LIFE_CONFIG.population.situation?.find((r) => r.key === k);

  let key: BaseLifePopSituationKey;
  if (underAttack) {
    key = 'under_attack';
  } else {
    const bandKey = getSecurityBand(ownerScore, cfg).band.key;
    if (bandKey === 'rat_an_toan' || bandKey === 'an_toan') {
      key = 'very_safe';
    } else if (
      bandKey === 'trung_binh' ||
      bandKey === 'binh_thuong' ||
      bandKey === 'nguy_co_thap'
    ) {
      key = 'normal';
    } else {
      key = 'danger';
    }
  }

  const baseRow = findRow(key);
  let birthMult = Math.max(0, baseRow?.birthMult ?? 1);
  let deathMult = Math.max(0, baseRow?.deathMult ?? 1);

  const lowSupplyBelow = cfg.population.lowSupplyBelow ?? 20;
  const lowSupplyApplied = supply < lowSupplyBelow;
  if (lowSupplyApplied) {
    const lowRow = findRow('low_supply');
    birthMult *= Math.max(0, lowRow?.birthMult ?? 1);
    deathMult *= Math.max(0, lowRow?.deathMult ?? 1.5);
  }

  return {
    key,
    birthMult,
    deathMult,
    lowSupplyApplied,
  };
}

export function computePopulationStep(
  params: PopulationStepParams
): PopulationStepResult {
  const {
    pop,
    popCarry = 0,
    maxPop,
    basePopCap,
    ownerScore,
    supply,
    underAttack = false,
    days,
    cfg,
    attractionPct = 0,
    popGrowthPct = 0,
    deathPct = 0,
  } = params;
  const safeDays = Math.max(0, days);
  const safeMaxPop = Math.max(0, maxPop);
  const safePop = Math.max(0, pop);
  const safeCarry = Number.isFinite(popCarry) ? clamp(popCarry, 0, 1) : 0;

  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const moodActive = moodCfg.enabled;
  const resolvedHappiness = moodActive
    ? clamp(
        typeof params.happiness === 'number' && Number.isFinite(params.happiness)
          ? params.happiness
          : moodCfg.startHappiness,
        0,
        100
      )
    : 50;
  const effAttractionPct = moodActive
    ? attractionPct + (resolvedHappiness - 50) * moodCfg.attractionPerPoint
    : attractionPct;
  const pushUnhappy =
    moodActive && moodCfg.unhappyPushBelow > 0
      ? Math.max(
          0,
          (moodCfg.unhappyPushBelow - resolvedHappiness) /
            moodCfg.unhappyPushBelow
        ) * moodCfg.unhappyPushWeight
      : 0;
  const safeSettled =
    moodActive &&
    typeof params.settled === 'number' &&
    Number.isFinite(params.settled)
      ? clamp(params.settled, 0, safePop)
      : 0;
  const pushPop = moodActive
    ? Math.max(0, safePop - safeSettled * (1 - moodCfg.settledPushMult))
    : safePop;

  const m2Cfg = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const m2Active = m2Cfg.enabled;
  const safeUnemploymentPct = m2Active
    ? clamp(
        typeof params.unemploymentPct === 'number' &&
          Number.isFinite(params.unemploymentPct)
          ? params.unemploymentPct
          : 0,
        0,
        100
      )
    : 0;
  const repBonusPct = m2Active
    ? typeof params.reputationAttractionBonusPct === 'number' &&
      Number.isFinite(params.reputationAttractionBonusPct)
      ? params.reputationAttractionBonusPct
      : 0
    : 0;
  const unempPullPenaltyPct = m2Active
    ? Math.max(0, safeUnemploymentPct - 5) * m2Cfg.unemploymentPullPerPoint
    : 0;
  const pushJobs = m2Active
    ? (safeUnemploymentPct / 100) * m2Cfg.jobsPushWeight
    : 0;
  const isWarFront = m2Active ? Boolean(params.isWarFront || underAttack) : false;

  const safetyTerm = clamp(1 - ownerScore / 50, -1, 1);
  const supplyTerm = (supply - 50) / 50;
  const freeShare =
    safeMaxPop > 0 ? clamp((safeMaxPop - safePop) / safeMaxPop, 0, 1) : 0;
  const am = 1 + effAttractionPct / 100;
  const amPull = m2Active
    ? Math.max(
        0.01,
        1 + (effAttractionPct + repBonusPct - unempPullPenaltyPct) / 100
      )
    : am;

  const sit = getPopulationSituationMultipliers({
    ownerScore,
    supply,
    underAttack,
    cfg,
  });

  const birthPctPerDay = cfg.population.birthPctPerMonth / 30;
  const deathPctPerDay = cfg.population.deathPctPerMonth / 30;
  const migrationPctPerDay = cfg.population.migrationPctPerMonth / 30;

  const rawBirths =
    safePop *
    (birthPctPerDay / 100) *
    sit.birthMult *
    Math.max(0, 1 + popGrowthPct / 100) *
    safeDays;
  const rawDeaths =
    safePop *
    (deathPctPerDay / 100) *
    sit.deathMult *
    Math.max(0, 1 + deathPct / 100) *
    safeDays;
  const naturalDelta = rawBirths - rawDeaths;

  if (cfg.population.migrationScalesWithPop === false) {
    const rawAttraction =
      (0.5 * safetyTerm + 0.3 * supplyTerm + 0.2 * freeShare) * amPull -
      pushUnhappy -
      pushJobs;
    const attraction = clamp(rawAttraction, -1, 1);
    const migrationDelta =
      Math.max(0, basePopCap) *
      migrationPctPerDay *
      attraction *
      (safeDays / 100);
    const nextPop = Math.round(
      clamp(safePop + naturalDelta + migrationDelta, 0, safeMaxPop)
    );
    const leftVal = Math.max(0, -migrationDelta);
    return {
      pop: nextPop,
      popCarry: 0,
      births: rawBirths,
      deaths: rawDeaths,
      arrived: Math.max(0, migrationDelta),
      left: leftVal,
      naturalDelta,
      migrationDelta,
      pushUnhappy,
      ...(m2Active ? { pushJobs, warLeft: isWarFront ? leftVal : 0, livingLeft: isWarFront ? 0 : leftVal } : {}),
    };
  }

  const pull =
    (Math.max(0, 0.5 * safetyTerm) +
      Math.max(0, 0.3 * supplyTerm) +
      0.2 * freeShare) *
    amPull;
  const pushDanger = Math.max(0, -0.5 * safetyTerm) * am;
  const pushSupply = Math.max(0, -0.3 * supplyTerm) * am;
  const pushWar = m2Active && isWarFront ? pushDanger : 0;
  const pushLiving =
    pushSupply + pushUnhappy + pushJobs + (m2Active && isWarFront ? 0 : pushDanger);
  const push = pushWar + pushLiving;
  const rawArrived =
    (migrationPctPerDay / 100) * safeDays * Math.max(0, safeMaxPop - safePop) * pull;
  const rawLeft = (migrationPctPerDay / 100) * safeDays * pushPop * push;
  const migrationDelta = rawArrived - rawLeft;

  const rawExact = safePop + safeCarry + naturalDelta + migrationDelta;
  const exact = clamp(rawExact, 0, safeMaxPop);
  const nextPop = Math.floor(exact);
  const nextCarry = exact - nextPop;

  let effBirths = rawBirths;
  let effDeaths = rawDeaths;
  let effArrived = rawArrived;
  let effLeft = rawLeft;
  if (rawExact > safeMaxPop) {
    let overflow = rawExact - safeMaxPop;
    const trimArrived = Math.min(effArrived, overflow);
    effArrived -= trimArrived;
    overflow -= trimArrived;
    if (overflow > 0) {
      const trimBirths = Math.min(effBirths, overflow);
      effBirths -= trimBirths;
      overflow -= trimBirths;
    }
    if (overflow > 0) {
      effLeft += overflow;
    }
  } else if (rawExact < 0) {
    let underflow = -rawExact;
    const trimLeft = Math.min(effLeft, underflow);
    effLeft -= trimLeft;
    underflow -= trimLeft;
    if (underflow > 0) {
      const trimDeaths = Math.min(effDeaths, underflow);
      effDeaths -= trimDeaths;
    }
  }

  const warLeft = m2Active && push > 0 ? effLeft * (pushWar / push) : 0;
  const livingLeft = m2Active ? Math.max(0, effLeft - warLeft) : 0;

  return {
    pop: nextPop,
    popCarry: nextCarry,
    births: effBirths,
    deaths: effDeaths,
    arrived: effArrived,
    left: effLeft,
    naturalDelta,
    migrationDelta,
    pushUnhappy,
    ...(m2Active ? { pushJobs, warLeft, livingLeft } : {}),
  };
}

export function computeSupplyStep(params: {
  supply: number;
  underAttack: boolean;
  days: number;
  cfg: BaseLifeConfig;
  supplyDecayPct: number;
  supplyCapPlus?: number;
  /** P2-6a: Multiplier on daily supply decay from active refugee camp occupancy (default 1). */
  supplyDecayMult?: number;
}): number {
  const {
    supply,
    underAttack,
    days,
    cfg,
    supplyDecayPct,
    supplyCapPlus = 0,
    supplyDecayMult = 1,
  } = params;
  const supplyCap = Math.max(0, 100 + supplyCapPlus);
  const safeDays = Math.max(0, days);
  const passiveLevel = clamp(cfg.supply.passiveLevel ?? 40, 0, 100);
  const passiveRefillPerDay = Math.max(0, cfg.supply.passiveRefillPerDay ?? 2);
  const decayMult =
    typeof supplyDecayMult === 'number' && Number.isFinite(supplyDecayMult)
      ? Math.max(0, supplyDecayMult)
      : 1;

  if (underAttack) {
    const supplyDecay =
      applyReductionFloor(
        cfg.supply.decayUnderAttackPerDay * safeDays,
        supplyDecayPct
      ) * decayMult;
    return round2(clamp(supply - supplyDecay, 0, supplyCap));
  }

  if (supply > passiveLevel) {
    const supplyDecay =
      applyReductionFloor(cfg.supply.decayPerDay * safeDays, supplyDecayPct) *
      decayMult;
    return round2(
      clamp(Math.max(passiveLevel, supply - supplyDecay), 0, supplyCap)
    );
  }

  if (supply < passiveLevel) {
    const refill = Math.max(0, passiveRefillPerDay * safeDays);
    return round2(clamp(Math.min(passiveLevel, supply + refill), 0, supplyCap));
  }

  return round2(clamp(supply, 0, supplyCap));
}

export function applyMonthlyPopReportRollover(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  day: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  explicitReportMonth?: number
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const safeDay = Math.max(0, Math.floor(day));
  const rawDpm = worldTimeCfg?.daysPerMonth;
  const dpm =
    typeof rawDpm === 'number' && Number.isFinite(rawDpm) && rawDpm > 0
      ? rawDpm
      : 30;
  const completedFromDay = Math.floor((safeDay + 1e-9) / dpm);
  const reportMonth =
    explicitReportMonth !== undefined
      ? Math.max(completedFromDay, Math.floor(explicitReportMonth))
      : completedFromDay;
  const alreadyReported = pilot.lastPopReportMonth ?? 0;
  if (reportMonth <= 0 || reportMonth <= alreadyReported) {
    return { pilot, news: [] };
  }

  let totalPop = 0;
  let sumBorn = 0;
  let sumDied = 0;
  let sumArrived = 0;
  let sumLeft = 0;
  let sumRefugeesIn = 0;
  let sumRefugeesRefused = 0;
  let sumMovedOut = 0;
  let sumMovedIn = 0;
  const m2Enabled = sanitizeBaseLifeMigration2Config(cfg.migration2).enabled;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  let hasAnyAllied = false;

  for (const node of getMapNodes()) {
    const st = nextBaseStates[node.id];
    const life = st?.life;
    if (!st || !life) continue;
    const pm = life.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
    if (st.faction === 'allied') {
      hasAnyAllied = true;
      totalPop += life.pop;
      sumBorn += pm.born;
      sumDied += pm.died;
      sumArrived += pm.arrived;
      sumLeft += pm.left;
      sumRefugeesIn += pm.refugeesIn ?? 0;
      sumRefugeesRefused += pm.refugeesRefused ?? 0;
      sumMovedOut += pm.movedOut ?? 0;
      sumMovedIn += pm.movedIn ?? 0;
    }
    nextBaseStates[node.id] = {
      ...st,
      life: {
        ...life,
        ...(st.faction === 'allied'
          ? {
              lastPopMonth: {
                born: Math.round(pm.born),
                died: Math.round(pm.died),
                arrived: Math.round(pm.arrived),
                left: Math.round(pm.left),
                ...(m2Enabled ||
                (pm.refugeesIn ?? 0) > 0 ||
                (pm.refugeesRefused ?? 0) > 0 ||
                (pm.movedOut ?? 0) > 0 ||
                (pm.movedIn ?? 0) > 0
                  ? {
                      refugeesIn: Math.round(pm.refugeesIn ?? 0),
                      refugeesRefused: Math.round(pm.refugeesRefused ?? 0),
                      movedOut: Math.round(pm.movedOut ?? 0),
                      movedIn: Math.round(pm.movedIn ?? 0),
                    }
                  : {}),
                endPop: Math.round(life.pop),
                monthIndex: reportMonth,
              },
            }
          : {}),
        popMonth: {
          born: 0,
          died: 0,
          arrived: 0,
          left: 0,
          ...(m2Enabled
            ? { refugeesIn: 0, refugeesRefused: 0, movedOut: 0, movedIn: 0 }
            : {}),
        },
      },
    };
  }

  if (!hasAnyAllied) {
    return {
      pilot: {
        ...pilot,
        baseStates: nextBaseStates,
        lastPopReportMonth: reportMonth,
      },
      news: [],
    };
  }

  const net = sumBorn - sumDied + sumArrived - sumLeft;
  const prevTotal = totalPop - net;
  const pct =
    prevTotal > 0
      ? Math.round((net / prevTotal) * 1000) / 10
      : net > 0
        ? 100
        : 0;

  const reportEntry: WorldNewsEntry = {
    day: safeDay,
    kind: 'economy',
    sectorId: 'nation',
    params: {
      type: 'pop_monthly_report',
      monthNumber: reportMonth,
      total: Math.round(totalPop),
      pct,
      born: Math.round(sumBorn),
      died: Math.round(sumDied),
      arrived: Math.round(sumArrived),
      left: Math.round(sumLeft),
      ...(m2Enabled || sumRefugeesIn > 0 || sumMovedOut > 0
        ? {
            refugeesIn: Math.round(sumRefugeesIn),
            movedOut: Math.round(sumMovedOut),
          }
        : {}),
    },
  };

  const newsCap = Math.max(0, Math.floor(cfg.newsSize));
  const merged = [...(pilot.worldNews ?? []), reportEntry];
  const nextWorldNews =
    newsCap === 0
      ? []
      : merged.length > newsCap
        ? merged.slice(merged.length - newsCap)
        : merged;

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      worldNews: nextWorldNews,
      lastPopReportMonth: reportMonth,
    },
    news: [reportEntry],
  };
}

export function applyMonthlySecurityRollover(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  day: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  explicitMonth?: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  if (!cfg.switches.life || !cfg.switches.security || !isSecurityV2Enabled(cfg)) {
    return { pilot, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const rawDpm = worldTimeCfg?.daysPerMonth;
  const dpm =
    typeof rawDpm === 'number' && Number.isFinite(rawDpm) && rawDpm > 0
      ? rawDpm
      : 30;
  const completedFromDay = Math.floor((safeDay + 1e-9) / dpm);
  const targetMonth =
    explicitMonth !== undefined
      ? Math.max(completedFromDay, Math.floor(explicitMonth))
      : completedFromDay;
  const alreadyRolled = pilot.lastSecurityRolloverMonth ?? 0;
  if (targetMonth <= 0 || targetMonth <= alreadyRolled) {
    return { pilot, news: [] };
  }

  let workingPilot = pilot;
  const emittedNews: WorldNewsEntry[] = [];
  const nodes = getMapNodes();

  for (let m = alreadyRolled + 1; m <= targetMonth; m++) {
    const nextBaseStates: Record<string, BaseRuntimeState> = {
      ...workingPilot.baseStates,
    };
    for (const node of nodes) {
      const st = nextBaseStates[node.id];
      const life = st?.life;
      if (!st || !life) continue;

      const faction = getSectorFaction(workingPilot, node.id);
      const mods = getBaseModifiers(
        {
          baseType: node.baseType,
          tier: life.tier,
          traits: life.traits,
          buildings: toCompletedBuildingInputs(life.buildings),
          pop: life.pop,
          garrison: life.garrison,
          support: life.support,
          effects: life.effectRows,
          mkFloor: life.mkFloor,
          capitalScaled: life.capitalScaled,
        },
        cfg
      );
      const oldBand = getSecurityBand(life.score, cfg);
      const securityEventPoints = getEventSecurityPresenceForMonth(
        workingPilot,
        node.id,
        faction,
        (m - 1) * dpm,
        m * dpm,
        adminConfig ?? (worldTimeCfg ? { worldTime: worldTimeCfg as WorldTimeConfig } : undefined)
      );
      const stepRes = computeMonthlySecurityV2Step({
        pilot: workingPilot,
        sectorId: node.id,
        faction,
        baseType: node.baseType,
        life,
        cfg,
        extra: {
          ...mods.extra,
          securityEventPoints,
        },
      });
      const newBand = getSecurityBand(stepRes.score, cfg);

      if (faction === 'allied' && newBand.band.key !== oldBand.band.key) {
        emittedNews.push({
          day: safeDay,
          kind: 'security_band',
          sectorId: node.id,
          params: {
            fromBand: oldBand.band.key,
            toBand: newBand.band.key,
            score: Math.round(stepRes.score),
          },
        });
      }

      nextBaseStates[node.id] = {
        ...st,
        life: {
          ...life,
          security: stepRes.security,
          score: stepRes.score,
          secMonth: createEmptySecMonth(),
        },
      };
    }

    workingPilot = {
      ...workingPilot,
      baseStates: nextBaseStates,
      lastSecurityRolloverMonth: m,
    };
  }

  if (emittedNews.length === 0) {
    return { pilot: workingPilot, news: [] };
  }

  const newsCap = Math.max(0, Math.floor(cfg.newsSize));
  const merged = [...(workingPilot.worldNews ?? []), ...emittedNews];
  const nextWorldNews =
    newsCap === 0
      ? []
      : merged.length > newsCap
        ? merged.slice(merged.length - newsCap)
        : merged;

  return {
    pilot: {
      ...workingPilot,
      worldNews: nextWorldNews,
    },
    news: emittedNews,
  };
}

/**
 * Pure per-update simulation step for all bases (runs only when `cfg.switches.life` is true).
 * Updates population, supply, garrison/support repairs, security score (when `switches.security`),
 * frontier clashes/raids (when `switches.clashes`), and emits capped world news entries.
 */
export function runLifeUpdate(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  day: number,
  rng: () => number = Math.random,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  rawNationCfg?: Partial<NationConfig> | null,
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  fullAdminConfig?: Partial<AdminConfig> | null
): LifeUpdateResult {
  if (!cfg.switches.life) {
    return { pilot, news: [], raidNotices: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const initializedRaw = initBaseLife(
    pilot,
    cfg,
    rng,
    undefined,
    undefined,
    rawNationCfg,
    forceCommitCfg,
    baseTypesCfg
  );
  const takeoverRes = tickTakeoversForDay(initializedRaw, safeDay, {
    baseCaptureCfg,
    baseSiegeCfg,
    baseLifeCfg: cfg,
    baseTypesCfg,
    skipWorldNewsAppend: true,
  });
  const guardDailyRes = checkDailyCapitalGuardTrigger(
    takeoverRes.pilot,
    safeDay,
    fullAdminConfig?.nationBuffs,
    baseSiegeCfg,
    cfg,
    baseTypesCfg,
    { skipWorldNewsAppend: true }
  );
  const initialized = guardDailyRes.pilot;
  const nodes = getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...initialized.baseStates,
  };
  const emittedNews: WorldNewsEntry[] = [
    ...takeoverRes.news,
    ...guardDailyRes.news,
  ];
  const m2Cfg = sanitizeBaseLifeMigration2Config(cfg.migration2);
  let pendingResidentsTransit = m2Cfg.enabled
    ? ensurePilotResidents(initialized).transit
    : [];
  const pendingLeftMap = { allied: 0, hostile: 0 };
  let maxSteppedDays = 0;

  for (const node of nodes) {
    const baseState = initialized.baseStates[node.id];
    const prevLife = baseState?.life;
    if (!baseState || !prevLife) continue;

    const days = Math.max(0, safeDay - Math.floor(prevLife.lastUpdateDay));
    if (days <= 0) continue;

    const faction = getSectorFaction(initialized, node.id);
    const completion = completeFinishedBuildingsForLife(
      prevLife,
      node.id,
      faction === 'allied',
      safeDay,
      cfg
    );
    const lifeWithDoneBuilds = completion.life;
    if (completion.news.length > 0) {
      emittedNews.push(...completion.news);
    }

    const mods = getBaseModifiers(
      {
        baseType: node.baseType,
        tier: lifeWithDoneBuilds.tier,
        traits: lifeWithDoneBuilds.traits,
        buildings: toCompletedBuildingInputs(lifeWithDoneBuilds.buildings),
        pop: lifeWithDoneBuilds.pop,
        garrison: lifeWithDoneBuilds.garrison,
        support: lifeWithDoneBuilds.support,
        effects: lifeWithDoneBuilds.effectRows,
        mkFloor: lifeWithDoneBuilds.mkFloor,
        capitalScaled: lifeWithDoneBuilds.capitalScaled,
      },
      cfg
    );

    const basePopCap = getBaseEffectivePopCap(
      lifeWithDoneBuilds,
      node.baseType,
      cfg,
      100
    );
    const maxPop = getBaseEffectivePopCap(
      lifeWithDoneBuilds,
      node.baseType,
      cfg,
      mods.popCapMultPct
    );

    // 1. Population
    if (days > maxSteppedDays) maxSteppedDays = days;
    const ownerScore = getOwnerViewScore(lifeWithDoneBuilds, faction);
    const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
    const trackMoodForBase =
      moodCfg.enabled && (faction === 'allied' || faction === 'hostile');
    const settledBefore = trackMoodForBase
      ? ensureBaseSettledInitialized(lifeWithDoneBuilds, cfg)
      : null;
    const m2ForBase =
      m2Cfg.enabled && (faction === 'allied' || faction === 'hostile');
    const jobAllocForBase = m2ForBase
      ? computeBuildingJobAllocations(lifeWithDoneBuilds, node.baseType, cfg, {
          baseTypesCfg,
          baseTypeVariant: node.baseTypeVariant,
        })
      : null;
    const baseHappiness = trackMoodForBase
      ? (lifeWithDoneBuilds.happiness ?? moodCfg.startHappiness)
      : moodCfg.startHappiness;
    const popStep = computePopulationStep({
      pop: lifeWithDoneBuilds.pop,
      popCarry: lifeWithDoneBuilds.popCarry ?? 0,
      maxPop,
      basePopCap,
      ownerScore,
      supply: lifeWithDoneBuilds.supply,
      underAttack: baseState.underAttack,
      days,
      cfg,
      attractionPct: mods.attractionPct,
      popGrowthPct: mods.popGrowthPct,
      deathPct: mods.extra.deathPct ?? 0,
      ...(trackMoodForBase
        ? {
            happiness: baseHappiness,
            settled: settledBefore!.settled,
          }
        : {}),
      ...(m2ForBase
        ? {
            unemploymentPct: jobAllocForBase!.unemploymentPct,
            reputationAttractionBonusPct: getReputationAttractionBonusPct(
              initialized,
              faction,
              cfg
            ),
            isWarFront: isBaseWarFront(initialized, node.id, faction),
          }
        : {}),
    });

    let nextPop = popStep.pop;
    let effLeftAfterRoute = popStep.left;
    let movedOutDelta = 0;
    if (m2ForBase && ((popStep.warLeft ?? 0) > 0 || (popStep.livingLeft ?? 0) > 0)) {
      const originSpeedPct =
        typeof mods.extra.transportSpeedPct === 'number' &&
        Number.isFinite(mods.extra.transportSpeedPct)
          ? mods.extra.transportSpeedPct
          : 0;
      const routeRes = routeBaseLeaversForDay({
        pilot: initialized,
        originId: node.id,
        faction,
        happiness: baseHappiness,
        originTransportSpeedPct: originSpeedPct,
        livingLeft: popStep.livingLeft ?? 0,
        warLeft: popStep.warLeft ?? 0,
        day: safeDay,
        cfg,
        baseTypesCfg,
        nodes,
      });
      for (const entry of routeRes.transitEntries) {
        pendingResidentsTransit = mergeTransitEntry(pendingResidentsTransit, entry);
      }
      if (routeRes.stayedBack > 0) {
        nextPop = Math.min(maxPop, nextPop + routeRes.stayedBack);
        effLeftAfterRoute = Math.max(0, effLeftAfterRoute - routeRes.stayedBack);
      }
      movedOutDelta = routeRes.movedOut;
      if (routeRes.leftMap > 0) {
        pendingLeftMap[faction] += routeRes.leftMap;
      }
    }

    const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
    const campEffects =
      campCfg.enabled && (faction === 'allied' || faction === 'hostile')
        ? getCampEffectsForBase(lifeWithDoneBuilds, maxPop, cfg)
        : null;
    const dailyCampRes =
      campEffects?.active
        ? runDailyCampStep({
            life: lifeWithDoneBuilds,
            sectorId: node.id,
            maxPop,
            popAfterStep: nextPop,
            days,
            day: safeDay,
            deathPctMod: mods.extra.deathPct ?? 0,
            cfg,
          })
        : null;
    if (dailyCampRes) {
      if (dailyCampRes.movedToHousing > 0) {
        nextPop = Math.min(maxPop, nextPop + dailyCampRes.movedToHousing);
      }
      if (dailyCampRes.news.length > 0) {
        emittedNews.push(...dailyCampRes.news);
      }
    }

    const settledAfter = trackMoodForBase
      ? applyPopulationDeltasToSettled(
          lifeWithDoneBuilds,
          {
            nextPop,
            births: popStep.births,
            deaths: popStep.deaths,
            arrived: popStep.arrived + (dailyCampRes?.movedToHousing ?? 0),
            left: effLeftAfterRoute,
          },
          cfg
        )
      : null;

    // 2. Supply (BR-20 Hậu cần hạm đội reduces base supply consumption; P2-6a camp occupancy scales decay)
    const admBaseMods = getBaseAdmiralMods(
      initialized,
      node.id,
      fullAdminConfig?.admirals
    );
    const nextSupply = computeSupplyStep({
      supply: lifeWithDoneBuilds.supply,
      underAttack: baseState.underAttack,
      days,
      cfg,
      supplyDecayPct: mods.supplyDecayPct + admBaseMods.supplyUsePct,
      supplyCapPlus: mods.extra.supplyCapPlus ?? 0,
      supplyDecayMult: campEffects?.supplyDecayMult ?? 1,
    });

    // 3. Garrison, support, local & patrol repairs + daily growth + auto-refill
    const nextGarrison = repairPool(lifeWithDoneBuilds.garrison, safeDay);
    const nextSupport = repairPool(lifeWithDoneBuilds.support, safeDay);
    const repairedLocal = lifeWithDoneBuilds.localSquad
      ? repairPool(lifeWithDoneBuilds.localSquad, safeDay)
      : undefined;
    const repairedPatrol = lifeWithDoneBuilds.patrolSquad
      ? repairPool(lifeWithDoneBuilds.patrolSquad, safeDay)
      : undefined;

    const prevPopMonth = lifeWithDoneBuilds.popMonth ?? {
      born: 0,
      died: 0,
      arrived: 0,
      left: 0,
    };
    const nextPopMonth: BaseLifePopMonthCounters = {
      born: prevPopMonth.born + popStep.births,
      died: prevPopMonth.died + popStep.deaths + (dailyCampRes?.campDeaths ?? 0),
      arrived: prevPopMonth.arrived + popStep.arrived,
      left: prevPopMonth.left + effLeftAfterRoute,
      ...(m2Cfg.enabled ||
      prevPopMonth.refugeesIn !== undefined ||
      prevPopMonth.refugeesRefused !== undefined ||
      prevPopMonth.movedOut !== undefined ||
      prevPopMonth.movedIn !== undefined ||
      movedOutDelta > 0
        ? {
            refugeesIn: prevPopMonth.refugeesIn ?? 0,
            refugeesRefused: prevPopMonth.refugeesRefused ?? 0,
            movedOut: (prevPopMonth.movedOut ?? 0) + movedOutDelta,
            movedIn: prevPopMonth.movedIn ?? 0,
          }
        : {}),
    };

    const nextSpareDamagedUntil = recoverSpareSlotsForDay(
      lifeWithDoneBuilds.spareDamagedUntil,
      safeDay
    );
    const lifeWithCamp = dailyCampRes ? dailyCampRes.life : lifeWithDoneBuilds;
    const baseAfterRepairs: BaseLifeState = {
      ...lifeWithCamp,
      pop: nextPop,
      popCarry: popStep.popCarry,
      popMonth: nextPopMonth,
      ...(settledAfter
        ? {
            settled: settledAfter.settled,
            cohorts: settledAfter.cohorts,
            unrest: settledAfter.unrest,
            settledV1Applied: true,
          }
        : {}),
      supply: nextSupply,
      garrison: nextGarrison,
      support: nextSupport,
      ...(repairedLocal ? { localSquad: repairedLocal } : {}),
      ...(repairedPatrol ? { patrolSquad: repairedPatrol } : {}),
      lastUpdateDay: safeDay,
    };
    if (nextSpareDamagedUntil) {
      baseAfterRepairs.spareDamagedUntil = nextSpareDamagedUntil;
    } else {
      delete baseAfterRepairs.spareDamagedUntil;
    }
    const grownLife = syncBaseSquadGrowth(
      baseAfterRepairs,
      node,
      forceCommitCfg,
      baseTypesCfg
    );

    const supportRecruitPct =
      faction === 'allied'
        ? getSupportRecruitCostPct(pilot, 'allied', fullAdminConfig?.nationBuffs)
        : 0;
    const autoRefillTravelDays =
      faction === 'allied'
        ? computeRecruitTravelDays(
            initialized,
            node.id,
            'allied',
            cfg,
            fullAdminConfig?.travel
          )
        : 0;
    const autoRefillMonthlyCrShare =
      faction === 'allied'
        ? computeBaseMonthlyCrShare(
            node,
            { ...baseState, life: grownLife },
            cfg,
            'allied'
          )
        : 0;
    const interimLife = tryAutoRefillBaseGarrison(
      grownLife,
      node.baseType,
      faction === 'allied',
      safeDay,
      cfg,
      supportRecruitPct,
      fullAdminConfig?.nationBuffs,
      autoRefillTravelDays,
      autoRefillMonthlyCrShare
    );

    // 4. Security score (only when switches.security is ON)
    const v2On = isSecurityV2Enabled(cfg);
    const oldBand = getSecurityBand(lifeWithDoneBuilds.score, cfg);
    let nextSecurity = interimLife.security;
    let nextScore = lifeWithDoneBuilds.score;
    if (cfg.switches.security) {
      if (v2On) {
        // Security v2: no daily drift; lazy-init security once from current score & derive life.score
        const resolvedSec =
          nextSecurity !== undefined
            ? node.baseType === 'capital' && faction !== 'neutral'
              ? 100000
              : clamp(nextSecurity, 0, 100000)
            : initBaseSecurityFromScore(
                lifeWithDoneBuilds.score,
                faction,
                node.baseType
              );
        nextSecurity = resolvedSec;
        nextScore = deriveScoreFromSecurity(
          resolvedSec,
          faction,
          node.baseType,
          cfg
        );
      } else {
        nextScore = resolveVssSecurityScore(
          initialized,
          node.id,
          node.baseType,
          interimLife,
          mods.tensionRatePct,
          cfg,
          false,
          mods.extra
        );
      }
    }
    const newBand = getSecurityBand(nextScore, cfg);

    // 5. News for allied bases
    const prevPopBucket =
      prevLife.lastPopMilestonePct ??
      computePopMilestoneBucket(prevLife.pop, maxPop);
    const nextPopBucket = computePopMilestoneBucket(nextPop, maxPop);

    if (faction === 'allied') {
      if (
        cfg.switches.security &&
        !v2On &&
        newBand.band.key !== oldBand.band.key
      ) {
        emittedNews.push({
          day: safeDay,
          kind: 'security_band',
          sectorId: node.id,
          params: {
            fromBand: oldBand.band.key,
            toBand: newBand.band.key,
            score: Math.round(nextScore),
          },
        });
      }
      if (maxPop > 0 && nextPopBucket !== prevPopBucket) {
        emittedNews.push({
          day: safeDay,
          kind: 'pop_milestone',
          sectorId: node.id,
          params: {
            fromPct: prevPopBucket,
            toPct: nextPopBucket,
            pop: nextPop,
            direction: nextPopBucket < prevPopBucket ? 'down' : 'up',
          },
        });
      }
      if (
        prevLife.supply >= cfg.security.supplyBadBelow &&
        nextSupply < cfg.security.supplyBadBelow
      ) {
        emittedNews.push({
          day: safeDay,
          kind: 'supply_low',
          sectorId: node.id,
          params: {
            supply: Math.round(nextSupply),
            threshold: cfg.security.supplyBadBelow,
          },
        });
      }
    }

    const nextChiVienKeepPct =
      faction === 'allied' || faction === 'hostile'
        ? computeDailyChiVienKeepPct(
            initialized,
            node.id,
            faction,
            nextScore,
            baseState.underAttack,
            cfg
          )
        : interimLife.chiVienKeepPct;

    const nextHappiness = trackMoodForBase
      ? stepBaseHappiness(
          {
            ...interimLife,
            score: nextScore,
          },
          days,
          node.baseType,
          cfg,
          {
            faction,
            underAttack: baseState.underAttack,
            policyWelfareCancelPct: resolvePolicyWelfareCancelPct(
              initialized,
              faction,
              fullAdminConfig?.nation
            ),
            baseTypesCfg,
            baseTypeVariant: node.baseTypeVariant,
          }
        )
      : interimLife.happiness;

    nextBaseStates[node.id] = {
      ...baseState,
      life: {
        ...interimLife,
        score: nextScore,
        ...(nextSecurity !== undefined ? { security: nextSecurity } : {}),
        ...(nextChiVienKeepPct !== undefined
          ? { chiVienKeepPct: nextChiVienKeepPct }
          : {}),
        ...(nextHappiness !== undefined ? { happiness: nextHappiness } : {}),
        lastPopMilestonePct: nextPopBucket,
      },
    };
  }

  let pilotAfterBases: PilotAccount = {
    ...initialized,
    baseStates: nextBaseStates,
  };
  if (m2Cfg.enabled) {
    const baseRes = ensurePilotResidents(pilotAfterBases);
    const nextLeftMap = {
      allied: (baseRes.leftMapMonth?.allied ?? 0) + pendingLeftMap.allied,
      hostile: (baseRes.leftMapMonth?.hostile ?? 0) + pendingLeftMap.hostile,
    };
    pilotAfterBases = {
      ...pilotAfterBases,
      residents: {
        ...baseRes,
        transit: pendingResidentsTransit,
        ...(nextLeftMap.allied > 0 || nextLeftMap.hostile > 0
          ? { leftMapMonth: nextLeftMap }
          : {}),
      },
    };
    if (maxSteppedDays > 0) {
      pilotAfterBases = generateOutsideRefugeesForDay(
        pilotAfterBases,
        safeDay,
        maxSteppedDays,
        cfg,
        { baseTypesCfg, nodes }
      );
    }
    const relocDaily = runDailyRelocationStep(
      pilotAfterBases,
      safeDay,
      Math.max(1, maxSteppedDays),
      { ...(fullAdminConfig ?? {}), baseLife: cfg },
      { nodes }
    );
    pilotAfterBases = relocDaily.pilot;
    if (relocDaily.news.length > 0) {
      emittedNews.push(...relocDaily.news);
    }

    const hadCampBefore = new Set<string>();
    for (const node of nodes) {
      if ((pilotAfterBases.baseStates?.[node.id]?.life?.camp?.pop ?? 0) > 0) {
        hadCampBefore.add(node.id);
      }
    }

    pilotAfterBases = processResidentTransitArrivals(
      pilotAfterBases,
      safeDay,
      cfg,
      { baseTypesCfg, nodes }
    );

    const newlyOpenedCampIds: string[] = [];
    for (const node of nodes) {
      if (
        !hadCampBefore.has(node.id) &&
        (pilotAfterBases.baseStates?.[node.id]?.life?.camp?.pop ?? 0) > 0
      ) {
        newlyOpenedCampIds.push(node.id);
      }
    }
    if (newlyOpenedCampIds.length > 0) {
      const ministryCampRes = runMinistryAutoRelocation(
        pilotAfterBases,
        safeDay,
        { ...(fullAdminConfig ?? {}), baseLife: cfg },
        { onlySectorIds: newlyOpenedCampIds, baseTypesCfg, nodes }
      );
      pilotAfterBases = ministryCampRes.pilot;
    }
  }

  // P2-6a ITEM 3 & 4: Government auto-upgrade trai_tam_cu & monthly camp relief (both factions)
  if (sanitizeBaseLifeCampConfig(cfg.camp).enabled) {
    for (const node of nodes) {
      const st = pilotAfterBases.baseStates?.[node.id];
      if (
        !st ||
        (st.faction !== 'allied' && st.faction !== 'hostile') ||
        st.status !== 'operational' ||
        !st.life?.camp ||
        st.life.camp.pop <= 0
      ) {
        continue;
      }
      pilotAfterBases = maybeQueueCampAutoUpgrade(
        pilotAfterBases,
        node.id,
        safeDay,
        cfg,
        { nationBuffsCfg: fullAdminConfig?.nationBuffs }
      ).pilot;
      pilotAfterBases = maybeRequestCampRelief(
        pilotAfterBases,
        node.id,
        safeDay,
        cfg,
        {
          nationCfg: fullAdminConfig?.nation,
          worldTimeCfg: fullAdminConfig?.worldTime,
        }
      ).pilot;
    }
  }

  // P2-12 ITEM 2 & 3: Daily social fund campaign resolution + government auto campaigns (both factions)
  const campaignTickRes = tickSocialFundCampaignsForDay(
    pilotAfterBases,
    safeDay,
    cfg,
    {
      nodes,
      baseTypesCfg,
      worldTimeCfg,
      skipWorldNewsAppend: true,
    }
  );
  pilotAfterBases = campaignTickRes.pilot;
  if (campaignTickRes.news.length > 0) {
    emittedNews.push(...campaignTickRes.news);
  }
  const govCampaignRes = runGovernmentAutoSocialCampaigns(
    pilotAfterBases,
    safeDay,
    cfg,
    {
      nodes,
      baseTypesCfg,
      worldTimeCfg,
    }
  );
  pilotAfterBases = govCampaignRes.pilot;

  const fleetTickRes = tickFleetsForDayWithEvents(
    pilotAfterBases,
    safeDay,
    fullAdminConfig,
    { skipWorldNewsAppend: true }
  );
  if (fleetTickRes.news.length > 0) {
    emittedNews.push(...fleetTickRes.news);
  }
  const afterGearTransfers = tickGearTransfersForDay(
    fleetTickRes.pilot,
    safeDay,
    fullAdminConfig
  );
  const fleetCommandRes = runDailyFleetCommandPassWithEvents(
    afterGearTransfers,
    safeDay,
    fullAdminConfig,
    { skipWorldNewsAppend: true }
  );
  if (fleetCommandRes.news.length > 0) {
    emittedNews.push(...fleetCommandRes.news);
  }
  const fleetCommandedPilot = fleetCommandRes.pilot;

  const managerAutoRes = tickForceCommitManagerAutoForDay(
    fleetCommandedPilot,
    safeDay,
    {
      forceCommitCfg,
      baseSiegeCfg,
      baseLifeCfg: cfg,
      baseTypesCfg,
    }
  );
  if (managerAutoRes.news.length > 0) {
    emittedNews.push(...managerAutoRes.news);
  }

  const cruiseRes = runDailyCruiseMissileAutoFire(
    managerAutoRes.pilot,
    safeDay,
    fullAdminConfig,
    { rng, skipWorldNewsAppend: true }
  );
  if (cruiseRes.news.length > 0) {
    emittedNews.push(...cruiseRes.news);
  }

  const newsCap = Math.max(0, Math.floor(cfg.newsSize));
  const combinedNews =
    emittedNews.length > 0
      ? [...(initialized.worldNews ?? []), ...emittedNews]
      : initialized.worldNews;
  const nextWorldNews =
    combinedNews !== undefined
      ? newsCap === 0
        ? []
        : combinedNews.length > newsCap
          ? combinedNews.slice(combinedNews.length - newsCap)
          : combinedNews
      : undefined;

  const rawBasePilotAfterCore: PilotAccount = {
    ...cruiseRes.pilot,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  const monthlyReportRes = applyMonthlyPopReportRollover(
    rawBasePilotAfterCore,
    cfg,
    safeDay,
    worldTimeCfg
  );
  if (monthlyReportRes.news.length > 0) {
    emittedNews.push(...monthlyReportRes.news);
  }
  const monthlySecurityRes = applyMonthlySecurityRollover(
    monthlyReportRes.pilot,
    cfg,
    safeDay,
    worldTimeCfg
  );
  if (monthlySecurityRes.news.length > 0) {
    emittedNews.push(...monthlySecurityRes.news);
  }
  const daysPerMonth = Math.max(1, worldTimeCfg?.daysPerMonth ?? 30);
  const completedWorldMonths = Math.floor((safeDay + 1e-9) / daysPerMonth);
  const basePilotAfterCore = tickAdmiralTrainingForMonth(
    monthlySecurityRes.pilot,
    completedWorldMonths,
    fullAdminConfig
  );

  const clashRes = cfg.switches.clashes
    ? resolveClashesForDay(
        basePilotAfterCore,
        cfg,
        safeDay,
        rng,
        baseSiegeCfg,
        undefined,
        baseBuffsCfg,
        baseCaptureCfg,
        rawNationCfg,
        baseTypesCfg,
        fullAdminConfig?.nationBuffs,
        fullAdminConfig
      )
    : {
        pilot: basePilotAfterCore,
        news: [] as WorldNewsEntry[],
        raidNotices: [] as RaidStrikeResult[],
      };

  const autoAdminCfg: Partial<AdminConfig> = {
    ...(fullAdminConfig ?? {}),
    baseLife: cfg,
    ...(baseSiegeCfg ? { baseSiege: baseSiegeCfg as AdminConfig['baseSiege'] } : {}),
    ...(worldTimeCfg ? { worldTime: worldTimeCfg as AdminConfig['worldTime'] } : {}),
    ...(rawNationCfg ? { nation: rawNationCfg as AdminConfig['nation'] } : {}),
    ...(baseBuffsCfg ? { baseBuffs: baseBuffsCfg as AdminConfig['baseBuffs'] } : {}),
    ...(baseCaptureCfg ? { baseCapture: baseCaptureCfg as AdminConfig['baseCapture'] } : {}),
    ...(baseTypesCfg ? { baseTypes: baseTypesCfg as AdminConfig['baseTypes'] } : {}),
    ...(forceCommitCfg ? { forceCommit: forceCommitCfg as AdminConfig['forceCommit'] } : {}),
  };

  const event3Res = tickMonthlyWorldAndNationEvents(
    clashRes.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );
  if (event3Res.news.length > 0) {
    emittedNews.push(...event3Res.news);
  }

  const baseEventRes = tickBaseEventsForDay(
    event3Res.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );
  if (baseEventRes.news.length > 0) {
    emittedNews.push(...baseEventRes.news);
  }

  const storyRes = runStorytellerForDay(
    baseEventRes.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );

  const worldFxRes = tickWorldFxForDay(
    storyRes.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );

  const reinforceRes = tickBaseReinforcementsForDay(
    worldFxRes.pilot,
    safeDay,
    autoAdminCfg
  );

  const deployedPilot = reinforceRes.pilot.autoDeployOrder
    ? runAutoDeployOrder(reinforceRes.pilot, autoAdminCfg, rng).pilot
    : reinforceRes.pilot;

  const civilDayRes = tickCivilForceForDay(
    deployedPilot,
    safeDay,
    autoAdminCfg
  );
  const civilPilotAfterMonth =
    safeDay > 0 && safeDay % daysPerMonth === 0
      ? tickCivilForceForMonth(civilDayRes.pilot, safeDay, autoAdminCfg, rng).pilot
      : civilDayRes.pilot;

  const convoyRes = runSupplyConvoysForDay(
    civilPilotAfterMonth,
    safeDay,
    autoAdminCfg,
    rng
  );

  const fleetEventRes = runFleetEventsForDay(
    convoyRes.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );

  const gearAutoRes = tickGearMarketAutoForDay(
    fleetEventRes.pilot,
    safeDay,
    autoAdminCfg
  );

  const gearShipRes = tickGearShipmentsForDay(
    gearAutoRes.pilot,
    safeDay,
    autoAdminCfg,
    rng
  );

  const autoRes = tickAutoMissionsForDay(
    gearShipRes.pilot,
    safeDay,
    autoAdminCfg,
    rng,
    {
      onApplyMissionWin: applyMissionBattleWin,
      onSecurityJump: applySecurityJump,
      onRecordSecurityEvent: recordSecurityEvent,
    },
    safeDay
  );

  const postMissionPilot = cfg.switches.missions
    ? refreshBaseMissionsForDay(autoRes.pilot, cfg, safeDay, rng)
    : autoRes.pilot;

  // BR-23: Record daily HP% & Shield% history snapshot (last 30 days, both factions)
  let historyUpdatedStates: Record<string, BaseRuntimeState> | null = null;
  for (const node of getMapNodes()) {
    const st = postMissionPilot.baseStates?.[node.id];
    if (!st?.life) continue;
    const fac = getSectorFaction(postMissionPilot, node.id);
    if (fac !== 'allied' && fac !== 'hostile') continue;
    const pct = computeBaseSiegePctForHistory(
      st,
      node.baseType,
      baseSiegeCfg,
      cfg,
      baseTypesCfg,
      node.baseTypeVariant
    );
    if (!historyUpdatedStates) {
      historyUpdatedStates = { ...postMissionPilot.baseStates };
    }
    historyUpdatedStates[node.id] = {
      ...st,
      life: {
        ...st.life,
        history: appendBaseHistoryDay(st.life.history, {
          day: safeDay,
          hpPct: pct.hpPct,
          shieldPct: pct.shieldPct,
        }),
      },
    };
  }
  const finalPilot: PilotAccount = historyUpdatedStates
    ? { ...postMissionPilot, baseStates: historyUpdatedStates }
    : postMissionPilot;

  const combinedDayNews =
    clashRes.news.length > 0 ||
    storyRes.news.length > 0 ||
    convoyRes.news.length > 0 ||
    gearShipRes.news.length > 0 ||
    autoRes.news.length > 0
      ? [
          ...emittedNews,
          ...clashRes.news,
          ...storyRes.news,
          ...convoyRes.news,
          ...gearShipRes.news,
          ...autoRes.news,
        ]
      : emittedNews;

  return {
    pilot: finalPilot,
    news: combinedDayNews,
    raidNotices: clashRes.raidNotices,
  };
}

export function recordSecurityEvent(
  pilot: PilotAccount,
  sectorId: string,
  delta: Partial<BaseLifeSecMonthCounters>,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): PilotAccount {
  if (!cfg.switches.life || !cfg.switches.security || !isSecurityV2Enabled(cfg)) {
    return pilot;
  }
  const baseState = pilot.baseStates?.[sectorId];
  const prevLife = baseState?.life;
  if (!baseState || !prevLife) return pilot;

  const node = getMapNodeById(sectorId);
  const faction = getSectorFaction(pilot, sectorId);
  if (faction === 'neutral' || node?.baseType === 'capital') {
    return pilot;
  }

  const add = (n: number | undefined) =>
    typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  const dPatrol = add(delta.patrolSorties);
  const dPirate = add(delta.pirateSorties);
  const dWins = add(delta.wins);
  const dRaided = add(delta.raided);
  const dLost = add(delta.lost);
  const dPirateUnanswered = add(delta.pirateUnanswered);
  if (
    dPatrol === 0 &&
    dPirate === 0 &&
    dWins === 0 &&
    dRaided === 0 &&
    dLost === 0 &&
    dPirateUnanswered === 0
  ) {
    return pilot;
  }

  const prevSm = prevLife.secMonth ?? createEmptySecMonth();
  const nextSm: BaseLifeSecMonthCounters = {
    patrolSorties: prevSm.patrolSorties + dPatrol,
    pirateSorties: prevSm.pirateSorties + dPirate,
    wins: prevSm.wins + dWins,
    raided: prevSm.raided + dRaided,
    lost: prevSm.lost + dLost,
    pirateUnanswered: prevSm.pirateUnanswered + dPirateUnanswered,
  };

  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...baseState,
        life: {
          ...prevLife,
          secMonth: nextSm,
        },
      },
    },
  };
}

/**
 * Applies a one-shot security score jump (v1) or increments monthly secMonth counters (v2).
 * No-op when switches.security is OFF or on fixed-score bases.
 */
export function applySecurityJump(
  pilot: PilotAccount,
  sectorId: string,
  key: keyof BaseLifeSecurityJumpsConfig,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  gearCount?: number
): PilotAccount {
  if (!cfg.switches.life || !cfg.switches.security) return pilot;
  const baseState = pilot.baseStates?.[sectorId];
  const prevLife = baseState?.life;
  if (!baseState || !prevLife) return pilot;

  const node = getMapNodeById(sectorId);
  const faction = getSectorFaction(pilot, sectorId);
  if (faction === 'neutral' || node?.baseType === 'capital') {
    return pilot;
  }

  if (isSecurityV2Enabled(cfg)) {
    const safeGear =
      typeof gearCount === 'number' && Number.isFinite(gearCount) && gearCount > 0
        ? Math.floor(gearCount)
        : 1;
    switch (key) {
      case 'patrolWin':
        return recordSecurityEvent(
          pilot,
          sectorId,
          { patrolSorties: safeGear, wins: 1 },
          cfg
        );
      case 'wonDefend':
      case 'skirmishWon':
        return recordSecurityEvent(pilot, sectorId, { wins: 1 }, cfg);
      case 'lostBattle':
      case 'skirmishLost':
        return recordSecurityEvent(pilot, sectorId, { lost: 1 }, cfg);
      case 'unansweredRaid':
        return recordSecurityEvent(pilot, sectorId, { raided: 1 }, cfg);
      case 'supplyDelivered':
        return pilot;
    }
  }

  const jump = cfg.security.jumps[key] ?? 0;
  if (jump === 0) return pilot;

  const prevOwnerThreat =
    faction === 'hostile'
      ? clamp(100 - prevLife.score, 0, 100)
      : clamp(prevLife.score, 0, 100);
  const nextOwnerThreat = clamp(prevOwnerThreat + jump, 0, 100);
  const nextScore = round2(
    clamp(
      faction === 'hostile' ? 100 - nextOwnerThreat : nextOwnerThreat,
      0,
      100
    )
  );

  if (nextScore === prevLife.score) return pilot;

  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...baseState,
        life: {
          ...prevLife,
          score: nextScore,
        },
      },
    },
  };
}

/**
 * Advances base-life simulation from `clock.lastSimDay` (or `fallbackStartDay` when null)
 * up to `floor(clock.worldDay)` in blocks of `cfg.updateEveryDays`, capped at `cfg.maxCatchUpDays`.
 * Returns the exact same pilot reference when `cfg.switches.life` is false.
 */
export function advanceBaseLifeToDay(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  rng: () => number = Math.random,
  fallbackStartDay?: number,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  nationCfg?: Partial<NationConfig> | null,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  fullAdminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  blocksRun: number;
  news: WorldNewsEntry[];
  raidNotices: RaidStrikeResult[];
} {
  const targetDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const effectRefreshCfg = { nation: nationCfg, baseLife: cfg };
  if (!cfg.switches.life) {
    let nextPilot = pilot;
    if (nationCfg?.switches?.managers) {
      nextPilot = processManagerTransferArrivals(
        nextPilot,
        targetDay,
        nationCfg,
        cfg
      );
    }
    if (nextPilot.nationInbox?.items?.some((item) => item.status === 'open')) {
      nextPilot = expireInbox(nextPilot, targetDay, nationCfg, cfg).pilot;
    }
    return {
      pilot: refreshBaseEffects(nextPilot, effectRefreshCfg),
      blocksRun: 0,
      news: [],
      raidNotices: [],
    };
  }
  const rawLastSim = pilot.worldClock?.lastSimDay;
  const hasLastSim =
    typeof rawLastSim === 'number' &&
    Number.isFinite(rawLastSim) &&
    rawLastSim >= 0;

  const prevSimDay = hasLastSim
    ? Math.floor(rawLastSim as number)
    : Math.max(
        0,
        Math.floor(
          fallbackStartDay !== undefined ? fallbackStartDay : targetDay
        )
      );

  const rawElapsed = Math.max(0, targetDay - prevSimDay);
  const maxCatchUp = Math.max(0, Math.floor(cfg.maxCatchUpDays));
  const cappedElapsed = Math.min(rawElapsed, maxCatchUp);
  const step: 1 | 3 = cfg.updateEveryDays === 3 ? 3 : 1;
  const blocks = Math.floor(cappedElapsed / step);

  // If rawElapsed exceeded maxCatchUp, anchor effective start to targetDay - cappedElapsed
  // so skipped excess days do not inflate the first block's `days` delta or replay later.
  const effectiveStart =
    rawElapsed > cappedElapsed ? targetDay - cappedElapsed : prevSimDay;

  // Initialize life on first run if needed (anchored to effectiveStart when running blocks, else targetDay)
  let currentPilot = initBaseLife(
    pilot,
    cfg,
    rng,
    undefined,
    blocks > 0 ? effectiveStart : targetDay,
    nationCfg,
    forceCommitCfg,
    baseTypesCfg
  );

  if (blocks <= 0) {
    if (nationCfg?.switches?.managers) {
      currentPilot = processManagerTransferArrivals(
        currentPilot,
        targetDay,
        nationCfg,
        cfg
      );
    }
    if (currentPilot.nationInbox?.items?.some((item) => item.status === 'open')) {
      currentPilot = expireInbox(currentPilot, targetDay, nationCfg, cfg).pilot;
    }
    currentPilot = refreshBaseEffects(currentPilot, effectRefreshCfg);
    // On first initialization (lastSimDay === null), record lastSimDay = targetDay
    const nextLastSimDay = hasLastSim ? prevSimDay : targetDay;
    if (
      currentPilot === pilot &&
      currentPilot.worldClock.lastSimDay === nextLastSimDay
    ) {
      return { pilot, blocksRun: 0, news: [], raidNotices: [] };
    }
    return {
      pilot: {
        ...currentPilot,
        worldClock: {
          ...currentPilot.worldClock,
          lastSimDay: nextLastSimDay,
        },
      },
      blocksRun: 0,
      news: [],
      raidNotices: [],
    };
  }

  if (rawElapsed > cappedElapsed) {
    const alignedBases: Record<string, BaseRuntimeState> = {
      ...currentPilot.baseStates,
    };
    let alignedChanged = false;
    for (const [id, bs] of Object.entries(alignedBases)) {
      if (!bs.life) continue;
      if (bs.life.lastUpdateDay < effectiveStart) {
        alignedBases[id] = {
          ...bs,
          life: { ...bs.life, lastUpdateDay: effectiveStart },
        };
        alignedChanged = true;
      }
    }
    if (alignedChanged) {
      currentPilot = { ...currentPilot, baseStates: alignedBases };
    }
  }

  const allNews: WorldNewsEntry[] = [];
  const collectedRaidNotices: RaidStrikeResult[] = [];
  let lastSimulatedDay = effectiveStart;
  for (let i = 1; i <= blocks; i++) {
    lastSimulatedDay = effectiveStart + i * step;
    const res = runLifeUpdate(
      currentPilot,
      cfg,
      lastSimulatedDay,
      rng,
      baseSiegeCfg,
      worldTimeCfg,
      nationCfg,
      baseBuffsCfg,
      baseCaptureCfg,
      baseTypesCfg,
      forceCommitCfg,
      fullAdminConfig
    );
    currentPilot = res.pilot;
    if (
      nationCfg?.switches?.enemyManagers &&
      res.raidNotices?.some((n) => n.flipped)
    ) {
      currentPilot = syncEnemyManagers(currentPilot, nationCfg, cfg).pilot;
    }
    if (nationCfg?.switches?.managers) {
      currentPilot = processManagerTransferArrivals(
        currentPilot,
        lastSimulatedDay,
        nationCfg,
        cfg
      );
    }
    if (currentPilot.nationInbox?.items?.some((item) => item.status === 'open')) {
      currentPilot = expireInbox(
        currentPilot,
        lastSimulatedDay,
        nationCfg,
        cfg
      ).pilot;
    }
    const govRes = runBaseGovernment(
      currentPilot,
      lastSimulatedDay,
      cfg,
      fullAdminConfig?.nationBuffs,
      {
        nationCfg,
        baseSiegeCfg,
        baseTypesCfg,
        worldTimeCfg,
      }
    );
    currentPilot = govRes.pilot;
    if (res.news.length > 0) {
      allNews.push(...res.news);
    }
    if (govRes.news.length > 0) {
      allNews.push(...govRes.news);
    }
    // Keep at most ONE incoming raid toast across a catch-up update
    if (
      collectedRaidNotices.length === 0 &&
      res.raidNotices &&
      res.raidNotices.length > 0
    ) {
      collectedRaidNotices.push(res.raidNotices[0]);
    }
  }

  if (nationCfg?.switches?.managers && targetDay > lastSimulatedDay) {
    currentPilot = processManagerTransferArrivals(
      currentPilot,
      targetDay,
      nationCfg,
      cfg
    );
  }
  if (
    targetDay > lastSimulatedDay &&
    currentPilot.nationInbox?.items?.some((item) => item.status === 'open')
  ) {
    currentPilot = expireInbox(currentPilot, targetDay, nationCfg, cfg).pilot;
  }
  currentPilot = refreshBaseEffects(currentPilot, effectRefreshCfg);

  const finalLastSimDay =
    rawElapsed > cappedElapsed ? targetDay : lastSimulatedDay;

  return {
    pilot: {
      ...currentPilot,
      worldClock: {
        ...currentPilot.worldClock,
        lastSimDay: finalLastSimDay,
      },
    },
    blocksRun: blocks,
    news: allNews,
    raidNotices: collectedRaidNotices,
  };
}
