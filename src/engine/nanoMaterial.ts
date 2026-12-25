import { getBuildingBac } from '../data/baseBuildings';
import { getMapLanes, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeLastNmMonth,
  BaseLifeNanoConfig,
  BaseLifeState,
  BaseType,
  BaseTypesConfig,
  NationConfig,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import {
  DEFAULT_BASE_LIFE_NANO,
  NANO_MAX_STORAGE,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
  sanitizeBaseLifeNanoConfig,
} from './baseLifeConfig';
import { getBaseStaffingRatio } from './baseJobs';
import { getBaseModifiers } from './baseModifiers';
import { initEnemyFactionState } from './enemyFaction';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';
import { getMoodOutputMult } from './residentMood';

export type MarketAsset = 'nm' | 'cr' | 'wp';
export type MarketActor = 'chi_huy' | 'government';

export type MarketExchangeReason =
  | 'switch_off'
  | 'invalid_asset'
  | 'same_asset'
  | 'invalid_amount'
  | 'base_not_found'
  | 'neutral_base'
  | 'invalid_rate'
  | 'insufficient_stock'
  | 'cap_exceeded'
  | 'zero_received';

export interface MarketExchangeSuccess {
  ok: true;
  pilot: PilotAccount;
  received: number;
  fee: number;
  spent: number;
}

export interface MarketExchangeFailure {
  ok: false;
  reason: MarketExchangeReason;
  received: 0;
  fee: 0;
  spent: 0;
}

export type MarketExchangeResult =
  | MarketExchangeSuccess
  | MarketExchangeFailure;

export interface MarketExchangeOptions {
  month?: number;
  worldDay?: number;
  baseType?: BaseType;
  skipCapCheck?: boolean;
}

export interface NanoMaterialHooks {
  /** P2-3 hook: base staffing ratio (0..1+). Defaults to 1. */
  staffing?: (sectorId: string, life: BaseLifeState) => number;
  /** P2-4 hook: base output multiplier (morale/policy/etc.). Defaults to 1. */
  outputMult?: (sectorId: string, life: BaseLifeState) => number;
}

export interface NanoNodeInput {
  id: string;
  baseType?: BaseType;
  baseTypeVariant?: string;
}

export interface NanoLaneInput {
  from: string;
  to: string;
}

export interface MonthlyNanoMaterialResult {
  pilot: PilotAccount;
  worldNews: WorldNewsEntry[];
  totalMined: number;
  totalIndustry: number;
  totalAutoSoldNm: number;
  sharedByFaction: {
    allied: { bases: number; nm: number; supply: number };
    hostile: { bases: number; nm: number; supply: number };
  };
}

export interface CreditNmOverflowResult {
  pilot: PilotAccount;
  soldNm: number;
  crToBase: number;
  feeToNation: number;
}

const VALID_ASSETS = new Set<MarketAsset>(['nm', 'cr', 'wp']);
const WAREHOUSE_BUILDING_ID = 'kho_tiep_te';

function clampNonNegNm(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(NANO_MAX_STORAGE, Math.round(n));
}

function clampSignedNm(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-NANO_MAX_STORAGE, Math.min(NANO_MAX_STORAGE, Math.round(n)));
}

function clampUnitRng(rng: () => number): number {
  const v = rng();
  if (!Number.isFinite(v)) return 0;
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function isNanoEnabled(
  rawCfg?: Partial<BaseLifeConfig> | null
): boolean {
  return sanitizeBaseLifeNanoConfig(rawCfg?.nano).enabled;
}

/**
 * P2-2 ITEM 6: Accumulates monthly NM counters on a base's `lastNmMonth`
 * snapshot, resetting counters automatically when the campaign month rolls over.
 */
export function recordNmMonthDelta(
  life: Pick<BaseLifeState, 'lastNmMonth'>,
  month: number,
  delta: Partial<Omit<BaseLifeLastNmMonth, 'month'>>
): BaseLifeLastNmMonth {
  const safeMonth = Math.max(1, Math.floor(Number.isFinite(month) ? month : 1));
  const existing = life.lastNmMonth;
  const sameMonth = existing !== undefined && existing.month === safeMonth;
  const base: BaseLifeLastNmMonth = sameMonth
    ? existing
    : {
        mined: 0,
        industry: 0,
        loot: 0,
        shared: 0,
        spent: 0,
        sold: 0,
        month: safeMonth,
      };
  return {
    mined: clampNonNegNm(base.mined + (delta.mined ?? 0)),
    industry: clampNonNegNm(base.industry + (delta.industry ?? 0)),
    loot: clampNonNegNm(base.loot + (delta.loot ?? 0)),
    shared: clampSignedNm(base.shared + (delta.shared ?? 0)),
    spent: clampNonNegNm(base.spent + (delta.spent ?? 0)),
    sold: clampNonNegNm(base.sold + (delta.sold ?? 0)),
    month: safeMonth,
  };
}

/**
 * P2-2 ITEM 1: Computes a base's NM storage capacity:
 * `(isCapital ? capitalStorageBase : storageBase) + sum(nmStorageCapPlus)`.
 * Returns 0 when `baseLife.nano.enabled` is OFF.
 */
export function getBaseNmStorageCap(
  life: Pick<
    BaseLifeState,
    'tier' | 'traits' | 'buildings' | 'effectRows' | 'mkFloor' | 'capitalScaled'
  >,
  baseType: BaseType | undefined,
  rawCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  baseTypeVariant?: string
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nano = sanitizeBaseLifeNanoConfig(cfg.nano);
  if (!nano.enabled) return 0;

  const resolvedType: BaseType = baseType ?? 'outpost';
  const baseCap =
    resolvedType === 'capital' ? nano.capitalStorageBase : nano.storageBase;
  const mods = getBaseModifiers(
    {
      baseType: resolvedType,
      baseTypeVariant,
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
      staffAvailable: Number.MAX_SAFE_INTEGER,
    },
    cfg,
    baseTypesCfg
  );
  const plus = Math.max(0, mods.extra.nmStorageCapPlus ?? 0);
  return Math.min(NANO_MAX_STORAGE, Math.max(0, Math.round(baseCap + plus)));
}

/**
 * P2-2 ITEM 3: Raw NM loot rolled across enemy unit levels before battle share:
 * `sum(random(lootPerEnemyLevelMin..lootPerEnemyLevelMax) * enemyLevel)`.
 */
export function computeBattleNmLoot(
  enemyLevels: readonly number[],
  rawNanoCfg?: Partial<BaseLifeNanoConfig> | null,
  rng: () => number = Math.random
): number {
  const nano = sanitizeBaseLifeNanoConfig(rawNanoCfg ?? DEFAULT_BASE_LIFE_NANO);
  if (!nano.enabled || !Array.isArray(enemyLevels) || enemyLevels.length === 0) {
    return 0;
  }
  const min = Math.max(0, nano.lootPerEnemyLevelMin);
  const max = Math.max(min, nano.lootPerEnemyLevelMax);
  let total = 0;
  for (const rawLv of enemyLevels) {
    const lv =
      typeof rawLv === 'number' && Number.isFinite(rawLv)
        ? Math.max(1, Math.round(rawLv))
        : 1;
    const roll = min === max ? min : min + clampUnitRng(rng) * (max - min);
    total += roll * lv;
  }
  return clampNonNegNm(total);
}

/**
 * P2-2 ITEM 4: Exchanges base stocks at the base's core Chợ (`nm` <-> `cr` <-> `wp`).
 * - NM <-> CR at `baseLife.nano.crPerNm`
 * - WP <-> CR at `nation.wpExchange.rateCrPerWp`
 * - NM <-> WP routed via CR
 * - Fee = `marketFeePct`% of the CR value, paid to the faction's nation fund
 *   (`pilot.nationFund` + ledger `'market_fee'` for allied; `pilot.enemyFaction.fund` for hostile).
 * - Uses base stocks ONLY; never touches the chỉ huy wallet (`pilot.credits` / `pilot.warPoints`).
 */
export function exchangeAtMarket(
  pilot: PilotAccount,
  sectorId: string,
  from: MarketAsset,
  to: MarketAsset,
  amount: number,
  by: MarketActor,
  adminCfg?: Pick<AdminConfig, 'baseLife' | 'nation' | 'baseTypes'> | null,
  options?: MarketExchangeOptions
): MarketExchangeResult {
  const fail = (reason: MarketExchangeReason): MarketExchangeFailure => ({
    ok: false,
    reason,
    received: 0,
    fee: 0,
    spent: 0,
  });

  if (!VALID_ASSETS.has(from) || !VALID_ASSETS.has(to)) {
    return fail('invalid_asset');
  }
  if (from === to) {
    return fail('same_asset');
  }

  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const nano = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);

  if (!nano.enabled && (from === 'nm' || to === 'nm')) {
    return fail('switch_off');
  }

  const spend =
    typeof amount === 'number' && Number.isFinite(amount)
      ? Math.floor(amount)
      : 0;
  if (spend <= 0) {
    return fail('invalid_amount');
  }

  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  if (!st || !life) {
    return fail('base_not_found');
  }
  if (st.faction !== 'allied' && st.faction !== 'hostile') {
    return fail('neutral_base');
  }

  const crPerNm = nano.crPerNm;
  const crPerWp = nationCfg.wpExchange.rateCrPerWp;
  if ((from === 'nm' || to === 'nm') && crPerNm <= 0) {
    return fail('invalid_rate');
  }
  if ((from === 'wp' || to === 'wp') && crPerWp <= 0) {
    return fail('invalid_rate');
  }

  const available =
    from === 'nm'
      ? Math.max(0, Math.floor(life.nmStock ?? 0))
      : from === 'cr'
        ? Math.max(0, Math.floor(life.fund))
        : Math.max(0, Math.floor(life.fundWp ?? 0));
  if (available < spend) {
    return fail('insufficient_stock');
  }

  const grossCr =
    from === 'nm'
      ? spend * crPerNm
      : from === 'cr'
        ? spend
        : spend * crPerWp;
  const fee = Math.max(0, Math.round((grossCr * nano.marketFeePct) / 100));
  const netCr = Math.max(0, grossCr - fee);

  const received =
    to === 'cr'
      ? Math.round(netCr)
      : to === 'nm'
        ? Math.floor(netCr / crPerNm)
        : Math.floor(netCr / crPerWp);
  if (received <= 0) {
    return fail('zero_received');
  }

  const node = getMapNodeById(sectorId);
  const resolvedBaseType: BaseType =
    options?.baseType ?? node?.baseType ?? 'outpost';
  if (to === 'nm' && !options?.skipCapCheck) {
    const cap = getBaseNmStorageCap(
      life,
      resolvedBaseType,
      baseLifeCfg,
      adminCfg?.baseTypes,
      node?.baseTypeVariant
    );
    const curNm = Math.max(0, Math.floor(life.nmStock ?? 0));
    if (curNm + received > cap) {
      return fail('cap_exceeded');
    }
  }

  const day = Math.max(
    0,
    Math.floor(options?.worldDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const month = Math.max(
    1,
    Math.floor(options?.month ?? pilot.campaignMonth ?? 1)
  );

  let nextFund = life.fund;
  let nextFundWp = life.fundWp ?? 0;
  let nextNmStock = Math.max(0, Math.floor(life.nmStock ?? 0));

  if (from === 'cr') nextFund = Math.max(0, Math.round(nextFund - spend));
  if (from === 'wp') nextFundWp = Math.max(0, Math.round(nextFundWp - spend));
  if (from === 'nm') nextNmStock = clampNonNegNm(nextNmStock - spend);

  if (to === 'cr') nextFund = Math.round(nextFund + received);
  if (to === 'wp') nextFundWp = Math.round(nextFundWp + received);
  if (to === 'nm') nextNmStock = clampNonNegNm(nextNmStock + received);

  const nextLife: BaseLifeState = {
    ...life,
    fund: nextFund,
    ...(from === 'wp' || to === 'wp' || life.fundWp !== undefined
      ? { fundWp: nextFundWp }
      : {}),
    ...(from === 'nm' || to === 'nm' || life.nmStock !== undefined
      ? { nmStock: nextNmStock }
      : {}),
    ...(from === 'nm'
      ? {
          lastNmMonth: recordNmMonthDelta(life, month, { sold: spend }),
        }
      : {}),
  };

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };

  if (fee > 0) {
    if (st.faction === 'allied') {
      nextPilot = {
        ...nextPilot,
        nationFund: Math.round((pilot.nationFund ?? 0) + fee),
        nationLedger: appendNationLedger(
          pilot.nationLedger,
          {
            day,
            kind: 'market_fee',
            amount: fee,
            sectorId,
          },
          nationCfg.ledgerSize
        ),
      };
    } else if (st.faction === 'hostile') {
      const baseFoe =
        pilot.enemyFaction ??
        initEnemyFactionState({
          seed: pilot.name || 'DEFAULT_WORLD',
          baseStates: nextPilot.baseStates,
          nationCfg,
          month,
        });
      const prevFoeFund = Math.max(
        0,
        Math.round(baseFoe.fund ?? baseFoe.fundCr ?? 0)
      );
      const updatedFoeFund = Math.max(0, Math.round(prevFoeFund + fee));
      nextPilot = {
        ...nextPilot,
        enemyFaction: {
          ...baseFoe,
          fund: updatedFoeFund,
          ...(baseFoe.fundCr !== undefined ? { fundCr: updatedFoeFund } : {}),
        },
      };
    }
  }

  return {
    ok: true,
    pilot: nextPilot,
    received,
    fee,
    spent: spend,
  };
}

/**
 * Credits `deltaNm` to a base's `nmStock`, automatically selling any overflow
 * above its NM storage cap at the base's Chợ (ITEM 4) so NM is never lost.
 */
export function creditBaseNmWithOverflow(
  pilot: PilotAccount,
  sectorId: string,
  deltaNm: number,
  month: number,
  worldDay: number,
  adminCfg?: Pick<AdminConfig, 'baseLife' | 'nation' | 'baseTypes'> | null,
  baseTypeOverride?: BaseType,
  baseTypeVariant?: string
): CreditNmOverflowResult {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const nano = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  if (!nano.enabled || !st || !life) {
    return { pilot, soldNm: 0, crToBase: 0, feeToNation: 0 };
  }
  if (st.faction !== 'allied' && st.faction !== 'hostile') {
    return { pilot, soldNm: 0, crToBase: 0, feeToNation: 0 };
  }

  const add = Math.max(0, Math.round(Number.isFinite(deltaNm) ? deltaNm : 0));
  const curStock = Math.max(0, Math.floor(life.nmStock ?? 0));
  const rawTotal = curStock + add;
  const node = getMapNodeById(sectorId);
  const resolvedBaseType: BaseType =
    baseTypeOverride ?? node?.baseType ?? 'outpost';
  const cap = getBaseNmStorageCap(
    life,
    resolvedBaseType,
    baseLifeCfg,
    adminCfg?.baseTypes,
    baseTypeVariant ?? node?.baseTypeVariant
  );

  if (rawTotal <= cap) {
    const nextPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...life,
            nmStock: clampNonNegNm(rawTotal),
          },
        },
      },
    };
    return { pilot: nextPilot, soldNm: 0, crToBase: 0, feeToNation: 0 };
  }

  const overflow = rawTotal - cap;
  // Temporarily hold full rawTotal on nmStock so exchangeAtMarket deducts exact overflow -> cap
  const preSellPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...life,
          nmStock: rawTotal,
        },
      },
    },
  };

  const sold = exchangeAtMarket(
    preSellPilot,
    sectorId,
    'nm',
    'cr',
    overflow,
    'government',
    adminCfg,
    {
      month,
      worldDay,
      baseType: resolvedBaseType,
      skipCapCheck: true,
    }
  );
  if (sold.ok) {
    return {
      pilot: sold.pilot,
      soldNm: sold.spent,
      crToBase: sold.received,
      feeToNation: sold.fee,
    };
  }

  // Fallback if crPerNm === 0 (cannot convert): clamp stock cleanly at cap
  const clampedPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...life,
          nmStock: cap,
        },
      },
    },
  };
  return { pilot: clampedPilot, soldNm: 0, crToBase: 0, feeToNation: 0 };
}

function buildAdjacency(
  lanes: readonly NanoLaneInput[]
): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  const addEdge = (a: string, b: string) => {
    let list = adj.get(a);
    if (!list) {
      list = [];
      adj.set(a, list);
    }
    if (!list.includes(b)) list.push(b);
  };
  for (const lane of lanes) {
    if (!lane || !lane.from || !lane.to || lane.from === lane.to) continue;
    addEdge(lane.from, lane.to);
    addEdge(lane.to, lane.from);
  }
  return adj;
}

function computeHopDistances(
  startId: string,
  adj: Map<string, string[]>,
  pilot: PilotAccount,
  opposingFaction: BaseFaction
): Map<string, number> {
  const dist = new Map<string, number>();
  dist.set(startId, 0);
  const queue: string[] = [startId];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = dist.get(curr) ?? 0;
    const nbs = adj.get(curr);
    if (!nbs) continue;
    for (const nb of nbs) {
      if (dist.has(nb)) continue;
      const nbFaction = pilot.baseStates?.[nb]?.faction;
      if (nbFaction === opposingFaction) continue;
      dist.set(nb, d + 1);
      queue.push(nb);
    }
  }
  return dist;
}

function hasWarehouseBac2(life: BaseLifeState): boolean {
  const b = life.buildings.find((row) => row.id === WAREHOUSE_BUILDING_ID);
  if (!b || b.level <= 0) return false;
  return getBuildingBac(b.level) >= 2;
}

/**
 * P2-2 ITEM 2 + ITEM 5: Monthly Vật liệu nano (NM) tick for BOTH factions
 * (`allied` and `hostile`; neutral bases are skipped):
 * 1) Mining + Heavy Industry output (overflow above NM cap auto-sold at Chợ).
 * 2) Nearest-stock warehouse sharing (`kho_tiep_te` bậc >= II) for bases below
 *    `shareBelowPct` of their NM cap or supply, emitting one monthly news line
 *    per faction when any sharing occurs.
 */
export function applyMonthlyNanoMaterial(
  pilot: PilotAccount,
  month: number,
  worldDay: number,
  adminCfg?: Pick<AdminConfig, 'baseLife' | 'nation' | 'baseTypes'> | null,
  nodes?: readonly (SectorDefinition | NanoNodeInput)[],
  hooks?: NanoMaterialHooks,
  lanes?: readonly NanoLaneInput[]
): MonthlyNanoMaterialResult {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const nano = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  const emptyResult: MonthlyNanoMaterialResult = {
    pilot,
    worldNews: [],
    totalMined: 0,
    totalIndustry: 0,
    totalAutoSoldNm: 0,
    sharedByFaction: {
      allied: { bases: 0, nm: 0, supply: 0 },
      hostile: { bases: 0, nm: 0, supply: 0 },
    },
  };
  if (!nano.enabled || !pilot.baseStates) {
    return emptyResult;
  }

  const safeMonth = Math.max(1, Math.floor(Number.isFinite(month) ? month : 1));
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));

  const resolvedNodes = nodes ?? getMapNodes();
  const nodeById = new Map<string, NanoNodeInput>();
  for (const n of resolvedNodes) {
    nodeById.set(n.id, n);
  }

  // Deterministic sorted list of operational allied/hostile sector IDs
  const sectorIds = Object.keys(pilot.baseStates).sort();
  let curPilot: PilotAccount = pilot;
  let totalMined = 0;
  let totalIndustry = 0;
  let totalAutoSoldNm = 0;

  // --- STEP A (ITEM 2): Mining & heavy-industry output + overflow auto-sell ---
  for (const sectorId of sectorIds) {
    const st = curPilot.baseStates?.[sectorId];
    const life = st?.life;
    if (!st || !life) continue;
    if (st.faction !== 'allied' && st.faction !== 'hostile') continue;
    if (st.status !== 'operational') continue;

    const node = nodeById.get(sectorId) ?? getMapNodeById(sectorId);
    const baseType: BaseType = node?.baseType ?? 'outpost';
    const baseTypeVariant = node?.baseTypeVariant;

    const mods = getBaseModifiers(
      {
        baseType,
        baseTypeVariant,
        tier: life.tier,
        traits: life.traits,
        buildings: life.buildings,
        effects: life.effectRows,
        mkFloor: life.mkFloor,
        capitalScaled: life.capitalScaled,
        staffAvailable: Number.MAX_SAFE_INTEGER,
      },
      baseLifeCfg,
      adminCfg?.baseTypes
    );

    const rawStaff = hooks?.staffing
      ? hooks.staffing(sectorId, life)
      : getBaseStaffingRatio(life, baseType, baseLifeCfg, {
          baseTypesCfg: adminCfg?.baseTypes,
          baseTypeVariant,
        });
    const staffing =
      typeof rawStaff === 'number' && Number.isFinite(rawStaff)
        ? Math.max(0, rawStaff)
        : 1;
    const moodCfg = sanitizeBaseLifeMoodConfig(baseLifeCfg.mood);
    const rawOut = hooks?.outputMult
      ? hooks.outputMult(sectorId, life)
      : getMoodOutputMult(life.happiness ?? moodCfg.startHappiness, baseLifeCfg);
    const outputMult =
      typeof rawOut === 'number' && Number.isFinite(rawOut)
        ? Math.max(0, rawOut)
        : 1;

    const rawNmPerMonth = Math.max(0, mods.extra.nmPerMonth ?? 0);
    const nmOutputPct = mods.extra.nmOutputPct ?? 0;
    const mined = clampNonNegNm(
      rawNmPerMonth * Math.max(0, 1 + nmOutputPct / 100) * staffing * outputMult
    );

    const rawIndustry = Math.max(0, mods.extra.nmIndustryPerMonth ?? 0);
    const maxIndustry = Math.max(0, Math.floor(rawIndustry * staffing * outputMult));
    const unitCr = Math.max(0, nano.industryCrPerNm);
    const affordable =
      unitCr > 0 ? Math.floor(Math.max(0, life.fund) / unitCr) : maxIndustry;
    const industry = Math.min(maxIndustry, Math.max(0, affordable));
    const industryCrCost = industry * unitCr;

    const updatedLife: BaseLifeState = {
      ...life,
      fund:
        industryCrCost > 0
          ? Math.max(0, Math.round(life.fund - industryCrCost))
          : life.fund,
      lastNmMonth: recordNmMonthDelta(life, safeMonth, {
        mined,
        industry,
      }),
    };

    curPilot = {
      ...curPilot,
      baseStates: {
        ...curPilot.baseStates,
        [sectorId]: {
          ...st,
          life: updatedLife,
        },
      },
    };

    const produced = mined + industry;
    const cap = getBaseNmStorageCap(
      updatedLife,
      baseType,
      baseLifeCfg,
      adminCfg?.baseTypes,
      baseTypeVariant
    );
    const curStock = Math.max(0, Math.floor(updatedLife.nmStock ?? 0));
    if (produced > 0 || curStock > cap) {
      const creditRes = creditBaseNmWithOverflow(
        curPilot,
        sectorId,
        produced,
        safeMonth,
        safeDay,
        adminCfg,
        baseType,
        baseTypeVariant
      );
      curPilot = creditRes.pilot;
      totalAutoSoldNm += creditRes.soldNm;
    }

    totalMined += mined;
    totalIndustry += industry;
  }

  // --- STEP B (ITEM 5): Nearest-stock warehouse sharing (NM + supply) ---
  const resolvedLanes = lanes ?? getMapLanes();
  const adj = buildAdjacency(resolvedLanes);
  const worldNews: WorldNewsEntry[] = [];
  const sharedByFaction = {
    allied: { bases: 0, nm: 0, supply: 0 },
    hostile: { bases: 0, nm: 0, supply: 0 },
  };

  for (const faction of ['allied', 'hostile'] as const) {
    const opposing: BaseFaction = faction === 'allied' ? 'hostile' : 'allied';

    interface WarehouseBudget {
      id: string;
      nmBudget: number;
      supplyBudget: number;
    }

    const senders = new Map<string, WarehouseBudget>();
    const factionBaseCaps = new Map<string, number>();

    for (const sectorId of sectorIds) {
      const st = curPilot.baseStates?.[sectorId];
      const life = st?.life;
      if (!st || !life || st.faction !== faction || st.status !== 'operational') {
        continue;
      }
      const node = nodeById.get(sectorId) ?? getMapNodeById(sectorId);
      const baseType: BaseType = node?.baseType ?? 'outpost';
      const nmCap = getBaseNmStorageCap(
        life,
        baseType,
        baseLifeCfg,
        adminCfg?.baseTypes,
        node?.baseTypeVariant
      );
      factionBaseCaps.set(sectorId, nmCap);

      if (!hasWarehouseBac2(life)) continue;

      const mods = getBaseModifiers(
        {
          baseType,
          baseTypeVariant: node?.baseTypeVariant,
          tier: life.tier,
          traits: life.traits,
          buildings: life.buildings,
          effects: life.effectRows,
          mkFloor: life.mkFloor,
          capitalScaled: life.capitalScaled,
          staffAvailable: Number.MAX_SAFE_INTEGER,
        },
        baseLifeCfg,
        adminCfg?.baseTypes
      );
      const shareSpeedPct = Math.max(0, mods.extra.shareSpeedPct ?? 0);
      const sendRate =
        (nano.sharePctPerMonth / 100) * (1 + shareSpeedPct / 100);

      const curNm = Math.max(0, Math.floor(life.nmStock ?? 0));
      const nmFloor = Math.ceil((nmCap * nano.shareBelowPct) / 100);
      const nmSurplus = Math.max(0, curNm - nmFloor);
      const nmBudget = Math.min(nmSurplus, Math.floor(curNm * sendRate));

      const curSupply = Math.max(0, Math.min(100, life.supply));
      const supplyFloor = nano.shareBelowPct;
      const supplySurplus = Math.max(0, curSupply - supplyFloor);
      const supplyBudget = Math.min(
        Math.floor(supplySurplus),
        Math.floor(curSupply * sendRate)
      );

      if (nmBudget > 0 || supplyBudget > 0) {
        senders.set(sectorId, { id: sectorId, nmBudget, supplyBudget });
      }
    }

    if (senders.size === 0) continue;

    const receivedBases = new Set<string>();
    let totalSharedNm = 0;
    let totalSharedSupply = 0;
    let firstReceiverId = '';

    for (const receiverId of sectorIds) {
      const rSt = curPilot.baseStates?.[receiverId];
      const rLife = rSt?.life;
      if (
        !rSt ||
        !rLife ||
        rSt.faction !== faction ||
        rSt.status !== 'operational'
      ) {
        continue;
      }

      const rNmCap = factionBaseCaps.get(receiverId) ?? 0;
      const rCurNm = Math.max(0, Math.floor(rLife.nmStock ?? 0));
      const rNmThreshold = Math.ceil((rNmCap * nano.shareBelowPct) / 100);
      const nmNeed = rNmCap > 0 && rCurNm < rNmThreshold ? rNmThreshold - rCurNm : 0;

      const rCurSupply = Math.max(0, Math.min(100, rLife.supply));
      const supplyNeed =
        rCurSupply < nano.shareBelowPct
          ? Math.max(0, Math.ceil(nano.shareBelowPct - rCurSupply))
          : 0;

      if (nmNeed <= 0 && supplyNeed <= 0) continue;

      const dist = computeHopDistances(receiverId, adj, curPilot, opposing);

      const pickNearestSender = (
        kind: 'nm' | 'supply'
      ): WarehouseBudget | null => {
        let best: WarehouseBudget | null = null;
        let bestDist = Infinity;
        for (const s of senders.values()) {
          if (s.id === receiverId) continue;
          const avail = kind === 'nm' ? s.nmBudget : s.supplyBudget;
          if (avail <= 0) continue;
          const d = dist.get(s.id);
          if (d === undefined) continue;
          if (
            d < bestDist ||
            (d === bestDist &&
              best !== null &&
              (avail > (kind === 'nm' ? best.nmBudget : best.supplyBudget) ||
                (avail === (kind === 'nm' ? best.nmBudget : best.supplyBudget) &&
                  s.id.localeCompare(best.id) < 0)))
          ) {
            best = s;
            bestDist = d;
          }
        }
        return best;
      };

      if (nmNeed > 0) {
        const sender = pickNearestSender('nm');
        if (sender) {
          const sSt = curPilot.baseStates?.[sender.id];
          const sLife = sSt?.life;
          const curRSt = curPilot.baseStates?.[receiverId];
          const curRLife = curRSt?.life;
          if (sSt && sLife && curRSt && curRLife) {
            const sentNm = Math.min(nmNeed, sender.nmBudget);
            if (sentNm > 0) {
              sender.nmBudget -= sentNm;
              const nextSenderLife: BaseLifeState = {
                ...sLife,
                nmStock: clampNonNegNm((sLife.nmStock ?? 0) - sentNm),
                lastNmMonth: recordNmMonthDelta(sLife, safeMonth, {
                  shared: -sentNm,
                }),
              };
              const nextReceiverLife: BaseLifeState = {
                ...curRLife,
                nmStock: Math.min(
                  rNmCap,
                  clampNonNegNm((curRLife.nmStock ?? 0) + sentNm)
                ),
                lastNmMonth: recordNmMonthDelta(curRLife, safeMonth, {
                  shared: sentNm,
                }),
              };
              curPilot = {
                ...curPilot,
                baseStates: {
                  ...curPilot.baseStates,
                  [sender.id]: { ...sSt, life: nextSenderLife },
                  [receiverId]: { ...curRSt, life: nextReceiverLife },
                },
              };
              receivedBases.add(receiverId);
              if (!firstReceiverId) firstReceiverId = receiverId;
              totalSharedNm += sentNm;
            }
          }
        }
      }

      if (supplyNeed > 0) {
        const sender = pickNearestSender('supply');
        if (sender) {
          const sSt = curPilot.baseStates?.[sender.id];
          const sLife = sSt?.life;
          const curRSt = curPilot.baseStates?.[receiverId];
          const curRLife = curRSt?.life;
          if (sSt && sLife && curRSt && curRLife) {
            const sentSupply = Math.min(supplyNeed, sender.supplyBudget);
            if (sentSupply > 0) {
              sender.supplyBudget -= sentSupply;
              const nextSenderLife: BaseLifeState = {
                ...sLife,
                supply: Math.max(0, Math.min(100, sLife.supply - sentSupply)),
              };
              const nextReceiverLife: BaseLifeState = {
                ...curRLife,
                supply: Math.max(0, Math.min(100, curRLife.supply + sentSupply)),
              };
              curPilot = {
                ...curPilot,
                baseStates: {
                  ...curPilot.baseStates,
                  [sender.id]: { ...sSt, life: nextSenderLife },
                  [receiverId]: { ...curRSt, life: nextReceiverLife },
                },
              };
              receivedBases.add(receiverId);
              if (!firstReceiverId) firstReceiverId = receiverId;
              totalSharedSupply += sentSupply;
            }
          }
        }
      }
    }

    sharedByFaction[faction] = {
      bases: receivedBases.size,
      nm: totalSharedNm,
      supply: totalSharedSupply,
    };

    if (receivedBases.size > 0 && (totalSharedNm > 0 || totalSharedSupply > 0)) {
      worldNews.push({
        day: safeDay,
        kind: 'economy',
        sectorId: firstReceiverId,
        params: {
          type: 'nm_share',
          faction,
          bases: receivedBases.size,
          nm: totalSharedNm,
          supply: totalSharedSupply,
        },
      });
    }
  }

  return {
    pilot: curPilot,
    worldNews,
    totalMined,
    totalIndustry,
    totalAutoSoldNm,
    sharedByFaction,
  };
}
