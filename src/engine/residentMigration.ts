/**
 * P2-5 — Free Movement of Residents, Transit Queue, Outside Refugees & Refugee Policy.
 *
 * Pure engine module (no UI, no per-person objects — handles 100.000.000+ pop per base
 * via compact merged transit buckets and plain arithmetic).
 * Both factions ('allied' and 'hostile') run the exact same rules; neutral bases only hold people.
 * When baseLife.migration2.enabled is false, all P2-5 passes are no-ops and legacy migration runs unchanged.
 */

import { memoByLife } from './lifeMemo';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeConfig,
  BaseLifeMigration2Config,
  BaseLifeState,
  BaseRefugeePolicyState,
  BaseRuntimeState,
  BaseTypesConfig,
  PilotAccount,
  PilotResidentsState,
  RefugeePolicyValue,
  ResidentTransitEntry,
  ResidentTransitKind,
  ResidentsLogEntry,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import {
  computeBuildingJobAllocations,
  estimateBaseMonthlyUpkeep,
} from './baseJobs';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMigration2Config,
  sanitizeBaseLifeMoodConfig,
} from './baseLifeConfig';
import {
  getBaseModifiers,
  type BaseLifeBuildingInstanceInput,
} from './baseModifiers';
import { getBaseEffectivePopCap } from './capitalScale';
import { getHopsMapFrom, getSectorFaction, neighbours } from './frontline';
import {
  deployRefugeeCampOnOverflow,
  getBaseCampCapacity,
  getCampBuildingLevel,
  maybeRequestCampRelief,
} from './refugeeCamp';
import { applyPopulationDeltasToSettled } from './residentMood';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toCompletedInputs(
  buildings: BaseLifeState['buildings'] | undefined
): BaseLifeBuildingInstanceInput[] {
  if (!Array.isArray(buildings)) return [];
  const out: BaseLifeBuildingInstanceInput[] = [];
  for (const b of buildings) {
    if (!b || b.doneDay !== null) continue;
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

export function ensurePilotResidents(
  pilot: Pick<PilotAccount, 'residents'>
): PilotResidentsState {
  const raw = pilot.residents;
  if (!raw) {
    return {
      transit: [],
      reputation: { allied: 0, hostile: 0 },
    };
  }
  return {
    transit: Array.isArray(raw.transit) ? raw.transit.map((t) => ({ ...t })) : [],
    reputation: {
      allied: clamp(
        typeof raw.reputation?.allied === 'number' && Number.isFinite(raw.reputation.allied)
          ? raw.reputation.allied
          : 0,
        -100,
        100
      ),
      hostile: clamp(
        typeof raw.reputation?.hostile === 'number' && Number.isFinite(raw.reputation.hostile)
          ? raw.reputation.hostile
          : 0,
        -100,
        100
      ),
    },
    ...(raw.outsideRefugeeCarry
      ? { outsideRefugeeCarry: { ...raw.outsideRefugeeCarry } }
      : {}),
    ...(raw.refusedMonth ? { refusedMonth: { ...raw.refusedMonth } } : {}),
    ...(raw.leftMapMonth ? { leftMapMonth: { ...raw.leftMapMonth } } : {}),
    ...(Array.isArray(raw.orders)
      ? { orders: raw.orders.map((o) => ({ ...o, legs: [...(o.legs ?? [])] })) }
      : {}),
    ...(typeof raw.ministryAuto === 'boolean'
      ? { ministryAuto: raw.ministryAuto }
      : {}),
    ...(Array.isArray(raw.log)
      ? { log: raw.log.map((l) => ({ ...l })) }
      : {}),
  };
}

function pushResidentLogLocal(
  log: ResidentsLogEntry[],
  entry: ResidentsLogEntry
): ResidentsLogEntry[] {
  const next = [
    ...log,
    {
      day: Math.max(0, Math.floor(entry.day)),
      faction: entry.faction,
      kind: entry.kind,
      sectorId: entry.sectorId,
      ...(entry.otherId ? { otherId: entry.otherId } : {}),
      n: Math.max(0, Math.floor(entry.n)),
    },
  ];
  return next.length > 100 ? next.slice(next.length - 100) : next;
}

export function getFactionReputation(
  pilot: Pick<PilotAccount, 'residents'>,
  faction: 'allied' | 'hostile'
): number {
  const rep = pilot.residents?.reputation?.[faction];
  return typeof rep === 'number' && Number.isFinite(rep) ? clamp(rep, -100, 100) : 0;
}

export function getReputationAttractionBonusPct(
  pilot: Pick<PilotAccount, 'residents'>,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<BaseLifeConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  if (!m2.enabled) return 0;
  return getFactionReputation(pilot, faction) * m2.reputationAttractionPct;
}

/**
 * Owner-view security danger score (0..100, higher = more dangerous):
 * Matches baseLife.ts getOwnerViewScore: allied -> life.score, hostile -> 100 - life.score.
 */
export function getOwnerDangerScore(
  life: Pick<BaseLifeState, 'score' | 'security'>,
  faction: 'allied' | 'hostile' = 'allied'
): number {
  const raw =
    typeof life.score === 'number' && Number.isFinite(life.score) ? life.score : 0;
  return clamp(faction === 'hostile' ? 100 - raw : raw, 0, 100);
}

export function getSecurityBandInfoForScore(
  dangerScore: number,
  cfg: BaseLifeConfig
): {
  index: number;
  key: string;
  safetyRank: number;
  isDangerousOrWorse: boolean;
  isMostDangerous: boolean;
} {
  const bands = cfg.security.bands;
  if (!Array.isArray(bands) || bands.length === 0) {
    return {
      index: 0,
      key: 'rat_an_toan',
      safetyRank: 4,
      isDangerousOrWorse: false,
      isMostDangerous: false,
    };
  }
  const safe = clamp(Number.isFinite(dangerScore) ? dangerScore : 0, 0, 100);
  let idx = 0;
  for (let i = 0; i < bands.length; i++) {
    if (safe >= bands[i].min) idx = i;
    else break;
  }
  const key = bands[idx]?.key ?? 'rat_an_toan';
  const lastIdx = bands.length - 1;
  return {
    index: idx,
    key,
    safetyRank: Math.max(0, lastIdx - idx),
    isDangerousOrWorse:
      key === 'nguy_hiem' || key === 'nguy_hiem_cao' || idx >= Math.max(0, lastIdx - 1),
    isMostDangerous: key === 'nguy_hiem_cao' || idx === lastIdx,
  };
}

/**
 * ITEM 3: War reason applies ONLY at bases touching an opposing-faction base or under attack.
 */
export function isBaseWarFront(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile'
): boolean {
  const st = pilot.baseStates?.[sectorId];
  if (st?.underAttack) return true;
  const opposing = faction === 'allied' ? 'hostile' : 'allied';
  return neighbours(sectorId).some((nid) => getSectorFaction(pilot, nid) === opposing);
}

/**
 * ITEM 3: War leavers stay-in-faction share = min(100, warStayPct + bonus).
 * Bonus scales linearly from 0 at happiness <= 50 to warStayHappyBonusMax at happiness = 100.
 * Example: warStayPct=80, warStayHappyBonusMax=20, happiness=75 -> 80 + 10 = 90%.
 */
export function computeWarStaySharePct(
  happiness: number,
  m2: BaseLifeMigration2Config
): number {
  const safeH = clamp(Number.isFinite(happiness) ? happiness : 50, 0, 100);
  const bonus = Math.max(0, (safeH - 50) / 50) * m2.warStayHappyBonusMax;
  return clamp(m2.warStayPct + bonus, 0, 100);
}

/**
 * ITEM 4: Transit travel days = max(minTravelDays, ceil(hops * daysPerHop * (1 - transportSpeedPct/100))).
 */
export function computeResidentTravelDays(
  hops: number,
  originTransportSpeedPct: number,
  rawM2?: Partial<BaseLifeMigration2Config> | null
): number {
  const m2 = sanitizeBaseLifeMigration2Config(rawM2);
  const safeHops = Math.max(1, Number.isFinite(hops) ? Math.floor(hops) : 1);
  const speedPct = clamp(
    Number.isFinite(originTransportSpeedPct) ? originTransportSpeedPct : 0,
    0,
    95
  );
  const raw = Math.ceil(safeHops * m2.daysPerHop * (1 - speedPct / 100));
  return Math.max(m2.minTravelDays, raw);
}

/**
 * Compact queue merge: merges entries sharing (faction, from, to, arriveDay, kind, redirected).
 */
export function mergeTransitEntry(
  transit: ResidentTransitEntry[],
  entry: ResidentTransitEntry
): ResidentTransitEntry[] {
  const count = Math.max(0, Math.floor(entry.count));
  if (count <= 0 || !entry.to) return transit;
  const redirected = entry.redirected === true;
  const relayFinalTo = entry.relayFinalTo || undefined;
  const relayOrderId = entry.relayOrderId || undefined;
  const idx = transit.findIndex(
    (t) =>
      t.faction === entry.faction &&
      t.from === entry.from &&
      t.to === entry.to &&
      t.arriveDay === entry.arriveDay &&
      t.kind === entry.kind &&
      Boolean(t.redirected) === redirected &&
      (t.relayFinalTo || undefined) === relayFinalTo &&
      (t.relayOrderId || undefined) === relayOrderId
  );
  if (idx >= 0) {
    const next = transit.slice();
    next[idx] = { ...next[idx], count: next[idx].count + count };
    return next;
  }
  return [
    ...transit,
    {
      faction: entry.faction,
      from: entry.from,
      to: entry.to,
      count,
      arriveDay: Math.max(0, Math.floor(entry.arriveDay)),
      kind: entry.kind,
      ...(redirected ? { redirected: true } : {}),
      ...(relayFinalTo ? { relayFinalTo } : {}),
      ...(typeof entry.relayNextDays === 'number' &&
      Number.isFinite(entry.relayNextDays) &&
      entry.relayNextDays > 0
        ? { relayNextDays: Math.floor(entry.relayNextDays) }
        : {}),
      ...(relayOrderId ? { relayOrderId } : {}),
    },
  ];
}

/**
 * P2-6a: Free camp capacity for a base (0 when camp.enabled is false).
 * When `allowAutoDeployLv1` is true and trai_tam_cu is not yet built, returns Lv1 camp capacity.
 */
export function getBaseFreeCampRoom(
  life: BaseLifeState | null | undefined,
  maxPop = 0,
  rawCfg?: Partial<BaseLifeConfig> | null,
  allowAutoDeployLv1 = false
): number {
  const campCfg = sanitizeBaseLifeCampConfig(rawCfg?.camp);
  if (!campCfg.enabled || !life || maxPop <= 0) return 0;
  const lv = getCampBuildingLevel(life);
  if (lv <= 0 && !allowAutoDeployLv1) return 0;
  const cap = getBaseCampCapacity(life, maxPop, rawCfg, lv > 0 ? lv : 1);
  const curCampPop = Math.max(0, Math.floor(life.camp?.pop ?? 0));
  return Math.max(0, cap - curCampPop);
}

const computeBaseMaxPopAndMods = memoByLife(function computeMaxPopAndMods(
  life: BaseLifeState,
  node: SectorDefinition,
  cfg: BaseLifeConfig,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
) {
  const alloc = computeBuildingJobAllocations(life, node.baseType, cfg, {
    baseTypesCfg,
    baseTypeVariant: node.baseTypeVariant,
  });
  const mods = getBaseModifiers(
    {
      baseType: node.baseType,
      ...(node.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedInputs(life.buildings),
      allBuildings: life.buildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
      jobAllocations: alloc.byBuildingId,
    },
    cfg,
    baseTypesCfg ?? undefined
  );

  const maxPop = getBaseEffectivePopCap(
    life,
    node.baseType,
    cfg,
    mods.popCapMultPct
  );

  return {
    maxPop,
    mods,
    unemploymentPct: alloc.unemploymentPct,
    transportSpeedPct:
      typeof mods.extra.transportSpeedPct === 'number' &&
      Number.isFinite(mods.extra.transportSpeedPct)
        ? mods.extra.transportSpeedPct
        : 0,
    refugeeIntakePct:
      typeof mods.extra.refugeeIntakePct === 'number' &&
      Number.isFinite(mods.extra.refugeeIntakePct)
        ? mods.extra.refugeeIntakePct
        : 0,
  };
});

export interface DestinationScoreResult {
  sectorId: string;
  hops: number;
  score: number;
}

/**
 * ITEM 3: Score a candidate same-faction destination for living / staying-war leavers:
 *   score = freeHousingPct * (1 - unemploymentPct/100) * (happiness/100) * (1 + attractionPct/100)
 *   capital gets * (1 + capitalBonusPct/100).
 */
export function scoreSameFactionDestination(
  life: BaseLifeState,
  node: SectorDefinition,
  cfg: BaseLifeConfig,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): number {
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const info = computeBaseMaxPopAndMods(life, node, cfg, baseTypesCfg);
  if (info.maxPop <= 0 || life.pop >= info.maxPop) return 0;

  const freeHousingPct = clamp((info.maxPop - life.pop) / info.maxPop, 0, 1);
  const unempFrac = clamp(info.unemploymentPct / 100, 0, 1);
  const happiness = clamp(
    typeof life.happiness === 'number' && Number.isFinite(life.happiness)
      ? life.happiness
      : moodCfg.startHappiness,
    0,
    100
  );
  const attractionMult = Math.max(0, 1 + info.mods.attractionPct / 100);
  let score = freeHousingPct * (1 - unempFrac) * (happiness / 100) * attractionMult;
  if (node.baseType === 'capital') {
    score *= 1 + m2.capitalBonusPct / 100;
  }
  return score;
}

/**
 * ITEM 3: Pick best same-faction operational base (excluding origin & excludedIds; ties nearer).
 */
export function pickBestSameFactionBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  originId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    excludeIds?: ReadonlySet<string>;
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): DestinationScoreResult | null {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nodes = opts?.nodes ?? getMapNodes();
  const hopsMap = getHopsMapFrom(originId);

  let best: DestinationScoreResult | null = null;
  for (const node of nodes) {
    if (node.id === originId) continue;
    if (opts?.excludeIds?.has(node.id)) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || st.faction !== faction || st.status !== 'operational' || !st.life) {
      continue;
    }
    const hops = hopsMap.get(node.id) ?? Number.POSITIVE_INFINITY;
    if (!Number.isFinite(hops)) continue;

    const score = scoreSameFactionDestination(st.life, node, cfg, opts?.baseTypesCfg);
    if (score <= 0) continue;

    if (
      !best ||
      score > best.score + 1e-12 ||
      (Math.abs(score - best.score) <= 1e-12 &&
        (hops < best.hops || (hops === best.hops && node.id < best.sectorId)))
    ) {
      best = { sectorId: node.id, hops, score };
    }
  }
  return best;
}

/**
 * ITEM 3: Nearest neutral base with free housing room.
 */
export function pickNearestNeutralWithRoom(
  pilot: Pick<PilotAccount, 'baseStates'>,
  originId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): { sectorId: string; hops: number; freeRoom: number } | null {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nodes = opts?.nodes ?? getMapNodes();
  const hopsMap = getHopsMapFrom(originId);

  let best: { sectorId: string; hops: number; freeRoom: number } | null = null;
  for (const node of nodes) {
    if (node.id === originId) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || st.faction !== 'neutral' || !st.life) continue;
    const hops = hopsMap.get(node.id) ?? Number.POSITIVE_INFINITY;
    if (!Number.isFinite(hops)) continue;
    const { maxPop } = computeBaseMaxPopAndMods(st.life, node, cfg, opts?.baseTypesCfg);
    const freeRoom = Math.max(0, maxPop - st.life.pop);
    if (freeRoom <= 0) continue;
    if (
      !best ||
      hops < best.hops ||
      (hops === best.hops && node.id < best.sectorId)
    ) {
      best = { sectorId: node.id, hops, freeRoom };
    }
  }
  return best;
}

/**
 * ITEM 3: Nearest operational base of the opposing faction (its refugee policy decides on arrival).
 */
export function pickNearestOtherFactionBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  originId: string,
  faction: 'allied' | 'hostile',
  opts?: { nodes?: readonly SectorDefinition[] }
): { sectorId: string; hops: number } | null {
  const otherFaction = faction === 'allied' ? 'hostile' : 'allied';
  const nodes = opts?.nodes ?? getMapNodes();
  const hopsMap = getHopsMapFrom(originId);

  let best: { sectorId: string; hops: number } | null = null;
  for (const node of nodes) {
    if (node.id === originId) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || st.faction !== otherFaction || st.status !== 'operational' || !st.life) {
      continue;
    }
    const hops = hopsMap.get(node.id) ?? Number.POSITIVE_INFINITY;
    if (!Number.isFinite(hops)) continue;
    if (
      !best ||
      hops < best.hops ||
      (hops === best.hops && node.id < best.sectorId)
    ) {
      best = { sectorId: node.id, hops };
    }
  }
  return best;
}

/**
 * ITEM 5: Pick safest same-faction base within `maxHops` for outside refugees.
 * Ranked by best security band, then garrison; refugeeIntakePct raises score.
 */
export function pickSafestSameFactionBaseForRefugees(
  pilot: Pick<PilotAccount, 'baseStates'>,
  originId: string,
  faction: 'allied' | 'hostile',
  maxHops: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    excludeIds?: ReadonlySet<string>;
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): { sectorId: string; hops: number; score: number } | null {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nodes = opts?.nodes ?? getMapNodes();
  const hopsMap = getHopsMapFrom(originId, Math.max(0, Math.floor(maxHops)));

  let best: { sectorId: string; hops: number; score: number } | null = null;
  for (const node of nodes) {
    if (node.id === originId) continue;
    if (opts?.excludeIds?.has(node.id)) continue;
    const hops = hopsMap.get(node.id);
    if (hops === undefined || hops <= 0 || hops > maxHops) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || st.faction !== faction || st.status !== 'operational' || !st.life) {
      continue;
    }
    const band = getSecurityBandInfoForScore(
      getOwnerDangerScore(st.life, faction),
      cfg
    );
    const garrisonReady = Math.max(0, Math.floor(st.life.garrison?.ready ?? 0));
    const { refugeeIntakePct } = computeBaseMaxPopAndMods(
      st.life,
      node,
      cfg,
      opts?.baseTypesCfg
    );
    const baseScore = (band.safetyRank + 1) * 100 + Math.min(99, garrisonReady);
    const score = baseScore * Math.max(0.1, 1 + refugeeIntakePct / 100);

    if (
      !best ||
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 &&
        (hops < best.hops || (hops === best.hops && node.id < best.sectorId)))
    ) {
      best = { sectorId: node.id, hops, score };
    }
  }
  return best;
}

/**
 * ITEM 6: Redirect refused/overflow refugees once within 2 hops (same faction non-dong_cua first, else neutral with room).
 */
export function pickRefugeeRedirectBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  fromBaseId: string,
  refugeeFaction: 'allied' | 'hostile',
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    excludeIds?: ReadonlySet<string>;
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): { sectorId: string; hops: number } | null {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nodes = opts?.nodes ?? getMapNodes();
  const hopsMap = getHopsMapFrom(fromBaseId, 2);

  let bestFaction: { sectorId: string; hops: number; score: number } | null = null;
  let bestNeutral: { sectorId: string; hops: number } | null = null;

  for (const node of nodes) {
    if (node.id === fromBaseId) continue;
    if (opts?.excludeIds?.has(node.id)) continue;
    const hops = hopsMap.get(node.id);
    if (hops === undefined || hops <= 0 || hops > 2) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || !st.life) continue;

    if (st.faction === refugeeFaction && st.status === 'operational') {
      const policy = st.life.refugeePolicy?.value ?? 'can_bang';
      if (policy === 'dong_cua') continue;
      const { maxPop, refugeeIntakePct } = computeBaseMaxPopAndMods(
        st.life,
        node,
        cfg,
        opts?.baseTypesCfg
      );
      const freeRoom =
        Math.max(0, maxPop - st.life.pop) +
        getBaseFreeCampRoom(st.life, maxPop, cfg, true);
      if (policy !== 'nhan_dao' && freeRoom <= 0) continue;
      const band = getSecurityBandInfoForScore(
        getOwnerDangerScore(st.life, refugeeFaction),
        cfg
      );
      const score =
        ((band.safetyRank + 1) * 100 + Math.min(99, st.life.garrison?.ready ?? 0)) *
        Math.max(0.1, 1 + refugeeIntakePct / 100);
      if (
        !bestFaction ||
        score > bestFaction.score + 1e-9 ||
        (Math.abs(score - bestFaction.score) <= 1e-9 &&
          (hops < bestFaction.hops ||
            (hops === bestFaction.hops && node.id < bestFaction.sectorId)))
      ) {
        bestFaction = { sectorId: node.id, hops, score };
      }
    } else if (st.faction === 'neutral') {
      const { maxPop } = computeBaseMaxPopAndMods(
        st.life,
        node,
        cfg,
        opts?.baseTypesCfg
      );
      if (maxPop - st.life.pop <= 0) continue;
      if (
        !bestNeutral ||
        hops < bestNeutral.hops ||
        (hops === bestNeutral.hops && node.id < bestNeutral.sectorId)
      ) {
        bestNeutral = { sectorId: node.id, hops };
      }
    }
  }

  if (bestFaction) return { sectorId: bestFaction.sectorId, hops: bestFaction.hops };
  return bestNeutral;
}

/**
 * ITEM 6: Auto monthly refugee policy rule:
 * - dong_cua if supply < 20 OR fund < 1 month upkeep OR band Nguy hiểm cao
 * - nhan_dao if fund >= 6 months upkeep AND supply >= 40 AND happiness >= 50
 * - else can_bang
 */
export function computeAutoRefugeePolicy(
  life: Pick<BaseLifeState, 'supply' | 'fund' | 'score' | 'security' | 'happiness'>,
  cfg: BaseLifeConfig,
  monthlyUpkeep: number,
  faction: 'allied' | 'hostile' = 'allied'
): RefugeePolicyValue {
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const safeUpkeep = Math.max(0, Number.isFinite(monthlyUpkeep) ? monthlyUpkeep : 0);
  const band = getSecurityBandInfoForScore(getOwnerDangerScore(life, faction), cfg);
  const happiness =
    typeof life.happiness === 'number' && Number.isFinite(life.happiness)
      ? life.happiness
      : moodCfg.startHappiness;

  if (life.supply < 20 || life.fund < safeUpkeep || band.isMostDangerous) {
    return 'dong_cua';
  }
  if (life.fund >= 6 * safeUpkeep && life.supply >= 40 && happiness >= 50) {
    return 'nhan_dao';
  }
  return 'can_bang';
}

function buildPolicyLoyaltyFields(
  value: RefugeePolicyValue,
  m2: BaseLifeMigration2Config,
  prev?: BaseRefugeePolicyState
): Pick<BaseRefugeePolicyState, 'loyaltyDelta' | 'loyaltyMonthsLeft'> {
  if (value === 'nhan_dao' && m2.policyLoyaltyPoints > 0 && m2.policyLoyaltyMonths > 0) {
    return {
      loyaltyDelta: m2.policyLoyaltyPoints,
      loyaltyMonthsLeft: m2.policyLoyaltyMonths,
    };
  }
  if (value === 'dong_cua' && m2.policyLoyaltyPoints > 0 && m2.policyLoyaltyMonths > 0) {
    return {
      loyaltyDelta: -m2.policyLoyaltyPoints,
      loyaltyMonthsLeft: m2.policyLoyaltyMonths,
    };
  }
  if (
    prev &&
    typeof prev.loyaltyDelta === 'number' &&
    typeof prev.loyaltyMonthsLeft === 'number' &&
    prev.loyaltyMonthsLeft > 0
  ) {
    return {
      loyaltyDelta: prev.loyaltyDelta,
      loyaltyMonthsLeft: prev.loyaltyMonthsLeft,
    };
  }
  return {};
}

/**
 * ITEM 6 action: manually set a base's refugee policy.
 */
export function setRefugeePolicy(
  pilot: PilotAccount,
  sectorId: string,
  value: RefugeePolicyValue,
  rawCfg?: Partial<BaseLifeConfig> | null
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) return pilot;
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const loyalty = buildPolicyLoyaltyFields(value, m2, st.life.refugeePolicy);
  const nextPolicy: BaseRefugeePolicyState = {
    mode: 'manual',
    value,
    ...loyalty,
  };
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...st.life,
          refugeePolicy: nextPolicy,
        },
      },
    },
  };
}

/**
 * ITEM 6 action: switch a base's refugee policy back to auto mode.
 */
export function setRefugeePolicyAuto(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) return pilot;
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const upkeep = estimateBaseMonthlyUpkeep(st.life, cfg);
  const faction = st.faction === 'hostile' ? 'hostile' : 'allied';
  const value = m2.policyAuto
    ? computeAutoRefugeePolicy(st.life, cfg, upkeep, faction)
    : (st.life.refugeePolicy?.value ?? 'can_bang');
  const loyalty = buildPolicyLoyaltyFields(value, m2, st.life.refugeePolicy);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...st.life,
          refugeePolicy: {
            mode: 'auto',
            value,
            ...loyalty,
          },
        },
      },
    },
  };
}

export interface RouteLeaversResult {
  transitEntries: ResidentTransitEntry[];
  movedOut: number;
  stayedBack: number;
  leftMap: number;
}

/**
 * ITEM 3 & ITEM 4: Route living & war leavers departing an operational base on `day`.
 */
export function routeBaseLeaversForDay(params: {
  pilot: Pick<PilotAccount, 'baseStates'>;
  originId: string;
  faction: 'allied' | 'hostile';
  happiness: number;
  originTransportSpeedPct: number;
  livingLeft: number;
  warLeft: number;
  day: number;
  cfg: BaseLifeConfig;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  nodes?: readonly SectorDefinition[];
}): RouteLeaversResult {
  const {
    pilot,
    originId,
    faction,
    happiness,
    originTransportSpeedPct,
    day,
    cfg,
    baseTypesCfg,
    nodes,
  } = params;
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const livingCount = Math.max(0, Math.round(params.livingLeft));
  const warCount = Math.max(0, Math.round(params.warLeft));
  if (livingCount <= 0 && warCount <= 0) {
    return { transitEntries: [], movedOut: 0, stayedBack: 0, leftMap: 0 };
  }

  let transitEntries: ResidentTransitEntry[] = [];
  let movedOut = 0;
  let stayedBack = 0;
  let leftMap = 0;

  const staySharePct = computeWarStaySharePct(happiness, m2);
  const warStayCount = Math.round(warCount * (staySharePct / 100));
  const warRefugeeCount = Math.max(0, warCount - warStayCount);

  // Living leavers + war-stay share -> best same-faction base (else they stay at origin)
  const sameFactionWant = livingCount + warStayCount;
  if (sameFactionWant > 0) {
    const bestSame = pickBestSameFactionBase(pilot, originId, faction, cfg, {
      baseTypesCfg,
      nodes,
    });
    if (!bestSame) {
      stayedBack += sameFactionWant;
    } else {
      const travelDays = computeResidentTravelDays(
        bestSame.hops,
        originTransportSpeedPct,
        m2
      );
      if (livingCount > 0) {
        transitEntries = mergeTransitEntry(transitEntries, {
          faction,
          from: originId,
          to: bestSame.sectorId,
          count: livingCount,
          arriveDay: day + travelDays,
          kind: 'migrate',
        });
      }
      if (warStayCount > 0) {
        transitEntries = mergeTransitEntry(transitEntries, {
          faction,
          from: originId,
          to: bestSame.sectorId,
          count: warStayCount,
          arriveDay: day + travelDays,
          kind: 'relocate',
        });
      }
      movedOut += sameFactionWant;
    }
  }

  // War refugee share -> nearest neutral with room, else nearest other-faction base, else leave map
  if (warRefugeeCount > 0) {
    const neutralDest = pickNearestNeutralWithRoom(pilot, originId, cfg, {
      baseTypesCfg,
      nodes,
    });
    if (neutralDest) {
      const travelDays = computeResidentTravelDays(
        neutralDest.hops,
        originTransportSpeedPct,
        m2
      );
      transitEntries = mergeTransitEntry(transitEntries, {
        faction,
        from: originId,
        to: neutralDest.sectorId,
        count: warRefugeeCount,
        arriveDay: day + travelDays,
        kind: 'refugee',
      });
      movedOut += warRefugeeCount;
    } else {
      const otherDest = pickNearestOtherFactionBase(pilot, originId, faction, {
        nodes,
      });
      if (otherDest) {
        const travelDays = computeResidentTravelDays(
          otherDest.hops,
          originTransportSpeedPct,
          m2
        );
        transitEntries = mergeTransitEntry(transitEntries, {
          faction,
          from: originId,
          to: otherDest.sectorId,
          count: warRefugeeCount,
          arriveDay: day + travelDays,
          kind: 'refugee',
        });
        movedOut += warRefugeeCount;
      } else {
        leftMap += warRefugeeCount;
      }
    }
  }

  return { transitEntries, movedOut, stayedBack, leftMap };
}

/**
 * ITEM 5: Outside refugees generated from bases in band Nguy hiểm or worse (owner view) or under attack,
 * heading to the safest same-faction base within outsideRefugeeHops.
 */
export function generateOutsideRefugeesForDay(
  pilot: PilotAccount,
  day: number,
  days: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): PilotAccount {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  if (!m2.enabled || days <= 0 || m2.outsideRefugeePctPerMonth <= 0) {
    return pilot;
  }

  const nodes = opts?.nodes ?? getMapNodes();
  const residents = ensurePilotResidents(pilot);
  const carry: Record<string, number> = { ...(residents.outsideRefugeeCarry ?? {}) };
  let transit = residents.transit;
  let changed = false;

  for (const node of nodes) {
    const st = pilot.baseStates?.[node.id];
    if (
      !st ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }
    const band = getSecurityBandInfoForScore(
      getOwnerDangerScore(st.life, st.faction),
      cfg
    );
    if (!band.isDangerousOrWorse && !st.underAttack) {
      continue;
    }
    const info = computeBaseMaxPopAndMods(st.life, node, cfg, opts?.baseTypesCfg);
    if (info.maxPop <= 0) continue;

    const rawGen =
      info.maxPop * (m2.outsideRefugeePctPerMonth / 30 / 100) * days;
    const total = (carry[node.id] ?? 0) + rawGen;
    const whole = Math.floor(total);
    const nextCarry = total - whole;
    if (nextCarry > 1e-9) {
      carry[node.id] = nextCarry;
    } else {
      delete carry[node.id];
    }
    changed = true;
    if (whole <= 0) continue;

    const dest = pickSafestSameFactionBaseForRefugees(
      pilot,
      node.id,
      st.faction,
      m2.outsideRefugeeHops,
      cfg,
      opts
    );
    if (!dest) continue;

    const travelDays = computeResidentTravelDays(
      dest.hops,
      info.transportSpeedPct,
      m2
    );
    transit = mergeTransitEntry(transit, {
      faction: st.faction,
      from: node.id,
      to: dest.sectorId,
      count: whole,
      arriveDay: Math.floor(day) + travelDays,
      kind: 'refugee',
    });
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    residents: {
      ...residents,
      transit,
      ...(Object.keys(carry).length > 0 ? { outsideRefugeeCarry: carry } : {}),
    },
  };
}

function addPopArrivalToBase(
  life: BaseLifeState,
  faction: 'allied' | 'hostile' | 'neutral',
  maxPop: number,
  accepted: number,
  kind: ResidentTransitKind,
  cfg: BaseLifeConfig,
  opts?: { allowOverflowForNhanDao?: boolean }
): BaseLifeState {
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const popCapApplied = opts?.allowOverflowForNhanDao
    ? Math.min(maxPop, life.pop + accepted)
    : Math.min(maxPop, life.pop + accepted);
  const actualPopAdded = Math.max(0, popCapApplied - life.pop);
  const pm = life.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
  const nextPopMonth = {
    ...pm,
    arrived: pm.arrived + accepted,
    ...(kind === 'refugee'
      ? { refugeesIn: (pm.refugeesIn ?? 0) + accepted }
      : { movedIn: (pm.movedIn ?? 0) + accepted }),
  };

  if (moodCfg.enabled && (faction === 'allied' || faction === 'hostile')) {
    const settledAfter = applyPopulationDeltasToSettled(
      life,
      {
        nextPop: life.pop + actualPopAdded,
        births: 0,
        deaths: 0,
        arrived: actualPopAdded,
        left: 0,
      },
      cfg
    );
    return {
      ...life,
      pop: life.pop + actualPopAdded,
      popMonth: nextPopMonth,
      settled: settledAfter.settled,
      cohorts: settledAfter.cohorts,
      unrest: settledAfter.unrest,
      settledV1Applied: true,
    };
  }

  return {
    ...life,
    pop: life.pop + actualPopAdded,
    popMonth: nextPopMonth,
  };
}

/**
 * ITEM 2, 4, 6: Deliver all transit entries with `arriveDay <= day`.
 * Enforces housing cap (retry next day, then next best base) and refugee policies (nhan_dao / can_bang / dong_cua).
 */
export function processResidentTransitArrivals(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    nodes?: readonly SectorDefinition[];
  }
): PilotAccount {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  if (!m2.enabled) return pilot;

  const residents = ensurePilotResidents(pilot);
  if (residents.transit.length === 0) return pilot;

  const safeDay = Math.max(0, Math.floor(day));
  const due: ResidentTransitEntry[] = [];
  let remainingTransit: ResidentTransitEntry[] = [];
  for (const entry of residents.transit) {
    if (entry.count <= 0) continue;
    if (entry.arriveDay <= safeDay) due.push(entry);
    else remainingTransit = mergeTransitEntry(remainingTransit, entry);
  }
  if (due.length === 0) return pilot;

  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  const unpaidDeployBySector: Record<string, { unpaid: number; maxPop: number }> = {};
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const refusedMonth = {
    allied: residents.refusedMonth?.allied ?? 0,
    hostile: residents.refusedMonth?.hostile ?? 0,
  };
  const leftMapMonth = {
    allied: residents.leftMapMonth?.allied ?? 0,
    hostile: residents.leftMapMonth?.hostile ?? 0,
  };
  let nextLog: ResidentsLogEntry[] = Array.isArray(residents.log)
    ? residents.log.slice()
    : [];

  const getNode = (id: string) =>
    opts?.nodes?.find((n) => n.id === id) ?? getMapNodeById(id);

  for (const entry of due) {
    const destState = nextBaseStates[entry.to];
    const destNode = getNode(entry.to);
    if (!destState || !destState.life || !destNode) {
      leftMapMonth[entry.faction] += entry.count;
      continue;
    }

    const destInfo = computeBaseMaxPopAndMods(
      destState.life,
      destNode,
      cfg,
      opts?.baseTypesCfg
    );
    const freeHousing = Math.max(0, destInfo.maxPop - destState.life.pop);
    const freeCampExisting = getBaseFreeCampRoom(
      destState.life,
      destInfo.maxPop,
      cfg,
      false
    );
    const freeCampForRefugees = getBaseFreeCampRoom(
      destState.life,
      destInfo.maxPop,
      cfg,
      true
    );

    // Neutral bases only hold people up to their housing cap
    if (destState.faction === 'neutral') {
      const take = Math.min(entry.count, freeHousing);
      if (take > 0) {
        nextBaseStates[entry.to] = {
          ...destState,
          life: addPopArrivalToBase(
            destState.life,
            'neutral',
            destInfo.maxPop,
            take,
            entry.kind,
            cfg
          ),
        };
      }
      const rem = entry.count - take;
      if (rem > 0) {
        leftMapMonth[entry.faction] += rem;
      }
      continue;
    }

    const destFaction = destState.faction;

    if (entry.kind === 'refugee') {
      const policy: RefugeePolicyValue =
        destState.life.refugeePolicy?.value ?? 'can_bang';

      if (policy === 'nhan_dao') {
        const housingTake = Math.min(entry.count, freeHousing);
        const campOverflow = Math.max(0, entry.count - housingTake);
        let updatedLife = destState.life;
        if (campOverflow > 0 && campCfg.enabled) {
          if (housingTake > 0) {
            updatedLife = addPopArrivalToBase(
              updatedLife,
              destFaction,
              destInfo.maxPop,
              housingTake,
              'refugee',
              cfg
            );
          }
          const dep = deployRefugeeCampOnOverflow(
            updatedLife,
            campOverflow,
            safeDay,
            cfg
          );
          const pm = dep.life.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
          updatedLife = {
            ...dep.life,
            popMonth: {
              ...pm,
              arrived: pm.arrived + campOverflow,
              refugeesIn: (pm.refugeesIn ?? 0) + campOverflow,
            },
          };
          if (dep.unpaidCost > 0) {
            const prevUnpaid = unpaidDeployBySector[entry.to]?.unpaid ?? 0;
            unpaidDeployBySector[entry.to] = {
              unpaid: prevUnpaid + dep.unpaidCost,
              maxPop: destInfo.maxPop,
            };
          }
        } else {
          updatedLife = addPopArrivalToBase(
            updatedLife,
            destFaction,
            destInfo.maxPop,
            entry.count,
            'refugee',
            cfg,
            { allowOverflowForNhanDao: true }
          );
        }
        nextBaseStates[entry.to] = {
          ...destState,
          life: updatedLife,
        };
      } else if (policy === 'can_bang') {
        const housingTake = Math.min(entry.count, freeHousing);
        const afterHousing = entry.count - housingTake;
        const campTake = campCfg.enabled
          ? Math.min(afterHousing, freeCampForRefugees)
          : 0;
        let updatedLife = destState.life;
        if (housingTake > 0) {
          updatedLife = addPopArrivalToBase(
            updatedLife,
            destFaction,
            destInfo.maxPop,
            housingTake,
            'refugee',
            cfg
          );
        }
        if (campTake > 0) {
          const dep = deployRefugeeCampOnOverflow(
            updatedLife,
            campTake,
            safeDay,
            cfg
          );
          const pm = dep.life.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
          updatedLife = {
            ...dep.life,
            popMonth: {
              ...pm,
              arrived: pm.arrived + campTake,
              refugeesIn: (pm.refugeesIn ?? 0) + campTake,
            },
          };
          if (dep.unpaidCost > 0) {
            const prevUnpaid = unpaidDeployBySector[entry.to]?.unpaid ?? 0;
            unpaidDeployBySector[entry.to] = {
              unpaid: prevUnpaid + dep.unpaidCost,
              maxPop: destInfo.maxPop,
            };
          }
        }
        const rem = entry.count - housingTake - campTake;
        if (rem > 0) {
          const pm = updatedLife.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
          updatedLife = {
            ...updatedLife,
            popMonth: {
              ...pm,
              refugeesRefused: (pm.refugeesRefused ?? 0) + rem,
            },
          };
          refusedMonth[destFaction] += rem;

          const redirect = !entry.redirected
            ? pickRefugeeRedirectBase(
                { baseStates: nextBaseStates },
                entry.to,
                destFaction,
                cfg,
                {
                  excludeIds: new Set([entry.from, entry.to]),
                  baseTypesCfg: opts?.baseTypesCfg,
                  nodes: opts?.nodes,
                }
              )
            : null;
          if (redirect) {
            const travelDays = computeResidentTravelDays(
              redirect.hops,
              destInfo.transportSpeedPct,
              m2
            );
            remainingTransit = mergeTransitEntry(remainingTransit, {
              faction: entry.faction,
              from: entry.to,
              to: redirect.sectorId,
              count: rem,
              arriveDay: safeDay + travelDays,
              kind: 'refugee',
              redirected: true,
            });
          } else {
            leftMapMonth[entry.faction] += rem;
          }
        }
        nextBaseStates[entry.to] = { ...destState, life: updatedLife };
      } else {
        // dong_cua: refuse all, redirect once (2 hops) else leave map
        const pm = destState.life.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
        nextBaseStates[entry.to] = {
          ...destState,
          life: {
            ...destState.life,
            popMonth: {
              ...pm,
              refugeesRefused: (pm.refugeesRefused ?? 0) + entry.count,
            },
          },
        };
        refusedMonth[destFaction] += entry.count;

        const redirect = !entry.redirected
          ? pickRefugeeRedirectBase(
              { baseStates: nextBaseStates },
              entry.to,
              destFaction,
              cfg,
              {
                excludeIds: new Set([entry.from, entry.to]),
                baseTypesCfg: opts?.baseTypesCfg,
                nodes: opts?.nodes,
              }
            )
          : null;
        if (redirect) {
          const travelDays = computeResidentTravelDays(
            redirect.hops,
            destInfo.transportSpeedPct,
            m2
          );
          remainingTransit = mergeTransitEntry(remainingTransit, {
            faction: entry.faction,
            from: entry.to,
            to: redirect.sectorId,
            count: entry.count,
            arriveDay: safeDay + travelDays,
            kind: 'refugee',
            redirected: true,
          });
        } else {
          leftMapMonth[entry.faction] += entry.count;
        }
      }
      continue;
    }

    // P2-6b ITEM 4: Smart relay arrival at intermediate logistics hub D -> forward to second leg D -> E
    if (
      entry.kind === 'relocate' &&
      entry.relayFinalTo &&
      entry.relayFinalTo !== entry.to
    ) {
      const finalSt = nextBaseStates[entry.relayFinalTo];
      if (finalSt && finalSt.faction === entry.faction && finalSt.life) {
        const leg2Days = Math.max(1, Math.floor(entry.relayNextDays ?? 1));
        remainingTransit = mergeTransitEntry(remainingTransit, {
          faction: entry.faction,
          from: entry.to,
          to: entry.relayFinalTo,
          count: entry.count,
          arriveDay: safeDay + leg2Days,
          kind: 'relocate',
          ...(entry.relayOrderId ? { relayOrderId: entry.relayOrderId } : {}),
        });
        continue;
      }
    }

    // Regular migrate / relocate arrival: housing is physical cap (overflow into already-deployed camp if room)
    const housingTake = Math.min(entry.count, freeHousing);
    const campTake = campCfg.enabled
      ? Math.min(entry.count - housingTake, freeCampExisting)
      : 0;
    let updatedLife = destState.life;
    if (housingTake > 0) {
      updatedLife = addPopArrivalToBase(
        updatedLife,
        destFaction,
        destInfo.maxPop,
        housingTake,
        entry.kind,
        cfg
      );
    }
    if (campTake > 0) {
      const prevCamp = updatedLife.camp;
      const pm = updatedLife.popMonth ?? { born: 0, died: 0, arrived: 0, left: 0 };
      updatedLife = {
        ...updatedLife,
        camp: {
          pop: Math.max(0, Math.floor(prevCamp?.pop ?? 0)) + campTake,
          openedDay: prevCamp ? prevCamp.openedDay : safeDay,
          ...(prevCamp?.deathCarry !== undefined
            ? { deathCarry: prevCamp.deathCarry }
            : {}),
          ...(prevCamp?.lastReliefMonth !== undefined
            ? { lastReliefMonth: prevCamp.lastReliefMonth }
            : {}),
        },
        popMonth: {
          ...pm,
          arrived: pm.arrived + campTake,
          movedIn: (pm.movedIn ?? 0) + campTake,
        },
      };
    }
    if (housingTake > 0 || campTake > 0) {
      nextBaseStates[entry.to] = {
        ...destState,
        life: updatedLife,
      };
      if (entry.kind === 'relocate') {
        nextLog = pushResidentLogLocal(nextLog, {
          day: safeDay,
          faction: destFaction,
          kind: 'relocate',
          sectorId: entry.to,
          otherId: entry.from || undefined,
          n: housingTake + campTake,
        });
      }
    }
    const overflow = entry.count - housingTake - campTake;
    if (overflow > 0) {
      if (!entry.redirected) {
        // First overflow: retry next day at same base
        remainingTransit = mergeTransitEntry(remainingTransit, {
          ...entry,
          count: overflow,
          arriveDay: safeDay + 1,
          redirected: true,
        });
      } else {
        // Second overflow: try next best same-faction base; else wait 1 day
        const nextBest = pickBestSameFactionBase(
          { baseStates: nextBaseStates },
          entry.to,
          entry.faction,
          cfg,
          {
            excludeIds: new Set([entry.from, entry.to]),
            baseTypesCfg: opts?.baseTypesCfg,
            nodes: opts?.nodes,
          }
        );
        if (nextBest) {
          const travelDays = computeResidentTravelDays(
            nextBest.hops,
            destInfo.transportSpeedPct,
            m2
          );
          remainingTransit = mergeTransitEntry(remainingTransit, {
            faction: entry.faction,
            from: entry.to,
            to: nextBest.sectorId,
            count: overflow,
            arriveDay: safeDay + travelDays,
            kind: entry.kind,
            redirected: false,
          });
        } else {
          remainingTransit = mergeTransitEntry(remainingTransit, {
            ...entry,
            count: overflow,
            arriveDay: safeDay + 1,
            redirected: true,
          });
        }
      }
    }
  }

  let outPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    residents: {
      ...residents,
      transit: remainingTransit,
      ...(refusedMonth.allied > 0 || refusedMonth.hostile > 0
        ? { refusedMonth }
        : {}),
      ...(leftMapMonth.allied > 0 || leftMapMonth.hostile > 0
        ? { leftMapMonth }
        : {}),
      ...(nextLog.length > 0 ? { log: nextLog } : {}),
    },
  };

  for (const [sectorId, info] of Object.entries(unpaidDeployBySector)) {
    if (info.unpaid > 0) {
      outPilot = maybeRequestCampRelief(outPilot, sectorId, safeDay, cfg, {
        maxPop: info.maxPop,
        extraUnpaidCost: info.unpaid,
      }).pilot;
    }
  }

  return outPilot;
}

/**
 * ITEM 6 & ITEM 7: Monthly refugee policy auto evaluation, loyalty timer tick,
 * faction reputation update (+/- reputationPerMonth), and refused/left-map news.
 * Runs identically for both allied and hostile factions.
 */
export function runMonthlyRefugeePolicyTick(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: { nodes?: readonly SectorDefinition[] }
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const m2 = sanitizeBaseLifeMigration2Config(cfg.migration2);
  if (!m2.enabled) return { pilot, news: [] };

  const nodes = opts?.nodes ?? getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  const residents = ensurePilotResidents(pilot);

  const counts = {
    allied: { nhan_dao: 0, dong_cua: 0 },
    hostile: { nhan_dao: 0, dong_cua: 0 },
  };

  for (const node of nodes) {
    const st = nextBaseStates[node.id];
    if (
      !st ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }
    const prev = st.life.refugeePolicy;
    const mode = prev?.mode === 'manual' ? 'manual' : 'auto';
    let value: RefugeePolicyValue = prev?.value ?? 'can_bang';
    if (mode === 'auto' && m2.policyAuto) {
      const upkeep = estimateBaseMonthlyUpkeep(st.life, cfg);
      value = computeAutoRefugeePolicy(st.life, cfg, upkeep, st.faction);
    }

    if (value === 'nhan_dao') counts[st.faction].nhan_dao += 1;
    else if (value === 'dong_cua') counts[st.faction].dong_cua += 1;

    // Loyalty modifier: nhan_dao +policyLoyaltyPoints, dong_cua -policyLoyaltyPoints for policyLoyaltyMonths;
    // can_bang ticks down any active timer.
    let nextLoyaltyDelta = prev?.loyaltyDelta;
    let nextLoyaltyMonths = prev?.loyaltyMonthsLeft;
    if (value === 'nhan_dao') {
      nextLoyaltyDelta = m2.policyLoyaltyPoints;
      nextLoyaltyMonths = m2.policyLoyaltyMonths;
    } else if (value === 'dong_cua') {
      nextLoyaltyDelta = -m2.policyLoyaltyPoints;
      nextLoyaltyMonths = m2.policyLoyaltyMonths;
    } else if (typeof nextLoyaltyMonths === 'number' && nextLoyaltyMonths > 0) {
      nextLoyaltyMonths = Math.max(0, nextLoyaltyMonths - 1);
      if (nextLoyaltyMonths === 0) {
        nextLoyaltyDelta = undefined;
        nextLoyaltyMonths = undefined;
      }
    }

    const nextPolicy: BaseRefugeePolicyState = {
      mode,
      value,
      ...(nextLoyaltyDelta !== undefined &&
      nextLoyaltyMonths !== undefined &&
      nextLoyaltyMonths > 0
        ? { loyaltyDelta: nextLoyaltyDelta, loyaltyMonthsLeft: nextLoyaltyMonths }
        : {}),
    };

    nextBaseStates[node.id] = {
      ...st,
      life: {
        ...st.life,
        refugeePolicy: nextPolicy,
      },
    };
  }

  const stepRep = (cur: number, c: { nhan_dao: number; dong_cua: number }) => {
    const diff = c.nhan_dao - c.dong_cua;
    if (diff > 0) return clamp(cur + m2.reputationPerMonth, -100, 100);
    if (diff < 0) return clamp(cur - m2.reputationPerMonth, -100, 100);
    return cur;
  };

  const nextReputation = {
    allied: stepRep(residents.reputation.allied, counts.allied),
    hostile: stepRep(residents.reputation.hostile, counts.hostile),
  };

  // ITEM 7: News ONLY when refugees were refused or left the map
  const alliedRefused = residents.refusedMonth?.allied ?? 0;
  const alliedLeftMap = residents.leftMapMonth?.allied ?? 0;
  const news: WorldNewsEntry[] = [];
  if (alliedRefused > 0 || alliedLeftMap > 0) {
    news.push({
      day: Math.max(0, Math.floor(day)),
      kind: 'residents',
      sectorId: 'nation',
      params: {
        type: 'refugees_lost',
        refused: alliedRefused,
        leftMap: alliedLeftMap,
      },
    });
  }

  const nextResidents: PilotResidentsState = {
    transit: residents.transit,
    reputation: nextReputation,
    ...(residents.outsideRefugeeCarry
      ? { outsideRefugeeCarry: residents.outsideRefugeeCarry }
      : {}),
  };

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      residents: nextResidents,
    },
    news,
  };
}

export { DEFAULT_BASE_LIFE_CONFIG };
