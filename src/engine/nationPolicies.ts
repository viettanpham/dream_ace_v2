import { getRosterById, type RosterVssManager } from '../data/characterRoster';
import { getMapNodes } from '../data/maps';
import type {
  BaseEffectRow,
  BaseLifeConfig,
  CouncilPolicyPayload,
  NationConfig,
  NationInboxItem,
  NationPolicyDef,
  PilotAccount,
  PilotNationPoliciesState,
  PolicyActionReason,
  WorldNewsEntry,
} from '../types/game';
import {
  registerBaseEffectProvider,
  type BaseEffectAdminConfigInput,
} from './baseEffects';
import { getTierPopCap, sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getSectorFaction } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import {
  createInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';

const POLICY_NEWS_SECTOR_ID = 'vss_hq';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function getPolicyMap(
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

/**
 * ITEM 1: Sanitizes optional `pilot.nationPolicies` while preserving `undefined`
 * for old saves so saves without policies stay byte-for-byte compatible.
 */
export function sanitizePilotNationPolicies(
  raw: unknown,
  rawNationCfg?: Partial<NationConfig> | null
): PilotNationPoliciesState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotNationPoliciesState>;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));

  const rawSlots = Array.isArray(src.slots) ? src.slots : [];
  const rawManual = Array.isArray(src.manual) ? src.manual : [];

  const slots: Array<string | null> = [];
  const manual: boolean[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < slotCount; i += 1) {
    const rawId = rawSlots[i];
    const cleanId =
      typeof rawId === 'string' && rawId.trim().length > 0 ? rawId.trim() : null;
    if (cleanId && !seen.has(cleanId)) {
      seen.add(cleanId);
      slots.push(cleanId);
    } else {
      slots.push(null);
    }
    manual.push(Boolean(rawManual[i]));
  }

  const lastProposalMonth =
    typeof src.lastProposalMonth === 'number' &&
    Number.isFinite(src.lastProposalMonth) &&
    src.lastProposalMonth >= 0
      ? Math.floor(src.lastProposalMonth)
      : undefined;

  return {
    slots,
    manual,
    ...(lastProposalMonth !== undefined ? { lastProposalMonth } : {}),
  };
}

function ensurePoliciesState(
  pilot: Pick<PilotAccount, 'nationPolicies'>,
  nationCfg: NationConfig
): PilotNationPoliciesState {
  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));
  const sanitized = sanitizePilotNationPolicies(pilot.nationPolicies, nationCfg);
  if (sanitized) return sanitized;
  return {
    slots: Array.from({ length: slotCount }, () => null),
    manual: Array.from({ length: slotCount }, () => false),
  };
}

/**
 * ITEM 1: Base effect provider `'policy'`.
 * When `switches.policies` is ON, every ALLIED base receives effect rows from all
 * active policy slots (`src: 'policy:<id>'`). Unknown/removed policy IDs are skipped.
 */
export function policyBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (!nationCfg.switches.policies) return [];
  if (getSectorFaction(pilot, sectorId) !== 'allied') return [];

  const slots = pilot.nationPolicies?.slots;
  if (!Array.isArray(slots) || slots.length === 0) return [];

  const slotLimit = Math.max(0, Math.floor(nationCfg.policies.slots));
  if (slotLimit === 0) return [];

  const policyMap = getPolicyMap(nationCfg);
  const seen = new Set<string>();
  const rows: BaseEffectRow[] = [];

  for (let i = 0; i < Math.min(slots.length, slotLimit); i += 1) {
    const rawId = slots[i];
    if (typeof rawId !== 'string' || rawId.trim().length === 0) continue;
    const id = rawId.trim();
    if (seen.has(id)) continue;
    const def = policyMap.get(id);
    if (!def) continue;
    seen.add(id);
    const src = `policy:${def.id}`;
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
      rows.push({
        key: eff.key.trim(),
        value: eff.value,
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
 * ITEM 2: Computes priority-ordered auto policy picks based on allied base situation.
 * Order:
 *  1) raidsActive >= 2 or avg >= 55 -> tong_dong_vien
 *  2) avg >= 40 -> tang_cuong_tuan_tra
 *  3) avg < 25 -> uu_tien_kinh_te
 *  4) free population room > 50% -> mo_cua_nhap_cu
 */
export function computeAutoPolicyPicks(
  pilot: Pick<PilotAccount, 'baseStates'>,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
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
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    const bs = pilot.baseStates?.[node.id];
    if (bs?.underAttack) {
      raidsActive += 1;
    }
    const life = bs?.life;
    if (!life) continue;
    securitySum += clamp(Number.isFinite(life.score) ? life.score : 0, 0, 100);
    securityCount += 1;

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
      },
      lifeCfg
    );
    const tierRow =
      lifeCfg.tiers[clamp(mods.effectiveTier, 1, lifeCfg.tiers.length) - 1] ??
      lifeCfg.tiers[0];
    const basePopCap = tierRow ? getTierPopCap(lifeCfg, tierRow) : 1;
    const popCapEff = Math.max(
      1,
      Math.round(basePopCap * (mods.popCapMultPct / 100))
    );
    totalPop += Math.max(0, life.pop);
    totalPopCap += popCapEff;
  }

  const avgSecurity = securityCount > 0 ? securitySum / securityCount : 25;
  const freePopRoomRatio =
    totalPopCap > 0 ? Math.max(0, (totalPopCap - totalPop) / totalPopCap) : 0;

  const ordered: string[] = [];
  const pushIfKnown = (id: string) => {
    if (policyMap.has(id) && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  if (raidsActive >= 2 || avgSecurity >= 55) {
    pushIfKnown('tong_dong_vien');
  }
  if (avgSecurity >= 40) {
    pushIfKnown('tang_cuong_tuan_tra');
  }
  if (avgSecurity < 25) {
    pushIfKnown('uu_tien_kinh_te');
  }
  if (freePopRoomRatio > 0.5) {
    pushIfKnown('mo_cua_nhap_cu');
  }

  return {
    picks: ordered,
    raidsActive,
    avgSecurity,
    freePopRoomRatio,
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

function makePolicyNewsEntry(
  day: number,
  def: NationPolicyDef | null,
  opts: {
    slot: number;
    source: 'council' | 'commander' | 'auto' | 'cleared';
    votesFor?: number;
    votesAgainst?: number;
  }
): WorldNewsEntry {
  const params: Record<string, string | number | boolean> = {
    slot: opts.slot,
    source: opts.source,
  };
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

/**
 * ITEM 2: Monthly national policy tick.
 * - When `switches.policies` is OFF: no-op, returns exact pilot untouched.
 * - Computes auto picks for non-manual slots.
 * - If `switches.council` is ON and active managers are in office: creates a
 *   `'council_policy'` inbox proposal every `council.proposeEveryMonths` instead
 *   of applying directly.
 * - Otherwise applies non-manual auto picks directly.
 */
export function runMonthlyPoliciesTick(
  pilot: PilotAccount,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rng: () => number = Math.random
): MonthlyPoliciesTickResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { pilot, changed: false, news: [] };
  }

  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));
  if (slotCount === 0) {
    return { pilot, changed: false, news: [] };
  }

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const policyMap = getPolicyMap(nationCfg);
  const current = ensurePoliciesState(pilot, nationCfg);
  const { picks } = computeAutoPolicyPicks(pilot, nationCfg, lifeCfg);

  const manualPolicies = new Set<string>();
  for (let i = 0; i < slotCount; i += 1) {
    if (current.manual[i] && current.slots[i]) {
      manualPolicies.add(current.slots[i]!);
    }
  }

  const availablePicks = picks.filter((id) => !manualPolicies.has(id));
  const desiredSlots: Array<string | null> = [];
  let pickCursor = 0;
  for (let i = 0; i < slotCount; i += 1) {
    if (current.manual[i]) {
      desiredSlots.push(current.slots[i]);
    } else {
      desiredSlots.push(availablePicks[pickCursor++] ?? null);
    }
  }

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const activeManagers = getActiveOfficeManagers(pilot);
  const useCouncil = nationCfg.switches.council && activeManagers.length > 0;

  if (!useCouncil) {
    const emittedNews: WorldNewsEntry[] = [];
    let slotChanged = false;
    for (let i = 0; i < slotCount; i += 1) {
      if (current.manual[i]) continue;
      if (desiredSlots[i] !== current.slots[i]) {
        slotChanged = true;
        const nextId = desiredSlots[i];
        if (nextId) {
          const def = policyMap.get(nextId) ?? null;
          emittedNews.push(
            makePolicyNewsEntry(worldDay, def, { slot: i, source: 'auto' })
          );
        }
      }
    }

    if (!slotChanged && pilot.nationPolicies) {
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
          slots: desiredSlots,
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
  if (
    current.lastProposalMonth !== undefined &&
    safeMonth - current.lastProposalMonth < cadence
  ) {
    return { pilot, changed: false, news: [] };
  }

  const hasOpenProposal = (pilot.nationInbox?.items ?? []).some(
    (it) => it.status === 'open' && it.kind === 'council_policy'
  );
  if (hasOpenProposal) {
    return { pilot, changed: false, news: [] };
  }

  const currentlyActiveSet = new Set(
    current.slots.filter((id): id is string => Boolean(id))
  );

  // Pick first non-manual slot whose desired policy differs from current slot
  // (preferring a policy not already active in another slot).
  let targetSlot = -1;
  for (let i = 0; i < slotCount; i += 1) {
    if (current.manual[i]) continue;
    const to = desiredSlots[i];
    if (to !== null && to !== current.slots[i] && !currentlyActiveSet.has(to)) {
      targetSlot = i;
      break;
    }
  }
  if (targetSlot === -1) {
    for (let i = 0; i < slotCount; i += 1) {
      if (current.manual[i]) continue;
      const to = desiredSlots[i];
      if (to !== null && to !== current.slots[i]) {
        targetSlot = i;
        break;
      }
    }
  }

  if (targetSlot === -1) {
    return { pilot, changed: false, news: [] };
  }

  const fromPolicy = current.slots[targetSlot] ?? null;
  const toPolicy = desiredSlots[targetSlot]!;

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
    slot: targetSlot,
    from: fromPolicy,
    to: toPolicy,
    votesFor,
    votesAgainst,
    votes,
  };

  const pilotWithMonth: PilotAccount = {
    ...pilot,
    nationPolicies: {
      ...current,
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
 * ITEM 2: Inbox handler for `'council_policy'` items.
 * - `'reject'` (commander veto or council reject): keeps existing policy unchanged.
 * - `'approve'`: applies the swap to the target slot and emits the policy news line.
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
  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));
  if (slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_choice' };
  }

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

  const current = ensurePoliciesState(pilot, nationCfg);
  const nextSlots = [...current.slots];

  if (toPolicy !== null) {
    for (let i = 0; i < slotCount; i += 1) {
      if (i === slot) continue;
      if (nextSlots[i] === toPolicy) {
        if (current.manual[i]) {
          return { ok: false, reason: 'invalid_choice' };
        }
        nextSlots[i] = null;
      }
    }
  }

  nextSlots[slot] = toPolicy;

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
        slots: nextSlots,
      },
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
  };
}

registerInboxKindHandler('council_policy', applyCouncilPolicyInboxHandler);

export interface PolicyActionEngineResult {
  ok: boolean;
  reason?: PolicyActionReason;
  pilot?: PilotAccount;
}

/**
 * ITEM 3: Commander sets a policy slot manually (`manual[slot] = true`).
 */
export function applySetPolicySlot(
  pilot: PilotAccount,
  slot: number,
  policyId: string | null,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): PolicyActionEngineResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { ok: false, reason: 'switch_off' };
  }
  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_slot' };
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

  const current = ensurePoliciesState(pilot, nationCfg);
  if (cleanId !== null) {
    const duplicate = current.slots.some(
      (existing, idx) => idx !== slot && existing === cleanId
    );
    if (duplicate) {
      return { ok: false, reason: 'duplicate_policy' };
    }
  }

  const prevId = current.slots[slot];
  const nextSlots = [...current.slots];
  const nextManual = [...current.manual];
  nextSlots[slot] = cleanId;
  nextManual[slot] = true;

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const newsEntries: WorldNewsEntry[] =
    cleanId !== prevId
      ? [
          makePolicyNewsEntry(worldDay, def, {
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
        slots: nextSlots,
        manual: nextManual,
      },
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
  };
}

/**
 * ITEM 3: Returns a policy slot back to automatic selection (`manual[slot] = false`).
 */
export function applySetPolicySlotAuto(
  pilot: PilotAccount,
  slot: number,
  rawNationCfg?: Partial<NationConfig> | null
): PolicyActionEngineResult {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (!nationCfg.switches.policies) {
    return { ok: false, reason: 'switch_off' };
  }
  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount) {
    return { ok: false, reason: 'invalid_slot' };
  }

  const current = ensurePoliciesState(pilot, nationCfg);
  const nextManual = [...current.manual];
  nextManual[slot] = false;

  return {
    ok: true,
    pilot: {
      ...pilot,
      nationPolicies: {
        ...current,
        manual: nextManual,
      },
    },
  };
}
