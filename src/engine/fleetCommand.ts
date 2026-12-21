import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  Fleet,
  FleetFaction,
  FleetLogEntry,
  FleetLogKind,
  FleetRole,
  Language,
  NationConfig,
  PilotAccount,
} from '../types/game';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { getEnemyIntelLevel } from './enemyFaction';
import {
  computeFleetTravelHops,
  fleetTotalGear,
  getCapitalAllocCeiling,
  getCapitalSectorIdForFaction,
  getFactionNationFund,
  getFleetSectorDisplayName,
  getNationalFleets,
  getRegularGearPrice,
  hireNationalGear,
  isCommanderFleet,
  orderMove,
  recallFleet,
  sanitizeFleetHireConfig,
  sanitizeFleetsConfig,
  setRole,
  syncCapitalFleetPoolForCapGrowth,
} from './fleets';
import {
  runDailyCommanderEscortRefill,
  runMonthlyCommanderUpkeep,
} from './commanderFleets';
import { sanitizeWorldTimeConfig } from './worldClock';
import { getEffectiveForceCommitManagerAuto } from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  getPilotNationBuffs,
  registerRecallFleetsToCapitalHandler,
} from './nationBuffs';
import { getActivePolicyEntriesForSide, getPolicyGroup } from './nationPolicies';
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

/**
 * Runs the daily Bộ Tư lệnh pass for both factions (`'ally'` and `'enemy'`),
 * plus monthly AI regular GEAR hiring (FLEET-HIRE-1).
 */
export function runDailyFleetCommandPass(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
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
  return runDailyCommanderEscortRefill(afterUpkeep, currentDay, adminConfig);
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
