import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseLifeState,
  BaseTypesConfig,
  PilotAccount,
  PilotResidentsState,
  RelocationLentFleetRecord,
  RelocationOrder,
  RelocationOrderActor,
  RelocationOrderLeg,
  ResidentsLogEntry,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { computeBuildingJobAllocations } from './baseJobs';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeRelocationConfig,
  sanitizeBaseLifeTransportConfig,
} from './baseLifeConfig';
import { getBaseEffectivePopCap } from './capitalScale';
import { getHopDistance, getSectorFaction } from './frontline';
import { getActivePirateIncidentForNode } from './pirates';
import {
  ensurePilotResidents,
  mergeTransitEntry,
} from './residentMigration';
import {
  applyPopulationDeltasToSettled,
  getHappinessView,
  getLoyaltyPct,
} from './residentMood';
import {
  getBaseTransportFleetView,
  isSmartRelayHubBase,
  pruneExpiredBusyFleets,
  releaseBaseTransportFleetsForOrder,
  reserveBaseTransportFleets,
} from './transportFleets';
import { computeRoute } from './travel';

export const RESIDENTS_LOG_MAX = 100;
export const RELOCATION_ROUTE_BLOCKED_VI = 'Tuyến bị chặn';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function removePopFromBaseLocal(
  life: BaseLifeState,
  amount: number
): BaseLifeState {
  const take = Math.min(Math.max(0, Math.floor(amount)), Math.max(0, Math.floor(life.pop)));
  if (take <= 0) return life;
  const nextPop = Math.max(0, Math.floor(life.pop) - take);
  const tracked = applyPopulationDeltasToSettled(life, {
    nextPop,
    births: 0,
    deaths: 0,
    arrived: 0,
    left: take,
  });
  return {
    ...life,
    pop: nextPop,
    settled: tracked.settled,
    cohorts: tracked.cohorts,
    unrest: tracked.unrest,
  };
}

function getSecurityDangerMin(cfg: BaseLifeConfig): number {
  const bands = cfg.security?.bands ?? DEFAULT_BASE_LIFE_CONFIG.security.bands;
  const dangerBand = bands.find((b) => b.key === 'nguy_hiem');
  return dangerBand ? dangerBand.min : 60;
}

/**
 * Returns true when a base's security score is in band "Nguy hiểm" or worse (default >= 60).
 */
export function isSecurityBandDangerOrWorse(
  score: number | undefined,
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  const resolved = sanitizeBaseLifeConfig(cfg);
  const safeScore =
    typeof score === 'number' && Number.isFinite(score) ? score : 0;
  return safeScore >= getSecurityDangerMin(resolved);
}

/**
 * P2-6b ITEM 6: Append an entry to PilotResidentsState.log (kept to last 100).
 */
export function appendResidentsLog(
  residents: PilotResidentsState,
  entry: ResidentsLogEntry
): PilotResidentsState {
  const prev = Array.isArray(residents.log) ? residents.log : [];
  const cleanEntry: ResidentsLogEntry = {
    day: Math.max(0, Math.floor(Number.isFinite(entry.day) ? entry.day : 0)),
    faction: entry.faction === 'hostile' ? 'hostile' : 'allied',
    kind: entry.kind,
    sectorId: entry.sectorId,
    ...(entry.otherId ? { otherId: entry.otherId } : {}),
    n: Math.max(0, Math.floor(Number.isFinite(entry.n) ? entry.n : 0)),
  };
  const nextLog = [...prev, cleanEntry];
  const trimmed =
    nextLog.length > RESIDENTS_LOG_MAX
      ? nextLog.slice(nextLog.length - RESIDENTS_LOG_MAX)
      : nextLog;
  return {
    ...residents,
    log: trimmed,
  };
}

export function appendPilotResidentsLog(
  pilot: PilotAccount,
  entry: ResidentsLogEntry
): PilotAccount {
  const cur = ensurePilotResidents(pilot);
  return {
    ...pilot,
    residents: appendResidentsLog(cur, entry),
  };
}

export interface EvaluatedRelocationRoute {
  legs: RelocationOrderLeg[];
  totalDays: number;
  hops: number;
  pirateLegs: number;
  dangerLegs: number;
  piratePctCut: number;
  effectivePctPerFleetPerDay: number;
}

/**
 * P2-6b ITEM 2: Evaluate a relocation route over own bases via travel.computeRoute.
 * Per FLIGHT leg:
 * - active pirate incident on either end -> +pirateLegDays and -pirateLegPctMinus %/day
 * - security band Nguy hiểm+ on either end -> +dangerLegDays
 * Gate and sub-gate legs ignore both penalties.
 * Returns null if no route exists ("Tuyến bị chặn").
 */
export function evaluateRelocationRoute(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals' | 'pirateIncidents' | 'campaignMonth'>,
  faction: 'allied' | 'hostile',
  fromSectorId: string,
  toSectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): EvaluatedRelocationRoute | null {
  const fleetFaction = faction === 'allied' ? 'ally' : 'enemy';
  const rawRoute = computeRoute(
    pilot,
    fleetFaction,
    fromSectorId,
    toSectorId,
    undefined,
    adminConfig
  );
  if (!rawRoute) return null;

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const relCfg = sanitizeBaseLifeRelocationConfig(lifeCfg.relocation);

  let totalDays = 0;
  let pirateLegs = 0;
  let dangerLegs = 0;
  let piratePctCut = 0;
  const legs: RelocationOrderLeg[] = [];

  for (const leg of rawRoute.legs) {
    let legDays = Math.max(0, Math.floor(leg.days));
    let piratePenalty = false;
    let dangerPenalty = false;

    if (leg.kind === 'flight') {
      const pirateFrom = getActivePirateIncidentForNode(
        pilot,
        leg.from,
        adminConfig?.pirates
      );
      const pirateTo = getActivePirateIncidentForNode(
        pilot,
        leg.to,
        adminConfig?.pirates
      );
      if (pirateFrom || pirateTo) {
        piratePenalty = true;
        pirateLegs += 1;
        legDays += relCfg.pirateLegDays;
        piratePctCut += relCfg.pirateLegPctMinus;
      }

      const fromScore = pilot.baseStates?.[leg.from]?.life?.score;
      const toScore = pilot.baseStates?.[leg.to]?.life?.score;
      if (
        isSecurityBandDangerOrWorse(fromScore, lifeCfg) ||
        isSecurityBandDangerOrWorse(toScore, lifeCfg)
      ) {
        dangerPenalty = true;
        dangerLegs += 1;
        legDays += relCfg.dangerLegDays;
      }
    }

    totalDays += legDays;
    legs.push({
      from: leg.from,
      to: leg.to,
      kind: leg.kind,
      days: legDays,
      ...(piratePenalty ? { piratePenalty: true } : {}),
      ...(dangerPenalty ? { dangerPenalty: true } : {}),
    });
  }

  if (legs.length > 0 && totalDays < 1) {
    totalDays = 1;
  }

  const effectivePctPerFleetPerDay = Math.max(
    0,
    Math.round((relCfg.pctPerFleetPerDay - piratePctCut) * 1000) / 1000
  );

  return {
    legs,
    totalDays,
    hops: legs.length,
    pirateLegs,
    dangerLegs,
    piratePctCut,
    effectivePctPerFleetPerDay,
  };
}

/**
 * P2-6b ITEM 2: Consent formula for non-camp residents:
 * clamp(consentBase + consentLowLoyalty * (1 - loyalty_from/100) + consentHappyTarget * happiness_to/100 - consentPerHopMinus * hops, consentMin, 100)
 */
export function computeRelocationConsentPct(
  loyaltyFrom: number,
  happinessTo: number,
  hops: number,
  cfg?: Partial<BaseLifeConfig> | null
): number {
  const relCfg = sanitizeBaseLifeRelocationConfig(cfg?.relocation);
  const safeLoyalty = clamp(
    Number.isFinite(loyaltyFrom) ? loyaltyFrom : 50,
    0,
    100
  );
  const safeHappy = clamp(
    Number.isFinite(happinessTo) ? happinessTo : 50,
    0,
    100
  );
  const safeHops = Math.max(0, Number.isFinite(hops) ? hops : 0);
  const raw =
    relCfg.consentBase +
    relCfg.consentLowLoyalty * (1 - safeLoyalty / 100) +
    relCfg.consentHappyTarget * (safeHappy / 100) -
    relCfg.consentPerHopMinus * safeHops;
  return Math.round(clamp(raw, relCfg.consentMin, 100) * 1000) / 1000;
}

export interface PlannedRelocationRoute {
  mode: 'direct' | 'relay';
  from: string;
  to: string;
  via?: string;
  seg1: EvaluatedRelocationRoute;
  seg2?: EvaluatedRelocationRoute;
  legs: RelocationOrderLeg[];
  totalDays: number;
  hops: number;
  effectivePctPerFleetPerDay: number;
  relayIdleFleets: number;
}

/**
 * P2-6b ITEM 4: Smart relay planner for A -> E comparing direct vs A -> D -> E
 * through a same-faction logistics base D (logistics types, capital, or Trạm vận tải bậc >= III)
 * when shorter in total days or when D has idle fleets and D's government approves.
 */
export function planRelocationRoute(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals' | 'pirateIncidents' | 'campaignMonth'>,
  faction: 'allied' | 'hostile',
  fromSectorId: string,
  toSectorId: string,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    nodes?: readonly SectorDefinition[];
    byNation?: boolean;
    requireRelayHubFleet?: boolean;
  }
): PlannedRelocationRoute | null {
  if (!fromSectorId || !toSectorId || fromSectorId === toSectorId) return null;
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nodes = opts?.nodes ?? getMapNodes();
  const fromNode = nodes.find((n) => n.id === fromSectorId) ?? getMapNodeById(fromSectorId);
  const fromLife = pilot.baseStates?.[fromSectorId]?.life;
  const originIdleFleets =
    fromLife && fromNode
      ? getBaseTransportFleetView(fromLife, fromNode.baseType, lifeCfg, currentDay)
          .idleFleets
      : 0;

  const direct = evaluateRelocationRoute(
    pilot,
    faction,
    fromSectorId,
    toSectorId,
    adminConfig
  );

  // Search eligible relay hubs D
  let bestRelay: PlannedRelocationRoute | null = null;
  for (const node of nodes) {
    if (node.id === fromSectorId || node.id === toSectorId) continue;
    if (getSectorFaction(pilot, node.id) !== faction) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || !st.life) continue;
    if (!isSmartRelayHubBase(st.life, node.baseType, lifeCfg)) continue;

    // D's government approval: better than Nguy hiểm (unless nation-directed) and idle fleets > 0
    if (!opts?.byNation && isSecurityBandDangerOrWorse(st.life.score, lifeCfg)) {
      continue;
    }
    const dView = getBaseTransportFleetView(
      st.life,
      node.baseType,
      lifeCfg,
      currentDay
    );
    if (opts?.requireRelayHubFleet !== false && dView.idleFleets <= 0) {
      continue;
    }

    const seg1 = evaluateRelocationRoute(
      pilot,
      faction,
      fromSectorId,
      node.id,
      adminConfig
    );
    if (!seg1) continue;
    const seg2 = evaluateRelocationRoute(
      pilot,
      faction,
      node.id,
      toSectorId,
      adminConfig
    );
    if (!seg2) continue;

    const relayTotalDays = seg1.totalDays + seg2.totalDays;
    const isShorter = !direct || relayTotalDays < direct.totalDays;
    const helpsIdleFleets =
      dView.idleFleets > 0 &&
      (originIdleFleets <= 0 ||
        (direct !== null && relayTotalDays <= direct.totalDays && dView.idleFleets > originIdleFleets));

    if (!isShorter && !helpsIdleFleets) continue;

    const combinedLegs: RelocationOrderLeg[] = [
      ...seg1.legs.map((l) => ({ ...l, segmentIndex: 0 })),
      ...seg2.legs.map((l) => ({ ...l, segmentIndex: 1 })),
    ];
    const candidate: PlannedRelocationRoute = {
      mode: 'relay',
      from: fromSectorId,
      to: toSectorId,
      via: node.id,
      seg1,
      seg2,
      legs: combinedLegs,
      totalDays: relayTotalDays,
      hops: seg1.hops + seg2.hops,
      effectivePctPerFleetPerDay: Math.min(
        seg1.effectivePctPerFleetPerDay,
        seg2.effectivePctPerFleetPerDay
      ),
      relayIdleFleets: dView.idleFleets,
    };

    if (
      !bestRelay ||
      candidate.totalDays < bestRelay.totalDays ||
      (candidate.totalDays === bestRelay.totalDays &&
        (candidate.relayIdleFleets > bestRelay.relayIdleFleets ||
          (candidate.relayIdleFleets === bestRelay.relayIdleFleets &&
            (candidate.via ?? '').localeCompare(bestRelay.via ?? '') < 0)))
    ) {
      bestRelay = candidate;
    }
  }

  if (bestRelay) {
    return bestRelay;
  }

  if (!direct) return null;

  return {
    mode: 'direct',
    from: fromSectorId,
    to: toSectorId,
    seg1: direct,
    legs: direct.legs.map((l) => ({ ...l, segmentIndex: 0 })),
    totalDays: direct.totalDays,
    hops: direct.hops,
    effectivePctPerFleetPerDay: direct.effectivePctPerFleetPerDay,
    relayIdleFleets: 0,
  };
}

export interface PlannedSupplyShipment {
  senderId: string;
  targetId: string;
  resource: 'nm' | 'supply';
  availableStock: number;
  plan: PlannedRelocationRoute;
}

/**
 * P2-6b ITEM 4: Shared smart-relay route planner for NM / supply shipments.
 * Picks the nearest same-faction base that HAS at least minStock of the requested resource
 * and computes its route (direct or relay through a logistics base).
 */
export function planSupplyShipmentRoute(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals' | 'pirateIncidents' | 'campaignMonth'>,
  faction: 'allied' | 'hostile',
  targetSectorId: string,
  resource: 'nm' | 'supply',
  minStock: number,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { nodes?: readonly SectorDefinition[] }
): PlannedSupplyShipment | null {
  const safeMin = Math.max(0, Number.isFinite(minStock) ? minStock : 1);
  const nodes = opts?.nodes ?? getMapNodes();
  let best: PlannedSupplyShipment | null = null;

  for (const node of nodes) {
    if (node.id === targetSectorId) continue;
    if (getSectorFaction(pilot, node.id) !== faction) continue;
    const life = pilot.baseStates?.[node.id]?.life;
    if (!life) continue;
    const stock =
      resource === 'nm'
        ? Math.max(0, Math.floor(life.nmStock ?? 0))
        : Math.max(0, Math.floor(life.supply ?? 0));
    if (stock < safeMin) continue;

    const plan = planRelocationRoute(
      pilot,
      faction,
      node.id,
      targetSectorId,
      currentDay,
      adminConfig,
      { nodes }
    );
    if (!plan) continue;

    if (
      !best ||
      plan.totalDays < best.plan.totalDays ||
      (plan.totalDays === best.plan.totalDays &&
        (stock > best.availableStock ||
          (stock === best.availableStock &&
            node.id.localeCompare(best.senderId) < 0)))
    ) {
      best = {
        senderId: node.id,
        targetId: targetSectorId,
        resource,
        availableStock: stock,
        plan,
      };
    }
  }

  return best;
}

function hasUrgentOwnRelocationNeed(
  life: BaseLifeState,
  node: SectorDefinition,
  cfg: BaseLifeConfig,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): boolean {
  if ((life.camp?.pop ?? 0) > 0) return true;
  const maxPop = getBaseEffectivePopCap(life, node.baseType, cfg);
  if (maxPop > 0 && life.pop / maxPop >= 0.95) return true;
  const alloc = computeBuildingJobAllocations(life, node.baseType, cfg, {
    baseTypesCfg,
    baseTypeVariant: node.baseTypeVariant,
  });
  if (alloc.enabled && alloc.unemploymentPct > 15) return true;
  return false;
}

export interface FleetLoanResult {
  pilot: PilotAccount;
  lentTotal: number;
  records: RelocationLentFleetRecord[];
}

/**
 * P2-6b ITEM 3: Ask same-faction bases (nearest first) to lend idle transport fleets.
 * A lender approves if it has idle fleets, no active/planned own order this month,
 * and security band better than Nguy hiểm. Bộ An dân (byNation) can also reassign idle fleets.
 * Lent fleets travel to origin first (route days), and both sides are logged.
 */
export function requestFleetLoan(
  pilot: PilotAccount,
  originId: string,
  neededFleets: number,
  orderId: string,
  currentDay: number,
  orderDays: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    byNation?: boolean;
    nodes?: readonly SectorDefinition[];
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
  }
): FleetLoanResult {
  const safeNeeded = Math.max(0, Math.floor(neededFleets));
  if (safeNeeded <= 0) {
    return { pilot, lentTotal: 0, records: [] };
  }
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const tCfg = sanitizeBaseLifeTransportConfig(lifeCfg.transport);
  if (!tCfg.enabled) {
    return { pilot, lentTotal: 0, records: [] };
  }

  const originFaction = getSectorFaction(pilot, originId);
  if (originFaction !== 'allied' && originFaction !== 'hostile') {
    return { pilot, lentTotal: 0, records: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const safeOrderDays = Math.max(1, Math.floor(orderDays));
  const nodes = opts?.nodes ?? getMapNodes();
  const residents = ensurePilotResidents(pilot);
  const activeOrders = (residents.orders ?? []).filter(
    (o) => o.status === 'active'
  );
  const basesWithOwnActiveOrder = new Set(activeOrders.map((o) => o.from));

  interface LenderCandidate {
    node: SectorDefinition;
    idleFleets: number;
    transitDays: number;
    returnDays: number;
    hops: number;
  }

  const candidates: LenderCandidate[] = [];
  for (const node of nodes) {
    if (node.id === originId) continue;
    if (getSectorFaction(pilot, node.id) !== originFaction) continue;
    const st = pilot.baseStates?.[node.id];
    if (!st || !st.life) continue;

    const view = getBaseTransportFleetView(
      st.life,
      node.baseType,
      lifeCfg,
      safeDay
    );
    if (view.idleFleets <= 0) continue;

    if (!opts?.byNation) {
      if (isSecurityBandDangerOrWorse(st.life.score, lifeCfg)) continue;
      if (basesWithOwnActiveOrder.has(node.id)) continue;
      if (
        hasUrgentOwnRelocationNeed(st.life, node, lifeCfg, opts?.baseTypesCfg)
      ) {
        continue;
      }
    }

    const toOrigin = evaluateRelocationRoute(
      pilot,
      originFaction,
      node.id,
      originId,
      adminConfig
    );
    if (!toOrigin) continue;

    const backHome = evaluateRelocationRoute(
      pilot,
      originFaction,
      originId,
      node.id,
      adminConfig
    );
    const hops = getHopDistance(node.id, originId);
    candidates.push({
      node,
      idleFleets: view.idleFleets,
      transitDays: toOrigin.totalDays,
      returnDays: backHome?.totalDays ?? toOrigin.totalDays,
      hops: Number.isFinite(hops) ? hops : toOrigin.hops,
    });
  }

  candidates.sort((a, b) => {
    if (a.transitDays !== b.transitDays) return a.transitDays - b.transitDays;
    if (a.hops !== b.hops) return a.hops - b.hops;
    return a.node.id.localeCompare(b.node.id);
  });

  let remaining = safeNeeded;
  let lentTotal = 0;
  const records: RelocationLentFleetRecord[] = [];
  let nextBaseStates = { ...pilot.baseStates };
  let nextResidents = residents;

  for (const cand of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, cand.idleFleets);
    if (take <= 0) continue;

    const arriveOriginDay = safeDay + cand.transitDays;
    const returnHomeDay = arriveOriginDay + safeOrderDays + cand.returnDays;

    const curSt = nextBaseStates[cand.node.id];
    if (!curSt || !curSt.life) continue;
    nextBaseStates[cand.node.id] = {
      ...curSt,
      life: reserveBaseTransportFleets(
        curSt.life,
        orderId,
        take,
        returnHomeDay,
        safeDay
      ),
    };

    records.push({
      lenderId: cand.node.id,
      count: take,
      arriveOriginDay,
      returnHomeDay,
    });

    // Log both sides (lender & borrower)
    nextResidents = appendResidentsLog(nextResidents, {
      day: safeDay,
      faction: originFaction,
      kind: 'fleet',
      sectorId: cand.node.id,
      otherId: originId,
      n: take,
    });
    nextResidents = appendResidentsLog(nextResidents, {
      day: safeDay,
      faction: originFaction,
      kind: 'fleet',
      sectorId: originId,
      otherId: cand.node.id,
      n: take,
    });

    remaining -= take;
    lentTotal += take;
  }

  if (lentTotal <= 0) {
    return { pilot, lentTotal: 0, records: [] };
  }

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      residents: nextResidents,
    },
    lentTotal,
    records,
  };
}

export interface CreateRelocationOrderResult {
  ok: boolean;
  reason?:
    | 'disabled'
    | 'invalid_bases'
    | 'route_blocked'
    | 'no_idle_fleets'
    | 'already_active';
  messageVi?: string;
  order?: RelocationOrder;
  pilot: PilotAccount;
  news?: WorldNewsEntry;
}

/**
 * P2-6b ITEM 2 + 3 + 4 + 5: Create a relocation order (di dân) from A -> B
 * (using direct or smart relay via logistics hub D, with automatic lending if needed).
 */
export function createRelocationOrder(
  pilot: PilotAccount,
  fromId: string,
  toId: string,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    fleets?: number;
    days?: number;
    by?: RelocationOrderActor;
    nodes?: readonly SectorDefinition[];
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
  }
): CreateRelocationOrderResult {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const relCfg = sanitizeBaseLifeRelocationConfig(lifeCfg.relocation);
  const tCfg = sanitizeBaseLifeTransportConfig(lifeCfg.transport);
  if (!relCfg.enabled || !tCfg.enabled) {
    return { ok: false, reason: 'disabled', pilot };
  }

  if (!fromId || !toId || fromId === toId) {
    return { ok: false, reason: 'invalid_bases', pilot };
  }

  const fromFaction = getSectorFaction(pilot, fromId);
  const toFaction = getSectorFaction(pilot, toId);
  if (
    (fromFaction !== 'allied' && fromFaction !== 'hostile') ||
    fromFaction !== toFaction
  ) {
    return { ok: false, reason: 'invalid_bases', pilot };
  }

  const nodes = opts?.nodes ?? getMapNodes();
  const fromNode = nodes.find((n) => n.id === fromId) ?? getMapNodeById(fromId);
  const fromSt = pilot.baseStates?.[fromId];
  const toSt = pilot.baseStates?.[toId];
  if (!fromNode || !fromSt?.life || !toSt?.life) {
    return { ok: false, reason: 'invalid_bases', pilot };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const actor: RelocationOrderActor = opts?.by ?? 'chi_huy';
  const durationDays = Math.max(
    1,
    Math.floor(
      typeof opts?.days === 'number' && Number.isFinite(opts.days) && opts.days > 0
        ? opts.days
        : relCfg.days
    )
  );

  // Bộ An dân never overrides an existing active order (especially chỉ huy orders)
  const curResidents = ensurePilotResidents(pilot);
  const existingFrom = (curResidents.orders ?? []).find(
    (o) => o.status === 'active' && o.from === fromId
  );
  if (actor === 'bo_an_dan' && existingFrom) {
    return { ok: false, reason: 'already_active', pilot };
  }

  const plan = planRelocationRoute(
    pilot,
    fromFaction,
    fromId,
    toId,
    safeDay,
    adminConfig,
    {
      nodes,
      byNation: actor === 'bo_an_dan',
    }
  );
  if (!plan) {
    return {
      ok: false,
      reason: 'route_blocked',
      messageVi: RELOCATION_ROUTE_BLOCKED_VI,
      pilot,
    };
  }

  const originView = getBaseTransportFleetView(
    fromSt.life,
    fromNode.baseType,
    lifeCfg,
    safeDay
  );
  const requestedFleets =
    typeof opts?.fleets === 'number' &&
    Number.isFinite(opts.fleets) &&
    opts.fleets > 0
      ? Math.floor(opts.fleets)
      : Math.max(1, originView.idleFleets);

  const ownTake = Math.min(originView.idleFleets, requestedFleets);
  const shortfall = Math.max(0, requestedFleets - ownTake);

  const orderIdx = (curResidents.orders?.length ?? 0) + 1;
  const orderId = `rel_${safeDay}_${fromId}_${toId}_${orderIdx}`;

  let nextPilot = pilot;
  let lentRecords: RelocationLentFleetRecord[] = [];
  let lentTotal = 0;

  if (shortfall > 0) {
    const loanRes = requestFleetLoan(
      nextPilot,
      fromId,
      shortfall,
      orderId,
      safeDay,
      durationDays,
      adminConfig,
      {
        byNation: actor === 'bo_an_dan',
        nodes,
        baseTypesCfg: opts?.baseTypesCfg,
      }
    );
    nextPilot = loanRes.pilot;
    lentRecords = loanRes.records;
    lentTotal = loanRes.lentTotal;
  }

  const totalFleets = ownTake + lentTotal;
  if (totalFleets <= 0) {
    return { ok: false, reason: 'no_idle_fleets', pilot };
  }

  // Reserve own fleets at origin for durationDays + return trip
  const seg1Days = Math.max(1, plan.seg1.totalDays);
  const nextBaseStates = { ...nextPilot.baseStates };
  if (ownTake > 0) {
    const curOrigin = nextBaseStates[fromId]!;
    const originBusyUntil = safeDay + durationDays + seg1Days;
    nextBaseStates[fromId] = {
      ...curOrigin,
      life: reserveBaseTransportFleets(
        curOrigin.life!,
        orderId,
        ownTake,
        originBusyUntil,
        safeDay
      ),
    };
  }

  // If smart relay via D, reserve D's fleets for the second segment
  let relayFleets: number | undefined;
  let relaySecondLegDays: number | undefined;
  if (plan.mode === 'relay' && plan.via && plan.seg2) {
    const dSt = nextBaseStates[plan.via];
    const dNode = nodes.find((n) => n.id === plan.via) ?? getMapNodeById(plan.via);
    if (dSt?.life && dNode) {
      const dView = getBaseTransportFleetView(
        dSt.life,
        dNode.baseType,
        lifeCfg,
        safeDay
      );
      const dTake = Math.max(1, Math.min(dView.idleFleets, totalFleets));
      const seg2Days = Math.max(1, plan.seg2.totalDays);
      relayFleets = dTake;
      relaySecondLegDays = seg2Days;
      const dBusyUntil = safeDay + seg1Days + durationDays + seg2Days;
      nextBaseStates[plan.via] = {
        ...dSt,
        life: reserveBaseTransportFleets(
          dSt.life,
          orderId,
          dTake,
          dBusyUntil,
          safeDay
        ),
      };
    }
  }

  const order: RelocationOrder = {
    id: orderId,
    faction: fromFaction,
    from: fromId,
    to: toId,
    ...(plan.mode === 'relay' && plan.via ? { relayVia: plan.via } : {}),
    legs: plan.legs,
    routeDays: seg1Days,
    ...(relaySecondLegDays !== undefined ? { relaySecondLegDays } : {}),
    fleets: totalFleets,
    ...(relayFleets !== undefined ? { relayFleets } : {}),
    days: durationDays,
    daysDone: 0,
    startDay: safeDay,
    endDay: safeDay + durationDays,
    by: actor,
    status: 'active',
    movedTotal: 0,
    ...(lentRecords.length > 0 ? { lentFleets: lentRecords } : {}),
  };

  let nextResidents = ensurePilotResidents(nextPilot);
  const existingOrders = Array.isArray(nextResidents.orders)
    ? nextResidents.orders
    : [];
  // Keep compact history: all active orders + last 40 completed/cancelled orders
  const active = existingOrders.filter((o) => o.status === 'active');
  const finished = existingOrders
    .filter((o) => o.status !== 'active')
    .slice(-40);

  nextResidents = {
    ...nextResidents,
    orders: [...finished, ...active, order],
  };
  nextResidents = appendResidentsLog(nextResidents, {
    day: safeDay,
    faction: fromFaction,
    kind: 'relocate',
    sectorId: fromId,
    otherId: toId,
    n: totalFleets,
  });

  let newsEntry: WorldNewsEntry | undefined;
  if (actor === 'bo_an_dan' && fromFaction === 'allied') {
    newsEntry = {
      day: safeDay,
      sectorId: fromId,
      kind: 'residents',
      params: {
        type: 'relocate_ministry',
        fromId,
        toId,
        ...(order.relayVia ? { viaId: order.relayVia } : {}),
        fleets: totalFleets,
        days: durationDays,
      },
    };
  }

  const newsCap = Math.max(1, lifeCfg.newsSize || 100);
  const nextWorldNews = newsEntry
    ? [...(nextPilot.worldNews ?? []), newsEntry].slice(-newsCap)
    : nextPilot.worldNews;

  return {
    ok: true,
    order,
    ...(newsEntry ? { news: newsEntry } : {}),
    pilot: {
      ...nextPilot,
      baseStates: nextBaseStates,
      residents: nextResidents,
      ...(newsEntry ? { worldNews: nextWorldNews } : {}),
    },
  };
}

/**
 * P2-6b ITEM 5: Cancel an active relocation order and clamp fleet busy times to return trip.
 */
export function cancelRelocationOrder(
  pilot: PilotAccount,
  orderId: string,
  currentDay: number
): PilotAccount {
  const residents = ensurePilotResidents(pilot);
  const orders = Array.isArray(residents.orders) ? residents.orders : [];
  const target = orders.find((o) => o.id === orderId);
  if (!target || target.status !== 'active') return pilot;

  const safeDay = Math.max(0, Math.floor(currentDay));
  const nextBaseStates = { ...pilot.baseStates };

  const releaseSector = (secId: string, returnDays: number) => {
    const st = nextBaseStates[secId];
    if (!st?.life) return;
    nextBaseStates[secId] = {
      ...st,
      life: releaseBaseTransportFleetsForOrder(
        st.life,
        orderId,
        safeDay + Math.max(1, returnDays)
      ),
    };
  };

  releaseSector(target.from, target.routeDays);
  if (target.relayVia) {
    releaseSector(target.relayVia, target.relaySecondLegDays ?? 1);
  }
  for (const lent of target.lentFleets ?? []) {
    const returnTrip = Math.max(
      1,
      lent.returnHomeDay - (lent.arriveOriginDay + target.days)
    );
    releaseSector(lent.lenderId, returnTrip);
  }

  const nextOrders = orders.map((o) =>
    o.id === orderId ? { ...o, status: 'cancelled' as const } : o
  );

  return {
    ...pilot,
    baseStates: nextBaseStates,
    residents: {
      ...residents,
      orders: nextOrders,
    },
  };
}

/**
 * P2-6b ITEM 5: Toggle allied Bộ An dân auto-relocation switch.
 */
export function setMinistryAuto(
  pilot: PilotAccount,
  on: boolean
): PilotAccount {
  const residents = ensurePilotResidents(pilot);
  const nextVal = Boolean(on);
  if (residents.ministryAuto === nextVal) return pilot;
  return {
    ...pilot,
    residents: {
      ...residents,
      ministryAuto: nextVal,
    },
  };
}

export function isMinistryAutoEnabledForFaction(
  pilot: Pick<PilotAccount, 'residents'>,
  faction: 'allied' | 'hostile',
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  const relCfg = sanitizeBaseLifeRelocationConfig(cfg?.relocation);
  if (!relCfg.enabled) return false;
  if (faction === 'hostile') return true;
  if (typeof pilot.residents?.ministryAuto === 'boolean') {
    return pilot.residents.ministryAuto;
  }
  return relCfg.ministryAuto;
}

/**
 * P2-6b ITEM 2: Daily tick for active relocation orders & pruning expired busyFleets.
 */
export function runDailyRelocationStep(
  pilot: PilotAccount,
  currentDay: number,
  steppedDays: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    nodes?: readonly SectorDefinition[];
  }
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const safeDay = Math.max(0, Math.floor(currentDay));
  const safeSteps = Math.max(1, Math.floor(steppedDays));
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const relCfg = sanitizeBaseLifeRelocationConfig(lifeCfg.relocation);
  const campCfg = sanitizeBaseLifeCampConfig(lifeCfg.camp);
  const nodes = opts?.nodes ?? getMapNodes();

  // Always prune expired busyFleets on all bases
  let nextBaseStates = { ...pilot.baseStates };
  let baseStatesChanged = false;
  for (const node of nodes) {
    const st = nextBaseStates[node.id];
    if (!st?.life?.busyFleets?.length) continue;
    const pruned = pruneExpiredBusyFleets(st.life, safeDay);
    if (pruned !== st.life) {
      nextBaseStates[node.id] = { ...st, life: pruned };
      baseStatesChanged = true;
    }
  }

  const residents = ensurePilotResidents(pilot);
  const orders = Array.isArray(residents.orders) ? residents.orders : [];
  if (!relCfg.enabled || orders.length === 0) {
    if (!baseStatesChanged) return { pilot, news: [] };
    return {
      pilot: { ...pilot, baseStates: nextBaseStates },
      news: [],
    };
  }

  let nextTransit = [...residents.transit];
  let nextResidents = residents;
  const news: WorldNewsEntry[] = [];
  let ordersChanged = false;

  const updatedOrders: RelocationOrder[] = [];

  for (const order of orders) {
    if (order.status !== 'active') {
      updatedOrders.push(order);
      continue;
    }

    const fromSt = nextBaseStates[order.from];
    const toSt = nextBaseStates[order.to];
    const fromNode =
      nodes.find((n) => n.id === order.from) ?? getMapNodeById(order.from);
    const toNode =
      nodes.find((n) => n.id === order.to) ?? getMapNodeById(order.to);

    if (
      !fromSt?.life ||
      !toSt?.life ||
      !fromNode ||
      !toNode ||
      fromSt.faction !== order.faction ||
      toSt.faction !== order.faction
    ) {
      updatedOrders.push({ ...order, status: 'cancelled' });
      ordersChanged = true;
      continue;
    }

    const alreadyDone = Math.max(0, Math.floor(order.daysDone ?? 0));
    const remainingDays = Math.max(0, order.days - alreadyDone);
    if (remainingDays <= 0) {
      updatedOrders.push({ ...order, status: 'done', daysDone: order.days });
      ordersChanged = true;
      continue;
    }

    const daysToRun = Math.min(safeSteps, remainingDays);

    // Re-evaluate first-segment route for current pirate/danger penalties
    const seg1Dest = order.relayVia ?? order.to;
    const evalSeg1 = evaluateRelocationRoute(
      {
        baseStates: nextBaseStates,
        admirals: pilot.admirals,
        pirateIncidents: pilot.pirateIncidents,
        campaignMonth: pilot.campaignMonth,
      },
      order.faction,
      order.from,
      seg1Dest,
      adminConfig
    );
    if (!evalSeg1) {
      // Route blocked mid-order: cancel cleanly
      updatedOrders.push({ ...order, status: 'cancelled' });
      ordersChanged = true;
      continue;
    }

    // Count active fleets currently present at origin on this day
    const lentTotalAll = (order.lentFleets ?? []).reduce(
      (sum, l) => sum + Math.max(0, l.count),
      0
    );
    const ownCommitted = Math.max(0, order.fleets - lentTotalAll);
    const arrivedLent = (order.lentFleets ?? []).reduce(
      (sum, l) => sum + (l.arriveOriginDay <= safeDay ? Math.max(0, l.count) : 0),
      0
    );
    const activeFleetsToday = ownCommitted + arrivedLent;

    const loyaltyFrom = getLoyaltyPct(fromSt.life, fromNode.baseType, lifeCfg);
    const happyTo = getHappinessView(toSt.life, toNode.baseType, lifeCfg).value;
    const totalHops = Math.max(1, order.legs.length);
    const consentPct = computeRelocationConsentPct(
      loyaltyFrom,
      happyTo,
      totalHops,
      lifeCfg
    );

    const effectivePctPerFleet = evalSeg1.effectivePctPerFleetPerDay;
    let curLife = fromSt.life;
    let movedInStep = 0;
    let carry = Number.isFinite(order.moverCarry ?? 0) ? order.moverCarry ?? 0 : 0;

    if (activeFleetsToday > 0 && effectivePctPerFleet > 0) {
      for (let d = 0; d < daysToRun; d++) {
        const campPop = campCfg.enabled ? Math.max(0, Math.floor(curLife.camp?.pop ?? 0)) : 0;
        const basePop = Math.max(0, Math.floor(curLife.pop));
        const totalPool = campPop + basePop;
        if (totalPool <= 0) break;

        const fleetRate = (activeFleetsToday * effectivePctPerFleet) / 100;
        const maxLiftFloat = totalPool * fleetRate;

        // Camp first (consent 100%), then pop (consentPct%)
        let campMovers = 0;
        let popMovers = 0;

        if (campPop > 0) {
          const campTakeFloat = Math.min(campPop, maxLiftFloat);
          campMovers = Math.min(campPop, Math.floor(campTakeFloat + carry));
          carry = Math.max(0, campTakeFloat + carry - campMovers);
        }

        const remainingLiftFloat = Math.max(0, maxLiftFloat - campMovers);
        if (basePop > 0 && remainingLiftFloat > 0) {
          const popFloat =
            Math.min(basePop, remainingLiftFloat) * (consentPct / 100);
          popMovers = Math.min(basePop, Math.floor(popFloat + carry));
          carry = Math.max(0, popFloat + carry - popMovers);
        }

        let dayMovers = campMovers + popMovers;
        if (dayMovers <= 0) continue;

        // Cost: costPer100 per 100 movers from origin fund
        if (relCfg.costPer100 > 0) {
          const originFund = Math.max(0, Math.floor(curLife.fund));
          const neededCost = Math.ceil((dayMovers * relCfg.costPer100) / 100);
          if (originFund < neededCost) {
            const affordableMovers = Math.floor(
              (originFund * 100) / relCfg.costPer100
            );
            if (affordableMovers <= 0) continue;
            campMovers = Math.min(campMovers, affordableMovers);
            popMovers = Math.min(
              popMovers,
              Math.max(0, affordableMovers - campMovers)
            );
            dayMovers = campMovers + popMovers;
          }
          const actualCost = Math.ceil((dayMovers * relCfg.costPer100) / 100);
          curLife = {
            ...curLife,
            fund: Math.max(0, curLife.fund - actualCost),
          };
        }

        if (campMovers > 0 && curLife.camp) {
          const nextCampPop = Math.max(0, curLife.camp.pop - campMovers);
          if (nextCampPop === 0) {
            const { camp: _closed, ...restLife } = curLife;
            curLife = restLife;
            nextResidents = appendResidentsLog(nextResidents, {
              day: safeDay,
              faction: order.faction,
              kind: 'camp',
              sectorId: order.from,
              n: 0,
            });
            if (order.faction === 'allied') {
              news.push({
                day: safeDay,
                sectorId: order.from,
                kind: 'residents',
                params: { type: 'camp_closed' },
              });
            }
          } else {
            curLife = {
              ...curLife,
              camp: { ...curLife.camp, pop: nextCampPop },
            };
          }
        }

        if (popMovers > 0) {
          curLife = removePopFromBaseLocal(curLife, popMovers);
        }

        if (dayMovers > 0) {
          const pm = curLife.popMonth ?? {
            born: 0,
            died: 0,
            arrived: 0,
            left: 0,
          };
          curLife = {
            ...curLife,
            popMonth: {
              ...pm,
              left: pm.left + dayMovers,
              movedOut: (pm.movedOut ?? 0) + dayMovers,
            },
          };
          movedInStep += dayMovers;
        }
      }
    }

    if (movedInStep > 0) {
      nextBaseStates[order.from] = { ...fromSt, life: curLife };
      baseStatesChanged = true;

      const arriveDay = safeDay + Math.max(1, evalSeg1.totalDays);
      nextTransit = mergeTransitEntry(nextTransit, {
        faction: order.faction,
        from: order.from,
        to: order.relayVia ?? order.to,
        count: movedInStep,
        arriveDay,
        kind: 'relocate',
        ...(order.relayVia
          ? {
              relayFinalTo: order.to,
              relayNextDays: Math.max(1, order.relaySecondLegDays ?? 1),
              relayOrderId: order.id,
            }
          : {}),
      });
    }

    const nextDaysDone = alreadyDone + daysToRun;
    const isDone = nextDaysDone >= order.days;
    updatedOrders.push({
      ...order,
      daysDone: nextDaysDone,
      status: isDone ? 'done' : 'active',
      movedTotal: (order.movedTotal ?? 0) + movedInStep,
      moverCarry: Math.round(carry * 10000) / 10000,
    });
    ordersChanged = true;
  }

  if (!baseStatesChanged && !ordersChanged) {
    return { pilot, news: [] };
  }

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      residents: {
        ...nextResidents,
        transit: nextTransit,
        orders: updatedOrders,
      },
    },
    news,
  };
}

/**
 * P2-6b ITEM 5: Bộ An dân automatic relocation pass (both factions).
 * Allied obeys ministryAuto switch (default ON); hostile is always auto when relocation.enabled is ON.
 * Triggered on month tick and on camp opening.
 * Picks bases with camp > 0, unemployment > 15%, or housing >= 95% and no active order,
 * and starts one order to the best target (most free housing + open jobs, capital bonus, nearest).
 */
export function runMinistryAutoRelocation(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    onlySectorIds?: readonly string[];
    nodes?: readonly SectorDefinition[];
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
  }
): { pilot: PilotAccount; ordersCreated: RelocationOrder[]; news: WorldNewsEntry[] } {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const relCfg = sanitizeBaseLifeRelocationConfig(lifeCfg.relocation);
  const tCfg = sanitizeBaseLifeTransportConfig(lifeCfg.transport);
  if (!relCfg.enabled || !tCfg.enabled) {
    return { pilot, ordersCreated: [], news: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const nodes = opts?.nodes ?? getMapNodes();
  const filterSet = opts?.onlySectorIds ? new Set(opts.onlySectorIds) : null;

  let nextPilot = pilot;
  const ordersCreated: RelocationOrder[] = [];
  const news: WorldNewsEntry[] = [];

  for (const node of nodes) {
    if (filterSet && !filterSet.has(node.id)) continue;
    const faction = getSectorFaction(nextPilot, node.id);
    if (faction !== 'allied' && faction !== 'hostile') continue;
    if (!isMinistryAutoEnabledForFaction(nextPilot, faction, lifeCfg)) continue;

    const st = nextPilot.baseStates?.[node.id];
    if (!st?.life) continue;

    // Never override an active order on this base
    const curOrders = nextPilot.residents?.orders ?? [];
    if (curOrders.some((o) => o.status === 'active' && o.from === node.id)) {
      continue;
    }

    if (!hasUrgentOwnRelocationNeed(st.life, node, lifeCfg, opts?.baseTypesCfg)) {
      continue;
    }

    // Score candidate targets B of same faction
    let bestTargetId: string | null = null;
    let bestScore = -1;

    for (const targetNode of nodes) {
      if (targetNode.id === node.id) continue;
      if (getSectorFaction(nextPilot, targetNode.id) !== faction) continue;
      const tSt = nextPilot.baseStates?.[targetNode.id];
      if (!tSt?.life) continue;

      const tMaxPop = getBaseEffectivePopCap(
        tSt.life,
        targetNode.baseType,
        lifeCfg
      );
      const freeHousing = Math.max(0, tMaxPop - tSt.life.pop);
      const tAlloc = computeBuildingJobAllocations(
        tSt.life,
        targetNode.baseType,
        lifeCfg,
        {
          baseTypesCfg: opts?.baseTypesCfg,
          baseTypeVariant: targetNode.baseTypeVariant,
        }
      );
      const openJobs = Math.max(0, tAlloc.totalJobs - tAlloc.totalFilled);
      const roomScore = freeHousing + openJobs;
      if (roomScore <= 0) continue;

      const plan = planRelocationRoute(
        nextPilot,
        faction,
        node.id,
        targetNode.id,
        safeDay,
        adminConfig,
        { nodes, byNation: true }
      );
      if (!plan) continue;

      const capitalMult = targetNode.baseType === 'capital' ? 1.25 : 1;
      const distanceDiv = 1 + plan.totalDays * 0.25;
      const score = (roomScore * capitalMult) / distanceDiv;

      if (
        score > bestScore ||
        (score === bestScore &&
          bestTargetId !== null &&
          targetNode.id.localeCompare(bestTargetId) < 0)
      ) {
        bestScore = score;
        bestTargetId = targetNode.id;
      }
    }

    if (!bestTargetId) continue;

    const created = createRelocationOrder(
      nextPilot,
      node.id,
      bestTargetId,
      safeDay,
      adminConfig,
      {
        by: 'bo_an_dan',
        nodes,
        baseTypesCfg: opts?.baseTypesCfg,
      }
    );
    if (created.ok && created.order) {
      nextPilot = created.pilot;
      ordersCreated.push(created.order);
      if (created.news) {
        news.push(created.news);
      }
    }
  }

  return { pilot: nextPilot, ordersCreated, news };
}
