import { getMapNodeById } from '../data/maps';
import { fleetTotalGear } from '../engine/fleets';
import { getSectorFaction, isVisible } from '../engine/frontline';
import { getActivePirateIncidentForNode } from '../engine/pirates';
import type {
  AdminConfig,
  AutoMissionRun,
  BaseGearTransfer,
  BaseLifeGarrisonState,
  Fleet,
  PilotAccount,
  RegularForceKind,
} from '../types/game';

export type ForceBadgeId =
  | 'garrison'
  | 'orbit_commander'
  | 'orbit_national'
  | 'orbit_base'
  | 'patrol'
  | 'pirateHunt';

export interface ForceBadgeEntry {
  id: ForceBadgeId;
  count: number;
  kind?: RegularForceKind;
}

export interface BaseForceBadgesResult {
  orbit: {
    base: number;
    national: number;
    commander: number;
  };
  garrison: number;
  patrol: number;
  pirateHunt: number;
  besiegers: number | null;
  pirate: boolean;
  hidden: number;
  visibleBadges: ForceBadgeEntry[];
  allBadges: ForceBadgeEntry[];
}

export interface MarchLineSummary {
  fromId: string;
  toId: string;
  gear: number;
  kind: RegularForceKind;
}

export const MAX_VISIBLE_FORCE_BADGES = 3;

function countPoolGear(pool: BaseLifeGarrisonState | null | undefined): number {
  if (!pool) return 0;
  const ready = Math.max(0, Math.floor(pool.ready ?? 0));
  const damaged = Array.isArray(pool.damagedUntil) ? pool.damagedUntil.length : 0;
  const rest = Array.isArray(pool.restUntil) ? pool.restUntil.length : 0;
  return ready + damaged + rest;
}

/**
 * Fleet doesn't store RegularForceKind explicitly on runtime objects
 * (RegularForceKind only exists on fleets.hire.forceMult).
 * Nearest existing field derivation:
 * - orderedBy === 'commander' or admiral assigned -> 'commander' (VSS Commander)
 * - otherwise -> 'national' (national fleet in pilot.fleets.ally)
 * - BaseLifeState.support (orbital pool) & non-commander BaseGearTransfer -> 'base'
 */
export function getFleetForceKind(
  fleet: Pick<Fleet, 'orderedBy' | 'admiralId'>
): RegularForceKind {
  if (fleet.orderedBy === 'commander' || Boolean(fleet.admiralId)) {
    return 'commander';
  }
  return 'national';
}

export function getTransferForceKind(
  transfer: Pick<BaseGearTransfer, 'orderedBy'>
): RegularForceKind {
  if (transfer.orderedBy === 'commander') {
    return 'commander';
  }
  return 'base';
}

function getActiveRunGearForSector(
  autoRuns: AutoMissionRun[] | undefined,
  sectorId: string,
  kind: 'patrol' | 'pirate',
  faction: 'allied' | 'hostile'
): number {
  if (!Array.isArray(autoRuns) || autoRuns.length === 0) return 0;
  let total = 0;
  const seenIds = new Set<string>();
  for (const run of autoRuns) {
    if (!run || run.faction !== faction || run.kind !== kind) continue;
    if (seenIds.has(run.id)) continue;
    const matchesSector =
      kind === 'pirate'
        ? run.sectorId === sectorId || run.sourceId === sectorId
        : run.sectorId === sectorId;
    if (!matchesSector) continue;
    seenIds.add(run.id);
    const left =
      faction === 'allied'
        ? Math.max(0, Math.floor(run.ourLeft ?? 0))
        : Math.max(0, Math.floor(run.enemyLeft ?? run.enemyStart ?? 0));
    total += left;
  }
  return total;
}

export function getBaseForceBadges(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Pick<AdminConfig, 'pirates'> | null
): BaseForceBadgesResult {
  const empty: BaseForceBadgesResult = {
    orbit: { base: 0, national: 0, commander: 0 },
    garrison: 0,
    patrol: 0,
    pirateHunt: 0,
    besiegers: null,
    pirate: false,
    hidden: 0,
    visibleBadges: [],
    allBadges: [],
  };

  if (!isVisible(pilot, sectorId)) {
    return empty;
  }

  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied') {
    return empty;
  }

  const baseState = pilot.baseStates?.[sectorId];
  const life = baseState?.life;

  const orbit = {
    base: countPoolGear(life?.support),
    national: 0,
    commander: 0,
  };

  const allyFleets = pilot.fleets?.ally ?? [];
  for (const fleet of allyFleets) {
    if (
      (fleet.status === 'at_base' || fleet.status === 'capital') &&
      fleet.locationId === sectorId
    ) {
      const gear = fleetTotalGear(fleet);
      if (gear <= 0) continue;
      const kind = getFleetForceKind(fleet);
      orbit[kind] += gear;
    }
  }

  const garrison = countPoolGear(life?.garrison) + countPoolGear(life?.localSquad);

  const patrol =
    countPoolGear(life?.patrolSquad) +
    getActiveRunGearForSector(pilot.autoRuns, sectorId, 'patrol', 'allied');

  const pirateHunt = getActiveRunGearForSector(
    pilot.autoRuns,
    sectorId,
    'pirate',
    'allied'
  );

  const pirateIncident = getActivePirateIncidentForNode(
    pilot,
    sectorId,
    adminConfig?.pirates
  );
  const pirate = Boolean(pirateIncident);

  let enemyAtSector = 0;
  for (const enemyFleet of pilot.fleets?.enemy ?? []) {
    if (
      (enemyFleet.status === 'at_base' ||
        enemyFleet.status === 'capital' ||
        enemyFleet.status === 'in_battle') &&
      enemyFleet.locationId === sectorId
    ) {
      enemyAtSector += fleetTotalGear(enemyFleet);
    }
  }
  if (Array.isArray(pilot.autoRuns)) {
    for (const run of pilot.autoRuns) {
      if (run && run.faction === 'hostile' && run.sectorId === sectorId) {
        enemyAtSector += Math.max(0, Math.floor(run.enemyLeft ?? run.enemyStart ?? 0));
      }
    }
  }

  let besiegers: number | null = null;
  if (baseState?.underAttack || enemyAtSector > 0) {
    if (enemyAtSector > 0) {
      besiegers = enemyAtSector;
    } else {
      const sourceNode = baseState?.attackFromSectorId
        ? getMapNodeById(baseState.attackFromSectorId)
        : undefined;
      const targetNode = getMapNodeById(sectorId);
      besiegers = Math.max(1, sourceNode?.squadSize ?? targetNode?.squadSize ?? 1);
    }
  }

  // Priority order (besieged ring, pirate skull, besieged pill are separate and do NOT count toward max 3):
  // garrison > orbit medals (commander, national, base) > patrol > pirate hunt
  const allBadges: ForceBadgeEntry[] = [];
  if (garrison > 0) {
    allBadges.push({ id: 'garrison', count: garrison });
  }
  if (orbit.commander > 0) {
    allBadges.push({
      id: 'orbit_commander',
      count: orbit.commander,
      kind: 'commander',
    });
  }
  if (orbit.national > 0) {
    allBadges.push({
      id: 'orbit_national',
      count: orbit.national,
      kind: 'national',
    });
  }
  if (orbit.base > 0) {
    allBadges.push({
      id: 'orbit_base',
      count: orbit.base,
      kind: 'base',
    });
  }
  if (patrol > 0) {
    allBadges.push({ id: 'patrol', count: patrol });
  }
  if (pirateHunt > 0) {
    allBadges.push({ id: 'pirateHunt', count: pirateHunt });
  }

  const visibleBadges = allBadges.slice(0, MAX_VISIBLE_FORCE_BADGES);
  const hidden = Math.max(0, allBadges.length - visibleBadges.length);

  return {
    orbit,
    garrison,
    patrol,
    pirateHunt,
    besiegers,
    pirate,
    hidden,
    visibleBadges,
    allBadges,
  };
}

export function getMarchLines(pilot: PilotAccount): MarchLineSummary[] {
  const merged = new Map<string, MarchLineSummary>();

  const addLeg = (fromId: string | undefined, toId: string | undefined, gear: number, kind: RegularForceKind) => {
    if (!fromId || !toId || fromId === toId || gear <= 0) return;
    const key = `${fromId}::${toId}::${kind}`;
    const existing = merged.get(key);
    if (existing) {
      existing.gear += gear;
    } else {
      merged.set(key, { fromId, toId, gear, kind });
    }
  };

  for (const fleet of pilot.fleets?.ally ?? []) {
    if (fleet.status !== 'moving') continue;
    const gear = fleetTotalGear(fleet);
    if (gear <= 0) continue;
    const legIdx = Math.max(0, Math.floor(fleet.currentLegIndex ?? 0));
    const currentLeg = fleet.route?.[legIdx];
    const fromId = currentLeg?.from ?? fleet.locationId;
    const toId = currentLeg?.to ?? fleet.targetId;
    addLeg(fromId, toId, gear, getFleetForceKind(fleet));
  }

  for (const transfer of pilot.gearTransfers ?? []) {
    if (transfer.faction !== 'ally') continue;
    const gear = Math.max(0, Math.floor(transfer.count ?? 0));
    if (gear <= 0) continue;
    const legIdx = Math.max(0, Math.floor(transfer.currentLegIndex ?? 0));
    const currentLeg = transfer.route?.[legIdx];
    const fromId = currentLeg?.from ?? transfer.locationId;
    const toId = currentLeg?.to ?? transfer.toSectorId;
    addLeg(fromId, toId, gear, getTransferForceKind(transfer));
  }

  return Array.from(merged.values());
}
