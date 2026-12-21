import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseSiegeConfig,
  BaseTypesConfig,
  BattleKind,
  FactionNationBuffsState,
  NationBuffEffectItem,
  NationBuffId,
  NationBuffsConfig,
  NationBuffsView,
  NationBuffViewRow,
  PilotAccount,
  PilotNationBuffsState,
  WorldNewsEntry,
} from '../types/game';
import { getEnemyNationName } from '../utils/battleDisplay';
import {
  buildPolicyEffectItems,
  formatEffectDisplayLabel,
  formatEffectDisplayValue,
  getEffectDirection,
  getEffectPolarity,
} from './baseEffects';
import { getBaseSiege } from './baseSiege';
import { getSectorFaction } from './frontline';
import {
  formatPolicyDisplayName,
  getActivePolicyEntriesForSide,
  getAlliedNationName,
} from './nationPolicies';

export const NATION_BUFFS_NUM_MAX = 999_999_999;

export const DEFAULT_NATION_BUFFS_CONFIG: NationBuffsConfig = {
  switchOn: true,
  floorPct: 10,
  guard: {
    triggerAvgPct: 70,
    gainDefend: 1,
    gainLost: 3,
    rankMax: 30,
    defFirstPct: 10,
    defPerRankPct: 5,
    alertRankMult: 200,
    repairTimePct: -50,
    repairExtraPer5Pct: -10,
    repairMaxPct: -90,
  },
  support: {
    rankMax: 10,
    recruitPctPerRank: -10,
    repairTimePctPerRank: -10,
    frontFundPctPerRank: 5,
    hauThuanGainPctPerRank: 10,
  },
  momentum: {
    rankMax: 5,
    atkPctPerRank: 3,
    idleMonths: 3,
  },
  revenge: {
    rankMax: 5,
    cmdAtkPct: 6,
    cmdHpPct: 6,
    cmdExpPct: 10,
    sideAtkPct: 3,
    sideHpPct: 3,
    sideExpPct: 5,
  },
};

export function cloneNationBuffsConfig(
  cfg: NationBuffsConfig = DEFAULT_NATION_BUFFS_CONFIG
): NationBuffsConfig {
  return {
    switchOn: cfg.switchOn,
    floorPct: cfg.floorPct,
    guard: { ...cfg.guard },
    support: { ...cfg.support },
    momentum: { ...cfg.momentum },
    revenge: { ...cfg.revenge },
  };
}

function clampNum(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  return Math.round(clampNum(raw, fallback, min, max));
}

export function sanitizeNationBuffsConfig(
  raw?: Partial<NationBuffsConfig> | null
): NationBuffsConfig {
  const def = DEFAULT_NATION_BUFFS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneNationBuffsConfig(def);
  }
  const g =
    raw.guard && typeof raw.guard === 'object'
      ? (raw.guard as Partial<NationBuffsConfig['guard']>)
      : {};
  const s =
    raw.support && typeof raw.support === 'object'
      ? (raw.support as Partial<NationBuffsConfig['support']>)
      : {};
  const m =
    raw.momentum && typeof raw.momentum === 'object'
      ? (raw.momentum as Partial<NationBuffsConfig['momentum']>)
      : {};
  const r =
    raw.revenge && typeof raw.revenge === 'object'
      ? (raw.revenge as Partial<NationBuffsConfig['revenge']>)
      : {};

  return {
    switchOn: typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    floorPct: clampNum(raw.floorPct, def.floorPct, 0, 100),
    guard: {
      triggerAvgPct: clampNum(g.triggerAvgPct, def.guard.triggerAvgPct, 0, 100),
      gainDefend: clampInt(g.gainDefend, def.guard.gainDefend, 0, NATION_BUFFS_NUM_MAX),
      gainLost: clampInt(g.gainLost, def.guard.gainLost, 0, NATION_BUFFS_NUM_MAX),
      rankMax: clampInt(g.rankMax, def.guard.rankMax, 0, NATION_BUFFS_NUM_MAX),
      defFirstPct: clampNum(g.defFirstPct, def.guard.defFirstPct, 0, 100),
      defPerRankPct: clampNum(g.defPerRankPct, def.guard.defPerRankPct, 0, 100),
      alertRankMult: clampNum(g.alertRankMult, def.guard.alertRankMult, 0, NATION_BUFFS_NUM_MAX),
      repairTimePct: clampNum(g.repairTimePct, def.guard.repairTimePct, -100, 100),
      repairExtraPer5Pct: clampNum(g.repairExtraPer5Pct, def.guard.repairExtraPer5Pct, -100, 100),
      repairMaxPct: clampNum(g.repairMaxPct, def.guard.repairMaxPct, -100, 100),
    },
    support: {
      rankMax: clampInt(s.rankMax, def.support.rankMax, 0, NATION_BUFFS_NUM_MAX),
      recruitPctPerRank: clampNum(s.recruitPctPerRank, def.support.recruitPctPerRank, -100, 100),
      repairTimePctPerRank: clampNum(
        s.repairTimePctPerRank,
        def.support.repairTimePctPerRank,
        -100,
        100
      ),
      frontFundPctPerRank: clampNum(s.frontFundPctPerRank, def.support.frontFundPctPerRank, 0, 100),
      hauThuanGainPctPerRank: clampNum(
        s.hauThuanGainPctPerRank,
        def.support.hauThuanGainPctPerRank,
        0,
        100
      ),
    },
    momentum: {
      rankMax: clampInt(m.rankMax, def.momentum.rankMax, 0, NATION_BUFFS_NUM_MAX),
      atkPctPerRank: clampNum(m.atkPctPerRank, def.momentum.atkPctPerRank, 0, 100),
      idleMonths: clampInt(m.idleMonths, def.momentum.idleMonths, 1, NATION_BUFFS_NUM_MAX),
    },
    revenge: {
      rankMax: clampInt(r.rankMax, def.revenge.rankMax, 0, NATION_BUFFS_NUM_MAX),
      cmdAtkPct: clampNum(r.cmdAtkPct, def.revenge.cmdAtkPct, 0, 100),
      cmdHpPct: clampNum(r.cmdHpPct, def.revenge.cmdHpPct, 0, 100),
      cmdExpPct: clampNum(r.cmdExpPct, def.revenge.cmdExpPct, 0, 100),
      sideAtkPct: clampNum(r.sideAtkPct, def.revenge.sideAtkPct, 0, 100),
      sideHpPct: clampNum(r.sideHpPct, def.revenge.sideHpPct, 0, 100),
      sideExpPct: clampNum(r.sideExpPct, def.revenge.sideExpPct, 0, 100),
    },
  };
}

export function createDefaultFactionNationBuffs(): FactionNationBuffsState {
  return {
    guard: { rank: 0, battleThisMonth: false },
    support: { rank: 0 },
    momentum: { rank: 0, idle: 0 },
  };
}

export function createDefaultPilotNationBuffs(): PilotNationBuffsState {
  return {
    ally: createDefaultFactionNationBuffs(),
    enemy: createDefaultFactionNationBuffs(),
  };
}

function sanitizeFactionState(
  raw: unknown,
  cfg: NationBuffsConfig
): FactionNationBuffsState {
  const def = createDefaultFactionNationBuffs();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const obj = raw as Record<string, unknown>;
  const rawG =
    obj.guard && typeof obj.guard === 'object'
      ? (obj.guard as Record<string, unknown>)
      : {};
  const rawS =
    obj.support && typeof obj.support === 'object'
      ? (obj.support as Record<string, unknown>)
      : {};
  const rawM =
    obj.momentum && typeof obj.momentum === 'object'
      ? (obj.momentum as Record<string, unknown>)
      : {};
  const capturedThisMonth = rawM.capturedThisMonth === true;
  return {
    guard: {
      rank: clampInt(rawG.rank, 0, 0, Math.max(0, cfg.guard.rankMax)),
      battleThisMonth: rawG.battleThisMonth === true,
    },
    support: {
      rank: clampInt(rawS.rank, 0, 0, Math.max(0, cfg.support.rankMax)),
    },
    momentum: {
      rank: clampInt(rawM.rank, 0, 0, Math.max(0, cfg.momentum.rankMax)),
      idle: clampInt(rawM.idle, 0, 0, NATION_BUFFS_NUM_MAX),
      ...(capturedThisMonth ? { capturedThisMonth: true } : {}),
    },
  };
}

export function sanitizePilotNationBuffs(
  raw: unknown,
  rawCfg?: Partial<NationBuffsConfig> | null
): PilotNationBuffsState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  const obj = raw as Record<string, unknown>;
  return {
    ally: sanitizeFactionState(obj.ally, cfg),
    enemy: sanitizeFactionState(obj.enemy, cfg),
  };
}

export function sanitizeRevengeStreak(
  raw: unknown,
  rawCfg?: Partial<NationBuffsConfig> | null
): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  const clamped = clampInt(raw, 0, 0, Math.max(0, cfg.revenge.rankMax));
  return clamped > 0 ? clamped : undefined;
}

export function getPilotNationBuffs(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  rawCfg?: Partial<NationBuffsConfig> | null
): PilotNationBuffsState {
  return (
    sanitizePilotNationBuffs(pilot?.nationBuffs, rawCfg) ??
    createDefaultPilotNationBuffs()
  );
}

/**
 * BR-5 / BR-15 common decay rule: R1 -> 0, R>1 -> ceil(rank / 2).
 */
export function halveNationBuffRank(rank: number): number {
  const safe = Math.max(0, Math.floor(rank));
  if (safe <= 1) return 0;
  return Math.ceil(safe / 2);
}

/**
 * ITEM 6 — Global floor for every cost, price, or duration % reduction.
 * All reductions add into `totalPct` first (e.g. -90 + -50 = -140), then floored to `floorPct`% of baseValue.
 */
export function applyReductionFloor(
  baseValue: number,
  totalPct: number,
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  const safeBase = Number.isFinite(baseValue) ? Math.max(0, baseValue) : 0;
  if (safeBase <= 0) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  const safePct = Number.isFinite(totalPct) ? totalPct : 0;
  const floorVal = safeBase * (cfg.floorPct / 100);
  const reducedVal = safeBase * (1 + safePct / 100);
  return Math.max(floorVal, reducedVal);
}

export type RecallFleetsToCapitalHandler = (
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  sectorId: string,
  currentDay?: number
) => PilotAccount;

// Hoisted `var` without initializer avoids ESM circular-import TDZ if fleetCommand registers before this module finishes evaluating.
// eslint-disable-next-line no-var
var recallFleetsHandler: RecallFleetsToCapitalHandler | null | undefined;

export function registerRecallFleetsToCapitalHandler(
  handler: RecallFleetsToCapitalHandler | null
): void {
  recallFleetsHandler = handler;
}

/**
 * ITEM 2 — BR-18 hook: delegates to registered BR-18b fleet recall handler when loaded.
 */
export function recallFleetsToCapital(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  sectorId: string,
  currentDay?: number
): PilotAccount {
  if (recallFleetsHandler) {
    return recallFleetsHandler(pilot, faction, sectorId, currentDay);
  }
  return pilot;
}

function factionKey(faction: 'allied' | 'hostile'): 'ally' | 'enemy' {
  return faction === 'allied' ? 'ally' : 'enemy';
}

export function isCapitalSector(sectorId: string): boolean {
  return getMapNodeById(sectorId)?.baseType === 'capital';
}

export function isCapitalHeldByFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile'
): boolean {
  return isCapitalSector(sectorId) && getSectorFaction(pilot, sectorId) === faction;
}

export function findFactionCapitalSectorId(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile'
): string | null {
  for (const node of getMapNodes()) {
    if (node.baseType === 'capital' && getSectorFaction(pilot, node.id) === faction) {
      return node.id;
    }
  }
  return null;
}

export function countFactionBases(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile'
): number {
  let count = 0;
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) === faction) {
      count += 1;
    }
  }
  return count;
}

export function computeSupportTargetRank(
  basesHeld: number,
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  const rankMax = Math.max(0, cfg.support.rankMax);
  if (rankMax <= 0) return 0;
  const raw = rankMax + 1 - Math.max(0, Math.floor(basesHeld));
  if (raw < 1) return 0;
  return Math.min(rankMax, raw);
}

// ---------------------------------------------------------------------------
// Effect Getters
// ---------------------------------------------------------------------------

export function getGuardDefBonusPct(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationBuffs'> | null | undefined,
  sectorId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  if (!isCapitalHeldByFaction(pilot, sectorId, faction)) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].guard.rank;
  if (rank <= 0) return 0;
  return cfg.guard.defFirstPct + cfg.guard.defPerRankPct * (rank - 1);
}

export function getGuardCapitalRepairPct(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationBuffs'> | null | undefined,
  sectorId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  if (!isCapitalHeldByFaction(pilot, sectorId, faction)) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].guard.rank;
  if (rank <= 0) return 0;
  const raw =
    cfg.guard.repairTimePct +
    cfg.guard.repairExtraPer5Pct * Math.floor(rank / 5);
  return cfg.guard.repairMaxPct <= 0
    ? Math.max(cfg.guard.repairMaxPct, raw)
    : Math.min(cfg.guard.repairMaxPct, raw);
}

export function getGuardAlertRankMult(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationBuffs'> | null | undefined,
  sectorId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 1;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 1;
  if (!isCapitalHeldByFaction(pilot, sectorId, faction)) return 1;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].guard.rank;
  if (rank <= 0) return 1;
  return Math.max(0, cfg.guard.alertRankMult / 100);
}

export function getSupportRecruitCostPct(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].support.rank;
  if (rank <= 0) return 0;
  return cfg.support.recruitPctPerRank * rank;
}

export function getSupportRepairTimePct(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].support.rank;
  if (rank <= 0) return 0;
  return cfg.support.repairTimePctPerRank * rank;
}

export function getSupportFrontFundPct(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].support.rank;
  if (rank <= 0) return 0;
  return cfg.support.frontFundPctPerRank * rank;
}

export function getSupportHauThuanRankMult(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 1;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 1;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].support.rank;
  if (rank <= 0) return 1;
  return Math.max(0, 1 + (cfg.support.hauThuanGainPctPerRank * rank) / 100);
}

/**
 * Combined signed % repair-time modifier from Nation Buffs (capital Guard + global Support).
 */
export function getNationBuffsRepairTimePct(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationBuffs'> | null | undefined,
  sectorId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  return (
    getGuardCapitalRepairPct(pilot, sectorId, faction, rawCfg) +
    getSupportRepairTimePct(pilot, faction, rawCfg)
  );
}

export function getMomentumAssaultAtkPct(
  pilot: Pick<PilotAccount, 'nationBuffs'> | null | undefined,
  faction: 'allied' | 'hostile',
  battleKind: BattleKind,
  rawCfg?: Partial<NationBuffsConfig> | null
): number {
  if (!pilot) return 0;
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const isFactionAssaulting =
    (faction === 'allied' && battleKind === 'assault') ||
    (faction === 'hostile' && battleKind === 'defend');
  if (!isFactionAssaulting) return 0;
  const rank = getPilotNationBuffs(pilot, cfg)[factionKey(faction)].momentum.rank;
  if (rank <= 0) return 0;
  return cfg.momentum.atkPctPerRank * rank;
}

export interface RevengeBattleBonus {
  rank: number;
  cmdAtkPct: number;
  cmdHpPct: number;
  cmdExpPct: number;
  sideAtkPct: number;
  sideHpPct: number;
  sideExpPct: number;
}

export function getRevengeBattleBonus(
  pilot: Pick<PilotAccount, 'revengeStreak'> | null | undefined,
  rawCfg?: Partial<NationBuffsConfig> | null
): RevengeBattleBonus {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!pilot || !cfg.switchOn) {
    return {
      rank: 0,
      cmdAtkPct: 0,
      cmdHpPct: 0,
      cmdExpPct: 0,
      sideAtkPct: 0,
      sideHpPct: 0,
      sideExpPct: 0,
    };
  }
  const rank = clampInt(pilot.revengeStreak, 0, 0, Math.max(0, cfg.revenge.rankMax));
  if (rank <= 0) {
    return {
      rank: 0,
      cmdAtkPct: 0,
      cmdHpPct: 0,
      cmdExpPct: 0,
      sideAtkPct: 0,
      sideHpPct: 0,
      sideExpPct: 0,
    };
  }
  return {
    rank,
    cmdAtkPct: cfg.revenge.cmdAtkPct * rank,
    cmdHpPct: cfg.revenge.cmdHpPct * rank,
    cmdExpPct: cfg.revenge.cmdExpPct * rank,
    sideAtkPct: cfg.revenge.sideAtkPct * rank,
    sideHpPct: cfg.revenge.sideHpPct * rank,
    sideExpPct: cfg.revenge.sideExpPct * rank,
  };
}

export interface NationBuffsBattleSideBonus {
  atkPct: number;
  defPct: number;
  hpPct: number;
}

/**
 * Computes Nation Buffs stat bonuses for a battle side (Guard DEF at capital + Momentum ATK on assault + Revenge for ally units).
 * Note: For Revenge, `forPlayerUnit = true` gives cmdAtkPct/cmdHpPct, `forPlayerUnit = false` gives sideAtkPct/sideHpPct.
 * Capital guardian ship (BR-16) is excluded from Guard DEF via `isCapitalGuardian = true`.
 */
export function getNationBuffsBattleSideBonus(
  pilot: PilotAccount,
  sectorId: string,
  battleKind: BattleKind,
  side: 'ally' | 'enemy',
  opts?: {
    forPlayerUnit?: boolean;
    isCapitalGuardian?: boolean;
    includeRevenge?: boolean;
    nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  }
): NationBuffsBattleSideBonus {
  const cfg = sanitizeNationBuffsConfig(opts?.nationBuffsCfg);
  if (!cfg.switchOn) {
    return { atkPct: 0, defPct: 0, hpPct: 0 };
  }
  const faction: 'allied' | 'hostile' = side === 'ally' ? 'allied' : 'hostile';
  const defPct = opts?.isCapitalGuardian
    ? 0
    : getGuardDefBonusPct(pilot, sectorId, faction, cfg);
  let atkPct = getMomentumAssaultAtkPct(pilot, faction, battleKind, cfg);
  let hpPct = 0;

  if (side === 'ally' && opts?.includeRevenge !== false) {
    const rev = getRevengeBattleBonus(pilot, cfg);
    if (rev.rank > 0) {
      if (opts?.forPlayerUnit) {
        atkPct += rev.cmdAtkPct;
        hpPct += rev.cmdHpPct;
      } else {
        atkPct += rev.sideAtkPct;
        hpPct += rev.sideHpPct;
      }
    }
  }

  return { atkPct, defPct, hpPct };
}

// ---------------------------------------------------------------------------
// News Helper
// ---------------------------------------------------------------------------

function buildNationBuffTransitionNews(
  day: number,
  buffId: NationBuffId,
  faction: 'allied' | 'hostile',
  sectorId: string,
  fromRank: number,
  toRank: number
): WorldNewsEntry | null {
  if (fromRank === toRank) return null;
  let phase: 'on' | 'change' | 'off' | null = null;
  if (fromRank <= 0 && toRank > 0) {
    phase = 'on';
  } else if (fromRank > 0 && toRank <= 0) {
    phase = 'off';
  } else if (Math.abs(toRank - fromRank) >= 3) {
    phase = 'change';
  }
  if (!phase) return null;
  return {
    day: Math.max(0, Math.floor(day)),
    kind: 'nation_buff',
    sectorId,
    params: {
      buffId,
      faction,
      phase,
      fromRank,
      toRank,
    },
  };
}

function appendNationBuffNews(
  pilot: PilotAccount,
  entries: WorldNewsEntry[],
  newsSize?: number
): PilotAccount {
  if (entries.length === 0) return pilot;
  const cap =
    typeof newsSize === 'number' && Number.isFinite(newsSize)
      ? Math.max(0, Math.floor(newsSize))
      : 50;
  const merged = [...(pilot.worldNews ?? []), ...entries];
  const nextWorldNews =
    cap === 0 ? [] : merged.length > cap ? merged.slice(merged.length - cap) : merged;
  return {
    ...pilot,
    worldNews: nextWorldNews,
  };
}

// ---------------------------------------------------------------------------
// State Transitions
// ---------------------------------------------------------------------------

export interface NationBuffMutationResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * ITEM 2 — Record a defence battle at a capital for `holderFaction`.
 * - If defender lost: turns Guard ON (0 -> gainLost) or adds +gainLost (capped at rankMax), marks battleThisMonth=true.
 * - If defender won AND Guard is already ON: adds +gainDefend (capped at rankMax), marks battleThisMonth=true.
 */
export function recordCapitalDefenceBattle(
  pilot: PilotAccount,
  sectorId: string,
  holderFaction: 'allied' | 'hostile',
  defenderWon: boolean,
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn || !isCapitalSector(sectorId)) {
    return { pilot, news: [] };
  }
  const state = getPilotNationBuffs(pilot, cfg);
  const key = factionKey(holderFaction);
  const prevRank = state[key].guard.rank;

  let nextRank = prevRank;
  let nextBattleThisMonth = state[key].guard.battleThisMonth;

  if (!defenderWon) {
    nextRank = Math.min(cfg.guard.rankMax, prevRank + cfg.guard.gainLost);
    nextBattleThisMonth = true;
  } else if (prevRank > 0) {
    nextRank = Math.min(cfg.guard.rankMax, prevRank + cfg.guard.gainDefend);
    nextBattleThisMonth = true;
  } else {
    return { pilot, news: [] };
  }

  const turnedOnGuard = prevRank === 0 && nextRank > 0;

  const nextState: PilotNationBuffsState = {
    ...state,
    [key]: {
      ...state[key],
      guard: {
        rank: nextRank,
        battleThisMonth: nextBattleThisMonth,
      },
    },
  };

  const news: WorldNewsEntry[] = [];
  const entry = buildNationBuffTransitionNews(
    day,
    'guard',
    holderFaction,
    sectorId,
    prevRank,
    nextRank
  );
  if (entry) news.push(entry);

  let nextPilot: PilotAccount = {
    ...pilot,
    nationBuffs: nextState,
  };
  if (turnedOnGuard) {
    nextPilot = recallFleetsToCapital(nextPilot, holderFaction, sectorId, day);
  }
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

/**
 * ITEM 2 — Daily check for each capital: if avg(HP%, shield%) < triggerAvgPct and Guard is OFF, turn ON at R1.
 */
export function checkDailyCapitalGuardTrigger(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  siegeCfg?: Partial<BaseSiegeConfig> | null,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn || cfg.guard.rankMax <= 0) {
    return { pilot, news: [] };
  }
  const state = getPilotNationBuffs(pilot, cfg);
  let nextState = state;
  let changed = false;
  const news: WorldNewsEntry[] = [];
  const recalledCapitals: Array<{
    holder: 'allied' | 'hostile';
    sectorId: string;
  }> = [];

  for (const node of getMapNodes()) {
    if (node.baseType !== 'capital') continue;
    const holder = getSectorFaction(pilot, node.id);
    if (holder !== 'allied' && holder !== 'hostile') continue;
    const key = factionKey(holder);
    if (nextState[key].guard.rank > 0) continue;

    const baseState = pilot.baseStates?.[node.id];
    const siege = getBaseSiege(
      baseState,
      node.baseType,
      siegeCfg,
      baseLifeCfg,
      baseTypesCfg,
      node.baseTypeVariant
    );
    const hpPct = siege.maxHp > 0 ? (siege.hp / siege.maxHp) * 100 : 100;
    const shieldPct =
      siege.maxShield > 0 ? (siege.shield / siege.maxShield) * 100 : 100;
    const avgPct = (hpPct + shieldPct) / 2;

    if (avgPct < cfg.guard.triggerAvgPct) {
      const nextRank = Math.min(cfg.guard.rankMax, 1);
      recalledCapitals.push({ holder, sectorId: node.id });
      nextState = {
        ...nextState,
        [key]: {
          ...nextState[key],
          guard: {
            ...nextState[key].guard,
            rank: nextRank,
          },
        },
      };
      changed = true;
      const entry = buildNationBuffTransitionNews(
        day,
        'guard',
        holder,
        node.id,
        0,
        nextRank
      );
      if (entry) news.push(entry);
    }
  }

  if (!changed) return { pilot, news: [] };

  let nextPilot: PilotAccount = {
    ...pilot,
    nationBuffs: nextState,
  };
  for (const target of recalledCapitals) {
    nextPilot = recallFleetsToCapital(
      nextPilot,
      target.holder,
      target.sectorId,
      day
    );
  }
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

/**
 * ITEMS 3 & 4 — Called immediately when a base changes owner (`previousFaction` -> `newFaction`).
 * - Winner (`newFaction` in allied/hostile): Momentum +1 (cap rankMax), idle = 0, capturedThisMonth = true.
 *   (Support rank does NOT drop immediately on gain — waits for month start.)
 * - Loser (`previousFaction` in allied/hostile):
 *   - Momentum drops to 0 at once (idle = 0).
 *   - Support jumps up immediately to `targetRank` if `targetRank > currentRank`.
 */
export function onNationBuffsBaseOwnerChange(
  pilot: PilotAccount,
  sectorId: string,
  previousFaction: BaseFaction,
  newFaction: BaseFaction,
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn || previousFaction === newFaction) {
    return { pilot, news: [] };
  }

  const state = getPilotNationBuffs(pilot, cfg);
  let nextState: PilotNationBuffsState = {
    ally: {
      guard: { ...state.ally.guard },
      support: { ...state.ally.support },
      momentum: { ...state.ally.momentum },
    },
    enemy: {
      guard: { ...state.enemy.guard },
      support: { ...state.enemy.support },
      momentum: { ...state.enemy.momentum },
    },
  };
  const news: WorldNewsEntry[] = [];
  let changed = false;

  if (newFaction === 'allied' || newFaction === 'hostile') {
    const key = factionKey(newFaction);
    const prevMom = nextState[key].momentum.rank;
    const nextMom = Math.min(cfg.momentum.rankMax, prevMom + 1);
    nextState[key].momentum = {
      rank: nextMom,
      idle: 0,
      capturedThisMonth: true,
    };
    changed = true;
    const entry = buildNationBuffTransitionNews(
      day,
      'momentum',
      newFaction,
      sectorId,
      prevMom,
      nextMom
    );
    if (entry) news.push(entry);
  }

  if (previousFaction === 'allied' || previousFaction === 'hostile') {
    const key = factionKey(previousFaction);
    // Momentum -> 0 at once on any base lost
    const prevMom = nextState[key].momentum.rank;
    if (prevMom > 0 || nextState[key].momentum.idle > 0 || nextState[key].momentum.capturedThisMonth) {
      nextState[key].momentum = { rank: 0, idle: 0 };
      changed = true;
      const momEntry = buildNationBuffTransitionNews(
        day,
        'momentum',
        previousFaction,
        sectorId,
        prevMom,
        0
      );
      if (momEntry) news.push(momEntry);
    }

    // Support jumps up immediately to targetRank when losing bases
    const heldAfterLoss = countFactionBases(pilot, previousFaction);
    const targetSupport = computeSupportTargetRank(heldAfterLoss, cfg);
    const prevSup = nextState[key].support.rank;
    if (targetSupport > prevSup) {
      nextState[key].support = { rank: targetSupport };
      changed = true;
      const capId = findFactionCapitalSectorId(pilot, previousFaction) ?? sectorId;
      const supEntry = buildNationBuffTransitionNews(
        day,
        'support',
        previousFaction,
        capId,
        prevSup,
        targetSupport
      );
      if (supEntry) news.push(supEntry);
    }
  }

  if (!changed) return { pilot, news: [] };

  let nextPilot: PilotAccount = {
    ...pilot,
    nationBuffs: nextState,
  };
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

/**
 * ITEM 3 helper — Syncs support rank upward immediately if basesHeld <= rankMax (e.g. initial state or direct base count setup).
 */
export function syncSupportRankUpward(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return { pilot, news: [] };
  const held = countFactionBases(pilot, faction);
  const target = computeSupportTargetRank(held, cfg);
  const state = getPilotNationBuffs(pilot, cfg);
  const key = factionKey(faction);
  const prev = state[key].support.rank;
  if (target <= prev) return { pilot, news: [] };

  const nextState: PilotNationBuffsState = {
    ...state,
    [key]: {
      ...state[key],
      support: { rank: target },
    },
  };
  const capId = findFactionCapitalSectorId(pilot, faction) ?? '';
  const news: WorldNewsEntry[] = [];
  const entry = buildNationBuffTransitionNews(day, 'support', faction, capId, prev, target);
  if (entry) news.push(entry);

  let nextPilot: PilotAccount = {
    ...pilot,
    nationBuffs: nextState,
  };
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

/**
 * ITEM 5 — Phục thù (chỉ huy only; NEVER called for BR-12 auto runs).
 * Loss or retreat -> +1 streak (cap rankMax). Win -> 0.
 */
export function recordCommanderBattleRevenge(
  pilot: PilotAccount,
  won: boolean,
  sectorId: string,
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return { pilot, news: [] };

  const prev = clampInt(pilot.revengeStreak, 0, 0, Math.max(0, cfg.revenge.rankMax));
  const next = won ? 0 : Math.min(cfg.revenge.rankMax, prev + 1);
  if (prev === next) return { pilot, news: [] };

  const news: WorldNewsEntry[] = [];
  const entry = buildNationBuffTransitionNews(day, 'revenge', 'allied', sectorId, prev, next);
  if (entry) news.push(entry);

  let nextPilot: PilotAccount = {
    ...pilot,
    revengeStreak: next > 0 ? next : undefined,
  };
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

/**
 * ITEMS 2, 3, 4 — Month-start tick for both factions (aligned with BR-5 `applyMonthlyBaseBuffDecay`).
 * - Guard: if rank > 0 and !battleThisMonth -> halve (ceil(r/2), R1->0); reset battleThisMonth = false.
 * - Support: if rank > 0 -> halve, then raise back to targetRank if targetRank >= 1 and halved < targetRank;
 *   if rank === 0 and targetRank >= 1 -> raise to targetRank.
 * - Momentum: if rank > 0:
 *     - if capturedThisMonth -> clear capturedThisMonth, idle = 0.
 *     - else idle + 1; if >= idleMonths -> halve and reset idle = 0.
 */
export function tickMonthlyNationBuffs(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<NationBuffsConfig> | null,
  opts?: { newsSize?: number; skipWorldNewsAppend?: boolean }
): NationBuffMutationResult {
  const cfg = sanitizeNationBuffsConfig(rawCfg);
  if (!cfg.switchOn) return { pilot, news: [] };

  const prevState = getPilotNationBuffs(pilot, cfg);
  const nextState: PilotNationBuffsState = {
    ally: {
      guard: { ...prevState.ally.guard },
      support: { ...prevState.ally.support },
      momentum: { ...prevState.ally.momentum },
    },
    enemy: {
      guard: { ...prevState.enemy.guard },
      support: { ...prevState.enemy.support },
      momentum: { ...prevState.enemy.momentum },
    },
  };
  const news: WorldNewsEntry[] = [];
  let changed = false;

  const factions: Array<'allied' | 'hostile'> = ['allied', 'hostile'];
  for (const faction of factions) {
    const key = factionKey(faction);
    const capId = findFactionCapitalSectorId(pilot, faction) ?? '';

    // 1) Guard
    const prevGuard = prevState[key].guard;
    if (prevGuard.rank > 0 || prevGuard.battleThisMonth) {
      const nextGuardRank = prevGuard.battleThisMonth
        ? prevGuard.rank
        : halveNationBuffRank(prevGuard.rank);
      nextState[key].guard = {
        rank: nextGuardRank,
        battleThisMonth: false,
      };
      changed = true;
      const entry = buildNationBuffTransitionNews(
        day,
        'guard',
        faction,
        capId,
        prevGuard.rank,
        nextGuardRank
      );
      if (entry) news.push(entry);
    }

    // 2) Support
    const held = countFactionBases(pilot, faction);
    const targetSup = computeSupportTargetRank(held, cfg);
    const prevSup = prevState[key].support.rank;
    let nextSup = prevSup;
    if (prevSup > 0) {
      const halved = halveNationBuffRank(prevSup);
      nextSup = targetSup >= 1 ? Math.max(halved, targetSup) : halved;
    } else if (targetSup >= 1) {
      nextSup = targetSup;
    }
    if (nextSup !== prevSup) {
      nextState[key].support = { rank: nextSup };
      changed = true;
      const entry = buildNationBuffTransitionNews(
        day,
        'support',
        faction,
        capId,
        prevSup,
        nextSup
      );
      if (entry) news.push(entry);
    }

    // 3) Momentum
    const prevMom = prevState[key].momentum;
    if (prevMom.rank > 0) {
      if (prevMom.capturedThisMonth) {
        nextState[key].momentum = {
          rank: prevMom.rank,
          idle: 0,
        };
        changed = true;
      } else {
        const nextIdle = Math.max(0, Math.floor(prevMom.idle)) + 1;
        if (nextIdle >= cfg.momentum.idleMonths) {
          const nextMomRank = halveNationBuffRank(prevMom.rank);
          nextState[key].momentum = {
            rank: nextMomRank,
            idle: 0,
          };
          changed = true;
          const entry = buildNationBuffTransitionNews(
            day,
            'momentum',
            faction,
            capId,
            prevMom.rank,
            nextMomRank
          );
          if (entry) news.push(entry);
        } else {
          nextState[key].momentum = {
            rank: prevMom.rank,
            idle: nextIdle,
          };
          changed = true;
        }
      }
    }
  }

  if (!changed) return { pilot, news: [] };

  let nextPilot: PilotAccount = {
    ...pilot,
    nationBuffs: nextState,
  };
  if (!opts?.skipWorldNewsAppend && news.length > 0) {
    nextPilot = appendNationBuffNews(nextPilot, news, opts?.newsSize);
  }
  return { pilot: nextPilot, news };
}

// ---------------------------------------------------------------------------
// ITEM 7 — Nation Buff View (TopHud Strip + PrestageDialog Line)
// ---------------------------------------------------------------------------

export function getNationBuffBaseLabel(
  buffId: NationBuffId,
  lang: 'vi' | 'en' = 'vi'
): string {
  if (lang === 'en') {
    switch (buffId) {
      case 'guard':
        return 'Capital Guard';
      case 'support':
        return 'National Support';
      case 'momentum':
        return 'Momentum';
      case 'revenge':
        return 'Vengeance';
    }
  }
  switch (buffId) {
    case 'guard':
      return 'Thủ vệ Thủ đô';
    case 'support':
      return 'Hỗ trợ Quốc gia';
    case 'momentum':
      return 'Khí thế';
    case 'revenge':
      return 'Phục thù';
  }
}

export function formatNationBuffDisplayName(
  buffId: NationBuffId,
  nationName: string,
  lang: 'vi' | 'en' = 'vi'
): string {
  const base = getNationBuffBaseLabel(buffId, lang);
  if (buffId === 'guard' || buffId === 'support') {
    return `[${nationName}] ${base}`;
  }
  return `[${nationName}] ${base}`;
}

export function resolveNationNamesForView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  lang: 'vi' | 'en' = 'vi'
): { allyNationName: string; enemyNationName: string } {
  const allyNationName = getAlliedNationName(lang);
  const enemyRaw = getEnemyNationName(pilot, adminConfig?.mapPack, getActiveMap());
  const enemyNationName =
    enemyRaw || (lang === 'en' ? 'Valdros Empire' : 'Đế quốc Valdros');
  return { allyNationName, enemyNationName };
}

function capEffectiveNegativePct(rawPct: number, floorPct: number): number {
  if (rawPct >= 0) return rawPct;
  const maxReduction = -(100 - Math.max(0, Math.min(100, floorPct)));
  return Math.max(maxReduction, rawPct);
}

function normalizeValueToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/,/g, '.')
    .replace(/\s*(điểm|pts|ngày|d)$/i, '')
    .trim();
}

export function filterExtraPolicyDownside(
  downsideText: string | undefined,
  effects: readonly NationBuffEffectItem[]
): string | undefined {
  if (!downsideText) return undefined;
  const trimmed = downsideText.trim();
  if (!trimmed) return undefined;

  const effectTokens = new Set<string>();
  for (const ef of effects) {
    const norm = normalizeValueToken(ef.valueText);
    if (norm) {
      effectTokens.add(norm);
      if (norm.startsWith('+')) {
        effectTokens.add(norm.slice(1));
      }
    }
  }

  const clauses = trimmed
    .split(/[;·]/)
    .map((part) => part.trim())
    .filter(Boolean);

  const extraClauses = clauses.filter((clause) => {
    const matches = clause.match(/x\d+(?:[.,]\d+)?|[+-]?\d+(?:[.,]\d+)?%?/gi);
    if (!matches || matches.length === 0) return true;
    const allCovered = matches.every((m) =>
      effectTokens.has(normalizeValueToken(m))
    );
    return !allCovered;
  });

  if (extraClauses.length === 0) return undefined;
  return extraClauses.join('; ');
}

/**
 * ITEM 7 — Builds visible Nation Buffs & active BR-14 policy rows for BOTH factions (intel 0: always visible).
 */
export function getNationBuffView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  lang: 'vi' | 'en' = 'vi'
): NationBuffsView {
  const cfg = sanitizeNationBuffsConfig(adminConfig?.nationBuffs);
  const { allyNationName, enemyNationName } = resolveNationNamesForView(
    pilot,
    adminConfig,
    lang
  );
  const state = getPilotNationBuffs(pilot, cfg);

  const buildFactionRows = (
    faction: 'allied' | 'hostile',
    nationName: string
  ): NationBuffViewRow[] => {
    const rows: NationBuffViewRow[] = [];
    const fState = state[factionKey(faction)];

    if (cfg.switchOn) {
      // 1) Thủ vệ Thủ đô
      if (fState.guard.rank > 0) {
        const rank = fState.guard.rank;
        const defPct = cfg.guard.defFirstPct + cfg.guard.defPerRankPct * (rank - 1);
        const repairRaw =
          cfg.guard.repairTimePct +
          cfg.guard.repairExtraPer5Pct * Math.floor(rank / 5);
        const repairPct =
          cfg.guard.repairMaxPct <= 0
            ? Math.max(cfg.guard.repairMaxPct, repairRaw)
            : Math.min(cfg.guard.repairMaxPct, repairRaw);
        const alertMult = Math.round(cfg.guard.alertRankMult);
        const effectText =
          lang === 'en'
            ? `Capital DEF +${defPct}% · Repair ${repairPct}% · Alertness ×${alertMult}%`
            : `DEF thủ đô +${defPct}% · Sửa ${repairPct}% · Cảnh giác ×${alertMult}%`;
        const effects: NationBuffEffectItem[] = [
          {
            key: 'defPct',
            label: lang === 'en' ? 'Capital DEF' : 'DEF thủ đô',
            valueText: `${defPct >= 0 ? '+' : ''}${defPct}%`,
            polarity: defPct > 0 ? 'good' : defPct < 0 ? 'bad' : 'neutral',
            direction: defPct > 0 ? 'up' : defPct < 0 ? 'down' : 'flat',
          },
          {
            key: 'repairTimePct',
            label: lang === 'en' ? 'Repair time' : 'Thời gian sửa',
            valueText: `${repairPct > 0 ? '+' : ''}${repairPct}%`,
            polarity: getEffectPolarity('repairTimePct', repairPct),
            direction: getEffectDirection('repairTimePct', repairPct),
          },
          {
            key: 'rankMult_canh_giac',
            label: lang === 'en' ? 'Vigilance rank mult' : 'Hệ số rank Cảnh giác',
            valueText: formatEffectDisplayValue('rankMult_canh_giac', alertMult, lang),
            polarity: getEffectPolarity('rankMult_canh_giac', alertMult),
            direction: getEffectDirection('rankMult_canh_giac', alertMult),
          },
        ];
        rows.push({
          id: `buff:guard:${faction}`,
          kind: 'buff',
          faction,
          name: formatNationBuffDisplayName('guard', nationName, lang),
          rank,
          effectText,
          effects,
        });
      }

      // 2) Hỗ trợ Quốc gia
      if (fState.support.rank > 0) {
        const rank = fState.support.rank;
        const recPct = capEffectiveNegativePct(
          cfg.support.recruitPctPerRank * rank,
          cfg.floorPct
        );
        const repPct = capEffectiveNegativePct(
          cfg.support.repairTimePctPerRank * rank,
          cfg.floorPct
        );
        const fundPct = cfg.support.frontFundPctPerRank * rank;
        const htPct = cfg.support.hauThuanGainPctPerRank * rank;
        const effectText =
          lang === 'en'
            ? `Hire ${recPct}% · Repair ${repPct}% · Front aid +${fundPct}% · Backing +${htPct}%`
            : `Tuyển/thuê ${recPct}% · Sửa ${repPct}% · Tiền tuyến +${fundPct}% · Hậu thuẫn +${htPct}%`;
        const effects: NationBuffEffectItem[] = [
          {
            key: 'recruitCostPct',
            label: lang === 'en' ? 'Recruit/hire cost' : 'Phí tuyển/thuê',
            valueText: `${recPct > 0 ? '+' : ''}${recPct}%`,
            polarity: getEffectPolarity('recruitCostPct', recPct),
            direction: getEffectDirection('recruitCostPct', recPct),
          },
          {
            key: 'repairTimePct',
            label: lang === 'en' ? 'Repair time' : 'Thời gian sửa',
            valueText: `${repPct > 0 ? '+' : ''}${repPct}%`,
            polarity: getEffectPolarity('repairTimePct', repPct),
            direction: getEffectDirection('repairTimePct', repPct),
          },
          {
            key: 'frontFundPct',
            label: lang === 'en' ? 'Front aid' : 'Quỹ tiền tuyến',
            valueText: `${fundPct >= 0 ? '+' : ''}${fundPct}%`,
            polarity: fundPct > 0 ? 'good' : fundPct < 0 ? 'bad' : 'neutral',
            direction: fundPct > 0 ? 'up' : fundPct < 0 ? 'down' : 'flat',
          },
          {
            key: 'hauThuanGainPct',
            label: lang === 'en' ? 'Backing gain' : 'Tăng Hậu thuẫn',
            valueText: `${htPct >= 0 ? '+' : ''}${htPct}%`,
            polarity: htPct > 0 ? 'good' : htPct < 0 ? 'bad' : 'neutral',
            direction: htPct > 0 ? 'up' : htPct < 0 ? 'down' : 'flat',
          },
        ];
        rows.push({
          id: `buff:support:${faction}`,
          kind: 'buff',
          faction,
          name: formatNationBuffDisplayName('support', nationName, lang),
          rank,
          effectText,
          effects,
        });
      }

      // 3) Khí thế
      if (fState.momentum.rank > 0) {
        const rank = fState.momentum.rank;
        const atkPct = cfg.momentum.atkPctPerRank * rank;
        const effectText =
          lang === 'en'
            ? `Assault ATK +${atkPct}%`
            : `ATK khi tấn công +${atkPct}%`;
        const effects: NationBuffEffectItem[] = [
          {
            key: 'atkPctAssault',
            label: formatEffectDisplayLabel('atkPctAssault', lang),
            valueText: `${atkPct >= 0 ? '+' : ''}${atkPct}%`,
            polarity: getEffectPolarity('atkPctAssault', atkPct),
            direction: getEffectDirection('atkPctAssault', atkPct),
          },
        ];
        rows.push({
          id: `buff:momentum:${faction}`,
          kind: 'buff',
          faction,
          name: formatNationBuffDisplayName('momentum', nationName, lang),
          rank,
          effectText,
          effects,
        });
      }

      // 4) Phục thù (chỉ huy / allied only)
      if (faction === 'allied') {
        const rev = getRevengeBattleBonus(pilot, cfg);
        if (rev.rank > 0) {
          const effectText =
            lang === 'en'
              ? `Commander +${rev.cmdAtkPct}% ATK/+${rev.cmdHpPct}% HP/+${rev.cmdExpPct}% EXP · Side +${rev.sideAtkPct}%/+${rev.sideHpPct}%/+${rev.sideExpPct}%`
              : `Chỉ huy +${rev.cmdAtkPct}% ATK/+${rev.cmdHpPct}% HP/+${rev.cmdExpPct}% EXP · Phe ta +${rev.sideAtkPct}%/+${rev.sideHpPct}%/+${rev.sideExpPct}%`;
          const revPairs: Array<{ key: string; label: string; val: number }> = [
            { key: 'revengeCmdAtk', label: lang === 'en' ? 'Commander ATK' : 'Chỉ huy ATK', val: rev.cmdAtkPct },
            { key: 'revengeCmdHp', label: lang === 'en' ? 'Commander HP' : 'Chỉ huy HP', val: rev.cmdHpPct },
            { key: 'revengeCmdExp', label: lang === 'en' ? 'Commander EXP' : 'Chỉ huy EXP', val: rev.cmdExpPct },
            { key: 'revengeSideAtk', label: lang === 'en' ? 'Side ATK' : 'Phe ta ATK', val: rev.sideAtkPct },
            { key: 'revengeSideHp', label: lang === 'en' ? 'Side HP' : 'Phe ta HP', val: rev.sideHpPct },
            { key: 'revengeSideExp', label: lang === 'en' ? 'Side EXP' : 'Phe ta EXP', val: rev.sideExpPct },
          ];
          const effects: NationBuffEffectItem[] = revPairs
            .filter((p) => p.val !== 0)
            .map((p) => ({
              key: p.key,
              label: p.label,
              valueText: `${p.val > 0 ? '+' : ''}${p.val}%`,
              polarity: p.val > 0 ? 'good' : 'bad',
              direction: p.val > 0 ? 'up' : 'down',
            }));
          rows.push({
            id: 'buff:revenge:allied',
            kind: 'buff',
            faction: 'allied',
            name: formatNationBuffDisplayName('revenge', nationName, lang),
            rank: rev.rank,
            effectText,
            effects,
          });
        }
      }
    }

    // 5) Active BR-14 Policies
    const activePolicies = getActivePolicyEntriesForSide(
      pilot,
      faction,
      adminConfig?.nation
    );
    for (const entry of activePolicies) {
      const effectParts = (entry.def.effects ?? []).map((ef) => {
        const sign = ef.value >= 0 ? '+' : '';
        return `${ef.key} ${sign}${ef.value}%`;
      });
      const downside = lang === 'en' ? entry.def.downsideEn : entry.def.downsideVi;
      const desc =
        [...effectParts, ...(downside ? [downside] : [])].join(' · ') ||
        (lang === 'en' ? entry.def.nameEn : entry.def.nameVi);
      const effects = buildPolicyEffectItems(entry.def.effects ?? [], lang);
      const extraNote = filterExtraPolicyDownside(downside, effects);
      rows.push({
        id: `policy:${entry.def.id}:${faction}`,
        kind: 'policy',
        faction,
        name: formatPolicyDisplayName(entry.def, nationName, lang),
        rank: 0,
        effectText: desc,
        effects,
        ...(extraNote ? { extraNote } : {}),
      });
    }

    return rows;
  };

  const allyRows = buildFactionRows('allied', allyNationName);
  const enemyRows = buildFactionRows('hostile', enemyNationName);

  return {
    allyNationName,
    enemyNationName,
    allyRows,
    enemyRows,
    totalCount: allyRows.length + enemyRows.length,
  };
}

export interface BattleActingNationBuffChip {
  id: string;
  faction: 'allied' | 'hostile';
  label: string;
  effectText: string;
}

/**
 * ITEM 7 — Returns the national buffs (and battle-active policies) that actively apply in a specific battle
 * for the Chuẩn bị trận one-line strip.
 */
export function getBattleActingNationBuffs(
  pilot: PilotAccount,
  sectorId: string,
  battleKind: BattleKind,
  adminConfig?: Partial<AdminConfig> | null,
  lang: 'vi' | 'en' = 'vi'
): BattleActingNationBuffChip[] {
  const cfg = sanitizeNationBuffsConfig(adminConfig?.nationBuffs);
  const { allyNationName, enemyNationName } = resolveNationNamesForView(
    pilot,
    adminConfig,
    lang
  );
  const state = getPilotNationBuffs(pilot, cfg);
  const chips: BattleActingNationBuffChip[] = [];

  if (cfg.switchOn) {
    // Guard acting at capital for holder side
    const holder = getSectorFaction(pilot, sectorId);
    if (
      isCapitalSector(sectorId) &&
      (holder === 'allied' || holder === 'hostile')
    ) {
      const rank = state[factionKey(holder)].guard.rank;
      if (rank > 0) {
        const defPct = getGuardDefBonusPct(pilot, sectorId, holder, cfg);
        const nationName =
          holder === 'allied' ? allyNationName : enemyNationName;
        chips.push({
          id: `guard:${holder}`,
          faction: holder,
          label: `${formatNationBuffDisplayName('guard', nationName, lang)} R${rank}`,
          effectText: `DEF +${defPct}%`,
        });
      }
    }

    // Momentum acting in assault/defend
    if (battleKind === 'assault') {
      const rank = state.ally.momentum.rank;
      if (rank > 0) {
        const atkPct = cfg.momentum.atkPctPerRank * rank;
        chips.push({
          id: 'momentum:allied',
          faction: 'allied',
          label: `${formatNationBuffDisplayName('momentum', allyNationName, lang)} R${rank}`,
          effectText: `ATK +${atkPct}%`,
        });
      }
    } else if (battleKind === 'defend') {
      const rank = state.enemy.momentum.rank;
      if (rank > 0) {
        const atkPct = cfg.momentum.atkPctPerRank * rank;
        chips.push({
          id: 'momentum:hostile',
          faction: 'hostile',
          label: `${formatNationBuffDisplayName('momentum', enemyNationName, lang)} R${rank}`,
          effectText: `ATK +${atkPct}%`,
        });
      }
    }

    // Revenge acting for ally side in any commander battle
    const rev = getRevengeBattleBonus(pilot, cfg);
    if (rev.rank > 0) {
      chips.push({
        id: 'revenge:allied',
        faction: 'allied',
        label: `${formatNationBuffDisplayName('revenge', allyNationName, lang)} R${rev.rank}`,
        effectText:
          lang === 'en'
            ? `Cmd +${rev.cmdAtkPct}% ATK/+${rev.cmdHpPct}% HP · Side +${rev.sideAtkPct}%`
            : `Chỉ huy +${rev.cmdAtkPct}% ATK/+${rev.cmdHpPct}% HP · Phe ta +${rev.sideAtkPct}%`,
      });
    }
  }

  // Active BR-14 battle policies (atkPctAssault / defPctOwnBases)
  const holder = getSectorFaction(pilot, sectorId);
  const sides: Array<{ faction: 'allied' | 'hostile'; nationName: string }> = [
    { faction: 'allied', nationName: allyNationName },
    { faction: 'hostile', nationName: enemyNationName },
  ];
  for (const { faction, nationName } of sides) {
    const entries = getActivePolicyEntriesForSide(
      pilot,
      faction,
      adminConfig?.nation
    );
    for (const entry of entries) {
      const hasAssaultAtk =
        ((faction === 'allied' && battleKind === 'assault') ||
          (faction === 'hostile' && battleKind === 'defend')) &&
        entry.def.effects.some((e) => e.key === 'atkPctAssault' && e.value !== 0);
      const hasOwnDef =
        holder === faction &&
        entry.def.effects.some((e) => e.key === 'defPctOwnBases' && e.value !== 0);
      if (!hasAssaultAtk && !hasOwnDef) continue;
      const parts: string[] = [];
      if (hasAssaultAtk) {
        const val = Math.round(
          entry.def.effects
            .filter((e) => e.key === 'atkPctAssault')
            .reduce((acc, e) => acc + e.value * entry.scale, 0)
        );
        if (val !== 0) parts.push(`ATK ${val > 0 ? `+${val}` : val}%`);
      }
      if (hasOwnDef) {
        const val = Math.round(
          entry.def.effects
            .filter((e) => e.key === 'defPctOwnBases')
            .reduce((acc, e) => acc + e.value * entry.scale, 0)
        );
        if (val !== 0) parts.push(`DEF ${val > 0 ? `+${val}` : val}%`);
      }
      if (parts.length > 0) {
        chips.push({
          id: `policy:${entry.def.id}:${faction}`,
          faction,
          label: formatPolicyDisplayName(entry.def, nationName, lang),
          effectText: parts.join(' · '),
        });
      }
    }
  }

  return chips;
}
