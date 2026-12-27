import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  Fleet,
  FleetLogEntry,
  FleetRole,
  FleetSmartAutoState,
  FleetSmartReasonKey,
  PilotAccount,
  TradeRouteSnapshotEntry,
  WorldNewsEntry,
} from '../types/game';
import {
  computeSideAutoPower,
  getBandMinScore,
  getFrontierPairs,
} from './baseClashes';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import {
  appendFleetLog,
  computeFleetTravelHops,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getFleetGearCap,
  getFleetSectorDisplayName,
  isCommanderFleet,
  isFleetWaitingInGatheringTaskForce,
  orderMove,
  sanitizeCommanderFleetsConfig,
  sanitizeCommanderOpenRoadConfig,
  sanitizeCommanderSelfFightConfig,
  sanitizeFleetsConfig,
  sanitizeFleetSupportConfig,
} from './fleets';
import {
  getCommanderFleetStandingSector,
  getEffectiveFleetSelfFight,
} from './fleetSelfFight';
import { planAutoClashFleetSupport } from './fleetSupport';
import { getEffectiveForceCommitManagerAuto } from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import { getGroupReadiness } from './gearRecovery';
import { getBaseDispatchStatus } from './taskForces';

export interface SmartAutoTarget {
  sectorId: string;
  /** 1 = under attack / besieged / cmdr_help, 2 = raid-blocked route, 3 = frontier under pressure, 4 = reduced route, 5 = quiet frontier */
  priority: 1 | 2 | 3 | 4 | 5;
  reasonKey: FleetSmartReasonKey;
  reasonVi: string;
  reasonEn: string;
  isAttacked: boolean;
  enemyTooStrong: boolean;
  /** Higher means more urgent within the same priority tier. */
  urgency: number;
  /** Suggested role when moving here. */
  role: FleetRole;
}

export interface SmartAutoCapturedRouteNotice {
  routeKey: string;
  a: string;
  b: string;
  textVi: string;
  textEn: string;
}

export interface SmartAutoTargetPlan {
  targets: SmartAutoTarget[];
  capturedRoutes: SmartAutoCapturedRouteNotice[];
}

export interface SmartAdjacentAttackInput {
  pilot: PilotAccount;
  blockPoint: string;
  targetId: string;
  attackers: Fleet[];
  currentDay: number;
  adminConfig?: Partial<AdminConfig> | null;
  rng: () => number;
  mode: 'smart';
  reasonVi: string;
  reasonEn: string;
}

export interface SmartAdjacentAttackOutput {
  pilot: PilotAccount;
  attacked: boolean;
  news: WorldNewsEntry[];
}

export interface CommanderSmartAutoOptions {
  rng?: () => number;
  skipWorldNewsAppend?: boolean;
  executeAdjacentAttack?: (
    input: SmartAdjacentAttackInput
  ) => SmartAdjacentAttackOutput;
}

export interface CommanderSmartAutoResult {
  pilot: PilotAccount;
  changed: boolean;
  news: WorldNewsEntry[];
}

function getBaseDangerScore(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string
): number {
  const life = pilot.baseStates?.[sectorId]?.life;
  if (!life) return 0;
  if (typeof life.score === 'number' && Number.isFinite(life.score)) {
    return life.score;
  }
  if (typeof life.security === 'number' && Number.isFinite(life.security)) {
    return life.security;
  }
  return 0;
}

function getSectorAvgSiegePct(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const node = getMapNodeById(sectorId);
  if (!node) return 100;
  const bs = pilot.baseStates?.[sectorId];
  const siege = getBaseSiege(
    bs,
    node.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    node.baseTypeVariant
  );
  const { hpPct, shieldPct } = getSiegePct(siege);
  return (hpPct + shieldPct) / 2;
}

/**
 * True when an allied base is currently under raid/attack or besieged below threshold.
 */
export function isAlliedSectorUnderAttackOrBesieged(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  if (!sectorId || getSectorFaction(pilot, sectorId) !== 'allied') return false;
  const bs = pilot.baseStates?.[sectorId];
  if (bs?.underAttack === true) return true;
  if ((bs?.attackCountdownMonths ?? 0) > 0) return true;
  const avgPct = getSectorAvgSiegePct(pilot, sectorId, adminConfig);
  const besiegedAvgPct = getEffectiveForceCommitManagerAuto(
    pilot,
    sectorId,
    adminConfig?.forceCommit
  ).besiegedAvgPct;
  return avgPct < besiegedAvgPct;
}

/**
 * CMDR-AUTO-1 ITEM 1: Checks whether a commander fleet is allowed to be moved/acted on by smart auto.
 * Never moves fleets in a task force, escort, detached on an order, under a manual order,
 * with a pending/openRoad order, currently moving, or running a self-fight job.
 */
export function isCommanderFleetMovableBySmartAuto(
  pilot: PilotAccount,
  fleet: Fleet
): boolean {
  if (!isCommanderFleet(fleet)) return false;
  const sf = getEffectiveFleetSelfFight(fleet);
  if (sf.off || sf.mode !== 'smart') return false;
  if (fleet.taskForceId) return false;
  if (isFleetWaitingInGatheringTaskForce(pilot, fleet)) return false;
  if (fleet.status !== 'at_base' && fleet.status !== 'capital') return false;
  if (fleet.detachedFrom) return false;
  if (fleet.pendingOrder) return false;
  if (fleet.currentOrder?.kind === 'openRoad' || fleet.blockedBy) return false;
  if (fleet.orderedBy === 'commander') return false;
  if (fleet.currentOrder && fleet.currentOrder.kind !== 'wait') return false;
  const hasRunningSelf = (pilot.autoRuns ?? []).some(
    (r) => r.selfFleetId === fleet.id && r.round < r.rounds
  );
  if (hasRunningSelf) return false;
  return true;
}

function pickAffectedAlliedNodeOnRoute(
  pilot: PilotAccount,
  route: TradeRouteSnapshotEntry,
  mode: 'raid' | 'reduced',
  capitalId: string | null
): string | null {
  const rawNodes =
    Array.isArray(route.path) && route.path.length > 0
      ? route.path
      : [route.a, route.b];
  const alliedNodes: string[] = [];
  const seen = new Set<string>();
  for (const id of rawNodes) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (getSectorFaction(pilot, id) === 'allied') {
      alliedNodes.push(id);
    }
  }
  if (alliedNodes.length === 0) return null;

  const pirateNodeSet = new Set(
    (pilot.pirateIncidents ?? [])
      .filter((inc) => inc && typeof inc.nodeId === 'string')
      .map((inc) => inc.nodeId)
  );

  const ranked = [...alliedNodes].sort((a, b) => {
    if (mode === 'raid') {
      const aAtk = pilot.baseStates?.[a]?.underAttack ? 1 : 0;
      const bAtk = pilot.baseStates?.[b]?.underAttack ? 1 : 0;
      if (aAtk !== bAtk) return bAtk - aAtk;
    } else {
      const aPir = pirateNodeSet.has(a) ? 1 : 0;
      const bPir = pirateNodeSet.has(b) ? 1 : 0;
      if (aPir !== bPir) return bPir - aPir;
    }
    const aScore = getBaseDangerScore(pilot, a);
    const bScore = getBaseDangerScore(pilot, b);
    if (aScore !== bScore) return bScore - aScore;
    const aCap = a === capitalId ? 1 : 0;
    const bCap = b === capitalId ? 1 : 0;
    if (aCap !== bCap) return aCap - bCap;
    return a.localeCompare(b);
  });

  return ranked[0] ?? null;
}

function estimateReferenceSingleFleetReady(pilot: PilotAccount): number {
  const smartFleets = getCommanderFleets(pilot.fleets?.ally).filter((f) => {
    const sf = getEffectiveFleetSelfFight(f);
    return !sf.off && sf.mode === 'smart';
  });
  if (smartFleets.length === 0) return 0;
  const maxReady = Math.max(
    ...smartFleets.map((f) => Math.max(0, Math.floor(f.pool.ready)))
  );
  return maxReady;
}

function isTargetEnemyTooStrongForOneFleet(
  pilot: PilotAccount,
  sectorId: string,
  refSingleFleetReady: number,
  dispatchEnemyGear: number | null,
  dispatchRequestedGear: number | null,
  safeDay: number,
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  if (refSingleFleetReady <= 0) return false;
  if (dispatchEnemyGear !== null && dispatchEnemyGear > refSingleFleetReady) {
    return true;
  }
  if (
    dispatchRequestedGear !== null &&
    dispatchRequestedGear > refSingleFleetReady
  ) {
    return true;
  }

  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const openRoadCfg = sanitizeCommanderOpenRoadConfig(cmdrCfg.openRoad);
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const singlePower = refSingleFleetReady * supportCfg.commanderPowerPerGear;
  if (singlePower <= 0) return false;

  const hostileNeighbors = neighbours(sectorId).filter(
    (nb) => getSectorFaction(pilot, nb) === 'hostile'
  );
  for (const enemyId of hostileNeighbors) {
    const node = getMapNodeById(enemyId);
    if (!node) continue;
    const enemyBase = pilot.baseStates?.[enemyId];
    const enemyAutoPower = enemyBase?.life
      ? computeSideAutoPower(
          node.baseType,
          enemyBase.life,
          'hostile',
          baseLifeCfg,
          safeDay,
          adminConfig?.baseTypes,
          node.baseTypeVariant
        )
      : 25;
    const enemyFleetPlan = planAutoClashFleetSupport(
      pilot,
      'enemy',
      enemyId,
      'defend',
      adminConfig
    );
    const enemyPower = enemyAutoPower + enemyFleetPlan.totalPower;
    if (enemyPower <= 0) continue;
    const winPct = (singlePower / (singlePower + enemyPower)) * 100;
    if (winPct < openRoadCfg.minWinPct) {
      return true;
    }
  }
  return false;
}

/**
 * CMDR-AUTO-1 ITEM 2: Builds the 5-tier smart-auto priority target list (allied bases),
 * highest priority first, plus log-only notices for routes lost due to a captured base.
 */
export function buildSmartAutoTargets(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): SmartAutoTargetPlan {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const raidMinScore = getBandMinScore(
    baseLifeCfg.clashes.raidBandKey,
    baseLifeCfg
  );
  const safeDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally');
  const refSingleFleetReady = estimateReferenceSingleFleetReady(pilot);

  const bySector = new Map<string, SmartAutoTarget>();
  const upsertTarget = (cand: SmartAutoTarget) => {
    const existing = bySector.get(cand.sectorId);
    if (!existing) {
      bySector.set(cand.sectorId, cand);
      return;
    }
    const mergedAttacked = existing.isAttacked || cand.isAttacked;
    const mergedTooStrong = existing.enemyTooStrong || cand.enemyTooStrong;
    if (
      cand.priority < existing.priority ||
      (cand.priority === existing.priority && cand.urgency > existing.urgency)
    ) {
      bySector.set(cand.sectorId, {
        ...cand,
        isAttacked: mergedAttacked,
        enemyTooStrong: mergedTooStrong,
      });
    } else if (
      mergedAttacked !== existing.isAttacked ||
      mergedTooStrong !== existing.enemyTooStrong
    ) {
      bySector.set(cand.sectorId, {
        ...existing,
        isAttacked: mergedAttacked,
        enemyTooStrong: mergedTooStrong,
      });
    }
  };

  // Precompute open cmdr_help requests per sector
  const openHelpSectors = new Set<string>();
  for (const it of pilot.nationInbox?.items ?? []) {
    if (
      it &&
      it.kind === 'cmdr_help' &&
      it.status === 'open' &&
      typeof it.sectorId === 'string' &&
      it.sectorId.trim().length > 0
    ) {
      openHelpSectors.add(it.sectorId.trim());
    }
  }

  // Tier 1: Allied base under attack or besieged, or with an open cmdr_help request
  for (const node of getMapNodes()) {
    const sectorId = node.id;
    if (getSectorFaction(pilot, sectorId) !== 'allied') continue;
    const bs = pilot.baseStates?.[sectorId];
    const dispatch = getBaseDispatchStatus(pilot, sectorId, adminConfig);
    const underAttack =
      bs?.underAttack === true ||
      (bs?.attackCountdownMonths ?? 0) > 0 ||
      dispatch.kind === 'attack';
    const avgPct = getSectorAvgSiegePct(pilot, sectorId, adminConfig);
    const besiegedAvgPct = getEffectiveForceCommitManagerAuto(
      pilot,
      sectorId,
      adminConfig?.forceCommit
    ).besiegedAvgPct;
    const besieged = avgPct < besiegedAvgPct;
    const hasOpenHelp =
      openHelpSectors.has(sectorId) || dispatch.kind === 'request';

    if (underAttack || besieged || hasOpenHelp) {
      const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
      const baseEn = getFleetSectorDisplayName(sectorId, 'en');
      const isAttacked = underAttack || besieged;
      const reasonKey: FleetSmartReasonKey = isAttacked
        ? 'under_attack'
        : 'cmdr_help';
      const reasonVi = underAttack
        ? `Cứu viện căn cứ ${baseVi} đang bị địch tấn công`
        : besieged
          ? `Bảo vệ căn cứ ${baseVi} đang bị bao vây`
          : `Chi viện yêu cầu giúp đỡ tại ${baseVi}`;
      const reasonEn = underAttack
        ? `Reinforcing ${baseEn} under enemy attack`
        : besieged
          ? `Defending besieged base ${baseEn}`
          : `Answering help request at ${baseEn}`;
      const urgency =
        (underAttack ? 1000 : besieged ? 500 : 200) +
        (100 - avgPct) +
        (dispatch.requestedGear ?? 0);
      const enemyTooStrong = isTargetEnemyTooStrongForOneFleet(
        pilot,
        sectorId,
        refSingleFleetReady,
        dispatch.enemyGear,
        dispatch.requestedGear,
        safeDay,
        adminConfig
      );
      upsertTarget({
        sectorId,
        priority: 1,
        reasonKey,
        reasonVi,
        reasonEn,
        isAttacked,
        enemyTooStrong,
        urgency,
        role: 'defend',
      });
    }
  }

  // Tier 2 & Tier 4 & Captured Route log notices: pilot.tradeRoutes
  const capturedRoutes: SmartAutoCapturedRouteNotice[] = [];
  const seenCapturedKeys = new Set<string>();
  const routes = pilot.tradeRoutes?.routes ?? [];
  for (const route of routes) {
    if (!route) continue;
    const faction = route.faction ?? 'allied';
    if (faction !== 'allied') continue;

    if (route.status === 'blocked' && route.reason === 'captured') {
      const routeKey = `${route.a}::${route.b}`;
      if (!seenCapturedKeys.has(routeKey)) {
        seenCapturedKeys.add(routeKey);
        const aVi = getFleetSectorDisplayName(route.a, 'vi');
        const bVi = getFleetSectorDisplayName(route.b, 'vi');
        const aEn = getFleetSectorDisplayName(route.a, 'en');
        const bEn = getFleetSectorDisplayName(route.b, 'en');
        capturedRoutes.push({
          routeKey,
          a: route.a,
          b: route.b,
          textVi: `Tuyến thương mại ${aVi} – ${bVi} bị mất do căn cứ phe ta bị chiếm`,
          textEn: `Trade route ${aEn} – ${bEn} lost because an allied base was captured`,
        });
      }
      continue;
    }

    if (route.status === 'blocked' && route.reason === 'raid') {
      const affected = pickAffectedAlliedNodeOnRoute(
        pilot,
        route,
        'raid',
        capitalId
      );
      if (affected) {
        const baseVi = getFleetSectorDisplayName(affected, 'vi');
        const baseEn = getFleetSectorDisplayName(affected, 'en');
        const dispatch = getBaseDispatchStatus(pilot, affected, adminConfig);
        const enemyTooStrong = isTargetEnemyTooStrongForOneFleet(
          pilot,
          affected,
          refSingleFleetReady,
          dispatch.enemyGear,
          dispatch.requestedGear,
          safeDay,
          adminConfig
        );
        upsertTarget({
          sectorId: affected,
          priority: 2,
          reasonKey: 'route_raid',
          reasonVi: `Bảo vệ tuyến thương mại bị tập kích tại ${baseVi}`,
          reasonEn: `Protecting trade route blocked by raid at ${baseEn}`,
          isAttacked: isAlliedSectorUnderAttackOrBesieged(
            pilot,
            affected,
            adminConfig
          ),
          enemyTooStrong,
          urgency: 100 + getBaseDangerScore(pilot, affected),
          role: 'defend',
        });
      }
      continue;
    }

    if (route.status === 'reduced') {
      const affected = pickAffectedAlliedNodeOnRoute(
        pilot,
        route,
        'reduced',
        capitalId
      );
      if (affected) {
        const baseVi = getFleetSectorDisplayName(affected, 'vi');
        const baseEn = getFleetSectorDisplayName(affected, 'en');
        const byPirate =
          route.reason === 'pirate' || route.reason === 'security_and_pirate';
        const reasonVi = byPirate
          ? `Dẹp cướp biển giữ tuyến thương mại tại ${baseVi}`
          : `Giữ an ninh tuyến thương mại suy giảm tại ${baseVi}`;
        const reasonEn = byPirate
          ? `Clearing pirates on reduced trade route at ${baseEn}`
          : `Securing reduced trade route at ${baseEn}`;
        const dispatch = getBaseDispatchStatus(pilot, affected, adminConfig);
        const enemyTooStrong = isTargetEnemyTooStrongForOneFleet(
          pilot,
          affected,
          refSingleFleetReady,
          dispatch.enemyGear,
          dispatch.requestedGear,
          safeDay,
          adminConfig
        );
        upsertTarget({
          sectorId: affected,
          priority: 4,
          reasonKey: 'route_reduced',
          reasonVi,
          reasonEn,
          isAttacked: false,
          enemyTooStrong,
          urgency: (byPirate ? 50 : 20) + getBaseDangerScore(pilot, affected),
          role: 'patrol',
        });
      }
    }
  }

  // Tier 3 & Tier 5: Frontier bases (enemy neighbour)
  const frontierPairs = getFrontierPairs(pilot, baseLifeCfg);
  const maxTensionByAllied = new Map<string, number>();
  for (const pair of frontierPairs) {
    const prev = maxTensionByAllied.get(pair.alliedId) ?? -1;
    if (pair.tension > prev) {
      maxTensionByAllied.set(pair.alliedId, pair.tension);
    }
  }
  // Ensure every allied base bordering any hostile node is included even if pair list is empty
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    const hasHostileNb = neighbours(node.id).some(
      (nb) => getSectorFaction(pilot, nb) === 'hostile'
    );
    if (hasHostileNb && !maxTensionByAllied.has(node.id)) {
      maxTensionByAllied.set(node.id, getBaseDangerScore(pilot, node.id));
    }
  }

  for (const [sectorId, tension] of maxTensionByAllied.entries()) {
    const score = getBaseDangerScore(pilot, sectorId);
    const highPressure = tension >= raidMinScore || score >= raidMinScore;
    const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
    const baseEn = getFleetSectorDisplayName(sectorId, 'en');
    const dispatch = getBaseDispatchStatus(pilot, sectorId, adminConfig);
    const enemyTooStrong = isTargetEnemyTooStrongForOneFleet(
      pilot,
      sectorId,
      refSingleFleetReady,
      dispatch.enemyGear,
      dispatch.requestedGear,
      safeDay,
      adminConfig
    );

    if (highPressure) {
      upsertTarget({
        sectorId,
        priority: 3,
        reasonKey: 'frontier_pressure',
        reasonVi: `Trấn giữ tiền tuyến căng thẳng tại ${baseVi}`,
        reasonEn: `Holding pressured frontier at ${baseEn}`,
        isAttacked: false,
        enemyTooStrong,
        urgency: Math.max(tension, score),
        role: 'defend',
      });
    } else {
      upsertTarget({
        sectorId,
        priority: 5,
        reasonKey: 'frontier_quiet',
        reasonVi: `Trực chiến tiền tuyến tại ${baseVi}`,
        reasonEn: `Garrisoning quiet frontier at ${baseEn}`,
        isAttacked: false,
        enemyTooStrong,
        urgency: Math.max(tension, score),
        role: 'patrol',
      });
    }
  }

  const targets = Array.from(bySector.values()).sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.urgency !== b.urgency) return b.urgency - a.urgency;
    return a.sectorId.localeCompare(b.sectorId);
  });

  return { targets, capturedRoutes };
}

/**
 * Finds the nearest safe allied base for resting when a smart fleet drops below minReadyPct.
 * Prefers non-attacked, non-frontier, low-danger bases; falls back to allied capital.
 */
export function findNearestSafeAlliedBase(
  pilot: PilotAccount,
  fromSectorId: string,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const raidMinScore = getBandMinScore(
    baseLifeCfg.clashes.raidBandKey,
    baseLifeCfg
  );
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally');

  interface SafeCand {
    sectorId: string;
    isFrontier: boolean;
    highDanger: boolean;
    dangerScore: number;
    hops: number;
    isCapital: boolean;
  }

  const candidates: SafeCand[] = [];
  for (const node of getMapNodes()) {
    const id = node.id;
    if (getSectorFaction(pilot, id) !== 'allied') continue;
    if (isAlliedSectorUnderAttackOrBesieged(pilot, id, adminConfig)) continue;
    const hops =
      id === fromSectorId
        ? 0
        : computeFleetTravelHops(pilot, 'ally', fromSectorId, id);
    if (hops === null) continue;
    const isFrontier = neighbours(id).some(
      (nb) => getSectorFaction(pilot, nb) === 'hostile'
    );
    const dangerScore = getBaseDangerScore(pilot, id);
    candidates.push({
      sectorId: id,
      isFrontier,
      highDanger: dangerScore >= raidMinScore,
      dangerScore,
      hops,
      isCapital: id === capitalId,
    });
  }

  if (candidates.length === 0) {
    if (capitalId && getSectorFaction(pilot, capitalId) === 'allied') {
      return capitalId;
    }
    return fromSectorId || null;
  }

  candidates.sort((a, b) => {
    if (a.highDanger !== b.highDanger) return a.highDanger ? 1 : -1;
    if (a.isFrontier !== b.isFrontier) return a.isFrontier ? 1 : -1;
    if (a.hops !== b.hops) return a.hops - b.hops;
    if (a.dangerScore !== b.dangerScore) return a.dangerScore - b.dangerScore;
    if (a.isCapital !== b.isCapital) return a.isCapital ? -1 : 1;
    return a.sectorId.localeCompare(b.sectorId);
  });

  return candidates[0]?.sectorId ?? capitalId ?? null;
}

function updateFleetSmartState(
  pilot: PilotAccount,
  fleetId: string,
  nextState: FleetSmartAutoState | undefined
): PilotAccount {
  if (!pilot.fleets) return pilot;
  let touched = false;
  const nextAlly = pilot.fleets.ally.map((f) => {
    if (f.id !== fleetId) return f;
    const prev = f.smartAuto;
    if (
      prev?.targetSectorId === nextState?.targetSectorId &&
      prev?.reasonKey === nextState?.reasonKey &&
      prev?.reasonVi === nextState?.reasonVi &&
      prev?.reasonEn === nextState?.reasonEn &&
      prev?.priority === nextState?.priority &&
      prev?.resting === nextState?.resting &&
      prev?.returnSectorId === nextState?.returnSectorId
    ) {
      return f;
    }
    touched = true;
    return {
      ...f,
      ...(nextState ? { smartAuto: nextState } : { smartAuto: undefined }),
    };
  });
  if (!touched) return pilot;
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
    },
  };
}

/**
 * CMDR-AUTO-1 ITEMS 1–5: Daily smart-auto pass for Commander fleets in `'smart'` mode.
 * 1) Logs captured trade routes (log-only, deduplicated per route/month).
 * 2) Rests low-ready fleets at nearest safe base and returns them when recovered.
 * 3) Spreads idle smart fleets across 5-tier targets (1 per target first, 2nd on attack/too-strong/all-covered,
 *    never leaving an attacked base, strictly higher priority only so fleets don't bounce daily).
 * 4) Starts adjacent enemy base attacks ONLY through existing open-road gates (never leaving an attacked base).
 */
export function runCommanderSmartAutoPass(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: CommanderSmartAutoOptions
): CommanderSmartAutoResult {
  if (!pilot.fleets?.ally || pilot.fleets.ally.length === 0) {
    return { pilot, changed: false, news: [] };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const selfCfg = sanitizeCommanderSelfFightConfig(cmdrCfg.selfFight);
  const openRoadCfg = sanitizeCommanderOpenRoadConfig(cmdrCfg.openRoad);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !selfCfg.enabled) {
    return { pilot, changed: false, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth ?? 1));
  const rng = opts?.rng ?? Math.random;

  // Check if at least one commander fleet has smart mode enabled (ON)
  const firstSmartFleet = getCommanderFleets(pilot.fleets.ally).find((f) => {
    const sf = getEffectiveFleetSelfFight(f);
    return !sf.off && sf.mode === 'smart';
  });
  if (!firstSmartFleet) {
    return { pilot, changed: false, news: [] };
  }

  let curPilot = pilot;
  let changed = false;
  const emittedNews: WorldNewsEntry[] = [];

  const plan = buildSmartAutoTargets(curPilot, adminConfig);
  const targetBySector = new Map<string, SmartAutoTarget>();
  for (const t of plan.targets) {
    targetBySector.set(t.sectorId, t);
  }

  // 1) Captured trade route notices (log-only, never a move target)
  if (plan.capturedRoutes.length > 0) {
    const existingLog = curPilot.fleetLog ?? [];
    const newLogs: FleetLogEntry[] = [];
    for (const notice of plan.capturedRoutes) {
      const alreadyLogged = existingLog.some(
        (e) =>
          e.params?.smartCapturedRouteKey === notice.routeKey &&
          e.params?.month === curMonth
      );
      if (alreadyLogged) continue;
      newLogs.push({
        day: safeDay,
        faction: 'ally',
        fleetId: firstSmartFleet.id,
        kind: 'order_auto',
        params: {
          smartAuto: true,
          smartCapturedRouteKey: notice.routeKey,
          month: curMonth,
          sectorA: notice.a,
          sectorB: notice.b,
        },
        textVi: notice.textVi,
        textEn: notice.textEn,
      });
    }
    if (newLogs.length > 0) {
      curPilot = {
        ...curPilot,
        fleetLog: appendFleetLog(
          curPilot.fleetLog,
          newLogs,
          fleetsCfg.fleetLogSize
        ),
      };
      changed = true;
    }
  }

  // 2) Classify smart fleets: movable vs locked-in-place / resting / returning
  const allCmdrFleets = getCommanderFleets(curPilot.fleets?.ally);
  const movableSmartIds: string[] = [];
  const restingFleetIds = new Set<string>();
  const movedThisPassIds = new Set<string>();
  const lockedAtAttackedIds = new Set<string>();

  // Track existing target coverage from non-movable smart fleets (e.g. already moving toward a target or fighting at one)
  const coveredCountBySector = new Map<string, number>();
  const addCoverage = (sectorId: string) => {
    coveredCountBySector.set(
      sectorId,
      (coveredCountBySector.get(sectorId) ?? 0) + 1
    );
  };

  for (const f of allCmdrFleets) {
    const sf = getEffectiveFleetSelfFight(f);
    if (sf.off || sf.mode !== 'smart') continue;

    if (!isCommanderFleetMovableBySmartAuto(curPilot, f)) {
      // Count smart fleets already moving to a target or busy fighting at a target
      if (
        !f.taskForceId &&
        !f.detachedFrom &&
        f.status !== 'escort' &&
        f.orderedBy !== 'commander' &&
        (!f.currentOrder || f.currentOrder.kind === 'wait')
      ) {
        const activeTarget =
          f.status === 'moving'
            ? f.targetId
            : getCommanderFleetStandingSector(curPilot, f, adminConfig);
        if (activeTarget && targetBySector.has(activeTarget)) {
          addCoverage(activeTarget);
        }
      }
      continue;
    }

    const standing = getCommanderFleetStandingSector(curPilot, f, adminConfig);
    if (!standing || getSectorFaction(curPilot, standing) !== 'allied') {
      continue;
    }

    const cap = Math.max(1, getFleetGearCap(f, fleetsCfg));
    const ready = Math.max(0, Math.floor(f.pool.ready));
    const readyPct = Math.floor((ready * 100) / cap);
    const standingUnderAttack = isAlliedSectorUnderAttackOrBesieged(
      curPilot,
      standing,
      adminConfig
    );

    // ITEM 3: Never leave a base that is under attack
    if (standingUnderAttack) {
      lockedAtAttackedIds.add(f.id);
      addCoverage(standing);
      const t = targetBySector.get(standing);
      const baseVi = getFleetSectorDisplayName(standing, 'vi');
      const baseEn = getFleetSectorDisplayName(standing, 'en');
      const nextSmart: FleetSmartAutoState = {
        targetSectorId: standing,
        reasonKey: t?.reasonKey ?? 'hold_under_attack',
        reasonVi: t?.reasonVi ?? `Giữ vững căn cứ ${baseVi} đang bị tấn công`,
        reasonEn: t?.reasonEn ?? `Holding base ${baseEn} under attack`,
        priority: 1,
        updatedDay: safeDay,
      };
      const updatedPilot = updateFleetSmartState(curPilot, f.id, nextSmart);
      if (updatedPilot !== curPilot) {
        curPilot = updatedPilot;
        changed = true;
      }
      continue;
    }

    // ITEM 4: Below self-fight ready threshold -> rest at nearest safe base
    if (ready <= 0 || readyPct < selfCfg.minReadyPct) {
      restingFleetIds.add(f.id);
      const safeBaseId = findNearestSafeAlliedBase(
        curPilot,
        standing,
        f,
        adminConfig
      );
      const returnSectorId =
        f.smartAuto?.returnSectorId ??
        (standing !== safeBaseId ? standing : f.smartAuto?.targetSectorId);
      const safeVi = safeBaseId
        ? getFleetSectorDisplayName(safeBaseId, 'vi')
        : getFleetSectorDisplayName(standing, 'vi');
      const safeEn = safeBaseId
        ? getFleetSectorDisplayName(safeBaseId, 'en')
        : getFleetSectorDisplayName(standing, 'en');
      const reasonVi = `Về ${safeVi} nghỉ hồi phục GEAR (${readyPct}% < ${selfCfg.minReadyPct}%)`;
      const reasonEn = `Resting at ${safeEn} to recover GEAR (${readyPct}% < ${selfCfg.minReadyPct}%)`;

      if (safeBaseId && safeBaseId !== standing) {
        const moveRes = orderMove(
          curPilot,
          f.id,
          safeBaseId,
          'reserve',
          safeDay,
          adminConfig?.fleets,
          {
            source: 'auto',
            orderKind: 'wait',
            bypassPriorityCheck: true,
            skipBlockedFallback: true,
            reasonKey: 'rest_safe',
            reasonVi,
            reasonEn,
          }
        );
        if (moveRes.ok) {
          curPilot = moveRes.pilot;
          movedThisPassIds.add(f.id);
          changed = true;
        }
      } else if (!f.smartAuto?.resting) {
        // Already at safe base: log rest once
        const restLog: FleetLogEntry = {
          day: safeDay,
          faction: 'ally',
          fleetId: f.id,
          kind: 'order_auto',
          params: {
            smartAuto: true,
            reasonKey: 'rest_safe',
            fleetName: f.name,
            sectorId: standing,
            readyPct,
            minReadyPct: selfCfg.minReadyPct,
          },
          textVi: `${f.name}: ${reasonVi}`,
          textEn: `${f.name}: ${reasonEn}`,
        };
        curPilot = {
          ...curPilot,
          fleetLog: appendFleetLog(
            curPilot.fleetLog,
            [restLog],
            fleetsCfg.fleetLogSize
          ),
        };
        changed = true;
      }

      const nextSmart: FleetSmartAutoState = {
        targetSectorId: safeBaseId ?? standing,
        reasonKey: 'rest_safe',
        reasonVi,
        reasonEn,
        resting: true,
        ...(returnSectorId ? { returnSectorId } : {}),
        updatedDay: safeDay,
      };
      const updatedPilot = updateFleetSmartState(curPilot, f.id, nextSmart);
      if (updatedPilot !== curPilot) {
        curPilot = updatedPilot;
        changed = true;
      }
      continue;
    }

    movableSmartIds.push(f.id);
  }

  // 3) ITEM 3: Spread assignment across targets
  const movableFleets: Array<{
    fleet: Fleet;
    standing: string;
    wasResting: boolean;
    returnSectorId?: string;
    standingTarget: SmartAutoTarget | undefined;
  }> = [];

  for (const id of movableSmartIds) {
    const f = curPilot.fleets?.ally.find((fl) => fl.id === id);
    if (!f) continue;
    const standing = getCommanderFleetStandingSector(curPilot, f, adminConfig);
    if (!standing) continue;
    movableFleets.push({
      fleet: f,
      standing,
      wasResting: f.smartAuto?.resting === true,
      returnSectorId: f.smartAuto?.returnSectorId,
      standingTarget: targetBySector.get(standing),
    });
  }

  const assignedTargetByFleetId = new Map<string, SmartAutoTarget>();

  // Helper: route hop distance (null if unreachable)
  const routeHopsCache = new Map<string, number | null>();
  const getHops = (fromId: string, toId: string): number | null => {
    if (fromId === toId) return 0;
    const key = `${fromId}::${toId}`;
    if (routeHopsCache.has(key)) return routeHopsCache.get(key)!;
    const hops = computeFleetTravelHops(curPilot, 'ally', fromId, toId);
    routeHopsCache.set(key, hops);
    return hops;
  };

  // Pre-seed: if a movable fleet is already standing at a target, reserve at most 1 of them on that target
  // if no strictly higher-priority target needs it later? Even better:
  // Run Pass 1 in target priority order (highest priority first!).
  // Because targets are sorted highest priority first:
  // - If target T (priority 1) looks for a fleet:
  //   - A fleet already at T is chosen first (0 hops).
  //   - A fleet not at any target is chosen next.
  //   - A fleet at a strictly lower-priority target S (S.priority > T.priority) can be pulled!
  //   - A fleet at a SAME-or-higher-priority target S (S.priority <= T.priority) is NOT pulled UNLESS there is another fleet at S (surplus)!
  // Let's track how many unassigned movable fleets stand at each sector so we know if a fleet is the sole defender of its standing target.
  const standingCountAtSector = new Map<string, number>();
  for (const [sec, cnt] of coveredCountBySector.entries()) {
    standingCountAtSector.set(sec, cnt);
  }
  for (const m of movableFleets) {
    standingCountAtSector.set(
      m.standing,
      (standingCountAtSector.get(m.standing) ?? 0) + 1
    );
  }

  const pickBestFleetForTarget = (
    target: SmartAutoTarget,
    allowSamePrioritySurplus: boolean
  ): { fleet: Fleet; standing: string; hops: number } | null => {
    const candidates: Array<{
      fleet: Fleet;
      standing: string;
      hops: number;
      isHere: boolean;
      notAtTarget: boolean;
      standingPriority: number;
      ready: number;
    }> = [];

    for (const m of movableFleets) {
      if (assignedTargetByFleetId.has(m.fleet.id)) continue;
      const hops = getHops(m.standing, target.sectorId);
      if (hops === null) continue;

      const isHere = m.standing === target.sectorId;
      if (!isHere && m.standingTarget) {
        const sPrio = m.standingTarget.priority;
        const countHere = standingCountAtSector.get(m.standing) ?? 1;
        const isSurplusHere = countHere > 1;
        // Anti-bounce rule: if sole fleet at standing target S, only leave for strictly higher priority (target.priority < sPrio)
        if (target.priority >= sPrio) {
          if (!allowSamePrioritySurplus || !isSurplusHere) {
            continue;
          }
        }
      }

      candidates.push({
        fleet: m.fleet,
        standing: m.standing,
        hops,
        isHere,
        notAtTarget: !m.standingTarget,
        standingPriority: m.standingTarget?.priority ?? 99,
        ready: Math.max(0, Math.floor(m.fleet.pool.ready)),
      });
    }

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      if (a.isHere !== b.isHere) return a.isHere ? -1 : 1;
      if (a.notAtTarget !== b.notAtTarget) return a.notAtTarget ? -1 : 1;
      // Prefer pulling from lower priority target (higher priority number)
      if (a.standingPriority !== b.standingPriority) {
        return b.standingPriority - a.standingPriority;
      }
      if (a.hops !== b.hops) return a.hops - b.hops;
      if (a.ready !== b.ready) return b.ready - a.ready;
      return a.fleet.id.localeCompare(b.fleet.id);
    });

    const chosen = candidates[0];
    return {
      fleet: chosen.fleet,
      standing: chosen.standing,
      hops: chosen.hops,
    };
  };

  // Pass 1: Cover each target with 1 fleet before ANY target gets a 2nd fleet.
  // First keep fleets already standing at a target (if no higher-priority target grabbed them yet —
  // iterating targets in priority order naturally lets higher-priority targets grab first, AND
  // fleets already at target T win `isHere` first for T!).
  for (const target of plan.targets) {
    const already = coveredCountBySector.get(target.sectorId) ?? 0;
    if (already >= 1) continue;
    const picked = pickBestFleetForTarget(target, true);
    if (!picked) continue;
    assignedTargetByFleetId.set(picked.fleet.id, target);
    addCoverage(target.sectorId);
    if (picked.standing !== target.sectorId) {
      standingCountAtSector.set(
        picked.standing,
        Math.max(0, (standingCountAtSector.get(picked.standing) ?? 1) - 1)
      );
      standingCountAtSector.set(
        target.sectorId,
        (standingCountAtSector.get(target.sectorId) ?? 0) + 1
      );
    }
  }

  // Pass 2: A 2nd fleet joins ONLY when the target is attacked or enemyTooStrong,
  // or when EVERY target is already covered.
  const allTargetsCovered =
    plan.targets.length > 0 &&
    plan.targets.every((t) => (coveredCountBySector.get(t.sectorId) ?? 0) >= 1);

  const pass2Targets = plan.targets
    .filter((t) => t.isAttacked || t.enemyTooStrong || allTargetsCovered)
    .sort((a, b) => {
      if (a.isAttacked !== b.isAttacked) return a.isAttacked ? -1 : 1;
      if (a.enemyTooStrong !== b.enemyTooStrong) {
        return a.enemyTooStrong ? -1 : 1;
      }
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.urgency !== b.urgency) return b.urgency - a.urgency;
      return a.sectorId.localeCompare(b.sectorId);
    });

  for (const target of pass2Targets) {
    const already = coveredCountBySector.get(target.sectorId) ?? 0;
    if (already >= 2) continue;
    // Only pull fleets for a 2nd slot if they are unassigned (not already covering a target)
    // OR standing at a strictly lower-priority target when target is attacked/tooStrong.
    const allowPullFromLower = target.isAttacked || target.enemyTooStrong;
    const candidates: Array<{
      fleet: Fleet;
      standing: string;
      hops: number;
      isHere: boolean;
      notAtTarget: boolean;
      standingPriority: number;
      ready: number;
    }> = [];

    for (const m of movableFleets) {
      if (assignedTargetByFleetId.has(m.fleet.id)) continue;
      const hops = getHops(m.standing, target.sectorId);
      if (hops === null) continue;
      const isHere = m.standing === target.sectorId;
      if (!isHere && m.standingTarget) {
        if (!allowPullFromLower) continue;
        const countHere = standingCountAtSector.get(m.standing) ?? 1;
        if (target.priority >= m.standingTarget.priority && countHere <= 1) {
          continue;
        }
      }
      candidates.push({
        fleet: m.fleet,
        standing: m.standing,
        hops,
        isHere,
        notAtTarget: !m.standingTarget,
        standingPriority: m.standingTarget?.priority ?? 99,
        ready: Math.max(0, Math.floor(m.fleet.pool.ready)),
      });
    }

    if (candidates.length === 0) continue;
    candidates.sort((a, b) => {
      if (a.isHere !== b.isHere) return a.isHere ? -1 : 1;
      if (a.notAtTarget !== b.notAtTarget) return a.notAtTarget ? -1 : 1;
      if (a.standingPriority !== b.standingPriority) {
        return b.standingPriority - a.standingPriority;
      }
      if (a.hops !== b.hops) return a.hops - b.hops;
      if (a.ready !== b.ready) return b.ready - a.ready;
      return a.fleet.id.localeCompare(b.fleet.id);
    });

    const chosen = candidates[0];
    assignedTargetByFleetId.set(chosen.fleet.id, target);
    addCoverage(target.sectorId);
    if (chosen.standing !== target.sectorId) {
      standingCountAtSector.set(
        chosen.standing,
        Math.max(0, (standingCountAtSector.get(chosen.standing) ?? 1) - 1)
      );
      standingCountAtSector.set(
        target.sectorId,
        (standingCountAtSector.get(target.sectorId) ?? 0) + 1
      );
    }
  }

  // Execute moves & update smartAuto state for all movable smart fleets
  for (const m of movableFleets) {
    const assigned = assignedTargetByFleetId.get(m.fleet.id);
    const liveFleet = curPilot.fleets?.ally.find((f) => f.id === m.fleet.id);
    if (!liveFleet) continue;

    if (assigned) {
      if (assigned.sectorId !== m.standing) {
        const reasonVi = m.wasResting
          ? `Đã hồi phục GEAR — ${assigned.reasonVi}`
          : assigned.reasonVi;
        const reasonEn = m.wasResting
          ? `GEAR recovered — ${assigned.reasonEn}`
          : assigned.reasonEn;
        const moveRes = orderMove(
          curPilot,
          liveFleet.id,
          assigned.sectorId,
          assigned.role,
          safeDay,
          adminConfig?.fleets,
          {
            source: 'auto',
            orderKind: 'wait',
            bypassPriorityCheck: true,
            skipBlockedFallback: true,
            reasonKey: assigned.reasonKey,
            reasonVi,
            reasonEn,
          }
        );
        if (moveRes.ok) {
          curPilot = moveRes.pilot;
          movedThisPassIds.add(liveFleet.id);
          changed = true;
          const nextSmart: FleetSmartAutoState = {
            targetSectorId: assigned.sectorId,
            reasonKey: assigned.reasonKey,
            reasonVi,
            reasonEn,
            priority: assigned.priority,
            updatedDay: safeDay,
          };
          curPilot = updateFleetSmartState(curPilot, liveFleet.id, nextSmart);
        }
      } else {
        // Already stationed at assigned target: update view state without bouncing
        const nextSmart: FleetSmartAutoState = {
          targetSectorId: assigned.sectorId,
          reasonKey: assigned.reasonKey,
          reasonVi: assigned.reasonVi,
          reasonEn: assigned.reasonEn,
          priority: assigned.priority,
          updatedDay: safeDay,
        };
        const updatedPilot = updateFleetSmartState(
          curPilot,
          liveFleet.id,
          nextSmart
        );
        if (updatedPilot !== curPilot) {
          curPilot = updatedPilot;
          changed = true;
        }
      }
      continue;
    }

    // Recovered from resting and no target grabbed it -> return to returnSectorId if still allied
    if (
      m.wasResting &&
      m.returnSectorId &&
      m.returnSectorId !== m.standing &&
      getSectorFaction(curPilot, m.returnSectorId) === 'allied'
    ) {
      const retVi = getFleetSectorDisplayName(m.returnSectorId, 'vi');
      const retEn = getFleetSectorDisplayName(m.returnSectorId, 'en');
      const reasonVi = `Đã hồi phục GEAR, quay lại đóng quân tại ${retVi}`;
      const reasonEn = `GEAR recovered, returning to station at ${retEn}`;
      const moveRes = orderMove(
        curPilot,
        liveFleet.id,
        m.returnSectorId,
        'patrol',
        safeDay,
        adminConfig?.fleets,
        {
          source: 'auto',
          orderKind: 'wait',
          bypassPriorityCheck: true,
          skipBlockedFallback: true,
          reasonKey: 'return_after_rest',
          reasonVi,
          reasonEn,
        }
      );
      if (moveRes.ok) {
        curPilot = moveRes.pilot;
        movedThisPassIds.add(liveFleet.id);
        changed = true;
        curPilot = updateFleetSmartState(curPilot, liveFleet.id, {
          targetSectorId: m.returnSectorId,
          reasonKey: 'return_after_rest',
          reasonVi,
          reasonEn,
          updatedDay: safeDay,
        });
        continue;
      }
    }

    // Clear stale resting flag if recovered and staying put
    if (m.wasResting) {
      const baseVi = getFleetSectorDisplayName(m.standing, 'vi');
      const baseEn = getFleetSectorDisplayName(m.standing, 'en');
      const updatedPilot = updateFleetSmartState(curPilot, liveFleet.id, {
        targetSectorId: m.standing,
        reasonKey: 'return_after_rest',
        reasonVi: `Đã hồi phục GEAR, trực chiến tại ${baseVi}`,
        reasonEn: `GEAR recovered, on standby at ${baseEn}`,
        updatedDay: safeDay,
      });
      if (updatedPilot !== curPilot) {
        curPilot = updatedPilot;
        changed = true;
      }
    }
  }

  // 4) ITEM 4: Adjacent enemy base attacks ONLY through existing open-road gates
  // and NEVER leaving our base under attack.
  if (openRoadCfg.on && opts?.executeAdjacentAttack) {
    const attackersByStanding = new Map<string, Fleet[]>();
    for (const id of movableSmartIds) {
      if (
        movedThisPassIds.has(id) ||
        restingFleetIds.has(id) ||
        lockedAtAttackedIds.has(id)
      ) {
        continue;
      }
      const f = curPilot.fleets?.ally.find((fl) => fl.id === id);
      if (!f) continue;
      if (f.openRoadOff === true) continue;
      if (!isCommanderFleetMovableBySmartAuto(curPilot, f)) continue;
      const standing = getCommanderFleetStandingSector(
        curPilot,
        f,
        adminConfig
      );
      if (!standing || getSectorFaction(curPilot, standing) !== 'allied') {
        continue;
      }
      // Never attack out of a base that is under attack or besieged
      if (isAlliedSectorUnderAttackOrBesieged(curPilot, standing, adminConfig)) {
        continue;
      }
      // Cadence gate (reuse openRoadCfg.everyDays)
      if (
        f.lastOpenRoadAttackDay !== undefined &&
        safeDay - f.lastOpenRoadAttackDay < openRoadCfg.everyDays
      ) {
        continue;
      }
      // Ready gate (reuse openRoadCfg.minReadyPct)
      const rd = getGroupReadiness(f.pool, { currentDay: safeDay });
      if (rd.total <= 0 || rd.ready <= 0) continue;
      if ((rd.ready * 100) / rd.total < openRoadCfg.minReadyPct) continue;

      const list = attackersByStanding.get(standing) ?? [];
      list.push(f);
      attackersByStanding.set(standing, list);
    }

    const standingKeys = Array.from(attackersByStanding.keys()).sort();
    for (const standing of standingKeys) {
      const group = attackersByStanding.get(standing);
      if (!group || group.length === 0) continue;

      const hostileNeighbors = neighbours(standing)
        .filter((nb) => getSectorFaction(curPilot, nb) === 'hostile')
        .map((nb) => ({
          id: nb,
          avgPct: getSectorAvgSiegePct(curPilot, nb, adminConfig),
        }))
        .sort((a, b) => {
          if (a.avgPct !== b.avgPct) return a.avgPct - b.avgPct;
          return a.id.localeCompare(b.id);
        });

      const targetEnemy = hostileNeighbors[0];
      if (!targetEnemy) continue;

      const enemyVi = getFleetSectorDisplayName(targetEnemy.id, 'vi');
      const enemyEn = getFleetSectorDisplayName(targetEnemy.id, 'en');
      const attackRes = opts.executeAdjacentAttack({
        pilot: curPilot,
        blockPoint: standing,
        targetId: targetEnemy.id,
        attackers: group,
        currentDay: safeDay,
        adminConfig,
        rng,
        mode: 'smart',
        reasonVi: `Chủ động đánh căn cứ địch kề bên ${enemyVi}`,
        reasonEn: `Proactively attacking adjacent enemy base ${enemyEn}`,
      });

      if (attackRes.pilot !== curPilot) {
        curPilot = attackRes.pilot;
        changed = true;
      }
      if (attackRes.news.length > 0) {
        emittedNews.push(...attackRes.news);
      }
      if (attackRes.attacked) {
        for (const af of group) {
          curPilot = updateFleetSmartState(curPilot, af.id, {
            targetSectorId: targetEnemy.id,
            reasonKey: 'attack_adjacent',
            reasonVi: `Đánh căn cứ địch kề bên ${enemyVi}`,
            reasonEn: `Attacking adjacent enemy base ${enemyEn}`,
            updatedDay: safeDay,
          });
        }
      }
    }
  }

  return {
    pilot: curPilot,
    changed,
    news: emittedNews,
  };
}
