import { DEFAULT_BASE_BUILDINGS, SUB_GATE_BUILDING_ID } from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseGearTransfer,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  Fleet,
  FleetFaction,
  FleetsConfig,
  ForceCommitGroupId,
  Language,
  PilotAccount,
  RegularForceKind,
  TravelConfig,
  TravelLeg,
  TravelLegKind,
  TravelOrderSource,
  TravelRoute,
} from '../types/game';
import { formatWorldDateFull } from '../utils/worldDateFormat';
import { getBaseMk } from './baseTypes';
import { getSectorFaction, neighbours } from './frontline';

export const TRAVEL_MAX_NUM = 999_999_999;

export const DEFAULT_TRAVEL_CONFIG: TravelConfig = {
  switchOn: true,
  daysPerHop: 3,
  transitBaseMinus: 1,
  transitPerMkMinus: 1,
  minDaysPerHop: 1,
  gateTypeDays: 1,
  subGateBaseFactor: 5,
  subGatePerMkFactor: 1,
  subGateCost: 20000,
};

const DEFAULT_FLAGSHIP_EXTRA_DAYS: Record<string, number> = {
  cruiser: 0,
  battleship: 1,
  carrier: 0,
};

const VALID_LEG_KINDS = new Set<TravelLegKind>(['flight', 'gate', 'subgate']);
const VALID_GROUPS = new Set<ForceCommitGroupId>([
  'local',
  'garrison',
  'orbital',
  'patrol',
]);

function clampInt(
  val: unknown,
  fallback: number,
  min = 0,
  max = TRAVEL_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function cloneTravelConfig(
  cfg: TravelConfig = DEFAULT_TRAVEL_CONFIG
): TravelConfig {
  return {
    switchOn: Boolean(cfg.switchOn),
    daysPerHop: cfg.daysPerHop,
    transitBaseMinus: cfg.transitBaseMinus,
    transitPerMkMinus: cfg.transitPerMkMinus,
    minDaysPerHop: cfg.minDaysPerHop,
    gateTypeDays: cfg.gateTypeDays,
    subGateBaseFactor: cfg.subGateBaseFactor,
    subGatePerMkFactor: cfg.subGatePerMkFactor,
    subGateCost: cfg.subGateCost,
  };
}

export function sanitizeTravelConfig(
  raw?: Partial<TravelConfig> | null
): TravelConfig {
  const def = DEFAULT_TRAVEL_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneTravelConfig(def);
  }
  return {
    switchOn: raw.switchOn !== undefined ? Boolean(raw.switchOn) : def.switchOn,
    daysPerHop: clampInt(raw.daysPerHop, def.daysPerHop, 0, TRAVEL_MAX_NUM),
    transitBaseMinus: clampInt(
      raw.transitBaseMinus,
      def.transitBaseMinus,
      0,
      TRAVEL_MAX_NUM
    ),
    transitPerMkMinus: clampInt(
      raw.transitPerMkMinus,
      def.transitPerMkMinus,
      0,
      TRAVEL_MAX_NUM
    ),
    minDaysPerHop: clampInt(
      raw.minDaysPerHop,
      def.minDaysPerHop,
      0,
      TRAVEL_MAX_NUM
    ),
    gateTypeDays: clampInt(
      raw.gateTypeDays,
      def.gateTypeDays,
      0,
      TRAVEL_MAX_NUM
    ),
    subGateBaseFactor: clampInt(
      raw.subGateBaseFactor,
      def.subGateBaseFactor,
      0,
      TRAVEL_MAX_NUM
    ),
    subGatePerMkFactor: clampInt(
      raw.subGatePerMkFactor,
      def.subGatePerMkFactor,
      0,
      TRAVEL_MAX_NUM
    ),
    subGateCost: clampInt(raw.subGateCost, def.subGateCost, 0, TRAVEL_MAX_NUM),
  };
}

export function sanitizeTravelLeg(raw: unknown): TravelLeg | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const from = typeof obj.from === 'string' ? obj.from.trim() : '';
  const to = typeof obj.to === 'string' ? obj.to.trim() : '';
  const kind =
    typeof obj.kind === 'string' && VALID_LEG_KINDS.has(obj.kind as TravelLegKind)
      ? (obj.kind as TravelLegKind)
      : null;
  const days = clampInt(obj.days, 1, 0, TRAVEL_MAX_NUM);
  if (!from || !to || !kind) return null;
  return { from, to, kind, days };
}

export function sanitizeTravelLegs(raw: unknown): TravelLeg[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: TravelLeg[] = [];
  for (const item of raw) {
    const leg = sanitizeTravelLeg(item);
    if (leg) out.push(leg);
  }
  return out.length > 0 ? out : undefined;
}

export function sanitizePilotGearTransfers(
  raw: unknown
): BaseGearTransfer[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: BaseGearTransfer[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const faction: FleetFaction | null =
      obj.faction === 'ally' || obj.faction === 'enemy' ? obj.faction : null;
    const fromSectorId =
      typeof obj.fromSectorId === 'string' ? obj.fromSectorId.trim() : '';
    const toSectorId =
      typeof obj.toSectorId === 'string' ? obj.toSectorId.trim() : '';
    const group =
      typeof obj.group === 'string' &&
      VALID_GROUPS.has(obj.group as ForceCommitGroupId)
        ? (obj.group as ForceCommitGroupId)
        : null;
    const count = clampInt(obj.count, 0, 0, TRAVEL_MAX_NUM);
    const route = sanitizeTravelLegs(obj.route);
    if (
      !id ||
      seenIds.has(id) ||
      !faction ||
      !fromSectorId ||
      !toSectorId ||
      !group ||
      count <= 0 ||
      !route ||
      route.length === 0
    ) {
      continue;
    }
    seenIds.add(id);
    const currentLegIndex = clampInt(
      obj.currentLegIndex,
      0,
      0,
      Math.max(0, route.length - 1)
    );
    const locationId =
      typeof obj.locationId === 'string' && obj.locationId.trim().length > 0
        ? obj.locationId.trim()
        : route[currentLegIndex]?.from ?? fromSectorId;
    const moveStartDay = clampInt(obj.moveStartDay, 0, 0, TRAVEL_MAX_NUM);
    const legStartDay = clampInt(obj.legStartDay, moveStartDay, 0, TRAVEL_MAX_NUM);
    const etaDay = clampInt(obj.etaDay, legStartDay + 1, 0, TRAVEL_MAX_NUM);
    const orderedBy: TravelOrderSource =
      obj.orderedBy === 'auto' ? 'auto' : 'commander';
    out.push({
      id,
      faction,
      fromSectorId,
      toSectorId,
      group,
      count,
      locationId,
      route,
      currentLegIndex,
      legStartDay,
      moveStartDay,
      etaDay,
      orderedBy,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// ITEM 2: Admiral Hook (BR-20) & Route Graph / Dijkstra
// ---------------------------------------------------------------------------

export interface FleetTravelMods {
  perHopDays: number;
  subGateFactorPlus: number;
  subGateFactorMult?: number;
}

export type TravelUnitLike = Partial<
  Pick<Fleet, 'id' | 'flagship' | 'admiralId' | 'faction' | 'kind'>
> & {
  speedKind?: RegularForceKind;
};

const DEFAULT_SPEED_MULT: Record<RegularForceKind, number> = {
  base: 1,
  national: 2,
  commander: 4,
};

export function resolveTravelSpeedMult(
  unit?: TravelUnitLike | null,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const kind: RegularForceKind = !unit
    ? 'base'
    : unit.speedKind
      ? unit.speedKind
      : unit.kind === 'commander'
        ? 'commander'
        : 'national';
  const raw = adminConfig?.fleets?.speedMult?.[kind];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.min(TRAVEL_MAX_NUM, raw));
  }
  return DEFAULT_SPEED_MULT[kind];
}

export type TravelModsProvider = (
  fleet?: TravelUnitLike | null,
  pilot?: Pick<PilotAccount, 'admirals'> | null,
  adminConfig?: Partial<AdminConfig> | null
) => Partial<FleetTravelMods> | null | undefined;

// Hoisted var avoids ESM TDZ if BR-20 registers a provider during module initialization.
// eslint-disable-next-line no-var
var travelModsProvider: TravelModsProvider | null | undefined;

export function registerTravelModsProvider(
  provider: TravelModsProvider | null
): void {
  travelModsProvider = provider;
}

/**
 * BR-20 admiral travel hook. Returns { perHopDays: 0, subGateFactorPlus: 0, subGateFactorMult: 1 } until BR-20 registers a provider.
 */
export function getTravelMods(
  fleet?: TravelUnitLike | null,
  pilot?: Pick<PilotAccount, 'admirals'> | null,
  adminConfig?: Partial<AdminConfig> | null
): FleetTravelMods {
  if (travelModsProvider) {
    const custom = travelModsProvider(fleet, pilot, adminConfig);
    return {
      perHopDays:
        typeof custom?.perHopDays === 'number' && Number.isFinite(custom.perHopDays)
          ? custom.perHopDays
          : 0,
      subGateFactorPlus:
        typeof custom?.subGateFactorPlus === 'number' &&
        Number.isFinite(custom.subGateFactorPlus)
          ? custom.subGateFactorPlus
          : 0,
      subGateFactorMult:
        typeof custom?.subGateFactorMult === 'number' &&
        Number.isFinite(custom.subGateFactorMult) &&
        custom.subGateFactorMult > 0
          ? custom.subGateFactorMult
          : 1,
    };
  }
  return { perHopDays: 0, subGateFactorPlus: 0, subGateFactorMult: 1 };
}

function resolveFlagshipExtraDays(
  flagshipId: string | null | undefined,
  fleetsCfg?: Partial<FleetsConfig> | null
): number {
  if (!flagshipId) return 0;
  const list = fleetsCfg?.flagships;
  if (Array.isArray(list)) {
    const found = list.find((f) => f && f.id === flagshipId);
    if (
      found &&
      typeof found.extraDaysPerHop === 'number' &&
      Number.isFinite(found.extraDaysPerHop)
    ) {
      return Math.max(0, Math.floor(found.extraDaysPerHop));
    }
  }
  return DEFAULT_FLAGSHIP_EXTRA_DAYS[flagshipId] ?? 0;
}

export function isMajorGateBase(sectorId: string): boolean {
  const node = getMapNodeById(sectorId);
  return node?.baseType === 'gate_station' || node?.baseType === 'capital';
}

/**
 * Detects whether `sectorId` has a completed building with effect key `subGate >= 1`
 * (default building `cong_phu_khong_gian` "Cổng phụ không gian").
 */
export function hasBaseSubGate(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  baseLifeCfg?: Pick<BaseLifeConfig, 'buildings'> | null
): boolean {
  const buildings = pilot.baseStates?.[sectorId]?.life?.buildings;
  if (!Array.isArray(buildings) || buildings.length === 0) return false;
  const catalog =
    baseLifeCfg?.buildings?.catalog && baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;

  for (const inst of buildings) {
    if (!inst || inst.level <= 0) continue;
    const def = catalog.find((b) => b.id === inst.id);
    if (def) {
      const idx = Math.max(
        0,
        Math.min(def.effectsByLevel.length - 1, Math.floor(inst.level) - 1)
      );
      const eff = def.effectsByLevel[idx];
      if (typeof eff?.subGate === 'number' && eff.subGate >= 1) {
        return true;
      }
    } else if (inst.id === SUB_GATE_BUILDING_ID) {
      return true;
    }
  }
  return false;
}

/**
 * Unweighted shortest hop count between two nodes on the full map graph (any faction's nodes).
 */
export function computeShortestMapHops(
  fromSectorId: string,
  toSectorId: string
): number | null {
  if (fromSectorId === toSectorId) return 0;
  const visited = new Set<string>([fromSectorId]);
  const queue: Array<{ id: string; dist: number }> = [
    { id: fromSectorId, dist: 0 },
  ];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of neighbours(cur.id)) {
      if (visited.has(nb)) continue;
      if (nb === toSectorId) return cur.dist + 1;
      visited.add(nb);
      queue.push({ id: nb, dist: cur.dist + 1 });
    }
  }
  return null;
}

/**
 * Computes flight edge duration from `fromSectorId` to an adjacent own base.
 * When leaving an own `transit_station`, subtracts `transitBaseMinus + transitPerMkMinus * MK`.
 */
export function computeFlightEdgeDays(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals'>,
  fromSectorId: string,
  unit?: TravelUnitLike | null,
  rawTravelCfg?: Partial<TravelConfig> | null,
  fleetsCfg?: Partial<FleetsConfig> | null,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const cfg = sanitizeTravelConfig(rawTravelCfg);
  const flagshipExtra = resolveFlagshipExtraDays(unit?.flagship, fleetsCfg);
  const admiralMods = getTravelMods(unit, pilot, adminConfig);
  let days = cfg.daysPerHop + flagshipExtra + admiralMods.perHopDays;

  if (cfg.switchOn) {
    const fromNode = getMapNodeById(fromSectorId);
    if (fromNode?.baseType === 'transit_station') {
      const mk = getBaseMk(
        pilot.baseStates?.[fromSectorId]?.life,
        'transit_station'
      );
      days -= cfg.transitBaseMinus + cfg.transitPerMkMinus * mk;
    }
  }

  return Math.max(cfg.minDaysPerHop, Math.round(days));
}

/**
 * Computes gate or sub-gate edge between two distinct own bases, or null if not both gated.
 */
export function computeGateEdge(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals'>,
  fromSectorId: string,
  toSectorId: string,
  unit?: TravelUnitLike | null,
  rawTravelCfg?: Partial<TravelConfig> | null,
  baseLifeCfg?: Pick<BaseLifeConfig, 'buildings'> | null,
  adminConfig?: Partial<AdminConfig> | null
): { kind: 'gate' | 'subgate'; days: number } | null {
  if (fromSectorId === toSectorId) return null;
  const cfg = sanitizeTravelConfig(rawTravelCfg);
  if (!cfg.switchOn) return null;

  const fromMajor = isMajorGateBase(fromSectorId);
  const toMajor = isMajorGateBase(toSectorId);
  if (fromMajor && toMajor) {
    return {
      kind: 'gate',
      days: Math.max(1, cfg.gateTypeDays),
    };
  }

  const fromSub = hasBaseSubGate(pilot, fromSectorId, baseLifeCfg);
  const toSub = hasBaseSubGate(pilot, toSectorId, baseLifeCfg);
  const fromGated = fromMajor || fromSub;
  const toGated = toMajor || toSub;
  if (!fromGated || !toGated) return null;

  const mapHops = computeShortestMapHops(fromSectorId, toSectorId);
  if (mapHops === null || mapHops <= 0) return null;
  const normalFlightDays = mapHops * cfg.daysPerHop;
  const admiralMods = getTravelMods(unit, pilot, adminConfig);
  const subMult = admiralMods.subGateFactorMult ?? 1;

  const subFactorFor = (sectorId: string): number => {
    const mk = getBaseMk(pilot.baseStates?.[sectorId]?.life);
    return (
      (cfg.subGateBaseFactor +
        cfg.subGatePerMkFactor * mk +
        admiralMods.subGateFactorPlus) *
      subMult
    );
  };

  let factor: number;
  if (!fromMajor && !toMajor) {
    // Two sub-gate ends -> use the slower (smaller) factor.
    factor = Math.min(subFactorFor(fromSectorId), subFactorFor(toSectorId));
  } else if (!fromMajor) {
    factor = subFactorFor(fromSectorId);
  } else {
    factor = subFactorFor(toSectorId);
  }

  const safeFactor = Math.max(1, factor);
  const days = Math.max(1, Math.ceil(normalFlightDays / safeFactor));
  return { kind: 'subgate', days };
}

/**
 * BR-19 ITEM 2: Smart route computation (Dijkstra) over own bases mixing flight, transit-station,
 * major gate (gate_station/capital), and sub-gate (cong_phu_khong_gian) edges.
 * Minimizes totalDays, breaking ties by fewer legs.
 */
export function computeRoute(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals'>,
  faction: FleetFaction,
  fromSectorId: string,
  toSectorId: string,
  unit?: TravelUnitLike | null,
  adminConfig?: Partial<AdminConfig> | null
): TravelRoute | null {
  const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
  if (
    getSectorFaction(pilot, fromSectorId) !== ownBaseFaction ||
    getSectorFaction(pilot, toSectorId) !== ownBaseFaction
  ) {
    return null;
  }
  if (fromSectorId === toSectorId) {
    return { legs: [], totalDays: 0 };
  }

  // Fallback to fleets.travelDaysPerHop only when adminConfig.travel is omitted and fleets overrides it.
  const travelCfg: TravelConfig =
    adminConfig?.travel !== undefined
      ? sanitizeTravelConfig(adminConfig.travel)
      : sanitizeTravelConfig(
          adminConfig?.fleets?.travelDaysPerHop !== undefined
            ? { daysPerHop: adminConfig.fleets.travelDaysPerHop }
            : undefined
        );

  const ownNodeIds: string[] = [];
  const ownSet = new Set<string>();
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) === ownBaseFaction) {
      ownNodeIds.push(node.id);
      ownSet.add(node.id);
    }
  }
  if (!ownSet.has(fromSectorId) || !ownSet.has(toSectorId)) {
    return null;
  }

  // Precompute gated own nodes for gate/sub-gate edges
  const gatedNodeIds = travelCfg.switchOn
    ? ownNodeIds.filter(
        (id) =>
          isMajorGateBase(id) ||
          hasBaseSubGate(pilot, id, adminConfig?.baseLife)
      )
    : [];
  const gatedSet = new Set(gatedNodeIds);

  const speedMult = resolveTravelSpeedMult(unit, adminConfig);

  // Build adjacency list (flight edge weights are fractional flightDays / speedMult; gate/subgate unchanged)
  const adj = new Map<string, TravelLeg[]>();
  for (const u of ownNodeIds) {
    const edges: TravelLeg[] = [];
    const flightDays =
      computeFlightEdgeDays(
        pilot,
        u,
        unit,
        travelCfg,
        adminConfig?.fleets,
        adminConfig
      ) / speedMult;
    for (const nb of neighbours(u)) {
      if (!ownSet.has(nb)) continue;
      edges.push({
        from: u,
        to: nb,
        kind: 'flight',
        days: flightDays,
      });
    }
    if (gatedSet.has(u)) {
      for (const v of gatedNodeIds) {
        if (v === u) continue;
        const gateEdge = computeGateEdge(
          pilot,
          u,
          v,
          unit,
          travelCfg,
          adminConfig?.baseLife,
          adminConfig
        );
        if (gateEdge) {
          edges.push({
            from: u,
            to: v,
            kind: gateEdge.kind,
            days: gateEdge.days,
          });
        }
      }
    }
    adj.set(u, edges);
  }

  // Dijkstra minimizing (days, legsCount) on fractional weights
  const EPS = 1e-9;
  const distDays = new Map<string, number>();
  const distLegs = new Map<string, number>();
  const prevEdge = new Map<string, TravelLeg>();
  const visited = new Set<string>();

  distDays.set(fromSectorId, 0);
  distLegs.set(fromSectorId, 0);

  while (true) {
    let bestId: string | null = null;
    let bestDays = Infinity;
    let bestLegs = Infinity;
    for (const id of ownNodeIds) {
      if (visited.has(id)) continue;
      const d = distDays.get(id);
      if (d === undefined) continue;
      const l = distLegs.get(id) ?? Infinity;
      const tieDays = Math.abs(d - bestDays) <= EPS;
      if (
        d < bestDays - EPS ||
        (tieDays && l < bestLegs) ||
        (tieDays && l === bestLegs && bestId !== null && id.localeCompare(bestId) < 0)
      ) {
        bestId = id;
        bestDays = d;
        bestLegs = l;
      }
    }
    if (bestId === null) break;
    if (bestId === toSectorId) break;
    visited.add(bestId);

    const edges = adj.get(bestId) ?? [];
    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      const candDays = bestDays + edge.days;
      const candLegs = bestLegs + 1;
      const curDays = distDays.get(edge.to) ?? Infinity;
      const curLegs = distLegs.get(edge.to) ?? Infinity;
      const tieDays = Math.abs(candDays - curDays) <= EPS;
      if (
        candDays < curDays - EPS ||
        (tieDays && candLegs < curLegs)
      ) {
        distDays.set(edge.to, candDays);
        distLegs.set(edge.to, candLegs);
        prevEdge.set(edge.to, edge);
      }
    }
  }

  const finalDays = distDays.get(toSectorId);
  if (finalDays === undefined) return null;

  const rawLegs: TravelLeg[] = [];
  let cursor = toSectorId;
  let guard = 0;
  while (cursor !== fromSectorId && guard <= ownNodeIds.length + 2) {
    guard += 1;
    const edge = prevEdge.get(cursor);
    if (!edge) return null;
    rawLegs.push(edge);
    cursor = edge.from;
  }
  rawLegs.reverse();

  // Convert fractional leg weights to whole days via running total ceiling:
  // end_i = ceil(sum(1..i) - 1e-9), days_i = end_i - end_(i-1) (0-day legs valid).
  let runningSum = 0;
  let prevEnd = 0;
  const legs: TravelLeg[] = rawLegs.map((leg) => {
    runningSum += leg.days;
    const end = Math.ceil(runningSum - EPS);
    const days = Math.max(0, end - prevEnd);
    prevEnd = end;
    return {
      from: leg.from,
      to: leg.to,
      kind: leg.kind,
      days,
    };
  });
  // Every trip to another base takes at least 1 day.
  if (legs.length > 0 && prevEnd < 1) {
    legs[legs.length - 1] = { ...legs[legs.length - 1], days: 1 };
    prevEnd = 1;
  }

  return {
    legs,
    totalDays: prevEnd,
  };
}

// ---------------------------------------------------------------------------
// ITEM 4: Base GEAR Transfers
// ---------------------------------------------------------------------------

function getBaseGroupPool(
  life: BaseLifeState | undefined | null,
  group: ForceCommitGroupId
): BaseLifeGarrisonState | null {
  if (!life) return null;
  switch (group) {
    case 'local':
      return life.localSquad ?? null;
    case 'garrison':
      return life.garrison;
    case 'orbital':
      return life.support;
    case 'patrol':
      return life.patrolSquad ?? null;
  }
}

function setBaseGroupPool(
  life: BaseLifeState,
  group: ForceCommitGroupId,
  pool: BaseLifeGarrisonState
): BaseLifeState {
  switch (group) {
    case 'local':
      return { ...life, localSquad: pool };
    case 'garrison':
      return { ...life, garrison: pool };
    case 'orbital':
      return { ...life, support: pool };
    case 'patrol':
      return { ...life, patrolSquad: pool };
  }
}

export interface MoveBaseGearResult {
  ok: boolean;
  reason?:
    | 'invalid_count'
    | 'same_base'
    | 'not_owned'
    | 'missing_life'
    | 'not_enough_gear'
    | 'unreachable';
  pilot: PilotAccount;
  transfer?: BaseGearTransfer;
}

/**
 * BR-19 ITEM 4: Transfers `count` ready GEAR of `group` from `fromSectorId` to `toSectorId`.
 * Deducts immediately from source pool (reserved as moving), routes via `computeRoute`,
 * and delivers into the target base's same group pool on arrival.
 */
export function moveBaseGear(
  pilot: PilotAccount,
  fromSectorId: string,
  toSectorId: string,
  group: ForceCommitGroupId,
  count: number,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { orderedBy?: TravelOrderSource; id?: string }
): MoveBaseGearResult {
  const safeCount = Math.floor(count);
  if (!Number.isFinite(safeCount) || safeCount <= 0) {
    return { ok: false, reason: 'invalid_count', pilot };
  }
  if (!fromSectorId || !toSectorId || fromSectorId === toSectorId) {
    return { ok: false, reason: 'same_base', pilot };
  }
  const fromFaction = getSectorFaction(pilot, fromSectorId);
  const toFaction = getSectorFaction(pilot, toSectorId);
  if (
    (fromFaction !== 'allied' && fromFaction !== 'hostile') ||
    fromFaction !== toFaction
  ) {
    return { ok: false, reason: 'not_owned', pilot };
  }
  const fleetFaction: FleetFaction = fromFaction === 'allied' ? 'ally' : 'enemy';

  const fromBase = pilot.baseStates?.[fromSectorId];
  const fromLife = fromBase?.life;
  if (!fromBase || !fromLife) {
    return { ok: false, reason: 'missing_life', pilot };
  }
  const srcPool = getBaseGroupPool(fromLife, group);
  if (!srcPool || srcPool.ready < safeCount) {
    return { ok: false, reason: 'not_enough_gear', pilot };
  }

  const route = computeRoute(
    pilot,
    fleetFaction,
    fromSectorId,
    toSectorId,
    null,
    adminConfig
  );
  if (!route || route.legs.length === 0) {
    return { ok: false, reason: 'unreachable', pilot };
  }

  const today = Math.max(
    0,
    Math.floor(currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const existingTransfers = pilot.gearTransfers ?? [];
  const transferId =
    opts?.id ??
    `gt_${today}_${fromSectorId}_${toSectorId}_${group}_${existingTransfers.length + 1}`;
  const transfer: BaseGearTransfer = {
    id: transferId,
    faction: fleetFaction,
    fromSectorId,
    toSectorId,
    group,
    count: safeCount,
    locationId: fromSectorId,
    route: route.legs,
    currentLegIndex: 0,
    legStartDay: today,
    moveStartDay: today,
    etaDay: today + route.totalDays,
    orderedBy: opts?.orderedBy ?? 'commander',
  };

  const nextSrcPool: BaseLifeGarrisonState = {
    ...srcPool,
    ready: srcPool.ready - safeCount,
  };
  const nextFromLife = setBaseGroupPool(fromLife, group, nextSrcPool);
  const nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [fromSectorId]: {
        ...fromBase,
        life: nextFromLife,
      },
    },
    gearTransfers: [...existingTransfers, transfer],
  };
  return { ok: true, pilot: nextPilot, transfer };
}

function deliverGearToBase(
  pilot: PilotAccount,
  sectorId: string,
  group: ForceCommitGroupId,
  count: number
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life || count <= 0) return pilot;
  const pool = getBaseGroupPool(bs.life, group) ?? {
    ready: 0,
    damagedUntil: [],
    restUntil: [],
  };
  const nextPool: BaseLifeGarrisonState = {
    ...pool,
    ready: pool.ready + count,
  };
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: setBaseGroupPool(bs.life, group, nextPool),
      },
    },
  };
}

/**
 * Daily tick for all active base GEAR transfers (`pilot.gearTransfers`).
 * Advances legs, handles captured-base re-routing (or halts & returns GEAR to last own base),
 * and delivers arrived GEAR into the target base's same group pool.
 */
export function tickGearTransfersForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const list = pilot.gearTransfers;
  if (!Array.isArray(list) || list.length === 0) return pilot;

  const safeDay = Math.max(0, Math.floor(currentDay));
  let curPilot = pilot;
  const remaining: BaseGearTransfer[] = [];
  let changed = false;

  for (const transfer of list) {
    const ownBaseFaction: BaseFaction =
      transfer.faction === 'ally' ? 'allied' : 'hostile';
    let route = transfer.route;
    let legIdx = Math.max(0, Math.min(route.length - 1, transfer.currentLegIndex));
    let legStart = transfer.legStartDay;
    let locationId = transfer.locationId;
    let etaDay = transfer.etaDay;

    // Advance any completed legs whose destination is still owned
    while (legIdx < route.length) {
      const leg = route[legIdx];
      const legFinish = legStart + leg.days;
      if (safeDay < legFinish) break;
      if (getSectorFaction(curPilot, leg.to) !== ownBaseFaction) break;
      legStart = legFinish;
      locationId = leg.to;
      legIdx += 1;
      changed = true;
    }

    // Completed all legs -> deliver to destination
    if (legIdx >= route.length) {
      const destOwned =
        getSectorFaction(curPilot, transfer.toSectorId) === ownBaseFaction;
      const dropSector = destOwned
        ? transfer.toSectorId
        : getSectorFaction(curPilot, locationId) === ownBaseFaction
          ? locationId
          : transfer.fromSectorId;
      curPilot = deliverGearToBase(
        curPilot,
        dropSector,
        transfer.group,
        transfer.count
      );
      changed = true;
      continue;
    }

    // Check if any remaining leg destination was captured
    const remainingLegs = route.slice(legIdx);
    const hasCapturedAhead = remainingLegs.some(
      (l) => getSectorFaction(curPilot, l.to) !== ownBaseFaction
    );
    if (hasCapturedAhead) {
      changed = true;
      const curLeg = route[legIdx];
      const curToOwned = getSectorFaction(curPilot, curLeg.to) === ownBaseFaction;
      const curFromOwned =
        getSectorFaction(curPilot, curLeg.from) === ownBaseFaction;
      let rerouted = false;

      if (curToOwned) {
        const tail = computeRoute(
          curPilot,
          transfer.faction,
          curLeg.to,
          transfer.toSectorId,
          null,
          adminConfig
        );
        if (tail) {
          route = [curLeg, ...tail.legs];
          legIdx = 0;
          etaDay = legStart + curLeg.days + tail.totalDays;
          rerouted = true;
        }
      }
      if (!rerouted && curFromOwned) {
        const fresh = computeRoute(
          curPilot,
          transfer.faction,
          curLeg.from,
          transfer.toSectorId,
          null,
          adminConfig
        );
        if (fresh && fresh.legs.length > 0) {
          route = fresh.legs;
          legIdx = 0;
          legStart = safeDay;
          locationId = curLeg.from;
          etaDay = safeDay + fresh.totalDays;
          rerouted = true;
        }
      }
      if (!rerouted) {
        // Lost route -> stop & deliver GEAR to last own base
        const stopSector = curFromOwned
          ? curLeg.from
          : getSectorFaction(curPilot, locationId) === ownBaseFaction
            ? locationId
            : transfer.fromSectorId;
        curPilot = deliverGearToBase(
          curPilot,
          stopSector,
          transfer.group,
          transfer.count
        );
        continue;
      }
    }

    remaining.push({
      ...transfer,
      locationId,
      route,
      currentLegIndex: legIdx,
      legStartDay: legStart,
      etaDay,
    });
  }

  if (!changed) return pilot;
  return {
    ...curPilot,
    gearTransfers: remaining,
  };
}

// ---------------------------------------------------------------------------
// ITEM 5: Moves View for BR-21 UI
// ---------------------------------------------------------------------------

const GROUP_LABEL_VI: Record<ForceCommitGroupId, string> = {
  local: 'Tại chỗ',
  garrison: 'Đồn trú',
  orbital: 'Hỗ trợ quỹ đạo',
  patrol: 'Tuần tra',
};

const GROUP_LABEL_EN: Record<ForceCommitGroupId, string> = {
  local: 'Local',
  garrison: 'Garrison',
  orbital: 'Orbital Support',
  patrol: 'Patrol',
};

function sectorDisplayName(sectorId: string): string {
  return getMapNodeById(sectorId)?.name ?? sectorId;
}

function legKindText(kind: TravelLegKind, days: number, lang: Language): string {
  if (lang === 'en') {
    if (kind === 'gate') return `gate ${days}d`;
    if (kind === 'subgate') return `sub-gate ${days}d`;
    return `flight ${days}d`;
  }
  if (kind === 'gate') return `cổng ${days} ngày`;
  if (kind === 'subgate') return `cổng phụ ${days} ngày`;
  return `bay ${days} ngày`;
}

/**
 * Formats multi-leg travel route into human-readable chain text, e.g.:
 * "Kahlua → Orina (bay 3 ngày) ⇒ Cổng Varn (cổng 1 ngày)"
 */
export function formatRouteLegsText(
  legs: readonly TravelLeg[],
  lang: Language = 'vi'
): string {
  if (!legs || legs.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    const fromName = sectorDisplayName(leg.from);
    const toName = sectorDisplayName(leg.to);
    const arrow = leg.kind === 'flight' ? '→' : '⇒';
    const detail = legKindText(leg.kind, leg.days, lang);
    if (i === 0) {
      parts.push(`${fromName} ${arrow} ${toName} (${detail})`);
    } else if (leg.from === legs[i - 1].to) {
      parts.push(`${arrow} ${toName} (${detail})`);
    } else {
      parts.push(`→ ${fromName} ${arrow} ${toName} (${detail})`);
    }
  }
  return parts.join(' ');
}

export interface MoveViewRow {
  id: string;
  kind: 'fleet' | 'gear_transfer';
  unitLabel: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  legs: TravelLeg[];
  legsText: string;
  progressPct: number;
  daysLeft: number;
  hoursLeft: number;
  etaDay: number;
  etaDate: string;
  orderedBy: TravelOrderSource;
  orderedByLabel: string;
}

function buildMoveTiming(
  exactWorldDay: number,
  moveStartDay: number,
  etaDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi'
): {
  progressPct: number;
  daysLeft: number;
  hoursLeft: number;
  etaDate: string;
} {
  const totalDays = Math.max(1, etaDay - moveStartDay);
  const remainingExact = Math.max(0, etaDay - exactWorldDay);
  const elapsedExact = Math.max(0, totalDays - remainingExact);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((elapsedExact / totalDays) * 100))
  );
  const daysLeft = Math.floor(remainingExact);
  const hoursLeft = Math.min(23, Math.round((remainingExact - daysLeft) * 24));
  const etaDate = formatWorldDateFull(etaDay, adminConfig?.worldTime, lang);
  return { progressPct, daysLeft, hoursLeft, etaDate };
}

/**
 * BR-19 ITEM 5: Lists all allied moving units (our fleets + our base GEAR transfers)
 * for the BR-21 Hành quân screen.
 */
export function getMovesView(
  pilot: PilotAccount,
  lang: Language = 'vi',
  adminConfig?: Partial<AdminConfig> | null
): MoveViewRow[] {
  const exactWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const rows: MoveViewRow[] = [];

  for (const fleet of pilot.fleets?.ally ?? []) {
    if (fleet.status !== 'moving' || !fleet.targetId) continue;
    const legs: TravelLeg[] =
      Array.isArray(fleet.route) && fleet.route.length > 0
        ? fleet.route
        : [
            {
              from: fleet.locationId,
              to: fleet.targetId,
              kind: 'flight',
              days: Math.max(
                1,
                Math.round(
                  (fleet.etaDay ?? Math.floor(exactWorldDay) + 1) -
                    (fleet.moveStartDay ?? Math.floor(exactWorldDay))
                )
              ),
            },
          ];
    const from = legs[0].from;
    const to = fleet.targetId;
    const etaDay = fleet.etaDay ?? Math.floor(exactWorldDay) + 1;
    const moveStartDay =
      fleet.moveStartDay ??
      Math.max(0, etaDay - legs.reduce((s, l) => s + l.days, 0));
    const timing = buildMoveTiming(
      exactWorldDay,
      moveStartDay,
      etaDay,
      adminConfig,
      lang
    );
    const orderedBy: TravelOrderSource = fleet.orderedBy ?? 'commander';
    rows.push({
      id: fleet.id,
      kind: 'fleet',
      unitLabel: fleet.name,
      from,
      fromName: sectorDisplayName(from),
      to,
      toName: sectorDisplayName(to),
      legs,
      legsText: formatRouteLegsText(legs, lang),
      progressPct: timing.progressPct,
      daysLeft: timing.daysLeft,
      hoursLeft: timing.hoursLeft,
      etaDay,
      etaDate: timing.etaDate,
      orderedBy,
      orderedByLabel:
        orderedBy === 'auto'
          ? lang === 'en'
            ? 'High Command'
            : 'Bộ Tư lệnh'
          : lang === 'en'
            ? 'Commander'
            : 'Chỉ huy',
    });
  }

  for (const tr of pilot.gearTransfers ?? []) {
    if (tr.faction !== 'ally') continue;
    const timing = buildMoveTiming(
      exactWorldDay,
      tr.moveStartDay,
      tr.etaDay,
      adminConfig,
      lang
    );
    const groupLabel =
      lang === 'en' ? GROUP_LABEL_EN[tr.group] : GROUP_LABEL_VI[tr.group];
    const orderedBy: TravelOrderSource = tr.orderedBy ?? 'commander';
    rows.push({
      id: tr.id,
      kind: 'gear_transfer',
      unitLabel: `${tr.count} GEAR (${groupLabel})`,
      from: tr.fromSectorId,
      fromName: sectorDisplayName(tr.fromSectorId),
      to: tr.toSectorId,
      toName: sectorDisplayName(tr.toSectorId),
      legs: tr.route,
      legsText: formatRouteLegsText(tr.route, lang),
      progressPct: timing.progressPct,
      daysLeft: timing.daysLeft,
      hoursLeft: timing.hoursLeft,
      etaDay: tr.etaDay,
      etaDate: timing.etaDate,
      orderedBy,
      orderedByLabel:
        orderedBy === 'auto'
          ? lang === 'en'
            ? 'High Command'
            : 'Bộ Tư lệnh'
          : lang === 'en'
            ? 'Commander'
            : 'Chỉ huy',
    });
  }

  rows.sort((a, b) => a.etaDay - b.etaDay || a.id.localeCompare(b.id));
  return rows;
}
