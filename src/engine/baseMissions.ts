import { registerBattleSourceProvider } from '../data/battleKinds';
import { getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import {
  applySecurityJump,
  isSecurityV2Enabled,
  recordSecurityEvent,
} from './baseLife';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { getSectorFaction, neighbours } from './frontline';
import {
  resolveConvoyAmbushResult,
  resolveConvoyInterceptWin,
} from './supplyConvoys';
import { resolveGearShipmentAmbushResult } from './gearMarket';
import {
  resolveCounterAttackMissionWin,
  resolveCounterSabotageMissionWin,
} from './worldOps';

export const BASE_MISSION_ID_PREFIX = 'bm_' as const;
export const DEFAULT_REWARD_CREDITS = 300;
export const DEFAULT_REWARD_WP = 20;
export const MISSION_OFFER_INTERVAL_DAYS = 5;
export const MISSION_LIFETIME_DAYS = 10;
export const MAX_MISSIONS_PER_BASE = 3;
export const ESCORT_SUPPLY_BONUS = 20;
export const PURSUIT_HOSTILE_SCORE_DELTA = -15;
export const SCOUT_COST_CREDITS = 500;
export const INTEL_DURATION_DAYS = 10;

let baseMissionSeq = 1;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function rollIntInclusive(
  min: number,
  max: number,
  rng: () => number
): number {
  const span = max - min + 1;
  const idx = Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
  return min + idx;
}

function collectUsedMissionIds(pilot: Pick<PilotAccount, 'baseStates'>): Set<string> {
  const used = new Set<string>();
  for (const bs of Object.values(pilot.baseStates ?? {})) {
    for (const m of bs?.life?.missions ?? []) {
      if (m?.id) used.add(m.id);
    }
  }
  return used;
}

function nextBaseMissionId(usedIds: Set<string>): string {
  while (usedIds.has(`${BASE_MISSION_ID_PREFIX}${baseMissionSeq}`)) {
    baseMissionSeq += 1;
  }
  const id = `${BASE_MISSION_ID_PREFIX}${baseMissionSeq}`;
  baseMissionSeq += 1;
  usedIds.add(id);
  return id;
}

function appendMissionNews(
  pilot: PilotAccount,
  entry: WorldNewsEntry,
  newsSize: number
): PilotAccount {
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) {
    return pilot.worldNews ? { ...pilot, worldNews: [] } : pilot;
  }
  const combined = [...(pilot.worldNews ?? []), entry];
  const capped =
    combined.length > cap ? combined.slice(combined.length - cap) : combined;
  return {
    ...pilot,
    worldNews: capped,
  };
}

function getMissionCurrentDay(pilot: Pick<PilotAccount, 'worldClock'>, dayOverride?: number): number {
  const raw =
    dayOverride !== undefined ? dayOverride : (pilot.worldClock?.worldDay ?? 0);
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0
    ? Math.floor(raw)
    : 0;
}

function rollSingleOffer(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  expiresDay: number,
  usedIds: Set<string>,
  rng: () => number
): BaseMission {
  const adj = neighbours(sectorId);
  const alliedNeighbours = adj.filter(
    (nid) => getSectorFaction(pilot, nid) === 'allied'
  );
  const hostileNeighbours = adj.filter(
    (nid) => getSectorFaction(pilot, nid) === 'hostile'
  );

  const eligibleKinds: BaseMissionKind[] = ['tuan_tra', 'trinh_sat'];
  if (alliedNeighbours.length > 0) {
    eligibleKinds.push('ho_tong');
  }
  if (hostileNeighbours.length > 0) {
    eligibleKinds.push('truy_quet');
  }

  const kindIdx = Math.min(
    eligibleKinds.length - 1,
    Math.max(0, Math.floor(rng() * eligibleKinds.length))
  );
  const kind = eligibleKinds[kindIdx];
  const id = nextBaseMissionId(usedIds);

  if (kind === 'tuan_tra') {
    return {
      id,
      kind,
      expiresDay,
      size: rollIntInclusive(2, 4, rng),
      rewardCredits: DEFAULT_REWARD_CREDITS,
      rewardWp: DEFAULT_REWARD_WP,
    };
  }

  if (kind === 'ho_tong') {
    const targetIdx = Math.min(
      alliedNeighbours.length - 1,
      Math.max(0, Math.floor(rng() * alliedNeighbours.length))
    );
    return {
      id,
      kind,
      targetId: alliedNeighbours[targetIdx],
      expiresDay,
      size: rollIntInclusive(3, 5, rng),
      rewardCredits: DEFAULT_REWARD_CREDITS,
      rewardWp: DEFAULT_REWARD_WP,
    };
  }

  if (kind === 'truy_quet') {
    const targetIdx = Math.min(
      hostileNeighbours.length - 1,
      Math.max(0, Math.floor(rng() * hostileNeighbours.length))
    );
    return {
      id,
      kind,
      targetId: hostileNeighbours[targetIdx],
      expiresDay,
      size: rollIntInclusive(4, 6, rng),
      rewardCredits: DEFAULT_REWARD_CREDITS,
      rewardWp: DEFAULT_REWARD_WP,
    };
  }

  return {
    id,
    kind: 'trinh_sat',
    expiresDay,
    rewardCredits: DEFAULT_REWARD_CREDITS,
    rewardWp: DEFAULT_REWARD_WP,
  };
}

/**
 * Drops expired missions (and clears non-allied mission boards) on every life update,
 * and every 5 world days (`day > 0 && day % 5 === 0`) tops up each allied base with `life`
 * to at most 3 offers expiring on `day + 10`.
 * No-op when `cfg.switches.missions` is false (0 RNG calls).
 */
export function refreshBaseMissionsForDay(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  day: number,
  rng: () => number = Math.random
): PilotAccount {
  if (!cfg.switches.missions) {
    return pilot;
  }

  const safeDay = Math.max(0, Math.floor(day));
  const shouldOfferToday =
    safeDay > 0 && safeDay % MISSION_OFFER_INTERVAL_DAYS === 0;
  const nextExpiry = safeDay + MISSION_LIFETIME_DAYS;
  const usedIds = collectUsedMissionIds(pilot);
  const activeAutoMissionIds = new Set(
    (pilot.autoRuns ?? [])
      .filter((r) => r.kind === 'mission' && typeof r.sourceId === 'string')
      .map((r) => r.sourceId as string)
  );
  const nodes = getMapNodes();

  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };

  for (const node of nodes) {
    const baseState = nextBaseStates[node.id];
    const prevLife = baseState?.life;
    if (!baseState || !prevLife) continue;

    const faction = getSectorFaction(pilot, node.id);
    const prevMissions = prevLife.missions ?? [];

    if (faction !== 'allied') {
      if (prevMissions.length > 0) {
        const restLife = { ...prevLife };
        delete restLife.missions;
        nextBaseStates[node.id] = {
          ...baseState,
          life: restLife,
        };
        changed = true;
      }
      continue;
    }

    const activeMissions = prevMissions.filter(
      (m) => m.expiresDay > safeDay || activeAutoMissionIds.has(m.id)
    );
    const droppedExpired = activeMissions.length !== prevMissions.length;
    const alreadyRolledToday = activeMissions.some(
      (m) => m.expiresDay >= nextExpiry
    );

    let nextMissions = activeMissions;
    let addedOffers = false;

    if (
      shouldOfferToday &&
      !alreadyRolledToday &&
      activeMissions.length < MAX_MISSIONS_PER_BASE
    ) {
      const updated = [...activeMissions];
      while (updated.length < MAX_MISSIONS_PER_BASE) {
        updated.push(
          rollSingleOffer(pilot, node.id, nextExpiry, usedIds, rng)
        );
        addedOffers = true;
      }
      nextMissions = updated;
    }

    if (droppedExpired || addedOffers) {
      const nextLife = { ...prevLife };
      if (nextMissions.length > 0) {
        nextLife.missions = nextMissions;
      } else {
        delete nextLife.missions;
      }
      nextBaseStates[node.id] = {
        ...baseState,
        life: nextLife,
      };
      changed = true;
    }
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

export function findActiveMissionOnNode(
  pilot: Pick<PilotAccount, 'baseStates' | 'worldClock'>,
  nodeId: string,
  missionId: string | null | undefined,
  dayOverride?: number
): BaseMission | null {
  if (!missionId || !missionId.startsWith(BASE_MISSION_ID_PREFIX)) {
    return null;
  }
  if (getSectorFaction(pilot, nodeId) !== 'allied') {
    return null;
  }
  const missions = pilot.baseStates?.[nodeId]?.life?.missions;
  if (!Array.isArray(missions) || missions.length === 0) {
    return null;
  }
  const currentDay = getMissionCurrentDay(pilot, dayOverride);
  return (
    missions.find(
      (m) => m.id === missionId && m.expiresDay > currentDay
    ) ?? null
  );
}

export function registerMissionBattleSourceProvider(
  getConfig: () => Partial<BaseLifeConfig> | undefined = () =>
    DEFAULT_BASE_LIFE_CONFIG
): () => void {
  return registerBattleSourceProvider('mission', (pilot, sourceId, nodeId) => {
    const cfg = sanitizeBaseLifeConfig(getConfig());
    if (!cfg.switches.missions || !sourceId) {
      return { active: false };
    }
    const mission = findActiveMissionOnNode(pilot, nodeId, sourceId);
    if (!mission || mission.kind === 'trinh_sat') {
      return { active: false };
    }
    return {
      active: true,
      sizeOverride: mission.size,
      rewardMult: mission.rewardMult ?? 1,
    };
  });
}

// Register default mission provider (inactive until switches.missions is ON).
registerMissionBattleSourceProvider();

function removeMissionFromBase(
  pilot: PilotAccount,
  ownerBaseId: string,
  missionId: string
): PilotAccount {
  const baseState = pilot.baseStates?.[ownerBaseId];
  const prevLife = baseState?.life;
  if (!baseState || !prevLife || !Array.isArray(prevLife.missions)) {
    return pilot;
  }
  const remaining = prevLife.missions.filter((m) => m.id !== missionId);
  if (remaining.length === prevLife.missions.length) {
    return pilot;
  }
  const nextLife = { ...prevLife };
  if (remaining.length > 0) {
    nextLife.missions = remaining;
  } else {
    delete nextLife.missions;
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [ownerBaseId]: {
        ...baseState,
        life: nextLife,
      },
    },
  };
}

/**
 * Resolves a won `'mission'` battle: removes the mission once, applies its sector effect,
 * grants CR + WP rewards to the pilot, and appends one `worldNews` entry of kind `'mission'`.
 * No-op if `switches.missions` is OFF or no matching mission exists.
 */
export function applyMissionBattleWin(
  pilot: PilotAccount,
  sourceId: string | null | undefined,
  cfgInput?: Partial<BaseLifeConfig> | null,
  dayOverride?: number,
  gearCount?: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const cfg = sanitizeBaseLifeConfig(cfgInput);
  if (!cfg.switches.missions || !sourceId) {
    return pilot;
  }

  let ownerBaseId: string | null = null;
  let matched: BaseMission | null = null;
  for (const [baseId, bs] of Object.entries(pilot.baseStates ?? {})) {
    const found = bs?.life?.missions?.find((m) => m.id === sourceId);
    if (found) {
      ownerBaseId = baseId;
      matched = found;
      break;
    }
  }
  if (!ownerBaseId || !matched || matched.kind === 'trinh_sat') {
    return pilot;
  }

  const currentDay = getMissionCurrentDay(pilot, dayOverride);
  let nextPilot = removeMissionFromBase(pilot, ownerBaseId, matched.id);

  if (matched.kind === 'tuan_tra') {
    nextPilot = applySecurityJump(
      nextPilot,
      ownerBaseId,
      'patrolWin',
      cfg,
      gearCount
    );
  } else if (matched.kind === 'ho_tong' && matched.convoyId) {
    nextPilot = resolveConvoyAmbushResult(
      nextPilot,
      matched.convoyId,
      true,
      currentDay,
      adminConfig ?? { baseLife: cfg }
    ).pilot;
  } else if (matched.kind === 'ho_tong_gear' && matched.gearShipmentId) {
    nextPilot = resolveGearShipmentAmbushResult(
      nextPilot,
      matched.gearShipmentId,
      true,
      currentDay,
      adminConfig ?? { baseLife: cfg }
    ).pilot;
  } else if (matched.kind === 'ho_tong' && matched.targetId) {
    const targetId = matched.targetId;
    const targetBase = nextPilot.baseStates?.[targetId];
    if (targetBase?.life) {
      const nextSupply = round2(
        clamp(targetBase.life.supply + ESCORT_SUPPLY_BONUS, 0, 100)
      );
      nextPilot = {
        ...nextPilot,
        baseStates: {
          ...nextPilot.baseStates,
          [targetId]: {
            ...targetBase,
            life: {
              ...targetBase.life,
              supply: nextSupply,
            },
          },
        },
      };
      nextPilot = applySecurityJump(nextPilot, targetId, 'supplyDelivered', cfg);
    }
  } else if (matched.kind === 'chan_doan_dich' && matched.convoyId) {
    nextPilot = resolveConvoyInterceptWin(
      nextPilot,
      matched.convoyId,
      matched.id,
      currentDay,
      adminConfig ?? { baseLife: cfg }
    ).pilot;
  } else if (matched.kind === 'phan_cong' && matched.opId) {
    nextPilot = resolveCounterAttackMissionWin(
      nextPilot,
      matched.opId,
      currentDay,
      adminConfig ?? { baseLife: cfg }
    ).pilot;
  } else if (matched.kind === 'chong_pha_hoai' && matched.opId) {
    nextPilot = resolveCounterSabotageMissionWin(
      nextPilot,
      matched.opId,
      currentDay,
      cfg
    ).pilot;
  } else if (matched.kind === 'truy_quet' && matched.targetId) {
    const targetId = matched.targetId;
    const targetBase = nextPilot.baseStates?.[targetId];
    if (targetBase?.life && getSectorFaction(nextPilot, targetId) === 'hostile') {
      const nextReady = Math.max(0, targetBase.life.garrison.ready - 1);
      if (isSecurityV2Enabled(cfg)) {
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [targetId]: {
              ...targetBase,
              life: {
                ...targetBase.life,
                garrison: {
                  ...targetBase.life.garrison,
                  ready: nextReady,
                },
              },
            },
          },
        };
        nextPilot = recordSecurityEvent(nextPilot, targetId, { lost: 1 }, cfg);
      } else {
        const nextScore = round2(
          clamp(targetBase.life.score + PURSUIT_HOSTILE_SCORE_DELTA, 0, 100)
        );
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [targetId]: {
              ...targetBase,
              life: {
                ...targetBase.life,
                score: nextScore,
                garrison: {
                  ...targetBase.life.garrison,
                  ready: nextReady,
                },
              },
            },
          },
        };
      }
    }
  }

  nextPilot = {
    ...nextPilot,
    credits: nextPilot.credits + Math.max(0, Math.round(matched.rewardCredits)),
    warPoints:
      (nextPilot.warPoints ?? 0) + Math.max(0, Math.round(matched.rewardWp)),
  };

  nextPilot = appendMissionNews(
    nextPilot,
    {
      day: currentDay,
      kind: 'mission',
      sectorId: ownerBaseId,
      ...(matched.targetId ? { otherId: matched.targetId } : {}),
      params: {
        missionKind: matched.kind,
      },
    },
    cfg.newsSize
  );

  return nextPilot;
}

export type ScoutMissionFailReason = 'switch_off' | 'no_mission' | 'money';

export interface ScoutMissionResult {
  ok: boolean;
  reason?: ScoutMissionFailReason;
  pilot?: PilotAccount;
}

/**
 * Executes a non-combat `trinh_sat` mission from a base's fund:
 * deducts 500 CR from `sectorId` base fund, sets `life.intelUntil = day + 10`
 * on every neighbour base with `life`, removes the mission, grants CR + WP reward,
 * and appends one `worldNews` entry.
 */
export function scoutMissionAtBase(
  pilot: PilotAccount,
  sectorId: string,
  missionId: string,
  cfgInput?: Partial<BaseLifeConfig> | null,
  dayOverride?: number
): ScoutMissionResult {
  const cfg = sanitizeBaseLifeConfig(cfgInput);
  if (!cfg.switches.missions) {
    return { ok: false, reason: 'switch_off' };
  }

  const baseState = pilot.baseStates?.[sectorId];
  const life = baseState?.life;
  if (!baseState || !life || getSectorFaction(pilot, sectorId) !== 'allied') {
    return { ok: false, reason: 'no_mission' };
  }

  const currentDay = getMissionCurrentDay(pilot, dayOverride);
  const mission = (life.missions ?? []).find(
    (m) =>
      m.id === missionId &&
      m.kind === 'trinh_sat' &&
      m.expiresDay > currentDay
  );
  if (!mission) {
    return { ok: false, reason: 'no_mission' };
  }

  if ((life.fund ?? 0) < SCOUT_COST_CREDITS) {
    return { ok: false, reason: 'money' };
  }

  const remainingMissions = (life.missions ?? []).filter(
    (m) => m.id !== missionId
  );
  const updatedOwnLife = {
    ...life,
    fund: Math.round((life.fund ?? 0) - SCOUT_COST_CREDITS),
  };
  if (remainingMissions.length > 0) {
    updatedOwnLife.missions = remainingMissions;
  } else {
    delete updatedOwnLife.missions;
  }

  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
    [sectorId]: {
      ...baseState,
      life: updatedOwnLife,
    },
  };

  const intelUntil = currentDay + INTEL_DURATION_DAYS;
  for (const nid of neighbours(sectorId)) {
    const nBase = nextBaseStates[nid];
    if (!nBase?.life) continue;
    nextBaseStates[nid] = {
      ...nBase,
      life: {
        ...nBase.life,
        intelUntil,
      },
    };
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    credits: pilot.credits + Math.max(0, Math.round(mission.rewardCredits)),
    warPoints:
      (pilot.warPoints ?? 0) + Math.max(0, Math.round(mission.rewardWp)),
  };

  nextPilot = appendMissionNews(
    nextPilot,
    {
      day: currentDay,
      kind: 'mission',
      sectorId,
      params: {
        missionKind: 'trinh_sat',
      },
    },
    cfg.newsSize
  );

  return { ok: true, pilot: nextPilot };
}
