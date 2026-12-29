/**
 * CMDR-1f ITEM 4 & ITEM 5 — Fleet Detachments ("Biệt đội") & Leader Transfers ("Điều chuyển").
 *
 * Engine-only module:
 * - `createDetachment`: splits a temporary or permanent detachment from a parent fleet
 *   (same kind, leader required for another base, normal travel/battle/losses, escort min respected).
 * - `recallDetachment` / `mergeDetachmentIntoSource` / `tickDetachmentsForDay`:
 *   returns detachments on `returnDay` or recall and merges ready + damaged + rest timers + leader.
 * - `transferLeader`: moves a leader between fleets of the same kind into a free seat
 *   (captain transfer requires a replacement; cross-base transfer uses route days of that kind).
 */

import { getMapNodeById } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  Fleet,
  FleetCommandState,
  FleetFaction,
  FleetLeaderTransit,
  FleetLogEntry,
  FleetRank,
  FleetRole,
  PilotAccount,
  PilotAdmiralsState,
} from '../types/game';
import {
  createInitialPilotAdmiralsState,
  resolveAdmiralById,
  sanitizeAdmiralsConfig,
} from './admirals';
import {
  DEFAULT_FLEET_SPEED_MULT,
  appendFleetLog,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getCommanderPosition,
  getFleetCommandSeatCounts,
  getFleetSectorDisplayName,
  isCommanderFleet,
  isFleetLeaderInTransit,
  orderMove,
  reconcileFleetCommandSeats,
  registerDetachmentDailyTickHook,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetSpeedMultConfig,
  sanitizeFleetsConfig,
} from './fleets';
import { getSectorFaction } from './frontline';
import { computeRoute, computeShortestMapHops } from './travel';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function extractBaseAsciiAbbr(sectorId: string): string {
  const node = getMapNodeById(sectorId);
  const rawName = node?.name ?? sectorId;
  const ascii = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z]/g, '');
  const abbr = ascii.slice(0, 3);
  return abbr.length > 0 ? abbr : 'Bas';
}

export function formatDefaultDetachmentName(
  sourceFleetName: string,
  targetSectorId: string,
  gearCount: number,
  usedNames?: ReadonlySet<string>
): string {
  const abbr = extractBaseAsciiAbbr(targetSectorId);
  const base = `${sourceFleetName}-${abbr}${Math.max(0, Math.floor(gearCount))}`;
  if (!usedNames || !usedNames.has(base.toLowerCase())) {
    return base;
  }
  let suffix = 2;
  while (suffix < 10_000) {
    const candidate = `${base}-${suffix}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      return candidate;
    }
    suffix += 1;
  }
  return `${base}-${Date.now()}`;
}

function cloneAdmiralsState(pilot: PilotAccount): PilotAdmiralsState {
  if (!pilot.admirals) return createInitialPilotAdmiralsState();
  const legendary: PilotAdmiralsState['legendary'] = {};
  for (const [k, v] of Object.entries(pilot.admirals.legendary)) {
    legendary[k] = { fleetId: v.fleetId ?? null };
  }
  return {
    legendary,
    recruits: pilot.admirals.recruits.map((r) => ({ ...r })),
  };
}

function setAdmiralBinding(
  admState: PilotAdmiralsState,
  admiralId: string,
  fleetId: string | null
): void {
  if (admState.legendary[admiralId]) {
    admState.legendary[admiralId] = { fleetId };
  } else {
    const rec = admState.recruits.find((r) => r.id === admiralId);
    if (rec) rec.fleetId = fleetId;
  }
}

function resolveEffectiveFleetSector(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  const capitalId = getCapitalSectorIdForFaction(pilot, fleet.faction);
  if (fleet.status === 'escort') {
    return getCommanderPosition(pilot, adminConfig) ?? capitalId;
  }
  if (fleet.locationId && fleet.locationId.trim().length > 0) {
    return fleet.locationId;
  }
  return capitalId;
}

function ensureFleetCommandShape(
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): FleetCommandState {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const { viceSeats, officerSeats } = getFleetCommandSeatCounts(
    Math.max(0, Math.floor(fleet.pool.ready)) +
      (Array.isArray(fleet.pool.damagedUntil) ? fleet.pool.damagedUntil.length : 0),
    fleetsCfg.ranks
  );
  const prev = fleet.command;
  return {
    vices: Array.from({ length: viceSeats }, (_, i) => prev?.vices?.[i] ?? null),
    officers: Array.from(
      { length: officerSeats },
      (_, i) => prev?.officers?.[i] ?? null
    ),
    reserve: Array.isArray(prev?.reserve) ? [...prev.reserve] : [],
    ...(prev?.transit && prev.transit.length > 0
      ? { transit: prev.transit.map((t) => ({ ...t })) }
      : {}),
  };
}

function stripAdmiralFromFleetLocal(fleet: Fleet, admiralId: string): Fleet {
  let changed = false;
  let nextAdmiralId = fleet.admiralId;
  if (nextAdmiralId === admiralId) {
    nextAdmiralId = null;
    changed = true;
  }
  let nextCommand = fleet.command;
  if (nextCommand) {
    let cmdChanged = false;
    const nextVices = nextCommand.vices.map((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return null;
      }
      return id;
    });
    const nextOfficers = nextCommand.officers.map((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return null;
      }
      return id;
    });
    const nextReserve = nextCommand.reserve.filter((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return false;
      }
      return true;
    });
    const nextTransit = nextCommand.transit?.filter((t) => {
      if (t.admiralId === admiralId) {
        cmdChanged = true;
        return false;
      }
      return true;
    });
    if (cmdChanged) {
      changed = true;
      nextCommand = {
        vices: nextVices,
        officers: nextOfficers,
        reserve: nextReserve,
        ...(nextTransit && nextTransit.length > 0 ? { transit: nextTransit } : {}),
      };
    }
  }
  if (!changed) return fleet;
  return {
    ...fleet,
    admiralId: nextAdmiralId,
    ...(nextCommand !== undefined ? { command: nextCommand } : {}),
  };
}

// ---------------------------------------------------------------------------
// ITEM 4 — Detachments ("Biệt đội")
// ---------------------------------------------------------------------------

export interface DetachmentActionResult {
  ok: boolean;
  reason?:
    | 'not_found'
    | 'cannot_split_detachment'
    | 'source_busy'
    | 'invalid_amount'
    | 'insufficient_ready_gear'
    | 'escort_min_required'
    | 'target_not_owned'
    | 'leader_required'
    | 'captain_required'
    | 'leader_not_on_fleet'
    | 'leader_in_transit'
    | 'no_route'
    | 'not_detachment';
  pilot: PilotAccount;
  detachment?: Fleet;
  merged?: boolean;
  promotedToNormal?: boolean;
}

/**
 * CMDR-1f ITEM 4: Creates a detachment ("Biệt đội") from `sourceFleetId`.
 * - Same faction & kind as source, `detachedFrom: { fleetId, returnDay, leaderRank }`.
 * - Leader is REQUIRED when `targetSectorId` is another base (`reason: 'leader_required'`).
 * - Detachments do not count in max fleets, cannot split again, and respect escort minimum.
 */
export function createDetachment(
  pilot: PilotAccount,
  sourceFleetId: string,
  n: number,
  targetSectorId: string,
  role: FleetRole,
  days: number | null,
  leaderId: string | null | undefined,
  name?: string,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
    rng?: () => number;
    secretaryOverride?: import('../types/game').SecretaryLevelDef | null;
  }
): DetachmentActionResult {
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };
  const allyMatch = pilot.fleets.ally.find((f) => f.id === sourceFleetId);
  const enemyMatch = allyMatch
    ? undefined
    : pilot.fleets.enemy.find((f) => f.id === sourceFleetId);
  const sourceFleet = allyMatch ?? enemyMatch;
  if (!sourceFleet) return { ok: false, reason: 'not_found', pilot };
  const faction: FleetFaction = allyMatch ? 'ally' : 'enemy';

  if (sourceFleet.detachedFrom) {
    return { ok: false, reason: 'cannot_split_detachment', pilot };
  }
  if (
    sourceFleet.status === 'moving' ||
    sourceFleet.status === 'in_battle' ||
    sourceFleet.status === 'joining'
  ) {
    return { ok: false, reason: 'source_busy', pilot };
  }

  const count = Math.floor(n);
  if (!Number.isFinite(count) || count < 1) {
    return { ok: false, reason: 'invalid_amount', pilot };
  }
  if (count > Math.max(0, Math.floor(sourceFleet.pool.ready))) {
    return { ok: false, reason: 'insufficient_ready_gear', pilot };
  }

  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const admCfg = sanitizeAdmiralsConfig(opts?.adminConfig?.admirals);
  const safeDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const rng = opts?.rng ?? Math.random;

  // Escort fleet may send a detachment ONLY while escort minimum still holds
  if (isCommanderFleet(sourceFleet) && sourceFleet.status === 'escort') {
    const escortCount = getCommanderFleets(pilot.fleets.ally).filter(
      (f) =>
        !f.detachedFrom &&
        (f.status === 'escort' ||
          f.status === 'joining' ||
          (f.status === 'in_battle' && f.preBattleStatus === 'escort'))
    ).length;
    if (
      escortCount < cmdrCfg.escortMin ||
      (sourceFleet.pool.ready - count <= 0 && escortCount <= cmdrCfg.escortMin)
    ) {
      return { ok: false, reason: 'escort_min_required', pilot };
    }
  }

  const capitalId = getCapitalSectorIdForFaction(pilot, faction) ?? '';
  const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
  const startSectorId =
    resolveEffectiveFleetSector(pilot, sourceFleet, opts?.adminConfig) ?? capitalId;
  const cleanTarget =
    typeof targetSectorId === 'string' ? targetSectorId.trim() : '';
  if (!cleanTarget || getSectorFaction(pilot, cleanTarget) !== ownBaseFaction) {
    return { ok: false, reason: 'target_not_owned', pilot };
  }

  const isOtherBase = cleanTarget !== startSectorId;
  const cleanLeaderId =
    typeof leaderId === 'string' && leaderId.trim().length > 0
      ? leaderId.trim()
      : null;

  if (isOtherBase && !cleanLeaderId) {
    return { ok: false, reason: 'leader_required', pilot };
  }

  let leaderRank: FleetRank = 'officer';
  let originSeat: number | undefined;
  let nextSourceFleet: Fleet = {
    ...sourceFleet,
    pool: {
      ready: sourceFleet.pool.ready - count,
      damagedUntil: [...sourceFleet.pool.damagedUntil],
      restUntil: [...(sourceFleet.pool.restUntil ?? [])],
    },
    ...(sourceFleet.command
      ? {
          command: {
            vices: [...sourceFleet.command.vices],
            officers: [...sourceFleet.command.officers],
            reserve: [...sourceFleet.command.reserve],
            ...(sourceFleet.command.transit
              ? { transit: sourceFleet.command.transit.map((t) => ({ ...t })) }
              : {}),
          },
        }
      : {}),
  };

  if (cleanLeaderId) {
    if (sourceFleet.admiralId === cleanLeaderId) {
      return { ok: false, reason: 'captain_required', pilot };
    }
    if (isFleetLeaderInTransit(sourceFleet, cleanLeaderId, safeDay)) {
      return { ok: false, reason: 'leader_in_transit', pilot };
    }
    const viceIdx = nextSourceFleet.command?.vices.indexOf(cleanLeaderId) ?? -1;
    const officerIdx =
      viceIdx === -1
        ? nextSourceFleet.command?.officers.indexOf(cleanLeaderId) ?? -1
        : -1;
    const reserveIdx =
      viceIdx === -1 && officerIdx === -1
        ? nextSourceFleet.command?.reserve.indexOf(cleanLeaderId) ?? -1
        : -1;

    if (viceIdx >= 0 && nextSourceFleet.command) {
      leaderRank = 'vice';
      originSeat = viceIdx;
      nextSourceFleet.command.vices[viceIdx] = null;
    } else if (officerIdx >= 0 && nextSourceFleet.command) {
      leaderRank = 'officer';
      originSeat = officerIdx;
      nextSourceFleet.command.officers[officerIdx] = null;
    } else if (reserveIdx >= 0 && nextSourceFleet.command) {
      const resolved = resolveAdmiralById(pilot, cleanLeaderId, admCfg);
      leaderRank = resolved?.tier === 'legendary' ? 'vice' : 'officer';
      nextSourceFleet.command.reserve.splice(reserveIdx, 1);
    } else {
      return { ok: false, reason: 'leader_not_on_fleet', pilot };
    }
  }

  // Reconcile source fleet command seats after removing `count` ready GEAR
  if (nextSourceFleet.command) {
    nextSourceFleet = reconcileFleetCommandSeats(nextSourceFleet, fleetsCfg.ranks);
  }

  const usedNames = new Set(
    pilot.fleets[faction].map((f) => f.name.toLowerCase())
  );
  const detName =
    typeof name === 'string' && name.trim().length > 0
      ? name.trim()
      : formatDefaultDetachmentName(sourceFleet.name, cleanTarget, count, usedNames);

  const detId = `det_${sourceFleet.id}_${safeDay}_${Math.floor(rng() * 100_000)}`;
  const returnDay =
    days !== null && Number.isFinite(days) && Math.floor(days) > 0
      ? safeDay + Math.floor(days)
      : null;

  const detFleet: Fleet = {
    id: detId,
    name: detName,
    faction,
    ...(sourceFleet.kind ? { kind: sourceFleet.kind } : {}),
    maxGear: Math.max(count, sourceFleet.maxGear ?? 100),
    flagship: sourceFleet.flagship,
    role,
    status: startSectorId === capitalId ? 'capital' : 'at_base',
    locationId: startSectorId,
    pool: {
      ready: count,
      damagedUntil: [],
      restUntil: [],
    },
    missionPct: { ...sourceFleet.missionPct },
    autoOrders: false,
    admiralId: cleanLeaderId,
    detachedFrom: {
      fleetId: sourceFleet.id,
      returnDay,
      leaderRank,
      ...(originSeat !== undefined ? { originSeat } : {}),
    },
  };

  const admState = cloneAdmiralsState(pilot);
  if (cleanLeaderId) {
    setAdmiralBinding(admState, cleanLeaderId, detId);
  }

  const nextFactionList = [
    ...pilot.fleets[faction].map((f) =>
      f.id === sourceFleet.id ? nextSourceFleet : f
    ),
    detFleet,
  ];

  let workingPilot: PilotAccount = {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      [faction]: nextFactionList,
    },
    admirals: admState,
  };

  // Dispatch via normal fleet travel if targeting another base
  if (isOtherBase) {
    const effectiveAdmin: Partial<AdminConfig> = {
      ...(opts?.adminConfig ?? {}),
      fleets: fleetsCfg,
    };
    const route = computeRoute(
      workingPilot,
      faction,
      startSectorId,
      cleanTarget,
      detFleet,
      effectiveAdmin
    );
    if (!route) {
      return { ok: false, reason: 'no_route', pilot };
    }
    const moveRes = orderMove(
      workingPilot,
      detId,
      cleanTarget,
      role,
      safeDay,
      fleetsCfg,
      {
        adminConfig: effectiveAdmin,
        ...(opts?.secretaryOverride !== undefined
          ? { secretaryOverride: opts.secretaryOverride }
          : {}),
      }
    );
    if (!moveRes.ok) {
      return { ok: false, reason: 'no_route', pilot };
    }
    workingPilot = moveRes.pilot;
  }

  const targetVi = getFleetSectorDisplayName(cleanTarget, 'vi');
  const targetEn = getFleetSectorDisplayName(cleanTarget, 'en');
  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction,
    fleetId: detId,
    kind: 'order_cmd',
    params: {
      detachmentId: detId,
      detachmentName: detName,
      sourceFleetId: sourceFleet.id,
      sourceFleetName: sourceFleet.name,
      targetSectorId: cleanTarget,
      gear: count,
      ...(returnDay !== null ? { returnDay } : {}),
    },
    textVi: `Tách biệt đội ${detName} (${count} GEAR) từ ${sourceFleet.name} tới ${targetVi}`,
    textEn: `Detached ${detName} (${count} GEAR) from ${sourceFleet.name} to ${targetEn}`,
  };
  workingPilot = {
    ...workingPilot,
    fleetLog: appendFleetLog(
      workingPilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  const finalDet =
    workingPilot.fleets?.[faction].find((f) => f.id === detId) ?? detFleet;
  return {
    ok: true,
    pilot: workingPilot,
    detachment: finalDet,
  };
}

/**
 * Merges a detachment back into its source fleet (ready + damaged + rest timers + leader).
 * If the source fleet no longer exists, promotes the detachment into a normal fleet.
 */
export function mergeDetachmentIntoSource(
  pilot: PilotAccount,
  detachmentId: string,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null
): DetachmentActionResult {
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };
  const allyMatch = pilot.fleets.ally.find((f) => f.id === detachmentId);
  const enemyMatch = allyMatch
    ? undefined
    : pilot.fleets.enemy.find((f) => f.id === detachmentId);
  const det = allyMatch ?? enemyMatch;
  if (!det) return { ok: false, reason: 'not_found', pilot };
  if (!det.detachedFrom) return { ok: false, reason: 'not_detachment', pilot };

  const faction: FleetFaction = allyMatch ? 'ally' : 'enemy';
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const safeDay = Math.max(
    0,
    Math.floor(currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const source = pilot.fleets[faction].find(
    (f) => f.id === det.detachedFrom!.fleetId
  );

  // Source gone -> detachment becomes a normal fleet
  if (!source) {
    const promoted: Fleet = { ...det };
    delete promoted.detachedFrom;
    const nextList = pilot.fleets[faction].map((f) =>
      f.id === det.id ? promoted : f
    );
    return {
      ok: true,
      promotedToNormal: true,
      detachment: promoted,
      pilot: {
        ...pilot,
        fleets: {
          ...pilot.fleets,
          [faction]: nextList,
        },
      },
    };
  }

  // Merge ready, damagedUntil, and restUntil timers into source fleet
  let mergedSource: Fleet = {
    ...source,
    pool: {
      ready: Math.max(0, Math.floor(source.pool.ready)) + Math.max(0, Math.floor(det.pool.ready)),
      damagedUntil: [...source.pool.damagedUntil, ...det.pool.damagedUntil],
      restUntil: [
        ...(source.pool.restUntil ?? []),
        ...(det.pool.restUntil ?? []),
      ],
    },
  };

  // Reconcile seats with restored GEAR count before returning the leader
  if (mergedSource.command) {
    mergedSource = reconcileFleetCommandSeats(mergedSource, fleetsCfg.ranks);
  }

  const admState = cloneAdmiralsState(pilot);
  const returningLeaderId = det.admiralId;
  if (returningLeaderId) {
    const cmd = ensureFleetCommandShape(mergedSource, adminConfig);
    const { leaderRank, originSeat } = det.detachedFrom;
    let placed = false;

    if (leaderRank === 'vice' && cmd.vices.length > 0) {
      if (
        originSeat !== undefined &&
        originSeat >= 0 &&
        originSeat < cmd.vices.length &&
        cmd.vices[originSeat] === null
      ) {
        cmd.vices[originSeat] = returningLeaderId;
        placed = true;
      } else {
        const freeIdx = cmd.vices.findIndex((s) => s === null);
        if (freeIdx >= 0) {
          cmd.vices[freeIdx] = returningLeaderId;
          placed = true;
        }
      }
    } else if (leaderRank === 'officer' && cmd.officers.length > 0) {
      if (
        originSeat !== undefined &&
        originSeat >= 0 &&
        originSeat < cmd.officers.length &&
        cmd.officers[originSeat] === null
      ) {
        cmd.officers[originSeat] = returningLeaderId;
        placed = true;
      } else {
        const freeIdx = cmd.officers.findIndex((s) => s === null);
        if (freeIdx >= 0) {
          cmd.officers[freeIdx] = returningLeaderId;
          placed = true;
        }
      }
    }

    if (!placed && !cmd.reserve.includes(returningLeaderId)) {
      cmd.reserve.push(returningLeaderId);
    }

    mergedSource = { ...mergedSource, command: cmd };
    setAdmiralBinding(admState, returningLeaderId, mergedSource.id);
  }

  const nextList = pilot.fleets[faction]
    .filter((f) => f.id !== det.id)
    .map((f) => (f.id === mergedSource.id ? mergedSource : f));

  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction,
    fleetId: mergedSource.id,
    kind: 'order_auto',
    params: {
      detachmentId: det.id,
      detachmentName: det.name,
      sourceFleetId: mergedSource.id,
      sourceFleetName: mergedSource.name,
      mergedReady: det.pool.ready,
      mergedDamaged: det.pool.damagedUntil.length,
    },
    textVi: `Biệt đội ${det.name} đã hợp nhất trở lại ${mergedSource.name}`,
    textEn: `Detachment ${det.name} merged back into ${mergedSource.name}`,
  };

  return {
    ok: true,
    merged: true,
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        [faction]: nextList,
      },
      admirals: admState,
      fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
    },
  };
}

function resolveDetachmentReturnDestination(
  pilot: PilotAccount,
  faction: FleetFaction,
  source: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
  const capitalId = getCapitalSectorIdForFaction(pilot, faction);
  if (source.status === 'escort') {
    const cmdrPos = getCommanderPosition(pilot, adminConfig);
    if (cmdrPos && getSectorFaction(pilot, cmdrPos) === ownBaseFaction) {
      return cmdrPos;
    }
    return capitalId;
  }
  if (
    (source.status === 'at_base' || source.status === 'capital') &&
    source.locationId &&
    getSectorFaction(pilot, source.locationId) === ownBaseFaction
  ) {
    return source.locationId;
  }
  if (
    source.status === 'moving' &&
    source.targetId &&
    getSectorFaction(pilot, source.targetId) === ownBaseFaction
  ) {
    return source.targetId;
  }
  return capitalId;
}

/**
 * CMDR-1f ITEM 4: Recalls a detachment back to its source fleet (source's base,
 * commander position when source is in escort, else capital) and merges upon arrival.
 * If the source fleet no longer exists, the detachment becomes a normal fleet.
 */
export function recallDetachment(
  pilot: PilotAccount,
  detachmentId: string,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null
): DetachmentActionResult {
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };
  const allyMatch = pilot.fleets.ally.find((f) => f.id === detachmentId);
  const enemyMatch = allyMatch
    ? undefined
    : pilot.fleets.enemy.find((f) => f.id === detachmentId);
  const det = allyMatch ?? enemyMatch;
  if (!det) return { ok: false, reason: 'not_found', pilot };
  if (!det.detachedFrom) return { ok: false, reason: 'not_detachment', pilot };

  const faction: FleetFaction = allyMatch ? 'ally' : 'enemy';
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const safeDay = Math.max(
    0,
    Math.floor(currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const source = pilot.fleets[faction].find(
    (f) => f.id === det.detachedFrom!.fleetId
  );

  // Source gone -> becomes a normal fleet
  if (!source) {
    return mergeDetachmentIntoSource(pilot, detachmentId, safeDay, adminConfig);
  }

  const capitalId = getCapitalSectorIdForFaction(pilot, faction);
  const dest = resolveDetachmentReturnDestination(pilot, faction, source, adminConfig);
  if (!dest) {
    return mergeDetachmentIntoSource(pilot, detachmentId, safeDay, adminConfig);
  }

  // Already at source's base (and not mid-flight) -> merge immediately
  if (det.locationId === dest && det.status !== 'moving') {
    return mergeDetachmentIntoSource(pilot, detachmentId, safeDay, adminConfig);
  }

  const effectiveAdmin: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  let targetDest = dest;
  let route = computeRoute(pilot, faction, det.locationId, targetDest, det, effectiveAdmin);
  if (!route && capitalId && capitalId !== targetDest) {
    targetDest = capitalId;
    route = computeRoute(pilot, faction, det.locationId, targetDest, det, effectiveAdmin);
  }

  if (!route) {
    // No route available right now: mark returning so daily tick retries or merges when reachable
    const markedDet: Fleet = {
      ...det,
      detachedFrom: { ...det.detachedFrom, returning: true },
    };
    return {
      ok: false,
      reason: 'no_route',
      detachment: markedDet,
      pilot: {
        ...pilot,
        fleets: {
          ...pilot.fleets,
          [faction]: pilot.fleets[faction].map((f) =>
            f.id === det.id ? markedDet : f
          ),
        },
      },
    };
  }

  if (route.legs.length === 0) {
    return mergeDetachmentIntoSource(pilot, detachmentId, safeDay, adminConfig);
  }

  const returningDet: Fleet = {
    ...det,
    role: 'reserve',
    status: 'moving',
    targetId: targetDest,
    etaDay: safeDay + route.totalDays,
    route: route.legs,
    currentLegIndex: 0,
    legStartDay: safeDay,
    moveStartDay: safeDay,
    orderedBy: 'commander',
    recallHomeAfterLeg: undefined,
    detachedFrom: {
      ...det.detachedFrom,
      returning: true,
    },
  };

  return {
    ok: true,
    detachment: returningDet,
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        [faction]: pilot.fleets[faction].map((f) =>
          f.id === det.id ? returningDet : f
        ),
      },
    },
  };
}

/**
 * Daily tick hook for detachments (registered into `fleets.ts` `tickFleetsForDayWithEvents`):
 * 1. Arrived returning detachments merge back into their source fleet (or become normal if source is gone).
 * 2. Detachments whose `returnDay !== null && currentDay >= returnDay` automatically start returning.
 */
export function tickDetachmentsForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  if (!pilot.fleets) return pilot;
  const safeDay = Math.max(0, Math.floor(currentDay));
  let curPilot = pilot;

  for (const faction of ['ally', 'enemy'] as const) {
    const detIds = (curPilot.fleets?.[faction] ?? [])
      .filter((f) => Boolean(f.detachedFrom))
      .map((f) => f.id);

    for (const detId of detIds) {
      const det = curPilot.fleets?.[faction].find((f) => f.id === detId);
      if (!det || !det.detachedFrom) continue;
      if (det.status === 'in_battle' || det.status === 'moving') continue;

      const source = curPilot.fleets?.[faction].find(
        (f) => f.id === det.detachedFrom!.fleetId
      );

      // Source gone -> promote immediately
      if (!source) {
        const promo = mergeDetachmentIntoSource(curPilot, detId, safeDay, adminConfig);
        curPilot = promo.pilot;
        continue;
      }

      if (det.detachedFrom.returning) {
        const dest = resolveDetachmentReturnDestination(
          curPilot,
          faction,
          source,
          adminConfig
        );
        const capitalId = getCapitalSectorIdForFaction(curPilot, faction);
        if (!dest || det.locationId === dest || det.locationId === capitalId) {
          const merged = mergeDetachmentIntoSource(curPilot, detId, safeDay, adminConfig);
          curPilot = merged.pilot;
        } else {
          const reroute = recallDetachment(curPilot, detId, safeDay, adminConfig);
          curPilot = reroute.pilot;
        }
        continue;
      }

      if (
        det.detachedFrom.returnDay !== null &&
        safeDay >= det.detachedFrom.returnDay
      ) {
        const rec = recallDetachment(curPilot, detId, safeDay, adminConfig);
        curPilot = rec.pilot;
      }
    }
  }

  return curPilot;
}

// Register daily detachment hook into `fleets.ts`
registerDetachmentDailyTickHook(tickDetachmentsForDay);

// ---------------------------------------------------------------------------
// ITEM 5 — Leader transfer (`transferLeader`)
// ---------------------------------------------------------------------------

export interface TransferLeaderResult {
  ok: boolean;
  reason?:
    | 'disabled'
    | 'not_found'
    | 'wrong_faction'
    | 'wrong_kind'
    | 'recruit_only'
    | 'no_free_seat'
    | 'replacement_required'
    | 'invalid_replacement';
  pilot: PilotAccount;
  travelDays?: number;
  arriveDay?: number;
  inTransit?: boolean;
}

/**
 * CMDR-1f ITEM 5: Transfers a leader (`admiralId`) to `toFleetId` as `rank`.
 * - Same fleet kind only (CMDR <-> CMDR, national <-> national; CMDR -> VSS refused).
 * - Free seat only on the destination fleet.
 * - Moving a current captain requires `replacementCaptainId` in the same call.
 * - Different bases -> leader travels by route days of that fleet kind ("đang điều chuyển", no buff meanwhile).
 */
export function transferLeader(
  pilot: PilotAccount,
  admiralId: string,
  toFleetId: string,
  rank: FleetRank,
  replacementCaptainId?: string | null,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
  }
): TransferLeaderResult {
  const admCfg = sanitizeAdmiralsConfig(opts?.adminConfig?.admirals);
  if (!admCfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };

  const allyTarget = pilot.fleets.ally.find((f) => f.id === toFleetId);
  const enemyTarget = allyTarget
    ? undefined
    : pilot.fleets.enemy.find((f) => f.id === toFleetId);
  const toFleet = allyTarget ?? enemyTarget;
  if (!toFleet) return { ok: false, reason: 'not_found', pilot };
  const faction: FleetFaction = allyTarget ? 'ally' : 'enemy';

  const admState = cloneAdmiralsState(pilot);
  const resolved = resolveAdmiralById({ admirals: admState }, admiralId, admCfg);
  if (!resolved) return { ok: false, reason: 'not_found', pilot };
  if (resolved.faction !== faction) {
    return { ok: false, reason: 'wrong_faction', pilot };
  }
  if (rank === 'officer' && resolved.tier === 'legendary') {
    return { ok: false, reason: 'recruit_only', pilot };
  }

  // Locate current fleet holding `admiralId` (if any)
  let fromFleet: Fleet | undefined;
  let isCurrentCaptain = false;
  for (const f of pilot.fleets[faction]) {
    if (f.admiralId === admiralId) {
      fromFleet = f;
      isCurrentCaptain = true;
      break;
    }
    if (
      f.command?.vices.includes(admiralId) ||
      f.command?.officers.includes(admiralId) ||
      f.command?.reserve.includes(admiralId)
    ) {
      fromFleet = f;
      break;
    }
  }

  // Same kind only (CMDR -> VSS or VSS -> CMDR refused)
  if (fromFleet && isCommanderFleet(fromFleet) !== isCommanderFleet(toFleet)) {
    return { ok: false, reason: 'wrong_kind', pilot };
  }

  // Moving a captain requires a valid replacement in the same call
  let cleanReplacementId: string | null = null;
  if (fromFleet && isCurrentCaptain) {
    const candidate =
      typeof replacementCaptainId === 'string' && replacementCaptainId.trim().length > 0
        ? replacementCaptainId.trim()
        : null;
    if (!candidate || candidate === admiralId) {
      return { ok: false, reason: 'replacement_required', pilot };
    }
    const replResolved = resolveAdmiralById({ admirals: admState }, candidate, admCfg);
    if (!replResolved || replResolved.faction !== faction) {
      return { ok: false, reason: 'invalid_replacement', pilot };
    }
    // Check replacement isn't captain of another fleet or from wrong fleet kind
    const replHost = pilot.fleets[faction].find(
      (f) =>
        f.admiralId === candidate ||
        f.command?.vices.includes(candidate) ||
        f.command?.officers.includes(candidate) ||
        f.command?.reserve.includes(candidate)
    );
    if (replHost) {
      if (isCommanderFleet(replHost) !== isCommanderFleet(fromFleet)) {
        return { ok: false, reason: 'wrong_kind', pilot };
      }
      if (replHost.admiralId === candidate && replHost.id !== fromFleet.id) {
        return { ok: false, reason: 'invalid_replacement', pilot };
      }
    }
    cleanReplacementId = candidate;
  }

  // Free seat check on `toFleet`
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const toCmd = ensureFleetCommandShape(toFleet, opts?.adminConfig);
  let targetSeat = 0;
  if (rank === 'captain') {
    if (toFleet.admiralId && toFleet.admiralId !== admiralId) {
      return { ok: false, reason: 'no_free_seat', pilot };
    }
  } else if (rank === 'vice') {
    const freeIdx = toCmd.vices.findIndex((s) => s === null);
    if (freeIdx === -1) {
      return { ok: false, reason: 'no_free_seat', pilot };
    }
    targetSeat = freeIdx;
  } else {
    const freeIdx = toCmd.officers.findIndex((s) => s === null);
    if (freeIdx === -1) {
      return { ok: false, reason: 'no_free_seat', pilot };
    }
    targetSeat = freeIdx;
  }

  // Compute transit days if moving between different bases
  const safeDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const fromSectorId = fromFleet
    ? resolveEffectiveFleetSector(pilot, fromFleet, opts?.adminConfig)
    : null;
  const toSectorId = resolveEffectiveFleetSector(pilot, toFleet, opts?.adminConfig);

  let travelDays = 0;
  if (fromSectorId && toSectorId && fromSectorId !== toSectorId) {
    const effectiveAdmin: Partial<AdminConfig> = {
      ...(opts?.adminConfig ?? {}),
      fleets: fleetsCfg,
    };
    const route = computeRoute(
      pilot,
      faction,
      fromSectorId,
      toSectorId,
      {
        faction,
        kind: toFleet.kind,
        flagship: toFleet.flagship,
      },
      effectiveAdmin
    );
    if (route && route.totalDays > 0) {
      travelDays = route.totalDays;
    } else {
      const hops = Math.max(1, computeShortestMapHops(fromSectorId, toSectorId) ?? 1);
      const speedCfg = sanitizeFleetSpeedMultConfig(fleetsCfg.speedMult);
      const speedMult = isCommanderFleet(toFleet)
        ? speedCfg.commander || DEFAULT_FLEET_SPEED_MULT.commander
        : speedCfg.national || DEFAULT_FLEET_SPEED_MULT.national;
      travelDays = Math.max(
        1,
        Math.ceil((hops * Math.max(1, fleetsCfg.travelDaysPerHop)) / Math.max(1, speedMult))
      );
    }
  }

  const arriveDay = travelDays > 0 ? safeDay + travelDays : undefined;

  // Apply transfer cleanly across all fleets of `faction`
  const nextFactionList = pilot.fleets[faction].map((f) => {
    let cur = stripAdmiralFromFleetLocal(f, admiralId);
    if (cleanReplacementId) {
      cur = stripAdmiralFromFleetLocal(cur, cleanReplacementId);
    }
    if (fromFleet && cur.id === fromFleet.id && cleanReplacementId) {
      cur = { ...cur, admiralId: cleanReplacementId };
    }
    if (cur.id === toFleet.id) {
      const cmd = ensureFleetCommandShape(cur, opts?.adminConfig);
      if (rank === 'captain') {
        cur = { ...cur, admiralId };
      } else if (rank === 'vice') {
        cmd.vices[targetSeat] = admiralId;
      } else {
        cmd.officers[targetSeat] = admiralId;
      }
      if (arriveDay !== undefined) {
        const prevTransit = (cmd.transit ?? []).filter(
          (t) => t.admiralId !== admiralId
        );
        const entry: FleetLeaderTransit = {
          admiralId,
          arriveDay,
          ...(fromSectorId ? { fromSectorId } : {}),
          ...(toSectorId ? { toSectorId } : {}),
        };
        cmd.transit = [...prevTransit, entry];
        cur = { ...cur, command: cmd };
      } else if (rank !== 'captain' || cur.command) {
        cur = { ...cur, command: cmd };
      }
    }
    return cur;
  });

  setAdmiralBinding(admState, admiralId, toFleet.id);
  if (fromFleet && cleanReplacementId) {
    setAdmiralBinding(admState, cleanReplacementId, fromFleet.id);
  }

  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction,
    fleetId: toFleet.id,
    kind: 'order_cmd',
    params: {
      admiralId,
      toFleetId: toFleet.id,
      toFleetName: toFleet.name,
      rank,
      ...(arriveDay !== undefined ? { arriveDay, travelDays } : {}),
    },
    textVi:
      arriveDay !== undefined
        ? `${resolved.name} đang điều chuyển sang ${toFleet.name} (${travelDays} ngày, đến ngày ${arriveDay})`
        : `${resolved.name} nhận nhiệm vụ tại ${toFleet.name}`,
    textEn:
      arriveDay !== undefined
        ? `${resolved.name} transferring to ${toFleet.name} (${travelDays}d, arrives day ${arriveDay})`
        : `${resolved.name} assigned to ${toFleet.name}`,
  };

  return {
    ok: true,
    travelDays,
    ...(arriveDay !== undefined ? { arriveDay, inTransit: true } : { inTransit: false }),
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        [faction]: nextFactionList,
      },
      admirals: admState,
      fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
    },
  };
}
