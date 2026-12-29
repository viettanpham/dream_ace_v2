import type {
  AdminConfig,
  AutoMissionKind,
  BaseMissionKind,
  Fleet,
  FleetSelfFightConfig,
  FleetSelfFightMode,
  FleetSelfFightStats,
  FleetSmartReasonKey,
  PilotAccount,
} from '../types/game';
import {
  cancelAutoRunForJoin,
  sanitizeAutoMissionsConfig,
  startAutoMissionRun,
  type AutoMissionRef,
} from './autoMissions';
import {
  dispatchCommanderFleets,
  getCommanderUpkeepView,
} from './commanderFleets';
import {
  fleetTotalGear,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getCommanderPosition,
  getFleetGearCap,
  isCommanderFleet,
  isFleetWaitingInGatheringTaskForce,
  sanitizeCommanderFleetsConfig,
  sanitizeCommanderSelfFightConfig,
  sanitizeFleetsConfig,
  sanitizeFleetSelfFightConfig,
} from './fleets';
import { getSectorFaction } from './frontline';

export function getEffectiveFleetSelfFight(fleet: Fleet): FleetSelfFightConfig {
  if (!fleet.selfFight) {
    return { mode: 'smart' };
  }
  return sanitizeFleetSelfFightConfig(fleet.selfFight) ?? { mode: 'smart' };
}

export type FleetSelfFightRestReason =
  | 'off'
  | 'admin_off'
  | 'moving_busy'
  | 'low_ready'
  | 'base_not_allied'
  | 'nothing_to_fight';

export interface FleetSelfFightCurrentRunView {
  id: string;
  sectorId: string;
  kind: AutoMissionKind;
  missionKind?: BaseMissionKind;
  round: number;
  rounds: number;
  hoursLeft: number;
}

export interface FleetSelfFightView {
  config: FleetSelfFightConfig;
  mode: FleetSelfFightMode;
  target: string | null;
  reason: string | null;
  reasonEn: string | null;
  reasonKey: FleetSmartReasonKey | null;
  currentRun: FleetSelfFightCurrentRunView | null;
  restReason: FleetSelfFightRestReason | null;
  readyPct: number;
  minReadyPct: number;
  standingSectorId: string | null;
  monthStats: FleetSelfFightStats;
  upkeep: number;
  profit: number;
}

/**
 * CMDR-SELF-2 STEP 0: Pure read-only view for commander fleet self-fight UI.
 * Computes current run + hours left, rest reason, current-month stats (else zeros),
 * wallet upkeep share split by total GEAR, and profit (month CR - upkeep).
 */
export function getFleetSelfFightView(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): FleetSelfFightView {
  const config = getEffectiveFleetSelfFight(fleet);
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const selfCfg = sanitizeCommanderSelfFightConfig(cmdrCfg.selfFight);
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);

  const cap = Math.max(1, getFleetGearCap(fleet, fleetsCfg));
  const ready = Math.max(0, Math.floor(fleet.pool.ready));
  const readyPct = Math.floor((ready * 100) / cap);
  const minReadyPct = selfCfg.minReadyPct;
  const standingSectorId = getCommanderFleetStandingSector(
    pilot,
    fleet,
    adminConfig
  );

  // Current active self-fight run
  const activeRun = (pilot.autoRuns ?? []).find(
    (r) => r.selfFleetId === fleet.id && r.round < r.rounds
  );
  const currentRun: FleetSelfFightCurrentRunView | null = activeRun
    ? {
        id: activeRun.id,
        sectorId: activeRun.sectorId,
        kind: activeRun.kind,
        ...(activeRun.missionKind ? { missionKind: activeRun.missionKind } : {}),
        round: activeRun.round,
        rounds: activeRun.rounds,
        hoursLeft: Math.max(
          0,
          Math.ceil((activeRun.rounds - activeRun.round) * activeRun.hoursPerRound)
        ),
      }
    : null;

  // Rest reason (only when not currently running a self-fight run)
  let restReason: FleetSelfFightRestReason | null = null;
  if (!currentRun) {
    if (config.off) {
      restReason = 'off';
    } else if (
      !fleetsCfg.switchOn ||
      !cmdrCfg.switchOn ||
      !selfCfg.enabled ||
      !autoCfg.switchOn
    ) {
      restReason = 'admin_off';
    } else if (!isCommanderFleetIdleForSelfFight(pilot, fleet)) {
      restReason = 'moving_busy';
    } else if (
      config.mode === 'base' &&
      (!config.sectorId ||
        getSectorFaction(pilot, config.sectorId) !== 'allied')
    ) {
      restReason = 'base_not_allied';
    } else if (
      config.mode === 'commander' &&
      (() => {
        const cmdrPos = getCommanderPosition(pilot, adminConfig);
        return !cmdrPos || getSectorFaction(pilot, cmdrPos) !== 'allied';
      })()
    ) {
      restReason = 'base_not_allied';
    } else if (
      config.mode === 'here' &&
      (!standingSectorId ||
        getSectorFaction(pilot, standingSectorId) !== 'allied')
    ) {
      restReason = 'base_not_allied';
    } else if (ready <= 0 || (ready * 100) / cap < minReadyPct) {
      restReason = 'low_ready';
    } else {
      restReason = 'nothing_to_fight';
    }
  }

  // Month stats (only if matching current pilot.campaignMonth, else zeros)
  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const rawStats = fleet.selfStats;
  const monthStats: FleetSelfFightStats =
    rawStats && rawStats.month === currentMonth
      ? {
          month: currentMonth,
          cr: Math.max(0, Math.round(rawStats.cr)),
          wp: Math.max(0, Math.round(rawStats.wp)),
          exp: Math.max(0, Math.round(rawStats.exp)),
          battles: Math.max(0, Math.floor(rawStats.battles)),
        }
      : {
          month: currentMonth,
          cr: 0,
          wp: 0,
          exp: 0,
          battles: 0,
        };

  // Upkeep: commander wallet part split by this fleet total GEAR / all commander fleets total GEAR
  const upkeepView = getCommanderUpkeepView(pilot, adminConfig);
  const allCmdrFleets = getCommanderFleets(pilot.fleets?.ally);
  const allTotalGear = allCmdrFleets.reduce(
    (sum, f) => sum + fleetTotalGear(f),
    0
  );
  const thisTotalGear = fleetTotalGear(fleet);
  const upkeep =
    allTotalGear > 0 && thisTotalGear > 0
      ? Math.round((upkeepView.walletPart * thisTotalGear) / allTotalGear)
      : 0;

  const profit = monthStats.cr - upkeep;

  const mode = config.mode;
  let target: string | null = null;
  if (mode === 'smart') {
    target =
      fleet.smartAuto?.targetSectorId ??
      (fleet.status === 'moving' ? fleet.targetId ?? null : standingSectorId);
  } else if (mode === 'base') {
    target = config.sectorId ?? null;
  } else if (mode === 'commander') {
    target = getCommanderPosition(pilot, adminConfig) || null;
  } else {
    target = standingSectorId;
  }

  const reason =
    mode === 'smart' ? fleet.smartAuto?.reasonVi ?? null : null;
  const reasonEn =
    mode === 'smart' ? fleet.smartAuto?.reasonEn ?? null : null;
  const reasonKey =
    mode === 'smart' ? fleet.smartAuto?.reasonKey ?? null : null;

  return {
    config,
    mode,
    target,
    reason,
    reasonEn,
    reasonKey,
    currentRun,
    restReason,
    readyPct,
    minReadyPct,
    standingSectorId,
    monthStats,
    upkeep,
    profit,
  };
}

/**
 * Returns the allied/world sector where a non-moving commander fleet currently stands:
 * - `escort`: commander position
 * - `capital`: allied capital
 * - `at_base`: `fleet.locationId`
 * Returns `null` if moving, joining, or in battle.
 */
export function getCommanderFleetStandingSector(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  if (fleet.status === 'escort') {
    const pos = getCommanderPosition(pilot, adminConfig);
    return pos || null;
  }
  if (fleet.status === 'capital') {
    const capId = getCapitalSectorIdForFaction(pilot, 'ally');
    return capId || fleet.locationId || null;
  }
  if (fleet.status === 'at_base') {
    return fleet.locationId || null;
  }
  return null;
}

export function isCommanderFleetIdleForSelfFight(
  pilot: PilotAccount,
  fleet: Fleet
): boolean {
  if (!isCommanderFleet(fleet)) return false;
  if (
    fleet.status !== 'escort' &&
    fleet.status !== 'capital' &&
    fleet.status !== 'at_base'
  ) {
    return false;
  }
  if (fleet.pendingOrder) return false;
  if (isFleetWaitingInGatheringTaskForce(pilot, fleet)) return false;
  if (fleet.currentOrder?.kind === 'openRoad' || fleet.blockedBy) return false;
  const hasRunningSelf = (pilot.autoRuns ?? []).some(
    (r) => r.selfFleetId === fleet.id && r.round < r.rounds
  );
  if (hasRunningSelf) return false;
  return true;
}

/**
 * CMDR-SELF-1 ITEM 1: Updates `fleet.selfFight` on a commander fleet.
 * When ON and `mode === 'base'` or `'commander'` (non-escort) and the fleet is idle
 * elsewhere, orders the move immediately via `dispatchCommanderFleets`.
 */
export function setFleetSelfFight(
  pilot: PilotAccount,
  fleetId: string,
  value: FleetSelfFightConfig,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  if (!pilot.fleets || !fleetId) return pilot;
  const existing = pilot.fleets.ally.find(
    (f) => f.id === fleetId && isCommanderFleet(f)
  );
  if (!existing) return pilot;

  const clean = sanitizeFleetSelfFightConfig(value) ?? { mode: 'smart' };
  const nextAlly = pilot.fleets.ally.map((f) =>
    f.id === fleetId
      ? {
          ...f,
          selfFight: clean,
          ...(clean.mode !== 'smart' || clean.off ? { smartAuto: undefined } : {}),
        }
      : f
  );
  let nextPilot: PilotAccount = {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
    },
  };

  if (clean.off) return nextPilot;

  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const selfCfg = sanitizeCommanderSelfFightConfig(cmdrCfg.selfFight);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !selfCfg.enabled) {
    return nextPilot;
  }

  const updatedFleet = nextPilot.fleets?.ally.find((f) => f.id === fleetId);
  if (!updatedFleet || !isCommanderFleetIdleForSelfFight(nextPilot, updatedFleet)) {
    return nextPilot;
  }

  const safeDay = Math.max(
    0,
    Math.floor(currentDay ?? nextPilot.worldClock?.worldDay ?? 0)
  );
  const standing = getCommanderFleetStandingSector(
    nextPilot,
    updatedFleet,
    adminConfig
  );

  let moveTarget: string | null = null;
  if (clean.mode === 'base') {
    if (
      clean.sectorId &&
      getSectorFaction(nextPilot, clean.sectorId) === 'allied'
    ) {
      moveTarget = clean.sectorId;
    }
  } else if (clean.mode === 'commander' && updatedFleet.status !== 'escort') {
    const cmdrPos = getCommanderPosition(nextPilot, adminConfig);
    if (cmdrPos && getSectorFaction(nextPilot, cmdrPos) === 'allied') {
      moveTarget = cmdrPos;
    }
  }

  if (moveTarget && standing !== moveTarget) {
    const dispatched = dispatchCommanderFleets(
      nextPilot,
      [fleetId],
      moveTarget,
      'patrol',
      safeDay,
      adminConfig
    );
    nextPilot = dispatched.pilot;
  }

  return nextPilot;
}

export interface CommanderSelfFightTickResult {
  pilot: PilotAccount;
  changed: boolean;
  startedRunIds: string[];
}

/**
 * CMDR-SELF-1 ITEM 2: Daily self-fight pass for every idle ally commander fleet.
 * Priority at its allied base: pirate incident -> base mission (not trinh_sat) -> patrol
 * (at most once per `autoPatrolEveryDays` per fleet). Uses THIS fleet's GEAR only.
 * Never attacks enemy bases.
 */
export function runCommanderSelfFightForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  worldDayFloatOverride?: number
): CommanderSelfFightTickResult {
  if (!pilot.fleets?.ally || pilot.fleets.ally.length === 0) {
    return { pilot, changed: false, startedRunIds: [] };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const selfCfg = sanitizeCommanderSelfFightConfig(cmdrCfg.selfFight);
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);

  if (
    !fleetsCfg.switchOn ||
    !cmdrCfg.switchOn ||
    !selfCfg.enabled ||
    !autoCfg.switchOn
  ) {
    return { pilot, changed: false, startedRunIds: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const worldDayFloat =
    typeof worldDayFloatOverride === 'number' &&
    Number.isFinite(worldDayFloatOverride)
      ? Math.max(safeDay, worldDayFloatOverride)
      : safeDay;
  const everyDays = Math.max(1, autoCfg.autoPatrolEveryDays);

  const cmdrFleetIds = pilot.fleets.ally
    .filter((f) => isCommanderFleet(f))
    .map((f) => f.id);

  let workingPilot = pilot;
  let changed = false;
  const startedRunIds: string[] = [];

  for (const fleetId of cmdrFleetIds) {
    const fleet = workingPilot.fleets?.ally.find((f) => f.id === fleetId);
    if (!fleet) continue;

    const sf = getEffectiveFleetSelfFight(fleet);
    if (sf.off) continue;
    if (!isCommanderFleetIdleForSelfFight(workingPilot, fleet)) continue;

    const standing = getCommanderFleetStandingSector(
      workingPilot,
      fleet,
      adminConfig
    );

    // Handle mode 'base' and mode 'commander' movement before fighting
    if (sf.mode === 'base') {
      if (
        !sf.sectorId ||
        getSectorFaction(workingPilot, sf.sectorId) !== 'allied'
      ) {
        continue;
      }
      if (standing !== sf.sectorId) {
        const moveRes = dispatchCommanderFleets(
          workingPilot,
          [fleet.id],
          sf.sectorId,
          'patrol',
          safeDay,
          adminConfig
        );
        if (moveRes.pilot !== workingPilot) {
          workingPilot = moveRes.pilot;
          changed = true;
        }
        continue;
      }
    } else if (sf.mode === 'commander') {
      const cmdrPos = getCommanderPosition(workingPilot, adminConfig);
      if (!cmdrPos || getSectorFaction(workingPilot, cmdrPos) !== 'allied') {
        continue;
      }
      if (fleet.status !== 'escort' && standing !== cmdrPos) {
        const moveRes = dispatchCommanderFleets(
          workingPilot,
          [fleet.id],
          cmdrPos,
          'patrol',
          safeDay,
          adminConfig
        );
        if (moveRes.pilot !== workingPilot) {
          workingPilot = moveRes.pilot;
          changed = true;
        }
        continue;
      }
    }

    const sectorId = standing;
    if (!sectorId || getSectorFaction(workingPilot, sectorId) !== 'allied') {
      continue;
    }
    const bs = workingPilot.baseStates?.[sectorId];
    if (!bs?.life) continue;

    // Ready GEAR >= minReadyPct of its GEAR cap
    const cap = Math.max(1, getFleetGearCap(fleet, fleetsCfg));
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0 || (ready * 100) / cap < selfCfg.minReadyPct) {
      continue;
    }

    const activeSourceIds = new Set(
      (workingPilot.autoRuns ?? [])
        .map((r) => r.sourceId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    );

    // Pick ONE target in priority order: 1) pirate incident, 2) base mission (not trinh_sat), 3) patrol
    let ref: AutoMissionRef | null = null;

    const pirateInc = (workingPilot.pirateIncidents ?? []).find(
      (inc) =>
        inc &&
        inc.nodeId === sectorId &&
        typeof inc.id === 'string' &&
        !activeSourceIds.has(inc.id)
    );
    if (pirateInc) {
      ref = {
        kind: 'pirate',
        sectorId,
        sourceId: pirateInc.id,
        sizeOverride: pirateInc.size,
      };
    }

    if (!ref) {
      const mission = (bs.life.missions ?? []).find(
        (m) => m.kind !== 'trinh_sat' && !activeSourceIds.has(m.id)
      );
      if (mission) {
        ref = {
          kind: 'mission',
          sectorId,
          sourceId: mission.id,
        };
      }
    }

    if (!ref) {
      const lastPatrol = fleet.lastSelfPatrolDay;
      const patrolDue =
        lastPatrol === undefined || safeDay - lastPatrol >= everyDays;
      if (patrolDue) {
        ref = { kind: 'patrol', sectorId };
      }
    }

    if (!ref) continue;

    const started = startAutoMissionRun(
      workingPilot,
      ref,
      adminConfig,
      rng,
      {
        worldDayFloat,
        selfFleetId: fleet.id,
      }
    );

    if (started.ok && started.run) {
      workingPilot = started.pilot;
      if (ref.kind === 'patrol' && workingPilot.fleets) {
        workingPilot = {
          ...workingPilot,
          fleets: {
            ...workingPilot.fleets,
            ally: workingPilot.fleets.ally.map((f) =>
              f.id === fleet.id ? { ...f, lastSelfPatrolDay: safeDay } : f
            ),
          },
        };
      }
      startedRunIds.push(started.run.id);
      changed = true;
    }
  }

  return { pilot: workingPilot, changed, startedRunIds };
}

/**
 * CMDR-SELF-1 ITEM 3: Cancels unfinished self-fight runs of escort fleets and of
 * commander fleets posted at `sectorId` (plus waiting fleets if `sectorId` is allied capital)
 * via `cancelAutoRunForJoin`, freeing their GEAR before building a manual battle.
 */
export function cancelSelfRunsForManualBattle(
  pilot: PilotAccount,
  sectorId: string
): { pilot: PilotAccount; cancelledRunIds: string[] } {
  const runs = pilot.autoRuns;
  if (!Array.isArray(runs) || runs.length === 0 || !pilot.fleets) {
    return { pilot, cancelledRunIds: [] };
  }

  const alliedCapId = getCapitalSectorIdForFaction(pilot, 'ally');
  const fleetById = new Map<string, Fleet>();
  for (const f of pilot.fleets.ally) {
    if (isCommanderFleet(f)) fleetById.set(f.id, f);
  }

  const toCancelIds: string[] = [];
  for (const run of runs) {
    if (!run.selfFleetId || run.faction !== 'allied') continue;
    if (run.round >= run.rounds) continue;
    const fl = fleetById.get(run.selfFleetId);
    if (!fl) continue;
    const isEscort = fl.status === 'escort';
    const isPostedHere = fl.status === 'at_base' && fl.locationId === sectorId;
    const isWaitingAtCapitalHere =
      fl.status === 'capital' &&
      (fl.locationId === sectorId || alliedCapId === sectorId);
    if (isEscort || isPostedHere || isWaitingAtCapitalHere) {
      toCancelIds.push(run.id);
    }
  }

  if (toCancelIds.length === 0) {
    return { pilot, cancelledRunIds: [] };
  }

  let workingPilot = pilot;
  const cancelledRunIds: string[] = [];
  for (const runId of toCancelIds) {
    const res = cancelAutoRunForJoin(workingPilot, runId);
    if (res.ok) {
      workingPilot = res.pilot;
      cancelledRunIds.push(runId);
    }
  }

  return { pilot: workingPilot, cancelledRunIds };
}
