import { getPrebuiltBuildingsForTier } from '../data/baseBuildings';
import { rollBaseTraits } from '../data/baseTraits';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseFaction,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeSecurityBand,
  BaseLifeSecurityJumpsConfig,
  BaseLifeState,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
  WorldNewsKind,
} from '../types/game';
import { DEFAULT_BASE_LIFE_CONFIG, getTierPopCap } from './baseLifeConfig';
export { getTierPopCap } from './baseLifeConfig';
import { completeFinishedBuildingsForLife } from './baseBuildingsEngine';
import { resolveClashesForDay } from './baseClashes';
import { tryAutoRefillBaseGarrison } from './baseEconomy';
import {
  refreshBaseEffects,
  sanitizeBaseEffectRows,
  sumEffectRows,
} from './baseEffects';
import { refreshBaseMissionsForDay } from './baseMissions';
import { getBaseModifiers } from './baseModifiers';
import { getSectorFaction, neighbours } from './frontline';
import { processManagerTransferArrivals } from './managers';
import { syncEnemyManagers } from './enemyFaction';
import { expireInbox } from './nationInbox';
import type { RaidStrikeResult } from './mapWorld';

const VALID_MISSION_KINDS: ReadonlySet<BaseMissionKind> = new Set([
  'tuan_tra',
  'ho_tong',
  'trinh_sat',
  'truy_quet',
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
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeGarrisonState>)
      : {};
  const ready =
    typeof src.ready === 'number' && Number.isFinite(src.ready)
      ? Math.max(0, Math.round(src.ready))
      : 0;
  const damagedUntil = Array.isArray(src.damagedUntil)
    ? src.damagedUntil
        .filter((d): d is number => typeof d === 'number' && Number.isFinite(d) && d >= 0)
        .map((d) => Math.floor(d))
    : [];
  return { ready, damagedUntil };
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
      b.buildPayer === 'base' || b.buildPayer === 'commander'
        ? b.buildPayer
        : undefined;
    const buildCost =
      typeof b.buildCost === 'number' && Number.isFinite(b.buildCost) && b.buildCost >= 0
        ? Math.round(b.buildCost)
        : undefined;
    out.push({
      id,
      level,
      doneDay,
      ...(typeof b.prebuilt === 'boolean' ? { prebuilt: b.prebuilt } : {}),
      ...(buildPayer !== undefined ? { buildPayer } : {}),
      ...(buildCost !== undefined ? { buildCost } : {}),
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
    seen.add(id);
    out.push({
      id,
      kind: m.kind as BaseMissionKind,
      ...(targetId !== undefined ? { targetId } : {}),
      expiresDay,
      ...(size !== undefined ? { size } : {}),
      rewardCredits,
      rewardWp,
    });
  }
  return out.length > 0 ? out : undefined;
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

  return {
    tier,
    pop,
    popCarry,
    supply,
    score,
    traits,
    fund,
    ...(fundWp !== undefined ? { fundWp } : {}),
    ...(battleMonth !== undefined ? { battleMonth } : {}),
    garrison: sanitizeGarrisonState(src.garrison),
    support: sanitizeGarrisonState(src.support),
    buildings: sanitizeBuildingStates(src.buildings),
    lastUpdateDay,
    ...(lastPopMilestonePct !== undefined ? { lastPopMilestonePct } : {}),
    ...(buildsStarted !== undefined ? { buildsStarted } : {}),
    ...(autoRefill !== undefined ? { autoRefill } : {}),
    ...(missions !== undefined ? { missions } : {}),
    ...(intelUntil !== undefined ? { intelUntil } : {}),
    ...(intelLv2Until !== undefined ? { intelLv2Until } : {}),
    ...(effectRows !== undefined ? { effectRows } : {}),
  };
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
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.doneDay !== null && b.doneDay !== undefined) continue;
    if (b.level <= 0) continue;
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
  initDay?: number
): PilotAccount {
  const nodes = getMapNodes();
  const mapSeed = seedKey ?? getActiveMap().mapId;
  const currentDay = Math.max(
    0,
    Math.floor(initDay !== undefined ? initDay : (pilot.worldClock?.worldDay ?? 0))
  );

  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };

  for (const node of nodes) {
    const existing = nextBaseStates[node.id];
    if (existing?.life) continue;

    const tier = clamp(
      cfg.startTierByType[node.baseType] ?? 1,
      1,
      Math.max(1, cfg.tiers.length)
    );
    const tierRow = cfg.tiers[tier - 1] ?? cfg.tiers[0];
    const basePopCap = getTierPopCap(cfg, tierRow);
    const startPop = Math.round(
      basePopCap * (cfg.population.startPopPct / 100)
    );
    const nodeRng = mulberry32(hashSeedString(`${mapSeed}::${node.id}`));
    const traits = rollBaseTraits(nodeRng, cfg, node.baseType === 'capital');
    const prebuiltIds = getPrebuiltBuildingsForTier(tier, cfg);
    const buildings: BaseLifeBuildingState[] = prebuiltIds.map((id) => ({
      id,
      level: 1,
      doneDay: null,
      prebuilt: true,
    }));

    const baseState: BaseRuntimeState = existing
      ? { ...existing }
      : {
          faction: node.initialFaction,
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
        };

    const draftLife: BaseLifeState = {
      tier,
      pop: startPop,
      supply: round2(clamp(cfg.supply.start, 0, 100)),
      score: NEUTRAL_BASE_SECURITY_SCORE,
      traits,
      fund: 0,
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
    };

    const mods = getBaseModifiers(
      {
        baseType: node.baseType,
        tier: draftLife.tier,
        traits: draftLife.traits,
        buildings: toCompletedBuildingInputs(draftLife.buildings),
        pop: draftLife.pop,
        effects: draftLife.effectRows,
      },
      cfg
    );
    const effectivePopCap = Math.max(
      1,
      Math.round(basePopCap * (mods.popCapMultPct / 100))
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
    draftLife.lastPopMilestonePct = computePopMilestoneBucket(
      draftLife.pop,
      effectivePopCap
    );

    baseState.life = draftLife;
    nextBaseStates[node.id] = baseState;
    changed = true;
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

function repairPool(
  pool: BaseLifeGarrisonState,
  day: number
): BaseLifeGarrisonState {
  if (pool.damagedUntil.length === 0) return pool;
  let repaired = 0;
  const remaining: number[] = [];
  for (const untilDay of pool.damagedUntil) {
    if (untilDay <= day) {
      repaired += 1;
    } else {
      remaining.push(untilDay);
    }
  }
  if (repaired === 0) return pool;
  return {
    ready: pool.ready + repaired,
    damagedUntil: remaining,
  };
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
  days: number;
  cfg: BaseLifeConfig;
  attractionPct?: number;
  popGrowthPct?: number;
  deathPct?: number;
}

export interface PopulationStepResult {
  pop: number;
  popCarry: number;
  naturalDelta: number;
  migrationDelta: number;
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

  const safetyTerm = clamp(1 - ownerScore / 50, -1, 1);
  const supplyTerm = (supply - 50) / 50;
  const freeShare =
    safeMaxPop > 0 ? clamp((safeMaxPop - safePop) / safeMaxPop, 0, 1) : 0;
  const am = 1 + attractionPct / 100;

  const effectiveDeathPctPerDay =
    deathPct !== 0
      ? cfg.population.deathPctPerDay * Math.max(0, 1 + deathPct / 100)
      : cfg.population.deathPctPerDay;
  const naturalDelta =
    safePop *
    (cfg.population.birthPctPerDay - effectiveDeathPctPerDay) *
    (1 + popGrowthPct / 100) *
    (safeDays / 100);

  if (cfg.population.migrationScalesWithPop === false) {
    const rawAttraction =
      (0.5 * safetyTerm + 0.3 * supplyTerm + 0.2 * freeShare) * am;
    const attraction = clamp(rawAttraction, -1, 1);
    const migrationDelta =
      Math.max(0, basePopCap) *
      cfg.population.migrationPctPerDay *
      attraction *
      (safeDays / 100);
    const nextPop = Math.round(
      clamp(safePop + naturalDelta + migrationDelta, 0, safeMaxPop)
    );
    return {
      pop: nextPop,
      popCarry: 0,
      naturalDelta,
      migrationDelta,
    };
  }

  const pull =
    (Math.max(0, 0.5 * safetyTerm) +
      Math.max(0, 0.3 * supplyTerm) +
      0.2 * freeShare) *
    am;
  const push =
    (Math.max(0, -0.5 * safetyTerm) + Math.max(0, -0.3 * supplyTerm)) * am;
  const migrationDelta =
    (cfg.population.migrationPctPerDay / 100) *
    safeDays *
    ((safeMaxPop - safePop) * pull - safePop * push);

  const exact = clamp(
    safePop + safeCarry + naturalDelta + migrationDelta,
    0,
    safeMaxPop
  );
  const nextPop = Math.floor(exact);
  const nextCarry = exact - nextPop;
  return {
    pop: nextPop,
    popCarry: nextCarry,
    naturalDelta,
    migrationDelta,
  };
}

export function computeSupplyStep(params: {
  supply: number;
  underAttack: boolean;
  days: number;
  cfg: BaseLifeConfig;
  supplyDecayPct: number;
  supplyCapPlus?: number;
}): number {
  const {
    supply,
    underAttack,
    days,
    cfg,
    supplyDecayPct,
    supplyCapPlus = 0,
  } = params;
  const supplyCap = Math.max(0, 100 + supplyCapPlus);
  const safeDays = Math.max(0, days);
  const passiveLevel = clamp(cfg.supply.passiveLevel ?? 50, 0, 100);
  const passiveRefillPerDay = Math.max(0, cfg.supply.passiveRefillPerDay ?? 1);

  if (underAttack) {
    const supplyDecay = Math.max(
      0,
      cfg.supply.decayUnderAttackPerDay * safeDays * (1 + supplyDecayPct / 100)
    );
    return round2(clamp(supply - supplyDecay, 0, supplyCap));
  }

  if (supply > passiveLevel) {
    const supplyDecay = Math.max(
      0,
      cfg.supply.decayPerDay * safeDays * (1 + supplyDecayPct / 100)
    );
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
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null
): LifeUpdateResult {
  if (!cfg.switches.life) {
    return { pilot, news: [], raidNotices: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const initialized = initBaseLife(pilot, cfg, rng);
  const nodes = getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...initialized.baseStates,
  };
  const emittedNews: WorldNewsEntry[] = [];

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
      },
      cfg
    );

    const tierRow =
      cfg.tiers[clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1] ??
      cfg.tiers[0];
    const basePopCap = getTierPopCap(cfg, tierRow);
    const maxPop = Math.max(
      0,
      Math.round(basePopCap * (mods.popCapMultPct / 100))
    );

    // 1. Population
    const ownerScore = getOwnerViewScore(lifeWithDoneBuilds, faction);
    const popStep = computePopulationStep({
      pop: lifeWithDoneBuilds.pop,
      popCarry: lifeWithDoneBuilds.popCarry ?? 0,
      maxPop,
      basePopCap,
      ownerScore,
      supply: lifeWithDoneBuilds.supply,
      days,
      cfg,
      attractionPct: mods.attractionPct,
      popGrowthPct: mods.popGrowthPct,
      deathPct: mods.extra.deathPct ?? 0,
    });
    const nextPop = popStep.pop;

    // 2. Supply
    const nextSupply = computeSupplyStep({
      supply: lifeWithDoneBuilds.supply,
      underAttack: baseState.underAttack,
      days,
      cfg,
      supplyDecayPct: mods.supplyDecayPct,
      supplyCapPlus: mods.extra.supplyCapPlus ?? 0,
    });

    // 3. Garrison & support repairs + daily auto-refill
    const nextGarrison = repairPool(lifeWithDoneBuilds.garrison, safeDay);
    const nextSupport = repairPool(lifeWithDoneBuilds.support, safeDay);

    const interimLife = tryAutoRefillBaseGarrison(
      {
        ...lifeWithDoneBuilds,
        pop: nextPop,
        popCarry: popStep.popCarry,
        supply: nextSupply,
        garrison: nextGarrison,
        support: nextSupport,
        lastUpdateDay: safeDay,
      },
      node.baseType,
      faction === 'allied',
      safeDay,
      cfg
    );

    // 4. Security score (only when switches.security is ON)
    const oldBand = getSecurityBand(lifeWithDoneBuilds.score, cfg);
    const nextScore = cfg.switches.security
      ? resolveVssSecurityScore(
          initialized,
          node.id,
          node.baseType,
          interimLife,
          mods.tensionRatePct,
          cfg,
          false,
          mods.extra
        )
      : lifeWithDoneBuilds.score;
    const newBand = getSecurityBand(nextScore, cfg);

    // 5. News for allied bases
    const prevPopBucket =
      prevLife.lastPopMilestonePct ??
      computePopMilestoneBucket(prevLife.pop, maxPop);
    const nextPopBucket = computePopMilestoneBucket(nextPop, maxPop);

    if (faction === 'allied') {
      if (cfg.switches.security && newBand.band.key !== oldBand.band.key) {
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

    nextBaseStates[node.id] = {
      ...baseState,
      life: {
        ...interimLife,
        score: nextScore,
        lastPopMilestonePct: nextPopBucket,
      },
    };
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

  const basePilotAfterCore: PilotAccount = {
    ...initialized,
    baseStates: nextBaseStates,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  const clashRes = cfg.switches.clashes
    ? resolveClashesForDay(
        basePilotAfterCore,
        cfg,
        safeDay,
        rng,
        baseSiegeCfg
      )
    : {
        pilot: basePilotAfterCore,
        news: [] as WorldNewsEntry[],
        raidNotices: [] as RaidStrikeResult[],
      };

  const finalPilot = cfg.switches.missions
    ? refreshBaseMissionsForDay(clashRes.pilot, cfg, safeDay, rng)
    : clashRes.pilot;

  return {
    pilot: finalPilot,
    news:
      clashRes.news.length > 0
        ? [...emittedNews, ...clashRes.news]
        : emittedNews,
    raidNotices: clashRes.raidNotices,
  };
}

/**
 * Applies a one-shot security score jump (battle outcome, raid, patrol, supply, skirmish).
 * Used by later LIFE tasks; no-op when switches.security is OFF or on fixed-score bases.
 */
export function applySecurityJump(
  pilot: PilotAccount,
  sectorId: string,
  key: keyof BaseLifeSecurityJumpsConfig,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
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
  nationCfg?: Partial<NationConfig> | null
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
    blocks > 0 ? effectiveStart : targetDay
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
      baseSiegeCfg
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
    if (res.news.length > 0) {
      allNews.push(...res.news);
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
