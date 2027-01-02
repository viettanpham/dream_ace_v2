import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeState,
  BaseMission,
  BaseRuntimeState,
  BaseType,
  BaseTypesConfig,
  Fleet,
  GearBuyerKind,
  GearEscortComboConfig,
  GearMarketConfig,
  GearShipment,
  GearShipmentStatus,
  GearStockBucket,
  NationConfig,
  NationInboxItem,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
  WorldOpFaction,
} from '../types/game';
import { getBaseGarrisonNeed } from './baseEconomy';
import {
  applyShoppingMonthDiscount,
  getShoppingMonthDiscountPct,
} from './baseEvents';
import { getSecurityBand } from './baseLife';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import {
  computeBaseGearLevel,
  computeGearUnitPrice,
  getGearSaleMult,
  updateEnemyFundAndLedger,
  type ProductionNodeInput,
} from './baseProduction';
import { estimateGearMaxHp } from './baseSiege';
import { getBaseLevel } from './baseTypes';
import { getBaseGroupPool, setBaseGroupPool } from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  getBaseSpareSlotsTotal,
  getFreeSpareSlots,
  SPARE_GEAR_BUILDING_ID,
} from './gearRecovery';
import { sanitizeNationConfig } from './nationConfig';
import {
  appendNationLedger,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';
import { getCapitalSectorIdForFaction } from './fleets';
import {
  computeConvoyDailyAmbushChancePct,
  findShortestOwnPathFromNearestHub,
} from './supplyConvoys';
import {
  getBaseTransportFleetView,
  pruneExpiredBusyFleets,
  releaseBaseTransportFleetsForOrder,
  reserveBaseTransportFleets,
} from './transportFleets';

export const GEAR_MARKET_MAX_NUMBER = 999_999_999;
export const GEAR_SHIPMENT_ID_PREFIX = 'gship_' as const;
export const GEAR_SHIPMENT_MISSION_PREFIX = 'bm_gship_amb_' as const;
export const CHO_BUILDING_ID = 'cho';
export const TRAM_THUONG_MAI_BUILDING_ID = 'tram_thuong_mai';

export const DEFAULT_GEAR_ESCORT_COMBOS: readonly GearEscortComboConfig[] = [
  {
    id: 'thuong',
    nameVi: 'Thường',
    nameEn: 'Standard',
    count: 4,
    discountPct: 30,
  },
  {
    id: 'an_toan',
    nameVi: 'An toàn',
    nameEn: 'Safe',
    count: 6,
    discountPct: 25,
  },
  {
    id: 'bao_ve',
    nameVi: 'Bảo vệ',
    nameEn: 'Guard',
    count: 8,
    discountPct: 20,
  },
  {
    id: 'vip',
    nameVi: 'VIP',
    nameEn: 'VIP',
    count: 12,
    discountPct: 10,
    capitalOnly: true,
  },
];

export const DEFAULT_GEAR_MARKET_CONFIG: GearMarketConfig = {
  enabled: true,
  baseMarkupPct: 150,
  minDemandMultPct: 80,
  maxDemandMultPct: 130,
  spareReservePct: 25,
  warehouseBaseCap: 100,
  warehouseCapPerLevel: 10,
  boardVisibilityHopsNoHub: 2,
  manualPricePct: 0,
  vatPct: 10,
  escortNormalBase: 500,
  escortNormalPlusPct: 5,
  escortVssBase: 2000,
  escortVssPlusPct: 10,
  escortExtraCostPerGear: 500,
  vssTravelPerGearHop: 100,
  vssTravelPlusPct: 10,
  vssDaysPerHop: 1,
  vssRatioStart: 0.1,
  vssRatioStep: 0.1,
  vssRatioStepYears: 30,
  vssRatioMax: 1.0,
  combos: DEFAULT_GEAR_ESCORT_COMBOS.map((c) => ({ ...c })),
  ambushStrengthMin: 4,
  ambushStrengthMax: 12,
  ambushLossCargoPct: 50,
  ambushMissionDays: 2,
  shipmentDaysPerHop: 2,
};

export const VSS_ELITE_PRESET_SIZES: readonly number[] = [
  4, 6, 8, 12, 16, 24, 36,
];

const WAREHOUSE_X2_TYPES = new Set<string>([
  'shipyard',
  'can_cu',
  'fortress',
  'warehouse',
  'logistics',
  'logistics_hub',
  'transit_station',
  'hangar',
]);

const VALID_SHIPMENT_STATUSES = new Set<GearShipmentStatus>([
  'waiting_transport',
  'waiting_vss',
  'in_transit',
  'ambushed',
  'arrived',
  'lost',
]);

function clampInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = GEAR_MARKET_MAX_NUMBER
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function clampFloat(
  raw: unknown,
  fallback: number,
  min = 0,
  max = GEAR_MARKET_MAX_NUMBER
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

export function cloneGearMarketConfig(
  cfg: GearMarketConfig = DEFAULT_GEAR_MARKET_CONFIG
): GearMarketConfig {
  return {
    ...cfg,
    combos: cfg.combos.map((c) => ({ ...c })),
  };
}

export function sanitizeGearMarketConfig(
  raw?: Partial<GearMarketConfig> | null
): GearMarketConfig {
  const def = DEFAULT_GEAR_MARKET_CONFIG;
  if (!raw || typeof raw !== 'object') return cloneGearMarketConfig(def);
  const rawCombos = Array.isArray(raw.combos) && raw.combos.length > 0
    ? raw.combos
    : def.combos;
  const combos: GearEscortComboConfig[] = rawCombos
    .filter((c): c is GearEscortComboConfig => Boolean(c && typeof c === 'object'))
    .map((c, idx) => {
      const fb = def.combos[idx] ?? def.combos[0];
      return {
        id:
          typeof c.id === 'string' && c.id.trim().length > 0
            ? c.id.trim()
            : `combo_${idx + 1}`,
        nameVi:
          typeof c.nameVi === 'string' && c.nameVi.trim().length > 0
            ? c.nameVi.trim()
            : fb.nameVi,
        nameEn:
          typeof c.nameEn === 'string' && c.nameEn.trim().length > 0
            ? c.nameEn.trim()
            : fb.nameEn,
        count: clampInt(c.count, fb.count, 1, GEAR_MARKET_MAX_NUMBER),
        discountPct: clampFloat(c.discountPct, fb.discountPct, 0, 100),
        ...(c.capitalOnly ? { capitalOnly: true } : {}),
      };
    });

  const minDemand = clampInt(raw.minDemandMultPct, def.minDemandMultPct, 1, 1000);
  const maxDemand = Math.max(
    minDemand,
    clampInt(raw.maxDemandMultPct, def.maxDemandMultPct, minDemand, 1000)
  );
  const ambMin = clampInt(raw.ambushStrengthMin, def.ambushStrengthMin, 1);
  const ambMax = Math.max(
    ambMin,
    clampInt(raw.ambushStrengthMax, def.ambushStrengthMax, ambMin)
  );

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    baseMarkupPct: clampInt(raw.baseMarkupPct, def.baseMarkupPct, 1),
    minDemandMultPct: minDemand,
    maxDemandMultPct: maxDemand,
    spareReservePct: clampInt(raw.spareReservePct, def.spareReservePct, 0, 100),
    warehouseBaseCap: clampInt(raw.warehouseBaseCap, def.warehouseBaseCap, 1),
    warehouseCapPerLevel: clampInt(raw.warehouseCapPerLevel, def.warehouseCapPerLevel, 0),
    boardVisibilityHopsNoHub: clampInt(
      raw.boardVisibilityHopsNoHub,
      def.boardVisibilityHopsNoHub,
      0
    ),
    manualPricePct: clampInt(raw.manualPricePct, def.manualPricePct, 0),
    vatPct: clampFloat(raw.vatPct, def.vatPct, 0, 100),
    escortNormalBase: clampInt(raw.escortNormalBase, def.escortNormalBase, 0),
    escortNormalPlusPct: clampFloat(
      raw.escortNormalPlusPct,
      def.escortNormalPlusPct,
      0,
      100
    ),
    escortVssBase: clampInt(raw.escortVssBase, def.escortVssBase, 0),
    escortVssPlusPct: clampFloat(raw.escortVssPlusPct, def.escortVssPlusPct, 0, 100),
    escortExtraCostPerGear: clampInt(
      raw.escortExtraCostPerGear,
      def.escortExtraCostPerGear,
      0
    ),
    vssTravelPerGearHop: clampInt(
      raw.vssTravelPerGearHop,
      def.vssTravelPerGearHop,
      0
    ),
    vssTravelPlusPct: clampFloat(raw.vssTravelPlusPct, def.vssTravelPlusPct, 0, 100),
    vssDaysPerHop: clampInt(raw.vssDaysPerHop, def.vssDaysPerHop, 1),
    vssRatioStart: clampFloat(raw.vssRatioStart, def.vssRatioStart, 0, 10),
    vssRatioStep: clampFloat(raw.vssRatioStep, def.vssRatioStep, 0, 10),
    vssRatioStepYears: clampInt(raw.vssRatioStepYears, def.vssRatioStepYears, 1),
    vssRatioMax: clampFloat(raw.vssRatioMax, def.vssRatioMax, 0.01, 10),
    combos: combos.length > 0 ? combos : def.combos.map((c) => ({ ...c })),
    ambushStrengthMin: ambMin,
    ambushStrengthMax: ambMax,
    ambushLossCargoPct: clampInt(
      raw.ambushLossCargoPct,
      def.ambushLossCargoPct,
      0,
      100
    ),
    ambushMissionDays: clampInt(raw.ambushMissionDays, def.ambushMissionDays, 1),
    shipmentDaysPerHop: clampInt(raw.shipmentDaysPerHop, def.shipmentDaysPerHop, 1),
  };
}

export function sanitizeGearStockBuckets(
  raw: unknown
): GearStockBucket[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const byLevel = new Map<number, number>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const b = item as Partial<GearStockBucket>;
    const level =
      typeof b.level === 'number' && Number.isFinite(b.level)
        ? Math.max(1, Math.floor(b.level))
        : 0;
    const count =
      typeof b.count === 'number' && Number.isFinite(b.count)
        ? Math.max(0, Math.floor(b.count))
        : 0;
    if (level <= 0 || count <= 0) continue;
    byLevel.set(level, (byLevel.get(level) ?? 0) + count);
  }
  return Array.from(byLevel.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, count]) => ({ level, count }));
}

export function sanitizePilotGearShipments(
  raw: unknown
): GearShipment[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: GearShipment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<GearShipment>;
    if (typeof s.id !== 'string' || !s.id.trim()) continue;
    if (s.faction !== 'allied' && s.faction !== 'hostile') continue;
    if (typeof s.fromSectorId !== 'string' || typeof s.toSectorId !== 'string') {
      continue;
    }
    const status: GearShipmentStatus =
      s.status && VALID_SHIPMENT_STATUSES.has(s.status)
        ? s.status
        : 'in_transit';
    const path = Array.isArray(s.path)
      ? s.path.filter((p): p is string => typeof p === 'string' && p.length > 0)
      : [s.fromSectorId, s.toSectorId];
    const buyerKind: GearBuyerKind =
      s.buyerKind === 'chi_huy' || s.buyerKind === 'nation'
        ? s.buyerKind
        : 'base';
    out.push({
      id: s.id.trim(),
      faction: s.faction,
      buyerKind,
      fromSectorId: s.fromSectorId,
      toSectorId: s.toSectorId,
      gearLevel: clampInt(s.gearLevel, 1, 1),
      cargo: clampInt(s.cargo, 0, 0),
      cargoInitial: clampInt(s.cargoInitial, clampInt(s.cargo, 1, 1), 1),
      unitPriceCr: clampInt(s.unitPriceCr, 0, 0),
      totalPaidCr: clampInt(s.totalPaidCr, 0, 0),
      path: path.length > 0 ? path : [s.fromSectorId, s.toSectorId],
      currentStepIndex: clampInt(s.currentStepIndex, 0, 0),
      startDay: clampInt(s.startDay, 0, 0),
      departDay: clampInt(s.departDay, clampInt(s.startDay, 0, 0), 0),
      arrivalDay: clampInt(s.arrivalDay, 1, 0),
      totalDays: clampInt(s.totalDays, 1, 0),
      escortName:
        typeof s.escortName === 'string' && s.escortName.trim()
          ? s.escortName.trim()
          : 'Đoàn hộ tống',
      ...(typeof s.escortComboId === 'string' && s.escortComboId
        ? { escortComboId: s.escortComboId }
        : {}),
      escortSellerPatrolUsed: clampInt(s.escortSellerPatrolUsed, 0, 0),
      escortHiredCount: clampInt(s.escortHiredCount, 0, 0),
      escortTotalCount: clampInt(s.escortTotalCount, 0, 0),
      escortRemaining: clampInt(s.escortRemaining, 0, 0),
      ...(typeof s.vssFleetId === 'string' && s.vssFleetId
        ? { vssFleetId: s.vssFleetId }
        : {}),
      ...(typeof s.vssGearCount === 'number' && s.vssGearCount > 0
        ? { vssGearCount: Math.floor(s.vssGearCount) }
        : {}),
      ...(typeof s.vssStagingArrivalDay === 'number' &&
      Number.isFinite(s.vssStagingArrivalDay)
        ? { vssStagingArrivalDay: Math.floor(s.vssStagingArrivalDay) }
        : {}),
      ...(typeof s.transportOrderId === 'string' && s.transportOrderId
        ? { transportOrderId: s.transportOrderId }
        : {}),
      status,
      ...(typeof s.ambushStrength === 'number' && Number.isFinite(s.ambushStrength)
        ? { ambushStrength: Math.max(1, Math.floor(s.ambushStrength)) }
        : {}),
      ...(typeof s.ambushMissionId === 'string' && s.ambushMissionId
        ? { ambushMissionId: s.ambushMissionId }
        : {}),
      ...(typeof s.ambushBaseId === 'string' && s.ambushBaseId
        ? { ambushBaseId: s.ambushBaseId }
        : {}),
      ...(typeof s.ambushExpiresDay === 'number' && Number.isFinite(s.ambushExpiresDay)
        ? { ambushExpiresDay: Math.floor(s.ambushExpiresDay) }
        : {}),
      ...(typeof s.lastTickDay === 'number' && Number.isFinite(s.lastTickDay)
        ? { lastTickDay: Math.floor(s.lastTickDay) }
        : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

// ---------------------------------------------------------------------------
// PART A — Warehouse capacity, spare dock migration, stock helpers
// ---------------------------------------------------------------------------

export function getGearWarehouseTypeMult(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined
): number {
  const bt = (sector?.baseType ?? 'outpost') as string;
  const variant = (sector?.baseTypeVariant ?? '') as string;
  if (bt === 'capital' || variant === 'capital') return 100;
  if (WAREHOUSE_X2_TYPES.has(bt) || WAREHOUSE_X2_TYPES.has(variant)) return 2;
  return 1;
}

export function getGearWarehouseDockLevel(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): number {
  const buildings = life?.buildings ?? [];
  const dock = buildings.find(
    (b) =>
      b &&
      b.id === SPARE_GEAR_BUILDING_ID &&
      b.level > 0 &&
      (b.doneDay === null || b.doneDay === undefined)
  );
  if (dock && dock.level > 0) return Math.floor(dock.level);
  return 1;
}

/**
 * Capacity = (100 + 10 x (level - 1)) x type multiplier
 * (x2 shipyard, can_cu, fortress, warehouse, logistics, hangar; x100 capital).
 */
export function computeGearWarehouseCapacity(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  rawCfg?: Partial<GearMarketConfig> | null
): number {
  const cfg = sanitizeGearMarketConfig(rawCfg);
  const level = Math.max(1, getGearWarehouseDockLevel(life));
  const mult = getGearWarehouseTypeMult(sector);
  return Math.max(
    1,
    Math.round(
      (cfg.warehouseBaseCap + cfg.warehouseCapPerLevel * (level - 1)) * mult
    )
  );
}

export function getGearStockTotal(
  stock: readonly GearStockBucket[] | undefined | null
): number {
  if (!Array.isArray(stock) || stock.length === 0) return 0;
  let total = 0;
  for (const b of stock) {
    if (b && b.count > 0) total += Math.floor(b.count);
  }
  return total;
}

export function mergeGearStockBuckets(
  existing: readonly GearStockBucket[] | undefined | null,
  added: readonly GearStockBucket[]
): GearStockBucket[] {
  const map = new Map<number, number>();
  for (const b of existing ?? []) {
    if (b && b.level > 0 && b.count > 0) {
      const lv = Math.floor(b.level);
      map.set(lv, (map.get(lv) ?? 0) + Math.floor(b.count));
    }
  }
  for (const b of added) {
    if (b && b.level > 0 && b.count > 0) {
      const lv = Math.floor(b.level);
      map.set(lv, (map.get(lv) ?? 0) + Math.floor(b.count));
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, count]) => ({ level, count }));
}

export function deductGearFromStock(
  stock: readonly GearStockBucket[] | undefined | null,
  level: number,
  count: number
): { nextStock: GearStockBucket[]; taken: number } {
  const want = Math.max(0, Math.floor(count));
  const targetLv = Math.max(1, Math.floor(level));
  if (want <= 0 || !Array.isArray(stock) || stock.length === 0) {
    return { nextStock: sanitizeGearStockBuckets(stock) ?? [], taken: 0 };
  }
  let taken = 0;
  const next: GearStockBucket[] = [];
  for (const b of stock) {
    if (!b || b.count <= 0) continue;
    if (Math.floor(b.level) === targetLv && taken < want) {
      const take = Math.min(Math.floor(b.count), want - taken);
      taken += take;
      const rem = Math.floor(b.count) - take;
      if (rem > 0) next.push({ level: targetLv, count: rem });
    } else {
      next.push({ level: Math.floor(b.level), count: Math.floor(b.count) });
    }
  }
  next.sort((a, b) => a.level - b.level);
  return { nextStock: next, taken };
}

/**
 * Migrates spare dock (`ben_gear_du_phong`) stock into `life.gearStock` once if absent.
 */
export function migrateSpareDockToGearStock(
  life: BaseLifeState,
  sector: ProductionNodeInput,
  pilot?: PilotAccount | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  rawGearMarketCfg?: Partial<GearMarketConfig> | null
): BaseLifeState {
  if (Array.isArray(life.gearStock)) return life;
  const baseLifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const { freeSlots } = getFreeSpareSlots(
    sector,
    life,
    life.lastUpdateDay ?? 0,
    baseLifeCfg,
    baseTypesCfg
  );
  if (freeSlots <= 0) {
    return { ...life, gearStock: [] };
  }
  const cap = computeGearWarehouseCapacity(sector, life, rawGearMarketCfg);
  const level = pilot
    ? computeBaseGearLevel(pilot, sector, life, baseLifeCfg, baseTypesCfg).gearLevel
    : Math.max(1, getBaseLevel(life));
  return {
    ...life,
    gearStock: [{ level, count: Math.min(freeSlots, cap) }],
  };
}

export function hasCompletedBuilding(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  buildingId: string
): boolean {
  return Boolean(
    (life?.buildings ?? []).some(
      (b) =>
        b &&
        b.id === buildingId &&
        b.level > 0 &&
        (b.doneDay === null || b.doneDay === undefined)
    )
  );
}

export function getBaseGarrisonTotalWithInFlight(
  pilot: PilotAccount,
  sectorId: string,
  life: BaseLifeState
): number {
  const g = getBaseGroupPool(life, 'garrison');
  const poolTotal =
    Math.max(0, Math.floor(g.ready)) +
    (Array.isArray(g.damagedUntil) ? g.damagedUntil.length : 0);
  let incoming = 0;
  for (const tr of pilot.gearTransfers ?? []) {
    if (tr.toSectorId === sectorId && tr.group === 'garrison' && tr.count > 0) {
      incoming += Math.floor(tr.count);
    }
  }
  for (const sh of pilot.gearShipments ?? []) {
    if (
      sh.toSectorId === sectorId &&
      sh.cargo > 0 &&
      (sh.status === 'waiting_transport' ||
        sh.status === 'waiting_vss' ||
        sh.status === 'in_transit' ||
        sh.status === 'ambushed')
    ) {
      incoming += Math.floor(sh.cargo);
    }
  }
  return poolTotal + incoming;
}

export function getBaseGarrisonGap(
  pilot: PilotAccount,
  sectorId: string,
  baseType: BaseType,
  life: BaseLifeState,
  baseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(baseLifeCfg);
  const need = getBaseGarrisonNeed(life, baseType, cfg);
  const cur = getBaseGarrisonTotalWithInFlight(pilot, sectorId, life);
  return Math.max(0, need - cur);
}

/**
 * Spare reserve target kept in Kho GEAR before offering surplus for sale.
 */
export function computeBaseSpareReserveTarget(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'>,
  life: BaseLifeState,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  rawGearMarketCfg?: Partial<GearMarketConfig> | null
): number {
  const baseLifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const cfg = sanitizeGearMarketConfig(rawGearMarketCfg);
  const dockSlots = getBaseSpareSlotsTotal(sector, life, baseLifeCfg, baseTypesCfg);
  if (dockSlots > 0) return dockSlots;
  const need = getBaseGarrisonNeed(life, sector.baseType, baseLifeCfg);
  return Math.max(0, Math.floor((need * cfg.spareReservePct) / 100));
}

export interface GearStockPartitionBucket {
  level: number;
  total: number;
  reserved: number;
  forSale: number;
}

export interface BaseGearWarehouseStatus {
  sectorId: string;
  used: number;
  capacity: number;
  reserveTarget: number;
  reservedTotal: number;
  offeredTotal: number;
  canSell: boolean;
  autoTrade: boolean;
  buckets: GearStockPartitionBucket[];
}

/**
 * Partitions a base's Kho GEAR into:
 * - highest-level buckets -> `reserved` (Dự phòng giữ lại) up to `reserveTarget`
 * - remaining buckets -> `forSale` (Đem bán) if base has Chợ (or surplus).
 */
export function getBaseGearWarehouseStatus(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): BaseGearWarehouseStatus {
  const node = getMapNodeById(sectorId);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  if (!node || !bs || !life) {
    return {
      sectorId,
      used: 0,
      capacity: 100,
      reserveTarget: 0,
      reservedTotal: 0,
      offeredTotal: 0,
      canSell: false,
      autoTrade: true,
      buckets: [],
    };
  }
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const migratedLife = migrateSpareDockToGearStock(
    life,
    node,
    pilot,
    baseLifeCfg,
    adminConfig?.baseTypes,
    gmCfg
  );
  const stock = sanitizeGearStockBuckets(migratedLife.gearStock) ?? [];
  const used = getGearStockTotal(stock);
  const capacity = computeGearWarehouseCapacity(node, migratedLife, gmCfg);
  const reserveTarget = computeBaseSpareReserveTarget(
    node,
    migratedLife,
    baseLifeCfg,
    adminConfig?.baseTypes,
    gmCfg
  );
  const canSell = hasCompletedBuilding(migratedLife, CHO_BUILDING_ID);
  const autoTrade = migratedLife.gearMarketAuto !== false;

  // Allocate reserve from highest levels first so oldest/lowest surplus is offered first
  let reserveLeft = Math.min(used, reserveTarget);
  const descBuckets = [...stock].sort((a, b) => b.level - a.level);
  const partitioned: GearStockPartitionBucket[] = [];
  for (const b of descBuckets) {
    const resHere = Math.min(b.count, reserveLeft);
    reserveLeft -= resHere;
    const forSaleHere = Math.max(0, b.count - resHere);
    partitioned.push({
      level: b.level,
      total: b.count,
      reserved: resHere,
      forSale: forSaleHere,
    });
  }
  partitioned.sort((a, b) => a.level - b.level);

  let reservedTotal = 0;
  let offeredTotal = 0;
  for (const b of partitioned) {
    reservedTotal += b.reserved;
    offeredTotal += b.forSale;
  }

  return {
    sectorId,
    used,
    capacity,
    reserveTarget,
    reservedTotal,
    offeredTotal,
    canSell,
    autoTrade,
    buckets: partitioned,
  };
}

// ---------------------------------------------------------------------------
// PART A — Pricing, overrides, purchase tax, and board visibility
// ---------------------------------------------------------------------------

export function getFactionMarketStockAndGap(
  pilot: PilotAccount,
  faction: WorldOpFaction,
  adminConfig?: Partial<AdminConfig> | null
): { totalStock: number; totalOffered: number; totalGap: number; gapBases: Array<{ sectorId: string; gap: number }> } {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  let totalStock = 0;
  let totalOffered = 0;
  let totalGap = 0;
  const gapBases: Array<{ sectorId: string; gap: number }> = [];

  for (const node of getMapNodes()) {
    const bs = pilot.baseStates?.[node.id];
    if (!bs || !bs.life || bs.faction !== faction || bs.status !== 'operational') {
      continue;
    }
    const wh = getBaseGearWarehouseStatus(pilot, node.id, adminConfig);
    totalStock += wh.used;
    if (wh.canSell) {
      totalOffered += wh.offeredTotal;
    }
    const gap = getBaseGarrisonGap(pilot, node.id, node.baseType, bs.life, baseLifeCfg);
    if (gap > 0) {
      totalGap += gap;
      gapBases.push({ sectorId: node.id, gap });
    }
  }
  return { totalStock, totalOffered, totalGap, gapBases };
}

export type GearPriceOverrideLayer = 'auto' | 'admin' | 'council' | 'base';

export interface GearMarketPriceInfo {
  gearLevel: number;
  prodCostCr: number;
  standardUnitPriceCr: number;
  demandMult: number;
  saleMult: number;
  autoUnitPriceCr: number;
  unitPriceCr: number;
  overrideLayer: GearPriceOverrideLayer;
  overridePct: number | null;
  deltaVsStandardPct: number;
}

/**
 * Unit price = production cost x 150% x clamp(1.3 - 0.5 x stock/(gap+stock), 0.8, 1.3) x getGearSaleMult
 * Manual % price override (base government > council > Admin) overrides until reset.
 */
export function computeGearMarketUnitPrice(
  pilot: PilotAccount,
  sectorId: string,
  gearLevel: number,
  adminConfig?: Partial<AdminConfig> | null,
  overrides?: { stockOverride?: number; gapOverride?: number }
): GearMarketPriceInfo {
  const node = getMapNodeById(sectorId) ?? getMapNodes()[0];
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const faction: WorldOpFaction =
    bs?.faction === 'hostile' ? 'hostile' : 'allied';
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);

  const safeLv = Math.max(1, Math.floor(gearLevel));
  const hp = estimateGearMaxHp(safeLv);
  const prodCostCr = computeGearUnitPrice(
    { level: safeLv, hp, shield: 0 },
    baseLifeCfg.production
  ).cr;
  const saleMult = node
    ? getGearSaleMult(
        life?.effectRows ? { ...node, effectRows: life.effectRows } : node
      )
    : 1;

  const stats =
    overrides?.stockOverride !== undefined && overrides?.gapOverride !== undefined
      ? {
          totalStock: Math.max(0, overrides.stockOverride),
          totalGap: Math.max(0, overrides.gapOverride),
        }
      : getFactionMarketStockAndGap(pilot, faction, adminConfig);

  const denom = stats.totalGap + stats.totalStock;
  const rawDemand =
    denom > 0 ? 1.3 - 0.5 * (stats.totalStock / denom) : 1.0;
  const demandMult = clampFloat(
    rawDemand,
    1.0,
    gmCfg.minDemandMultPct / 100,
    gmCfg.maxDemandMultPct / 100
  );

  const standardUnitPriceCr = Math.max(
    1,
    Math.round(prodCostCr * (gmCfg.baseMarkupPct / 100) * saleMult)
  );
  const autoUnitPriceCr = Math.max(
    1,
    Math.round(prodCostCr * (gmCfg.baseMarkupPct / 100) * demandMult * saleMult)
  );

  // Manual % price override precedence: base government > council > Admin
  const baseManual =
    typeof life?.gearPriceOverridePct === 'number' &&
    Number.isFinite(life.gearPriceOverridePct) &&
    life.gearPriceOverridePct > 0
      ? life.gearPriceOverridePct
      : 0;
  const councilManualRaw =
    faction === 'allied'
      ? pilot.nationGearPriceOverridePct
      : pilot.enemyNationGearPriceOverridePct;
  const councilManual =
    typeof councilManualRaw === 'number' &&
    Number.isFinite(councilManualRaw) &&
    councilManualRaw > 0
      ? councilManualRaw
      : 0;
  const adminManual = gmCfg.manualPricePct > 0 ? gmCfg.manualPricePct : 0;

  let overrideLayer: GearPriceOverrideLayer = 'auto';
  let overridePct: number | null = null;
  let unitPriceCr = autoUnitPriceCr;

  if (baseManual > 0) {
    overrideLayer = 'base';
    overridePct = baseManual;
    unitPriceCr = Math.max(1, Math.round(prodCostCr * (baseManual / 100) * saleMult));
  } else if (councilManual > 0) {
    overrideLayer = 'council';
    overridePct = councilManual;
    unitPriceCr = Math.max(1, Math.round(prodCostCr * (councilManual / 100) * saleMult));
  } else if (adminManual > 0) {
    overrideLayer = 'admin';
    overridePct = adminManual;
    unitPriceCr = Math.max(1, Math.round(prodCostCr * (adminManual / 100) * saleMult));
  }

  const deltaVsStandardPct =
    standardUnitPriceCr > 0
      ? Math.round(((unitPriceCr - standardUnitPriceCr) / standardUnitPriceCr) * 100)
      : 0;

  return {
    gearLevel: safeLv,
    prodCostCr,
    standardUnitPriceCr,
    demandMult,
    saleMult,
    autoUnitPriceCr,
    unitPriceCr,
    overrideLayer,
    overridePct,
    deltaVsStandardPct,
  };
}

export interface GearPurchaseTaxBreakdown {
  grossCr: number;
  baseTaxPct: number;
  nationTaxPct: number;
  baseTaxCr: number;
  nationTaxCr: number;
  sellerNetCr: number;
}

/**
 * Purchase tax deducted OUT OF the sale price (reusing baseLife.jobs.purchaseTax + seller marketTaxPct).
 */
export function computeGearPurchaseTax(
  grossCr: number,
  sellerSector: SectorDefinition | null | undefined,
  sellerLife: BaseLifeState | null | undefined,
  adminConfig?: Partial<AdminConfig> | null
): GearPurchaseTaxBreakdown {
  const safeGross = Math.max(0, Math.round(grossCr));
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const jobsCfg = baseLifeCfg.jobs;

  let marketTaxPct = 0;
  if (sellerSector && sellerLife) {
    const mods = getBaseModifiers(
      {
        baseType: sellerSector.baseType,
        ...(sellerSector.baseTypeVariant
          ? { baseTypeVariant: sellerSector.baseTypeVariant }
          : {}),
        tier: sellerLife.tier,
        traits: sellerLife.traits,
        buildings: (sellerLife.buildings ?? [])
          .filter(
            (b) => b.level > 0 && (b.doneDay === null || b.doneDay === undefined)
          )
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
        pop: sellerLife.pop,
        garrison: sellerLife.garrison,
        support: sellerLife.support,
        effects: sellerLife.effectRows,
        mkFloor: sellerLife.mkFloor,
        capitalScaled: sellerLife.capitalScaled,
      },
      baseLifeCfg,
      adminConfig?.baseTypes
    );
    marketTaxPct = Math.max(0, mods.extra.marketTaxPct ?? 0);
  }

  const purchaseTax = jobsCfg?.purchaseTax ?? { basePct: 5, nationPct: 5 };
  const baseTaxPct = Math.max(0, purchaseTax.basePct + marketTaxPct);
  const nationTaxPct = Math.max(0, purchaseTax.nationPct);
  const baseTaxCr = Math.min(safeGross, Math.round((safeGross * baseTaxPct) / 100));
  const nationTaxCr = Math.min(
    Math.max(0, safeGross - baseTaxCr),
    Math.round((safeGross * nationTaxPct) / 100)
  );
  const sellerNetCr = Math.max(0, safeGross - baseTaxCr - nationTaxCr);

  return {
    grossCr: safeGross,
    baseTaxPct,
    nationTaxPct,
    baseTaxCr,
    nationTaxCr,
    sellerNetCr,
  };
}

function settleGearSaleRevenue(
  pilot: PilotAccount,
  sellerSectorId: string,
  grossCr: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; tax: GearPurchaseTaxBreakdown } {
  const node = getMapNodeById(sellerSectorId);
  const bs = pilot.baseStates?.[sellerSectorId];
  const life = bs?.life;
  const tax = computeGearPurchaseTax(grossCr, node, life, adminConfig);
  if (!bs || !life || grossCr <= 0) {
    return { pilot, tax };
  }
  const faction: WorldOpFaction = bs.faction === 'hostile' ? 'hostile' : 'allied';
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const safeDay = Math.max(0, Math.floor(day));
  const daysPerMonth = Math.max(1, Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30));
  const safeMonth = Math.max(1, Math.floor(safeDay / daysPerMonth) + 1);

  const sellerAdd = tax.sellerNetCr + tax.baseTaxCr;
  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sellerSectorId]: {
        ...bs,
        life: {
          ...life,
          fund: Math.max(0, Math.round(life.fund + sellerAdd)),
        },
      },
    },
  };

  if (tax.nationTaxCr > 0) {
    if (faction === 'allied') {
      nextPilot = {
        ...nextPilot,
        nationFund: Math.max(0, Math.round((nextPilot.nationFund ?? 0) + tax.nationTaxCr)),
        nationLedger: appendNationLedger(
          nextPilot.nationLedger,
          {
            day: safeDay,
            kind: 'purchase_tax',
            amount: tax.nationTaxCr,
            ...(tax.baseTaxCr > 0 ? { baseCr: tax.baseTaxCr } : {}),
            sectorId: sellerSectorId,
            count: 1,
          },
          nationCfg.ledgerSize
        ),
      };
    } else {
      nextPilot = updateEnemyFundAndLedger(
        nextPilot,
        tax.nationTaxCr,
        safeMonth,
        nationCfg,
        { income: tax.nationTaxCr }
      );
    }
  }

  return { pilot: nextPilot, tax };
}

/**
 * Production -> Kho GEAR entry point (PART A):
 * Government order:
 * 1. Fill own garrison gap
 * 2. Put remainder into `life.gearStock` (spare reserve -> rest offered)
 * 3. If kho exceeds capacity -> sell oldest surplus at current sale price (with purchase tax).
 */
export function depositProducedGearToWarehouse(
  pilot: PilotAccount,
  sectorId: string,
  gearLevel: number,
  producedCount: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  nodeOverride?: ProductionNodeInput | null
): {
  pilot: PilotAccount;
  toGarrison: number;
  storedInKho: number;
  overflowSold: number;
  overflowSoldCr: number;
} {
  const safeCount = Math.max(0, Math.floor(producedCount));
  if (safeCount <= 0) {
    return {
      pilot,
      toGarrison: 0,
      storedInKho: 0,
      overflowSold: 0,
      overflowSoldCr: 0,
    };
  }
  const node = getMapNodeById(sectorId) ?? nodeOverride ?? null;
  const bs = pilot.baseStates?.[sectorId];
  if (!node || !bs || !bs.life) {
    return {
      pilot,
      toGarrison: 0,
      storedInKho: 0,
      overflowSold: 0,
      overflowSoldCr: 0,
    };
  }
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);

  let life = migrateSpareDockToGearStock(
    bs.life,
    node,
    pilot,
    baseLifeCfg,
    adminConfig?.baseTypes,
    gmCfg
  );

  // 1. Fill own garrison gap first
  const gap = getBaseGarrisonGap(pilot, sectorId, node.baseType, life, baseLifeCfg);
  const toGarrison = Math.min(safeCount, gap);
  if (toGarrison > 0) {
    const gPool = getBaseGroupPool(life, 'garrison');
    life = setBaseGroupPool(life, 'garrison', {
      ...gPool,
      ready: Math.max(0, Math.floor(gPool.ready)) + toGarrison,
    });
  }

  const remaining = safeCount - toGarrison;
  let storedInKho = 0;
  let overflowSold = 0;
  let overflowSoldCr = 0;

  // 2. Add remaining to Kho GEAR
  let nextStock = mergeGearStockBuckets(
    life.gearStock,
    remaining > 0 ? [{ level: Math.max(1, Math.floor(gearLevel)), count: remaining }] : []
  );

  // 3. Full -> sell oldest surplus (lowest level first) at current sale price
  const cap = computeGearWarehouseCapacity(node, life, gmCfg);
  const totalNow = getGearStockTotal(nextStock);
  const soldBuckets: GearStockBucket[] = [];
  if (totalNow > cap) {
    let excess = totalNow - cap;
    const trimmed: GearStockBucket[] = [];
    for (const b of nextStock) {
      if (excess <= 0) {
        trimmed.push(b);
        continue;
      }
      const sellHere = Math.min(b.count, excess);
      excess -= sellHere;
      overflowSold += sellHere;
      soldBuckets.push({ level: b.level, count: sellHere });
      const keep = b.count - sellHere;
      if (keep > 0) trimmed.push({ level: b.level, count: keep });
    }
    nextStock = trimmed;
  }

  storedInKho = Math.max(0, remaining - overflowSold);
  life = { ...life, gearStock: nextStock };

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: { ...bs, life },
    },
  };

  // Settle overflow sales
  for (const sb of soldBuckets) {
    const priceInfo = computeGearMarketUnitPrice(
      nextPilot,
      sectorId,
      sb.level,
      adminConfig
    );
    const gross = priceInfo.unitPriceCr * sb.count;
    overflowSoldCr += gross;
    const settled = settleGearSaleRevenue(
      nextPilot,
      sectorId,
      gross,
      day,
      adminConfig
    );
    nextPilot = settled.pilot;
  }

  return {
    pilot: nextPilot,
    toGarrison,
    storedInKho,
    overflowSold,
    overflowSoldCr,
  };
}

/**
 * Checks whether a faction has a Trade Centre (operational capital OR any operational
 * own base with building `tram_thuong_mai` or baseType `trade_station`).
 */
export function factionHasGearTradeCentre(
  pilot: PilotAccount,
  faction: WorldOpFaction
): boolean {
  for (const node of getMapNodes()) {
    const bs = pilot.baseStates?.[node.id];
    if (!bs || bs.faction !== faction || bs.status !== 'operational') continue;
    if (node.baseType === 'capital' || node.baseType === 'trade_station') {
      return true;
    }
    if (hasCompletedBuilding(bs.life, TRAM_THUONG_MAI_BUILDING_ID)) {
      return true;
    }
  }
  return false;
}

export function computeGraphHopsBetween(
  fromId: string,
  toId: string,
  allowedFaction?: WorldOpFaction,
  pilot?: PilotAccount
): { hops: number; path: string[] } | null {
  if (fromId === toId) return { hops: 0, path: [fromId] };
  const visited = new Set<string>([fromId]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromId];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const nb of neighbours(cur)) {
      if (visited.has(nb)) continue;
      if (allowedFaction && pilot) {
        const f = getSectorFaction(pilot, nb);
        if (f !== allowedFaction) continue;
      }
      visited.add(nb);
      parent.set(nb, cur);
      if (nb === toId) {
        const path: string[] = [toId];
        let step: string | undefined = toId;
        while (step && step !== fromId) {
          step = parent.get(step);
          if (step) path.push(step);
        }
        path.reverse();
        return { hops: path.length - 1, path };
      }
      queue.push(nb);
    }
  }
  return null;
}

export interface GearBoardListing {
  sectorId: string;
  faction: WorldOpFaction;
  level: number;
  offeredCount: number;
  unitPriceCr: number;
  standardUnitPriceCr: number;
  prodCostCr: number;
  overrideLayer: GearPriceOverrideLayer;
  hopsFromViewer: number | null;
}

/**
 * Lists own-faction GEAR offers visible on the trade board:
 * - Only operational bases of `faction` with completed `cho` building sell.
 * - Trade centre (capital or `tram_thuong_mai`) lists EVERY own kho;
 *   without it, a government at `viewerSectorId` sees only own bases within 2 hops.
 * - Never exposes opposing faction bases (no cross-faction trade).
 */
export function getGearTradeBoard(
  pilot: PilotAccount,
  faction: WorldOpFaction,
  adminConfig?: Partial<AdminConfig> | null,
  viewerSectorId?: string | null
): {
  hasTradeCentre: boolean;
  listings: GearBoardListing[];
} {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const hasHub = factionHasGearTradeCentre(pilot, faction);
  const listings: GearBoardListing[] = [];

  for (const node of getMapNodes()) {
    const bs = pilot.baseStates?.[node.id];
    if (!bs || !bs.life || bs.faction !== faction || bs.status !== 'operational') {
      continue;
    }
    const wh = getBaseGearWarehouseStatus(pilot, node.id, adminConfig);
    if (!wh.canSell || wh.offeredTotal <= 0) continue;

    let hopsFromViewer: number | null = null;
    if (viewerSectorId) {
      const hopInfo = computeGraphHopsBetween(viewerSectorId, node.id);
      hopsFromViewer = hopInfo ? hopInfo.hops : null;
      if (!hasHub) {
        if (
          hopsFromViewer === null ||
          hopsFromViewer > gmCfg.boardVisibilityHopsNoHub
        ) {
          continue;
        }
      }
    }

    for (const b of wh.buckets) {
      if (b.forSale <= 0) continue;
      const priceInfo = computeGearMarketUnitPrice(
        pilot,
        node.id,
        b.level,
        adminConfig
      );
      listings.push({
        sectorId: node.id,
        faction,
        level: b.level,
        offeredCount: b.forSale,
        unitPriceCr: priceInfo.unitPriceCr,
        standardUnitPriceCr: priceInfo.standardUnitPriceCr,
        prodCostCr: priceInfo.prodCostCr,
        overrideLayer: priceInfo.overrideLayer,
        hopsFromViewer,
      });
    }
  }

  listings.sort(
    (a, b) =>
      a.unitPriceCr - b.unitPriceCr ||
      (a.hopsFromViewer ?? 999) - (b.hopsFromViewer ?? 999) ||
      b.level - a.level ||
      a.sectorId.localeCompare(b.sectorId)
  );

  return { hasTradeCentre: hasHub, listings };
}

// ---------------------------------------------------------------------------
// PART B — Escort pricing, VSS elite fleets, invoice quote, shipments & ambush
// ---------------------------------------------------------------------------

/**
 * rent(n) = base * n * (100 + n * plus) / 100
 */
export function computeEscortRentRaw(
  n: number,
  baseCost: number,
  plusPctPerGear: number
): number {
  const safeN = Math.max(0, Math.floor(n));
  if (safeN <= 0) return 0;
  return Math.round((baseCost * safeN * (100 + safeN * plusPctPerGear)) / 100);
}

export function computeComboEscortCost(
  combo: GearEscortComboConfig,
  rawCfg?: Partial<GearMarketConfig> | null
): number {
  const cfg = sanitizeGearMarketConfig(rawCfg);
  const raw = computeEscortRentRaw(
    combo.count,
    cfg.escortNormalBase,
    cfg.escortNormalPlusPct
  );
  return Math.max(0, Math.round((raw * (100 - combo.discountPct)) / 100));
}

/**
 * World-year scaling ratio for VSS elite fleet escort hire:
 * starts at 0.1, +0.1 every 30 world years, max 1.0.
 */
export function computeVssEscortRatio(
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const cfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const daysPerMonth = Math.max(1, Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30));
  const daysPerYear = Math.max(1, daysPerMonth * 12);
  const elapsedYears = Math.max(0, Math.floor(Math.max(0, worldDay) / daysPerYear));
  const steps = Math.floor(elapsedYears / Math.max(1, cfg.vssRatioStepYears));
  const raw = cfg.vssRatioStart + steps * cfg.vssRatioStep;
  return Math.min(cfg.vssRatioMax, Math.max(0, Math.round(raw * 1000) / 1000));
}

export function getAllowedVssHireSizes(readyGear: number): number[] {
  const safeReady = Math.max(0, Math.floor(readyGear));
  if (safeReady <= 0) return [];
  const sizes: number[] = [];
  for (const preset of VSS_ELITE_PRESET_SIZES) {
    if (preset > safeReady) continue;
    const leftover = safeReady - preset;
    if (leftover === 0 || leftover >= 4) {
      sizes.push(preset);
    }
  }
  if (!sizes.includes(safeReady)) {
    sizes.push(safeReady); // "full"
  }
  return sizes;
}

export function getEligibleVssEscortFleets(
  pilot: PilotAccount,
  sellerSectorId: string,
  faction: WorldOpFaction
): Array<{
  fleet: Fleet;
  atSeller: boolean;
  hopsToSeller: number;
  allowedSizes: number[];
}> {
  const fleetList =
    faction === 'allied' ? pilot.fleets?.ally ?? [] : pilot.fleets?.enemy ?? [];
  const capitalId = getCapitalSectorIdForFaction(
    pilot,
    faction === 'allied' ? 'ally' : 'enemy'
  );
  const out: Array<{
    fleet: Fleet;
    atSeller: boolean;
    hopsToSeller: number;
    allowedSizes: number[];
  }> = [];

  for (const f of fleetList) {
    const isIdle =
      (f.status === 'at_base' || f.status === 'capital') &&
      f.flagshipChangeUntil === undefined;
    if (!isIdle) continue;
    const ready = Math.max(0, Math.floor(f.pool?.ready ?? 0));
    if (ready <= 0) continue;
    const atSeller = f.locationId === sellerSectorId;
    const atCapital = Boolean(capitalId && f.locationId === capitalId);
    if (!atSeller && !atCapital) continue;
    let hopsToSeller = 0;
    if (!atSeller) {
      const route = computeGraphHopsBetween(f.locationId, sellerSectorId, faction, pilot)
        ?? computeGraphHopsBetween(f.locationId, sellerSectorId);
      if (!route) continue;
      hopsToSeller = route.hops;
    }
    const allowedSizes = getAllowedVssHireSizes(ready);
    if (allowedSizes.length === 0) continue;
    out.push({ fleet: f, atSeller, hopsToSeller, allowedSizes });
  }
  return out;
}

/**
 * VSS elite escort cost:
 * rent = 2000 * n * (100 + n * 10) / 100
 * travel (when not at seller) = hops * (n * 100) * (100 + n * 10) / 100
 * final = round((rent + travel) * ratio)
 */
export function computeVssEscortCost(params: {
  n: number;
  hopsToSeller: number;
  ratio: number;
  gearMarketCfg?: Partial<GearMarketConfig> | null;
}): { rentRaw: number; travelRaw: number; finalCost: number; stagingDays: number } {
  const cfg = sanitizeGearMarketConfig(params.gearMarketCfg);
  const safeN = Math.max(0, Math.floor(params.n));
  const safeHops = Math.max(0, Math.floor(params.hopsToSeller));
  if (safeN <= 0) {
    return { rentRaw: 0, travelRaw: 0, finalCost: 0, stagingDays: 0 };
  }
  const rentRaw = computeEscortRentRaw(
    safeN,
    cfg.escortVssBase,
    cfg.escortVssPlusPct
  );
  const travelRaw =
    safeHops > 0
      ? Math.round(
          (safeHops * (safeN * cfg.vssTravelPerGearHop) * (100 + safeN * cfg.vssTravelPlusPct)) /
            100
        )
      : 0;
  const finalCost = Math.max(0, Math.round((rentRaw + travelRaw) * params.ratio));
  const stagingDays = safeHops * cfg.vssDaysPerHop;
  return { rentRaw, travelRaw, finalCost, stagingDays };
}

export interface GearPurchaseQuoteInput {
  fromSectorId: string;
  toSectorId: string;
  level: number;
  count: number;
  escortComboId?: string | null;
  extraEscorts?: number;
  vssFleetId?: string | null;
  vssGearCount?: number;
  /** Optional ratio override (e.g. deterministic tests or previews). */
  vssRatioOverride?: number;
  /** Optional seller unit price override for invoice calculator. */
  unitPriceOverrideCr?: number;
}

export interface GearPurchaseQuote {
  valid: boolean;
  reason?: string;
  faction: WorldOpFaction;
  fromSectorId: string;
  toSectorId: string;
  level: number;
  count: number;
  unitPriceCr: number;
  gearSubtotalCr: number;
  comboId: string | null;
  comboCount: number;
  comboCostCr: number;
  extraEscorts: number;
  extraEscortCostCr: number;
  escortSellerPatrolAvailable: number;
  escortSellerPatrolUsed: number;
  escortHiredCount: number;
  vssFleetId: string | null;
  vssGearCount: number;
  vssHopsToSeller: number;
  vssRatio: number;
  vssRentRaw: number;
  vssTravelRaw: number;
  vssCostCr: number;
  vssStagingDays: number;
  totalEscortGear: number;
  preVatTotalCr: number;
  vatPct: number;
  vatCr: number;
  invoiceTotalCr: number;
  taxBreakdown: GearPurchaseTaxBreakdown;
  path: string[];
  hops: number;
  transitDays: number;
  totalEtaDays: number;
  transportFree: boolean;
}

export function quoteGearPurchase(
  pilot: PilotAccount,
  input: GearPurchaseQuoteInput,
  adminConfig?: Partial<AdminConfig> | null
): GearPurchaseQuote {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const fromNode = getMapNodeById(input.fromSectorId);
  const toNode = getMapNodeById(input.toSectorId);
  const fromBs = pilot.baseStates?.[input.fromSectorId];
  const toBs = pilot.baseStates?.[input.toSectorId];
  const faction: WorldOpFaction =
    fromBs?.faction === 'hostile' ? 'hostile' : 'allied';
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const emptyFail = (reason: string): GearPurchaseQuote => ({
    valid: false,
    reason,
    faction,
    fromSectorId: input.fromSectorId,
    toSectorId: input.toSectorId,
    level: Math.max(1, Math.floor(input.level)),
    count: Math.max(0, Math.floor(input.count)),
    unitPriceCr: 0,
    gearSubtotalCr: 0,
    comboId: null,
    comboCount: 0,
    comboCostCr: 0,
    extraEscorts: 0,
    extraEscortCostCr: 0,
    escortSellerPatrolAvailable: 0,
    escortSellerPatrolUsed: 0,
    escortHiredCount: 0,
    vssFleetId: null,
    vssGearCount: 0,
    vssHopsToSeller: 0,
    vssRatio: 0,
    vssRentRaw: 0,
    vssTravelRaw: 0,
    vssCostCr: 0,
    vssStagingDays: 0,
    totalEscortGear: 0,
    preVatTotalCr: 0,
    vatPct: gmCfg.vatPct,
    vatCr: 0,
    invoiceTotalCr: 0,
    taxBreakdown: {
      grossCr: 0,
      baseTaxPct: 0,
      nationTaxPct: 0,
      baseTaxCr: 0,
      nationTaxCr: 0,
      sellerNetCr: 0,
    },
    path: [],
    hops: 0,
    transitDays: 0,
    totalEtaDays: 0,
    transportFree: false,
  });

  if (!gmCfg.enabled) return emptyFail('disabled');
  if (!fromNode || !toNode || !fromBs?.life || !toBs?.life) {
    return emptyFail('invalid_base');
  }
  if (fromBs.faction !== toBs.faction || fromBs.faction === 'neutral') {
    return emptyFail('cross_faction');
  }
  if (fromBs.status !== 'operational' || toBs.status !== 'operational') {
    return emptyFail('base_not_operational');
  }

  const safeCount = Math.max(0, Math.floor(input.count));
  const safeLv = Math.max(1, Math.floor(input.level));
  if (safeCount <= 0) return emptyFail('invalid_count');

  const wh = getBaseGearWarehouseStatus(pilot, input.fromSectorId, adminConfig);
  if (!wh.canSell) return emptyFail('seller_no_market');
  const bucket = wh.buckets.find((b) => b.level === safeLv);
  if (!bucket || bucket.forSale < safeCount) {
    return emptyFail('insufficient_stock');
  }

  const route =
    input.fromSectorId === input.toSectorId
      ? { hops: 0, path: [input.fromSectorId] }
      : computeGraphHopsBetween(
          input.fromSectorId,
          input.toSectorId,
          faction,
          pilot
        );
  if (!route) return emptyFail('no_route');

  const priceInfo = computeGearMarketUnitPrice(
    pilot,
    input.fromSectorId,
    safeLv,
    adminConfig
  );
  const unitPriceCr =
    typeof input.unitPriceOverrideCr === 'number' &&
    Number.isFinite(input.unitPriceOverrideCr) &&
    input.unitPriceOverrideCr >= 0
      ? Math.round(input.unitPriceOverrideCr)
      : priceInfo.unitPriceCr;
  const gearSubtotalCr = unitPriceCr * safeCount;
  const taxBreakdown = computeGearPurchaseTax(
    gearSubtotalCr,
    fromNode,
    fromBs.life,
    adminConfig
  );

  // Escort combo
  let combo: GearEscortComboConfig | null = null;
  if (input.escortComboId) {
    const found = gmCfg.combos.find((c) => c.id === input.escortComboId) ?? null;
    if (found) {
      if (found.capitalOnly && fromNode.baseType !== 'capital') {
        return emptyFail('vip_capital_only');
      }
      combo = found;
    }
  }
  const comboCount = combo ? combo.count : 0;
  const comboCostCr = combo ? computeComboEscortCost(combo, gmCfg) : 0;
  const extraEscorts = Math.max(0, Math.floor(input.extraEscorts ?? 0));
  const extraEscortCostCr = extraEscorts * gmCfg.escortExtraCostPerGear;

  const normalWanted = comboCount + extraEscorts;
  const sellerPatrolReady = Math.max(
    0,
    Math.floor(getBaseGroupPool(fromBs.life, 'patrol').ready)
  );
  const escortSellerPatrolUsed = Math.min(normalWanted, sellerPatrolReady);
  const escortHiredCount = Math.max(0, normalWanted - escortSellerPatrolUsed);

  // VSS elite fleet escort
  let vssFleetId: string | null = null;
  let vssGearCount = 0;
  let vssHopsToSeller = 0;
  let vssRentRaw = 0;
  let vssTravelRaw = 0;
  let vssCostCr = 0;
  let vssStagingDays = 0;
  const vssRatio =
    typeof input.vssRatioOverride === 'number' &&
    Number.isFinite(input.vssRatioOverride)
      ? Math.max(0, input.vssRatioOverride)
      : computeVssEscortRatio(worldDay, adminConfig);

  if (input.vssFleetId) {
    const eligible = getEligibleVssEscortFleets(
      pilot,
      input.fromSectorId,
      faction
    ).find((e) => e.fleet.id === input.vssFleetId);
    if (!eligible) return emptyFail('vss_fleet_unavailable');
    const wantedVss = Math.max(
      0,
      Math.floor(input.vssGearCount ?? eligible.fleet.pool.ready)
    );
    if (!eligible.allowedSizes.includes(wantedVss)) {
      return emptyFail('vss_invalid_size');
    }
    vssFleetId = eligible.fleet.id;
    vssGearCount = wantedVss;
    vssHopsToSeller = eligible.hopsToSeller;
    const vssCalc = computeVssEscortCost({
      n: vssGearCount,
      hopsToSeller: vssHopsToSeller,
      ratio: vssRatio,
      gearMarketCfg: gmCfg,
    });
    vssRentRaw = vssCalc.rentRaw;
    vssTravelRaw = vssCalc.travelRaw;
    vssCostCr = vssCalc.finalCost;
    vssStagingDays = vssCalc.stagingDays;
  }

  const preVatTotalCr =
    gearSubtotalCr + comboCostCr + extraEscortCostCr + vssCostCr;
  const vatCr = Math.max(0, Math.round((preVatTotalCr * gmCfg.vatPct) / 100));
  const invoiceTotalCr = preVatTotalCr + vatCr;

  const transitDays = route.hops * gmCfg.shipmentDaysPerHop;
  const totalEtaDays = vssStagingDays + transitDays;

  const tfView = getBaseTransportFleetView(
    fromBs.life,
    fromNode.baseType,
    sanitizeBaseLifeConfig(adminConfig?.baseLife),
    worldDay
  );
  const transportFree = route.hops === 0 || tfView.idleFleets > 0;

  return {
    valid: true,
    faction,
    fromSectorId: input.fromSectorId,
    toSectorId: input.toSectorId,
    level: safeLv,
    count: safeCount,
    unitPriceCr,
    gearSubtotalCr,
    comboId: combo?.id ?? null,
    comboCount,
    comboCostCr,
    extraEscorts,
    extraEscortCostCr,
    escortSellerPatrolAvailable: sellerPatrolReady,
    escortSellerPatrolUsed,
    escortHiredCount,
    vssFleetId,
    vssGearCount,
    vssHopsToSeller,
    vssRatio,
    vssRentRaw,
    vssTravelRaw,
    vssCostCr,
    vssStagingDays,
    totalEscortGear: normalWanted + vssGearCount,
    preVatTotalCr,
    vatPct: gmCfg.vatPct,
    vatCr,
    invoiceTotalCr,
    taxBreakdown,
    path: route.path,
    hops: route.hops,
    transitDays,
    totalEtaDays,
    transportFree,
  };
}

function getBuyerFunds(
  pilot: PilotAccount,
  buyer: GearBuyerKind,
  toSectorId: string,
  faction: WorldOpFaction
): number {
  if (buyer === 'chi_huy') {
    return faction === 'allied' ? Math.max(0, pilot.credits ?? 0) : 0;
  }
  if (buyer === 'nation') {
    return faction === 'allied'
      ? Math.max(0, pilot.nationFund ?? 0)
      : Math.max(0, pilot.enemyFaction?.fund ?? 0);
  }
  return Math.max(0, pilot.baseStates?.[toSectorId]?.life?.fund ?? 0);
}

function deductBuyerFunds(
  pilot: PilotAccount,
  buyer: GearBuyerKind,
  toSectorId: string,
  faction: WorldOpFaction,
  amount: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const spend = Math.max(0, Math.round(amount));
  if (spend <= 0) return pilot;
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const daysPerMonth = Math.max(1, Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30));
  const safeMonth = Math.max(1, Math.floor(Math.max(0, day) / daysPerMonth) + 1);

  if (buyer === 'chi_huy') {
    return {
      ...pilot,
      credits: Math.max(0, Math.round((pilot.credits ?? 0) - spend)),
    };
  }
  if (buyer === 'nation') {
    if (faction === 'allied') {
      return {
        ...pilot,
        nationFund: Math.max(0, Math.round((pilot.nationFund ?? 0) - spend)),
        nationLedger: appendNationLedger(
          pilot.nationLedger,
          {
            day: Math.max(0, Math.floor(day)),
            kind: 'gear_aid',
            amount: -spend,
            sectorId: toSectorId,
          },
          nationCfg.ledgerSize
        ),
      };
    }
    return updateEnemyFundAndLedger(pilot, -spend, safeMonth, nationCfg);
  }
  const bs = pilot.baseStates?.[toSectorId];
  if (!bs?.life) return pilot;
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [toSectorId]: {
        ...bs,
        life: {
          ...bs.life,
          fund: Math.max(0, Math.round(bs.life.fund - spend)),
        },
      },
    },
  };
}

function deliverGearUnitsToBase(
  pilot: PilotAccount,
  toSectorId: string,
  gearLevel: number,
  count: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount <= 0) return pilot;
  const node = getMapNodeById(toSectorId);
  const bs = pilot.baseStates?.[toSectorId];
  if (!node || !bs?.life) return pilot;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);

  let life = migrateSpareDockToGearStock(
    bs.life,
    node,
    pilot,
    baseLifeCfg,
    adminConfig?.baseTypes,
    gmCfg
  );

  // Fill garrison gap directly first, remainder goes into Kho GEAR
  const gNeed = getBaseGarrisonNeed(life, node.baseType, baseLifeCfg);
  const gPool = getBaseGroupPool(life, 'garrison');
  const gCur =
    Math.max(0, Math.floor(gPool.ready)) +
    (Array.isArray(gPool.damagedUntil) ? gPool.damagedUntil.length : 0);
  const gap = Math.max(0, gNeed - gCur);
  const toGarrison = Math.min(safeCount, gap);
  if (toGarrison > 0) {
    life = setBaseGroupPool(life, 'garrison', {
      ...gPool,
      ready: Math.max(0, Math.floor(gPool.ready)) + toGarrison,
    });
  }
  const toKho = safeCount - toGarrison;
  if (toKho > 0) {
    life = {
      ...life,
      gearStock: mergeGearStockBuckets(life.gearStock, [
        { level: Math.max(1, Math.floor(gearLevel)), count: toKho },
      ]),
    };
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [toSectorId]: { ...bs, life },
    },
  };
}

function appendNews(
  pilot: PilotAccount,
  entry: WorldNewsEntry,
  baseLifeCfg: BaseLifeConfig
): PilotAccount {
  const cap = Math.max(1, Math.floor(baseLifeCfg.newsSize));
  const combined = [...(pilot.worldNews ?? []), entry];
  return {
    ...pilot,
    worldNews: combined.length > cap ? combined.slice(combined.length - cap) : combined,
  };
}

export interface BuyGearOptions {
  escortComboId?: string | null;
  extraEscorts?: number;
  vssFleetId?: string | null;
  vssGearCount?: number;
  vssRatioOverride?: number;
  day?: number;
  /** Default false: when true and from === to, delivers immediately; when from !== to creates shipment. */
  skipTransportWait?: boolean;
}

export interface BuyGearResult {
  ok: boolean;
  reason?: string;
  pilot: PilotAccount;
  quote: GearPurchaseQuote;
  shipment?: GearShipment;
}

/**
 * PART A & B core purchase action:
 * buyGear(buyer base|chi_huy|nation, from, to, level, count)
 */
export function buyGear(
  pilot: PilotAccount,
  buyer: GearBuyerKind,
  fromSectorId: string,
  toSectorId: string,
  level: number,
  count: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: BuyGearOptions
): BuyGearResult {
  const quote = quoteGearPurchase(
    pilot,
    {
      fromSectorId,
      toSectorId,
      level,
      count,
      escortComboId: opts?.escortComboId,
      extraEscorts: opts?.extraEscorts,
      vssFleetId: opts?.vssFleetId,
      vssGearCount: opts?.vssGearCount,
      vssRatioOverride: opts?.vssRatioOverride,
    },
    adminConfig
  );
  if (!quote.valid) {
    return { ok: false, reason: quote.reason ?? 'invalid_quote', pilot, quote };
  }

  const safeDay = Math.max(
    0,
    Math.floor(opts?.day ?? pilot.worldClock?.worldDay ?? 0)
  );
  const discountCheck = getShoppingMonthDiscountPct(
    pilot,
    fromSectorId,
    buyer,
    safeDay,
    adminConfig,
    { buyerSectorId: buyer === 'base' ? toSectorId : undefined }
  );
  const previewDiscountCr = discountCheck.eligible
    ? Math.max(0, Math.round((quote.gearSubtotalCr * discountCheck.discountPct) / 100))
    : 0;
  const effectiveInvoiceCr = Math.max(0, quote.invoiceTotalCr - previewDiscountCr);

  const availableFunds = getBuyerFunds(pilot, buyer, toSectorId, quote.faction);
  if (availableFunds < effectiveInvoiceCr) {
    return { ok: false, reason: 'insufficient_funds', pilot, quote };
  }

  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const daysPerMonth = Math.max(1, Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30));
  const safeMonth = Math.max(1, Math.floor(safeDay / daysPerMonth) + 1);

  // 1. Deduct buyer funds (after Tháng mua sắm discount if eligible)
  let nextPilot = deductBuyerFunds(
    pilot,
    buyer,
    toSectorId,
    quote.faction,
    effectiveInvoiceCr,
    safeDay,
    adminConfig
  );

  if (previewDiscountCr > 0) {
    const discApplied = applyShoppingMonthDiscount(
      nextPilot,
      fromSectorId,
      buyer,
      quote.gearSubtotalCr,
      safeDay,
      adminConfig,
      { buyerSectorId: buyer === 'base' ? toSectorId : undefined }
    );
    nextPilot = discApplied.pilot;
  }

  // 2. Deduct purchased GEAR from seller kho & patrol escorts from seller patrol row
  const sellerBs = nextPilot.baseStates[fromSectorId];
  const sellerNode = getMapNodeById(fromSectorId)!;
  let sellerLife = migrateSpareDockToGearStock(
    sellerBs.life!,
    sellerNode,
    nextPilot,
    baseLifeCfg,
    adminConfig?.baseTypes,
    gmCfg
  );
  const deducted = deductGearFromStock(sellerLife.gearStock, quote.level, quote.count);
  sellerLife = { ...sellerLife, gearStock: deducted.nextStock };

  if (quote.escortSellerPatrolUsed > 0 && quote.hops > 0) {
    const pPool = getBaseGroupPool(sellerLife, 'patrol');
    sellerLife = setBaseGroupPool(sellerLife, 'patrol', {
      ...pPool,
      ready: Math.max(0, Math.floor(pPool.ready) - quote.escortSellerPatrolUsed),
    });
  }

  nextPilot = {
    ...nextPilot,
    baseStates: {
      ...nextPilot.baseStates,
      [fromSectorId]: { ...sellerBs, life: sellerLife },
    },
  };

  // 3. Settle seller GEAR price + purchase tax (base + nation)
  const settled = settleGearSaleRevenue(
    nextPilot,
    fromSectorId,
    quote.gearSubtotalCr,
    safeDay,
    adminConfig
  );
  nextPilot = settled.pilot;

  // 4. Deposit VAT into faction nation fund
  if (quote.vatCr > 0) {
    if (quote.faction === 'allied') {
      nextPilot = {
        ...nextPilot,
        nationFund: Math.max(0, Math.round((nextPilot.nationFund ?? 0) + quote.vatCr)),
        nationLedger: appendNationLedger(
          nextPilot.nationLedger,
          {
            day: safeDay,
            kind: 'gear_market_vat',
            amount: quote.vatCr,
            sectorId: fromSectorId,
            count: quote.count,
          },
          nationCfg.ledgerSize
        ),
      };
    } else {
      nextPilot = updateEnemyFundAndLedger(
        nextPilot,
        quote.vatCr,
        safeMonth,
        nationCfg,
        { income: quote.vatCr }
      );
    }
  }

  // 5. Same-base purchase delivers immediately
  if (fromSectorId === toSectorId) {
    nextPilot = deliverGearUnitsToBase(
      nextPilot,
      toSectorId,
      quote.level,
      quote.count,
      adminConfig
    );
    return { ok: true, pilot: nextPilot, quote };
  }

  // 6. Cross-base purchase creates a GearShipment on a transport fleet
  const existingShipments = nextPilot.gearShipments ?? [];
  const shipId = `${GEAR_SHIPMENT_ID_PREFIX}${safeDay}_${existingShipments.length + 1}_${fromSectorId}_${toSectorId}`;
  const orderId = `order_${shipId}`;

  // Reserve VSS elite fleet if selected
  let vssFleetName = '';
  if (quote.vssFleetId && quote.vssGearCount > 0 && nextPilot.fleets) {
    const fleetKey = quote.faction === 'allied' ? 'ally' : 'enemy';
    const list = nextPilot.fleets[fleetKey] ?? [];
    const targetFleet = list.find((f) => f.id === quote.vssFleetId);
    if (targetFleet) {
      vssFleetName = targetFleet.name;
      nextPilot = {
        ...nextPilot,
        fleets: {
          ...nextPilot.fleets,
          [fleetKey]: list.map((f) =>
            f.id === quote.vssFleetId
              ? {
                  ...f,
                  status: 'escort' as const,
                  pool: {
                    ...f.pool,
                    ready: Math.max(0, Math.floor(f.pool.ready) - quote.vssGearCount),
                  },
                }
              : f
          ),
        },
      };
    }
  }

  // Reserve 1 transport fleet at seller base if available; otherwise wait
  const curSellerBs = nextPilot.baseStates[fromSectorId];
  const prunedLife = pruneExpiredBusyFleets(curSellerBs.life!, safeDay);
  const tfView = getBaseTransportFleetView(
    prunedLife,
    sellerNode.baseType,
    baseLifeCfg,
    safeDay
  );
  const hasFreeTransport = Boolean(opts?.skipTransportWait) || tfView.idleFleets > 0;
  let status: GearShipmentStatus;
  let departDay = safeDay;
  let arrivalDay = safeDay + Math.max(1, quote.transitDays);
  let vssStagingArrivalDay: number | undefined;
  let transportOrderId: string | undefined;

  if (!hasFreeTransport) {
    status = 'waiting_transport';
    departDay = safeDay + 1;
    arrivalDay = departDay + quote.vssStagingDays + Math.max(1, quote.transitDays);
  } else {
    transportOrderId = orderId;
    if (quote.vssStagingDays > 0) {
      status = 'waiting_vss';
      vssStagingArrivalDay = safeDay + quote.vssStagingDays;
      departDay = vssStagingArrivalDay;
      arrivalDay = departDay + Math.max(1, quote.transitDays);
    } else {
      status = 'in_transit';
      departDay = safeDay;
      arrivalDay = safeDay + Math.max(1, quote.transitDays);
    }
    const reservedLife = reserveBaseTransportFleets(
      prunedLife,
      orderId,
      1,
      arrivalDay + Math.max(1, quote.transitDays),
      safeDay
    );
    nextPilot = {
      ...nextPilot,
      baseStates: {
        ...nextPilot.baseStates,
        [fromSectorId]: { ...curSellerBs, life: reservedLife },
      },
    };
  }

  const comboObj = quote.comboId
    ? gmCfg.combos.find((c) => c.id === quote.comboId)
    : null;
  const escortName = vssFleetName
    ? vssFleetName
    : comboObj
    ? comboObj.nameVi
    : quote.totalEscortGear > 0
    ? 'Hộ tống thuê'
    : 'Vận tải không hộ tống';

  const shipment: GearShipment = {
    id: shipId,
    faction: quote.faction,
    buyerKind: buyer,
    fromSectorId,
    toSectorId,
    gearLevel: quote.level,
    cargo: quote.count,
    cargoInitial: quote.count,
    unitPriceCr: quote.unitPriceCr,
    totalPaidCr: quote.invoiceTotalCr,
    path: quote.path,
    currentStepIndex: 0,
    startDay: safeDay,
    departDay,
    arrivalDay,
    totalDays: Math.max(1, quote.transitDays),
    escortName,
    ...(quote.comboId ? { escortComboId: quote.comboId } : {}),
    escortSellerPatrolUsed: quote.escortSellerPatrolUsed,
    escortHiredCount: quote.escortHiredCount,
    escortTotalCount: quote.totalEscortGear,
    escortRemaining: quote.totalEscortGear,
    ...(quote.vssFleetId ? { vssFleetId: quote.vssFleetId } : {}),
    ...(quote.vssGearCount > 0 ? { vssGearCount: quote.vssGearCount } : {}),
    ...(vssStagingArrivalDay !== undefined ? { vssStagingArrivalDay } : {}),
    ...(transportOrderId ? { transportOrderId } : {}),
    status,
    lastTickDay: safeDay,
  };

  nextPilot = {
    ...nextPilot,
    gearShipments: [...existingShipments, shipment],
  };

  return { ok: true, pilot: nextPilot, quote, shipment };
}

// ---------------------------------------------------------------------------
// PART B — Shipments daily tick, ambush, ho_tong_gear mission, resolution
// ---------------------------------------------------------------------------

export function getActiveGearShipments(
  pilot: Pick<PilotAccount, 'gearShipments'> | null | undefined,
  faction?: WorldOpFaction
): GearShipment[] {
  const list = pilot?.gearShipments ?? [];
  return list.filter((s) => {
    if (s.status === 'arrived' || s.status === 'lost') return false;
    if (faction && s.faction !== faction) return false;
    return true;
  });
}

export function getGearShipmentCurrentSectorId(sh: GearShipment): string {
  const idx = Math.max(0, Math.min(sh.path.length - 1, sh.currentStepIndex));
  return sh.path[idx] ?? sh.toSectorId;
}

export function getGearShipmentDaysLeft(
  sh: GearShipment,
  currentDay: number
): number {
  return Math.max(0, Math.ceil(sh.arrivalDay - Math.max(0, Math.floor(currentDay))));
}

function releaseShipmentEscortsAndTransport(
  pilot: PilotAccount,
  sh: GearShipment,
  day: number,
  escortSurvivedCount: number
): PilotAccount {
  let nextPilot = pilot;

  // Release transport fleet
  if (sh.transportOrderId) {
    const sellerBs = nextPilot.baseStates?.[sh.fromSectorId];
    if (sellerBs?.life) {
      const releasedLife = releaseBaseTransportFleetsForOrder(
        sellerBs.life,
        sh.transportOrderId,
        day
      );
      nextPilot = {
        ...nextPilot,
        baseStates: {
          ...nextPilot.baseStates,
          [sh.fromSectorId]: { ...sellerBs, life: releasedLife },
        },
      };
    }
  }

  // Return surviving escorts: VSS fleet returns free (minus losses), seller patrol returns (minus losses)
  let remaining = Math.max(0, Math.floor(escortSurvivedCount));

  // Return VSS fleet portion first (proportional or priority to elite)
  if (sh.vssFleetId && sh.vssGearCount && sh.vssGearCount > 0 && nextPilot.fleets) {
    const fleetKey = sh.faction === 'allied' ? 'ally' : 'enemy';
    const vssBack = Math.min(sh.vssGearCount, remaining);
    remaining = Math.max(0, remaining - vssBack);
    nextPilot = {
      ...nextPilot,
      fleets: {
        ...nextPilot.fleets,
        [fleetKey]: (nextPilot.fleets[fleetKey] ?? []).map((f) => {
          if (f.id !== sh.vssFleetId) return f;
          const capitalId = getCapitalSectorIdForFaction(nextPilot, fleetKey);
          return {
            ...f,
            status: f.locationId === capitalId ? ('capital' as const) : ('at_base' as const),
            pool: {
              ...f.pool,
              ready: Math.max(0, Math.floor(f.pool.ready)) + vssBack,
            },
          };
        }),
      },
    };
  }

  // Return surviving seller patrol GEAR
  if (sh.escortSellerPatrolUsed > 0) {
    const patrolBack = Math.min(sh.escortSellerPatrolUsed, remaining);
    const sellerBs = nextPilot.baseStates?.[sh.fromSectorId];
    if (sellerBs?.life && patrolBack > 0) {
      const pPool = getBaseGroupPool(sellerBs.life, 'patrol');
      nextPilot = {
        ...nextPilot,
        baseStates: {
          ...nextPilot.baseStates,
          [sh.fromSectorId]: {
            ...sellerBs,
            life: setBaseGroupPool(sellerBs.life, 'patrol', {
              ...pPool,
              ready: Math.max(0, Math.floor(pPool.ready)) + patrolBack,
            }),
          },
        },
      };
    }
  }

  return nextPilot;
}

/**
 * Computes daily ambush chance for a GEAR shipment — reuses supply convoy security band
 * + pirate incident + active fleet event ambush bonus providers.
 */
export function computeGearShipmentAmbushChancePct(
  pilot: PilotAccount,
  shipment: GearShipment,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const proxyConvoy = {
    id: shipment.id,
    faction: shipment.faction,
    fromSectorId: shipment.fromSectorId,
    toSectorId: shipment.toSectorId,
    path: shipment.path,
    currentStepIndex: shipment.currentStepIndex,
    startDay: shipment.startDay,
    arrivalDay: shipment.arrivalDay,
    totalDays: shipment.totalDays,
    cargo: shipment.cargo,
    cargoInitial: shipment.cargoInitial,
    cargoValueCr: shipment.totalPaidCr,
    status: 'in_transit' as const,
  };
  return computeConvoyDailyAmbushChancePct(pilot, proxyConvoy, adminConfig);
}

/**
 * Triggers an ambush on an `in_transit` GEAR shipment (daily roll or `chan_doan_tiep_te` op).
 * Creates 2-day `ho_tong_gear` mission on nearest own base + emits ambush news.
 */
export function triggerGearShipmentAmbush(
  pilot: PilotAccount,
  shipmentId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: { forcedByOp?: boolean }
): {
  pilot: PilotAccount;
  ambushed: boolean;
  shipment?: GearShipment;
  news?: WorldNewsEntry;
} {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const list = pilot.gearShipments ?? [];
  const idx = list.findIndex(
    (s) => s.id === shipmentId && s.status === 'in_transit'
  );
  if (idx === -1) return { pilot, ambushed: false };

  const sh = list[idx];
  const curSector = getGearShipmentCurrentSectorId(sh);
  const strengthSpan = Math.max(0, gmCfg.ambushStrengthMax - gmCfg.ambushStrengthMin);
  const ambushStrength =
    gmCfg.ambushStrengthMin + Math.floor(rng() * (strengthSpan + 1));
  const expiresDay = safeDay + Math.max(1, gmCfg.ambushMissionDays);

  const isOwnOperational = (sid: string): boolean => {
    const bs = pilot.baseStates?.[sid];
    return Boolean(bs && bs.faction === sh.faction && bs.status === 'operational');
  };
  const ambushBaseId = isOwnOperational(curSector)
    ? curSector
    : sh.path.find((id) => isOwnOperational(id)) ?? sh.fromSectorId;

  let nextPilot = pilot;
  let missionId: string | undefined;

  if (sh.faction === 'allied' && ambushBaseId && nextPilot.baseStates?.[ambushBaseId]?.life) {
    missionId = `${GEAR_SHIPMENT_MISSION_PREFIX}${sh.id}_${safeDay}`;
    const mission: BaseMission = {
      id: missionId,
      kind: 'ho_tong_gear',
      targetId: sh.toSectorId,
      gearShipmentId: sh.id,
      forceCount: ambushStrength,
      expiresDay,
      size: Math.min(50, Math.max(4, ambushStrength)),
      rewardCredits: Math.max(500, Math.round(sh.unitPriceCr * 0.2)),
      rewardWp: 30,
    };
    const bs = nextPilot.baseStates[ambushBaseId];
    nextPilot = {
      ...nextPilot,
      baseStates: {
        ...nextPilot.baseStates,
        [ambushBaseId]: {
          ...bs,
          life: {
            ...bs.life!,
            missions: [...(bs.life!.missions ?? []), mission],
          },
        },
      },
    };
  }

  const updated: GearShipment = {
    ...sh,
    status: 'ambushed',
    ambushStrength,
    ambushBaseId,
    ambushExpiresDay: expiresDay,
    ...(missionId ? { ambushMissionId: missionId } : {}),
  };

  const nextList = list.map((s, i) => (i === idx ? updated : s));
  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'gear_shipment',
    sectorId: curSector,
    otherId: sh.toSectorId,
    params: {
      type: 'ambush',
      shipmentId: sh.id,
      cargo: sh.cargo,
      escort: sh.escortRemaining,
      strength: ambushStrength,
      faction: sh.faction,
      forcedByOp: Boolean(opts?.forcedByOp),
    },
  };

  nextPilot = appendNews(
    { ...nextPilot, gearShipments: nextList },
    news,
    baseLifeCfg
  );

  return { pilot: nextPilot, ambushed: true, shipment: updated, news };
}

/**
 * Resolves a GEAR shipment ambush (player battle, base auto, or timeout force comparison).
 * - Win: cargo preserved, minor escort losses (persisted).
 * - Loss: 50% of cargo destroyed, heavier escort losses (persisted).
 */
export function resolveGearShipmentAmbushResult(
  pilot: PilotAccount,
  shipmentId: string,
  won: boolean,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  escortLossesOverride?: number
): { pilot: PilotAccount; shipment?: GearShipment } {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  const safeDay = Math.max(0, Math.floor(day));
  const list = pilot.gearShipments ?? [];
  const idx = list.findIndex((s) => s.id === shipmentId && s.status === 'ambushed');
  if (idx === -1) return { pilot };

  const sh = list[idx];
  const strength = Math.max(1, sh.ambushStrength ?? gmCfg.ambushStrengthMin);
  const defaultEscortLoss = won
    ? Math.min(sh.escortRemaining, Math.floor(strength * 0.2))
    : Math.min(sh.escortRemaining, Math.max(1, Math.ceil(sh.escortRemaining * 0.5)));
  const escortLoss =
    typeof escortLossesOverride === 'number' && Number.isFinite(escortLossesOverride)
      ? Math.min(sh.escortRemaining, Math.max(0, Math.floor(escortLossesOverride)))
      : defaultEscortLoss;

  const nextEscortRemaining = Math.max(0, sh.escortRemaining - escortLoss);
  const lostCargo = won
    ? 0
    : Math.floor((sh.cargo * gmCfg.ambushLossCargoPct) / 100);
  const nextCargo = Math.max(0, sh.cargo - lostCargo);

  // Remove linked board mission if present
  let nextPilot = pilot;
  if (sh.ambushMissionId && sh.ambushBaseId && nextPilot.baseStates?.[sh.ambushBaseId]?.life) {
    const bs = nextPilot.baseStates[sh.ambushBaseId];
    nextPilot = {
      ...nextPilot,
      baseStates: {
        ...nextPilot.baseStates,
        [sh.ambushBaseId]: {
          ...bs,
          life: {
            ...bs.life!,
            missions: (bs.life!.missions ?? []).filter(
              (m) => m.id !== sh.ambushMissionId
            ),
          },
        },
      },
    };
  }

  const nextStatus: GearShipmentStatus = nextCargo > 0 ? 'in_transit' : 'lost';
  const updated: GearShipment = {
    ...sh,
    cargo: nextCargo,
    escortRemaining: nextEscortRemaining,
    status: nextStatus,
    ambushMissionId: undefined,
    ambushExpiresDay: undefined,
    lastTickDay: safeDay,
  };

  if (nextStatus === 'lost') {
    nextPilot = releaseShipmentEscortsAndTransport(
      nextPilot,
      updated,
      safeDay,
      nextEscortRemaining
    );
  }

  nextPilot = {
    ...nextPilot,
    gearShipments: (nextPilot.gearShipments ?? []).map((s, i) =>
      i === idx ? updated : s
    ),
  };

  return { pilot: nextPilot, shipment: updated };
}

/**
 * Resolves a GEAR shipment ambush automatically via force comparison:
 * escortRemaining (+ base patrol boost when base auto) vs ambushStrength.
 */
export function runGearShipmentAmbushAutoNow(
  pilot: PilotAccount,
  shipmentId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  extraAllyForce = 0
): { ok: boolean; won: boolean; pilot: PilotAccount; shipment?: GearShipment } {
  const sh = (pilot.gearShipments ?? []).find(
    (s) => s.id === shipmentId && s.status === 'ambushed'
  );
  if (!sh) return { ok: false, won: false, pilot };
  const allyForce = sh.escortRemaining + Math.max(0, Math.floor(extraAllyForce));
  const enemyForce = Math.max(1, sh.ambushStrength ?? 6);
  const won = allyForce >= enemyForce;
  const res = resolveGearShipmentAmbushResult(
    pilot,
    shipmentId,
    won,
    day,
    adminConfig
  );
  return { ok: true, won, pilot: res.pilot, shipment: res.shipment };
}

/**
 * Daily tick for all GEAR shipments (both factions):
 * - `waiting_transport`: checks if seller has a free transport fleet -> reserves & departs.
 * - `waiting_vss`: waits until `day >= vssStagingArrivalDay` -> transitions to `in_transit`.
 * - `ambushed`: if `day >= ambushExpiresDay` (or hostile shipment) -> auto resolves by force comparison.
 * - `in_transit`: advances step by hops; rolls daily ambush; on arrival delivers GEAR, releases transport + surviving escorts, emits arrival news.
 */
export function tickGearShipmentsForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  if (!gmCfg.enabled) return { pilot, news: [] };
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const initialList = pilot.gearShipments ?? [];
  if (initialList.length === 0) return { pilot, news: [] };

  let curPilot = pilot;
  const news: WorldNewsEntry[] = [];

  for (const rawSh of initialList) {
    const sh = (curPilot.gearShipments ?? []).find((s) => s.id === rawSh.id);
    if (!sh || sh.status === 'arrived' || sh.status === 'lost') continue;
    if ((sh.lastTickDay ?? -1) >= safeDay) continue;

    // 1. Waiting for transport fleet at seller base
    if (sh.status === 'waiting_transport') {
      const sellerBs = curPilot.baseStates?.[sh.fromSectorId];
      const sellerNode = getMapNodeById(sh.fromSectorId);
      if (!sellerBs?.life || !sellerNode || sellerBs.faction !== sh.faction) {
        continue;
      }
      const prunedLife = pruneExpiredBusyFleets(sellerBs.life, safeDay);
      const tfView = getBaseTransportFleetView(
        prunedLife,
        sellerNode.baseType,
        baseLifeCfg,
        safeDay
      );
      if (tfView.idleFleets > 0) {
        const orderId = `order_${sh.id}`;
        const stagingDays =
          sh.vssStagingArrivalDay !== undefined
            ? Math.max(0, sh.vssStagingArrivalDay - sh.startDay)
            : 0;
        const departDay = safeDay + stagingDays;
        const arrivalDay = departDay + Math.max(1, sh.totalDays);
        const nextStatus: GearShipmentStatus =
          stagingDays > 0 ? 'waiting_vss' : 'in_transit';
        const reservedLife = reserveBaseTransportFleets(
          prunedLife,
          orderId,
          1,
          arrivalDay + Math.max(1, sh.totalDays),
          safeDay
        );
        curPilot = {
          ...curPilot,
          baseStates: {
            ...curPilot.baseStates,
            [sh.fromSectorId]: { ...sellerBs, life: reservedLife },
          },
          gearShipments: (curPilot.gearShipments ?? []).map((s) =>
            s.id === sh.id
              ? {
                  ...s,
                  status: nextStatus,
                  transportOrderId: orderId,
                  departDay,
                  arrivalDay,
                  ...(stagingDays > 0
                    ? { vssStagingArrivalDay: safeDay + stagingDays }
                    : {}),
                  lastTickDay: safeDay,
                }
              : s
          ),
        };
      } else {
        curPilot = {
          ...curPilot,
          gearShipments: (curPilot.gearShipments ?? []).map((s) =>
            s.id === sh.id ? { ...s, lastTickDay: safeDay } : s
          ),
        };
      }
      continue;
    }

    // 2. Waiting for VSS elite fleet staging from capital -> seller base
    if (sh.status === 'waiting_vss') {
      const readyDay = sh.vssStagingArrivalDay ?? sh.departDay;
      if (safeDay >= readyDay) {
        curPilot = {
          ...curPilot,
          gearShipments: (curPilot.gearShipments ?? []).map((s) =>
            s.id === sh.id
              ? { ...s, status: 'in_transit', lastTickDay: safeDay }
              : s
          ),
        };
      } else {
        curPilot = {
          ...curPilot,
          gearShipments: (curPilot.gearShipments ?? []).map((s) =>
            s.id === sh.id ? { ...s, lastTickDay: safeDay } : s
          ),
        };
      }
      continue;
    }

    // 3. Ambushed: timeout or hostile auto force comparison
    if (sh.status === 'ambushed') {
      const shouldResolve =
        sh.faction === 'hostile' ||
        (sh.ambushExpiresDay !== undefined && safeDay >= sh.ambushExpiresDay);
      if (shouldResolve) {
        const autoRes = runGearShipmentAmbushAutoNow(
          curPilot,
          sh.id,
          safeDay,
          adminConfig
        );
        curPilot = autoRes.pilot;
      }
      continue;
    }

    // 4. In transit: advance hop position, roll ambush, or arrive
    const elapsed = Math.max(0, safeDay - sh.departDay);
    const totalHops = Math.max(1, sh.path.length - 1);
    const stepIdx = Math.min(
      totalHops,
      Math.floor((elapsed * totalHops) / Math.max(1, sh.totalDays))
    );

    if (safeDay >= sh.arrivalDay) {
      // Arrived! Deliver cargo, release transport & surviving escorts, emit arrival news
      curPilot = deliverGearUnitsToBase(
        curPilot,
        sh.toSectorId,
        sh.gearLevel,
        sh.cargo,
        adminConfig
      );
      curPilot = releaseShipmentEscortsAndTransport(
        curPilot,
        sh,
        safeDay,
        sh.escortRemaining
      );
      const arrivalNews: WorldNewsEntry = {
        day: safeDay,
        kind: 'gear_shipment',
        sectorId: sh.toSectorId,
        otherId: sh.fromSectorId,
        params: {
          type: 'arrived',
          shipmentId: sh.id,
          cargo: sh.cargo,
          gearLevel: sh.gearLevel,
          faction: sh.faction,
        },
      };
      news.push(arrivalNews);
      curPilot = appendNews(
        {
          ...curPilot,
          gearShipments: (curPilot.gearShipments ?? []).map((s) =>
            s.id === sh.id
              ? {
                  ...s,
                  currentStepIndex: totalHops,
                  status: 'arrived',
                  lastTickDay: safeDay,
                }
              : s
          ),
        },
        arrivalNews,
        baseLifeCfg
      );
      continue;
    }

    // Update position & roll daily ambush
    const progressed: GearShipment = {
      ...sh,
      currentStepIndex: stepIdx,
      lastTickDay: safeDay,
    };
    curPilot = {
      ...curPilot,
      gearShipments: (curPilot.gearShipments ?? []).map((s) =>
        s.id === sh.id ? progressed : s
      ),
    };

    const chancePct = computeGearShipmentAmbushChancePct(
      curPilot,
      progressed,
      adminConfig
    );
    if (chancePct > 0 && rng() * 100 < chancePct) {
      const ambRes = triggerGearShipmentAmbush(
        curPilot,
        sh.id,
        safeDay,
        adminConfig,
        rng
      );
      curPilot = ambRes.pilot;
      if (ambRes.news) news.push(ambRes.news);
    }
  }

  return { pilot: curPilot, news };
}

// ---------------------------------------------------------------------------
// PART A — Daily government auto-buy & `gear_aid` inbox + handler
// ---------------------------------------------------------------------------

/**
 * Daily government auto-trade tick (both factions):
 * 1. If a base has a garrison gap and GEAR in its own kho -> fills own garrison first.
 * 2. If still has gap and `gearMarketAuto !== false` -> searches visible trade board for
 *    cheaper-than-recruit offers (`unitPrice < baseLife.garrison.recruitCost`).
 * 3. Buys with base fund if affordable; otherwise (allied) opens a `'gear_aid'` inbox request
 *    (which council auto-approves with nation fund on timeout).
 */
export function tickGearMarketAutoForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; boughtCount: number; aidRequestsCreated: number } {
  const gmCfg = sanitizeGearMarketConfig(adminConfig?.gearMarket);
  if (!gmCfg.enabled) {
    return { pilot, boughtCount: 0, aidRequestsCreated: 0 };
  }
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const safeDay = Math.max(0, Math.floor(day));
  const recruitCost = Math.max(1, baseLifeCfg.garrison.recruitCost);

  let curPilot = pilot;
  let boughtCount = 0;
  let aidRequestsCreated = 0;

  for (const node of getMapNodes()) {
    const bs = curPilot.baseStates?.[node.id];
    if (
      !bs ||
      !bs.life ||
      bs.status !== 'operational' ||
      (bs.faction !== 'allied' && bs.faction !== 'hostile')
    ) {
      continue;
    }
    const faction: WorldOpFaction = bs.faction;
    if (bs.life.gearMarketAuto === false) continue;

    // 1. Fill own garrison gap from own Kho GEAR first
    let gap = getBaseGarrisonGap(curPilot, node.id, node.baseType, bs.life, baseLifeCfg);
    if (gap > 0) {
      const stock = sanitizeGearStockBuckets(bs.life.gearStock) ?? [];
      if (stock.length > 0) {
        let takenTotal = 0;
        let nextStock = [...stock].sort((a, b) => b.level - a.level);
        const kept: GearStockBucket[] = [];
        for (const b of nextStock) {
          if (takenTotal < gap) {
            const take = Math.min(b.count, gap - takenTotal);
            takenTotal += take;
            const rem = b.count - take;
            if (rem > 0) kept.push({ level: b.level, count: rem });
          } else {
            kept.push(b);
          }
        }
        if (takenTotal > 0) {
          const gPool = getBaseGroupPool(bs.life, 'garrison');
          const nextLife: BaseLifeState = {
            ...setBaseGroupPool(bs.life, 'garrison', {
              ...gPool,
              ready: Math.max(0, Math.floor(gPool.ready)) + takenTotal,
            }),
            gearStock: kept.sort((a, b) => a.level - b.level),
          };
          curPilot = {
            ...curPilot,
            baseStates: {
              ...curPilot.baseStates,
              [node.id]: { ...bs, life: nextLife },
            },
          };
          gap -= takenTotal;
        }
      }
    }

    if (gap <= 0) continue;

    // 2. Check visible board for offers cheaper than recruiting
    const board = getGearTradeBoard(curPilot, faction, adminConfig, node.id);
    const cheaper = board.listings.find(
      (l) => l.sectorId !== node.id && l.unitPriceCr < recruitCost
    );
    if (!cheaper) continue;

    const unitWithVat = Math.max(
      1,
      Math.round(cheaper.unitPriceCr * (1 + gmCfg.vatPct / 100))
    );
    const baseFund = Math.max(0, curPilot.baseStates[node.id]?.life?.fund ?? 0);
    const maxAffordable = Math.min(
      gap,
      cheaper.offeredCount,
      Math.floor(baseFund / unitWithVat)
    );

    if (maxAffordable > 0) {
      const buyRes = buyGear(
        curPilot,
        'base',
        cheaper.sectorId,
        node.id,
        cheaper.level,
        maxAffordable,
        adminConfig,
        { day: safeDay }
      );
      if (buyRes.ok) {
        curPilot = buyRes.pilot;
        boughtCount += maxAffordable;
        continue;
      }
    }

    // 3. Base has gap and no money -> open `'gear_aid'` inbox request (allied)
    if (faction === 'allied') {
      const existingOpen = (curPilot.nationInbox?.items ?? []).some(
        (it) =>
          it.kind === 'gear_aid' &&
          it.status === 'open' &&
          it.sectorId === node.id
      );
      if (!existingOpen) {
        const maxWant = Math.min(gap, cheaper.offeredCount);
        const minAmount = unitWithVat;
        const maxAmount = unitWithVat * maxWant;
        const deadlineDays = Math.max(
          1,
          nationCfg.inbox.deadlineDaysByKind.gear_aid ?? 3
        );
        const newItem: NationInboxItem = {
          id: `inbox_gear_aid_${node.id}_${safeDay}`,
          kind: 'gear_aid',
          action: 'subsidy_over_cap',
          sectorId: node.id,
          amount: maxAmount,
          createdDay: safeDay,
          deadlineDay: safeDay + deadlineDays,
          risk: 'safe',
          councilPick: 'approve',
          status: 'open',
          payload: {
            fromSectorId: cheaper.sectorId,
            gearLevel: cheaper.level,
            minCount: 1,
            maxCount: maxWant,
            unitPriceCr: cheaper.unitPriceCr,
            minAmount,
            maxAmount,
            gap,
          },
        };
        curPilot = {
          ...curPilot,
          nationInbox: {
            items: [...(curPilot.nationInbox?.items ?? []), newItem],
          },
        };
        aidRequestsCreated += 1;
      }
    }
  }

  return { pilot: curPilot, boughtCount, aidRequestsCreated };
}

/**
 * Inbox handler for `'gear_aid'` requests:
 * - Approved by chỉ huy (nation or commander wallet) OR auto-approved on timeout by council with nation fund.
 * - Buys GEAR from the seller listed in payload (or best visible listing) for the requesting base,
 *   or transfers approved CR into the base fund if stock changed.
 */
function applyGearAidInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, payer, day: safeDay, baseLifeCfg, editedAmount } = ctx;
  if (choice === 'reject') {
    return { ok: true, pilot };
  }

  const targetSectorId = item.sectorId;
  if (!targetSectorId || !pilot.baseStates?.[targetSectorId]?.life) {
    return { ok: false, reason: 'not_allied', pilot };
  }

  const buyer: GearBuyerKind =
    choice === 'commander_wallet' || payer === 'commander' ? 'chi_huy' : 'nation';
  const payload = (item.payload ?? {}) as Record<string, unknown>;
  const approvedCr = Math.max(
    0,
    Math.round(
      typeof editedAmount === 'number' && Number.isFinite(editedAmount) && editedAmount > 0
        ? editedAmount
        : typeof payload.approvedAmount === 'number' &&
            Number.isFinite(payload.approvedAmount)
          ? payload.approvedAmount
          : item.amount ?? 0
    )
  );
  const fromSectorId =
    typeof payload.fromSectorId === 'string' ? payload.fromSectorId : '';
  const gearLevel =
    typeof payload.gearLevel === 'number' && Number.isFinite(payload.gearLevel)
      ? Math.max(1, Math.floor(payload.gearLevel))
      : 1;
  const maxCount =
    typeof payload.maxCount === 'number' && Number.isFinite(payload.maxCount)
      ? Math.max(1, Math.floor(payload.maxCount))
      : 1;

  const adminConfigProxy: Partial<AdminConfig> = {
    baseLife: baseLifeCfg,
    nation: ctx.nationCfg,
  };

  // Try buying from payload seller first
  if (fromSectorId) {
    const unitQuote = quoteGearPurchase(
      pilot,
      { fromSectorId, toSectorId: targetSectorId, level: gearLevel, count: 1 },
      adminConfigProxy
    );
    if (unitQuote.valid && unitQuote.invoiceTotalCr > 0) {
      const avail = getBuyerFunds(pilot, buyer, targetSectorId, 'allied');
      const budget = Math.min(avail, approvedCr > 0 ? approvedCr : avail);
      const qty = Math.min(maxCount, Math.floor(budget / unitQuote.invoiceTotalCr));
      if (qty > 0) {
        const res = buyGear(
          pilot,
          buyer,
          fromSectorId,
          targetSectorId,
          gearLevel,
          qty,
          adminConfigProxy,
          { day: safeDay }
        );
        if (res.ok) {
          return { ok: true, pilot: res.pilot };
        }
      }
    }
  }

  // Fallback: fund base directly with available approved CR so base can purchase/recruit
  const avail = getBuyerFunds(pilot, buyer, targetSectorId, 'allied');
  const transfer = Math.min(avail, approvedCr);
  if (transfer <= 0) {
    return { ok: false, reason: 'no_money', pilot };
  }
  const afterDeduct = deductBuyerFunds(
    pilot,
    buyer,
    targetSectorId,
    'allied',
    transfer,
    safeDay,
    adminConfigProxy
  );
  const bs = afterDeduct.baseStates[targetSectorId];
  const nextPilot: PilotAccount = {
    ...afterDeduct,
    baseStates: {
      ...afterDeduct.baseStates,
      [targetSectorId]: {
        ...bs,
        life: {
          ...bs.life!,
          fund: Math.max(0, Math.round(bs.life!.fund + transfer)),
        },
      },
    },
  };
  return { ok: true, pilot: nextPilot };
}

registerInboxKindHandler('gear_aid', applyGearAidInboxHandler);

// ---------------------------------------------------------------------------
// Manual price setters & UI summary helpers
// ---------------------------------------------------------------------------

export function setBaseGearPriceOverride(
  pilot: PilotAccount,
  sectorId: string,
  pct: number | null
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  const nextLife: BaseLifeState = { ...bs.life };
  if (pct === null || !Number.isFinite(pct) || pct <= 0) {
    delete nextLife.gearPriceOverridePct;
  } else {
    nextLife.gearPriceOverridePct = Math.round(pct);
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: { ...bs, life: nextLife },
    },
  };
}

export function setNationGearPriceOverride(
  pilot: PilotAccount,
  faction: WorldOpFaction,
  pct: number | null
): PilotAccount {
  const clean =
    pct !== null && Number.isFinite(pct) && pct > 0 ? Math.round(pct) : undefined;
  if (faction === 'allied') {
    const next = { ...pilot };
    if (clean !== undefined) next.nationGearPriceOverridePct = clean;
    else delete next.nationGearPriceOverridePct;
    return next;
  }
  const next = { ...pilot };
  if (clean !== undefined) next.enemyNationGearPriceOverridePct = clean;
  else delete next.enemyNationGearPriceOverridePct;
  return next;
}

export function setBaseGearMarketAuto(
  pilot: PilotAccount,
  sectorId: string,
  auto: boolean
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...bs.life,
          gearMarketAuto: auto,
        },
      },
    },
  };
}

/**
 * Helper to expose security band key along a shipment route for UI route chips (PART C).
 */
export function getRouteSecuritySteps(
  pilot: PilotAccount,
  path: readonly string[],
  adminConfig?: Partial<AdminConfig> | null
): Array<{ sectorId: string; bandKey: string; bandLabelVi: string; bandLabelEn: string }> {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  return path.map((sectorId) => {
    const score = pilot.baseStates?.[sectorId]?.life?.score ?? 50;
    const { band } = getSecurityBand(score, baseLifeCfg);
    return {
      sectorId,
      bandKey: band.key,
      bandLabelVi: band.labelVi,
      bandLabelEn: band.labelEn,
    };
  });
}

// Ensure findShortestOwnPathFromNearestHub import is available for hub queries if needed
export { findShortestOwnPathFromNearestHub };
