import {
  getRosterById,
  getRosterGroup,
  type RosterVssManager,
} from '../data/characterRoster';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseEffectRow,
  BaseLifeConfig,
  ManagerActionPayer,
  ManagerActionReason,
  ManagerStateEntry,
  ManagerStatus,
  NationConfig,
  NationLedgerEntry,
  PilotAccount,
  PilotManagersState,
  WorldNewsEntry,
} from '../types/game';
import { getEffectiveBaseTier } from './baseBuildingsEngine';
import {
  getManagerEffectRows,
  registerBaseEffectProvider,
  type BaseEffectAdminConfigInput,
} from './baseEffects';
import { getBaseModifiers } from './baseModifiers';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseEffectivePopCap } from './capitalScale';
import { getSectorFaction, neighbours } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';

const VALID_MANAGER_STATUSES: ReadonlySet<ManagerStatus> = new Set([
  'candidate',
  'reserve',
  'active',
  'transfer',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function getVssManagers(): RosterVssManager[] {
  return getRosterGroup('vss_manager') as RosterVssManager[];
}

export function getVssManagerById(id: string): RosterVssManager | undefined {
  if (!id) return undefined;
  const char = getRosterById(id);
  if (!char || char.group !== 'vss_manager') return undefined;
  return char;
}

export function createEmptyManagersState(
  candidatesMonth = 0
): PilotManagersState {
  return {
    byId: {},
    candidateIds: [],
    candidatesMonth: Math.max(0, Math.floor(candidatesMonth || 0)),
  };
}

export function sanitizePilotManagers(
  raw?: unknown
): PilotManagersState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PilotManagersState>;
  const byId: Record<string, ManagerStateEntry> = {};

  if (obj.byId && typeof obj.byId === 'object') {
    for (const [id, rawEntry] of Object.entries(obj.byId)) {
      if (!getVssManagerById(id)) continue;
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      const e = rawEntry as Partial<ManagerStateEntry>;
      const status: ManagerStatus =
        typeof e.status === 'string' &&
        VALID_MANAGER_STATUSES.has(e.status as ManagerStatus)
          ? (e.status as ManagerStatus)
          : 'candidate';
      const clean: ManagerStateEntry = { status };
      if (
        (status === 'active' || status === 'transfer') &&
        typeof e.sectorId === 'string' &&
        e.sectorId.trim().length > 0
      ) {
        clean.sectorId = e.sectorId.trim();
      }
      if (
        status === 'transfer' &&
        typeof e.arriveDay === 'number' &&
        Number.isFinite(e.arriveDay)
      ) {
        clean.arriveDay = Math.max(0, Math.floor(e.arriveDay));
      }
      if (typeof e.locked === 'boolean' && e.locked) {
        clean.locked = true;
      }
      if (
        typeof e.unpaidMonths === 'number' &&
        Number.isFinite(e.unpaidMonths) &&
        e.unpaidMonths > 0
      ) {
        clean.unpaidMonths = Math.floor(e.unpaidMonths);
      }
      byId[id] = clean;
    }
  }

  const candidateIds: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(obj.candidateIds)) {
    for (const cid of obj.candidateIds) {
      if (typeof cid !== 'string' || seen.has(cid)) continue;
      if (!getVssManagerById(cid)) continue;
      seen.add(cid);
      candidateIds.push(cid);
    }
  }

  const candidatesMonth =
    typeof obj.candidatesMonth === 'number' &&
    Number.isFinite(obj.candidatesMonth)
      ? Math.max(0, Math.floor(obj.candidatesMonth))
      : 0;

  return {
    byId,
    candidateIds,
    candidatesMonth,
    ...(typeof obj.auto === 'boolean' ? { auto: obj.auto } : {}),
  };
}

export function getBaseTierForManagerSeats(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  lifeCfg: BaseLifeConfig
): number {
  const node = getMapNodeById(sectorId);
  if (node?.baseType === 'capital') return 5;
  const baseState = pilot.baseStates?.[sectorId];
  if (baseState?.life) {
    return clamp(
      getEffectiveBaseTier(baseState.life, lifeCfg, node?.baseType),
      1,
      5
    );
  }
  const startTier = node
    ? lifeCfg.startTierByType[node.baseType] ?? 1
    : 1;
  return clamp(Math.round(startTier), 1, 5);
}

/**
 * Number of manager seats for an ALLIED base (0 for non-allied bases).
 * Capital always uses tier 5 (index 4).
 */
export function getBaseExtraManagerSeats(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  lifeCfg: BaseLifeConfig
): number {
  const life = pilot.baseStates?.[sectorId]?.life;
  if (!life) return 0;
  const node = getMapNodeById(sectorId);
  const mods = getBaseModifiers(
    {
      baseType: node?.baseType,
      ...(node?.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: (life.buildings ?? [])
        .filter((b) => b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      allBuildings: life.buildings,
      staffAvailable: Number.MAX_SAFE_INTEGER,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
      ...(life.capitalScaled !== undefined
        ? { capitalScaled: life.capitalScaled }
        : {}),
    },
    lifeCfg
  );
  return Math.max(0, Math.floor(mods.extra.managerSeatsPlus ?? 0));
}

export function getBaseManagerSeats(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  if (getSectorFaction(pilot, sectorId) !== 'allied') return 0;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const tier = getBaseTierForManagerSeats(pilot, sectorId, lifeCfg);
  const baseSeats = Math.max(
    0,
    Math.floor(nationCfg.managers.seatsByTier[tier - 1] ?? 0)
  );
  return baseSeats + getBaseExtraManagerSeats(pilot, sectorId, lifeCfg);
}

/**
 * Returns active VSS manager character IDs currently stationed at `sectorId`.
 */
export function getBaseManagers(
  pilot: Pick<PilotAccount, 'managers'>,
  sectorId: string
): string[] {
  const byId = pilot.managers?.byId;
  if (!byId) return [];
  const out: string[] = [];
  for (const [id, entry] of Object.entries(byId)) {
    if (
      entry &&
      entry.status === 'active' &&
      entry.sectorId === sectorId &&
      getVssManagerById(id)
    ) {
      out.push(id);
    }
  }
  return out;
}

function getBaseOccupyingManagers(
  byId: Record<string, ManagerStateEntry>,
  sectorId: string,
  excludeId?: string
): string[] {
  const out: string[] = [];
  for (const [id, entry] of Object.entries(byId)) {
    if (id === excludeId) continue;
    if (
      entry &&
      (entry.status === 'active' || entry.status === 'transfer') &&
      entry.sectorId === sectorId &&
      getVssManagerById(id)
    ) {
      out.push(id);
    }
  }
  return out;
}

export interface ManagerEngineActionResult {
  ok: boolean;
  reason?: ManagerActionReason;
  cost?: number;
  pilot?: PilotAccount;
}

/**
 * Refreshes monthly candidate pool with up to `candidatesPerMonth` random VSS managers
 * who are not currently reserve/active/transfer.
 */
export function refreshManagerCandidates(
  managers: PilotManagersState | undefined,
  month: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rng: () => number = Math.random,
  extraCandidates = 0,
  candidateChanceBonusPct = 0
): PilotManagersState {
  const cfg = sanitizeNationConfig(rawNationCfg);
  const base = managers
    ? {
        byId: { ...managers.byId },
        candidateIds: [...managers.candidateIds],
        candidatesMonth: managers.candidatesMonth,
        ...(managers.auto !== undefined ? { auto: managers.auto } : {}),
      }
    : createEmptyManagersState(month);

  const baseCount = Math.max(0, Math.floor(cfg.managers.candidatesPerMonth));
  const totalPct = Math.max(0, candidateChanceBonusPct + extraCandidates);
  const count = Math.max(
    0,
    Math.round(baseCount * (1 + totalPct / 100))
  );
  const pool: string[] = [];
  for (const char of getVssManagers()) {
    const entry = base.byId[char.id];
    if (
      entry &&
      (entry.status === 'reserve' ||
        entry.status === 'active' ||
        entry.status === 'transfer')
    ) {
      continue;
    }
    pool.push(char.id);
  }

  // Deterministic Fisher-Yates shuffle using provided rng
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(clamp(rng(), 0, 0.9999999) * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return {
    ...base,
    candidateIds: pool.slice(0, count),
    candidatesMonth: Math.max(0, Math.floor(month || 0)),
  };
}

export function applyHireManager(
  pilot: PilotAccount,
  id: string,
  payer: ManagerActionPayer,
  rawNationCfg?: Partial<NationConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.hr) {
    return { ok: false, reason: 'switch_off' };
  }
  const char = getVssManagerById(id);
  if (!char) {
    return { ok: false, reason: 'invalid_manager' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  const existing = prev.byId[id];
  if (existing && existing.status !== 'candidate') {
    return { ok: false, reason: 'already_hired' };
  }

  const cost = Math.max(0, Math.round(char.hire));
  let nextCredits = pilot.credits;
  let nextNationFund = pilot.nationFund ?? 0;

  if (payer === 'nation') {
    if (nextNationFund < cost) {
      return { ok: false, reason: 'no_money' };
    }
    nextNationFund = Math.max(0, Math.round(nextNationFund - cost));
  } else {
    if (nextCredits < cost) {
      return { ok: false, reason: 'no_money' };
    }
    nextCredits = Math.max(0, Math.round(nextCredits - cost));
  }

  const nextManagers: PilotManagersState = {
    ...prev,
    byId: {
      ...prev.byId,
      [id]: { status: 'reserve', unpaidMonths: 0 },
    },
    candidateIds: prev.candidateIds.filter((cid) => cid !== id),
  };

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextLedger =
    payer === 'nation' && cost > 0
      ? appendNationLedger(
          pilot.nationLedger,
          { day, kind: 'hire', amount: -cost, personName: char.name },
          cfg.ledgerSize
        )
      : pilot.nationLedger;

  return {
    ok: true,
    cost,
    pilot: {
      ...pilot,
      credits: nextCredits,
      nationFund: nextNationFund,
      managers: nextManagers,
      ...(nextLedger !== undefined ? { nationLedger: nextLedger } : {}),
    },
  };
}

export function applyAssignManager(
  pilot: PilotAccount,
  id: string,
  sectorId: string,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers) {
    return { ok: false, reason: 'switch_off' };
  }
  const char = getVssManagerById(id);
  if (!char) {
    return { ok: false, reason: 'invalid_manager' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  const existing = prev.byId[id];
  if (!existing || existing.status === 'candidate') {
    return { ok: false, reason: 'not_hired' };
  }
  if (existing.status === 'transfer') {
    return { ok: false, reason: 'in_transfer' };
  }
  if (getSectorFaction(pilot, sectorId) !== 'allied') {
    return { ok: false, reason: 'not_allied' };
  }

  const seats = getBaseManagerSeats(pilot, sectorId, cfg, rawBaseLifeCfg);
  if (seats <= 0) {
    return { ok: false, reason: 'seat_full_locked' };
  }

  if (existing.status === 'active' && existing.sectorId === sectorId) {
    return { ok: true, pilot };
  }

  const occupants = getBaseOccupyingManagers(prev.byId, sectorId, id);
  if (occupants.length >= seats) {
    const hasUnlocked = occupants.some((occId) => !prev.byId[occId]?.locked);
    if (!hasUnlocked) {
      return { ok: false, reason: 'seat_full_locked' };
    }
  }

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const transferDays = Math.max(0, Math.floor(cfg.managers.transferDays));
  const nextById: Record<string, ManagerStateEntry> = { ...prev.byId };

  if (transferDays === 0) {
    // Immediate arrival: bump an unlocked active occupant if full
    const activeIds = Object.keys(nextById).filter(
      (otherId) =>
        otherId !== id &&
        nextById[otherId]?.status === 'active' &&
        nextById[otherId]?.sectorId === sectorId
    );
    if (activeIds.length >= seats) {
      const bumpId = activeIds.find((otherId) => !nextById[otherId]?.locked);
      if (!bumpId) {
        return { ok: false, reason: 'seat_full_locked' };
      }
      const bumped = nextById[bumpId];
      nextById[bumpId] = {
        status: 'reserve',
        ...(bumped.unpaidMonths ? { unpaidMonths: bumped.unpaidMonths } : {}),
      };
    }
    nextById[id] = {
      ...existing,
      status: 'active',
      sectorId,
      arriveDay: undefined,
    };
  } else {
    nextById[id] = {
      ...existing,
      status: 'transfer',
      sectorId,
      arriveDay: worldDay + transferDays,
    };
  }

  return {
    ok: true,
    pilot: {
      ...pilot,
      managers: {
        ...prev,
        byId: nextById,
      },
    },
  };
}

export function applyRecallManager(
  pilot: PilotAccount,
  id: string,
  rawNationCfg?: Partial<NationConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers) {
    return { ok: false, reason: 'switch_off' };
  }
  if (!getVssManagerById(id)) {
    return { ok: false, reason: 'invalid_manager' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  const existing = prev.byId[id];
  if (!existing || existing.status === 'candidate') {
    return { ok: false, reason: 'not_hired' };
  }

  const nextEntry: ManagerStateEntry = {
    status: 'reserve',
    ...(existing.locked ? { locked: true } : {}),
    ...(existing.unpaidMonths ? { unpaidMonths: existing.unpaidMonths } : {}),
  };

  return {
    ok: true,
    pilot: {
      ...pilot,
      managers: {
        ...prev,
        byId: {
          ...prev.byId,
          [id]: nextEntry,
        },
      },
    },
  };
}

export function applyDismissManager(
  pilot: PilotAccount,
  id: string,
  rawNationCfg?: Partial<NationConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.hr) {
    return { ok: false, reason: 'switch_off' };
  }
  if (!getVssManagerById(id)) {
    return { ok: false, reason: 'invalid_manager' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  const existing = prev.byId[id];
  if (!existing || existing.status === 'candidate') {
    return { ok: false, reason: 'not_hired' };
  }
  if (existing.status === 'transfer') {
    return { ok: false, reason: 'in_transfer' };
  }

  return {
    ok: true,
    pilot: {
      ...pilot,
      managers: {
        ...prev,
        byId: {
          ...prev.byId,
          [id]: { status: 'candidate' },
        },
      },
    },
  };
}

export function applySetManagerLock(
  pilot: PilotAccount,
  id: string,
  on: boolean,
  rawNationCfg?: Partial<NationConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers) {
    return { ok: false, reason: 'switch_off' };
  }
  if (!getVssManagerById(id)) {
    return { ok: false, reason: 'invalid_manager' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  const existing = prev.byId[id];
  if (!existing || existing.status === 'candidate') {
    return { ok: false, reason: 'not_hired' };
  }
  const nextEntry: ManagerStateEntry = { ...existing };
  if (on) {
    nextEntry.locked = true;
  } else {
    delete nextEntry.locked;
  }

  return {
    ok: true,
    pilot: {
      ...pilot,
      managers: {
        ...prev,
        byId: {
          ...prev.byId,
          [id]: nextEntry,
        },
      },
    },
  };
}

export function applySetManagersAuto(
  pilot: PilotAccount,
  on: boolean,
  rawNationCfg?: Partial<NationConfig> | null
): ManagerEngineActionResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers) {
    return { ok: false, reason: 'switch_off' };
  }
  const prev = pilot.managers ?? createEmptyManagersState(pilot.campaignMonth);
  return {
    ok: true,
    pilot: {
      ...pilot,
      managers: {
        ...prev,
        auto: Boolean(on),
      },
    },
  };
}

/**
 * Processes manager transfer arrivals whose `arriveDay <= currentDay`.
 * If the destination base is no longer allied or all seats are locked, the manager returns to reserve.
 * If seats are full with an unlocked occupant, that unlocked occupant moves to reserve.
 */
export function processManagerTransferArrivals(
  pilot: PilotAccount,
  currentDay: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): PilotAccount {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers) return pilot;
  const prev = pilot.managers;
  if (!prev) return pilot;

  const safeDay = Math.max(0, Math.floor(currentDay || 0));
  const arrivingIds = Object.entries(prev.byId)
    .filter(
      ([id, entry]) =>
        entry &&
        entry.status === 'transfer' &&
        typeof entry.arriveDay === 'number' &&
        entry.arriveDay <= safeDay &&
        Boolean(getVssManagerById(id))
    )
    .sort((a, b) => {
      const da = a[1].arriveDay ?? 0;
      const db = b[1].arriveDay ?? 0;
      return da !== db ? da - db : a[0].localeCompare(b[0]);
    })
    .map(([id]) => id);

  if (arrivingIds.length === 0) return pilot;

  const nextById: Record<string, ManagerStateEntry> = { ...prev.byId };

  for (const id of arrivingIds) {
    const entry = nextById[id];
    const sectorId = entry.sectorId;
    if (!sectorId || getSectorFaction(pilot, sectorId) !== 'allied') {
      nextById[id] = {
        status: 'reserve',
        ...(entry.locked ? { locked: true } : {}),
        ...(entry.unpaidMonths ? { unpaidMonths: entry.unpaidMonths } : {}),
      };
      continue;
    }

    const seats = getBaseManagerSeats(pilot, sectorId, cfg, rawBaseLifeCfg);
    const activeIds = Object.keys(nextById)
      .filter(
        (otherId) =>
          otherId !== id &&
          nextById[otherId]?.status === 'active' &&
          nextById[otherId]?.sectorId === sectorId
      )
      .sort();

    if (seats <= 0) {
      nextById[id] = {
        status: 'reserve',
        ...(entry.locked ? { locked: true } : {}),
        ...(entry.unpaidMonths ? { unpaidMonths: entry.unpaidMonths } : {}),
      };
      continue;
    }

    if (activeIds.length >= seats) {
      const bumpId = activeIds.find((otherId) => !nextById[otherId]?.locked);
      if (!bumpId) {
        nextById[id] = {
          status: 'reserve',
          ...(entry.locked ? { locked: true } : {}),
          ...(entry.unpaidMonths ? { unpaidMonths: entry.unpaidMonths } : {}),
        };
        continue;
      }
      const bumped = nextById[bumpId];
      nextById[bumpId] = {
        status: 'reserve',
        ...(bumped.unpaidMonths ? { unpaidMonths: bumped.unpaidMonths } : {}),
      };
    }

    nextById[id] = {
      status: 'active',
      sectorId,
      ...(entry.locked ? { locked: true } : {}),
      ...(entry.unpaidMonths ? { unpaidMonths: entry.unpaidMonths } : {}),
    };
  }

  return {
    ...pilot,
    managers: {
      ...prev,
      byId: nextById,
    },
  };
}

/**
 * Computes the 5-domain need vector [military, economy, logistics, civil, intel]
 * for an allied base.
 */
export function computeBaseManagerNeeds(
  pilot: Pick<PilotAccount, 'baseStates' | 'sectorSupply'>,
  sectorId: string,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  ownerFaction: 'allied' | 'hostile' = 'allied'
): [number, number, number, number, number] {
  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const node = getMapNodeById(sectorId);
  const baseState = pilot.baseStates?.[sectorId];
  const life = baseState?.life;

  const rawScore = life?.score ?? 25;
  const ownerThreat =
    ownerFaction === 'hostile'
      ? clamp(life ? 100 - rawScore : 25, 0, 100)
      : clamp(rawScore, 0, 100);
  const military = ownerThreat / 10 + (baseState?.underAttack ? 3 : 0);

  const tier = getBaseTierForManagerSeats(pilot, sectorId, lifeCfg);
  const economy = tier * 2;

  const supply = clamp(
    life?.supply ?? pilot.sectorSupply?.[sectorId] ?? lifeCfg.supply.start,
    0,
    100
  );
  const logistics = (100 - supply) / 10;

  let civil: number;
  if (life) {
    const completedBuildings = life.buildings
      .filter((b) => b.level > 0)
      .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));
    const mods = getBaseModifiers(
      {
        baseType: node?.baseType,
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
      getBaseEffectivePopCap(
        life,
        node?.baseType ?? 'outpost',
        lifeCfg,
        mods.popCapMultPct
      )
    );
    const popRatio = clamp(life.pop / popCapEff, 0, 1);
    civil = (1 - popRatio) * 10;
  } else {
    civil = (1 - clamp(lifeCfg.population.startPopPct / 100, 0, 1)) * 10;
  }

  const opposingFaction = ownerFaction === 'hostile' ? 'allied' : 'hostile';
  let hostileNeighbours = 0;
  for (const nbId of neighbours(sectorId)) {
    if (getSectorFaction(pilot, nbId) === opposingFaction) {
      hostileNeighbours += 1;
    }
  }
  const intel = hostileNeighbours * 3;

  return [military, economy, logistics, civil, intel];
}

export function computeRawManagerFit(
  stats: readonly [number, number, number, number, number],
  needs: readonly [number, number, number, number, number],
  weights: readonly [number, number, number, number, number]
): { rawFit: number; totalWeightedNeed: number } {
  let rawFit = 0;
  let totalWeightedNeed = 0;
  for (let i = 0; i < 5; i += 1) {
    const wn = needs[i] * weights[i];
    totalWeightedNeed += wn;
    rawFit += stats[i] * wn;
  }
  return { rawFit, totalWeightedNeed };
}

function computeRawFit(
  char: RosterVssManager,
  needs: readonly [number, number, number, number, number],
  weights: readonly [number, number, number, number, number]
): { rawFit: number; totalWeightedNeed: number } {
  return computeRawManagerFit(char.stats, needs, weights);
}

/**
 * Computes normalized 0–100 manager fit score for a sector (used by UI and ranking).
 */
export function getManagerFit(
  pilot: Pick<PilotAccount, 'baseStates' | 'sectorSupply'>,
  id: string,
  sectorId: string,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  const char = getVssManagerById(id);
  if (!char) return 0;
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const w = nationCfg.managers.needWeights;
  const weights: [number, number, number, number, number] = [
    w.military,
    w.economy,
    w.logistics,
    w.civil,
    w.intel,
  ];
  const needs = computeBaseManagerNeeds(pilot, sectorId, rawBaseLifeCfg);
  const { rawFit, totalWeightedNeed } = computeRawFit(char, needs, weights);
  if (totalWeightedNeed <= 0) return 0;
  return clamp(Math.round((rawFit / (10 * totalWeightedNeed)) * 100), 0, 100);
}

/**
 * Computes total monthly salary for all hired managers:
 * - active / transfer: 100% ROSTER salary
 * - reserve: ROSTER salary * reserveSalaryPct / 100
 */
export function computeMonthlyManagerSalaryTotal(
  managers: PilotManagersState | undefined,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  if (!managers?.byId) return 0;
  const cfg = sanitizeNationConfig(rawNationCfg);
  const reservePct = clamp(cfg.managers.reserveSalaryPct, 0, 100);
  let total = 0;
  for (const [id, entry] of Object.entries(managers.byId)) {
    if (!entry || entry.status === 'candidate') continue;
    const char = getVssManagerById(id);
    if (!char) continue;
    const baseSalary = Math.max(0, Math.round(char.salary));
    if (entry.status === 'reserve') {
      total += Math.round((baseSalary * reservePct) / 100);
    } else {
      total += baseSalary;
    }
  }
  return Math.max(0, Math.round(total));
}

export interface MonthlyManagersTickResult {
  pilot: PilotAccount;
  salaryPaid: number;
  leftIds: string[];
  news: WorldNewsEntry[];
}

/**
 * Monthly manager lifecycle pass (runs inside month tick only when managers or hr switch is ON):
 * 1) Recalls managers stationed at bases that are no longer allied -> reserve + news.
 * 2) Pays combined monthly salaries from nationFund (or increments unpaidMonths -> departure to candidate).
 * 3) Refreshes HR candidateIds (when switches.hr is ON).
 * 4) Greedy auto-assign to empty seats (when switches.managers is ON and auto is enabled).
 */
export function runMonthlyManagersTick(
  pilot: PilotAccount,
  nextMonth: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  rng: () => number = Math.random
): MonthlyManagersTickResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.managers && !cfg.switches.hr) {
    return { pilot, salaryPaid: 0, leftIds: [], news: [] };
  }

  const lifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const news: WorldNewsEntry[] = [];
  const ledgerEntries: NationLedgerEntry[] = [];
  const leftIds: string[] = [];
  let salaryPaid = 0;

  let nationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  let managers: PilotManagersState = pilot.managers
    ? {
        byId: { ...pilot.managers.byId },
        candidateIds: [...pilot.managers.candidateIds],
        candidatesMonth: pilot.managers.candidatesMonth,
        ...(pilot.managers.auto !== undefined
          ? { auto: pilot.managers.auto }
          : {}),
      }
    : createEmptyManagersState(nextMonth);

  // 1) Base no longer allied -> its active/transfer managers go to reserve + news
  if (cfg.switches.managers) {
    for (const [id, entry] of Object.entries(managers.byId)) {
      if (
        !entry ||
        (entry.status !== 'active' && entry.status !== 'transfer') ||
        !entry.sectorId
      ) {
        continue;
      }
      if (getSectorFaction(pilot, entry.sectorId) !== 'allied') {
        const char = getVssManagerById(id);
        const lostSectorId = entry.sectorId;
        managers.byId[id] = {
          status: 'reserve',
          ...(entry.locked ? { locked: true } : {}),
          ...(entry.unpaidMonths ? { unpaidMonths: entry.unpaidMonths } : {}),
        };
        news.push({
          day: worldDay,
          kind: 'managers',
          sectorId: lostSectorId,
          params: {
            type: 'base_lost_recall',
            managerId: id,
            name: char?.name ?? id,
          },
        });
      }
    }

    // 2) Monthly salary payroll from nationFund as one total
    const hiredIds = Object.keys(managers.byId)
      .filter((id) => {
        const e = managers.byId[id];
        return e && e.status !== 'candidate' && Boolean(getVssManagerById(id));
      })
      .sort();

    if (hiredIds.length > 0) {
      const totalSalary = computeMonthlyManagerSalaryTotal(managers, cfg);
      if (totalSalary > 0 && nationFund >= totalSalary) {
        const reservePct = clamp(cfg.managers.reserveSalaryPct, 0, 100);
        const salaryDetail = hiredIds.map((id) => {
          const char = getVssManagerById(id);
          const e = managers.byId[id];
          const baseSalary = Math.max(0, Math.round(char?.salary ?? 0));
          const personAmount =
            e?.status === 'reserve'
              ? Math.round((baseSalary * reservePct) / 100)
              : baseSalary;
          return {
            name: char?.name ?? id,
            ...(e && e.status !== 'reserve' && e.sectorId
              ? { sectorId: e.sectorId }
              : {}),
            amount: personAmount,
          };
        });
        nationFund -= totalSalary;
        salaryPaid = totalSalary;
        ledgerEntries.push({
          day: worldDay,
          kind: 'salary',
          amount: -totalSalary,
          count: hiredIds.length,
          monthIndex: nextMonth,
          detail: salaryDetail,
        });
        for (const id of hiredIds) {
          const e = managers.byId[id];
          if (e.unpaidMonths) {
            const cleaned: ManagerStateEntry = { ...e };
            delete cleaned.unpaidMonths;
            managers.byId[id] = cleaned;
          }
        }
        news.push({
          day: worldDay,
          kind: 'economy',
          sectorId: 'nation',
          params: {
            type: 'manager_salary',
            amount: totalSalary,
            count: hiredIds.length,
            monthIndex: nextMonth,
          },
        });
      } else if (totalSalary > 0) {
        // Not enough -> nobody paid that month, unpaidMonths +1; >= unpaidMonthsToLeave -> candidate
        const leaveLimit = Math.max(0, Math.floor(cfg.managers.unpaidMonthsToLeave));
        for (const id of hiredIds) {
          const e = managers.byId[id];
          const nextUnpaid = (e.unpaidMonths ?? 0) + 1;
          if (leaveLimit > 0 && nextUnpaid >= leaveLimit) {
            const char = getVssManagerById(id);
            managers.byId[id] = { status: 'candidate' };
            leftIds.push(id);
            news.push({
              day: worldDay,
              kind: 'managers',
              sectorId: e.sectorId ?? 'nation',
              params: {
                type: 'unpaid_leave',
                managerId: id,
                name: char?.name ?? id,
              },
            });
          } else {
            managers.byId[id] = {
              ...e,
              unpaidMonths: nextUnpaid,
            };
          }
        }
      }
    }
  }

  // 3) Refresh monthly candidate pool when HR switch is ON
  if (cfg.switches.hr) {
    let extraCandidates = 0;
    let candidateChanceBonusPct = 0;
    const seenNationCandidateEvents = new Set<string>();
    for (const node of getMapNodes()) {
      if (getSectorFaction(pilot, node.id) !== 'allied') continue;
      const rows = pilot.baseStates?.[node.id]?.life?.effectRows;
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (row.key === 'candidateCount' && Number.isFinite(row.value)) {
          extraCandidates += row.value;
        } else if (row.key === 'candidateChance' && Number.isFinite(row.value)) {
          const dedupKey = row.src || 'event';
          if (!seenNationCandidateEvents.has(dedupKey)) {
            seenNationCandidateEvents.add(dedupKey);
            candidateChanceBonusPct += row.value;
          }
        }
      }
    }
    managers = refreshManagerCandidates(
      managers,
      nextMonth,
      cfg,
      rng,
      extraCandidates,
      candidateChanceBonusPct
    );
  }

  // 4) Auto-assign empty seats greedily (highest total need first; reserve first, else hire candidate)
  const autoEnabled = managers.auto ?? cfg.managers.autoAssign;
  if (cfg.switches.managers && autoEnabled) {
    const w = cfg.managers.needWeights;
    const weights: [number, number, number, number, number] = [
      w.military,
      w.economy,
      w.logistics,
      w.civil,
      w.intel,
    ];

    interface OpenBaseSlot {
      sectorId: string;
      needs: [number, number, number, number, number];
      totalNeed: number;
    }

    const openSlots: OpenBaseSlot[] = [];
    for (const node of getMapNodes()) {
      if (getSectorFaction(pilot, node.id) !== 'allied') continue;
      const seats = getBaseManagerSeats(pilot, node.id, cfg, lifeCfg);
      if (seats <= 0) continue;
      const occupied = getBaseOccupyingManagers(managers.byId, node.id).length;
      const empty = Math.max(0, seats - occupied);
      if (empty <= 0) continue;
      const needs = computeBaseManagerNeeds(pilot, node.id, lifeCfg);
      const totalNeed =
        needs[0] * weights[0] +
        needs[1] * weights[1] +
        needs[2] * weights[2] +
        needs[3] * weights[3] +
        needs[4] * weights[4];
      for (let s = 0; s < empty; s += 1) {
        openSlots.push({ sectorId: node.id, needs, totalNeed });
      }
    }

    openSlots.sort((a, b) =>
      b.totalNeed !== a.totalNeed
        ? b.totalNeed - a.totalNeed
        : a.sectorId.localeCompare(b.sectorId)
    );

    const transferDays = Math.max(0, Math.floor(cfg.managers.transferDays));
    const keepPct = clamp(cfg.managers.autoHireKeepFundPct, 0, 100);

    for (const slot of openSlots) {
      // Try unlocked reserve managers first
      let bestReserveId: string | null = null;
      let bestReserveFit = -Infinity;
      for (const [id, entry] of Object.entries(managers.byId)) {
        if (!entry || entry.status !== 'reserve' || entry.locked) continue;
        const char = getVssManagerById(id);
        if (!char) continue;
        const { rawFit } = computeRawFit(char, slot.needs, weights);
        if (
          rawFit > bestReserveFit ||
          (rawFit === bestReserveFit &&
            bestReserveId !== null &&
            id.localeCompare(bestReserveId) < 0)
        ) {
          bestReserveFit = rawFit;
          bestReserveId = id;
        }
      }

      if (bestReserveId) {
        const entry = managers.byId[bestReserveId];
        managers.byId[bestReserveId] =
          transferDays === 0
            ? {
                ...entry,
                status: 'active',
                sectorId: slot.sectorId,
                arriveDay: undefined,
              }
            : {
                ...entry,
                status: 'transfer',
                sectorId: slot.sectorId,
                arriveDay: worldDay + transferDays,
              };
        continue;
      }

      // Else try hiring best candidate if HR switch is ON and nationFund after hire >= keepPct% of fund before
      if (!cfg.switches.hr || managers.candidateIds.length === 0) continue;

      let bestCandidateId: string | null = null;
      let bestCandidateFit = -Infinity;
      let bestCandidateCost = 0;

      for (const cid of managers.candidateIds) {
        const existing = managers.byId[cid];
        if (existing && existing.status !== 'candidate') continue;
        const char = getVssManagerById(cid);
        if (!char) continue;
        const hireCost = Math.max(0, Math.round(char.hire));
        const fundAfter = nationFund - hireCost;
        const minKeep = (nationFund * keepPct) / 100;
        if (fundAfter < 0 || fundAfter < minKeep) continue;

        const { rawFit } = computeRawFit(char, slot.needs, weights);
        if (
          rawFit > bestCandidateFit ||
          (rawFit === bestCandidateFit &&
            bestCandidateId !== null &&
            cid.localeCompare(bestCandidateId) < 0)
        ) {
          bestCandidateFit = rawFit;
          bestCandidateId = cid;
          bestCandidateCost = hireCost;
        }
      }

      if (bestCandidateId) {
        nationFund = Math.max(0, Math.round(nationFund - bestCandidateCost));
        if (bestCandidateCost > 0) {
          ledgerEntries.push({
            day: worldDay,
            kind: 'hire',
            amount: -bestCandidateCost,
            sectorId: slot.sectorId,
            personName: getVssManagerById(bestCandidateId)?.name ?? bestCandidateId,
          });
        }
        managers.candidateIds = managers.candidateIds.filter(
          (cid) => cid !== bestCandidateId
        );
        managers.byId[bestCandidateId] =
          transferDays === 0
            ? {
                status: 'active',
                sectorId: slot.sectorId,
                unpaidMonths: 0,
              }
            : {
                status: 'transfer',
                sectorId: slot.sectorId,
                arriveDay: worldDay + transferDays,
                unpaidMonths: 0,
              };
      }
    }
  }

  // Append and cap worldNews
  let nextWorldNews = pilot.worldNews;
  if (news.length > 0) {
    const cap = Math.max(0, Math.floor(lifeCfg.newsSize));
    const merged = [...(pilot.worldNews ?? []), ...news];
    nextWorldNews =
      cap === 0
        ? []
        : merged.length > cap
          ? merged.slice(merged.length - cap)
          : merged;
  }

  const nextLedger =
    ledgerEntries.length > 0
      ? appendNationLedger(pilot.nationLedger, ledgerEntries, cfg.ledgerSize)
      : pilot.nationLedger;

  return {
    pilot: {
      ...pilot,
      nationFund,
      managers,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
      ...(nextLedger !== undefined ? { nationLedger: nextLedger } : {}),
    },
    salaryPaid,
    leftIds,
    news,
  };
}

export function managerBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (!nationCfg.switches.managers) return [];
  if (getSectorFaction(pilot, sectorId) !== 'allied') return [];
  const activeIds = getBaseManagers(pilot, sectorId);
  if (activeIds.length === 0) return [];
  const rows: BaseEffectRow[] = [];
  for (const id of activeIds) {
    const char = getVssManagerById(id);
    if (!char) continue;
    const src = `manager:${char.code}`;
    const effects = getManagerEffectRows(id, nationCfg);
    for (const eff of effects) {
      rows.push({ key: eff.key, value: eff.value, src });
    }
  }
  return rows;
}

registerBaseEffectProvider('managers', managerBaseEffectProvider);

