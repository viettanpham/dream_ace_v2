import { getBaseForceBadges, getFleetForceKind, getTransferForceKind } from '../components/mapForcesBadges';
import { getSectorById, MAP_LANES, SECTORS_CATALOG } from '../data/maps';
import { fleetTotalGear } from '../engine/fleets';
import { isVisible } from '../engine/frontline';
import { getActivePirateIncidentForNode } from '../engine/pirates';
import { getActiveSupplyConvoys } from '../engine/supplyConvoys';
import { getVisibleWorldOps } from '../engine/worldOps';
import type { AdminConfig, AutoMissionRun, PilotAccount, TravelLeg } from '../types/game';
import { shipsFor } from './mapFxDraw';

/** Who stands guard at a base. Each one has its own ship shape on the map. */
export type GuardKind = 'local' | 'orbit' | 'national' | 'commander' | 'patrol';
export type ShipKind = GuardKind | 'enemy' | 'pirate' | 'cargo';

export interface Pt {
  x: number;
  y: number;
}
export interface BaseFx extends Pt {
  id: string;
  /** Only the most urgent thing is drawn at a base. */
  scene:
    | { kind: 'battle'; foe: 'enemy' | 'pirate'; ours: number; theirs: number; round: number; rounds: number }
    | { kind: 'siege'; count: number }
    /** An attack is announced, but nobody is fighting yet. */
    | { kind: 'threat'; count: number }
    | { kind: 'pirates'; count: number }
    | { kind: 'guard'; groups: { kind: GuardKind; count: number }[] };
}
/** Something that flies from one base to another. */
export interface TripFx {
  from: Pt;
  to: Pt;
  /** Bases on the way, when the trip is longer than one lane. */
  stops?: Pt[];
  ship: ShipKind;
  ships: number;
  label?: string;
  /** Real trip: share of the way done at `worldDay`, and how much one day adds. */
  progress?: number;
  perDay?: number;
  /** No real position known: flies in a loop, this long in seconds. */
  loopSec?: number;
  escorted?: boolean;
  ambushed?: boolean;
}
export interface AreaFx {
  fx: string;
  nodes: Pt[];
}
export interface MapFxScene {
  worldDay: number;
  daysPerSec: number;
  bases: BaseFx[];
  trips: TripFx[];
  areas: AreaFx[];
  motherships: Pt[];
}

const MAX_TRIPS = 40;
const MAX_CARGO = 14;

const at = (id: string): Pt => getSectorById(id).mapPos;

/** All automatic battles at one base, shown as a single fight. */
function battleScene(runs: readonly AutoMissionRun[]): BaseFx['scene'] {
  const sum = (pick: (r: AutoMissionRun) => number) =>
    runs.reduce((n, r) => n + Math.max(0, Math.floor(pick(r))), 0);
  return {
    kind: 'battle',
    foe: runs.every((r) => r.kind === 'pirate') ? 'pirate' : 'enemy',
    ours: sum((r) => r.ourLeft),
    theirs: sum((r) => r.enemyLeft),
    round: Math.min(...runs.map((r) => r.round)) + 1,
    rounds: runs[0].rounds,
  };
}

export function buildMapFxScene(
  pilot: PilotAccount,
  adminConfig: AdminConfig,
  opts: { guards: boolean }
): MapFxScene {
  const clock = pilot.worldClock;
  const worldDay = Math.max(0, clock?.worldDay ?? 0);
  const daysPerSec =
    clock && !clock.paused && clock.secondsPerDay > 0 ? 1 / clock.secondsPerDay : 0;
  const visible = new Set(
    SECTORS_CATALOG.filter((s) => isVisible(pilot, s.id)).map((s) => s.id)
  );
  const bases: BaseFx[] = [];
  const trips: TripFx[] = [];

  for (const { id, mapPos } of SECTORS_CATALOG) {
    if (!visible.has(id)) continue;
    const add = (scene: BaseFx['scene']) => bases.push({ id, x: mapPos.x, y: mapPos.y, scene });

    const runs = (pilot.autoRuns ?? []).filter(
      (r) =>
        r.faction === 'allied' &&
        r.sectorId === id &&
        r.round < r.rounds &&
        r.ourLeft > 0 &&
        r.enemyLeft > 0
    );
    if (runs.length > 0) {
      add(battleScene(runs));
      continue;
    }

    const badges = getBaseForceBadges(pilot, id, adminConfig);
    if (badges.besiegers) {
      const fighting = pilot.fleets?.enemy.some(
        (f) => f.status === 'in_battle' && f.locationId === id
      );
      add({ kind: fighting ? 'siege' : 'threat', count: badges.besiegers });
      continue;
    }
    const pirates = getActivePirateIncidentForNode(pilot, id, adminConfig.pirates);
    if (pirates) {
      add({ kind: 'pirates', count: pirates.size });
      continue;
    }
    if (!opts.guards) continue;
    const groups = (
      [
        { kind: 'local', count: badges.garrison },
        { kind: 'orbit', count: badges.orbit.base },
        { kind: 'national', count: badges.orbit.national },
        { kind: 'commander', count: badges.orbit.commander },
        { kind: 'patrol', count: badges.patrol },
      ] as const
    ).filter((g) => g.count > 0);
    if (groups.length > 0) add({ kind: 'guard', groups });
  }

  // Enemy squads on their way to a base
  for (const lane of MAP_LANES) {
    for (const [from, to] of [
      [lane.from, lane.to],
      [lane.to, lane.from],
    ]) {
      const target = pilot.baseStates?.[to];
      if (!visible.has(to) || !target?.underAttack || target.attackFromSectorId !== from) continue;
      trips.push({ from: at(from), to: at(to), ship: 'enemy', ships: 3, loopSec: 9 });
    }
  }

  // Our fleets and GEAR transfers, at the point they have reached
  const marches = new Map<string, TripFx & { gear: number }>();
  const addMarch = (
    leg: TravelLeg | undefined,
    startDay: number | undefined,
    gear: number,
    ship: ShipKind
  ) => {
    if (!leg || gear <= 0 || !visible.has(leg.from) || !visible.has(leg.to)) return;
    const days = Math.max(0.1, leg.days);
    const progress = (worldDay - (startDay ?? worldDay)) / days;
    const key = `${leg.from}>${leg.to}>${ship}>${startDay}`;
    const same = marches.get(key);
    const total = gear + (same?.gear ?? 0);
    marches.set(key, {
      from: at(leg.from),
      to: at(leg.to),
      ship,
      gear: total,
      ships: shipsFor(total),
      label: `${total} GEAR`,
      progress,
      perDay: 1 / days,
    });
  };
  for (const fleet of pilot.fleets?.ally ?? []) {
    if (fleet.status !== 'moving') continue;
    addMarch(
      fleet.route?.[fleet.currentLegIndex ?? 0],
      fleet.legStartDay,
      fleetTotalGear(fleet),
      getFleetForceKind(fleet) === 'commander' ? 'commander' : 'national'
    );
  }
  for (const move of pilot.gearTransfers ?? []) {
    if (move.faction !== 'ally') continue;
    addMarch(
      move.route?.[move.currentLegIndex ?? 0],
      move.legStartDay,
      Math.floor(move.count ?? 0),
      getTransferForceKind(move) === 'commander' ? 'commander' : 'local'
    );
  }
  trips.push(...marches.values());

  for (const convoy of getActiveSupplyConvoys(pilot)) {
    const steps = convoy.path.length - 1;
    const step = Math.max(0, Math.min(steps - 1, Math.floor(convoy.currentStepIndex)));
    const from = convoy.path[step];
    const to = convoy.path[step + 1];
    if (steps < 1 || !visible.has(from) || !visible.has(to)) continue;
    const daysPerStep = Math.max(0.1, (convoy.arrivalDay - convoy.startDay) / steps);
    trips.push({
      from: at(from),
      to: at(to),
      ship: convoy.faction === 'allied' ? 'cargo' : 'enemy',
      ships: 1,
      progress: (worldDay - convoy.startDay) / daysPerStep - step,
      perDay: convoy.status === 'ambushed' ? 0 : 1 / daysPerStep,
      escorted: true,
      ambushed: convoy.status === 'ambushed',
    });
  }

  (pilot.tradeRoutes?.routes ?? [])
    .filter(
      (r) =>
        (r.faction ?? 'allied') === 'allied' &&
        r.status !== 'blocked' &&
        visible.has(r.a) &&
        visible.has(r.b)
    )
    .slice(0, MAX_CARGO)
    .forEach((r, i) => {
      const path = r.path?.length > 1 ? r.path : [r.a, r.b];
      const stops = (i % 2 ? [...path].reverse() : path).map(at);
      trips.push({
        from: stops[0],
        to: stops[stops.length - 1],
        stops: stops.slice(1, -1),
        ship: 'cargo',
        ships: 1,
        loopSec: (r.status === 'reduced' ? 26 : 16) * (stops.length - 1),
      });
    });

  return {
    worldDay,
    daysPerSec,
    bases,
    trips: trips.slice(0, MAX_TRIPS),
    areas: getVisibleWorldOps(pilot)
      .filter((op) => op.kind === 'world_fx' && op.status === 'active')
      .map((op) => ({
        fx: op.fxId ?? '',
        nodes: [...new Set([op.targetId, ...op.areaIds])].filter((id) => visible.has(id)).map(at),
      }))
      .filter((a) => a.nodes.length > 0),
    motherships: (pilot.fleetEvents?.active ?? [])
      .filter(
        (e) =>
          e.status === 'active' && e.leaderKind === 'mothership' && visible.has(e.centreSectorId)
      )
      .map((e) => at(e.centreSectorId)),
  };
}

export interface FinishedRun extends Pt {
  runIds: string[];
  won: boolean;
  credits: number;
  /** How the fight last looked, to keep it on the map a little longer. */
  battle: BaseFx;
}

/** Automatic battles that were running in `prev` and have a result in `next`. */
export function findFinishedRuns(prev: PilotAccount, next: PilotAccount): FinishedRun[] {
  if (prev.autoRuns === next.autoRuns || !prev.autoRuns?.length) return [];
  const still = new Set((next.autoRuns ?? []).map((r) => r.id));
  const gone = prev.autoRuns.filter((r) => r.faction === 'allied' && !still.has(r.id));
  const out: FinishedRun[] = [];
  for (const id of new Set(gone.map((r) => r.sectorId))) {
    const entry = next.baseStates?.[id]?.autoRunHistory?.[0];
    // No new entry: the player took the battle over or called it off
    if (!entry || entry === prev.baseStates?.[id]?.autoRunHistory?.[0]) continue;
    if (!isVisible(next, id)) continue;
    const runs = gone.filter((r) => r.sectorId === id);
    out.push({
      ...at(id),
      runIds: runs.map((r) => r.id),
      won: entry.won,
      credits: Math.round(entry.baseCr),
      battle: { id, ...at(id), scene: battleScene(runs) },
    });
  }
  return out;
}
