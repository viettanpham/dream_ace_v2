import { getRosterById, type RosterVssManager } from '../data/characterRoster';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseEffectRow,
  BaseLifeConfig,
  BaseSiegeConfig,
  CouncilPolicyPayload,
  ForceCommitColumnId,
  ForceCommitRowId,
  NationConfig,
  NationInboxItem,
  NationPolicyDef,
  PilotAccount,
  PilotEnemyPoliciesState,
  PilotNationPoliciesState,
  PilotNationPolicySlots,
  PolicyActionReason,
  PolicyGroup,
  WorldNewsEntry,
} from '../types/game';
import {
  registerBaseEffectProvider,
  type BaseEffectAdminConfigInput,
} from './baseEffects';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { getBaseEffectivePopCap, isCapitalScaled } from './capitalScale';
import { getSectorFaction, neighbours } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import {
  createInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';

const POLICY_NEWS_SECTOR_ID = 'vss_hq';

export const DEFAULT_ALLIED_NATION_NAME_VI = 'Liên Minh VSS';
export const DEFAULT_ALLIED_NATION_NAME_EN = 'VSS Alliance';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function getPolicyMap(
  nationCfg: NationConfig
): Map<string, NationPolicyDef> {
  const map = new Map<string, NationPolicyDef>();
  for (const def of nationCfg.policies.list) {
    if (def && typeof def.id === 'string' && def.id.trim().length > 0) {
      map.set(def.id.trim(), def);
    }
  }
  return map;
}

export function getPolicyGroup(def: Pick<NationPolicyDef, 'group'>): PolicyGroup {
  return def.group === 'posture' ? 'posture' : 'domestic';
}

export function getAlliedNationName(lang: 'vi' | 'en' = 'vi'): string {
  return lang === 'en'
    ? DEFAULT_ALLIED_NATION_NAME_EN
    : DEFAULT_ALLIED_NATION_NAME_VI;
}

/**
 * Formats every policy display name as "[<nationName>] <policyName>".
 */
export function formatPolicyDisplayName(
  def: Pick<NationPolicyDef, 'id' | 'nameVi' | 'nameEn'>,
  nationName: string,
  lang: 'vi' | 'en' = 'vi'
): string {
  const baseName = lang === 'en' ? def.nameEn || def.id : def.nameVi || def.id;
  const cleanNation = nationName.trim() || getAlliedNationName(lang);
  return `[${cleanNation}] ${baseName}`;
}

/**
 * Symmetric conflict check between two policy IDs (either direction in `conflictsWith`).
 */
export function policiesConflict(
  idA: string,
  idB: string,
  policyMap: ReadonlyMap<string, NationPolicyDef>
): boolean {
  if (!idA || !idB || idA === idB) return false;
  const defA = policyMap.get(idA);
  const defB = policyMap.get(idB);
  if (defA?.conflictsWith?.includes(idB)) return true;
  if (defB?.conflictsWith?.includes(idA)) return true;
  return false;
}

/**
 * Finds the first active policy ID that conflicts with `candidateId`, or null.
 */
export function findConflictingActivePolicy(
  candidateId: string,
  activeIds: Iterable<string>,
  policyMap: ReadonlyMap<string, NationPolicyDef>
): string | null {
  for (const activeId of activeIds) {
    if (!activeId || activeId === candidateId) continue;
    if (policiesConflict(candidateId, activeId, policyMap)) {
      return activeId;
    }
  }
  return null;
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

function getSlotCounts(nationCfg: NationConfig): {
  postureSlots: number;
  domesticSlots: number;
} {
  const postureSlots = Math.max(
    0,
    Math.floor(nationCfg.policies.postureSlots ?? 2)
  );
  const domesticSlots = Math.max(
    0,
    Math.floor(nationCfg.policies.domesticSlots ?? 2)
  );
  return { postureSlots, domesticSlots };
}

function sanitizeSlotArray(
  rawArr: unknown,
  length: number,
  seen: Set<string>
): Array<string | null> {
  const src = Array.isArray(rawArr) ? rawArr : [];
  const out: Array<string | null> = [];
  for (let i = 0; i < length; i += 1) {
    const rawId = src[i];
    const cleanId =
      typeof rawId === 'string' && rawId.trim().length > 0
        ? rawId.trim()
        : null;
    if (cleanId && !seen.has(cleanId)) {
      seen.add(cleanId);
      out.push(cleanId);
    } else {
      out.push(null);
    }
  }
  return out;
}

function sanitizeManualArray(rawArr: unknown, length: number): boolean[] {
  const src = Array.isArray(rawArr) ? rawArr : [];
  const out: boolean[] = [];
  for (let i = 0; i < length; i += 1) {
    out.push(Boolean(src[i]));
  }
  return out;
}

function sanitizeOptionalNonNegInt(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  return undefined;
}

/**
 * Sanitizes optional `pilot.nationPolicies` while preserving `undefined`
 * for old saves without policies.
 * Automatically migrates legacy flat `slots: (id|null)[]` -> empty posture slots + domestic slots = old picks.
 */
export function sanitizePilotNationPolicies(
  raw: unknown,
  rawNationCfg?: Partial<NationConfig> | null
): PilotNationPoliciesState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);

  const seen = new Set<string>();
  let posture: Array<string | null>;
  let domestic: Array<string | null>;
  let manualPosture: boolean[];
  let manualDomestic: boolean[];

  const rawSlots = src.slots;
  if (Array.isArray(rawSlots)) {
    // Legacy flat 2-slot save: posture slots start empty, domestic slots = old picks.
    posture = Array.from({ length: postureSlots }, () => null);
    domestic = sanitizeSlotArray(rawSlots, domesticSlots, seen);
    manualPosture = Array.from({ length: postureSlots }, () => false);
    manualDomestic = sanitizeManualArray(src.manual, domesticSlots);
  } else if (rawSlots && typeof rawSlots === 'object') {
    const grouped = rawSlots as Partial<PilotNationPolicySlots>;
    posture = sanitizeSlotArray(grouped.posture, postureSlots, seen);
    domestic = sanitizeSlotArray(grouped.domestic, domesticSlots, seen);
    manualPosture = sanitizeManualArray(grouped.manualPosture, postureSlots);
    manualDomestic = sanitizeManualArray(grouped.manualDomestic, domesticSlots);
  } else {
    posture = Array.from({ length: postureSlots }, () => null);
    domestic = Array.from({ length: domesticSlots }, () => null);
    manualPosture = Array.from({ length: postureSlots }, () => false);
    manualDomestic = Array.from({ length: domesticSlots }, () => false);
  }

  const lastProposalMonth = sanitizeOptionalNonNegInt(src.lastProposalMonth);
  const calmPostureMonths = sanitizeOptionalNonNegInt(src.calmPostureMonths);
  const lastLostBaseMonth = sanitizeOptionalNonNegInt(src.lastLostBaseMonth);
  const lastRaidedMonth = sanitizeOptionalNonNegInt(src.lastRaidedMonth);

  return {
    slots: {
      posture,
      domestic,
      manualPosture,
      manualDomestic,
    },
    ...(lastProposalMonth !== undefined ? { lastProposalMonth } : {}),
    ...(calmPostureMonths !== undefined ? { calmPostureMonths } : {}),
    ...(lastLostBaseMonth !== undefined ? { lastLostBaseMonth } : {}),
    ...(lastRaidedMonth !== undefined ? { lastRaidedMonth } : {}),
  };
}

export function sanitizePilotEnemyPolicies(
  raw: unknown,
  rawNationCfg?: Partial<NationConfig> | null
): PilotEnemyPoliciesState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotEnemyPoliciesState>;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  const seen = new Set<string>();
  const posture = sanitizeSlotArray(src.posture, postureSlots, seen);
  const domestic = sanitizeSlotArray(src.domestic, domesticSlots, seen);
  const calmPostureMonths = sanitizeOptionalNonNegInt(src.calmPostureMonths);
  const lastLostBaseMonth = sanitizeOptionalNonNegInt(src.lastLostBaseMonth);
  const lastRaidedMonth = sanitizeOptionalNonNegInt(src.lastRaidedMonth);
  return {
    posture,
    domestic,
    ...(calmPostureMonths !== undefined ? { calmPostureMonths } : {}),
    ...(lastLostBaseMonth !== undefined ? { lastLostBaseMonth } : {}),
    ...(lastRaidedMonth !== undefined ? { lastRaidedMonth } : {}),
  };
}

export function ensurePoliciesState(
  pilot: Pick<PilotAccount, 'nationPolicies'>,
  nationCfg: NationConfig
): PilotNationPoliciesState {
  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  const sanitized = sanitizePilotNationPolicies(pilot.nationPolicies, nationCfg);
  if (sanitized) return sanitized;
  return {
    slots: {
      posture: Array.from({ length: postureSlots }, () => null),
      domestic: Array.from({ length: domesticSlots }, () => null),
      manualPosture: Array.from({ length: postureSlots }, () => false),
      manualDomestic: Array.from({ length: domesticSlots }, () => false),
    },
  };
}

export function getAllActiveSlotIds(
  slots: PilotNationPolicySlots | PilotEnemyPoliciesState | undefined | null
): string[] {
  if (!slots) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of [...(slots.posture ?? []), ...(slots.domestic ?? [])]) {
    if (typeof id === 'string' && id.trim().length > 0 && !seen.has(id.trim())) {
      seen.add(id.trim());
      out.push(id.trim());
    }
  }
  return out;
}

export interface ActivePolicyEntry {
  def: NationPolicyDef;
  scale: number;
}

/**
 * Returns active policy definitions and effect scale for a side ('allied' or 'hostile').
 * For 'hostile', policies in the active enemy leader's specialty list are scaled by specialtyMultPct / 100 (default 1.25).
 */
export function getActivePolicyEntriesForSide(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'> | undefined | null,
  side: 'allied' | 'hostile',
  rawNationCfg?: Partial<NationConfig> | null
): ActivePolicyEntry[] {
  if (!pilot) return [];
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) return [];

  const policyMap = getPolicyMap(nationCfg);
  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);

  let rawPosture: Array<string | null> = [];
  let rawDomestic: Array<string | null> = [];
  let specialtySet: Set<string> | null = null;
  let specialtyScale = 1;

  if (side === 'allied') {
    const sanitized = sanitizePilotNationPolicies(pilot.nationPolicies, nationCfg);
    if (!sanitized) return [];
    rawPosture = sanitized.slots.posture.slice(0, postureSlots);
    rawDomestic = sanitized.slots.domestic.slice(0, domesticSlots);
  } else {
    const ep = pilot.enemyFaction?.policies;
    if (!ep) return [];
    rawPosture = (ep.posture ?? []).slice(0, postureSlots);
    rawDomestic = (ep.domestic ?? []).slice(0, domesticSlots);
    const leaderId = pilot.enemyFaction?.leaderId;
    if (leaderId) {
      const profile = nationCfg.enemy.policyProfiles?.[leaderId];
      if (profile) {
        specialtySet = new Set(profile.specialty ?? []);
        specialtyScale = Math.max(0, (profile.specialtyMultPct ?? 125) / 100);
      }
    }
  }

  const seen = new Set<string>();
  const out: ActivePolicyEntry[] = [];
  for (const rawId of [...rawPosture, ...rawDomestic]) {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) continue;
    const id = rawId.trim();
    if (seen.has(id)) continue;
    const def = policyMap.get(id);
    if (!def) continue;
    seen.add(id);
    const scale = specialtySet?.has(id) ? specialtyScale : 1;
    out.push({ def, scale });
  }
  return out;
}

/**
 * BR-14 ITEM 2: Multiplies rankMult_<buffId> across all active policies on `side`.
 * Stored as x100 (e.g. 150 = x1.5, 125 = x1.25 -> product 1.875).
 */
export function getPolicyRankMultiplier(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'> | undefined | null,
  side: 'allied' | 'hostile',
  buffId: string,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const key = `rankMult_${buffId}`;
  const entries = getActivePolicyEntriesForSide(pilot, side, rawNationCfg);
  let mult = 1;
  for (const { def, scale } of entries) {
    for (const eff of def.effects) {
      if (eff.key !== key || !Number.isFinite(eff.value)) continue;
      const effMult = (eff.value / 100) * scale;
      mult *= Math.max(0, effMult);
    }
  }
  return round4(mult);
}

/**
 * BR-14 ITEM 2: Sums an additive numeric policy effect key across all active policies on `side`.
 */
export function getPolicyEffectSum(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'> | undefined | null,
  side: 'allied' | 'hostile',
  key: string,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const entries = getActivePolicyEntriesForSide(pilot, side, rawNationCfg);
  let total = 0;
  for (const { def, scale } of entries) {
    for (const eff of def.effects) {
      if (eff.key !== key || !Number.isFinite(eff.value)) continue;
      total += eff.value * scale;
    }
  }
  return round4(total);
}

/**
 * BR-14 ITEM 2: Returns total commit point shift (for row/col) and commitBudgetDelta for `side`.
 */
export function getPolicyCommitModifiers(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'> | undefined | null,
  side: 'allied' | 'hostile',
  row: ForceCommitRowId,
  col: ForceCommitColumnId,
  rawNationCfg?: Partial<NationConfig> | null
): { shift: number; budgetDelta: number } {
  const entries = getActivePolicyEntriesForSide(pilot, side, rawNationCfg);
  const specificKey = `commitShift_${row}_${col}`;
  const allKey = `commitShiftAll_${col}`;
  let shift = 0;
  let budgetDelta = 0;
  for (const { def, scale } of entries) {
    for (const eff of def.effects) {
      if (!Number.isFinite(eff.value)) continue;
      if (eff.key === specificKey || eff.key === allKey) {
        shift += eff.value * scale;
      } else if (eff.key === 'commitBudgetDelta') {
        budgetDelta += eff.value * scale;
      }
    }
  }
  return { shift: round4(shift), budgetDelta: round4(budgetDelta) };
}

function isFrontBaseForFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile'
): boolean {
  const opp = faction === 'allied' ? 'hostile' : 'allied';
  for (const nId of neighbours(sectorId)) {
    if (getSectorFaction(pilot, nId) === opp) return true;
  }
  return false;
}

/**
 * Base effect provider `'policy'`.
 * When `switches.policies` is ON, every ALLIED base receives effect rows from all
 * active allied policy slots, and every HOSTILE base receives effect rows from all
 * active enemy policy slots (with specialty scaling).
 */
export function policyBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (!nationCfg.switches.policies) return [];

  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied' && faction !== 'hostile') return [];

  const entries = getActivePolicyEntriesForSide(pilot, faction, nationCfg);
  if (entries.length === 0) return [];

  const isFront = isFrontBaseForFaction(pilot, sectorId, faction);
  const rows: BaseEffectRow[] = [];

  for (const { def, scale } of entries) {
    const src = faction === 'allied' ? `policy:${def.id}` : `enemyPolicy:${def.id}`;
    for (const eff of def.effects) {
      if (
        !eff ||
        typeof eff.key !== 'string' ||
        eff.key.trim().length === 0 ||
        typeof eff.value !== 'number' ||
        !Number.isFinite(eff.value)
      ) {
        continue;
      }
      const key = eff.key.trim();
      // Border Watch raidChancePct applies at front bases only.
      if (key === 'raidChancePct' && def.id === 'canh_gioi_bien_phong' && !isFront) {
        continue;
      }
      rows.push({
        key,
        value: round4(eff.value * scale),
        src,
      });
    }
  }

  return rows;
}

registerBaseEffectProvider('policy', policyBaseEffectProvider);

export interface AutoPolicyPickSummary {
  picks: string[];
  raidsActive: number;
  avgSecurity: number;
  freePopRoomRatio: number;
}

/**
 * Computes priority-ordered auto DOMESTIC policy picks based on a faction's base situation.
 * Order:
 *  1) raidsActive >= 2 or avg >= 55 -> tong_dong_vien
 *  2) avg >= 40 -> tang_cuong_tuan_tra
 *  3) avg < 25 -> uu_tien_kinh_te
 *  4) free population room > 50% -> mo_cua_nhap_cu
 */
export function computeAutoPolicyPicks(
  pilot: Pick<PilotAccount, 'baseStates'>,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  side: 'allied' | 'hostile' = 'allied'
): AutoPolicyPickSummary {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const policyMap = getPolicyMap(nationCfg);
  const nodes = getMapNodes();

  let raidsActive = 0;
  let securitySum = 0;
  let securityCount = 0;
  let totalPop = 0;
  let totalPopCap = 0;

  for (const node of nodes) {
    if (getSectorFaction(pilot, node.id) !== side) continue;
    const bs = pilot.baseStates?.[node.id];
    if (bs?.underAttack) {
      raidsActive += 1;
    }
    const life = bs?.life;
    if (!life) continue;
    securitySum += clamp(Number.isFinite(life.score) ? life.score : 0, 0, 100);
    securityCount += 1;

    if (isCapitalScaled(life, node.baseType, lifeCfg)) {
      continue;
    }

    const completedBuildings = (life.buildings ?? [])
      .filter((b) => b.level > 0)
      .map((b) => ({ id: b.id, level: b.level }));
    const mods = getBaseModifiers(
      {
        baseType: node.baseType,
        tier: life.tier,
        traits: life.traits,
        buildings: completedBuildings,
        pop: life.pop,
        effects: life.effectRows,
        mkFloor: life.mkFloor,
        capitalScaled: life.capitalScaled,
      },
      lifeCfg
    );
    const popCapEff = Math.max(
      1,
      getBaseEffectivePopCap(life, node.baseType, lifeCfg, mods.popCapMultPct)
    );
    totalPop += Math.max(0, life.pop);
    totalPopCap += popCapEff;
  }

  const avgSecurity = securityCount > 0 ? securitySum / securityCount : 25;
  const freePopRoomRatio =
    totalPopCap > 0 ? Math.max(0, (totalPopCap - totalPop) / totalPopCap) : 0;

  const ordered: string[] = [];
  const pushIfKnownDomestic = (id: string) => {
    const def = policyMap.get(id);
    if (def && getPolicyGroup(def) === 'domestic' && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  if (raidsActive >= 2 || avgSecurity >= 55) {
    pushIfKnownDomestic('tong_dong_vien');
  }
  if (avgSecurity >= 40) {
    pushIfKnownDomestic('tang_cuong_tuan_tra');
  }
  if (avgSecurity < 25) {
    pushIfKnownDomestic('uu_tien_kinh_te');
  }
  if (freePopRoomRatio > 0.5) {
    pushIfKnownDomestic('mo_cua_nhap_cu');
  }

  return {
    picks: ordered,
    raidsActive,
    avgSecurity,
    freePopRoomRatio,
  };
}

export interface AutoPosturePickSummary {
  picks: string[];
  besiegedCount: number;
  lostBaseLastMonth: boolean;
  hasWeakAdjacentEnemy: boolean;
  raidedLastMonth: boolean;
  nextCalmPostureMonths: number;
}

/**
 * BR-14 ITEM 3: Computes priority-ordered auto POSTURE picks for `side` ('allied' or 'hostile').
 * Priority order:
 *  1) phong_thu_chieu_sau: >= 2 own bases besieged OR a base lost last month
 *  2) tong_tien_cong: no own base besieged AND an adjacent enemy base avg(HP%, shield%) < autoOffensiveAvgPct (50%)
 *  3) canh_gioi_bien_phong: an own base raided last month (fleet movement check treated as false until BR-18)
 *  4) phat_trien_hoa_binh: none of the above for 2 consecutive months
 */
export function computeAutoPosturePicks(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationPolicies' | 'enemyFaction'>,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rawBaseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  side: 'allied' | 'hostile' = 'allied'
): AutoPosturePickSummary {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const policyMap = getPolicyMap(nationCfg);
  const nodes = getMapNodes();
  const oppSide: 'allied' | 'hostile' = side === 'allied' ? 'hostile' : 'allied';
  const safeMonth = Math.max(0, Math.floor(month || 0));
  const offensiveThreshold =
    typeof nationCfg.policies.autoOffensiveAvgPct === 'number' &&
    Number.isFinite(nationCfg.policies.autoOffensiveAvgPct)
      ? nationCfg.policies.autoOffensiveAvgPct
      : 50;

  let besiegedCount = 0;
  let hasWeakAdjacentEnemy = false;
  let raidedFromBaseState = false;
  const checkedEnemies = new Set<string>();

  for (const node of nodes) {
    if (getSectorFaction(pilot, node.id) !== side) continue;
    const bs = pilot.baseStates?.[node.id];
    if (bs?.underAttack) {
      besiegedCount += 1;
    }
    if (
      typeof bs?.lastAttackedMonth === 'number' &&
      Number.isFinite(bs.lastAttackedMonth) &&
      safeMonth > 0 &&
      bs.lastAttackedMonth >= safeMonth - 1
    ) {
      raidedFromBaseState = true;
    }

    for (const nId of neighbours(node.id)) {
      if (checkedEnemies.has(nId)) continue;
      if (getSectorFaction(pilot, nId) !== oppSide) continue;
      checkedEnemies.add(nId);
      const enemyNode = getMapNodeById(nId);
      if (!enemyNode) continue;
      const enemyBs = pilot.baseStates?.[nId];
      const siege = getBaseSiege(
        enemyBs,
        enemyNode.baseType,
        rawBaseSiegeCfg,
        lifeCfg
      );
      const { hpPct, shieldPct } = getSiegePct(siege);
      const avgPct = (hpPct + shieldPct) / 2;
      if (avgPct < offensiveThreshold) {
        hasWeakAdjacentEnemy = true;
      }
    }
  }

  const prevState =
    side === 'allied' ? pilot.nationPolicies : pilot.enemyFaction?.policies;
  const lostBaseLastMonth =
    typeof prevState?.lastLostBaseMonth === 'number' &&
    safeMonth > 0 &&
    prevState.lastLostBaseMonth >= safeMonth - 1;
  const raidedLastMonth =
    raidedFromBaseState ||
    (typeof prevState?.lastRaidedMonth === 'number' &&
      safeMonth > 0 &&
      prevState.lastRaidedMonth >= safeMonth - 1);
  // Enemy fleets do not exist yet (BR-18); treat known enemy fleet moving to front as false.
  const knownEnemyFleetMoving = false;

  const triggerDefense = besiegedCount >= 2 || lostBaseLastMonth;
  const triggerOffensive = besiegedCount === 0 && hasWeakAdjacentEnemy;
  const triggerBorder = raidedLastMonth || knownEnemyFleetMoving;

  const anyActiveTrigger = triggerDefense || triggerOffensive || triggerBorder;
  const prevCalm = prevState?.calmPostureMonths ?? 0;
  const nextCalmPostureMonths = anyActiveTrigger ? 0 : prevCalm + 1;
  const triggerPeace = !anyActiveTrigger && nextCalmPostureMonths >= 2;

  const ordered: string[] = [];
  const pushIfKnownPosture = (id: string) => {
    const def = policyMap.get(id);
    if (def && getPolicyGroup(def) === 'posture' && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  if (triggerDefense) pushIfKnownPosture('phong_thu_chieu_sau');
  if (triggerOffensive) pushIfKnownPosture('tong_tien_cong');
  if (triggerBorder) pushIfKnownPosture('canh_gioi_bien_phong');
  if (triggerPeace) pushIfKnownPosture('phat_trien_hoa_binh');

  return {
    picks: ordered,
    besiegedCount,
    lostBaseLastMonth,
    hasWeakAdjacentEnemy,
    raidedLastMonth,
    nextCalmPostureMonths,
  };
}

function getActiveOfficeManagers(
  pilot: Pick<PilotAccount, 'managers'>
): RosterVssManager[] {
  const byId = pilot.managers?.byId;
  if (!byId) return [];
  const out: RosterVssManager[] = [];
  const sortedIds = Object.keys(byId).sort();
  for (const id of sortedIds) {
    const entry = byId[id];
    if (!entry || entry.status !== 'active' || !entry.sectorId) continue;
    const ch = getRosterById(id);
    if (!ch || ch.group !== 'vss_manager') continue;
    out.push(ch);
  }
  return out;
}

export function makePolicyNewsEntry(
  day: number,
  def: NationPolicyDef | null,
  opts: {
    slot: number;
    group?: PolicyGroup;
    source: 'council' | 'commander' | 'auto' | 'cleared' | 'enemy';
    nationNameVi?: string;
    nationNameEn?: string;
    votesFor?: number;
    votesAgainst?: number;
  }
): WorldNewsEntry {
  const params: Record<string, string | number | boolean> = {
    slot: opts.slot,
    source: opts.source,
    nationNameVi: opts.nationNameVi ?? DEFAULT_ALLIED_NATION_NAME_VI,
    nationNameEn: opts.nationNameEn ?? DEFAULT_ALLIED_NATION_NAME_EN,
  };
  if (opts.group) params.group = opts.group;
  if (def) {
    params.policyId = def.id;
    params.nameVi = def.nameVi;
    params.nameEn = def.nameEn;
  }
  if (opts.votesFor !== undefined) params.votesFor = opts.votesFor;
  if (opts.votesAgainst !== undefined) params.votesAgainst = opts.votesAgainst;
  return {
    day: Math.max(0, Math.floor(day || 0)),
    kind: 'policy',
    sectorId: POLICY_NEWS_SECTOR_ID,
    params,
  };
}

export interface MonthlyPoliciesTickResult {
  pilot: PilotAccount;
  changed: boolean;
  proposalItem?: NationInboxItem;
  news: WorldNewsEntry[];
}

function fillGroupDesiredSlots(
  currentIds: Array<string | null>,
  manualFlags: boolean[],
  slotCount: number,
  candidates: string[],
  alreadyActiveAcrossAll: Set<string>,
  policyMap: ReadonlyMap<string, NationPolicyDef>,
  neverSet?: ReadonlySet<string>
): Array<string | null> {
  const desired: Array<string | null> = [];
  const chosenInGroup = new Set<string>();
  for (let i = 0; i < slotCount; i += 1) {
    if (manualFlags[i]) {
      const id = currentIds[i] ?? null;
      desired.push(id);
      if (id) {
        chosenInGroup.add(id);
        alreadyActiveAcrossAll.add(id);
      }
    } else {
      desired.push(null);
    }
  }

  for (let i = 0; i < slotCount; i += 1) {
    if (manualFlags[i]) continue;
    let picked: string | null = null;
    for (const candidate of candidates) {
      if (neverSet?.has(candidate)) continue;
      if (chosenInGroup.has(candidate) || alreadyActiveAcrossAll.has(candidate)) {
        continue;
      }
      if (findConflictingActivePolicy(candidate, alreadyActiveAcrossAll, policyMap)) {
        continue;
      }
      picked = candidate;
      break;
    }
    desired[i] = picked;
    if (picked) {
      chosenInGroup.add(picked);
      alreadyActiveAcrossAll.add(picked);
    }
  }

  return desired;
}

/**
 * Monthly national policy tick.
 * - When `switches.policies` is OFF: no-op, returns exact pilot untouched.
 * - Computes posture auto picks + domestic auto picks for non-manual slots, respecting conflicts.
 * - If `switches.council` is ON and active managers are in office: creates a
 *   `'council_policy'` inbox proposal every `council.proposeEveryMonths` per group.
 * - Otherwise applies non-manual auto picks directly and emits world news.
 */
export function runMonthlyPoliciesTick(
  pilot: PilotAccount,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rng: () => number = Math.random,
  rawBaseSiegeCfg?: Partial<BaseSiegeConfig> | null
): MonthlyPoliciesTickResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { pilot, changed: false, news: [] };
  }

  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  if (postureSlots === 0 && domesticSlots === 0) {
    return { pilot, changed: false, news: [] };
  }

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const policyMap = getPolicyMap(nationCfg);
  const current = ensurePoliciesState(pilot, nationCfg);

  const postureAuto = computeAutoPosturePicks(
    pilot,
    month,
    nationCfg,
    lifeCfg,
    rawBaseSiegeCfg,
    'allied'
  );
  const domesticAuto = computeAutoPolicyPicks(pilot, nationCfg, lifeCfg, 'allied');

  // Seed active set with ALL manual policies first so auto picks never conflict with manual choices.
  const lockedActive = new Set<string>();
  for (let i = 0; i < postureSlots; i += 1) {
    if (current.slots.manualPosture[i] && current.slots.posture[i]) {
      lockedActive.add(current.slots.posture[i]!);
    }
  }
  for (let i = 0; i < domesticSlots; i += 1) {
    if (current.slots.manualDomestic[i] && current.slots.domestic[i]) {
      lockedActive.add(current.slots.domestic[i]!);
    }
  }

  const desiredPosture = fillGroupDesiredSlots(
    current.slots.posture,
    current.slots.manualPosture,
    postureSlots,
    postureAuto.picks,
    lockedActive,
    policyMap
  );
  const desiredDomestic = fillGroupDesiredSlots(
    current.slots.domestic,
    current.slots.manualDomestic,
    domesticSlots,
    domesticAuto.picks,
    lockedActive,
    policyMap
  );

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const activeManagers = getActiveOfficeManagers(pilot);
  const useCouncil = nationCfg.switches.council && activeManagers.length > 0;

  if (!useCouncil) {
    const emittedNews: WorldNewsEntry[] = [];
    let slotChanged = false;

    for (let i = 0; i < postureSlots; i += 1) {
      if (current.slots.manualPosture[i]) continue;
      if (desiredPosture[i] !== current.slots.posture[i]) {
        slotChanged = true;
        const nextId = desiredPosture[i];
        if (nextId) {
          const def = policyMap.get(nextId) ?? null;
          emittedNews.push(
            makePolicyNewsEntry(worldDay, def, {
              group: 'posture',
              slot: i,
              source: 'auto',
            })
          );
        }
      }
    }

    for (let i = 0; i < domesticSlots; i += 1) {
      if (current.slots.manualDomestic[i]) continue;
      if (desiredDomestic[i] !== current.slots.domestic[i]) {
        slotChanged = true;
        const nextId = desiredDomestic[i];
        if (nextId) {
          const def = policyMap.get(nextId) ?? null;
          emittedNews.push(
            makePolicyNewsEntry(worldDay, def, {
              group: 'domestic',
              slot: i,
              source: 'auto',
            })
          );
        }
      }
    }

    const calmChanged =
      (current.calmPostureMonths ?? 0) !== postureAuto.nextCalmPostureMonths;

    if (!slotChanged && !calmChanged && pilot.nationPolicies) {
      return { pilot, changed: false, news: [] };
    }

    const nextWorldNews = appendWorldNews(
      pilot.worldNews,
      emittedNews,
      lifeCfg.newsSize
    );

    return {
      pilot: {
        ...pilot,
        nationPolicies: {
          ...current,
          slots: {
            ...current.slots,
            posture: desiredPosture,
            domestic: desiredDomestic,
          },
          calmPostureMonths: postureAuto.nextCalmPostureMonths,
        },
        ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
      },
      changed: slotChanged,
      news: emittedNews,
    };
  }

  // Council path: propose at most once every `proposeEveryMonths`, never duplicating an open proposal.
  const safeMonth = Math.max(0, Math.floor(month || 0));
  const cadence = Math.max(1, Math.floor(nationCfg.council.proposeEveryMonths));
  const updatedCalmPilot: PilotAccount = {
    ...pilot,
    nationPolicies: {
      ...current,
      calmPostureMonths: postureAuto.nextCalmPostureMonths,
    },
  };

  if (
    current.lastProposalMonth !== undefined &&
    safeMonth - current.lastProposalMonth < cadence
  ) {
    return { pilot: updatedCalmPilot, changed: false, news: [] };
  }

  const hasOpenProposal = (pilot.nationInbox?.items ?? []).some(
    (it) => it.status === 'open' && it.kind === 'council_policy'
  );
  if (hasOpenProposal) {
    return { pilot: updatedCalmPilot, changed: false, news: [] };
  }

  const currentlyActiveSet = new Set(getAllActiveSlotIds(current.slots));
  const groupsToCheck: Array<{
    group: PolicyGroup;
    cur: Array<string | null>;
    manual: boolean[];
    desired: Array<string | null>;
    count: number;
  }> = [
    {
      group: 'posture',
      cur: current.slots.posture,
      manual: current.slots.manualPosture,
      desired: desiredPosture,
      count: postureSlots,
    },
    {
      group: 'domestic',
      cur: current.slots.domestic,
      manual: current.slots.manualDomestic,
      desired: desiredDomestic,
      count: domesticSlots,
    },
  ];

  let targetGroup: PolicyGroup | null = null;
  let targetSlot = -1;
  let fromPolicy: string | null = null;
  let toPolicy: string | null = null;

  const findProposal = (preferNonActive: boolean) => {
    for (const g of groupsToCheck) {
      for (let i = 0; i < g.count; i += 1) {
        if (g.manual[i]) continue;
        const to = g.desired[i];
        if (to === null || to === g.cur[i]) continue;
        if (preferNonActive && currentlyActiveSet.has(to)) continue;
        // Check conflicts against active policies excluding the slot being replaced
        const otherActive = new Set<string>();
        for (const og of groupsToCheck) {
          for (let j = 0; j < og.count; j += 1) {
            if (og.group === g.group && j === i) continue;
            if (og.cur[j]) otherActive.add(og.cur[j]!);
          }
        }
        if (findConflictingActivePolicy(to, otherActive, policyMap)) continue;
        targetGroup = g.group;
        targetSlot = i;
        fromPolicy = g.cur[i] ?? null;
        toPolicy = to;
        return true;
      }
    }
    return false;
  };

  if (!findProposal(true)) {
    findProposal(false);
  }

  if (targetGroup === null || targetSlot === -1 || !toPolicy) {
    return { pilot: updatedCalmPilot, changed: false, news: [] };
  }

  let votesFor = 0;
  let votesAgainst = 0;
  const votes: Array<Record<string, boolean>> = [];

  for (const mgr of activeManagers) {
    const likes = nationCfg.council.domainLikes[mgr.domain] ?? [];
    const voteYes = likes.includes(toPolicy) ? true : rng() < 0.5;
    if (voteYes) votesFor += 1;
    else votesAgainst += 1;
    votes.push({ [mgr.id]: voteYes });
  }

  const councilPick = votesFor > votesAgainst ? 'approve' : 'reject';
  const voteDays = Math.max(1, Math.floor(nationCfg.council.voteDays));
  const risk = nationCfg.inbox.riskByAction.council_policy ?? 'medium';

  const payload: CouncilPolicyPayload = {
    group: targetGroup,
    slot: targetSlot,
    from: fromPolicy,
    to: toPolicy,
    votesFor,
    votesAgainst,
    votes,
  };

  const pilotWithMonth: PilotAccount = {
    ...updatedCalmPilot,
    nationPolicies: {
      ...updatedCalmPilot.nationPolicies!,
      lastProposalMonth: safeMonth,
    },
  };

  const created = createInboxItem(
    pilotWithMonth,
    {
      kind: 'council_policy',
      action: 'council_policy',
      createdDay: worldDay,
      deadlineDay: worldDay + voteDays,
      risk,
      councilPick,
      payload: payload as unknown as Record<string, unknown>,
    },
    nationCfg
  );

  return {
    pilot: created.pilot,
    changed: true,
    proposalItem: created.item,
    news: [],
  };
}

/**
 * Inbox handler for `'council_policy'` items (supports per-group slots and conflict check).
 */
export function applyCouncilPolicyInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, nationCfg, baseLifeCfg, day } = ctx;

  if (choice === 'reject') {
    return { ok: true, status: 'rejected', pilot };
  }
  if (choice !== 'approve') {
    return { ok: false, reason: 'invalid_choice' };
  }

  const rawPayload = item.payload as Partial<CouncilPolicyPayload> | undefined;
  const slot =
    typeof rawPayload?.slot === 'number' && Number.isInteger(rawPayload.slot)
      ? rawPayload.slot
      : -1;

  const rawTo = rawPayload?.to;
  const toPolicy =
    rawTo === null || rawTo === undefined
      ? null
      : typeof rawTo === 'string' && rawTo.trim().length > 0
        ? rawTo.trim()
        : null;

  const policyMap = getPolicyMap(nationCfg);
  const def = toPolicy ? policyMap.get(toPolicy) ?? null : null;
  if (toPolicy !== null && !def) {
    return { ok: false, reason: 'invalid_choice' };
  }

  const group: PolicyGroup =
    rawPayload?.group === 'posture' || rawPayload?.group === 'domestic'
      ? rawPayload.group
      : def
        ? getPolicyGroup(def)
        : 'domestic';

  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  const slotCount = group === 'posture' ? postureSlots : domesticSlots;
  if (slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_choice' };
  }
  if (def && getPolicyGroup(def) !== group) {
    return { ok: false, reason: 'invalid_choice' };
  }

  const current = ensurePoliciesState(pilot, nationCfg);
  const nextPosture = [...current.slots.posture];
  const nextDomestic = [...current.slots.domestic];
  const targetArr = group === 'posture' ? nextPosture : nextDomestic;
  const targetManual =
    group === 'posture'
      ? current.slots.manualPosture
      : current.slots.manualDomestic;

  if (toPolicy !== null) {
    // Check conflict against all other active slots across both groups.
    const otherActive: string[] = [];
    for (let i = 0; i < nextPosture.length; i += 1) {
      if (group === 'posture' && i === slot) continue;
      if (nextPosture[i]) otherActive.push(nextPosture[i]!);
    }
    for (let i = 0; i < nextDomestic.length; i += 1) {
      if (group === 'domestic' && i === slot) continue;
      if (nextDomestic[i]) otherActive.push(nextDomestic[i]!);
    }
    if (findConflictingActivePolicy(toPolicy, otherActive, policyMap)) {
      return { ok: false, reason: 'invalid_choice' };
    }

    for (let i = 0; i < slotCount; i += 1) {
      if (i === slot) continue;
      if (targetArr[i] === toPolicy) {
        if (targetManual[i]) {
          return { ok: false, reason: 'invalid_choice' };
        }
        targetArr[i] = null;
      }
    }
  }

  targetArr[slot] = toPolicy;

  const votesFor =
    typeof rawPayload?.votesFor === 'number' &&
    Number.isFinite(rawPayload.votesFor)
      ? Math.max(0, Math.floor(rawPayload.votesFor))
      : 0;
  const votesAgainst =
    typeof rawPayload?.votesAgainst === 'number' &&
    Number.isFinite(rawPayload.votesAgainst)
      ? Math.max(0, Math.floor(rawPayload.votesAgainst))
      : 0;

  const newsEntry = makePolicyNewsEntry(day, def, {
    group,
    slot,
    source: toPolicy ? 'council' : 'cleared',
    votesFor,
    votesAgainst,
  });
  const nextWorldNews = appendWorldNews(
    pilot.worldNews,
    [newsEntry],
    baseLifeCfg.newsSize
  );

  return {
    ok: true,
    status: 'approved',
    pilot: {
      ...pilot,
      nationPolicies: {
        ...current,
        slots: {
          ...current.slots,
          posture: nextPosture,
          domestic: nextDomestic,
        },
      },
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
  };
}

registerInboxKindHandler('council_policy', applyCouncilPolicyInboxHandler);

export interface PolicyActionEngineResult {
  ok: boolean;
  reason?: PolicyActionReason;
  conflictWith?: string;
  pilot?: PilotAccount;
}

/**
 * Commander sets a policy slot manually (`manual[slot] = true`).
 * Supports both `(pilot, group, slot, policyId, nationCfg?, baseLifeCfg?)`
 * and legacy `(pilot, slot, policyId, nationCfg?, baseLifeCfg?)`.
 */
export function applySetPolicySlot(
  pilot: PilotAccount,
  groupOrSlot: PolicyGroup | number,
  slotOrPolicyId: number | string | null,
  policyIdOrNationCfg?: string | null | Partial<NationConfig> | null,
  rawNationCfgOrBaseLife?: Partial<NationConfig> | Partial<BaseLifeConfig> | null,
  rawBaseLifeCfgOpt?: Partial<BaseLifeConfig> | null
): PolicyActionEngineResult {
  let explicitGroup: PolicyGroup | null;
  let slot: number;
  let policyId: string | null;
  let rawNationCfg: Partial<NationConfig> | null | undefined;
  let rawBaseLifeCfg: Partial<BaseLifeConfig> | null | undefined;

  if (typeof groupOrSlot === 'string') {
    explicitGroup = groupOrSlot;
    slot = slotOrPolicyId as number;
    policyId = (policyIdOrNationCfg as string | null) ?? null;
    rawNationCfg = rawNationCfgOrBaseLife as Partial<NationConfig> | null | undefined;
    rawBaseLifeCfg = rawBaseLifeCfgOpt;
  } else {
    explicitGroup = null;
    slot = groupOrSlot;
    policyId = (slotOrPolicyId as string | null) ?? null;
    rawNationCfg = policyIdOrNationCfg as Partial<NationConfig> | null | undefined;
    rawBaseLifeCfg = rawNationCfgOrBaseLife as Partial<BaseLifeConfig> | null | undefined;
  }

  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { ok: false, reason: 'switch_off' };
  }

  const cleanId =
    policyId === null
      ? null
      : typeof policyId === 'string' && policyId.trim().length > 0
        ? policyId.trim()
        : '';
  if (cleanId === '') {
    return { ok: false, reason: 'invalid_policy' };
  }

  const policyMap = getPolicyMap(nationCfg);
  const def = cleanId !== null ? policyMap.get(cleanId) ?? null : null;
  if (cleanId !== null && !def) {
    return { ok: false, reason: 'invalid_policy' };
  }

  const group: PolicyGroup =
    explicitGroup ?? (def ? getPolicyGroup(def) : 'domestic');

  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  const slotCount = group === 'posture' ? postureSlots : domesticSlots;
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_slot' };
  }

  if (def && getPolicyGroup(def) !== group) {
    return { ok: false, reason: 'wrong_group' };
  }

  const current = ensurePoliciesState(pilot, nationCfg);
  const nextPosture = [...current.slots.posture];
  const nextDomestic = [...current.slots.domestic];
  const nextManualPosture = [...current.slots.manualPosture];
  const nextManualDomestic = [...current.slots.manualDomestic];

  const groupSlots = group === 'posture' ? nextPosture : nextDomestic;
  const groupManual = group === 'posture' ? nextManualPosture : nextManualDomestic;

  if (cleanId !== null) {
    const duplicate = groupSlots.some(
      (existing, idx) => idx !== slot && existing === cleanId
    );
    if (duplicate) {
      return { ok: false, reason: 'duplicate_policy' };
    }

    // Conflict check across ALL active slots (excluding the slot being replaced).
    const otherActive: string[] = [];
    for (let i = 0; i < nextPosture.length; i += 1) {
      if (group === 'posture' && i === slot) continue;
      if (nextPosture[i]) otherActive.push(nextPosture[i]!);
    }
    for (let i = 0; i < nextDomestic.length; i += 1) {
      if (group === 'domestic' && i === slot) continue;
      if (nextDomestic[i]) otherActive.push(nextDomestic[i]!);
    }
    const conflictWith = findConflictingActivePolicy(
      cleanId,
      otherActive,
      policyMap
    );
    if (conflictWith) {
      return { ok: false, reason: 'conflict', conflictWith };
    }
  }

  const prevId = groupSlots[slot];
  groupSlots[slot] = cleanId;
  groupManual[slot] = true;

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const newsEntries: WorldNewsEntry[] =
    cleanId !== prevId
      ? [
          makePolicyNewsEntry(worldDay, def, {
            group,
            slot,
            source: cleanId ? 'commander' : 'cleared',
          }),
        ]
      : [];
  const nextWorldNews = appendWorldNews(
    pilot.worldNews,
    newsEntries,
    lifeCfg.newsSize
  );

  return {
    ok: true,
    pilot: {
      ...pilot,
      nationPolicies: {
        ...current,
        slots: {
          posture: nextPosture,
          domestic: nextDomestic,
          manualPosture: nextManualPosture,
          manualDomestic: nextManualDomestic,
        },
      },
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
  };
}

/**
 * Returns a policy slot back to automatic selection (`manual[slot] = false`).
 * Supports both `(pilot, group, slot, nationCfg?)` and legacy `(pilot, slot, nationCfg?)`.
 */
export function applySetPolicySlotAuto(
  pilot: PilotAccount,
  groupOrSlot: PolicyGroup | number,
  slotOrNationCfg?: number | Partial<NationConfig> | null,
  rawNationCfgOpt?: Partial<NationConfig> | null
): PolicyActionEngineResult {
  let group: PolicyGroup;
  let slot: number;
  let rawNationCfg: Partial<NationConfig> | null | undefined;

  if (typeof groupOrSlot === 'string') {
    group = groupOrSlot;
    slot = slotOrNationCfg as number;
    rawNationCfg = rawNationCfgOpt;
  } else {
    group = 'domestic';
    slot = groupOrSlot;
    rawNationCfg = slotOrNationCfg as Partial<NationConfig> | null | undefined;
  }

  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { ok: false, reason: 'switch_off' };
  }
  const { postureSlots, domesticSlots } = getSlotCounts(nationCfg);
  const slotCount = group === 'posture' ? postureSlots : domesticSlots;
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_slot' };
  }

  const current = ensurePoliciesState(pilot, nationCfg);
  const nextManualPosture = [...current.slots.manualPosture];
  const nextManualDomestic = [...current.slots.manualDomestic];
  if (group === 'posture') {
    nextManualPosture[slot] = false;
  } else {
    nextManualDomestic[slot] = false;
  }

  return {
    ok: true,
    pilot: {
      ...pilot,
      nationPolicies: {
        ...current,
        slots: {
          ...current.slots,
          manualPosture: nextManualPosture,
          manualDomestic: nextManualDomestic,
        },
      },
    },
  };
}
