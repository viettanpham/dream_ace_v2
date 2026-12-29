import { getMapNodes } from '../data/maps';
import { getBuildingBac } from '../data/baseBuildings';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseLifeTradeConfig,
  BaseRuntimeState,
  BaseType,
  PilotAccount,
  PilotTradeRoutesState,
  PiratesConfig,
  SectorDefinition,
  TradeRouteKind,
  TradeRouteSnapshotEntry,
  TradeRouteStatus,
} from '../types/game';
import { getSecurityBand } from './baseLife';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  DEFAULT_BASE_LIFE_TRADE_CONFIG,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeTradeConfig,
} from './baseLifeConfig';
import { neighbours } from './frontline';
import { getActivePirateIncidentForNode } from './pirates';
import { getFleetEventTradeMultPct } from './fleetEvents';
import type { FleetEventsConfig, PilotFleetEventsState } from '../types/game';

export type TradeRouteFaction = 'allied' | 'hostile';

export interface FactionTradeRouteSummary {
  faction: TradeRouteFaction;
  routes: TradeRouteSnapshotEntry[];
  perBaseCredits: Record<string, number>;
  totalCredits: number;
  activeCount: number;
  blockedCount: number;
}

export interface MonthlyTradeRoutesResult {
  enabled: boolean;
  month: number;
  snapshot: PilotTradeRoutesState;
  allied: FactionTradeRouteSummary;
  hostile: FactionTradeRouteSummary;
}

export interface ComputeTradeRoutesOptions {
  preTickBaseStates: Record<string, BaseRuntimeState>;
  postTickBaseStates?: Record<string, BaseRuntimeState>;
  month: number;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  nodes?: readonly SectorDefinition[];
  getNeighbours?: (id: string) => string[];
  raidedSectorIds?: readonly string[];
  capturedSectorIds?: readonly string[];
  pilotForPirates?: Pick<PilotAccount, 'pirateIncidents' | 'campaignMonth'> & {
    fleetEvents?: PilotFleetEventsState;
  } | null;
  piratesCfg?: Partial<PiratesConfig> | null;
  fleetEvents?: PilotFleetEventsState | null;
  fleetEventsCfg?: Partial<FleetEventsConfig> | null;
}

/**
 * Type-based trade node level today (0 = non-hub feeder, >= 1 = hub).
 * PHẦN 2 building hook can extend this by reading `base.life?.buildings`.
 */
export function getTradeNodeLevel(
  base:
    | BaseType
    | { baseType: BaseType; life?: BaseLifeState }
    | null
    | undefined,
  tradeCfg?: Partial<BaseLifeTradeConfig> | null
): number {
  if (!base) return 0;
  const baseType: BaseType =
    typeof base === 'string' ? base : base.baseType;
  const cfg = tradeCfg
    ? sanitizeBaseLifeTradeConfig(tradeCfg)
    : DEFAULT_BASE_LIFE_TRADE_CONFIG;
  if (!cfg.hubTypes.includes(baseType)) {
    // Still count tram_thuong_mai bậc if present on the base life.
    if (typeof base !== 'string' && base.life?.buildings) {
      const tt = base.life.buildings.find((b) => b.id === 'tram_thuong_mai');
      if (tt && tt.level > 0) return getBuildingBac(tt.level);
    }
    return 0;
  }
  const typeLevel = baseType === 'capital' || baseType === 'trade_station' ? 2 : 1;
  if (typeof base !== 'string' && base.life?.buildings) {
    const tt = base.life.buildings.find((b) => b.id === 'tram_thuong_mai');
    if (tt && tt.level > 0) return typeLevel + getBuildingBac(tt.level);
  }
  return typeLevel;
}

export function isTradeHub(
  base:
    | BaseType
    | { baseType: BaseType; life?: BaseLifeState }
    | null
    | undefined,
  tradeCfg?: Partial<BaseLifeTradeConfig> | null
): boolean {
  return getTradeNodeLevel(base, tradeCfg) > 0;
}

export function sanitizePilotTradeRoutes(
  raw: unknown
): PilotTradeRoutesState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Partial<PilotTradeRoutesState>;
  const month =
    typeof obj.month === 'number' && Number.isFinite(obj.month)
      ? Math.max(0, Math.floor(obj.month))
      : 0;
  if (!Array.isArray(obj.routes)) {
    return { month, routes: [] };
  }
  const routes: TradeRouteSnapshotEntry[] = [];
  for (const item of obj.routes) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const r = item as Partial<TradeRouteSnapshotEntry>;
    const a = typeof r.a === 'string' ? r.a.trim() : '';
    const b = typeof r.b === 'string' ? r.b.trim() : '';
    if (!a || !b) continue;
    const path = Array.isArray(r.path)
      ? r.path
          .map((p) => (typeof p === 'string' ? p.trim() : ''))
          .filter((p) => p.length > 0)
      : [a, b];
    const value =
      typeof r.value === 'number' && Number.isFinite(r.value)
        ? Math.max(0, Math.round(r.value))
        : 0;
    const status: TradeRouteStatus =
      r.status === 'blocked' || r.status === 'reduced' || r.status === 'ok'
        ? r.status
        : value > 0
          ? 'ok'
          : 'blocked';
    const entry: TradeRouteSnapshotEntry = {
      a,
      b,
      path: path.length >= 2 ? path : [a, b],
      value,
      status,
      ...(typeof r.reason === 'string' && r.reason.trim().length > 0
        ? { reason: r.reason.trim() }
        : {}),
      ...(r.faction === 'allied' || r.faction === 'hostile'
        ? { faction: r.faction }
        : {}),
      ...(r.kind === 'backbone' || r.kind === 'feeder'
        ? { kind: r.kind }
        : {}),
    };
    routes.push(entry);
  }
  return { month, routes };
}

export function getActiveTradeRouteNodeIds(
  tradeRoutes: PilotTradeRoutesState | null | undefined,
  faction: TradeRouteFaction = 'allied'
): Set<string> {
  const activeNodes = new Set<string>();
  if (!tradeRoutes || !Array.isArray(tradeRoutes.routes)) return activeNodes;
  for (const route of tradeRoutes.routes) {
    if (route.status === 'blocked') continue;
    if (route.faction && route.faction !== faction) continue;
    for (const id of route.path) {
      if (id) activeNodes.add(id);
    }
  }
  return activeNodes;
}

function findShortestPath(
  startId: string,
  targetId: string,
  allowedSet: ReadonlySet<string>,
  getAdj: (id: string) => string[],
  maxHops: number
): string[] | null {
  if (startId === targetId) return [startId];
  if (!allowedSet.has(startId) || !allowedSet.has(targetId)) return null;

  const visited = new Set<string>([startId]);
  const parent = new Map<string, string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: startId, depth: 0 },
  ];

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (maxHops > 0 && cur.depth >= maxHops) continue;
    const adj = getAdj(cur.id);
    for (const nb of adj) {
      if (!allowedSet.has(nb) || visited.has(nb)) continue;
      visited.add(nb);
      parent.set(nb, cur.id);
      if (nb === targetId) {
        const path: string[] = [targetId];
        let step = cur.id;
        while (step !== startId) {
          path.push(step);
          step = parent.get(step)!;
        }
        path.push(startId);
        path.reverse();
        return path;
      }
      queue.push({ id: nb, depth: cur.depth + 1 });
    }
  }
  return null;
}

function bfsDistancesFrom(
  startId: string,
  allowedSet: ReadonlySet<string>,
  getAdj: (id: string) => string[],
  maxHops: number
): { dist: Map<string, number>; parent: Map<string, string> } {
  const dist = new Map<string, number>([[startId, 0]]);
  const parent = new Map<string, string>();
  const queue: string[] = [startId];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(cur)!;
    if (maxHops > 0 && d >= maxHops) continue;
    for (const nb of getAdj(cur)) {
      if (!allowedSet.has(nb) || dist.has(nb)) continue;
      dist.set(nb, d + 1);
      parent.set(nb, cur);
      queue.push(nb);
    }
  }
  return { dist, parent };
}

function reconstructPath(
  startId: string,
  targetId: string,
  parent: Map<string, string>
): string[] {
  const path: string[] = [targetId];
  let step = targetId;
  while (step !== startId) {
    const prev = parent.get(step);
    if (!prev) break;
    path.push(prev);
    step = prev;
  }
  path.reverse();
  return path;
}

function getBaseSecurityScore(st?: BaseRuntimeState): number {
  if (!st?.life) return 0;
  if (typeof st.life.score === 'number' && Number.isFinite(st.life.score)) {
    return st.life.score;
  }
  if (typeof st.life.security === 'number' && Number.isFinite(st.life.security)) {
    return st.life.security;
  }
  return 0;
}

function evaluateRoute(
  aId: string,
  bId: string,
  path: string[],
  kind: TradeRouteKind,
  faction: TradeRouteFaction,
  sectorById: Map<string, SectorDefinition>,
  preTickBaseStates: Record<string, BaseRuntimeState>,
  postTickBaseStates: Record<string, BaseRuntimeState> | undefined,
  baseLifeCfg: BaseLifeConfig,
  tradeCfg: BaseLifeTradeConfig,
  raidedSet: ReadonlySet<string>,
  capturedSet: ReadonlySet<string>,
  activePirateNodes: ReadonlySet<string>,
  fleetEventTradeMultPct: number = 100
): TradeRouteSnapshotEntry {
  const hops = Math.max(1, path.length - 1);
  const sectorA = sectorById.get(aId);
  const sectorB = sectorById.get(bId);

  const baseInc =
    kind === 'feeder' ? tradeCfg.feederIncome : tradeCfg.baseIncome;
  const perHop =
    kind === 'feeder' ? tradeCfg.feederPerHop : tradeCfg.perHopIncome;
  const rawIncome = baseInc + perHop * hops;

  const multA = sectorA ? (tradeCfg.typeMultPct[sectorA.baseType] ?? 100) : 100;
  const multB = sectorB ? (tradeCfg.typeMultPct[sectorB.baseType] ?? 100) : 100;
  const endTypeMultPct = Math.max(multA, multB);

  let blockedByCapture = false;
  let blockedByRaid = false;
  let worstBandMultPct = 100;
  let hasPirate = false;

  for (const nodeId of path) {
    const preSt = preTickBaseStates[nodeId];
    const postSt = postTickBaseStates?.[nodeId];
    const sec = sectorById.get(nodeId);

    if (capturedSet.has(nodeId)) {
      blockedByCapture = true;
    } else if (postSt) {
      const postFaction = postSt.faction ?? sec?.initialFaction;
      if (postFaction !== faction || postSt.status !== 'operational') {
        blockedByCapture = true;
      }
    }

    if (preSt?.underAttack || postSt?.underAttack || raidedSet.has(nodeId)) {
      blockedByRaid = true;
    }

    const score = getBaseSecurityScore(preSt ?? postSt);
    const { band } = getSecurityBand(score, baseLifeCfg);
    const bandMult = tradeCfg.bandMultPct[band.key] ?? 100;
    if (bandMult < worstBandMultPct) {
      worstBandMultPct = bandMult;
    }

    if (activePirateNodes.has(nodeId)) {
      hasPirate = true;
    }
  }

  if (blockedByCapture) {
    return {
      a: aId,
      b: bId,
      path,
      value: 0,
      status: 'blocked',
      reason: 'captured',
      faction,
      kind,
    };
  }

  if (blockedByRaid) {
    return {
      a: aId,
      b: bId,
      path,
      value: 0,
      status: 'blocked',
      reason: 'raid',
      faction,
      kind,
    };
  }

  const pirateMultPct = hasPirate ? tradeCfg.pirateOnPathPct : 100;
  const fleetEventMultPct =
    fleetEventTradeMultPct !== undefined ? fleetEventTradeMultPct : 100;
  const value = Math.max(
    0,
    Math.round(
      rawIncome *
        (endTypeMultPct / 100) *
        (worstBandMultPct / 100) *
        (pirateMultPct / 100) *
        (fleetEventMultPct / 100)
    )
  );

  const isReduced =
    worstBandMultPct < 100 || hasPirate || fleetEventMultPct < 100;
  const status: TradeRouteStatus = isReduced ? 'reduced' : 'ok';
  const reason = isReduced
    ? worstBandMultPct < 100 && (hasPirate || fleetEventMultPct < 100)
      ? 'security_and_pirate'
      : hasPirate || fleetEventMultPct < 100
        ? 'pirate'
        : 'security'
    : undefined;

  return {
    a: aId,
    b: bId,
    path,
    value,
    status,
    ...(reason ? { reason } : {}),
    faction,
    kind,
  };
}

export function computeFactionTradeRoutes(
  faction: TradeRouteFaction,
  opts: ComputeTradeRoutesOptions
): FactionTradeRouteSummary {
  const baseLifeCfg = sanitizeBaseLifeConfig(
    opts.baseLifeCfg ?? DEFAULT_BASE_LIFE_CONFIG
  );
  const tradeCfg = sanitizeBaseLifeTradeConfig(baseLifeCfg.trade);
  if (!tradeCfg.enabled) {
    return {
      faction,
      routes: [],
      perBaseCredits: {},
      totalCredits: 0,
      activeCount: 0,
      blockedCount: 0,
    };
  }

  const nodes = opts.nodes ?? getMapNodes();
  const getAdj = opts.getNeighbours ?? neighbours;
  const sectorById = new Map<string, SectorDefinition>(
    nodes.map((n) => [n.id, n])
  );
  const raidedSet = new Set<string>(opts.raidedSectorIds ?? []);
  const capturedSet = new Set<string>(opts.capturedSectorIds ?? []);

  const activePirateNodes = new Set<string>();
  if (opts.pilotForPirates) {
    for (const sec of nodes) {
      if (
        getActivePirateIncidentForNode(
          opts.pilotForPirates,
          sec.id,
          opts.piratesCfg
        )
      ) {
        activePirateNodes.add(sec.id);
      }
    }
  }

  // Same-faction operational bases only
  const operationalNodes = nodes
    .filter((sec) => {
      const st = opts.preTickBaseStates[sec.id];
      const owner = st?.faction ?? sec.initialFaction;
      const status = st?.status ?? 'operational';
      return owner === faction && status === 'operational';
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const allowedSet = new Set<string>(operationalNodes.map((n) => n.id));
  const hubs = operationalNodes.filter((n) =>
    isTradeHub({ baseType: n.baseType, life: opts.preTickBaseStates[n.id]?.life }, tradeCfg)
  );
  const hubSet = new Set<string>(hubs.map((h) => h.id));
  const nonHubs = operationalNodes.filter((n) => !hubSet.has(n.id));

  const routes: TradeRouteSnapshotEntry[] = [];
  const hubRouteCount = new Map<string, number>();
  for (const h of hubs) hubRouteCount.set(h.id, 0);

  // (1) Backbone: every pair of hubs within maxRouteHops (shortest path)
  for (let i = 0; i < hubs.length; i++) {
    for (let j = i + 1; j < hubs.length; j++) {
      const hubA = hubs[i];
      const hubB = hubs[j];
      const path = findShortestPath(
        hubA.id,
        hubB.id,
        allowedSet,
        getAdj,
        tradeCfg.maxRouteHops
      );
      if (!path || path.length < 2) continue;
      const fleetEventsState =
        opts.fleetEvents ?? opts.pilotForPirates?.fleetEvents;
      const fleetEventMultPct = fleetEventsState
        ? getFleetEventTradeMultPct(
            { fleetEvents: fleetEventsState },
            path,
            opts.fleetEventsCfg
          )
        : 100;
      const entry = evaluateRoute(
        hubA.id,
        hubB.id,
        path,
        'backbone',
        faction,
        sectorById,
        opts.preTickBaseStates,
        opts.postTickBaseStates,
        baseLifeCfg,
        tradeCfg,
        raidedSet,
        capturedSet,
        activePirateNodes,
        fleetEventMultPct
      );
      routes.push(entry);
      hubRouteCount.set(hubA.id, (hubRouteCount.get(hubA.id) ?? 0) + 1);
      hubRouteCount.set(hubB.id, (hubRouteCount.get(hubB.id) ?? 0) + 1);
    }
  }

  // (2) Feeder: every non-hub base links to its NEAREST hub within maxRouteHops
  // Ties -> capital first, then hub with more routes, then hub id.
  for (const base of nonHubs) {
    if (hubs.length === 0) break;
    const { dist, parent } = bfsDistancesFrom(
      base.id,
      allowedSet,
      getAdj,
      tradeCfg.maxRouteHops
    );
    let bestHub: SectorDefinition | null = null;
    let bestDist = Infinity;

    for (const hub of hubs) {
      const d = dist.get(hub.id);
      if (d === undefined || d <= 0) continue;
      if (d < bestDist) {
        bestDist = d;
        bestHub = hub;
      } else if (d === bestDist && bestHub) {
        const curCap = hub.baseType === 'capital' ? 1 : 0;
        const bestCap = bestHub.baseType === 'capital' ? 1 : 0;
        if (curCap !== bestCap) {
          if (curCap > bestCap) bestHub = hub;
          continue;
        }
        const curRoutes = hubRouteCount.get(hub.id) ?? 0;
        const bestRoutes = hubRouteCount.get(bestHub.id) ?? 0;
        if (curRoutes !== bestRoutes) {
          if (curRoutes > bestRoutes) bestHub = hub;
          continue;
        }
        if (hub.id.localeCompare(bestHub.id) < 0) {
          bestHub = hub;
        }
      }
    }

    if (!bestHub) continue;
    const path = reconstructPath(base.id, bestHub.id, parent);
    if (path.length < 2) continue;

    const fleetEventsState =
      opts.fleetEvents ?? opts.pilotForPirates?.fleetEvents;
    const fleetEventMultPct = fleetEventsState
      ? getFleetEventTradeMultPct(
          { fleetEvents: fleetEventsState },
          path,
          opts.fleetEventsCfg
        )
      : 100;
    const entry = evaluateRoute(
      base.id,
      bestHub.id,
      path,
      'feeder',
      faction,
      sectorById,
      opts.preTickBaseStates,
      opts.postTickBaseStates,
      baseLifeCfg,
      tradeCfg,
      raidedSet,
      capturedSet,
      activePirateNodes,
      fleetEventMultPct
    );
    routes.push(entry);
    hubRouteCount.set(bestHub.id, (hubRouteCount.get(bestHub.id) ?? 0) + 1);
  }

  const perBaseCredits: Record<string, number> = {};
  let totalCredits = 0;
  let activeCount = 0;
  let blockedCount = 0;

  for (const r of routes) {
    if (r.status === 'blocked') {
      blockedCount += 1;
      continue;
    }
    activeCount += 1;
    totalCredits += r.value;
    if (r.value > 0) {
      const halfA = Math.floor(r.value / 2);
      const halfB = r.value - halfA;
      perBaseCredits[r.a] = (perBaseCredits[r.a] ?? 0) + halfA;
      perBaseCredits[r.b] = (perBaseCredits[r.b] ?? 0) + halfB;
    }
  }

  return {
    faction,
    routes,
    perBaseCredits,
    totalCredits,
    activeCount,
    blockedCount,
  };
}

export function computeMonthlyTradeRoutes(
  opts: ComputeTradeRoutesOptions
): MonthlyTradeRoutesResult {
  const baseLifeCfg = sanitizeBaseLifeConfig(
    opts.baseLifeCfg ?? DEFAULT_BASE_LIFE_CONFIG
  );
  const tradeCfg = sanitizeBaseLifeTradeConfig(baseLifeCfg.trade);
  const safeMonth = Math.max(0, Math.floor(opts.month || 0));

  if (!tradeCfg.enabled) {
    return {
      enabled: false,
      month: safeMonth,
      snapshot: { month: safeMonth, routes: [] },
      allied: {
        faction: 'allied',
        routes: [],
        perBaseCredits: {},
        totalCredits: 0,
        activeCount: 0,
        blockedCount: 0,
      },
      hostile: {
        faction: 'hostile',
        routes: [],
        perBaseCredits: {},
        totalCredits: 0,
        activeCount: 0,
        blockedCount: 0,
      },
    };
  }

  const allied = computeFactionTradeRoutes('allied', opts);
  const hostile = computeFactionTradeRoutes('hostile', opts);

  return {
    enabled: true,
    month: safeMonth,
    snapshot: {
      month: safeMonth,
      routes: [...allied.routes, ...hostile.routes],
    },
    allied,
    hostile,
  };
}
