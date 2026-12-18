import type {
  BattleRoundSnapshot,
  BattleState,
  CombatUnit,
  TeamColorRole,
  TurnQueueEntry,
  TurnQueueView,
} from '../types/game';
import { getEffectiveUnitSpeed, hasStatus } from './combatStats';

export function getTeamColorRole(unit: CombatUnit): TeamColorRole {
  if (unit.isPlayer) return 'me';
  if (unit.side === 'ally') return 'ally';
  if (unit.isBoss) return 'boss';
  return 'enemy';
}

function compareUnitTurnPriority(a: CombatUnit, b: CombatUnit): number {
  const spdDiff = getEffectiveUnitSpeed(b) - getEffectiveUnitSpeed(a);
  if (spdDiff !== 0) return spdDiff;
  if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
  if (a.side !== b.side) return a.side === 'ally' ? -1 : 1;
  const baseSpdDiff = b.derived.speed - a.derived.speed;
  if (baseSpdDiff !== 0) return baseSpdDiff;
  return a.id.localeCompare(b.id);
}

export function sortTurnOrder(units: CombatUnit[]): string[] {
  return units
    .filter((u) => u.alive)
    .sort(compareUnitTurnPriority)
    .map((u) => u.id);
}

export function createRoundHpSnapshot(
  round: number,
  units: CombatUnit[]
): BattleRoundSnapshot {
  let allyHp = 0;
  let allyMaxHp = 0;
  let enemyHp = 0;
  let enemyMaxHp = 0;
  for (const u of units) {
    if (u.side === 'ally') {
      allyMaxHp += u.derived.maxHp;
      if (u.alive) allyHp += u.hp;
    } else {
      enemyMaxHp += u.derived.maxHp;
      if (u.alive) enemyHp += u.hp;
    }
  }
  return {
    round,
    allyHp,
    allyMaxHp,
    allyHpPct: allyMaxHp > 0 ? Math.round((allyHp / allyMaxHp) * 1000) / 10 : 0,
    enemyHp,
    enemyMaxHp,
    enemyHpPct:
      enemyMaxHp > 0 ? Math.round((enemyHp / enemyMaxHp) * 1000) / 10 : 0,
  };
}

/**
 * Re-sorts ONLY the units that have NOT YET ACTED in the current round
 * (indices > activeTurnIndex) by current effective Speed descending,
 * and cleanly inserts any newly summoned/revived alive units into the upcoming queue.
 */
export function reconcileRemainingTurnOrder(
  turnOrder: string[],
  activeTurnIndex: number,
  units: CombatUnit[]
): string[] {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const actedAndCurrent = turnOrder.slice(0, activeTurnIndex + 1);
  const existingIds = new Set(turnOrder);
  const remaining = turnOrder
    .slice(activeTurnIndex + 1)
    .filter((id) => Boolean(unitMap.get(id)?.alive));

  // Include newly summoned alive units that are not yet in turnOrder
  for (const u of units) {
    if (u.alive && !existingIds.has(u.id)) {
      remaining.push(u.id);
    }
  }

  const sortedRemaining = [...remaining].sort((idA, idB) => {
    const a = unitMap.get(idA);
    const b = unitMap.get(idB);
    if (!a && !b) return idA.localeCompare(idB);
    if (!a) return 1;
    if (!b) return -1;
    return compareUnitTurnPriority(a, b);
  });

  return [...actedAndCurrent, ...sortedRemaining];
}

function toTurnQueueEntry(
  unit: CombatUnit,
  phase: TurnQueueEntry['phase']
): TurnQueueEntry {
  return {
    unitId: unit.id,
    name: unit.name,
    level: unit.level,
    classId: unit.classId,
    side: unit.side,
    isPlayer: unit.isPlayer,
    isBoss: Boolean(unit.isBoss),
    teamRole: getTeamColorRole(unit),
    effectiveSpeed: getEffectiveUnitSpeed(unit),
    baseSpeed: unit.derived.speed,
    isSlowed: hasStatus(unit, 'slow'),
    isSpeedBoosted: hasStatus(unit, 'spd_up'),
    phase,
  };
}

/**
 * Pure conveyor turn-queue builder: returns { round, current, next }.
 * - current: living units that have NOT yet acted this round, sorted by live effective
 *   Speed DESC (deterministic tie-breakers), with the ACTING unit strictly FIRST (index 0).
 *   Units that already acted this round are excluded from current.
 * - next: ALL living units sorted by live effective Speed DESC (Round N+1 preview),
 *   including units that already acted this round in their sorted Speed slot.
 * - Dead units are excluded from both lists; newly summoned/revived alive units not yet
 *   in turnOrder are inserted into current (after acting unit) and next in Speed DESC order.
 */
export function buildTurnQueue(battle: BattleState): TurnQueueView {
  const unitMap = new Map(battle.units.map((u) => [u.id, u]));
  let actingUnit: CombatUnit | null = null;
  const upcomingUnits: CombatUnit[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < battle.turnOrder.length; i++) {
    const id = battle.turnOrder[i];
    seenIds.add(id);
    const u = unitMap.get(id);
    if (!u || !u.alive) continue;
    // Units with index < activeTurnIndex have already acted -> NOT in current
    if (i < battle.activeTurnIndex) continue;
    if (i === battle.activeTurnIndex) {
      actingUnit = u;
    } else {
      upcomingUnits.push(u);
    }
  }

  // Insert newly summoned/revived alive units not yet present in turnOrder
  for (const u of battle.units) {
    if (u.alive && !seenIds.has(u.id)) {
      upcomingUnits.push(u);
    }
  }

  // Remaining un-acted units sorted strictly by live effective Speed DESC
  const sortedUpcomingUnits = [...upcomingUnits].sort(compareUnitTurnPriority);

  // If the unit at activeTurnIndex died mid-turn, promote the next fastest un-acted living unit
  if (!actingUnit && sortedUpcomingUnits.length > 0) {
    actingUnit = sortedUpcomingUnits.shift()!;
  }

  const current: TurnQueueEntry[] = [];
  if (actingUnit) {
    current.push(toTurnQueueEntry(actingUnit, 'current'));
  }
  for (const u of sortedUpcomingUnits) {
    current.push(toTurnQueueEntry(u, 'upcoming'));
  }

  // Next round: ALL living units sorted strictly by live effective Speed DESC
  const next: TurnQueueEntry[] = battle.units
    .filter((u) => u.alive)
    .sort(compareUnitTurnPriority)
    .map((u) => toTurnQueueEntry(u, 'next_round'));

  return {
    round: battle.round,
    current,
    next,
  };
}
