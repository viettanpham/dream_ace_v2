import {
  getRosterById,
  getRosterGroup,
  type RosterEnemyLeader,
} from '../data/characterRoster';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseEffectRow,
  BaseLifeConfig,
  BaseRuntimeState,
  EnemyLeaderHistoryEntry,
  EnemyLeaderHistoryReason,
  NationConfig,
  NationEnemyWeightsConfig,
  PilotAccount,
  PilotEnemyFactionState,
  WorldNewsEntry,
} from '../types/game';
import {
  refreshBaseEffects,
  registerBaseEffectProvider,
  type BaseEffectAdminConfigInput,
} from './baseEffects';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getSectorFaction } from './frontline';
import { DEFAULT_NATION_CONFIG, sanitizeNationConfig } from './nationConfig';

export const ENEMY_FACTION_HISTORY_CAP = 20;
const ENEMY_LEADER_NEWS_SECTOR_ID = 'enemy_hq';
const INITIAL_OWNER_THREAT_FALLBACK = 25;

const VALID_HISTORY_REASONS: ReadonlySet<EnemyLeaderHistoryReason> = new Set([
  'reelected',
  'replaced',
  'max_terms',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Deterministic 32-bit FNV-1a hash isolated from mapGenerator/battle RNGs.
 */
export function hashEnemySeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function getEnemyLeaders(): readonly RosterEnemyLeader[] {
  return getRosterGroup('enemy_leader') as RosterEnemyLeader[];
}

function isValidEnemyLeaderId(id: string | null | undefined): id is string {
  if (typeof id !== 'string' || id.trim().length === 0) return false;
  const char = getRosterById(id.trim());
  return char?.group === 'enemy_leader';
}

function appendWorldNews(
  existing: readonly WorldNewsEntry[] | undefined,
  entries: readonly WorldNewsEntry[],
  newsSize: number
): WorldNewsEntry[] | undefined {
  if (entries.length === 0) return existing ? [...existing] : undefined;
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) return [];
  const merged = [...(existing ?? []), ...entries];
  return merged.length > cap ? merged.slice(merged.length - cap) : merged;
}

function appendLeaderHistory(
  existing: readonly EnemyLeaderHistoryEntry[],
  entry: EnemyLeaderHistoryEntry
): EnemyLeaderHistoryEntry[] {
  const merged = [...existing, entry];
  return merged.length > ENEMY_FACTION_HISTORY_CAP
    ? merged.slice(merged.length - ENEMY_FACTION_HISTORY_CAP)
    : merged;
}

/**
 * ITEM 1: Resolves the world's enemy faction name.
 * Custom WorldGen name wins if non-empty; otherwise seeded deterministically
 * from `namePool` by `seed` so the same seed always picks the same name.
 */
export function resolveEnemyFactionName(
  seed: string,
  namePool?: readonly string[],
  customName?: string
): string {
  const trimmedCustom = typeof customName === 'string' ? customName.trim() : '';
  if (trimmedCustom.length > 0) return trimmedCustom;

  const cleanPool = Array.isArray(namePool)
    ? namePool
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];
  const pool =
    cleanPool.length > 0 ? cleanPool : DEFAULT_NATION_CONFIG.enemy.namePool;

  const cleanSeed = (seed ?? '').trim() || 'DEFAULT_WORLD';
  const idx = hashEnemySeed(`${cleanSeed}::enemy_faction_name`) % pool.length;
  return pool[idx] ?? DEFAULT_NATION_CONFIG.enemy.namePool[0];
}

/**
 * Picks a deterministic initial enemy leader from ROSTER group 'enemy_leader'.
 */
export function pickSeededEnemyLeaderId(seed: string): string | null {
  const leaders = getEnemyLeaders();
  if (leaders.length === 0) return null;
  const cleanSeed = (seed ?? '').trim() || 'DEFAULT_WORLD';
  const idx = hashEnemySeed(`${cleanSeed}::enemy_leader_init`) % leaders.length;
  return leaders[idx]?.id ?? leaders[0].id;
}

/**
 * Picks a random OTHER enemy leader from ROSTER group 'enemy_leader'.
 */
export function pickOtherEnemyLeaderId(
  currentLeaderId: string | null,
  rng: () => number = Math.random
): string | null {
  const leaders = getEnemyLeaders();
  if (leaders.length === 0) return null;
  const others = leaders.filter((c) => c.id !== currentLeaderId);
  if (others.length === 0) return leaders[0].id;
  const r = rng();
  const safeR = Number.isFinite(r) ? Math.abs(r) % 1 : 0;
  const idx = Math.floor(safeR * others.length) % others.length;
  return others[idx]?.id ?? others[0].id;
}

export function countFactionBases(
  baseStates?: Record<string, BaseRuntimeState>
): { hostileCount: number; alliedCount: number } {
  const nodes = getMapNodes();
  let hostileCount = 0;
  let alliedCount = 0;

  if (nodes.length > 0) {
    for (const node of nodes) {
      const faction = baseStates?.[node.id]?.faction ?? node.initialFaction;
      if (faction === 'hostile') hostileCount += 1;
      else if (faction === 'allied') alliedCount += 1;
    }
    return { hostileCount, alliedCount };
  }

  if (baseStates) {
    for (const bs of Object.values(baseStates)) {
      if (!bs) continue;
      if (bs.faction === 'hostile') hostileCount += 1;
      else if (bs.faction === 'allied') alliedCount += 1;
    }
  }
  return { hostileCount, alliedCount };
}

export interface InitEnemyFactionOptions {
  seed: string;
  baseStates?: Record<string, BaseRuntimeState>;
  nationCfg?: Partial<NationConfig> | null;
  customName?: string;
  month?: number;
}

/**
 * Initializes `pilot.enemyFaction` for a new world or legacy save load.
 * When `switches.enemyLeaders` is OFF, `leaderId` is `null` (no leader).
 */
export function initEnemyFactionState(
  opts: InitEnemyFactionOptions
): PilotEnemyFactionState {
  const nationCfg = sanitizeNationConfig(opts.nationCfg);
  const month = Math.max(1, Math.floor(opts.month ?? 1));
  const name = resolveEnemyFactionName(
    opts.seed,
    nationCfg.enemy.namePool,
    opts.customName
  );
  const { hostileCount, alliedCount } = countFactionBases(opts.baseStates);
  const leaderId = nationCfg.switches.enemyLeaders
    ? pickSeededEnemyLeaderId(opts.seed)
    : null;

  return {
    name,
    leaderId,
    termStartMonth: month,
    termsServed: leaderId ? 1 : 0,
    approval: 50,
    approvalVss: 50,
    startHostileCount: hostileCount,
    startAlliedCount: alliedCount,
    history: [],
  };
}

export interface SanitizeEnemyFactionOptions extends InitEnemyFactionOptions {
  /** When true (migration/load), rolls a stable seeded enemyFaction if missing. */
  rollIfMissing?: boolean;
}

/**
 * Sanitizes optional `pilot.enemyFaction` on load/migration.
 * Preserves existing state and caps history at 20 entries; rolls once deterministically
 * for old saves without `enemyFaction` when `rollIfMissing` is true.
 */
export function sanitizePilotEnemyFaction(
  raw: unknown,
  opts: SanitizeEnemyFactionOptions
): PilotEnemyFactionState | undefined {
  if (!raw || typeof raw !== 'object') {
    return opts.rollIfMissing ? initEnemyFactionState(opts) : undefined;
  }

  const src = raw as Partial<PilotEnemyFactionState>;
  const nationCfg = sanitizeNationConfig(opts.nationCfg);
  const fallbackMonth = Math.max(1, Math.floor(opts.month ?? 1));
  const { hostileCount, alliedCount } = countFactionBases(opts.baseStates);

  const name =
    typeof src.name === 'string' && src.name.trim().length > 0
      ? src.name.trim()
      : resolveEnemyFactionName(
          opts.seed,
          nationCfg.enemy.namePool,
          opts.customName
        );

  const leaderId = isValidEnemyLeaderId(src.leaderId)
    ? src.leaderId.trim()
    : null;

  const termStartMonth =
    typeof src.termStartMonth === 'number' &&
    Number.isFinite(src.termStartMonth) &&
    src.termStartMonth >= 0
      ? Math.floor(src.termStartMonth)
      : fallbackMonth;

  const termsServed =
    typeof src.termsServed === 'number' &&
    Number.isFinite(src.termsServed) &&
    src.termsServed >= 0
      ? Math.floor(src.termsServed)
      : leaderId
        ? 1
        : 0;

  const approval =
    typeof src.approval === 'number' && Number.isFinite(src.approval)
      ? clamp(Math.round(src.approval), 0, 100)
      : 50;

  const approvalVss =
    typeof src.approvalVss === 'number' && Number.isFinite(src.approvalVss)
      ? clamp(Math.round(src.approvalVss), 0, 100)
      : 50;

  const startHostileCount =
    typeof src.startHostileCount === 'number' &&
    Number.isFinite(src.startHostileCount) &&
    src.startHostileCount >= 0
      ? Math.floor(src.startHostileCount)
      : hostileCount;

  const startAlliedCount =
    typeof src.startAlliedCount === 'number' &&
    Number.isFinite(src.startAlliedCount) &&
    src.startAlliedCount >= 0
      ? Math.floor(src.startAlliedCount)
      : alliedCount;

  const rawHistory = Array.isArray(src.history) ? src.history : [];
  const cleanHistory: EnemyLeaderHistoryEntry[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const h = item as Partial<EnemyLeaderHistoryEntry>;
    if (
      typeof h.leaderId !== 'string' ||
      h.leaderId.trim().length === 0 ||
      typeof h.fromMonth !== 'number' ||
      !Number.isFinite(h.fromMonth) ||
      typeof h.toMonth !== 'number' ||
      !Number.isFinite(h.toMonth) ||
      typeof h.reason !== 'string' ||
      !VALID_HISTORY_REASONS.has(h.reason as EnemyLeaderHistoryReason)
    ) {
      continue;
    }
    cleanHistory.push({
      leaderId: h.leaderId.trim(),
      fromMonth: Math.max(0, Math.floor(h.fromMonth)),
      toMonth: Math.max(0, Math.floor(h.toMonth)),
      reason: h.reason as EnemyLeaderHistoryReason,
    });
  }
  const history =
    cleanHistory.length > ENEMY_FACTION_HISTORY_CAP
      ? cleanHistory.slice(cleanHistory.length - ENEMY_FACTION_HISTORY_CAP)
      : cleanHistory;

  return {
    name,
    leaderId,
    termStartMonth,
    termsServed,
    approval,
    approvalVss,
    startHostileCount,
    startAlliedCount,
    history,
  };
}

/**
 * Returns the active enemy leader id, or `null` when `switches.enemyLeaders` is OFF.
 */
export function getActiveEnemyLeaderId(
  pilot: Pick<PilotAccount, 'enemyFaction'>,
  rawNationCfg?: Partial<NationConfig> | null
): string | null {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.enemyLeaders) return null;
  const id = pilot.enemyFaction?.leaderId;
  return isValidEnemyLeaderId(id) ? id.trim() : null;
}

/**
 * ITEM 2: Base-effect provider `'doctrine'`.
 * Applies the active enemy leader's doctrine rows (`src: 'doctrine:<id>'`)
 * to every HOSTILE base when `switches.enemyLeaders` is ON.
 */
export function doctrineBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (!nationCfg.switches.enemyLeaders) return [];
  if (getSectorFaction(pilot, sectorId) !== 'hostile') return [];

  const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
  if (!leaderId) return [];

  const effects = nationCfg.enemy.doctrines[leaderId];
  if (!Array.isArray(effects) || effects.length === 0) return [];

  const src = `doctrine:${leaderId}`;
  const rows: BaseEffectRow[] = [];
  for (const eff of effects) {
    if (
      !eff ||
      typeof eff.key !== 'string' ||
      eff.key.trim().length === 0 ||
      typeof eff.value !== 'number' ||
      !Number.isFinite(eff.value)
    ) {
      continue;
    }
    rows.push({
      key: eff.key.trim(),
      value: eff.value,
      src,
    });
  }
  return rows;
}

registerBaseEffectProvider('doctrine', doctrineBaseEffectProvider);

/**
 * ITEM 3: Pure weighted Lòng dân formula (0..100).
 * approval = round(calm * w.calm/100 + war * w.war/100 + fund * w.fund/100)
 */
export function computeApprovalScore(
  calm: number,
  war: number,
  fund: number,
  weights: NationEnemyWeightsConfig = DEFAULT_NATION_CONFIG.enemy.weights
): number {
  const c = clamp(calm, 0, 100);
  const w = clamp(war, 0, 100);
  const f = clamp(fund, 0, 100);
  const raw =
    (c * weights.calm) / 100 +
    (w * weights.war) / 100 +
    (f * weights.fund) / 100;
  return clamp(Math.round(raw), 0, 100);
}

export interface FactionApprovalBreakdown {
  calm: number;
  war: number;
  fund: number;
  baseCount: number;
  approval: number;
}

export interface DualApprovalResult {
  approval: number;
  approvalVss: number;
  enemy: FactionApprovalBreakdown;
  vss: FactionApprovalBreakdown;
}

function getBaseOwnerThreat(
  sectorId: string,
  faction: 'allied' | 'hostile',
  bs: BaseRuntimeState | undefined
): number {
  const life = bs?.life;
  if (life && typeof life.score === 'number' && Number.isFinite(life.score)) {
    return faction === 'hostile'
      ? clamp(100 - life.score, 0, 100)
      : clamp(life.score, 0, 100);
  }
  const def = getMapNodeById(sectorId);
  if (def?.baseType === 'capital') return 0;
  return INITIAL_OWNER_THREAT_FALLBACK;
}

/**
 * ITEM 3: Computes monthly Lòng dân (0-100) for both the enemy faction (`approval`)
 * and VSS (`approvalVss`, info only).
 * `calm = 100 - average owner threat of that faction's bases` (proxy until PHẦN 2).
 */
export function computeFactionApprovals(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationFund'>,
  enemyFaction: Pick<
    PilotEnemyFactionState,
    'startHostileCount' | 'startAlliedCount'
  >,
  rawNationCfg?: Partial<NationConfig> | null
): DualApprovalResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const enemyCfg = nationCfg.enemy;
  const nodes = getMapNodes();
  const baseStates = pilot.baseStates ?? {};

  let hostileCount = 0;
  let hostileThreatSum = 0;
  let alliedCount = 0;
  let alliedThreatSum = 0;

  if (nodes.length > 0) {
    for (const node of nodes) {
      const bs = baseStates[node.id];
      const faction = bs?.faction ?? node.initialFaction;
      if (faction === 'hostile') {
        hostileCount += 1;
        hostileThreatSum += getBaseOwnerThreat(node.id, 'hostile', bs);
      } else if (faction === 'allied') {
        alliedCount += 1;
        alliedThreatSum += getBaseOwnerThreat(node.id, 'allied', bs);
      }
    }
  } else {
    for (const [id, bs] of Object.entries(baseStates)) {
      if (!bs) continue;
      if (bs.faction === 'hostile') {
        hostileCount += 1;
        hostileThreatSum += getBaseOwnerThreat(id, 'hostile', bs);
      } else if (bs.faction === 'allied') {
        alliedCount += 1;
        alliedThreatSum += getBaseOwnerThreat(id, 'allied', bs);
      }
    }
  }

  const startHostile = Math.max(0, Math.floor(enemyFaction.startHostileCount));
  const startAllied = Math.max(0, Math.floor(enemyFaction.startAlliedCount));

  const enemyAvgThreat =
    hostileCount > 0 ? hostileThreatSum / hostileCount : 100;
  const enemyCalm = clamp(100 - enemyAvgThreat, 0, 100);
  const enemyWar = clamp(50 + 10 * (hostileCount - startHostile), 0, 100);
  const enemyFund =
    startHostile > 0
      ? clamp((100 * hostileCount) / startHostile, 0, 100)
      : hostileCount > 0
        ? 100
        : 0;
  const approval = computeApprovalScore(
    enemyCalm,
    enemyWar,
    enemyFund,
    enemyCfg.weights
  );

  const vssAvgThreat = alliedCount > 0 ? alliedThreatSum / alliedCount : 100;
  const vssCalm = clamp(100 - vssAvgThreat, 0, 100);
  const vssWar = clamp(50 + 10 * (alliedCount - startAllied), 0, 100);
  const healthyAmount = enemyCfg.fundHealthyAmount;
  const nationFund = Math.max(0, Number(pilot.nationFund ?? 0) || 0);
  const vssFund =
    healthyAmount > 0 ? clamp((100 * nationFund) / healthyAmount, 0, 100) : 100;
  const approvalVss = computeApprovalScore(
    vssCalm,
    vssWar,
    vssFund,
    enemyCfg.weights
  );

  return {
    approval,
    approvalVss,
    enemy: {
      calm: enemyCalm,
      war: enemyWar,
      fund: enemyFund,
      baseCount: hostileCount,
      approval,
    },
    vss: {
      calm: vssCalm,
      war: vssWar,
      fund: vssFund,
      baseCount: alliedCount,
      approval: approvalVss,
    },
  };
}

export interface MonthlyEnemyFactionTickResult {
  pilot: PilotAccount;
  changed: boolean;
  leaderChanged: boolean;
  news: WorldNewsEntry[];
}

function getWorldSeedKey(pilot: PilotAccount, explicitSeed?: string): string {
  if (explicitSeed && explicitSeed.trim().length > 0) {
    return explicitSeed.trim();
  }
  const activeMap = getActiveMap();
  if (activeMap.worldSeed && activeMap.worldSeed.trim().length > 0) {
    return activeMap.worldSeed.trim();
  }
  return activeMap.mapId || pilot.name || 'DEFAULT_WORLD';
}

/**
 * ITEM 2 + ITEM 3: Monthly tick for enemy faction leaders & Lòng dân.
 * When `switches.enemyLeaders` is OFF: immediate no-op (no leader, no news, no RNG consumed).
 */
export function runMonthlyEnemyFactionTick(
  pilot: PilotAccount,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rng: () => number = Math.random,
  explicitSeed?: string
): MonthlyEnemyFactionTickResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.enemyLeaders) {
    return { pilot, changed: false, leaderChanged: false, news: [] };
  }

  const enemyCfg = nationCfg.enemy;
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const safeMonth = Math.max(1, Math.floor(month));
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const seedKey = getWorldSeedKey(pilot, explicitSeed);
  const activeMap = getActiveMap();

  let state: PilotEnemyFactionState = pilot.enemyFaction
    ? sanitizePilotEnemyFaction(pilot.enemyFaction, {
        seed: seedKey,
        baseStates: pilot.baseStates,
        nationCfg,
        customName: activeMap.enemyFactionName,
        month: safeMonth,
        rollIfMissing: true,
      })!
    : initEnemyFactionState({
        seed: seedKey,
        baseStates: pilot.baseStates,
        nationCfg,
        customName: activeMap.enemyFactionName,
        month: safeMonth,
      });

  let leaderChanged = false;
  let justAppointed = false;

  // Appoint first leader if switch was just turned ON on an existing world/save
  if (!state.leaderId) {
    const firstLeaderId = pickSeededEnemyLeaderId(seedKey);
    const { hostileCount, alliedCount } = countFactionBases(pilot.baseStates);
    state = {
      ...state,
      leaderId: firstLeaderId,
      termStartMonth: safeMonth,
      termsServed: firstLeaderId ? 1 : 0,
      startHostileCount: hostileCount,
      startAlliedCount: alliedCount,
    };
    leaderChanged = firstLeaderId !== null;
    justAppointed = true;
  }

  // ITEM 3: compute Lòng dân (0-100) for enemy & VSS
  const approvals = computeFactionApprovals(pilot, state, nationCfg);
  state = {
    ...state,
    approval: approvals.approval,
    approvalVss: approvals.approvalVss,
  };

  // ITEM 2: check term completion
  const news: WorldNewsEntry[] = [];
  const termMonths = Math.max(1, Math.floor(enemyCfg.termMonths));
  if (
    !justAppointed &&
    state.leaderId &&
    safeMonth >= state.termStartMonth + termMonths
  ) {
    const oldLeaderId = state.leaderId;
    const oldChar = getRosterById(oldLeaderId);
    const oldLeaderName = oldChar?.name ?? oldLeaderId;
    const oldLeaderTitle = oldChar?.title ?? 'Chấp chính';

    const canReelect =
      state.approval >= enemyCfg.approvalThreshold &&
      state.termsServed < enemyCfg.maxTerms;

    if (canReelect) {
      const historyEntry: EnemyLeaderHistoryEntry = {
        leaderId: oldLeaderId,
        fromMonth: state.termStartMonth,
        toMonth: safeMonth,
        reason: 'reelected',
      };
      state = {
        ...state,
        termStartMonth: safeMonth,
        termsServed: state.termsServed + 1,
        history: appendLeaderHistory(state.history, historyEntry),
      };
      news.push({
        day: worldDay,
        kind: 'enemy_leader',
        sectorId: ENEMY_LEADER_NEWS_SECTOR_ID,
        params: {
          outcome: 'reelected',
          factionName: state.name,
          leaderId: oldLeaderId,
          leaderName: oldLeaderName,
          leaderTitle: oldLeaderTitle,
          approval: state.approval,
        },
      });
    } else {
      const reason: EnemyLeaderHistoryReason =
        state.termsServed >= enemyCfg.maxTerms ? 'max_terms' : 'replaced';
      const newLeaderId = pickOtherEnemyLeaderId(oldLeaderId, rng);
      const newChar = newLeaderId ? getRosterById(newLeaderId) : undefined;
      const newLeaderName = newChar?.name ?? newLeaderId ?? '';
      const historyEntry: EnemyLeaderHistoryEntry = {
        leaderId: oldLeaderId,
        fromMonth: state.termStartMonth,
        toMonth: safeMonth,
        reason,
      };
      state = {
        ...state,
        leaderId: newLeaderId,
        termStartMonth: safeMonth,
        termsServed: newLeaderId ? 1 : 0,
        startHostileCount: approvals.enemy.baseCount,
        startAlliedCount: approvals.vss.baseCount,
        history: appendLeaderHistory(state.history, historyEntry),
      };
      leaderChanged = newLeaderId !== oldLeaderId;
      news.push({
        day: worldDay,
        kind: 'enemy_leader',
        sectorId: ENEMY_LEADER_NEWS_SECTOR_ID,
        params: {
          outcome: 'replaced',
          reason,
          factionName: state.name,
          oldLeaderId,
          oldLeaderName,
          oldLeaderTitle,
          newLeaderId: newLeaderId ?? '',
          newLeaderName,
        },
      });
    }
  }

  const nextWorldNews = appendWorldNews(pilot.worldNews, news, lifeCfg.newsSize);
  let nextPilot: PilotAccount = {
    ...pilot,
    enemyFaction: state,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  if (leaderChanged) {
    nextPilot = refreshBaseEffects(nextPilot, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });
  }

  return {
    pilot: nextPilot,
    changed: true,
    leaderChanged,
    news,
  };
}
