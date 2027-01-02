import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingLevelEffectRows,
} from '../data/baseBuildings';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseEffectRow,
  BaseFaction,
  BaseLifeBuildingDef,
  BaseLifeConfig,
  BaseLifeLastGearMonth,
  BaseLifeProductionConfig,
  BaseLifeState,
  BaseType,
  BaseTypesConfig,
  EnemyFundLedgerEntry,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { getBaseGarrisonNeed } from './baseEconomy';
import { getBaseStaffingRatio, getBuildingStaffing } from './baseJobs';
import {
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
  sanitizeBaseLifeNanoConfig,
  sanitizeBaseLifeProductionConfig,
} from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { estimateGearMaxHp } from './baseSiege';
import { initEnemyFactionState } from './enemyFaction';
import { getBaseGroupPool, setBaseGroupPool } from './forceCommit';
import { exchangeAtMarket } from './nanoMaterial';
import {
  sanitizeNationConfig,
  sanitizeNationGearSubsidyConfig,
} from './nationConfig';
import { appendNationLedger } from './nationInbox';
import { getMoodOutputMult } from './residentMood';
import { moveBaseGear } from './travel';
import {
  depositProducedGearToWarehouse,
  sanitizeGearMarketConfig,
} from './gearMarket';

const ENEMY_FUND_LEDGER_CAP = 20;

export interface ProductionNodeInput {
  id: string;
  baseType: BaseType;
  baseTypeVariant?: string;
  effectRows?: BaseEffectRow[];
}

export interface ProductionLaneInput {
  from: string;
  to: string;
}

export interface GearUnitPriceInput {
  level: number;
  hp: number;
  shield?: number;
}

export interface GearUnitPrice {
  level: number;
  hp: number;
  shield: number;
  cr: number;
  nm: number;
  saleCr: number;
}

export interface BaseGearLevelInfo {
  localLevel: number;
  bonusLevel: number;
  gearLevel: number;
}

export interface BaseProductionHooks {
  /** Override per-building staffing ratio (0..∞); defaults to getBuildingStaffing. */
  staffing?: (sectorId: string, life: BaseLifeState, buildingId?: string) => number;
  /** Override base output multiplier (>= 0); defaults to mood x industry output bonus. */
  outputMult?: (sectorId: string, life: BaseLifeState) => number;
  /** Optional override for GEAR shield at level (default 0 since no shield-at-level helper exists). */
  shieldAtLevel?: (level: number, sectorId: string) => number;
  /** Optional override for sale price multiplier per sector; defaults to getGearSaleMult. */
  saleMult?: (sector: ProductionNodeInput) => number;
}

export interface BaseProductionEntryResult {
  sectorId: string;
  faction: 'allied' | 'hostile';
  gearLevel: number;
  unitCr: number;
  unitNm: number;
  planned: number;
  made: number;
  toGarrison: number;
  sent: number;
  sold: number;
  soldCr: number;
  spentCr: number;
  spentNm: number;
  subsidy: number;
}

export interface MonthlyBaseProductionResult {
  pilot: PilotAccount;
  worldNews: WorldNewsEntry[];
  bySector: Record<string, BaseProductionEntryResult>;
  totalMade: number;
  totalToGarrison: number;
  totalSent: number;
  totalSold: number;
  totalSoldCr: number;
  totalSubsidy: number;
}

export type GearSaleMultHook = (sector: ProductionNodeInput) => number;

const gearSaleMultHooks: GearSaleMultHook[] = [];

/**
 * Registers an event price multiplier hook for GEAR surplus sales.
 * Returns an unsubscribe callback.
 */
export function registerGearSaleMultHook(fn: GearSaleMultHook): () => void {
  if (!gearSaleMultHooks.includes(fn)) {
    gearSaleMultHooks.push(fn);
  }
  return () => {
    const idx = gearSaleMultHooks.indexOf(fn);
    if (idx >= 0) gearSaleMultHooks.splice(idx, 1);
  };
}

/**
 * P2-7a ITEM 4: Sale price multiplier hook for GEAR surplus sales.
 * Returns 1 by default (extensible by later world events).
 */
export function getGearSaleMult(sector: ProductionNodeInput): number {
  let mult = 1;
  for (const hook of gearSaleMultHooks) {
    const v = hook(sector);
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      mult *= v;
    }
  }
  return mult;
}

/**
 * Formats non-negative integers with dot thousands separators (Vietnamese style, e.g. 234.000).
 */
export function formatDotNumber(n: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * P2-7a ITEM 1: Pure unit production cost & base sale price formula.
 * - Unit CR = level * crPerLevel + HP * crPerHp + Shield * crPerShield + ((HP + Shield) / 2) * crPerAvg
 * - Unit NM = max(nmMin, floor(CR * nmPctOfCr / 100))
 * - Sale CR = round(CR * saleMultPct / 100)
 */
export function computeGearUnitPrice(
  input: GearUnitPriceInput,
  rawProdCfg?: Partial<BaseLifeProductionConfig> | null
): GearUnitPrice {
  const cfg = sanitizeBaseLifeProductionConfig(rawProdCfg);
  const level = Math.max(1, Math.floor(Number.isFinite(input.level) ? input.level : 1));
  const hp = Math.max(0, Number.isFinite(input.hp) ? input.hp : 0);
  const shield = Math.max(0, Number.isFinite(input.shield ?? 0) ? (input.shield ?? 0) : 0);

  const rawCr =
    level * cfg.crPerLevel +
    hp * cfg.crPerHp +
    shield * cfg.crPerShield +
    ((hp + shield) / 2) * cfg.crPerAvg;
  const cr = Math.max(0, Math.round(rawCr));
  const nm = Math.max(cfg.nmMin, Math.floor((cr * cfg.nmPctOfCr) / 100));
  const saleCr = Math.max(0, Math.round((cr * cfg.saleMultPct) / 100));

  return { level, hp, shield, cr, nm, saleCr };
}

function getBuildingCatalogMap(
  cfg: BaseLifeConfig
): Map<string, BaseLifeBuildingDef> {
  const catalog = cfg.buildings?.catalog ?? DEFAULT_BASE_BUILDINGS;
  const map = new Map<string, BaseLifeBuildingDef>();
  for (const def of catalog) {
    map.set(def.id, def);
  }
  return map;
}

/**
 * P2-7a ITEM 1: Computes a base's produced GEAR level:
 * gearLevel = local garrison GEAR level (max(1, activeGearLevel - 2 + effectiveTier))
 *           + sum(gearLevelPlus of completed buildings, e.g. Academy, + effectRows).
 */
export function computeBaseGearLevel(
  pilot: PilotAccount,
  sector: ProductionNodeInput,
  life: BaseLifeState,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): BaseGearLevelInfo {
  const cfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const activeGearLevel = Math.max(
    1,
    Math.floor(pilot.gears?.[pilot.activeGearId]?.level ?? 1)
  );
  const completedBuildings = (life.buildings ?? [])
    .filter((b) => b.level > 0)
    .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));

  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      ...(sector.baseTypeVariant ? { baseTypeVariant: sector.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: completedBuildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
      staffAvailable: Number.MAX_SAFE_INTEGER,
    },
    cfg,
    baseTypesCfg
  );

  const localLevel = Math.max(1, activeGearLevel - 2 + mods.effectiveTier);

  const catalogMap = getBuildingCatalogMap(cfg);
  let bonusLevel = 0;
  for (const b of completedBuildings) {
    const def = catalogMap.get(b.id);
    if (!def) continue;
    for (const row of getBuildingLevelEffectRows(def, b.level)) {
      if (row.key === 'gearLevelPlus' && Number.isFinite(row.value)) {
        bonusLevel += row.value;
      }
    }
  }
  if (Array.isArray(life.effectRows)) {
    for (const row of life.effectRows) {
      if (row.key === 'gearLevelPlus' && Number.isFinite(row.value)) {
        bonusLevel += row.value;
      }
    }
  }

  const safeBonus = Math.max(0, Math.floor(bonusLevel));
  return {
    localLevel,
    bonusLevel: safeBonus,
    gearLevel: Math.max(1, localLevel + safeBonus),
  };
}

/**
 * P2-7a ITEM 1: Runtime unit price for a base using `computeBaseGearLevel`,
 * `estimateGearMaxHp(gearLevel)`, and shield = 0 (no shield-at-level helper exists).
 */
export function computeBaseGearUnitPrice(
  pilot: PilotAccount,
  sector: ProductionNodeInput,
  life: BaseLifeState,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  shieldOverride?: number
): GearUnitPrice {
  const cfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const { gearLevel } = computeBaseGearLevel(
    pilot,
    sector,
    life,
    cfg,
    baseTypesCfg
  );
  const hp = estimateGearMaxHp(gearLevel);
  const shield =
    typeof shieldOverride === 'number' && Number.isFinite(shieldOverride)
      ? Math.max(0, shieldOverride)
      : 0;
  return computeGearUnitPrice({ level: gearLevel, hp, shield }, cfg.production);
}

/**
 * Computes minimum CR spend at Chợ (`exchangeAtMarket('cr' -> 'nm')`) required
 * to receive at least `missingNm` Vật liệu nano, accounting for `marketFeePct`.
 * Returns `null` if conversion is impossible (`crPerNm <= 0` or `feePct >= 100`).
 */
export function computeMinCrToBuyNm(
  missingNm: number,
  crPerNm: number,
  marketFeePct: number
): number | null {
  const need = Math.max(0, Math.ceil(missingNm));
  if (need <= 0) return 0;
  if (!Number.isFinite(crPerNm) || crPerNm <= 0) return null;
  if (!Number.isFinite(marketFeePct) || marketFeePct < 0 || marketFeePct >= 100) {
    return null;
  }

  const receivedForSpend = (spend: number): number => {
    const fee = Math.max(0, Math.round((spend * marketFeePct) / 100));
    const netCr = Math.max(0, spend - fee);
    return Math.floor(netCr / crPerNm);
  };

  let est = Math.max(1, Math.ceil((need * crPerNm * 100) / (100 - marketFeePct)));
  let guard = 0;
  while (receivedForSpend(est) < need && guard < 10_000) {
    est += 1;
    guard += 1;
  }
  if (receivedForSpend(est) < need) return null;
  while (est > 1 && receivedForSpend(est - 1) >= need) {
    est -= 1;
  }
  return est;
}

/**
 * P2-7a ITEM 2: Computes planned monthly GEAR units for a base:
 * `floor(sum(gearPerMonth * staffing) * outputMultiplier)`.
 */
export function computePlannedGearProduction(
  sectorId: string,
  life: BaseLifeState,
  baseType: BaseType,
  baseTypeVariant: string | undefined,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  hooks?: BaseProductionHooks
): number {
  const cfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const catalogMap = getBuildingCatalogMap(cfg);
  const completedBuildings = (life.buildings ?? []).filter(
    (b) => b.level > 0 && !(life.buildingPausedUntil?.[b.id] && life.buildingPausedUntil[b.id] > 0)
  );

  let staffedGearSum = 0;
  for (const b of completedBuildings) {
    const def = catalogMap.get(b.id);
    if (!def) continue;
    let bGear = 0;
    for (const row of getBuildingLevelEffectRows(def, b.level)) {
      if (row.key === 'gearPerMonth' && Number.isFinite(row.value) && row.value > 0) {
        bGear += row.value;
      }
    }
    if (bGear <= 0) continue;

    let staffing = 1;
    if (hooks?.staffing) {
      const s = hooks.staffing(sectorId, life, b.id);
      staffing = typeof s === 'number' && Number.isFinite(s) ? Math.max(0, s) : 1;
    } else {
      const alloc = getBuildingStaffing(life, b.id, cfg, baseType, {
        baseTypesCfg,
        baseTypeVariant,
      });
      staffing = alloc ? (alloc.stopped ? 0 : Math.max(0, alloc.ratio)) : 1;
    }
    staffedGearSum += bGear * staffing;
  }

  // Also include any external `gearPerMonth` effectRows (e.g. manager/policy)
  if (Array.isArray(life.effectRows)) {
    let extraGear = 0;
    for (const row of life.effectRows) {
      if (row.key === 'gearPerMonth' && Number.isFinite(row.value) && row.value > 0) {
        extraGear += row.value;
      }
    }
    if (extraGear > 0) {
      const baseStaff = hooks?.staffing
        ? Math.max(0, hooks.staffing(sectorId, life))
        : getBaseStaffingRatio(life, baseType, cfg, {
            baseTypesCfg,
            baseTypeVariant,
          });
      staffedGearSum += extraGear * (Number.isFinite(baseStaff) ? Math.max(0, baseStaff) : 1);
    }
  }

  if (staffedGearSum <= 0) return 0;

  let outputMult = 1;
  if (hooks?.outputMult) {
    const m = hooks.outputMult(sectorId, life);
    outputMult = typeof m === 'number' && Number.isFinite(m) ? Math.max(0, m) : 1;
  } else {
    const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
    const moodMult = getMoodOutputMult(
      life.happiness ?? moodCfg.startHappiness,
      cfg
    );
    const mods = getBaseModifiers(
      {
        baseType,
        ...(baseTypeVariant ? { baseTypeVariant } : {}),
        tier: life.tier,
        traits: life.traits,
        buildings: completedBuildings.map((b) => ({
          id: b.id,
          level: b.level,
          prebuilt: b.prebuilt,
        })),
        pop: life.pop,
        effects: life.effectRows,
        mkFloor: life.mkFloor,
        capitalScaled: life.capitalScaled,
        staffAvailable: Number.MAX_SAFE_INTEGER,
      },
      cfg,
      baseTypesCfg
    );
    const industryBonusPct =
      (mods.extra.industryOutputPct ?? 0) +
      (mods.extra['groupOutputPct.industry'] ?? 0) +
      (mods.extra.gearOutput ?? 0) +
      (mods.extra.buildingOutput ?? 0);
    outputMult = Math.max(0, moodMult * Math.max(0, 1 + industryBonusPct / 100));
  }

  return Math.max(0, Math.floor(staffedGearSum * outputMult));
}

function getGarrisonPoolTotal(life: BaseLifeState): number {
  const pool = getBaseGroupPool(life, 'garrison');
  const ready = Math.max(0, Math.floor(pool.ready));
  const damaged = Array.isArray(pool.damagedUntil) ? pool.damagedUntil.length : 0;
  const incoming = Array.isArray(pool.incoming)
    ? pool.incoming.reduce((s, r) => s + Math.max(0, Math.floor(r.count)), 0)
    : 0;
  return ready + damaged + incoming;
}

function getInFlightGarrisonTransfersTo(
  pilot: PilotAccount,
  sectorId: string
): number {
  const transfers = pilot.gearTransfers;
  if (!Array.isArray(transfers) || transfers.length === 0) return 0;
  let sum = 0;
  for (const tr of transfers) {
    if (tr && tr.toSectorId === sectorId && tr.group === 'garrison' && tr.count > 0) {
      sum += Math.floor(tr.count);
    }
  }
  return sum;
}

function buildAdjacency(
  lanes: readonly ProductionLaneInput[]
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

function computeSaleSplitPct(
  life: BaseLifeState,
  sector: ProductionNodeInput,
  cfg: BaseLifeConfig,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): number {
  let splitBasePct = cfg.economy.splitBasePct;
  const splitNationPct = cfg.economy.splitNationPct;
  if (life.effectRows && life.effectRows.length > 0) {
    const mods = getBaseModifiers(
      {
        baseType: sector.baseType,
        ...(sector.baseTypeVariant ? { baseTypeVariant: sector.baseTypeVariant } : {}),
        tier: life.tier,
        traits: life.traits,
        buildings: (life.buildings ?? [])
          .filter((b) => b.level > 0)
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
        pop: life.pop,
        effects: life.effectRows,
        mkFloor: life.mkFloor,
        capitalScaled: life.capitalScaled,
        staffAvailable: Number.MAX_SAFE_INTEGER,
      },
      cfg,
      baseTypesCfg
    );
    const plus = mods.extra.baseSharePlusPct ?? 0;
    if (plus !== 0) {
      const shift =
        plus > 0
          ? Math.min(splitNationPct, plus)
          : Math.max(-splitBasePct, plus);
      splitBasePct += shift;
    }
  }
  return Math.max(0, Math.min(100, splitBasePct));
}

export function updateEnemyFundAndLedger(
  pilot: PilotAccount,
  deltaFund: number,
  month: number,
  nationCfg: ReturnType<typeof sanitizeNationConfig>,
  ledgerDelta?: { income?: number; subsidy?: number; spent?: number }
): PilotAccount {
  const baseFoe =
    pilot.enemyFaction ??
    initEnemyFactionState({
      seed: pilot.name || 'DEFAULT_WORLD',
      baseStates: pilot.baseStates,
      nationCfg,
      month,
    });
  const prevFund = Math.max(0, Math.round(baseFoe.fund ?? baseFoe.fundCr ?? 0));
  const nextFund = Math.max(0, Math.round(prevFund + deltaFund));
  let nextLedger = baseFoe.fundLedger;
  if (
    ledgerDelta &&
    ((ledgerDelta.income ?? 0) > 0 ||
      (ledgerDelta.subsidy ?? 0) > 0 ||
      (ledgerDelta.spent ?? 0) > 0)
  ) {
    const prevRows: EnemyFundLedgerEntry[] = Array.isArray(baseFoe.fundLedger)
      ? baseFoe.fundLedger
      : [];
    const safeMonth = Math.max(0, Math.floor(month));
    const inc = Math.max(0, Math.round(ledgerDelta.income ?? 0));
    const sub = Math.max(0, Math.round(ledgerDelta.subsidy ?? 0));
    const sp = Math.max(0, Math.round(ledgerDelta.spent ?? 0));
    const idx = prevRows.findIndex((r) => r.month === safeMonth);
    const merged =
      idx >= 0
        ? prevRows.map((r, i) =>
            i === idx
              ? {
                  ...r,
                  income: r.income + inc,
                  subsidy: r.subsidy + sub,
                  spent: r.spent + sp,
                }
              : r
          )
        : [
            ...prevRows,
            { month: safeMonth, income: inc, upkeep: 0, spent: sp, subsidy: sub },
          ];
    nextLedger = merged.slice(-ENEMY_FUND_LEDGER_CAP);
  }
  return {
    ...pilot,
    enemyFaction: {
      ...baseFoe,
      fund: nextFund,
      ...(baseFoe.fundCr !== undefined ? { fundCr: nextFund } : {}),
      ...(nextLedger !== undefined ? { fundLedger: nextLedger } : {}),
    },
  };
}

/**
 * P2-7a ITEM 5: Formats one monthly GEAR production line for a producing base.
 * Example (vi): "Sản xuất GEAR: +6 (4 vào đồn trú, 2 bán +234.000 CR)"
 */
export function formatGearProductionLine(
  data: {
    made: number;
    toGarrison: number;
    sent: number;
    sold: number;
    soldCr: number;
  },
  lang: 'vi' | 'en' = 'vi'
): string {
  const parts: string[] = [];
  if (data.toGarrison > 0) {
    parts.push(
      lang === 'en'
        ? `${data.toGarrison} to garrison`
        : `${data.toGarrison} vào đồn trú`
    );
  }
  if (data.sent > 0) {
    parts.push(
      lang === 'en'
        ? `${data.sent} sent`
        : `${data.sent} chuyển tiếp`
    );
  }
  if (data.sold > 0) {
    const crText =
      lang === 'en'
        ? Math.max(0, Math.round(data.soldCr)).toLocaleString('en-US')
        : formatDotNumber(data.soldCr);
    parts.push(
      lang === 'en'
        ? `${data.sold} sold +${crText} CR`
        : `${data.sold} bán +${crText} CR`
    );
  }
  const suffix = parts.length > 0 ? ` (${parts.join(', ')})` : '';
  return lang === 'en'
    ? `GEAR produced: +${data.made}${suffix}`
    : `Sản xuất GEAR: +${data.made}${suffix}`;
}

/**
 * P2-7a ITEMS 2–5: Monthly GEAR production pass across all operational bases of
 * BOTH factions (`allied` and `hostile`; neutral bases skipped).
 * - Runs after income, upkeep, and NM mining.
 * - Produces up to `planned` units paid from base fund (+ Chợ NM purchase if missing & affordable)
 *   and faction nation subsidy (`gearSubsidy`, ledger `'gear_subsidy'`).
 * - Never pushes any base fund or nation fund below 0.
 * - Fills own garrison up to `getBaseGarrisonNeed` first; handles surplus by `'sell'` or `'send'`.
 * - Records `life.lastGearMonth` and emits one `WorldNewsEntry` per base that produced.
 */
export function applyMonthlyBaseProduction(
  pilot: PilotAccount,
  month: number,
  worldDay: number,
  adminCfg?: Partial<AdminConfig> | null,
  nodes?: readonly (SectorDefinition | ProductionNodeInput)[],
  hooks?: BaseProductionHooks,
  lanes?: readonly ProductionLaneInput[]
): MonthlyBaseProductionResult {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const prodCfg = sanitizeBaseLifeProductionConfig(baseLifeCfg.production);
  const empty: MonthlyBaseProductionResult = {
    pilot,
    worldNews: [],
    bySector: {},
    totalMade: 0,
    totalToGarrison: 0,
    totalSent: 0,
    totalSold: 0,
    totalSoldCr: 0,
    totalSubsidy: 0,
  };

  if (!prodCfg.enabled || !pilot.baseStates) {
    return empty;
  }

  const nanoCfg = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const subsidyCfg = sanitizeNationGearSubsidyConfig(nationCfg.gearSubsidy);
  const safeMonth = Math.max(1, Math.floor(Number.isFinite(month) ? month : 1));
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));

  const resolvedNodes = nodes ?? getMapNodes();
  const nodeById = new Map<string, ProductionNodeInput>();
  for (const n of resolvedNodes) {
    nodeById.set(n.id, n);
  }
  const resolvedLanes: readonly ProductionLaneInput[] =
    lanes ?? getActiveMap().lanes ?? [];
  const adj = buildAdjacency(resolvedLanes);

  const subsidyEnabled = subsidyCfg.enabled && subsidyCfg.pct > 0;
  const subsidyBudgetLeft: Record<'allied' | 'hostile', number> = {
    allied:
      subsidyCfg.budgetPerMonth > 0
        ? subsidyCfg.budgetPerMonth
        : Number.POSITIVE_INFINITY,
    hostile:
      subsidyCfg.budgetPerMonth > 0
        ? subsidyCfg.budgetPerMonth
        : Number.POSITIVE_INFINITY,
  };

  const sectorIds = Object.keys(pilot.baseStates).sort();
  let curPilot: PilotAccount = pilot;
  const worldNews: WorldNewsEntry[] = [];
  const bySector: Record<string, BaseProductionEntryResult> = {};
  let totalMade = 0;
  let totalToGarrison = 0;
  let totalSent = 0;
  let totalSold = 0;
  let totalSoldCr = 0;
  let totalSubsidy = 0;

  for (const sectorId of sectorIds) {
    const st = curPilot.baseStates?.[sectorId];
    const startLife = st?.life;
    if (!st || !startLife) continue;
    if (st.faction !== 'allied' && st.faction !== 'hostile') continue;
    if (st.status !== 'operational') continue;
    const faction: 'allied' | 'hostile' = st.faction;

    const node: ProductionNodeInput = nodeById.get(sectorId) ??
      getMapNodeById(sectorId) ?? { id: sectorId, baseType: 'outpost' };
    const baseType = node.baseType;
    const baseTypeVariant = node.baseTypeVariant;

    const planned = computePlannedGearProduction(
      sectorId,
      startLife,
      baseType,
      baseTypeVariant,
      baseLifeCfg,
      adminCfg?.baseTypes,
      hooks
    );
    if (planned <= 0) continue;

    const { gearLevel } = computeBaseGearLevel(
      curPilot,
      node,
      startLife,
      baseLifeCfg,
      adminCfg?.baseTypes
    );
    const shieldAtLv = hooks?.shieldAtLevel
      ? Math.max(0, hooks.shieldAtLevel(gearLevel, sectorId))
      : 0;
    const price = computeBaseGearUnitPrice(
      curPilot,
      node,
      startLife,
      baseLifeCfg,
      adminCfg?.baseTypes,
      shieldAtLv
    );
    const unitCr = price.cr;
    const unitNm = price.nm;

    let made = 0;
    let spentCr = 0;
    let spentNm = 0;
    let baseSubsidy = 0;

    for (let u = 0; u < planned; u += 1) {
      const latestSt = curPilot.baseStates?.[sectorId];
      const latestLife = latestSt?.life;
      if (!latestSt || !latestLife) break;

      // 1) Compute nation subsidy for this unit
      const wantedSubsidy = subsidyEnabled
        ? Math.max(0, Math.round((unitCr * subsidyCfg.pct) / 100))
        : 0;
      const availNationFund =
        faction === 'allied'
          ? Math.max(0, Math.floor(curPilot.nationFund ?? 0))
          : Math.max(
              0,
              Math.floor(
                curPilot.enemyFaction?.fund ?? curPilot.enemyFaction?.fundCr ?? 0
              )
            );
      const budgetRem = subsidyBudgetLeft[faction];
      const unitSubsidy =
        wantedSubsidy > 0 && availNationFund > 0 && budgetRem > 0
          ? Math.min(
              wantedSubsidy,
              availNationFund,
              Number.isFinite(budgetRem) ? Math.floor(budgetRem) : wantedSubsidy
            )
          : 0;
      const baseCrNeed = Math.max(0, unitCr - unitSubsidy);

      // 2) Check NM stock; if missing, check whether base fund covers buying missing NM at Chợ + baseCrNeed
      const curFund = Math.max(0, Math.floor(latestLife.fund));
      const curNm = Math.max(0, Math.floor(latestLife.nmStock ?? 0));
      const missingNm = Math.max(0, unitNm - curNm);
      let crSpentBuyingNm = 0;

      if (missingNm > 0) {
        if (!nanoCfg.enabled) break;
        const crForNm = computeMinCrToBuyNm(
          missingNm,
          nanoCfg.crPerNm,
          nanoCfg.marketFeePct
        );
        if (crForNm === null) break;
        if (curFund < baseCrNeed + crForNm) break;

        const buyRes = exchangeAtMarket(
          curPilot,
          sectorId,
          'cr',
          'nm',
          crForNm,
          'government',
          {
            baseLife: baseLifeCfg,
            nation: nationCfg,
            baseTypes: adminCfg?.baseTypes,
          },
          {
            month: safeMonth,
            worldDay: safeDay,
            baseType,
            skipCapCheck: true,
          }
        );
        if (!buyRes.ok) break;
        curPilot = buyRes.pilot;
        crSpentBuyingNm = buyRes.spent;
      } else if (curFund < baseCrNeed) {
        break;
      }

      // Re-read after potential market purchase and verify stock & fund
      const postBuySt = curPilot.baseStates?.[sectorId];
      const postBuyLife = postBuySt?.life;
      if (!postBuySt || !postBuyLife) break;
      const postFund = Math.max(0, Math.floor(postBuyLife.fund));
      const postNm = Math.max(0, Math.floor(postBuyLife.nmStock ?? 0));
      if (postFund < baseCrNeed || postNm < unitNm) break;

      // 3) Deduct base CR + NM
      const nextFund = Math.max(0, Math.round(postBuyLife.fund - baseCrNeed));
      const nextNm = Math.max(0, Math.round(postNm - unitNm));
      curPilot = {
        ...curPilot,
        baseStates: {
          ...curPilot.baseStates,
          [sectorId]: {
            ...postBuySt,
            life: {
              ...postBuyLife,
              fund: nextFund,
              nmStock: nextNm,
            },
          },
        },
      };

      // 4) Deduct nation subsidy
      if (unitSubsidy > 0) {
        if (faction === 'allied') {
          curPilot = {
            ...curPilot,
            nationFund: Math.max(
              0,
              Math.round((curPilot.nationFund ?? 0) - unitSubsidy)
            ),
          };
        } else {
          curPilot = updateEnemyFundAndLedger(
            curPilot,
            -unitSubsidy,
            safeMonth,
            nationCfg
          );
        }
        if (Number.isFinite(subsidyBudgetLeft[faction])) {
          subsidyBudgetLeft[faction] = Math.max(
            0,
            subsidyBudgetLeft[faction] - unitSubsidy
          );
        }
        baseSubsidy += unitSubsidy;
      }

      made += 1;
      spentCr += baseCrNeed + crSpentBuyingNm;
      spentNm += unitNm;
    }

    if (made <= 0) continue;

    // Record nation subsidy ledger entry (one per producing base)
    if (baseSubsidy > 0) {
      if (faction === 'allied') {
        curPilot = {
          ...curPilot,
          nationLedger: appendNationLedger(
            curPilot.nationLedger,
            {
              day: safeDay,
              kind: 'gear_subsidy',
              amount: -baseSubsidy,
              sectorId,
            },
            nationCfg.ledgerSize
          ),
        };
      } else {
        curPilot = updateEnemyFundAndLedger(curPilot, 0, safeMonth, nationCfg, {
          subsidy: baseSubsidy,
        });
      }
    }

    // ITEM 4: Fill own garrison up to its cap first
    const afterPaySt = curPilot.baseStates?.[sectorId];
    const afterPayLife = afterPaySt?.life;
    if (!afterPaySt || !afterPayLife) continue;

    const gearMarketCfg = sanitizeGearMarketConfig(adminCfg?.gearMarket);
    let toGarrison = 0;
    let sent = 0;
    let sold = 0;
    let soldCr = 0;

    if (gearMarketCfg.enabled) {
      // GEAR-ECON-ALL PART A: production goes into Kho GEAR:
      // fill own garrison gap -> store in kho (reserve -> offer) -> full sells oldest surplus at current price.
      const dep = depositProducedGearToWarehouse(
        curPilot,
        sectorId,
        gearLevel,
        made,
        safeDay,
        adminCfg,
        node
      );
      curPilot = dep.pilot;
      toGarrison = dep.toGarrison;
      sold = dep.overflowSold;
      soldCr = dep.overflowSoldCr;
    } else {
      const cap = getBaseGarrisonNeed(afterPayLife, baseType, baseLifeCfg);
      const curGarrisonTotal = getGarrisonPoolTotal(afterPayLife);
      const room = Math.max(0, cap - curGarrisonTotal);
      toGarrison = Math.min(made, room);

      if (toGarrison > 0) {
        const gPool = getBaseGroupPool(afterPayLife, 'garrison');
        const nextLifeWithGarrison = setBaseGroupPool(afterPayLife, 'garrison', {
          ...gPool,
          ready: Math.max(0, Math.floor(gPool.ready)) + toGarrison,
        });
        curPilot = {
          ...curPilot,
          baseStates: {
            ...curPilot.baseStates,
            [sectorId]: {
              ...afterPaySt,
              life: nextLifeWithGarrison,
            },
          },
        };
      }

      let surplus = made - toGarrison;

      // Surplus mode 'send': moveBaseGear to nearest same-faction bases below garrison cap
      if (surplus > 0 && prodCfg.surplusMode === 'send') {
        const opposingFaction: BaseFaction =
          faction === 'allied' ? 'hostile' : 'allied';
        const distMap = computeHopDistances(
          sectorId,
          adj,
          curPilot,
          opposingFaction
        );

        const candidates: Array<{ id: string; dist: number; room: number }> = [];
        for (const otherId of sectorIds) {
          if (otherId === sectorId) continue;
          const otherSt = curPilot.baseStates?.[otherId];
          const otherLife = otherSt?.life;
          if (!otherSt || !otherLife) continue;
          if (otherSt.faction !== faction || otherSt.status !== 'operational') continue;
          const d = distMap.get(otherId);
          if (d === undefined) continue;
          const otherNode = nodeById.get(otherId) ?? getMapNodeById(otherId);
          const otherCap = getBaseGarrisonNeed(
            otherLife,
            otherNode?.baseType ?? 'outpost',
            baseLifeCfg
          );
          const otherCur =
            getGarrisonPoolTotal(otherLife) +
            getInFlightGarrisonTransfersTo(curPilot, otherId);
          const otherRoom = Math.max(0, otherCap - otherCur);
          if (otherRoom > 0) {
            candidates.push({ id: otherId, dist: d, room: otherRoom });
          }
        }
        candidates.sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id));

        for (const cand of candidates) {
          if (surplus <= 0) break;
          const sendCount = Math.min(surplus, cand.room);
          if (sendCount <= 0) continue;

          // Place surplus units transiently in source garrison so moveBaseGear deducts them into a transfer
          const srcSt = curPilot.baseStates?.[sectorId];
          const srcLife = srcSt?.life;
          if (!srcSt || !srcLife) break;
          const srcPool = getBaseGroupPool(srcLife, 'garrison');
          const stagedPilot: PilotAccount = {
            ...curPilot,
            baseStates: {
              ...curPilot.baseStates,
              [sectorId]: {
                ...srcSt,
                life: setBaseGroupPool(srcLife, 'garrison', {
                  ...srcPool,
                  ready: Math.max(0, Math.floor(srcPool.ready)) + sendCount,
                }),
              },
            },
          };

          const moveRes = moveBaseGear(
            stagedPilot,
            sectorId,
            cand.id,
            'garrison',
            sendCount,
            safeDay,
            {
              ...adminCfg,
              baseLife: baseLifeCfg,
              nation: nationCfg,
            },
            { orderedBy: 'auto' }
          );
          if (moveRes.ok) {
            curPilot = moveRes.pilot;
            sent += sendCount;
            surplus -= sendCount;
          }
        }
      }

      // Remaining surplus is sold
      sold = surplus;
      if (sold > 0) {
        const saleNodeEffectRows = curPilot.baseStates?.[sectorId]?.life?.effectRows;
        const saleMult = hooks?.saleMult
          ? Math.max(0, hooks.saleMult(node))
          : getGearSaleMult(
              saleNodeEffectRows
                ? { ...node, effectRows: saleNodeEffectRows }
                : node
            );
        const unitSaleCr = Math.max(
          0,
          Math.round(((unitCr * prodCfg.saleMultPct) / 100) * saleMult)
        );
        soldCr = sold * unitSaleCr;

        if (soldCr > 0) {
          const curStForSale = curPilot.baseStates?.[sectorId];
          const curLifeForSale = curStForSale?.life;
          if (curStForSale && curLifeForSale) {
            const splitBasePct = computeSaleSplitPct(
              curLifeForSale,
              node,
              baseLifeCfg,
              adminCfg?.baseTypes
            );
            const baseShare = Math.round((soldCr * splitBasePct) / 100);
            const nationShare = Math.max(0, soldCr - baseShare);

            if (baseShare > 0) {
              curPilot = {
                ...curPilot,
                baseStates: {
                  ...curPilot.baseStates,
                  [sectorId]: {
                    ...curStForSale,
                    life: {
                      ...curLifeForSale,
                      fund: Math.max(0, Math.round(curLifeForSale.fund + baseShare)),
                    },
                  },
                },
              };
            }
            if (nationShare > 0) {
              if (faction === 'allied') {
                curPilot = {
                  ...curPilot,
                  nationFund: Math.max(
                    0,
                    Math.round((curPilot.nationFund ?? 0) + nationShare)
                  ),
                  nationLedger: appendNationLedger(
                    curPilot.nationLedger,
                    {
                      day: safeDay,
                      kind: 'income',
                      amount: nationShare,
                      sectorId,
                    },
                    nationCfg.ledgerSize
                  ),
                };
              } else {
                curPilot = updateEnemyFundAndLedger(
                  curPilot,
                  nationShare,
                  safeMonth,
                  nationCfg,
                  { income: nationShare }
                );
              }
            }
          }
        }
      }
    }

    // ITEM 5: Save lastGearMonth on base life & emit one monthly news line
    const finalSt = curPilot.baseStates?.[sectorId];
    const finalLife = finalSt?.life;
    if (finalSt && finalLife) {
      const lastGearMonth: BaseLifeLastGearMonth = {
        made,
        toGarrison,
        sent,
        sold,
        spentCr,
        spentNm,
        subsidy: baseSubsidy,
      };
      curPilot = {
        ...curPilot,
        baseStates: {
          ...curPilot.baseStates,
          [sectorId]: {
            ...finalSt,
            life: {
              ...finalLife,
              lastGearMonth,
            },
          },
        },
      };
    }

    worldNews.push({
      day: safeDay,
      kind: 'economy',
      sectorId,
      params: {
        type: 'gear_production',
        faction,
        made,
        toGarrison,
        sent,
        sold,
        soldCr,
        spentCr,
        spentNm,
        subsidy: baseSubsidy,
      },
    });

    bySector[sectorId] = {
      sectorId,
      faction,
      gearLevel,
      unitCr,
      unitNm,
      planned,
      made,
      toGarrison,
      sent,
      sold,
      soldCr,
      spentCr,
      spentNm,
      subsidy: baseSubsidy,
    };
    totalMade += made;
    totalToGarrison += toGarrison;
    totalSent += sent;
    totalSold += sold;
    totalSoldCr += soldCr;
    totalSubsidy += baseSubsidy;
  }

  return {
    pilot: curPilot,
    worldNews,
    bySector,
    totalMade,
    totalToGarrison,
    totalSent,
    totalSold,
    totalSoldCr,
    totalSubsidy,
  };
}
