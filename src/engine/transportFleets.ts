import { getBuildingBac } from '../data/baseBuildings';
import type {
  BaseBusyTransportFleet,
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
} from '../types/game';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeTransportConfig,
} from './baseLifeConfig';
import { getBaseMk } from './baseTypes';

export const TRAM_VAN_TAI_ID = 'tram_van_tai';
export const MEGA_TRANSPORT_HUB_ID = 'mega_transport_hub';
export const TRUNG_TAM_LOGISTICS_ID = 'trung_tam_logistics';
export const TRANSPORT_NO_CREW_REASON_VI = 'Thiếu thủy thủ';

export interface BaseTransportFleetView {
  enabled: boolean;
  totalFleets: number;
  activeFleets: number;
  busyFleets: number;
  idleFleets: number;
  uncrewedFleets: number;
  crewPerFleet: number;
  crewUsed: number;
  freeCrewPool: number;
  idleReason: string | null;
  isLogistics: boolean;
  isRelayHub: boolean;
  moduleLevel: number;
  mk: number;
}

export function getTransportBuildingLevel(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  buildingId: string
): number {
  if (!life || !Array.isArray(life.buildings)) return 0;
  let best = 0;
  for (const b of life.buildings) {
    if (!b || b.id !== buildingId) continue;
    const lv =
      typeof b.level === 'number' && Number.isFinite(b.level)
        ? Math.max(0, Math.floor(b.level))
        : 0;
    if (lv > best) best = lv;
  }
  return best;
}

export function isLogisticsBaseType(
  baseType: BaseType | undefined,
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  if (!baseType) return false;
  const tCfg = sanitizeBaseLifeTransportConfig(cfg?.transport);
  return tCfg.logisticsTypes.includes(baseType);
}

/**
 * P2-6b ITEM 4: Eligible smart-relay hub D:
 * logistics types, capital, or bases with Trạm vận tải bậc >= III (level >= 7).
 */
export function isSmartRelayHubBase(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  baseType: BaseType | undefined,
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  if (baseType === 'capital') return true;
  if (isLogisticsBaseType(baseType, cfg)) return true;
  const tramLv = getTransportBuildingLevel(life, TRAM_VAN_TAI_ID);
  if (tramLv > 0 && getBuildingBac(tramLv) >= 3) return true;
  return false;
}

/**
 * P2-6b ITEM 1: Total transport fleet slots for a base (before crew limit).
 * - Normal / logistics base:
 *     (Trạm vận tải module (L1=2, +1 per bậc) + fleetsPerMk * MK) * (isLogistics ? 2 : 1)
 *     + Mega Transport Hub bậc * hubPerBac
 *     + Trung tâm logistics (+1 at each bậc in logisticsCenterAtBac)
 * - Capital:
 *     capitalStartFleets + moduleLevel * capitalPerModuleLevel + MK * capitalPerMk
 *     + Mega Transport Hub bậc * hubPerBac
 *     + Trung tâm logistics (+1 at each bậc in logisticsCenterAtBac)
 */
export function computeBaseTransportFleetCapacity(
  life:
    | (Pick<BaseLifeState, 'buildings'> & Partial<Pick<BaseLifeState, 'mkFloor'>>)
    | null
    | undefined,
  baseType: BaseType = 'outpost',
  cfg?: Partial<BaseLifeConfig> | null
): {
  totalFleets: number;
  moduleLevel: number;
  mk: number;
  isLogistics: boolean;
} {
  const tCfg = sanitizeBaseLifeTransportConfig(cfg?.transport);
  if (!tCfg.enabled) {
    return {
      totalFleets: 0,
      moduleLevel: getTransportBuildingLevel(life, TRAM_VAN_TAI_ID),
      mk: getBaseMk(life, baseType),
      isLogistics: isLogisticsBaseType(baseType, cfg),
    };
  }

  const rawTramLevel = getTransportBuildingLevel(life, TRAM_VAN_TAI_ID);
  const mk = getBaseMk(life, baseType);
  const isLogistics = isLogisticsBaseType(baseType, cfg);

  const hubLevel = getTransportBuildingLevel(life, MEGA_TRANSPORT_HUB_ID);
  const hubBonus =
    hubLevel > 0 ? getBuildingBac(hubLevel) * tCfg.hubPerBac : 0;

  const logLevel = getTransportBuildingLevel(life, TRUNG_TAM_LOGISTICS_ID);
  const logBac = logLevel > 0 ? getBuildingBac(logLevel) : 0;
  const logBonus =
    logBac > 0
      ? tCfg.logisticsCenterAtBac.filter((reqBac) => logBac >= reqBac).length
      : 0;

  let coreFleets: number;
  let effectiveModuleLevel: number;

  if (baseType === 'capital') {
    effectiveModuleLevel = rawTramLevel;
    coreFleets =
      tCfg.capitalStartFleets +
      effectiveModuleLevel * tCfg.capitalPerModuleLevel +
      mk * tCfg.capitalPerMk;
  } else {
    // Trạm vận tải is prebuilt at L1 on every base (L1 = 2, +1 per additional bậc)
    effectiveModuleLevel = Math.max(1, rawTramLevel);
    const moduleBac = getBuildingBac(effectiveModuleLevel);
    const moduleFleets = 2 + Math.max(0, moduleBac - 1);
    const baseCore = moduleFleets + tCfg.fleetsPerMk * mk;
    coreFleets = baseCore * (isLogistics ? 2 : 1);
  }

  const totalFleets = Math.max(0, Math.floor(coreFleets + hubBonus + logBonus));
  return {
    totalFleets,
    moduleLevel: effectiveModuleLevel,
    mk,
    isLogistics,
  };
}

function computeGearCrewsForBase(
  life: Pick<BaseLifeState, 'garrison' | 'support'>,
  cfg?: Partial<BaseLifeConfig> | null
): number {
  const crewPerGear = Math.max(
    0,
    cfg?.population?.crewPerGear ?? DEFAULT_BASE_LIFE_CONFIG.population.crewPerGear
  );
  const incoming = Array.isArray(life.garrison?.incoming)
    ? life.garrison.incoming.reduce(
        (sum, e) => sum + (e && e.count > 0 ? Math.floor(e.count) : 0),
        0
      )
    : 0;
  const totalGears =
    (life.garrison
      ? Math.max(0, Math.floor(life.garrison.ready ?? 0)) +
        (Array.isArray(life.garrison.damagedUntil)
          ? life.garrison.damagedUntil.length
          : 0) +
        incoming
      : 0) +
    (life.support
      ? Math.max(0, Math.floor(life.support.ready ?? 0)) +
        (Array.isArray(life.support.damagedUntil)
          ? life.support.damagedUntil.length
          : 0)
      : 0);
  return totalGears * crewPerGear;
}

export function getActiveBusyTransportFleets(
  life: Pick<BaseLifeState, 'busyFleets'> | null | undefined,
  currentDay: number
): BaseBusyTransportFleet[] {
  if (!life || !Array.isArray(life.busyFleets) || life.busyFleets.length === 0) {
    return [];
  }
  const safeDay = Math.max(0, Math.floor(Number.isFinite(currentDay) ? currentDay : 0));
  return life.busyFleets.filter(
    (entry) =>
      entry &&
      typeof entry.orderId === 'string' &&
      entry.orderId.length > 0 &&
      typeof entry.untilDay === 'number' &&
      Number.isFinite(entry.untilDay) &&
      entry.untilDay > safeDay
  );
}

/**
 * P2-6b ITEM 1: Full view of a base's transport fleets (crewed, active, busy, idle).
 * Active fleets = min(fleets, floor(free crew / crewPerFleet)).
 */
export function getBaseTransportFleetView(
  life: Pick<
    BaseLifeState,
    'pop' | 'buildings' | 'mkFloor' | 'garrison' | 'support' | 'busyFleets'
  >,
  baseType: BaseType = 'outpost',
  cfg?: Partial<BaseLifeConfig> | null,
  currentDay = 0
): BaseTransportFleetView {
  const tCfg = sanitizeBaseLifeTransportConfig(cfg?.transport);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg?.jobs);
  const cap = computeBaseTransportFleetCapacity(life, baseType, cfg);
  const isRelayHub = isSmartRelayHubBase(life, baseType, cfg);

  if (!tCfg.enabled) {
    return {
      enabled: false,
      totalFleets: 0,
      activeFleets: 0,
      busyFleets: 0,
      idleFleets: 0,
      uncrewedFleets: 0,
      crewPerFleet: tCfg.crewPerFleet,
      crewUsed: 0,
      freeCrewPool: 0,
      idleReason: null,
      isLogistics: cap.isLogistics,
      isRelayHub,
      moduleLevel: cap.moduleLevel,
      mk: cap.mk,
    };
  }

  const rawPop =
    typeof life.pop === 'number' && Number.isFinite(life.pop)
      ? Math.max(0, Math.floor(life.pop))
      : 0;
  const gearCrews = computeGearCrewsForBase(life, cfg);
  const freeCrewPool = Math.max(
    0,
    Math.floor((rawPop * jobsCfg.workforcePct) / 100) - gearCrews
  );

  const crewable =
    tCfg.crewPerFleet <= 0
      ? cap.totalFleets
      : Math.floor(freeCrewPool / tCfg.crewPerFleet);
  const activeFleets = Math.max(0, Math.min(cap.totalFleets, crewable));
  const crewUsed = activeFleets * tCfg.crewPerFleet;
  const uncrewedFleets = Math.max(0, cap.totalFleets - activeFleets);

  const activeBusy = getActiveBusyTransportFleets(life, currentDay);
  const busyFleets = activeBusy.length;
  const idleFleets = Math.max(0, activeFleets - busyFleets);

  return {
    enabled: true,
    totalFleets: cap.totalFleets,
    activeFleets,
    busyFleets,
    idleFleets,
    uncrewedFleets,
    crewPerFleet: tCfg.crewPerFleet,
    crewUsed,
    freeCrewPool,
    idleReason: uncrewedFleets > 0 ? TRANSPORT_NO_CREW_REASON_VI : null,
    isLogistics: cap.isLogistics,
    isRelayHub,
    moduleLevel: cap.moduleLevel,
    mk: cap.mk,
  };
}

/**
 * Helper for baseJobs workforce deduction: returns crew used by active transport fleets
 * when transport is enabled and the base has Trạm vận tải or is a capital.
 */
export function computeTransportCrewsForBaseJobs(
  life: Partial<
    Omit<
      Pick<
        BaseLifeState,
        'pop' | 'buildings' | 'mkFloor' | 'garrison' | 'support' | 'busyFleets'
      >,
      'buildings'
    > & { buildings?: readonly BaseLifeState['buildings'][number][] }
  >,
  baseType: BaseType = 'outpost',
  cfg?: Partial<BaseLifeConfig> | null
): number {
  const tCfg = sanitizeBaseLifeTransportConfig(cfg?.transport);
  if (!tCfg.enabled || tCfg.crewPerFleet <= 0) return 0;
  const buildings = Array.isArray(life.buildings) ? [...life.buildings] : [];
  const hasExplicitInfra =
    getTransportBuildingLevel({ buildings }, TRAM_VAN_TAI_ID) > 0 ||
    getTransportBuildingLevel({ buildings }, MEGA_TRANSPORT_HUB_ID) > 0 ||
    getTransportBuildingLevel({ buildings }, TRUNG_TAM_LOGISTICS_ID) > 0;
  if (!hasExplicitInfra) return 0;
  return getBaseTransportFleetView(
    {
      pop: typeof life.pop === 'number' ? life.pop : 0,
      buildings,
      mkFloor: life.mkFloor,
      garrison: life.garrison ?? { ready: 0, damagedUntil: [] },
      support: life.support ?? { ready: 0, damagedUntil: [] },
      busyFleets: life.busyFleets,
    },
    baseType,
    cfg,
    0
  ).crewUsed;
}

export function pruneExpiredBusyFleets(
  life: BaseLifeState,
  currentDay: number
): BaseLifeState {
  if (!Array.isArray(life.busyFleets) || life.busyFleets.length === 0) {
    return life;
  }
  const active = getActiveBusyTransportFleets(life, currentDay);
  if (active.length === life.busyFleets.length) {
    return life;
  }
  const next = { ...life };
  if (active.length > 0) {
    next.busyFleets = active;
  } else {
    delete next.busyFleets;
  }
  return next;
}

export function reserveBaseTransportFleets(
  life: BaseLifeState,
  orderId: string,
  count: number,
  untilDay: number,
  currentDay: number
): BaseLifeState {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount <= 0) return life;
  const safeUntil = Math.max(
    Math.floor(currentDay) + 1,
    Math.floor(untilDay)
  );
  const existing = getActiveBusyTransportFleets(life, currentDay);
  const added: BaseBusyTransportFleet[] = [];
  for (let i = 0; i < safeCount; i++) {
    added.push({ orderId, untilDay: safeUntil });
  }
  return {
    ...life,
    busyFleets: [...existing, ...added],
  };
}

export function releaseBaseTransportFleetsForOrder(
  life: BaseLifeState,
  orderId: string,
  returnUntilDay?: number
): BaseLifeState {
  if (!Array.isArray(life.busyFleets) || life.busyFleets.length === 0) {
    return life;
  }
  let changed = false;
  const nextBusy: BaseBusyTransportFleet[] = [];
  for (const entry of life.busyFleets) {
    if (entry.orderId !== orderId) {
      nextBusy.push(entry);
      continue;
    }
    changed = true;
    if (
      typeof returnUntilDay === 'number' &&
      Number.isFinite(returnUntilDay) &&
      returnUntilDay > 0
    ) {
      nextBusy.push({
        orderId: entry.orderId,
        untilDay: Math.min(entry.untilDay, Math.floor(returnUntilDay)),
      });
    }
  }
  if (!changed) return life;
  const next = { ...life };
  if (nextBusy.length > 0) {
    next.busyFleets = nextBusy;
  } else {
    delete next.busyFleets;
  }
  return next;
}
