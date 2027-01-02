/**
 * TASK FX-CV-FREE-ALL PART B: Base Requests Reinforcement ("Xin tăng cường căn cứ")
 *
 * Daily per-base check for both factions:
 * - B1: Triggers when under raid / general assault, security band Nguy hiểm or worse,
 *   or garrison ready < cap * triggerReadyBelowPct (50%). Need up to cap * targetComfortPct (70%).
 * - B2: Neighbours within maxHops (2) first, skipping tense neighbours; each gives
 *   min(ready - chiVienKeepThreshold, needLeft). Travel -> stay stayDays (10) -> return
 *   with battle losses persisted by source.
 * - B3: Still short -> allied creates nation inbox item 'reinforce_request' (council auto-approves
 *   on timeout by situation; chỉ huy may approve/refuse anytime); hostile leader AI decides immediately.
 * - B4: Logs + view helpers for Base screen & Admin.
 */

import { getMapNodeById, getMapNodes } from '../data/maps';
import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseReinforceConfig,
  BaseReinforcementLot,
  BaseReinforcementSourceKind,
  BaseRuntimeState,
  Fleet,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { getBaseGarrisonNeed } from './baseEconomy';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { getChiVienKeepThreshold } from './chiVien';
import { getSectorFaction, neighbours } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import {
  createInboxItem,
  resolveInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';

export const DEFAULT_BASE_REINFORCE_CONFIG: BaseReinforceConfig = {
  enabled: true,
  triggerReadyBelowPct: 50,
  targetComfortPct: 70,
  maxHops: 2,
  stayDays: 10,
  daysPerHop: 1,
};

export function cloneBaseReinforceConfig(
  cfg: BaseReinforceConfig = DEFAULT_BASE_REINFORCE_CONFIG
): BaseReinforceConfig {
  return { ...cfg };
}

const baseReinforceConfigCache = new WeakMap<object, BaseReinforceConfig>();

export function sanitizeBaseReinforceConfig(
  raw?: Partial<BaseReinforceConfig> | null
): BaseReinforceConfig {
  const def = DEFAULT_BASE_REINFORCE_CONFIG;
  if (!raw || typeof raw !== 'object') return cloneBaseReinforceConfig(def);
  const cached = getCachedConfig(baseReinforceConfigCache, raw);
  if (cached) return cached;
  const clampNum = (v: unknown, fb: number, min: number, max?: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fb;
    const lo = Math.max(min, n);
    return max !== undefined ? Math.min(max, lo) : lo;
  };
  return setCachedConfig(baseReinforceConfigCache, raw, {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    triggerReadyBelowPct: Math.round(
      clampNum(raw.triggerReadyBelowPct, def.triggerReadyBelowPct, 0, 100)
    ),
    targetComfortPct: Math.round(
      clampNum(raw.targetComfortPct, def.targetComfortPct, 0, 100)
    ),
    maxHops: Math.floor(clampNum(raw.maxHops, def.maxHops, 0)),
    stayDays: Math.floor(clampNum(raw.stayDays, def.stayDays, 1)),
    daysPerHop: Math.floor(clampNum(raw.daysPerHop, def.daysPerHop, 1)),
  });
}

export function sanitizePilotBaseReinforcements(
  raw: unknown
): BaseReinforcementLot[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: BaseReinforcementLot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<BaseReinforcementLot>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
    const fromSectorId =
      typeof obj.fromSectorId === 'string' && obj.fromSectorId.trim()
        ? obj.fromSectorId.trim()
        : '';
    const toSectorId =
      typeof obj.toSectorId === 'string' && obj.toSectorId.trim()
        ? obj.toSectorId.trim()
        : '';
    const faction =
      obj.faction === 'allied' || obj.faction === 'hostile'
        ? obj.faction
        : null;
    if (!id || !fromSectorId || !toSectorId || !faction) continue;
    const count = Math.max(0, Math.floor(Number(obj.count) || 0));
    if (count <= 0) continue;
    const originalCount = Math.max(
      count,
      Math.floor(Number(obj.originalCount) || count)
    );
    const sourceKind: BaseReinforcementSourceKind =
      obj.sourceKind === 'capital_pool' || obj.sourceKind === 'fleet'
        ? obj.sourceKind
        : 'base';
    const sentDay = Math.max(0, Math.floor(Number(obj.sentDay) || 0));
    const arriveDay = Math.max(
      sentDay,
      Math.floor(Number(obj.arriveDay) || sentDay + 1)
    );
    const departDay = Math.max(
      arriveDay,
      Math.floor(Number(obj.departDay) || arriveDay + 10)
    );
    out.push({
      id,
      fromSectorId,
      toSectorId,
      faction,
      sourceKind,
      ...(typeof obj.sourceFleetId === 'string' && obj.sourceFleetId.trim()
        ? { sourceFleetId: obj.sourceFleetId.trim() }
        : {}),
      ...(typeof obj.sourceFleetName === 'string' && obj.sourceFleetName.trim()
        ? { sourceFleetName: obj.sourceFleetName.trim() }
        : {}),
      count,
      originalCount,
      sentDay,
      arriveDay,
      departDay,
      status: obj.status === 'stationed' ? 'stationed' : 'in_transit',
    });
  }
  return out;
}

/**
 * Computes shortest hop distance between two map sectors via BFS (returns Infinity if unreachable).
 */
export function getMapHopDistance(fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  const visited = new Set<string>([fromId]);
  let frontier: string[] = [fromId];
  let dist = 0;
  while (frontier.length > 0) {
    dist += 1;
    const next: string[] = [];
    for (const cur of frontier) {
      for (const n of neighbours(cur)) {
        if (n === toId) return dist;
        if (!visited.has(n)) {
          visited.add(n);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return Infinity;
}

/**
 * Returns security band index in `lifeCfg.security.bands` (0 = safest, >= 3 = Nguy hiểm or worse).
 */
function getSecurityBandIndex(
  securityValue: number,
  lifeCfg: BaseLifeConfig
): number {
  const bands =
    lifeCfg.security.bands.length > 0
      ? lifeCfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  let idx = 0;
  for (let i = 0; i < bands.length; i++) {
    if (securityValue >= bands[i].min) {
      idx = i;
    }
  }
  return idx;
}

function isUnderGeneralAssault(
  pilot: Pick<PilotAccount, 'storyteller'>,
  sectorId: string
): boolean {
  const ops = pilot.storyteller?.ops ?? [];
  return ops.some(
    (op) =>
      op.status === 'active' &&
      op.kind === 'tong_tan_cong' &&
      op.areaIds.includes(sectorId)
  );
}

/**
 * A base is "tense" if under raid / general assault, or security band Nguy hiểm (index >= 3) or worse.
 */
export function isBaseTenseForReinforce(
  pilot: Pick<PilotAccount, 'baseStates' | 'storyteller'>,
  sectorId: string,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): boolean {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return false;
  if (bs.underAttack) return true;
  if (isUnderGeneralAssault(pilot, sectorId)) return true;
  const bandIdx = getSecurityBandIndex(bs.life.security ?? 0, lifeCfg);
  if (bandIdx >= 3) return true;
  return false;
}

export function getBaseReinforcementsView(
  pilot: Pick<PilotAccount, 'baseReinforcements'>,
  sectorId: string,
  faction?: 'allied' | 'hostile'
): {
  incoming: BaseReinforcementLot[];
  stationed: BaseReinforcementLot[];
  incomingTotal: number;
  stationedTotal: number;
} {
  const all = pilot.baseReinforcements ?? [];
  const incoming: BaseReinforcementLot[] = [];
  const stationed: BaseReinforcementLot[] = [];
  for (const lot of all) {
    if (lot.toSectorId !== sectorId || lot.count <= 0) continue;
    if (faction && lot.faction !== faction) continue;
    if (lot.status === 'stationed') {
      stationed.push(lot);
    } else {
      incoming.push(lot);
    }
  }
  return {
    incoming,
    stationed,
    incomingTotal: incoming.reduce((s, l) => s + l.count, 0),
    stationedTotal: stationed.reduce((s, l) => s + l.count, 0),
  };
}

export function getStationedReinforcementCountAt(
  pilot: Pick<PilotAccount, 'baseReinforcements'>,
  sectorId: string,
  faction?: 'allied' | 'hostile'
): number {
  return getBaseReinforcementsView(pilot, sectorId, faction).stationedTotal;
}

/**
 * Persists battle losses on stationed reinforcement lots at `sectorId` (FIFO across lots).
 * Surviving GEAR remain in `lot.count` and return to their source when `stayDays` completes.
 */
export function applyStationedReinforcementLosses(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile',
  lostCount: number
): { pilot: PilotAccount; absorbedLosses: number } {
  const toAbsorb = Math.max(0, Math.floor(lostCount));
  if (toAbsorb <= 0) return { pilot, absorbedLosses: 0 };
  const all = pilot.baseReinforcements ?? [];
  if (all.length === 0) return { pilot, absorbedLosses: 0 };

  let remaining = toAbsorb;
  let absorbed = 0;
  const nextLots: BaseReinforcementLot[] = [];

  for (const lot of all) {
    if (
      remaining > 0 &&
      lot.status === 'stationed' &&
      lot.toSectorId === sectorId &&
      lot.faction === faction &&
      lot.count > 0
    ) {
      const loss = Math.min(lot.count, remaining);
      remaining -= loss;
      absorbed += loss;
      const nextCount = lot.count - loss;
      if (nextCount > 0) {
        nextLots.push({ ...lot, count: nextCount });
      }
    } else if (lot.count > 0) {
      nextLots.push(lot);
    }
  }

  if (absorbed === 0) return { pilot, absorbedLosses: 0 };
  return {
    pilot: {
      ...pilot,
      baseReinforcements: nextLots,
    },
    absorbedLosses: absorbed,
  };
}

export function shouldBaseRequestReinforcement(
  pilot: Pick<PilotAccount, 'baseStates' | 'storyteller'>,
  sectorId: string,
  cfg: BaseReinforceConfig,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): boolean {
  const bs = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  if (!bs?.life || !node) return false;
  if (isBaseTenseForReinforce(pilot, sectorId, lifeCfg)) return true;
  const garrisonNeed = Math.max(1, getBaseGarrisonNeed(bs.life, node.baseType, lifeCfg));
  const ready = Math.max(0, Math.floor(bs.life.garrison.ready));
  return ready < (garrisonNeed * cfg.triggerReadyBelowPct) / 100;
}

export function computeReinforcementNeed(
  pilot: Pick<PilotAccount, 'baseStates' | 'baseReinforcements'>,
  sectorId: string,
  faction: 'allied' | 'hostile',
  cfg: BaseReinforceConfig,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const bs = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  if (!bs?.life || !node) return 0;
  const garrisonNeed = Math.max(1, getBaseGarrisonNeed(bs.life, node.baseType, lifeCfg));
  const comfortTarget = Math.ceil((garrisonNeed * cfg.targetComfortPct) / 100);
  const ready = Math.max(0, Math.floor(bs.life.garrison.ready));
  const view = getBaseReinforcementsView(pilot, sectorId, faction);
  return Math.max(0, comfortTarget - (ready + view.incomingTotal + view.stationedTotal));
}

function getFactionCapitalSectorId(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile'
): string | null {
  for (const node of getMapNodes()) {
    if (
      node.baseType === 'capital' &&
      getSectorFaction(pilot, node.id) === faction
    ) {
      return node.id;
    }
  }
  return null;
}

function getCapitalSpareGear(
  pilot: Pick<PilotAccount, 'baseStates' | 'storyteller'>,
  capitalId: string,
  lifeCfg: BaseLifeConfig
): number {
  const bs = pilot.baseStates?.[capitalId];
  const node = getMapNodeById(capitalId);
  if (!bs?.life || !node) return 0;
  if (isBaseTenseForReinforce(pilot, capitalId, lifeCfg)) return 0;
  const keep = getChiVienKeepThreshold(bs.life, node.baseType, lifeCfg);
  return Math.max(0, Math.floor(bs.life.garrison.ready - keep));
}

function findEligibleDefenseFleets(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile'
): Fleet[] {
  const list =
    faction === 'allied'
      ? (pilot.fleets?.ally ?? [])
      : (pilot.fleets?.enemy ?? []);
  return list.filter(
    (f) =>
      f.kind !== 'commander' &&
      (f.role === 'defend' || f.role === 'reserve') &&
      f.status !== 'in_battle' &&
      Math.floor(f.pool?.ready ?? 0) > 0
  );
}

function makeReinforceNews(
  day: number,
  lot: BaseReinforcementLot,
  travelDays: number
): WorldNewsEntry {
  return {
    day,
    kind: 'base_reinforce',
    sectorId: lot.toSectorId,
    params: {
      fromSectorId: lot.fromSectorId,
      faction: lot.faction,
      count: lot.count,
      days: travelDays,
      sourceKind: lot.sourceKind,
      ...(lot.sourceFleetName ? { fleetName: lot.sourceFleetName } : {}),
    },
  };
}

/**
 * B3 helper: Capital sends GEAR from its spare pool and/or a Bộ Tư lệnh defence fleet.
 */
export function sendCapitalOrFleetReinforcement(
  pilot: PilotAccount,
  toSectorId: string,
  faction: 'allied' | 'hostile',
  need: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  sentTotal: number;
  lots: BaseReinforcementLot[];
  news: WorldNewsEntry[];
} {
  const cfg = sanitizeBaseReinforceConfig(adminConfig?.baseReinforce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  let needLeft = Math.max(0, Math.floor(need));
  if (needLeft <= 0) {
    return { pilot, sentTotal: 0, lots: [], news: [] };
  }

  let curPilot = pilot;
  const createdLots: BaseReinforcementLot[] = [];
  const news: WorldNewsEntry[] = [];
  const existingLots = [...(curPilot.baseReinforcements ?? [])];
  let seq = existingLots.length + 1;

  // 1. Capital spare pool
  const capitalId = getFactionCapitalSectorId(curPilot, faction);
  if (capitalId && capitalId !== toSectorId) {
    const spare = getCapitalSpareGear(curPilot, capitalId, lifeCfg);
    const give = Math.min(spare, needLeft);
    if (give > 0) {
      const capBs = curPilot.baseStates[capitalId];
      const hops = getMapHopDistance(capitalId, toSectorId);
      const travelDays = Math.max(
        1,
        (Number.isFinite(hops) ? hops : 2) * cfg.daysPerHop
      );
      const lot: BaseReinforcementLot = {
        id: `brf_${safeDay}_${seq++}_${capitalId}_${toSectorId}`,
        fromSectorId: capitalId,
        toSectorId,
        faction,
        sourceKind: 'capital_pool',
        count: give,
        originalCount: give,
        sentDay: safeDay,
        arriveDay: safeDay + travelDays,
        departDay: safeDay + travelDays + cfg.stayDays,
        status: 'in_transit',
      };
      curPilot = {
        ...curPilot,
        baseStates: {
          ...curPilot.baseStates,
          [capitalId]: {
            ...capBs,
            life: {
              ...capBs.life!,
              garrison: {
                ...capBs.life!.garrison,
                ready: Math.max(0, capBs.life!.garrison.ready - give),
              },
            },
          },
        },
      };
      existingLots.push(lot);
      createdLots.push(lot);
      news.push(makeReinforceNews(safeDay, lot, travelDays));
      needLeft -= give;
    }
  }

  // 2. Bộ Tư lệnh defence/reserve fleet (non-commander)
  if (needLeft > 0) {
    const fleets = findEligibleDefenseFleets(curPilot, faction);
    if (fleets.length > 0 && curPilot.fleets) {
      const sideKey = faction === 'allied' ? 'ally' : 'enemy';
      const nextSideFleets = [...curPilot.fleets[sideKey]];
      for (let i = 0; i < nextSideFleets.length && needLeft > 0; i++) {
        const f = nextSideFleets[i];
        if (
          f.kind === 'commander' ||
          (f.role !== 'defend' && f.role !== 'reserve') ||
          f.status === 'in_battle'
        ) {
          continue;
        }
        const avail = Math.max(0, Math.floor(f.pool?.ready ?? 0));
        const give = Math.min(avail, needLeft);
        if (give <= 0) continue;
        const fromId = f.locationId || capitalId || toSectorId;
        const hops = getMapHopDistance(fromId, toSectorId);
        const travelDays = Math.max(
          1,
          (Number.isFinite(hops) ? hops : 2) * cfg.daysPerHop
        );
        const lot: BaseReinforcementLot = {
          id: `brf_${safeDay}_${seq++}_${f.id}_${toSectorId}`,
          fromSectorId: fromId,
          toSectorId,
          faction,
          sourceKind: 'fleet',
          sourceFleetId: f.id,
          sourceFleetName: f.name,
          count: give,
          originalCount: give,
          sentDay: safeDay,
          arriveDay: safeDay + travelDays,
          departDay: safeDay + travelDays + cfg.stayDays,
          status: 'in_transit',
        };
        nextSideFleets[i] = {
          ...f,
          pool: {
            ...f.pool,
            ready: Math.max(0, f.pool.ready - give),
          },
        };
        existingLots.push(lot);
        createdLots.push(lot);
        news.push(makeReinforceNews(safeDay, lot, travelDays));
        needLeft -= give;
      }
      if (createdLots.some((l) => l.sourceKind === 'fleet')) {
        curPilot = {
          ...curPilot,
          fleets: {
            ...curPilot.fleets,
            [sideKey]: nextSideFleets,
          },
        };
      }
    }
  }

  if (createdLots.length === 0) {
    return { pilot: curPilot, sentTotal: 0, lots: [], news: [] };
  }

  const nextNews = [...(curPilot.worldNews ?? []), ...news].slice(-250);
  return {
    pilot: {
      ...curPilot,
      baseReinforcements: existingLots,
      worldNews: nextNews,
    },
    sentTotal: createdLots.reduce((s, l) => s + l.count, 0),
    lots: createdLots,
    news,
  };
}

/**
 * B3 inbox handler for `'reinforce_request'`.
 * Chỉ huy may approve/refuse anytime; on timeout the council sends whatever can be spared.
 */
export function applyReinforceRequestInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, day, baseLifeCfg, resolvedBy } = ctx;
  // On timeout the council looks at the forces available now, not at the day of the letter
  const onTimeout = resolvedBy === 'council';
  if (choice === 'reject' && !onTimeout) {
    return { ok: true, status: 'rejected', pilot };
  }
  const payload = (item.payload ?? {}) as Record<string, unknown>;
  const toSectorId =
    typeof payload.toSectorId === 'string' && payload.toSectorId
      ? payload.toSectorId
      : item.sectorId ?? '';
  if (!toSectorId) {
    return { ok: false, status: 'rejected', pilot };
  }
  const asked = Math.max(1, Math.floor(Number(payload.need) || 1));
  const need = Math.min(asked, Math.max(1, Math.floor(ctx.editedAmount ?? asked)));
  const res = sendCapitalOrFleetReinforcement(
    pilot,
    toSectorId,
    'allied',
    need,
    day,
    { baseLife: baseLifeCfg }
  );
  if (res.sentTotal <= 0) {
    return onTimeout
      ? { ok: true, status: 'rejected', choice: 'reject', pilot }
      : { ok: false, reason: 'no_ready_gear' };
  }
  return {
    ok: true,
    status: 'approved',
    choice: 'approve',
    pilot: res.pilot,
  };
}

/** GEAR the capital and the defence fleets can send to `sectorId` right now. */
export function getReinforceAvailability(
  pilot: PilotAccount,
  sectorId: string,
  rawBaseLife?: Partial<BaseLifeConfig> | null
): { capital: number; fleet: number; total: number } {
  const capitalId = getFactionCapitalSectorId(pilot, 'allied');
  const capital =
    capitalId && capitalId !== sectorId
      ? getCapitalSpareGear(pilot, capitalId, sanitizeBaseLifeConfig(rawBaseLife))
      : 0;
  const fleet = findEligibleDefenseFleets(pilot, 'allied').reduce(
    (sum, f) => sum + Math.max(0, Math.floor(f.pool?.ready ?? 0)),
    0
  );
  return { capital, fleet, total: capital + fleet };
}

export interface ApproveReinforceRequestsResult {
  pilot: PilotAccount;
  sentGear: number;
  approved: number;
  /** Letters left open: no GEAR left, or the limit was reached. */
  skipped: number;
}

/**
 * Approves every open reinforcement letter, at most `limit` GEAR in total (null = no limit).
 * Small requests go first, so one huge request cannot take everything.
 */
export function approveReinforceRequests(
  pilot: PilotAccount,
  limit: number | null,
  adminConfig?: Partial<AdminConfig> | null
): ApproveReinforceRequestsResult {
  const open = (pilot.nationInbox?.items ?? [])
    .filter((i) => i.status === 'open' && i.kind === 'reinforce_request')
    .sort((a, b) => (a.amount ?? 0) - (b.amount ?? 0) || a.deadlineDay - b.deadlineDay);
  let current = pilot;
  let left = limit === null ? Infinity : Math.max(0, Math.floor(limit));
  let sentGear = 0;
  let approved = 0;
  for (const item of open) {
    if (left < 1) break;
    const before = new Set((current.baseReinforcements ?? []).map((l) => l.id));
    const res = resolveInboxItem(
      current,
      item.id,
      'approve',
      undefined,
      adminConfig?.nation,
      adminConfig?.baseLife,
      'commander',
      Number.isFinite(left) ? left : undefined
    );
    if (!res.ok || !res.pilot) continue;
    const sent = (res.pilot.baseReinforcements ?? [])
      .filter((l) => !before.has(l.id))
      .reduce((sum, l) => sum + l.count, 0);
    current = res.pilot;
    left -= sent;
    sentGear += sent;
    approved += 1;
  }
  return { pilot: current, sentGear, approved, skipped: open.length - approved };
}

/** Starts a new quota (or stops it with null) and answers the letters already waiting. */
export function setReinforceQuota(
  pilot: PilotAccount,
  total: number | null,
  adminConfig?: Partial<AdminConfig> | null
): ApproveReinforceRequestsResult {
  const { reinforceQuota: _old, ...rest } = pilot;
  const amount = Math.floor(total ?? 0);
  if (!(amount >= 1)) return { pilot: rest, sentGear: 0, approved: 0, skipped: 0 };
  return spendReinforceQuota(
    { ...rest, reinforceQuota: { total: amount, left: amount } },
    adminConfig
  );
}

/** Answers waiting letters from the quota; only GEAR really sent is taken off. */
function spendReinforceQuota(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): ApproveReinforceRequestsResult {
  const quota = pilot.reinforceQuota;
  if (!quota) return { pilot, sentGear: 0, approved: 0, skipped: 0 };
  const res = approveReinforceRequests(pilot, quota.left, adminConfig);
  if (res.sentGear < 1) return res;
  const { reinforceQuota: _old, ...rest } = res.pilot;
  const left = quota.left - res.sentGear;
  return { ...res, pilot: left > 0 ? { ...rest, reinforceQuota: { ...quota, left } } : rest };
}

registerInboxKindHandler('reinforce_request', applyReinforceRequestInboxHandler);

export interface TickBaseReinforcementsResult {
  pilot: PilotAccount;
  dispatched: BaseReinforcementLot[];
  returned: BaseReinforcementLot[];
  inboxCreated: number;
  news: WorldNewsEntry[];
}

/**
 * Daily tick for PART B base reinforcements (both factions).
 */
export function tickBaseReinforcementsForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): TickBaseReinforcementsResult {
  const cfg = sanitizeBaseReinforceConfig(adminConfig?.baseReinforce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const safeDay = Math.max(0, Math.floor(day));

  let curPilot = pilot;
  const dispatched: BaseReinforcementLot[] = [];
  const returned: BaseReinforcementLot[] = [];
  const news: WorldNewsEntry[] = [];
  let inboxCreated = 0;

  // 1. Progress existing lots: arrivals & returns after stayDays
  const prevLots = curPilot.baseReinforcements ?? [];
  if (prevLots.length > 0) {
    const keptLots: BaseReinforcementLot[] = [];
    let nextBaseStates: Record<string, BaseRuntimeState> | null = null;
    let nextFleets = curPilot.fleets;
    let lotsChanged = false;

    for (const lot of prevLots) {
      if (lot.count <= 0) {
        lotsChanged = true;
        continue;
      }
      // Return after stayDays completes (surviving lot.count returns to source)
      if (lot.status === 'stationed' && safeDay >= lot.departDay) {
        lotsChanged = true;
        returned.push(lot);
        if (lot.sourceKind === 'fleet' && lot.sourceFleetId && nextFleets) {
          const sideKey = lot.faction === 'allied' ? 'ally' : 'enemy';
          const list = nextFleets[sideKey];
          const idx = list.findIndex((f) => f.id === lot.sourceFleetId);
          if (idx >= 0) {
            const updatedSide = list.map((f, i) =>
              i === idx
                ? {
                    ...f,
                    pool: {
                      ...f.pool,
                      ready: Math.max(0, f.pool.ready + lot.count),
                    },
                  }
                : f
            );
            nextFleets = { ...nextFleets, [sideKey]: updatedSide };
          }
        } else {
          const srcMap = nextBaseStates ?? curPilot.baseStates;
          const srcBs = srcMap?.[lot.fromSectorId];
          if (srcBs?.life) {
            if (!nextBaseStates) nextBaseStates = { ...curPilot.baseStates };
            nextBaseStates[lot.fromSectorId] = {
              ...srcBs,
              life: {
                ...srcBs.life,
                garrison: {
                  ...srcBs.life.garrison,
                  ready: Math.max(0, srcBs.life.garrison.ready + lot.count),
                },
              },
            };
          }
        }
        continue;
      }

      // Arrive when travel finishes
      if (lot.status === 'in_transit' && safeDay >= lot.arriveDay) {
        lotsChanged = true;
        keptLots.push({ ...lot, status: 'stationed' });
      } else {
        keptLots.push(lot);
      }
    }

    if (lotsChanged) {
      curPilot = {
        ...curPilot,
        ...(nextBaseStates ? { baseStates: nextBaseStates } : {}),
        ...(nextFleets !== curPilot.fleets ? { fleets: nextFleets } : {}),
        baseReinforcements: keptLots,
      };
    }
  }

  if (!cfg.enabled) {
    return { pilot: curPilot, dispatched, returned, inboxCreated, news };
  }

  // 2. Daily per-base check for both factions
  const nodes = getMapNodes();
  let seq = (curPilot.baseReinforcements?.length ?? 0) + 1;

  for (const node of nodes) {
    const faction = getSectorFaction(curPilot, node.id);
    if (faction !== 'allied' && faction !== 'hostile') continue;
    if (!shouldBaseRequestReinforcement(curPilot, node.id, cfg, lifeCfg)) {
      continue;
    }

    let needLeft = computeReinforcementNeed(
      curPilot,
      node.id,
      faction,
      cfg,
      lifeCfg
    );
    if (needLeft <= 0) continue;

    // B2: Neighbours within maxHops first (nearest first, skip tense neighbours)
    const neighbourCandidates: Array<{
      sectorId: string;
      hops: number;
      spare: number;
    }> = [];
    for (const candNode of nodes) {
      if (candNode.id === node.id) continue;
      if (getSectorFaction(curPilot, candNode.id) !== faction) continue;
      const hops = getMapHopDistance(candNode.id, node.id);
      if (!Number.isFinite(hops) || hops > cfg.maxHops) continue;
      if (isBaseTenseForReinforce(curPilot, candNode.id, lifeCfg)) continue;
      const candBs = curPilot.baseStates?.[candNode.id];
      if (!candBs?.life) continue;
      const keep = getChiVienKeepThreshold(
        candBs.life,
        candNode.baseType,
        lifeCfg
      );
      const spare = Math.max(0, Math.floor(candBs.life.garrison.ready - keep));
      if (spare > 0) {
        neighbourCandidates.push({ sectorId: candNode.id, hops, spare });
      }
    }
    neighbourCandidates.sort((a, b) => a.hops - b.hops || b.spare - a.spare);

    for (const cand of neighbourCandidates) {
      if (needLeft <= 0) break;
      const give = Math.min(cand.spare, needLeft);
      if (give <= 0) continue;
      const candBs = curPilot.baseStates[cand.sectorId];
      if (!candBs?.life) continue;
      const travelDays = Math.max(1, cand.hops * cfg.daysPerHop);
      const lot: BaseReinforcementLot = {
        id: `brf_${safeDay}_${seq++}_${cand.sectorId}_${node.id}`,
        fromSectorId: cand.sectorId,
        toSectorId: node.id,
        faction,
        sourceKind: 'base',
        count: give,
        originalCount: give,
        sentDay: safeDay,
        arriveDay: safeDay + travelDays,
        departDay: safeDay + travelDays + cfg.stayDays,
        status: 'in_transit',
      };
      curPilot = {
        ...curPilot,
        baseStates: {
          ...curPilot.baseStates,
          [cand.sectorId]: {
            ...candBs,
            life: {
              ...candBs.life,
              garrison: {
                ...candBs.life.garrison,
                ready: Math.max(0, candBs.life.garrison.ready - give),
              },
            },
          },
        },
        baseReinforcements: [...(curPilot.baseReinforcements ?? []), lot],
      };
      const entry = makeReinforceNews(safeDay, lot, travelDays);
      dispatched.push(lot);
      news.push(entry);
      needLeft -= give;
    }

    // B3: Still short -> allied creates nation inbox 'reinforce_request'; hostile AI decides immediately
    if (needLeft > 0) {
      if (faction === 'allied') {
        const hasOpenReq = (curPilot.nationInbox?.items ?? []).some(
          (i) =>
            i.status === 'open' &&
            i.kind === 'reinforce_request' &&
            i.sectorId === node.id
        );
        // A base only asks for GEAR that exists: nothing to spare means no letter
        const avail = getReinforceAvailability(curPilot, node.id, lifeCfg);
        const asked = Math.min(needLeft, avail.total);
        if (!hasOpenReq && asked > 0) {
          const res = createInboxItem(
            curPilot,
            {
              kind: 'reinforce_request',
              action: 'subsidy_over_cap',
              sectorId: node.id,
              amount: asked,
              risk: 'safe',
              councilPick: 'approve',
              createdDay: safeDay,
              payload: {
                toSectorId: node.id,
                need: asked,
                capitalAvailable: avail.capital,
                fleetAvailable: avail.fleet,
              },
            },
            nationCfg
          );
          curPilot = res.pilot;
          inboxCreated += 1;
        }
      } else {
        // Hostile leader AI: decides immediately by same rule, no inbox
        const capId = getFactionCapitalSectorId(curPilot, 'hostile');
        const capSpare =
          capId && capId !== node.id
            ? getCapitalSpareGear(curPilot, capId, lifeCfg)
            : 0;
        const fleetAvail = findEligibleDefenseFleets(
          curPilot,
          'hostile'
        ).reduce((s, f) => s + Math.max(0, Math.floor(f.pool?.ready ?? 0)), 0);
        if (capSpare + fleetAvail > 0) {
          const res = sendCapitalOrFleetReinforcement(
            curPilot,
            node.id,
            'hostile',
            needLeft,
            safeDay,
            adminConfig
          );
          curPilot = res.pilot;
          dispatched.push(...res.lots);
          news.push(...res.news);
        }
      }
    }
  }

  curPilot = spendReinforceQuota(curPilot, adminConfig).pilot;

  if (news.length > 0) {
    curPilot = {
      ...curPilot,
      worldNews: [...(curPilot.worldNews ?? []), ...news].slice(-250),
    };
  }

  return {
    pilot: curPilot,
    dispatched,
    returned,
    inboxCreated,
    news,
  };
}
