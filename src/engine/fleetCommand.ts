import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseRuntimeState,
  Fleet,
  FleetBattleType,
  FleetFaction,
  FleetLogEntry,
  FleetLogKind,
  FleetRole,
  Language,
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { applyBaseOwnerChange } from './baseCapture';
import {
  computeSideAutoPower,
  type AutoClashFleetEntry,
  type AutoClashFleetSidePlan,
} from './baseClashes';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import {
  applySiegeDamage,
  buildAutoClashSiegeInput,
  getBaseSiege,
  getBaseSiegeDamageTakenPct,
  getSiegePct,
  sanitizeBaseSiegeConfig,
} from './baseSiege';
import { getBaseTypeRow } from './baseTypes';
import {
  runCommanderSmartAutoPass,
  runMissionTaskForcesForDay,
  type CommanderSmartAutoOptions,
  type CommanderSmartAutoResult,
  type SmartAdjacentAttackInput,
  type SmartAdjacentAttackOutput,
} from './commanderSmartAuto';
export { runMissionTaskForcesForDay };
import { getEnemyIntelLevel } from './enemyFaction';
import {
  appendFleetLog,
  computeFleetTravelHops,
  findBlockedRoadPlan,
  fleetTotalGear,
  getCapitalAllocCeiling,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getEffectiveCommanderFleetPriority,
  getFactionNationFund,
  getFleetSectorDisplayName,
  getNationalFleets,
  getRegularGearPrice,
  hireNationalGear,
  isCommanderFleet,
  joinEscort,
  leaveEscort,
  orderMove,
  recallFleet,
  resolveFleetTaskForceMeta,
  sanitizeCommanderFleetsConfig,
  sanitizeCommanderOpenRoadConfig,
  sanitizeFleetHireConfig,
  sanitizeFleetSupportConfig,
  sanitizeFleetsConfig,
  setRole,
  splitCommanderRewardsByWeight,
  syncCapitalFleetPoolForCapGrowth,
} from './fleets';
import {
  applyAutoClashFleetLosses,
  payAutoClashCommanderReward,
  planAutoClashFleetSupport,
} from './fleetSupport';
import {
  runDailyCommanderEscortRefill,
  runMonthlyCommanderUpkeep,
} from './commanderFleets';
import { getGroupReadiness } from './gearRecovery';
import { sanitizeNationConfig } from './nationConfig';
import { sanitizeWorldTimeConfig } from './worldClock';
import { getEffectiveForceCommitManagerAuto } from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  getPilotNationBuffs,
  registerRecallFleetsToCapitalHandler,
} from './nationBuffs';
import {
  getActivePolicyEntriesForSide,
  getPolicyEffectSum,
  getPolicyGroup,
} from './nationPolicies';
import { computeRoute } from './travel';
import {
  getAdmiralPersonalityOrderScore,
  isCanVeCommanderFollower,
  isFleetMovementHiddenByAdmiral,
} from './admirals';

export type FleetPosture = 'defend' | 'attack' | 'border' | 'reserve';

const POSTURE_PRIORITY: readonly FleetPosture[] = [
  'defend',
  'attack',
  'border',
  'reserve',
];

const REASON_LABELS: Record<
  'capital_guard' | FleetPosture | 'no_posture',
  { vi: string; en: string }
> = {
  capital_guard: { vi: 'Thủ vệ Thủ đô', en: 'Capital Guard' },
  defend: { vi: 'Phòng thủ chiều sâu', en: 'Defense in Depth' },
  attack: { vi: 'Tổng tiến công', en: 'Total Offensive' },
  border: { vi: 'Cảnh giới biên phòng', en: 'Border Alert' },
  reserve: { vi: 'Phát triển hòa bình', en: 'Peaceful Development' },
  no_posture: { vi: 'Không có chủ trương', en: 'No active posture' },
};

function toBaseFaction(faction: FleetFaction): BaseFaction {
  return faction === 'ally' ? 'allied' : 'hostile';
}

function toOppBaseFaction(faction: FleetFaction): BaseFaction {
  return faction === 'ally' ? 'hostile' : 'allied';
}

export function isFleetEligibleForAutoCommand(fleet: Fleet): boolean {
  if (isCommanderFleet(fleet)) return false;
  return (
    fleet.autoOrders === true &&
    fleet.status !== 'moving' &&
    fleet.status !== 'in_battle' &&
    fleet.flagshipChangeUntil === undefined
  );
}

/**
 * Reads active posture policies for `faction` from BR-14 (`getActivePolicyEntriesForSide`),
 * deduplicated and ordered by priority: defend > attack > border > reserve.
 */
export function getActiveFleetPosturesForFaction(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'>,
  faction: FleetFaction,
  rawNationCfg?: Partial<NationConfig> | null
): FleetPosture[] {
  const side: 'allied' | 'hostile' = faction === 'ally' ? 'allied' : 'hostile';
  const entries = getActivePolicyEntriesForSide(pilot, side, rawNationCfg);
  const activeSet = new Set<FleetPosture>();
  for (const entry of entries) {
    if (getPolicyGroup(entry.def) !== 'posture') continue;
    const p = entry.def.fleetPosture;
    if (p === 'defend' || p === 'attack' || p === 'border' || p === 'reserve') {
      activeSet.add(p);
    }
  }
  return POSTURE_PRIORITY.filter((p) => activeSet.has(p));
}

/**
 * Returns average(HP%, shield%) for `sectorId` using BR-10/BR-15 baseSiege rules.
 */
export function getBaseAvgSiegePct(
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
 * Returns all sector IDs owned by `faction` that border at least one opposing base.
 */
export function getOwnFrontBases(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: FleetFaction
): string[] {
  const ownSide = toBaseFaction(faction);
  const oppSide = toOppBaseFaction(faction);
  const out: string[] = [];
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== ownSide) continue;
    if (neighbours(node.id).some((nb) => getSectorFaction(pilot, nb) === oppSide)) {
      out.push(node.id);
    }
  }
  return out;
}

export interface ThreatenedFrontBaseInfo {
  sectorId: string;
  underAttack: boolean;
  avgPct: number;
  besiegedAvgPct: number;
}

/**
 * Lists own front bases that are currently threatened (under raid OR avg(HP%, shield%) < besiegedAvgPct),
 * sorted most urgent first (under raid, then lowest avgPct).
 */
export function getThreatenedFrontBases(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: FleetFaction,
  adminConfig?: Partial<AdminConfig> | null
): ThreatenedFrontBaseInfo[] {
  const frontIds = getOwnFrontBases(pilot, faction);
  const out: ThreatenedFrontBaseInfo[] = [];
  for (const sectorId of frontIds) {
    const bs = pilot.baseStates?.[sectorId];
    const underAttack = Boolean(bs?.underAttack);
    const avgPct = getBaseAvgSiegePct(pilot, sectorId, adminConfig);
    const besiegedAvgPct = getEffectiveForceCommitManagerAuto(
      pilot,
      sectorId,
      adminConfig?.forceCommit
    ).besiegedAvgPct;
    if (underAttack || avgPct < besiegedAvgPct) {
      out.push({ sectorId, underAttack, avgPct, besiegedAvgPct });
    }
  }
  out.sort((a, b) => {
    if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
    if (a.avgPct !== b.avgPct) return a.avgPct - b.avgPct;
    return a.sectorId.localeCompare(b.sectorId);
  });
  return out;
}

export interface WeakestAdjacentEnemyTarget {
  enemySectorId: string;
  enemyAvgPct: number;
  ownStagingSectorIds: string[];
}

/**
 * Finds the weakest enemy base adjacent to any base owned by `faction` (lowest avg(HP%, shield%)),
 * along with all own bases adjacent to it that can serve as assault staging bases.
 */
export function getWeakestAdjacentEnemyTarget(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: FleetFaction,
  adminConfig?: Partial<AdminConfig> | null
): WeakestAdjacentEnemyTarget | null {
  const ownSide = toBaseFaction(faction);
  const oppSide = toOppBaseFaction(faction);
  let best: WeakestAdjacentEnemyTarget | null = null;

  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== oppSide) continue;
    const ownStaging = neighbours(node.id).filter(
      (nb) => getSectorFaction(pilot, nb) === ownSide
    );
    if (ownStaging.length === 0) continue;
    const avgPct = getBaseAvgSiegePct(pilot, node.id, adminConfig);
    if (
      !best ||
      avgPct < best.enemyAvgPct ||
      (avgPct === best.enemyAvgPct && node.id.localeCompare(best.enemySectorId) < 0)
    ) {
      best = {
        enemySectorId: node.id,
        enemyAvgPct: avgPct,
        ownStagingSectorIds: ownStaging,
      };
    }
  }
  return best;
}

function pickNearestEligibleFleet(
  pilot: PilotAccount,
  faction: FleetFaction,
  candidates: readonly Fleet[],
  targetSectorId: string,
  adminConfig?: Partial<AdminConfig> | null,
  role?: FleetRole,
  capitalId?: string | null
): { fleet: Fleet; travelCost: number } | null {
  let best: { fleet: Fleet; travelCost: number; score: number } | null = null;
  for (const fleet of candidates) {
    const route = computeRoute(
      pilot,
      faction,
      fleet.locationId,
      targetSectorId,
      fleet,
      adminConfig
    );
    const travelCost =
      route !== null
        ? route.totalDays
        : computeFleetTravelHops(pilot, faction, fleet.locationId, targetSectorId);
    if (travelCost === null) continue;
    const score = role
      ? getAdmiralPersonalityOrderScore(
          pilot,
          fleet,
          role,
          targetSectorId,
          capitalId ?? null,
          adminConfig?.admirals
        )
      : 0;
    if (
      !best ||
      score > best.score ||
      (score === best.score && travelCost < best.travelCost) ||
      (score === best.score &&
        travelCost === best.travelCost &&
        fleet.pool.ready > best.fleet.pool.ready) ||
      (score === best.score &&
        travelCost === best.travelCost &&
        fleet.pool.ready === best.fleet.pool.ready &&
        fleet.id.localeCompare(best.fleet.id) < 0)
    ) {
      best = { fleet, travelCost, score };
    }
  }
  return best ? { fleet: best.fleet, travelCost: best.travelCost } : null;
}

function issueAutoOrder(
  pilot: PilotAccount,
  faction: FleetFaction,
  fleetId: string,
  targetSectorId: string,
  role: FleetRole,
  currentDay: number,
  reasonKey: 'capital_guard' | FleetPosture | 'no_posture',
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; ordered: boolean } {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const list = pilot.fleets?.[faction] ?? [];
  const fleet = list.find((f) => f.id === fleetId);
  if (!fleet || !isFleetEligibleForAutoCommand(fleet)) {
    return { pilot, ordered: false };
  }

  // Already stationed at target with exact role -> keep assignment, no duplicate log.
  if (fleet.locationId === targetSectorId && fleet.role === role) {
    return { pilot, ordered: true };
  }

  const reason = REASON_LABELS[reasonKey];
  const orderOpts = {
    source: 'auto' as const,
    reasonVi: reason.vi,
    reasonEn: reason.en,
    reasonKey,
    logSize: cfg.fleetLogSize,
    adminConfig,
  };

  if (fleet.locationId === targetSectorId) {
    const res = setRole(pilot, fleetId, role, currentDay, cfg, orderOpts);
    return { pilot: res.pilot, ordered: res.ok };
  }

  const res = orderMove(
    pilot,
    fleetId,
    targetSectorId,
    role,
    currentDay,
    cfg,
    orderOpts
  );
  return { pilot: res.pilot, ordered: res.ok };
}

/**
 * BR-18b ITEM 1(a) / BR-15 hook: recalls nearest eligible auto fleets to `capitalId`
 * as role `'defend'` until the capital has at least `guardFleets` (default 2) fleets defending/heading to defend it.
 */
export function recallAutoFleetsForCapitalGuard(
  pilot: PilotAccount,
  faction: FleetFaction,
  capitalId: string,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  assignedIds?: Set<string>
): PilotAccount {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!cfg.switchOn || !cfg.autoCommandOn || cfg.guardFleets <= 0) {
    return pilot;
  }
  let curPilot = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const fleets = getNationalFleets(curPilot.fleets?.[faction]);
  if (fleets.length === 0 || !capitalId) return curPilot;

  const reserved = assignedIds ?? new Set<string>();
  let guardCount = 0;

  // Count fleets already defending or moving to defend the capital, and reserve them so later postures don't pull them away.
  for (const f of fleets) {
    const defendingHere =
      (f.locationId === capitalId &&
        f.status !== 'moving' &&
        f.role === 'defend') ||
      (f.status === 'moving' &&
        f.targetId === capitalId &&
        f.role === 'defend');
    if (defendingHere) {
      guardCount += 1;
      reserved.add(f.id);
    }
  }

  while (guardCount < cfg.guardFleets) {
    const currentList = getNationalFleets(curPilot.fleets?.[faction]);
    const available = currentList.filter(
      (f) => !reserved.has(f.id) && isFleetEligibleForAutoCommand(f)
    );
    const pick = pickNearestEligibleFleet(
      curPilot,
      faction,
      available,
      capitalId,
      adminConfig
    );
    if (!pick) break;
    const res = issueAutoOrder(
      curPilot,
      faction,
      pick.fleet.id,
      capitalId,
      'defend',
      currentDay,
      'capital_guard',
      adminConfig
    );
    curPilot = res.pilot;
    reserved.add(pick.fleet.id);
    if (res.ordered) {
      guardCount += 1;
    } else {
      break;
    }
  }

  return curPilot;
}

/**
 * BR-18b ITEM 1 & ITEM 3: Daily Bộ Tư lệnh pass for one faction (`'ally'` or `'enemy'`).
 * Only touches fleets with `autoOrders === true`, not `'moving'`, not `'in_battle'`, not changing flagship.
 * Order of precedence:
 *  (a) Thủ vệ Thủ đô active -> nearest fleets to capital as `'defend'` up to `guardFleets` (default 2)
 *  Then active postures in priority order: `defend` > `attack` > `border` > `reserve` (or fallback `reserve` if none active).
 */
export function runDailyFleetCommandForFaction(
  pilot: PilotAccount,
  faction: FleetFaction,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!cfg.switchOn || !cfg.autoCommandOn) return pilot;

  let curPilot = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  if (!curPilot.fleets) return curPilot;

  const safeDay = Math.max(0, Math.floor(currentDay));
  const capitalId = getCapitalSectorIdForFaction(curPilot, faction);
  const assignedIds = new Set<string>();

  const getUnassignedAuto = (): Fleet[] =>
    getNationalFleets(curPilot.fleets?.[faction]).filter(
      (f) => !assignedIds.has(f.id) && isFleetEligibleForAutoCommand(f)
    );

  // (a) Thủ vệ Thủ đô active
  const nationBuffs = getPilotNationBuffs(curPilot, adminConfig?.nationBuffs);
  const guardActive = nationBuffs[faction].guard.rank > 0;
  if (guardActive && capitalId) {
    curPilot = recallAutoFleetsForCapitalGuard(
      curPilot,
      faction,
      capitalId,
      safeDay,
      adminConfig,
      assignedIds
    );
  }

  // BR-20 ITEM 3: Cận vệ (Kai Arden) follows chỉ huy to their last/next battle base (allied only)
  if (faction === 'ally' && curPilot.lastBattleSectorId) {
    const commanderBase = curPilot.lastBattleSectorId;
    if (getSectorFaction(curPilot, commanderBase) === 'allied') {
      for (const fleet of getUnassignedAuto()) {
        if (!isCanVeCommanderFollower(curPilot, fleet, adminConfig?.admirals)) {
          continue;
        }
        const res = issueAutoOrder(
          curPilot,
          faction,
          fleet.id,
          commanderBase,
          'defend',
          safeDay,
          'defend',
          adminConfig
        );
        curPilot = res.pilot;
        assignedIds.add(fleet.id);
      }
    }
  }

  const activePostures = getActiveFleetPosturesForFaction(
    curPilot,
    faction,
    adminConfig?.nation
  );
  const posturesToRun: Array<FleetPosture | 'no_posture'> =
    activePostures.length > 0 ? activePostures : ['no_posture'];

  for (const posture of posturesToRun) {
    if (getUnassignedAuto().length === 0) break;

    if (posture === 'defend') {
      // (b) Phòng thủ chiều sâu: threatened front bases (besieged or under raid), 1 fleet per base, nearest first
      const threatened = getThreatenedFrontBases(curPilot, faction, adminConfig);
      for (const base of threatened) {
        const allFactionFleets = curPilot.fleets?.[faction] ?? [];
        const alreadyCovered = allFactionFleets.find(
          (f) =>
            (f.locationId === base.sectorId &&
              f.status !== 'moving' &&
              f.role === 'defend') ||
            (f.status === 'moving' && f.targetId === base.sectorId)
        );
        if (alreadyCovered) {
          assignedIds.add(alreadyCovered.id);
          continue;
        }
        const pick = pickNearestEligibleFleet(
          curPilot,
          faction,
          getUnassignedAuto(),
          base.sectorId,
          adminConfig,
          'defend',
          capitalId
        );
        if (!pick) continue;
        const res = issueAutoOrder(
          curPilot,
          faction,
          pick.fleet.id,
          base.sectorId,
          'defend',
          safeDay,
          'defend',
          adminConfig
        );
        curPilot = res.pilot;
        assignedIds.add(pick.fleet.id);
      }
      continue;
    }

    if (posture === 'attack') {
      // (c) Tổng tiến công: send remaining fleets as assault to our base adjacent to the weakest adjacent enemy base
      const target = getWeakestAdjacentEnemyTarget(curPilot, faction, adminConfig);
      if (!target) continue;
      for (const fleet of getUnassignedAuto()) {
        let bestStaging: { sectorId: string; cost: number } | null = null;
        for (const stagingId of target.ownStagingSectorIds) {
          const route = computeRoute(
            curPilot,
            faction,
            fleet.locationId,
            stagingId,
            fleet,
            adminConfig
          );
          const cost =
            route !== null
              ? route.totalDays
              : computeFleetTravelHops(curPilot, faction, fleet.locationId, stagingId);
          if (cost === null) continue;
          if (
            !bestStaging ||
            cost < bestStaging.cost ||
            (cost === bestStaging.cost &&
              stagingId.localeCompare(bestStaging.sectorId) < 0)
          ) {
            bestStaging = { sectorId: stagingId, cost };
          }
        }
        if (!bestStaging) continue;
        const res = issueAutoOrder(
          curPilot,
          faction,
          fleet.id,
          bestStaging.sectorId,
          'assault',
          safeDay,
          'attack',
          adminConfig
        );
        curPilot = res.pilot;
        assignedIds.add(fleet.id);
      }
      continue;
    }

    if (posture === 'border') {
      // (d) Cảnh giới biên phòng: keep 1 fleet at capital (role reserve), others as patrol at front bases
      if (capitalId) {
        const allFactionFleets = getNationalFleets(curPilot.fleets?.[faction]);
        const capitalReserveFleet = allFactionFleets.find(
          (f) =>
            (f.locationId === capitalId &&
              f.status !== 'moving' &&
              f.role === 'reserve') ||
            (f.status === 'moving' &&
              f.targetId === capitalId &&
              f.role === 'reserve')
        );
        if (capitalReserveFleet) {
          assignedIds.add(capitalReserveFleet.id);
        } else {
          const pick = pickNearestEligibleFleet(
            curPilot,
            faction,
            getUnassignedAuto(),
            capitalId,
            adminConfig,
            'reserve',
            capitalId
          );
          if (pick) {
            const res = issueAutoOrder(
              curPilot,
              faction,
              pick.fleet.id,
              capitalId,
              'reserve',
              safeDay,
              'border',
              adminConfig
            );
            curPilot = res.pilot;
            assignedIds.add(pick.fleet.id);
          }
        }
      }

      const allFrontBases = getOwnFrontBases(curPilot, faction);
      const nonCapitalFront = allFrontBases.filter((id) => id !== capitalId);
      const patrolTargets =
        nonCapitalFront.length > 0 ? nonCapitalFront : allFrontBases;
      if (patrolTargets.length === 0) continue;

      const coverage = new Map<string, number>();
      for (const id of patrolTargets) coverage.set(id, 0);
      for (const f of getNationalFleets(curPilot.fleets?.[faction])) {
        if (
          f.status !== 'moving' &&
          f.role === 'patrol' &&
          coverage.has(f.locationId)
        ) {
          coverage.set(f.locationId, (coverage.get(f.locationId) ?? 0) + 1);
          assignedIds.add(f.id);
        } else if (
          f.status === 'moving' &&
          f.targetId &&
          f.role === 'patrol' &&
          coverage.has(f.targetId)
        ) {
          coverage.set(f.targetId, (coverage.get(f.targetId) ?? 0) + 1);
        }
      }

      while (getUnassignedAuto().length > 0) {
        // Pick front base with lowest patrol coverage first
        const orderedTargets = [...patrolTargets].sort((a, b) => {
          const ca = coverage.get(a) ?? 0;
          const cb = coverage.get(b) ?? 0;
          if (ca !== cb) return ca - cb;
          return a.localeCompare(b);
        });
        let dispatched = false;
        for (const targetId of orderedTargets) {
          const remaining = getUnassignedAuto();
          if (remaining.length === 0) break;
          const pick = pickNearestEligibleFleet(
            curPilot,
            faction,
            remaining,
            targetId,
            adminConfig,
            'patrol',
            capitalId
          );
          if (!pick) continue;
          const res = issueAutoOrder(
            curPilot,
            faction,
            pick.fleet.id,
            targetId,
            'patrol',
            safeDay,
            'border',
            adminConfig
          );
          curPilot = res.pilot;
          assignedIds.add(pick.fleet.id);
          coverage.set(targetId, (coverage.get(targetId) ?? 0) + 1);
          dispatched = true;
          break;
        }
        if (!dispatched) break;
      }
      continue;
    }

    // (e) Phát triển hòa bình ('reserve') or no active posture ('no_posture'): return remaining auto fleets to capital as reserve
    if (capitalId) {
      for (const fleet of getUnassignedAuto()) {
        const res = issueAutoOrder(
          curPilot,
          faction,
          fleet.id,
          capitalId,
          'reserve',
          safeDay,
          posture,
          adminConfig
        );
        curPilot = res.pilot;
        assignedIds.add(fleet.id);
      }
    }
  }

  return curPilot;
}

/**
 * FLEET-HIRE-1 ITEM 3: Monthly AI regular GEAR hiring for one faction.
 * Player side ('ally') only runs when Bộ Tư lệnh tự điều (`autoCommandOn`) is ON;
 * enemy side runs whenever fleets & hire & aiHireEnabled are ON.
 * Once per completed world month, if below allocation ceiling and fund > keep (aiKeepFundPct% of fund),
 * spends half of (fund - keep) on national regular GEAR and logs it in fleetLog.
 */
export function runMonthlyAiFleetHireForFaction(
  pilot: PilotAccount,
  faction: FleetFaction,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);

  if (!fleetsCfg.switchOn || !hireCfg.enabled || !hireCfg.aiHireEnabled) {
    return pilot;
  }
  if (faction === 'ally' && !fleetsCfg.autoCommandOn) {
    return pilot;
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const daysPerMonth = Math.max(
    1,
    sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth
  );
  const completedWorldMonths = Math.floor((safeDay + 1e-9) / daysPerMonth);
  const prevMonth = pilot.fleets?.lastAiHireMonth?.[faction] ?? 0;
  if (completedWorldMonths <= prevMonth) {
    return pilot;
  }

  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const fleetsState = synced.fleets;
  if (!fleetsState) return pilot;

  const inFleets = getNationalFleets(fleetsState[faction]).reduce(
    (sum, f) => sum + fleetTotalGear(f),
    0
  );
  const reserve = fleetsState.reserve[faction];
  const allocCeiling = getCapitalAllocCeiling(synced, faction, fleetsCfg);
  const room = Math.max(0, allocCeiling - (inFleets + reserve));
  if (room <= 0) return pilot;

  const fund = getFactionNationFund(synced, faction);
  const keep = Math.ceil((fund * hireCfg.aiKeepFundPct) / 100);
  const spendable = fund - keep;
  if (spendable <= 0) return pilot;

  const budget = Math.floor(spendable / 2);
  const unitPrice = getRegularGearPrice('national', adminConfig);
  if (unitPrice <= 0 || budget < unitPrice) return pilot;

  const qty = Math.min(room, Math.floor(budget / unitPrice));
  if (qty < 1) return pilot;

  const hiredRes = hireNationalGear(synced, faction, qty, adminConfig, {
    source: 'auto',
    currentDay: safeDay,
  });
  if (!hiredRes.ok || !hiredRes.pilot.fleets) return pilot;

  return {
    ...hiredRes.pilot,
    fleets: {
      ...hiredRes.pilot.fleets,
      lastAiHireMonth: {
        ...(hiredRes.pilot.fleets.lastAiHireMonth ?? {}),
        [faction]: completedWorldMonths,
      },
    },
  };
}

/**
 * Runs the monthly AI regular GEAR hiring pass for both factions (`'ally'` and `'enemy'`).
 */
export function runMonthlyAiFleetHirePass(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const afterAlly = runMonthlyAiFleetHireForFaction(
    pilot,
    'ally',
    currentDay,
    adminConfig
  );
  return runMonthlyAiFleetHireForFaction(
    afterAlly,
    'enemy',
    currentDay,
    adminConfig
  );
}

// ---------------------------------------------------------------------------
// CMDR-1e: Daily commander pending-order drain, blocked-road unblock/re-pick,
// and automatic open-road attack & capture pass
// ---------------------------------------------------------------------------

function appendNewsCapped(
  existing: readonly WorldNewsEntry[] | undefined,
  incoming: readonly WorldNewsEntry[],
  newsSize: number
): WorldNewsEntry[] | undefined {
  if (incoming.length === 0) return existing ? [...existing] : undefined;
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) return [];
  const merged = [...(existing ?? []), ...incoming];
  return merged.length > cap ? merged.slice(merged.length - cap) : merged;
}

function updateCommanderFleetInPilot(
  pilot: PilotAccount,
  fleetId: string,
  updater: (f: Fleet) => Fleet
): PilotAccount {
  if (!pilot.fleets) return pilot;
  let touched = false;
  const nextAlly = pilot.fleets.ally.map((f) => {
    if (f.id !== fleetId) return f;
    touched = true;
    return updater(f);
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
 * CMDR-1e ITEM 1 (Daily): Starts each commander fleet's queued `pendingOrder`
 * on the first day the current order's effective priority no longer beats it.
 */
export function drainCommanderPendingOrdersForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !pilot.fleets) {
    return pilot;
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  let curPilot = pilot;
  const fleetIds = getCommanderFleets(pilot.fleets.ally)
    .filter((f) => f.pendingOrder !== undefined)
    .map((f) => f.id);

  for (const fleetId of fleetIds) {
    const fleet = curPilot.fleets?.ally.find((f) => f.id === fleetId);
    if (!fleet || !fleet.pendingOrder) continue;
    if (
      fleet.status === 'in_battle' ||
      fleet.status === 'joining' ||
      fleet.flagshipChangeUntil !== undefined
    ) {
      continue;
    }

    const pending = fleet.pendingOrder;
    const eff = getEffectiveCommanderFleetPriority(
      curPilot,
      fleet,
      effectiveAdminCfg
    );
    if (pending.priority > eff.priority) {
      continue;
    }

    if (pending.action === 'joinEscort') {
      if (fleet.status === 'moving') continue;
      const res = joinEscort(
        curPilot,
        [fleet.id],
        safeDay,
        effectiveAdminCfg,
        {
          priority: pending.priority,
          bypassPriorityCheck: true,
        }
      );
      if (res.ok) {
        curPilot = res.pilot;
      }
      continue;
    }

    if (pending.action === 'leaveEscort') {
      if (fleet.status !== 'escort' || !pending.targetId) continue;
      const res = leaveEscort(
        curPilot,
        fleet.id,
        pending.targetId,
        pending.role ?? 'defend',
        safeDay,
        effectiveAdminCfg,
        {
          priority: pending.priority,
          orderKind: pending.kind,
          bypassPriorityCheck: true,
          orderAction: 'leaveEscort',
        }
      );
      if (res.ok) {
        curPilot = res.pilot;
      }
      continue;
    }

    // 'move' or 'recall'
    const targetId =
      pending.targetId ??
      (pending.action === 'recall'
        ? getCapitalSectorIdForFaction(curPilot, 'ally') ?? undefined
        : undefined);
    if (!targetId) continue;
    const targetRole: FleetRole =
      pending.action === 'recall' ? 'reserve' : (pending.role ?? 'defend');

    if (fleet.status === 'escort') {
      const res = leaveEscort(
        curPilot,
        fleet.id,
        targetId,
        targetRole,
        safeDay,
        effectiveAdminCfg,
        {
          priority: pending.priority,
          orderKind: pending.kind,
          bypassPriorityCheck: true,
          orderAction: pending.action,
        }
      );
      if (res.ok) {
        curPilot = res.pilot;
      }
      continue;
    }

    if (fleet.status === 'moving') continue;
    const res = orderMove(
      curPilot,
      fleet.id,
      targetId,
      targetRole,
      safeDay,
      fleetsCfg,
      {
        adminConfig: effectiveAdminCfg,
        priority: pending.priority,
        orderKind: pending.kind,
        bypassPriorityCheck: true,
        orderAction: pending.action,
      }
    );
    if (res.ok) {
      curPilot = res.pilot;
    }
  }

  return curPilot;
}

interface ResumeOpenRoadResult {
  pilot: PilotAccount;
  resumedGoalsByFleetId: Record<string, string>;
}

/**
 * CMDR-1e ITEM 2 & ITEM 5: For every commander fleet currently executing an
 * `'openRoad'` order:
 * - If a safe route to `finalGoal.targetId` now exists -> continue original order
 *   and log `"Đường tới X đã thông, CMDR-Y đi tiếp"`.
 * - Otherwise if the closest block point or blocking base moved -> choose again.
 */
export function resumeOrRepickOpenRoadFleets(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): ResumeOpenRoadResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !pilot.fleets) {
    return { pilot, resumedGoalsByFleetId: {} };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally');
  let curPilot = pilot;
  const resumedGoalsByFleetId: Record<string, string> = {};

  const openRoadIds = getCommanderFleets(pilot.fleets.ally)
    .filter((f) => f.currentOrder?.kind === 'openRoad' && f.finalGoal)
    .map((f) => f.id);

  for (const fleetId of openRoadIds) {
    const fleet = curPilot.fleets?.ally.find((f) => f.id === fleetId);
    if (!fleet || fleet.currentOrder?.kind !== 'openRoad' || !fleet.finalGoal) {
      continue;
    }
    if (
      fleet.status === 'in_battle' ||
      fleet.status === 'escort' ||
      fleet.status === 'joining' ||
      fleet.flagshipChangeUntil !== undefined
    ) {
      continue;
    }

    const goal = fleet.finalGoal;
    const goalId =
      goal.targetId ??
      (goal.action === 'recall' ? capitalId ?? undefined : undefined);
    if (!goalId || !fleet.locationId) continue;

    // 1. Check if a route to the final goal now exists
    const directRoute = computeRoute(
      curPilot,
      'ally',
      fleet.locationId,
      goalId,
      fleet,
      effectiveAdminCfg
    );
    if (directRoute) {
      const staged =
        fleet.status === 'moving'
          ? updateCommanderFleetInPilot(curPilot, fleet.id, (f) => ({
              ...f,
              status: f.locationId === capitalId ? 'capital' : 'at_base',
              targetId: undefined,
              etaDay: undefined,
              route: undefined,
              currentLegIndex: undefined,
              legStartDay: undefined,
              moveStartDay: undefined,
              orderedBy: undefined,
              recallHomeAfterLeg: undefined,
            }))
          : curPilot;

      const moveRes = orderMove(
        staged,
        fleet.id,
        goalId,
        goal.action === 'recall' ? 'reserve' : (goal.role ?? 'defend'),
        safeDay,
        fleetsCfg,
        {
          adminConfig: effectiveAdminCfg,
          priority: goal.priority,
          orderKind: goal.kind,
          bypassPriorityCheck: true,
          skipBlockedFallback: true,
          orderAction: goal.action,
        }
      );
      if (moveRes.ok) {
        const goalVi = getFleetSectorDisplayName(goalId, 'vi');
        const goalEn = getFleetSectorDisplayName(goalId, 'en');
        const reopenLog: FleetLogEntry = {
          day: safeDay,
          faction: 'ally',
          fleetId: fleet.id,
          kind: 'order_auto',
          params: {
            openRoadResumed: true,
            fleetName: fleet.name,
            goalId,
            goalNameVi: goalVi,
            goalNameEn: goalEn,
          },
          textVi: `Đường tới ${goalVi} đã thông, ${fleet.name} đi tiếp`,
          textEn: `Road to ${goalEn} is open, ${fleet.name} continues`,
        };
        curPilot = {
          ...moveRes.pilot,
          fleetLog: appendFleetLog(
            moveRes.pilot.fleetLog,
            [reopenLog],
            fleetsCfg.fleetLogSize
          ),
        };
        resumedGoalsByFleetId[fleet.id] = goalId;
      }
      continue;
    }

    // 2. Road still cut off — check if block point or blocking base moved
    const blockPlan = findBlockedRoadPlan(
      curPilot,
      fleet.locationId,
      goalId,
      fleet,
      effectiveAdminCfg
    );
    if (!blockPlan) continue;

    const currentHoldTarget =
      fleet.status === 'moving' && fleet.targetId
        ? fleet.targetId
        : fleet.locationId;
    if (
      blockPlan.blockBaseId === currentHoldTarget &&
      blockPlan.blockedBy === fleet.blockedBy
    ) {
      continue;
    }

    const blockBaseVi = getFleetSectorDisplayName(blockPlan.blockBaseId, 'vi');
    const blockBaseEn = getFleetSectorDisplayName(blockPlan.blockBaseId, 'en');
    const blockerVi = getFleetSectorDisplayName(blockPlan.blockedBy, 'vi');
    const blockerEn = getFleetSectorDisplayName(blockPlan.blockedBy, 'en');
    const goalVi = getFleetSectorDisplayName(goalId, 'vi');
    const goalEn = getFleetSectorDisplayName(goalId, 'en');

    curPilot = updateCommanderFleetInPilot(curPilot, fleet.id, (f) => {
      if (blockPlan.route.legs.length === 0) {
        return {
          ...f,
          role: 'defend',
          status: blockPlan.blockBaseId === capitalId ? 'capital' : 'at_base',
          locationId: blockPlan.blockBaseId,
          targetId: undefined,
          etaDay: undefined,
          route: undefined,
          currentLegIndex: undefined,
          legStartDay: undefined,
          moveStartDay: undefined,
          orderedBy: undefined,
          recallHomeAfterLeg: undefined,
          blockedBy: blockPlan.blockedBy,
          lastOpenRoadAttackDay: undefined,
        };
      }
      return {
        ...f,
        role: 'defend',
        status: 'moving',
        targetId: blockPlan.blockBaseId,
        etaDay: safeDay + blockPlan.route.totalDays,
        route: blockPlan.route.legs,
        currentLegIndex: 0,
        legStartDay: safeDay,
        moveStartDay: safeDay,
        orderedBy: 'commander',
        recallHomeAfterLeg: undefined,
        blockedBy: blockPlan.blockedBy,
        lastOpenRoadAttackDay: undefined,
      };
    });

    const repickLog: FleetLogEntry = {
      day: safeDay,
      faction: 'ally',
      fleetId: fleet.id,
      kind: 'order_auto',
      params: {
        openRoadRepick: true,
        fleetName: fleet.name,
        blockBaseId: blockPlan.blockBaseId,
        blockedBy: blockPlan.blockedBy,
        goalId,
      },
      textVi: `Điểm chặn tới ${goalVi} đổi sang ${blockerVi} — ${fleet.name} chuyển tới ${blockBaseVi}`,
      textEn: `Block point to ${goalEn} shifted to ${blockerEn} — ${fleet.name} moves to ${blockBaseEn}`,
    };
    curPilot = {
      ...curPilot,
      fleetLog: appendFleetLog(
        curPilot.fleetLog,
        [repickLog],
        fleetsCfg.fleetLogSize
      ),
    };
  }

  return { pilot: curPilot, resumedGoalsByFleetId };
}

export interface OpenRoadPassOptions {
  rng?: () => number;
  skipWorldNewsAppend?: boolean;
}

export interface OpenRoadPassResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * CMDR-1e ITEM 4 & ITEM 5: Daily open-road attack pass for blocked commander fleets.
 * Every `everyDays`, per block point with blocked commander fleets (and global/per-fleet switches ON):
 * - Attackers = those blocked commander fleets (+ posted national 'assault' fleets when `help` is on),
 *   each meeting `ready >= minReadyPct %` of its total GEAR.
 * - Target = `blockedBy` only while adjacent and hostile (neutral -> no attack, report).
 * - Win chance = our fleet power / (ours + enemy base auto power + enemy posted fleets).
 * - Below `minWinPct` -> hold ("chưa đủ quân").
 * - Win -> 100% siege damage like a raid; broken non-capital enemy base is captured via
 *   `applyBaseOwnerChange(..., 'fleet_open_road')`; enemy capital is damaged but never captured.
 * - Lose -> fleet losses only.
 * - Rewards follow `payAutoClashCommanderReward`.
 * - After capture -> re-check route the same day and continue original order.
 */
export interface CommanderAdjacentAttackInput {
  pilot: PilotAccount;
  blockPoint: string;
  targetId: string;
  attackers: Fleet[];
  currentDay: number;
  adminConfig?: Partial<AdminConfig> | null;
  rng: () => number;
  mode: 'openRoad' | 'smart';
  reasonVi?: string;
  reasonEn?: string;
}

export interface CommanderAdjacentAttackResult {
  pilot: PilotAccount;
  attacked: boolean;
  news: WorldNewsEntry[];
}

/**
 * CMDR-1e / CMDR-AUTO-1: Shared execution path for commander adjacent enemy base attacks.
 * Enforces open-road ready & win-chance gates (`minReadyPct`, `minWinPct`), applies battle losses,
 * pays CR/WP/EXP rewards, deals 100% siege damage (protecting enemy capital), and emits 1 fleet log line.
 */
export function executeCommanderAdjacentAttack(
  input: CommanderAdjacentAttackInput
): CommanderAdjacentAttackResult {
  const {
    blockPoint,
    targetId,
    attackers,
    currentDay,
    adminConfig,
    rng,
    mode,
    reasonVi,
    reasonEn,
  } = input;
  let curPilot = input.pilot;
  if (!curPilot.fleets || attackers.length === 0) {
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const openRoadCfg = sanitizeCommanderOpenRoadConfig(cmdrCfg.openRoad);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !openRoadCfg.on) {
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const siegeCfg = sanitizeBaseSiegeConfig(adminConfig?.baseSiege);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const baseTypesCfg = adminConfig?.baseTypes;
  const baseCaptureCfg = adminConfig?.baseCapture;
  const baseBuffsCfg = adminConfig?.baseBuffs;
  const nationBuffsCfg = adminConfig?.nationBuffs;
  const curMonth = Math.max(1, Math.floor(curPilot.campaignMonth ?? 1));
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
    baseLife: baseLifeCfg,
    baseSiege: siegeCfg,
    nation: nationCfg,
  };

  if (!neighbours(blockPoint).includes(targetId)) {
    return { pilot: curPilot, attacked: false, news: [] };
  }
  const targetNode = getMapNodeById(targetId);
  if (!targetNode || getSectorFaction(curPilot, targetId) !== 'hostile') {
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const meetsReadyGate = (f: Fleet): boolean => {
    const rd = getGroupReadiness(f.pool, { currentDay: safeDay });
    if (rd.total <= 0 || rd.ready <= 0) return false;
    return (rd.ready * 100) / rd.total >= openRoadCfg.minReadyPct;
  };

  const readyCmdrAttackers = attackers.filter(meetsReadyGate);
  if (readyCmdrAttackers.length === 0) {
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const helperNationalAttackers: Fleet[] = openRoadCfg.help
    ? getNationalFleets(curPilot.fleets.ally).filter(
        (f) =>
          (f.status === 'at_base' || f.status === 'capital') &&
          f.locationId === blockPoint &&
          f.role === 'assault' &&
          meetsReadyGate(f)
      )
    : [];

  const allAttackers: Fleet[] = [
    ...readyCmdrAttackers,
    ...helperNationalAttackers,
  ];
  const allyEntries: AutoClashFleetEntry[] = [];
  let totalGearSent = 0;
  let nationalGearSent = 0;
  let cmdrGearSent = 0;
  let ourPower = 0;
  for (const f of allAttackers) {
    const sent = Math.max(0, Math.floor(f.pool.ready));
    if (sent <= 0) continue;
    const isCmdr = isCommanderFleet(f);
    const power =
      sent *
      (isCmdr ? supportCfg.commanderPowerPerGear : supportCfg.powerPerGear);
    allyEntries.push({
      fleetId: f.id,
      fleetName: f.name,
      faction: 'ally',
      kind: isCmdr ? 'commander' : 'national',
      sent,
      power,
    });
    totalGearSent += sent;
    if (isCmdr) cmdrGearSent += sent;
    else nationalGearSent += sent;
    ourPower += power;
  }
  if (cmdrGearSent <= 0 || ourPower <= 0) {
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const allyPlan: AutoClashFleetSidePlan = {
    entries: allyEntries,
    totalGearSent,
    nationalGearSent,
    cmdrGearSent,
    totalPower: ourPower,
  };

  const targetBase: BaseRuntimeState = curPilot.baseStates?.[targetId] ?? {
    faction: 'hostile',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
  };
  const enemyAutoPower = targetBase.life
    ? computeSideAutoPower(
        targetNode.baseType,
        targetBase.life,
        'hostile',
        baseLifeCfg,
        safeDay,
        baseTypesCfg,
        targetNode.baseTypeVariant
      )
    : 25;
  const enemyFleetPlan = planAutoClashFleetSupport(
    curPilot,
    'enemy',
    targetId,
    'defend',
    effectiveAdminCfg
  );
  const enemyTotalPower = enemyAutoPower + enemyFleetPlan.totalPower;
  const winChance = ourPower / (ourPower + enemyTotalPower);
  const winPct = winChance * 100;

  // Mark cadence day on participating commander fleets
  for (const f of readyCmdrAttackers) {
    curPilot = updateCommanderFleetInPilot(curPilot, f.id, (fl) => ({
      ...fl,
      lastOpenRoadAttackDay: safeDay,
    }));
  }

  const blockVi = getFleetSectorDisplayName(blockPoint, 'vi');
  const blockEn = getFleetSectorDisplayName(blockPoint, 'en');
  const targetVi = getFleetSectorDisplayName(targetId, 'vi');
  const targetEn = getFleetSectorDisplayName(targetId, 'en');

  // Win chance gate: below minWinPct -> block attack
  if (winPct < openRoadCfg.minWinPct) {
    if (mode === 'openRoad') {
      const pctRounded = Math.round(winPct);
      const holdLogs: FleetLogEntry[] = readyCmdrAttackers.map((f) => ({
        day: safeDay,
        faction: 'ally',
        fleetId: f.id,
        kind: 'order_auto',
        params: {
          openRoadHold: true,
          fleetName: f.name,
          blockBaseId: blockPoint,
          targetId,
          winPct: pctRounded,
          minWinPct: openRoadCfg.minWinPct,
        },
        textVi: `${f.name} giữ ${blockVi} chưa đánh ${targetVi} (chưa đủ quân: ${pctRounded}% < ${openRoadCfg.minWinPct}%)`,
        textEn: `${f.name} holds ${blockEn} against ${targetEn} (not enough forces: ${pctRounded}% < ${openRoadCfg.minWinPct}%)`,
      }));
      curPilot = {
        ...curPilot,
        fleetLog: appendFleetLog(
          curPilot.fleetLog,
          holdLogs,
          fleetsCfg.fleetLogSize
        ),
      };
    }
    return { pilot: curPilot, attacked: false, news: [] };
  }

  const emittedNews: WorldNewsEntry[] = [];
  const won = rng() < winChance;
  const attackerFleetLabel =
    readyCmdrAttackers.length === 1
      ? readyCmdrAttackers[0].name
      : readyCmdrAttackers.map((f) => f.name).join(', ');
  const defenderCount =
    Math.max(
      0,
      targetBase.life?.garrison.ready ??
        targetNode.squadSize ??
        getBaseTypeRow(
          targetNode.baseType,
          baseTypesCfg,
          targetNode.baseTypeVariant
        ).defenseSquad
    ) + enemyFleetPlan.totalGearSent;
  const attackerLv = Math.max(
    1,
    curPilot.gears?.[curPilot.activeGearId]?.level ?? targetNode.baseLevel ?? 1
  );

  // Apply fleet losses (both sides)
  const allyLossRes = applyAutoClashFleetLosses(
    curPilot,
    allyPlan,
    won,
    'skirmish',
    targetId,
    safeDay,
    effectiveAdminCfg
  );
  curPilot = allyLossRes.pilot;
  let totalAllyLostGear = 0;
  for (const lost of Object.values(allyLossRes.damagedByFleetId)) {
    totalAllyLostGear += Math.max(0, Math.floor(lost));
  }

  let enemyFleetRemoved = 0;
  if (enemyFleetPlan.totalGearSent > 0) {
    const enemyLossRes = applyAutoClashFleetLosses(
      curPilot,
      enemyFleetPlan,
      !won,
      'raid',
      targetId,
      safeDay,
      effectiveAdminCfg
    );
    curPilot = enemyLossRes.pilot;
    for (const lost of Object.values(enemyLossRes.damagedByFleetId)) {
      enemyFleetRemoved += Math.max(0, Math.floor(lost));
    }
  }

  const attackBattleType: FleetBattleType =
    mode === 'openRoad' ? 'open_road' : 'attack';

  // Pay commander GEAR auto-fight reward (skipFleetLog: true so structured battle entries below do not double count)
  const rewardRes = payAutoClashCommanderReward(
    curPilot,
    {
      allyPlan,
      totalGearSent: allyPlan.totalGearSent,
      sectorId: targetId,
      day: safeDay,
      won,
      enemyCount: Math.max(1, defenderCount),
      enemyLevel: attackerLv,
      enemyDestroyed: won ? Math.max(1, defenderCount) : enemyFleetRemoved,
      battleType: attackBattleType,
      skipFleetLog: true,
    },
    effectiveAdminCfg
  );
  curPilot = rewardRes.pilot;
  const paidParams = {
    paidCr: rewardRes.paidCr,
    paidWp: rewardRes.paidWp,
    paidExp: rewardRes.paidExp,
  };

  const sentByFleetId = new Map<string, number>();
  for (const e of allyPlan.entries) {
    if (e.kind !== 'commander') continue;
    sentByFleetId.set(
      e.fleetId,
      (sentByFleetId.get(e.fleetId) ?? 0) + Math.max(1, Math.floor(e.sent))
    );
  }
  const attackerSplits = splitCommanderRewardsByWeight(
    readyCmdrAttackers.map((fl) => ({
      fleetId: fl.id,
      fleetName: fl.name,
      weight: Math.max(1, sentByFleetId.get(fl.id) ?? 1),
    })),
    {
      cr: rewardRes.paidCr,
      wp: rewardRes.paidWp,
      exp: rewardRes.paidExp,
    }
  );

  const smartTagVi = reasonVi || `đánh căn cứ địch kề bên ${targetVi}`;
  const smartTagEn = reasonEn || `attacking adjacent enemy base ${targetEn}`;

  if (!won) {
    const loseLogs: FleetLogEntry[] = attackerSplits.map((item) => {
      const tfMeta = resolveFleetTaskForceMeta(curPilot, item.fleetId);
      return {
        day: safeDay,
        faction: 'ally',
        fleetId: item.fleetId,
        kind: 'battle',
        params: {
          ...(mode === 'openRoad' ? { openRoad: true } : { smartAuto: true }),
          outcome: 'lose',
          fleetName: item.fleetName,
          sectorId: targetId,
          lostGear: totalAllyLostGear,
          paidCr: item.cr,
          paidWp: item.wp,
          paidExp: item.exp,
          ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
        },
        textVi:
          mode === 'smart'
            ? `${attackerFleetLabel} ${smartTagVi}: thua, mất ${totalAllyLostGear} GEAR (đang sửa)`
            : `${attackerFleetLabel} đánh ${targetVi} mở đường: thua, mất ${totalAllyLostGear} GEAR (đang sửa)`,
        textEn:
          mode === 'smart'
            ? `${attackerFleetLabel} (${smartTagEn}): defeat, lost ${totalAllyLostGear} GEAR (repairing)`
            : `${attackerFleetLabel} attacked ${targetEn} to open the road: defeat, lost ${totalAllyLostGear} GEAR (repairing)`,
        battle: {
          day: safeDay,
          fleetId: item.fleetId,
          fleetName: item.fleetName,
          ...tfMeta,
          baseId: targetId,
          battleType: attackBattleType,
          won: false,
          cr: item.cr,
          wp: item.wp,
          exp: item.exp,
        },
      };
    });
    curPilot = {
      ...curPilot,
      fleetLog: appendFleetLog(
        curPilot.fleetLog,
        loseLogs,
        fleetsCfg.fleetLogSize
      ),
    };
    emittedNews.push({
      day: safeDay,
      kind: 'fleet',
      sectorId: targetId,
      otherId: blockPoint,
      params: {
        type: 'open_road_lose',
        fleetName: attackerFleetLabel,
        lostGear: totalAllyLostGear,
        ...paidParams,
      },
    });
    return { pilot: curPilot, attacked: true, news: emittedNews };
  }

  // Win: 100% siege damage like an expired raid
  const latestTargetBase = curPilot.baseStates?.[targetId] ?? targetBase;
  const beforeSiege = getBaseSiege(
    latestTargetBase,
    targetNode.baseType,
    siegeCfg,
    baseLifeCfg,
    baseTypesCfg,
    targetNode.baseTypeVariant
  );
  const siegeDmg = applySiegeDamage(
    buildAutoClashSiegeInput({
      attackerCount: Math.max(1, allyPlan.totalGearSent),
      defenderCount,
      attackerGearLevel: attackerLv,
      siege: beforeSiege,
      siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
        latestTargetBase,
        targetNode.baseType,
        baseLifeCfg,
        baseTypesCfg,
        targetNode.baseTypeVariant
      ),
      siegeDealtPct: getPolicyEffectSum(
        curPilot,
        'allied',
        'siegeDealtPct',
        nationCfg
      ),
      scalePct: 100,
    }),
    siegeCfg
  );

  const isEnemyCapital = targetNode.baseType === 'capital';
  let captured = false;
  let shieldAfter = siegeDmg.shield;
  let hpAfter = siegeDmg.hp;

  if (isEnemyCapital) {
    hpAfter = siegeDmg.broken ? 1 : Math.max(1, siegeDmg.hp);
    curPilot = {
      ...curPilot,
      baseStates: {
        ...curPilot.baseStates,
        [targetId]: {
          ...latestTargetBase,
          status: 'damaged',
          repairMonthsRemaining: 0,
          siegeShield: siegeDmg.shield,
          siegeHp: hpAfter,
          siegeMaxSnapshot: {
            hp: beforeSiege.maxHp,
            shield: beforeSiege.maxShield,
          },
          lastAttackedMonth: curMonth,
        },
      },
    };
  } else if (siegeDmg.broken) {
    captured = true;
    shieldAfter = 0;
    hpAfter = 0;
    const capRes = applyBaseOwnerChange(
      curPilot,
      targetId,
      'allied',
      safeDay,
      'fleet_open_road',
      {
        baseCaptureCfg,
        baseSiegeCfg: siegeCfg,
        baseLifeCfg,
        baseTypesCfg,
        baseBuffsCfg,
        nationCfg,
        nationBuffsCfg,
        month: curMonth,
        skipWorldNewsAppend: true,
      }
    );
    curPilot = capRes.pilot;
    if (capRes.news.length > 0) {
      emittedNews.push(...capRes.news);
    }
  } else {
    curPilot = {
      ...curPilot,
      baseStates: {
        ...curPilot.baseStates,
        [targetId]: {
          ...latestTargetBase,
          status: 'damaged',
          repairMonthsRemaining: 0,
          siegeShield: siegeDmg.shield,
          siegeHp: siegeDmg.hp,
          siegeMaxSnapshot: {
            hp: beforeSiege.maxHp,
            shield: beforeSiege.maxShield,
          },
          lastAttackedMonth: curMonth,
        },
      },
    };
  }

  const shieldLost = Math.max(0, Math.round(beforeSiege.shield - shieldAfter));
  const hpLost = Math.max(0, Math.round(beforeSiege.hp - hpAfter));

  if (captured) {
    let resumedGoalId: string | undefined;
    if (mode === 'openRoad') {
      const resumeRes = resumeOrRepickOpenRoadFleets(
        curPilot,
        safeDay,
        effectiveAdminCfg
      );
      curPilot = resumeRes.pilot;
      resumedGoalId =
        readyCmdrAttackers
          .map((f) => resumeRes.resumedGoalsByFleetId[f.id])
          .find((id): id is string => Boolean(id)) ??
        Object.values(resumeRes.resumedGoalsByFleetId)[0];
    }

    const goalVi = resumedGoalId
      ? getFleetSectorDisplayName(resumedGoalId, 'vi')
      : '';
    const goalEn = resumedGoalId
      ? getFleetSectorDisplayName(resumedGoalId, 'en')
      : '';
    const capLogs: FleetLogEntry[] = attackerSplits.map((item) => {
      const tfMeta = resolveFleetTaskForceMeta(curPilot, item.fleetId);
      return {
        day: safeDay,
        faction: 'ally',
        fleetId: item.fleetId,
        kind: 'battle',
        params: {
          ...(mode === 'openRoad' ? { openRoad: true } : { smartAuto: true }),
          outcome: 'capture',
          fleetName: item.fleetName,
          sectorId: targetId,
          ...(resumedGoalId ? { goalId: resumedGoalId } : {}),
          paidCr: item.cr,
          paidWp: item.wp,
          paidExp: item.exp,
          ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
        },
        textVi:
          mode === 'smart'
            ? `${attackerFleetLabel} ${smartTagVi}: đã chiếm ${targetVi}`
            : resumedGoalId
              ? `Đã chiếm ${targetVi}, đường tới ${goalVi} đã thông`
              : `${attackerFleetLabel} đã chiếm ${targetVi} mở đường`,
        textEn:
          mode === 'smart'
            ? `${attackerFleetLabel} (${smartTagEn}): captured ${targetEn}`
            : resumedGoalId
              ? `Captured ${targetEn}, road to ${goalEn} is open`
              : `${attackerFleetLabel} captured ${targetEn} to open the road`,
        battle: {
          day: safeDay,
          fleetId: item.fleetId,
          fleetName: item.fleetName,
          ...tfMeta,
          baseId: targetId,
          battleType: attackBattleType,
          won: true,
          cr: item.cr,
          wp: item.wp,
          exp: item.exp,
        },
      };
    });
    curPilot = {
      ...curPilot,
      fleetLog: appendFleetLog(
        curPilot.fleetLog,
        capLogs,
        fleetsCfg.fleetLogSize
      ),
    };
    emittedNews.push({
      day: safeDay,
      kind: 'fleet',
      sectorId: targetId,
      ...(resumedGoalId ? { otherId: resumedGoalId } : {}),
      params: {
        type: 'open_road_capture',
        fleetName: attackerFleetLabel,
        roadOpen: Boolean(resumedGoalId),
        ...(resumedGoalId ? { goalId: resumedGoalId } : {}),
        ...paidParams,
      },
    });
  } else {
    const dmgTextVi =
      shieldLost > 0 && hpLost > 0
        ? `khiên −${shieldLost}, HP −${hpLost}`
        : shieldLost > 0
          ? `khiên −${shieldLost}`
          : `HP −${hpLost}`;
    const dmgTextEn =
      shieldLost > 0 && hpLost > 0
        ? `shield −${shieldLost}, HP −${hpLost}`
        : shieldLost > 0
          ? `shield −${shieldLost}`
          : `HP −${hpLost}`;
    const winLogs: FleetLogEntry[] = attackerSplits.map((item) => {
      const tfMeta = resolveFleetTaskForceMeta(curPilot, item.fleetId);
      return {
        day: safeDay,
        faction: 'ally',
        fleetId: item.fleetId,
        kind: 'battle',
        params: {
          ...(mode === 'openRoad' ? { openRoad: true } : { smartAuto: true }),
          outcome: 'win',
          fleetName: item.fleetName,
          sectorId: targetId,
          shieldLost,
          hpLost,
          isCapital: isEnemyCapital,
          paidCr: item.cr,
          paidWp: item.wp,
          paidExp: item.exp,
          ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
        },
        textVi:
          mode === 'smart'
            ? `${attackerFleetLabel} ${smartTagVi}: thắng, ${dmgTextVi}`
            : `${attackerFleetLabel} đánh ${targetVi} mở đường: thắng, ${dmgTextVi}`,
        textEn:
          mode === 'smart'
            ? `${attackerFleetLabel} (${smartTagEn}): victory, ${dmgTextEn}`
            : `${attackerFleetLabel} attacked ${targetEn} to open the road: victory, ${dmgTextEn}`,
        battle: {
          day: safeDay,
          fleetId: item.fleetId,
          fleetName: item.fleetName,
          ...tfMeta,
          baseId: targetId,
          battleType: attackBattleType,
          won: true,
          cr: item.cr,
          wp: item.wp,
          exp: item.exp,
        },
      };
    });
    curPilot = {
      ...curPilot,
      fleetLog: appendFleetLog(
        curPilot.fleetLog,
        winLogs,
        fleetsCfg.fleetLogSize
      ),
    };
    emittedNews.push({
      day: safeDay,
      kind: 'fleet',
      sectorId: targetId,
      otherId: blockPoint,
      params: {
        type: 'open_road_win',
        fleetName: attackerFleetLabel,
        shieldLost,
        hpLost,
        isCapital: isEnemyCapital,
        ...paidParams,
      },
    });
  }

  return { pilot: curPilot, attacked: true, news: emittedNews };
}

/**
 * CMDR-AUTO-1: Daily smart-auto pass for Commander fleets in `'smart'` mode,
 * reusing `executeCommanderAdjacentAttack` (existing open-road gates) for adjacent attacks.
 */
export function runCommanderSmartAutoForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: Omit<CommanderSmartAutoOptions, 'executeAdjacentAttack'>
): CommanderSmartAutoResult {
  const missionRes = runMissionTaskForcesForDay(pilot, currentDay, adminConfig);
  const res = runCommanderSmartAutoPass(
    missionRes.pilot,
    currentDay,
    adminConfig,
    {
      ...opts,
      executeAdjacentAttack: (
        atkInput: SmartAdjacentAttackInput
      ): SmartAdjacentAttackOutput =>
        executeCommanderAdjacentAttack({
          ...atkInput,
          mode: 'smart',
        }),
    }
  );
  let nextPilot = res.pilot;
  if (!opts?.skipWorldNewsAppend && res.news.length > 0) {
    const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
    const nextWorldNews = appendNewsCapped(
      nextPilot.worldNews,
      res.news,
      baseLifeCfg.newsSize
    );
    nextPilot = {
      ...nextPilot,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    };
  }
  return {
    pilot: nextPilot,
    changed: missionRes.changed || res.changed,
    news: res.news,
  };
}

export function runDailyCommanderOpenRoadPass(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: OpenRoadPassOptions
): OpenRoadPassResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const openRoadCfg = sanitizeCommanderOpenRoadConfig(cmdrCfg.openRoad);
  if (
    !fleetsCfg.switchOn ||
    !cmdrCfg.switchOn ||
    !openRoadCfg.on ||
    !pilot.fleets
  ) {
    return { pilot, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const rng = opts?.rng ?? Math.random;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);

  let curPilot = pilot;
  const emittedNews: WorldNewsEntry[] = [];

  // Collect block-point groups of stationed commander fleets with an active 'openRoad' order.
  const groupKeys: string[] = [];
  const groupMeta = new Map<string, { blockPoint: string; targetId: string }>();
  for (const f of getCommanderFleets(pilot.fleets.ally)) {
    if (f.currentOrder?.kind !== 'openRoad') continue;
    if (f.status !== 'at_base' && f.status !== 'capital') continue;
    if (f.openRoadOff === true) continue;
    if (!f.locationId || !f.blockedBy) continue;
    if (getSectorFaction(curPilot, f.locationId) !== 'allied') continue;
    const key = `${f.locationId}::${f.blockedBy}`;
    if (!groupMeta.has(key)) {
      groupMeta.set(key, { blockPoint: f.locationId, targetId: f.blockedBy });
      groupKeys.push(key);
    }
  }
  groupKeys.sort();

  for (const key of groupKeys) {
    const meta = groupMeta.get(key);
    if (!meta) continue;
    const { blockPoint, targetId } = meta;
    if (!curPilot.fleets) break;
    if (getSectorFaction(curPilot, blockPoint) !== 'allied') continue;

    // Re-read current eligible blocked commander fleets at this block point targeting targetId
    const cmdrHolders = getCommanderFleets(curPilot.fleets.ally).filter(
      (f) =>
        f.currentOrder?.kind === 'openRoad' &&
        (f.status === 'at_base' || f.status === 'capital') &&
        f.openRoadOff !== true &&
        f.locationId === blockPoint &&
        f.blockedBy === targetId
    );
    if (cmdrHolders.length === 0) continue;

    // Cadence gate: every `everyDays`
    const dueHolders = cmdrHolders.filter(
      (f) =>
        f.lastOpenRoadAttackDay === undefined ||
        safeDay - f.lastOpenRoadAttackDay >= openRoadCfg.everyDays
    );
    if (dueHolders.length === 0) continue;

    // Adjacency check
    if (!neighbours(blockPoint).includes(targetId)) continue;

    const targetFaction = getSectorFaction(curPilot, targetId);
    const targetNode = getMapNodeById(targetId);
    const targetVi = getFleetSectorDisplayName(targetId, 'vi');
    const targetEn = getFleetSectorDisplayName(targetId, 'en');
    const blockVi = getFleetSectorDisplayName(blockPoint, 'vi');
    const blockEn = getFleetSectorDisplayName(blockPoint, 'en');
    const primaryFleetName =
      dueHolders.length === 1
        ? dueHolders[0].name
        : dueHolders.map((f) => f.name).join(', ');

    // Neutral blocker: no attack, report.
    if (targetFaction === 'neutral') {
      const neutralLogs: FleetLogEntry[] = dueHolders.map((f) => ({
        day: safeDay,
        faction: 'ally',
        fleetId: f.id,
        kind: 'order_auto',
        params: {
          openRoadNeutral: true,
          fleetName: f.name,
          blockBaseId: blockPoint,
          targetId,
        },
        textVi: `${f.name} bị ${targetVi} (trung lập) chặn đường tại ${blockVi} — không tấn công`,
        textEn: `${f.name} blocked by neutral ${targetEn} at ${blockEn} — holding fire`,
      }));
      for (const f of dueHolders) {
        curPilot = updateCommanderFleetInPilot(curPilot, f.id, (fl) => ({
          ...fl,
          lastOpenRoadAttackDay: safeDay,
        }));
      }
      curPilot = {
        ...curPilot,
        fleetLog: appendFleetLog(
          curPilot.fleetLog,
          neutralLogs,
          fleetsCfg.fleetLogSize
        ),
      };
      emittedNews.push({
        day: safeDay,
        kind: 'fleet',
        sectorId: targetId,
        otherId: blockPoint,
        params: {
          type: 'open_road_neutral',
          fleetName: primaryFleetName,
          blockBaseId: blockPoint,
        },
      });
      continue;
    }

    // Only attack while enemy-held
    if (targetFaction !== 'hostile' || !targetNode) continue;

    const atkRes = executeCommanderAdjacentAttack({
      pilot: curPilot,
      blockPoint,
      targetId,
      attackers: dueHolders,
      currentDay: safeDay,
      adminConfig,
      rng,
      mode: 'openRoad',
    });
    curPilot = atkRes.pilot;
    if (atkRes.news.length > 0) {
      emittedNews.push(...atkRes.news);
    }
  }

  if (!opts?.skipWorldNewsAppend && emittedNews.length > 0) {
    const nextWorldNews = appendNewsCapped(
      curPilot.worldNews,
      emittedNews,
      baseLifeCfg.newsSize
    );
    curPilot = {
      ...curPilot,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    };
  }

  return { pilot: curPilot, news: emittedNews };
}

export interface DailyFleetCommandPassOptions {
  rng?: () => number;
  skipWorldNewsAppend?: boolean;
}

export interface DailyFleetCommandPassResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * Runs the daily Bộ Tư lệnh pass for both factions (`'ally'` and `'enemy'`),
 * monthly AI regular GEAR hiring (FLEET-HIRE-1), commander upkeep/escort refill,
 * plus CMDR-1e daily priority queue drain, blocked-road unblock/re-pick, and open-road attacks.
 */
export function runDailyFleetCommandPassWithEvents(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: DailyFleetCommandPassOptions
): DailyFleetCommandPassResult {
  const afterAlly = runDailyFleetCommandForFaction(
    pilot,
    'ally',
    currentDay,
    adminConfig
  );
  const afterEnemy = runDailyFleetCommandForFaction(
    afterAlly,
    'enemy',
    currentDay,
    adminConfig
  );
  const afterHire = runMonthlyAiFleetHirePass(afterEnemy, currentDay, adminConfig);
  const afterUpkeep = runMonthlyCommanderUpkeep(
    afterHire,
    currentDay,
    adminConfig
  ).pilot;
  const afterEscortRefill = runDailyCommanderEscortRefill(
    afterUpkeep,
    currentDay,
    adminConfig
  );
  const afterPendingDrain = drainCommanderPendingOrdersForDay(
    afterEscortRefill,
    currentDay,
    adminConfig
  );
  const afterUnblockCheck = resumeOrRepickOpenRoadFleets(
    afterPendingDrain,
    currentDay,
    adminConfig
  ).pilot;
  const afterSmart = runCommanderSmartAutoForDay(
    afterUnblockCheck,
    currentDay,
    adminConfig,
    opts
  );
  const afterOpenRoad = runDailyCommanderOpenRoadPass(
    afterSmart.pilot,
    currentDay,
    adminConfig,
    opts
  );
  return {
    pilot: afterOpenRoad.pilot,
    news: [...afterSmart.news, ...afterOpenRoad.news],
  };
}

/**
 * Runs the daily Bộ Tư lệnh pass for both factions (`'ally'` and `'enemy'`),
 * plus monthly AI regular GEAR hiring (FLEET-HIRE-1) and CMDR-1e commander open-road pass.
 */
export function runDailyFleetCommandPass(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: DailyFleetCommandPassOptions
): PilotAccount {
  return runDailyFleetCommandPassWithEvents(
    pilot,
    currentDay,
    adminConfig,
    opts
  ).pilot;
}

// ---------------------------------------------------------------------------
// ITEM 3: Enemy moving fleet intel view for BR-21 UI
// ---------------------------------------------------------------------------

export interface EnemyFleetMoveViewRow {
  fleetId: string;
  targetId: string;
  targetName: string;
  intelLevel: 1 | 2 | 3;
  known: boolean;
  fleetName: string | null;
  etaDay: number | null;
  daysLeft: number | null;
  text: string;
}

/**
 * Lists moving enemy fleets visible to the player according to intel on their destination base:
 * - intel 0: hidden (omitted)
 * - intel 1: "hạm đội không rõ → <căn cứ>" (no name, no ETA)
 * - intel 2+: "<fleetName> → <căn cứ> (còn <days> ngày)" (name + ETA)
 */
export function getEnemyFleetMovesView(
  pilot: PilotAccount,
  lang: Language = 'vi',
  adminConfig?: Partial<AdminConfig> | null
): EnemyFleetMoveViewRow[] {
  const enemyFleets = pilot.fleets?.enemy ?? [];
  if (enemyFleets.length === 0) return [];
  const today = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const out: EnemyFleetMoveViewRow[] = [];

  for (const fleet of enemyFleets) {
    if (fleet.status !== 'moving' || !fleet.targetId) continue;
    const intel = getEnemyIntelLevel(pilot, fleet.targetId);
    if (intel <= 0) continue;
    if (
      isFleetMovementHiddenByAdmiral(
        fleet,
        pilot,
        intel,
        adminConfig?.admirals
      )
    ) {
      continue;
    }
    const targetName = getFleetSectorDisplayName(fleet.targetId, lang);

    if (intel === 1) {
      out.push({
        fleetId: fleet.id,
        targetId: fleet.targetId,
        targetName,
        intelLevel: 1,
        known: false,
        fleetName: null,
        etaDay: null,
        daysLeft: null,
        text:
          lang === 'en'
            ? `unknown fleet → ${targetName}`
            : `hạm đội không rõ → ${targetName}`,
      });
      continue;
    }

    const etaDay = fleet.etaDay ?? today;
    const daysLeft = Math.max(0, etaDay - today);
    out.push({
      fleetId: fleet.id,
      targetId: fleet.targetId,
      targetName,
      intelLevel: intel === 3 ? 3 : 2,
      known: true,
      fleetName: fleet.name,
      etaDay,
      daysLeft,
      text:
        lang === 'en'
          ? `${fleet.name} → ${targetName} (${daysLeft}d left)`
          : `${fleet.name} → ${targetName} (còn ${daysLeft} ngày)`,
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// ITEM 4: Fleet log read helper for BR-21 filters
// ---------------------------------------------------------------------------

export function getFleetLogView(
  pilot: Pick<PilotAccount, 'fleetLog'>,
  opts?: {
    faction?: FleetFaction;
    kinds?: readonly FleetLogKind[];
    fleetId?: string;
    newestFirst?: boolean;
  }
): FleetLogEntry[] {
  const list = pilot.fleetLog ?? [];
  const kindSet = opts?.kinds && opts.kinds.length > 0 ? new Set(opts.kinds) : null;
  const filtered = list.filter((e) => {
    if (opts?.faction && e.faction !== opts.faction) return false;
    if (kindSet && !kindSet.has(e.kind)) return false;
    if (opts?.fleetId && e.fleetId !== opts.fleetId) return false;
    return true;
  });
  return opts?.newestFirst ? [...filtered].reverse() : filtered;
}

// Re-export recallFleet so callers can import command actions from fleetCommand or fleets.
export { recallFleet };

// Register BR-15 capital guard recall hook so turning on Thủ vệ Thủ đô immediately recalls nearest auto fleets.
registerRecallFleetsToCapitalHandler((pilot, faction, sectorId, currentDay) => {
  const fleetFaction: FleetFaction = faction === 'allied' ? 'ally' : 'enemy';
  const day = Math.max(0, Math.floor(currentDay ?? pilot.worldClock?.worldDay ?? 0));
  return recallAutoFleetsForCapitalGuard(pilot, fleetFaction, sectorId, day);
});
