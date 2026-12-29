import {
  getMirror,
  getRosterById,
  getRosterGroup,
  type RosterEnemyLeader,
  type RosterEnemyManager,
} from '../data/characterRoster';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseEffectRow,
  BaseLifeConfig,
  BaseRuntimeState,
  BaseSiegeConfig,
  BattleKind,
  EnemyDoctrineReserveKey,
  EnemyFundLedgerEntry,
  EnemyLeaderHistoryEntry,
  EnemyLeaderHistoryReason,
  IntelFeatureKey,
  NationConfig,
  NationEnemyWeightsConfig,
  NationIntelFeatureRow,
  PilotAccount,
  PilotEnemyFactionState,
  PilotEnemyManagersState,
  PilotEnemyPoliciesState,
  WorldNewsEntry,
} from '../types/game';
import {
  getManagerEffectRows,
  refreshBaseEffects,
  registerBaseEffectProvider,
  type BaseEffectAdminConfigInput,
} from './baseEffects';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getAdmiralIntelBonusForSector } from './admirals';
import { getWorldFxIntelDelta } from './worldFx';
import {
  getSectorFaction,
  isHiddenIntelRevealed,
  isVisible,
  neighbours,
} from './frontline';
import {
  computeBaseManagerNeeds,
  computeRawManagerFit,
  getBaseExtraManagerSeats,
  getBaseTierForManagerSeats,
} from './managers';
import {
  DEFAULT_INTEL_FEATURES,
  DEFAULT_NATION_CONFIG,
  INTEL_FEATURE_KEYS,
  sanitizeNationConfig,
} from './nationConfig';
import {
  computeAutoPolicyPicks,
  computeAutoPosturePicks,
  findConflictingActivePolicy,
  getAllActiveSlotIds,
  getPolicyGroup,
  getPolicyMap,
  makePolicyNewsEntry,
  sanitizePilotEnemyPolicies,
} from './nationPolicies';
export { INTEL_FEATURE_KEYS };

export const ENEMY_FACTION_HISTORY_CAP = 20;
export const ENEMY_FUND_LEDGER_CAP = 20;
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
  const postureSlots = Math.max(0, Math.floor(nationCfg.policies.postureSlots ?? 2));
  const domesticSlots = Math.max(0, Math.floor(nationCfg.policies.domesticSlots ?? 2));
  const initPolicies: PilotEnemyPoliciesState = {
    posture: Array.from({ length: postureSlots }, () => null),
    domestic: Array.from({ length: domesticSlots }, () => null),
  };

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
    policies: initPolicies,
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

  const leaderIntelUntil =
    typeof src.leaderIntelUntil === 'number' &&
    Number.isFinite(src.leaderIntelUntil) &&
    src.leaderIntelUntil >= 0
      ? Math.floor(src.leaderIntelUntil)
      : undefined;

  const fundCr =
    typeof src.fundCr === 'number' && Number.isFinite(src.fundCr)
      ? Math.max(0, Math.round(src.fundCr))
      : undefined;
  const fundWp =
    typeof src.fundWp === 'number' && Number.isFinite(src.fundWp)
      ? Math.max(0, Math.round(src.fundWp))
      : undefined;
  const treasuryCr =
    typeof src.treasuryCr === 'number' && Number.isFinite(src.treasuryCr)
      ? Math.max(0, Math.round(src.treasuryCr))
      : undefined;

  const fund =
    typeof src.fund === 'number' && Number.isFinite(src.fund)
      ? Math.max(0, Math.round(src.fund))
      : undefined;

  let fundLedger: EnemyFundLedgerEntry[] | undefined;
  if (Array.isArray(src.fundLedger)) {
    const cleanLedger: EnemyFundLedgerEntry[] = [];
    for (const item of src.fundLedger) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Partial<EnemyFundLedgerEntry>;
      if (typeof row.month !== 'number' || !Number.isFinite(row.month)) continue;
      cleanLedger.push({
        month: Math.max(0, Math.floor(row.month)),
        income:
          typeof row.income === 'number' && Number.isFinite(row.income)
            ? Math.max(0, Math.round(row.income))
            : 0,
        upkeep:
          typeof row.upkeep === 'number' && Number.isFinite(row.upkeep)
            ? Math.max(0, Math.round(row.upkeep))
            : 0,
        spent:
          typeof row.spent === 'number' && Number.isFinite(row.spent)
            ? Math.max(0, Math.round(row.spent))
            : 0,
        subsidy:
          typeof row.subsidy === 'number' && Number.isFinite(row.subsidy)
            ? Math.max(0, Math.round(row.subsidy))
            : 0,
      });
    }
    fundLedger =
      cleanLedger.length > ENEMY_FUND_LEDGER_CAP
        ? cleanLedger.slice(cleanLedger.length - ENEMY_FUND_LEDGER_CAP)
        : cleanLedger;
  }

  const policies = sanitizePilotEnemyPolicies(src.policies, nationCfg);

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
    ...(leaderIntelUntil !== undefined ? { leaderIntelUntil } : {}),
    ...(fund !== undefined ? { fund } : {}),
    ...(fundLedger !== undefined ? { fundLedger } : {}),
    ...(fundCr !== undefined ? { fundCr } : {}),
    ...(fundWp !== undefined ? { fundWp } : {}),
    ...(treasuryCr !== undefined ? { treasuryCr } : {}),
    ...(policies !== undefined ? { policies } : {}),
  };
}

/**
 * BR-14 ITEM 4: Selects enemy posture (2 slots) + domestic (2 slots) policies
 * using the active leader's policy profile (`specialty` first, `never` excluded,
 * remaining slots filled by posture / domestic auto rules from the enemy perspective).
 */
export function computeEnemyLeaderPolicies(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationPolicies' | 'enemyFaction'>,
  leaderId: string | null,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rawBaseSiegeCfg?: Partial<BaseSiegeConfig> | null
): PilotEnemyPoliciesState {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const policyMap = getPolicyMap(nationCfg);
  const postureSlots = Math.max(0, Math.floor(nationCfg.policies.postureSlots ?? 2));
  const domesticSlots = Math.max(0, Math.floor(nationCfg.policies.domesticSlots ?? 2));

  const profile = leaderId
    ? nationCfg.enemy.policyProfiles?.[leaderId] ??
      DEFAULT_NATION_CONFIG.enemy.policyProfiles?.[leaderId]
    : undefined;
  const specialtyList = profile?.specialty ?? [];
  const neverSet = new Set<string>(profile?.never ?? []);

  const postureAuto = computeAutoPosturePicks(
    pilot,
    month,
    nationCfg,
    lifeCfg,
    rawBaseSiegeCfg,
    'hostile'
  );
  const domesticAuto = computeAutoPolicyPicks(
    pilot,
    nationCfg,
    lifeCfg,
    'hostile'
  );

  const chosenAll = new Set<string>();
  const pickIntoSlots = (
    group: 'posture' | 'domestic',
    slotCount: number,
    autoPicks: string[]
  ): Array<string | null> => {
    const out: Array<string | null> = Array.from({ length: slotCount }, () => null);
    const specialtyCandidates = specialtyList.filter((id) => {
      const def = policyMap.get(id);
      return def && getPolicyGroup(def) === group && !neverSet.has(id);
    });
    const combined = [...specialtyCandidates, ...autoPicks];
    let idx = 0;
    for (const candidate of combined) {
      if (idx >= slotCount) break;
      if (neverSet.has(candidate)) continue;
      if (chosenAll.has(candidate)) continue;
      const def = policyMap.get(candidate);
      if (!def || getPolicyGroup(def) !== group) continue;
      if (findConflictingActivePolicy(candidate, chosenAll, policyMap)) continue;
      out[idx++] = candidate;
      chosenAll.add(candidate);
    }
    return out;
  };

  const posture = pickIntoSlots('posture', postureSlots, postureAuto.picks);
  const domestic = pickIntoSlots('domestic', domesticSlots, domesticAuto.picks);

  return {
    posture,
    domestic,
    calmPostureMonths: postureAuto.nextCalmPostureMonths,
    ...(pilot.enemyFaction?.policies?.lastLostBaseMonth !== undefined
      ? { lastLostBaseMonth: pilot.enemyFaction.policies.lastLostBaseMonth }
      : {}),
    ...(pilot.enemyFaction?.policies?.lastRaidedMonth !== undefined
      ? { lastRaidedMonth: pilot.enemyFaction.policies.lastRaidedMonth }
      : {}),
  };
}

function buildEnemyLeaderProfileNewsParams(
  leaderId: string | null,
  nationCfg: NationConfig
): {
  specialtyVi: string;
  specialtyEn: string;
  neverVi: string;
  neverEn: string;
  intelLevel: number;
} {
  const policyMap = getPolicyMap(nationCfg);
  const profile = leaderId
    ? nationCfg.enemy.policyProfiles?.[leaderId] ??
      DEFAULT_NATION_CONFIG.enemy.policyProfiles?.[leaderId]
    : undefined;
  const formatList = (ids: readonly string[], lang: 'vi' | 'en'): string => {
    const names = ids
      .map((id) => {
        const def = policyMap.get(id);
        return def ? (lang === 'en' ? def.nameEn : def.nameVi) : id;
      })
      .filter((s) => s.length > 0);
    if (names.length === 0) return lang === 'en' ? 'none' : 'không có';
    return names.join(', ');
  };
  return {
    specialtyVi: formatList(profile?.specialty ?? [], 'vi'),
    specialtyEn: formatList(profile?.specialty ?? [], 'en'),
    neverVi: formatList(profile?.never ?? [], 'vi'),
    neverEn: formatList(profile?.never ?? [], 'en'),
    intelLevel: 0,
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

const LEADER_DOCTRINE_RESERVE_MAP: Record<string, EnemyDoctrineReserveKey> = {
  'l1-varnus': 'hieu_chien',
  'l2-seraphine': 'phong_thu',
  'l3-morgana': 'kinh_te',
  'l4-evangeline': 'can_bang',
};

/**
 * Maps an enemy leader roster ID to its economy reserve doctrine key.
 */
export function getEnemyLeaderDoctrineKey(
  leaderId: string | null | undefined
): EnemyDoctrineReserveKey {
  if (!leaderId) return 'can_bang';
  return LEADER_DOCTRINE_RESERVE_MAP[leaderId.trim()] ?? 'can_bang';
}

/**
 * Returns the active enemy reserve percentage (0..100).
 * Uses the active leader's doctrine row; if enemy policy `tong_dong_vien`
 * (Tổng động viên) is active, subtracts 10 percentage points (floor 0).
 */
export function getEnemyEconomyReservePct(
  pilot: Pick<PilotAccount, 'enemyFaction'>,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const econ = nationCfg.enemy.economy;
  const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
  const key = getEnemyLeaderDoctrineKey(leaderId);
  const basePct = econ?.reservePctByDoctrine?.[key] ?? 20;
  const policies = pilot.enemyFaction?.policies;
  const hasTotalMob =
    Boolean(policies?.posture?.includes('tong_dong_vien')) ||
    Boolean(policies?.domestic?.includes('tong_dong_vien'));
  return clamp(Math.round(basePct - (hasTotalMob ? 10 : 0)), 0, 100);
}

/**
 * Returns the active enemy leader's doctrine `incomePct` bonus (e.g. Morgana +15).
 */
export function getEnemyDoctrineIncomePct(
  pilot: Pick<PilotAccount, 'enemyFaction'>,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
  if (!leaderId) return 0;
  const effects = nationCfg.enemy.doctrines[leaderId];
  if (!Array.isArray(effects)) return 0;
  let total = 0;
  for (const eff of effects) {
    if (
      eff &&
      eff.key === 'incomePct' &&
      typeof eff.value === 'number' &&
      Number.isFinite(eff.value)
    ) {
      total += eff.value;
    }
  }
  return total;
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
  > &
    Partial<Pick<PilotEnemyFactionState, 'fund'>>,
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
  const healthyAmount = enemyCfg.fundHealthyAmount;

  const enemyAvgThreat =
    hostileCount > 0 ? hostileThreatSum / hostileCount : 100;
  const enemyCalm = clamp(100 - enemyAvgThreat, 0, 100);
  const enemyWar = clamp(50 + 10 * (hostileCount - startHostile), 0, 100);
  const useEnemyEconomyFund =
    Boolean(enemyCfg.economy?.enabled) &&
    typeof enemyFaction.fund === 'number' &&
    Number.isFinite(enemyFaction.fund);
  const enemyFund = useEnemyEconomyFund
    ? healthyAmount > 0
      ? clamp((100 * Math.max(0, enemyFaction.fund!)) / healthyAmount, 0, 100)
      : 100
    : startHostile > 0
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
  const news: WorldNewsEntry[] = [];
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
    if (firstLeaderId) {
      const ch = getRosterById(firstLeaderId);
      const profParams = buildEnemyLeaderProfileNewsParams(
        firstLeaderId,
        nationCfg
      );
      news.push({
        day: worldDay,
        kind: 'enemy_leader',
        sectorId: ENEMY_LEADER_NEWS_SECTOR_ID,
        params: {
          outcome: 'elected',
          factionName: state.name,
          leaderId: firstLeaderId,
          leaderName: ch?.name ?? firstLeaderId,
          leaderTitle: ch?.title ?? 'Chấp chính',
          ...profParams,
        },
      });
    }
  }

  // ITEM 3: compute Lòng dân (0-100) for enemy & VSS
  const approvals = computeFactionApprovals(pilot, state, nationCfg);
  state = {
    ...state,
    approval: approvals.approval,
    approvalVss: approvals.approvalVss,
  };

  // ITEM 2: check term completion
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
      const profParams = buildEnemyLeaderProfileNewsParams(
        oldLeaderId,
        nationCfg
      );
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
          ...profParams,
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
      const profParams = buildEnemyLeaderProfileNewsParams(
        newLeaderId,
        nationCfg
      );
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
          leaderId: newLeaderId ?? '',
          leaderName: newLeaderName,
          ...profParams,
        },
      });
    }
  }

  // BR-14 ITEM 4: Update enemy leader's active policies (2 posture + 2 domestic)
  let policiesChanged = false;
  if (nationCfg.switches.policies) {
    const prevActive = new Set(getAllActiveSlotIds(state.policies));
    const pilotForEval: PilotAccount = { ...pilot, enemyFaction: state };
    const nextPolicies = computeEnemyLeaderPolicies(
      pilotForEval,
      state.leaderId,
      safeMonth,
      nationCfg,
      lifeCfg
    );
    const policyMap = getPolicyMap(nationCfg);

    const checkGroupNews = (
      group: 'posture' | 'domestic',
      prevArr: Array<string | null>,
      nextArr: Array<string | null>
    ) => {
      for (let i = 0; i < nextArr.length; i += 1) {
        if (nextArr[i] !== (prevArr[i] ?? null)) {
          policiesChanged = true;
        }
        const id = nextArr[i];
        if (id && !prevActive.has(id)) {
          const def = policyMap.get(id) ?? null;
          news.push(
            makePolicyNewsEntry(worldDay, def, {
              group,
              slot: i,
              source: 'enemy',
              nationNameVi: state.name,
              nationNameEn: state.name,
            })
          );
          prevActive.add(id);
        }
      }
    };

    checkGroupNews('posture', state.policies?.posture ?? [], nextPolicies.posture);
    checkGroupNews('domestic', state.policies?.domestic ?? [], nextPolicies.domestic);
    state = {
      ...state,
      policies: nextPolicies,
    };
  }

  const nextWorldNews = appendWorldNews(pilot.worldNews, news, lifeCfg.newsSize);
  let nextPilot: PilotAccount = {
    ...pilot,
    enemyFaction: state,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  if (leaderChanged || policiesChanged) {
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

// ============================================================================
// FOE-1b ITEM 2 — Enemy intel levels (pure helpers, no UI)
// ============================================================================

export type EnemyIntelLevel = 0 | 1 | 2 | 3;
export type EnemyIntelSubjectKind = 'manager' | 'leader';

export interface EnemyIntelDescription {
  showName: boolean;
  showTitle: boolean;
  showPortrait: boolean;
  showEffects: boolean;
  showDoctrine: boolean;
  showStats: boolean;
  showOrigin: boolean;
  showQuote: boolean;
  showApproval: boolean;
  showTermLeft: boolean;
}

export type EnemyIntelPilotSlice = Pick<PilotAccount, 'baseStates'> &
  Partial<
    Pick<
      PilotAccount,
      | 'unlockedSectorIds'
      | 'worldClock'
      | 'enemyFaction'
      | 'fleets'
      | 'admirals'
      | 'storyteller'
      | 'worldFxOps'
    >
  >;

/**
 * Returns the intel level (0..3) the player currently has on `sectorId`:
 * - Allied bases always return 3.
 * - `life.intelUntil >= worldDay` -> 3 (checked before visibility).
 * - 0 = not visible (`isVisible === false`).
 * - 1 = visible.
 * - 2 = visible and (`life.intelLv2Until >= worldDay` OR at least one allied neighbour).
 * - 3 = covered by an allied base's `revealHidden` range (`isHiddenIntelRevealed`).
 * - BR-20 Trinh sát admiral posted at an allied base adds +2 (adjacent) / +1 (2 hops), clamped to 3.
 * - PART A world_fx (e.g. `tinh_van`) adjusts non-allied intel level by `intelLevelDelta` (-1), clamped 0..3.
 */
export function getEnemyIntelLevel(
  pilot: EnemyIntelPilotSlice,
  sectorId: string
): EnemyIntelLevel {
  if (getSectorFaction(pilot, sectorId) === 'allied') {
    return 3;
  }

  const applyFxDelta = (lvl: number): EnemyIntelLevel => {
    const fxDelta = getWorldFxIntelDelta(
      { worldFxOps: pilot.worldFxOps, storyteller: pilot.storyteller },
      sectorId
    );
    return Math.max(0, Math.min(3, Math.floor(lvl + fxDelta))) as EnemyIntelLevel;
  };

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const life = pilot.baseStates?.[sectorId]?.life;
  const intelUntil = life?.intelUntil;
  if (
    typeof intelUntil === 'number' &&
    Number.isFinite(intelUntil) &&
    intelUntil >= worldDay
  ) {
    return applyFxDelta(3);
  }

  const frontlinePilot = {
    baseStates: pilot.baseStates,
    unlockedSectorIds: pilot.unlockedSectorIds ?? [],
    worldClock: pilot.worldClock,
  };

  let baseLevel: EnemyIntelLevel;
  if (!isVisible(frontlinePilot, sectorId)) {
    baseLevel = 0;
  } else if (isHiddenIntelRevealed(pilot, sectorId)) {
    return applyFxDelta(3);
  } else {
    const intelLv2Until = life?.intelLv2Until;
    if (
      (typeof intelLv2Until === 'number' &&
        Number.isFinite(intelLv2Until) &&
        intelLv2Until >= worldDay) ||
      neighbours(sectorId).some((nid) => getSectorFaction(pilot, nid) === 'allied')
    ) {
      baseLevel = 2;
    } else {
      baseLevel = 1;
    }
  }

  const admiralBonus = getAdmiralIntelBonusForSector(pilot, sectorId);
  if (admiralBonus > 0) {
    return applyFxDelta(Math.min(3, baseLevel + admiralBonus));
  }

  return applyFxDelta(baseLevel);
}

/**
 * Resolves the effective enemy intel level (0..3) for a battle at `sectorId`:
 * - Hostile/neutral base: uses `getEnemyIntelLevel(pilot, sectorId)`.
 * - Allied base: for `kind === 'defend'` with `baseStates[sectorId].attackFromSectorId`,
 *   uses `getEnemyIntelLevel(pilot, attackFromSectorId)`, otherwise defaults to 2.
 */
export function getBattleEnemyIntel(
  pilot: EnemyIntelPilotSlice | null | undefined,
  sectorId: string | undefined,
  kind?: BattleKind | string
): EnemyIntelLevel {
  if (!pilot || !sectorId) return 2;
  if (getSectorFaction(pilot, sectorId) === 'allied') {
    const srcId = pilot.baseStates?.[sectorId]?.attackFromSectorId;
    if (
      kind === 'defend' &&
      typeof srcId === 'string' &&
      srcId.trim().length > 0
    ) {
      return getEnemyIntelLevel(pilot, srcId.trim());
    }
    return 2;
  }
  return getEnemyIntelLevel(pilot, sectorId);
}

/**
 * Max enemy intel level across all currently hostile bases (0 if none),
 * or 3 immediately when timed `enemyFaction.leaderIntelUntil` is active.
 */
export function getEnemyLeaderIntel(
  pilot: EnemyIntelPilotSlice
): EnemyIntelLevel {
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const leaderUntil = pilot.enemyFaction?.leaderIntelUntil;
  if (
    typeof leaderUntil === 'number' &&
    Number.isFinite(leaderUntil) &&
    leaderUntil >= worldDay
  ) {
    return 3;
  }

  const nodes = getMapNodes();
  const sectorIds: string[] =
    nodes.length > 0
      ? nodes.map((n) => n.id)
      : Object.keys(pilot.baseStates ?? {});

  let maxLevel: EnemyIntelLevel = 0;
  for (const id of sectorIds) {
    if (getSectorFaction(pilot, id) !== 'hostile') continue;
    const lvl = getEnemyIntelLevel(pilot, id);
    if (lvl > maxLevel) {
      maxLevel = lvl;
      if (maxLevel === 3) break;
    }
  }
  return maxLevel;
}

export function canSeeIntel(
  key: IntelFeatureKey,
  level: number,
  adminCfg?: Pick<AdminConfig, 'nation'> | null
): boolean {
  const rawRows = adminCfg?.nation?.intelFeatures;
  const rows: readonly NationIntelFeatureRow[] = Array.isArray(rawRows)
    ? rawRows
    : DEFAULT_INTEL_FEATURES;
  const row = rows.find((r) => r && r.key === key);
  if (!row || !row.enabled) return false;
  const minLvl = Math.max(1, Math.min(3, Math.round(row.minLevel ?? 1)));
  return level >= minLvl;
}

/**
 * Maps an intel level (0..3) and subject kind (`'manager'` | `'leader'`)
 * to UI visibility flags via `nation.intelFeatures`.
 */
export function describeIntel(
  level: EnemyIntelLevel,
  kind: EnemyIntelSubjectKind,
  adminCfg?: Pick<AdminConfig, 'nation'> | null
): EnemyIntelDescription {
  const showName = canSeeIntel('mgrName', level, adminCfg);
  const showTitle = showName;
  const showPortrait = canSeeIntel('mgrPortrait', level, adminCfg);
  const showEffects = canSeeIntel('mgrEffects', level, adminCfg);
  const showDoctrine =
    kind === 'leader' && canSeeIntel('leaderDoctrine', level, adminCfg);
  const showStats = canSeeIntel('mgrStats', level, adminCfg);
  const showOrigin = canSeeIntel('mgrOrigin', level, adminCfg);
  const showQuote = canSeeIntel('mgrQuote', level, adminCfg);
  const isLeaderApproval =
    kind === 'leader' && canSeeIntel('leaderApproval', level, adminCfg);
  return {
    showName,
    showTitle,
    showPortrait,
    showEffects,
    showDoctrine,
    showStats,
    showOrigin,
    showQuote,
    showApproval: isLeaderApproval,
    showTermLeft: isLeaderApproval,
  };
}

// ============================================================================
// FOE-1b ITEM 1 — Enemy base managers (E01-E20) auto-seated on hostile bases
// ============================================================================

function getEnemyManagersList(): readonly RosterEnemyManager[] {
  return getRosterGroup('enemy_manager') as RosterEnemyManager[];
}

function createEmptyEnemyManagerMap(): Record<string, string | null> {
  const byId: Record<string, string | null> = {};
  for (const char of getEnemyManagersList()) {
    byId[char.id] = null;
  }
  return byId;
}

/**
 * Sanitizes optional `pilot.enemyManagers` on load/migration.
 * Returns `undefined` if missing so old saves & switch-OFF worlds stay untouched.
 * Filters out non-`enemy_manager` IDs and normalizes all 20 E01-E20 entries.
 */
export function sanitizePilotEnemyManagers(
  raw: unknown
): PilotEnemyManagersState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotEnemyManagersState>;
  if (!src.byId || typeof src.byId !== 'object') return undefined;

  const byId = createEmptyEnemyManagerMap();
  for (const char of getEnemyManagersList()) {
    const val = (src.byId as Record<string, unknown>)[char.id];
    byId[char.id] =
      typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  }
  return { byId };
}

/**
 * Returns all `enemy_manager` character IDs currently seated at `sectorId`.
 */
export function getHostileBaseManagers(
  pilot: Pick<PilotAccount, 'enemyManagers'>,
  sectorId: string
): string[] {
  const byId = pilot.enemyManagers?.byId;
  if (!byId) return [];
  const out: string[] = [];
  for (const char of getEnemyManagersList()) {
    if (byId[char.id] === sectorId) {
      out.push(char.id);
    }
  }
  return out;
}

/**
 * Number of enemy manager seats for a HOSTILE base (0 for non-hostile bases),
 * reusing the same tier helper as allied bases.
 */
export function getHostileBaseManagerSeats(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  if (getSectorFaction(pilot, sectorId) !== 'hostile') return 0;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const tier = getBaseTierForManagerSeats(pilot, sectorId, lifeCfg);
  const baseSeats = Math.max(
    0,
    Math.floor(nationCfg.managers.seatsByTier[tier - 1] ?? 0)
  );
  return baseSeats + getBaseExtraManagerSeats(pilot, sectorId, lifeCfg);
}

function getAllSectorIds(pilot: Pick<PilotAccount, 'baseStates'>): string[] {
  const nodes = getMapNodes();
  if (nodes.length > 0) return nodes.map((n) => n.id);
  return Object.keys(pilot.baseStates ?? {});
}

function createEnemyWithdrawNews(
  worldDay: number,
  sectorId: string,
  managerId: string
): WorldNewsEntry {
  const char = getRosterById(managerId);
  return {
    day: worldDay,
    kind: 'managers',
    sectorId,
    params: {
      type: 'enemy_withdraw',
      managerId,
      name: char?.name ?? managerId,
    },
  };
}

export interface ReleaseEnemyManagersResult {
  pilot: PilotAccount;
  releasedIds: string[];
  news: WorldNewsEntry[];
}

/**
 * Frees any enemy managers seated at `sectorId` back to the free pool (`null`)
 * when a base becomes allied (e.g. captured in battle). Does NOT immediately refill
 * other hostile bases; those refill on the next tick/fill pass.
 * Emits withdraw worldNews only when enemy intel level >= 1.
 */
export function releaseEnemyManagersOnCapture(
  pilot: PilotAccount,
  sectorId: string,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  prevPilotForIntel?: EnemyIntelPilotSlice
): ReleaseEnemyManagersResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.enemyManagers) {
    return { pilot, releasedIds: [], news: [] };
  }
  const existingById = pilot.enemyManagers?.byId;
  if (!existingById) {
    return { pilot, releasedIds: [], news: [] };
  }

  const seated = getHostileBaseManagers(pilot, sectorId);
  if (seated.length === 0) {
    return { pilot, releasedIds: [], news: [] };
  }

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextById = { ...createEmptyEnemyManagerMap(), ...existingById };
  const news: WorldNewsEntry[] = [];
  const intel = getEnemyIntelLevel(prevPilotForIntel ?? pilot, sectorId);

  for (const id of seated) {
    nextById[id] = null;
    if (intel >= 1) {
      news.push(createEnemyWithdrawNews(worldDay, sectorId, id));
    }
  }

  const nextWorldNews = appendWorldNews(pilot.worldNews, news, lifeCfg.newsSize);
  let nextPilot: PilotAccount = {
    ...pilot,
    enemyManagers: { byId: nextById },
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  nextPilot = refreshBaseEffects(nextPilot, {
    nation: nationCfg,
    baseLife: lifeCfg,
  });

  return {
    pilot: nextPilot,
    releasedIds: seated,
    news,
  };
}

export interface SyncEnemyManagersResult {
  pilot: PilotAccount;
  changed: boolean;
  releasedIds: string[];
  assignedIds: string[];
  news: WorldNewsEntry[];
}

/**
 * Synchronizes enemy managers (`pilot.enemyManagers`):
 * - When `switches.enemyManagers` is OFF: immediate no-op (no mutation, no RNG consumed).
 * - Releases any enemy managers on non-hostile bases (and emits withdraw news if newly allied & intel >= 1).
 * - Trims any over-capacity hostile base to `seatsByTier[tier - 1]`.
 * - Fills empty hostile seats from FREE `enemy_manager` IDs by best fit using mirror VSS stats
 *   and deterministic world-seed tie-breaking.
 * - Calls `refreshBaseEffects` after changes.
 */
export function syncEnemyManagers(
  pilot: PilotAccount,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  explicitSeed?: string
): SyncEnemyManagersResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.enemyManagers) {
    return {
      pilot,
      changed: false,
      releasedIds: [],
      assignedIds: [],
      news: [],
    };
  }

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const seedKey = getWorldSeedKey(pilot, explicitSeed);
  const hadInitialized = Boolean(pilot.enemyManagers?.byId);
  const sanitizedPrev = sanitizePilotEnemyManagers(pilot.enemyManagers);
  const byId = sanitizedPrev ? { ...sanitizedPrev.byId } : createEmptyEnemyManagerMap();

  let changed = !hadInitialized;
  const releasedIds: string[] = [];
  const assignedIds: string[] = [];
  const news: WorldNewsEntry[] = [];

  // 1) Release managers seated on bases that are no longer hostile, and trim excess above seatsByTier
  const enemyChars = getEnemyManagersList();
  const bySector = new Map<string, string[]>();
  for (const char of enemyChars) {
    const secId = byId[char.id];
    if (!secId) continue;
    const faction = getSectorFaction(pilot, secId);
    if (faction !== 'hostile') {
      byId[char.id] = null;
      releasedIds.push(char.id);
      changed = true;
      if (faction === 'allied' && getEnemyIntelLevel(pilot, secId) >= 1) {
        news.push(createEnemyWithdrawNews(worldDay, secId, char.id));
      }
      continue;
    }
    const list = bySector.get(secId) ?? [];
    list.push(char.id);
    bySector.set(secId, list);
  }

  for (const [secId, seated] of bySector.entries()) {
    const cap = getHostileBaseManagerSeats(pilot, secId, nationCfg, lifeCfg);
    if (seated.length > cap) {
      const keep = seated.slice(0, cap);
      const drop = seated.slice(cap);
      for (const id of drop) {
        byId[id] = null;
        releasedIds.push(id);
        changed = true;
      }
      bySector.set(secId, keep);
    }
  }

  // 2) Collect open hostile seats
  const w = nationCfg.managers.needWeights;
  const weights: [number, number, number, number, number] = [
    w.military,
    w.economy,
    w.logistics,
    w.civil,
    w.intel,
  ];

  interface HostileOpenSlot {
    sectorId: string;
    tier: number;
    needs: [number, number, number, number, number];
    totalNeed: number;
    seedTie: number;
  }

  const openSlots: HostileOpenSlot[] = [];
  for (const sectorId of getAllSectorIds(pilot)) {
    if (getSectorFaction(pilot, sectorId) !== 'hostile') continue;
    const seats = getHostileBaseManagerSeats(pilot, sectorId, nationCfg, lifeCfg);
    if (seats <= 0) continue;
    const occupied = bySector.get(sectorId)?.length ?? 0;
    const empty = Math.max(0, seats - occupied);
    if (empty <= 0) continue;
    const tier = getBaseTierForManagerSeats(pilot, sectorId, lifeCfg);
    const needs = computeBaseManagerNeeds(pilot, sectorId, lifeCfg, 'hostile');
    const totalNeed =
      needs[0] * weights[0] +
      needs[1] * weights[1] +
      needs[2] * weights[2] +
      needs[3] * weights[3] +
      needs[4] * weights[4];
    const seedTie = hashEnemySeed(`${seedKey}::em_slot::${sectorId}`);
    for (let s = 0; s < empty; s += 1) {
      openSlots.push({ sectorId, tier, needs, totalNeed, seedTie });
    }
  }

  openSlots.sort((a, b) => {
    if (b.totalNeed !== a.totalNeed) return b.totalNeed - a.totalNeed;
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (a.seedTie !== b.seedTie) return a.seedTie - b.seedTie;
    return a.sectorId.localeCompare(b.sectorId);
  });

  // 3) Fill open seats from FREE enemy_manager pool by best fit (mirror VSS stats)
  for (const slot of openSlots) {
    let bestId: string | null = null;
    let bestRawFit = -Infinity;
    let bestHash = 0;

    for (const char of enemyChars) {
      if (byId[char.id] !== null) continue;
      const mirror = getMirror(char.id);
      const stats =
        mirror && 'stats' in mirror ? mirror.stats : char.stats;
      const { rawFit } = computeRawManagerFit(stats, slot.needs, weights);
      const pickHash = hashEnemySeed(
        `${seedKey}::em_pick::${slot.sectorId}::${char.id}`
      );
      if (
        bestId === null ||
        rawFit > bestRawFit ||
        (rawFit === bestRawFit && pickHash < bestHash) ||
        (rawFit === bestRawFit &&
          pickHash === bestHash &&
          char.id.localeCompare(bestId) < 0)
      ) {
        bestId = char.id;
        bestRawFit = rawFit;
        bestHash = pickHash;
      }
    }

    if (!bestId) break;
    byId[bestId] = slot.sectorId;
    assignedIds.push(bestId);
    changed = true;
  }

  if (!changed && news.length === 0) {
    return {
      pilot,
      changed: false,
      releasedIds,
      assignedIds,
      news,
    };
  }

  const nextWorldNews = appendWorldNews(pilot.worldNews, news, lifeCfg.newsSize);
  let nextPilot: PilotAccount = {
    ...pilot,
    enemyManagers: { byId },
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  nextPilot = refreshBaseEffects(nextPilot, {
    nation: nationCfg,
    baseLife: lifeCfg,
  });

  return {
    pilot: nextPilot,
    changed: true,
    releasedIds,
    assignedIds,
    news,
  };
}

/**
 * Base-effect provider `'enemyManagers'`.
 * Returns the mirror manager effect rows (`src: 'enemyManager:E01'`) for each
 * enemy manager seated on a HOSTILE base when `switches.enemyManagers` is ON.
 */
export function enemyManagerBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (!nationCfg.switches.enemyManagers) return [];
  if (getSectorFaction(pilot, sectorId) !== 'hostile') return [];
  const seatedIds = getHostileBaseManagers(pilot, sectorId);
  if (seatedIds.length === 0) return [];

  const rows: BaseEffectRow[] = [];
  for (const id of seatedIds) {
    const char = getRosterById(id);
    if (!char || char.group !== 'enemy_manager') continue;
    const src = `enemyManager:${char.code}`;
    const effects = getManagerEffectRows(id, nationCfg);
    for (const eff of effects) {
      rows.push({ key: eff.key, value: eff.value, src });
    }
  }
  return rows;
}

registerBaseEffectProvider('enemyManagers', enemyManagerBaseEffectProvider);

export type EnemyFundBand = 'abundant' | 'steady' | 'depleted';

export function getEnemyFundBand(
  fund: number,
  healthyAmount: number
): EnemyFundBand {
  const safeFund = Number.isFinite(fund) ? Math.max(0, fund) : 0;
  const safeHealthy = Number.isFinite(healthyAmount)
    ? Math.max(0, healthyAmount)
    : 0;
  if (safeHealthy <= 0) {
    return safeFund > 0 ? 'abundant' : 'steady';
  }
  if (safeFund >= safeHealthy * 1.5) return 'abundant';
  if (safeFund >= safeHealthy * 0.5) return 'steady';
  return 'depleted';
}

export function getLastEnemyFundLedgerNet(
  ledger?: readonly EnemyFundLedgerEntry[] | null
): number | null {
  if (!Array.isArray(ledger) || ledger.length === 0) return null;
  const last = ledger[ledger.length - 1];
  if (!last || typeof last !== 'object') return null;
  const income = Number.isFinite(last.income) ? last.income : 0;
  const subsidy = Number.isFinite(last.subsidy) ? last.subsidy : 0;
  const upkeep = Number.isFinite(last.upkeep) ? last.upkeep : 0;
  const spent = Number.isFinite(last.spent) ? last.spent : 0;
  return Math.round(income + subsidy - upkeep - spent);
}
