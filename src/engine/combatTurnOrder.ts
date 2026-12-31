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

function hasRaidTurnOrderSpecials(units: CombatUnit[]): boolean {
  return units.some(
    (u) => Boolean(u.raidPassive) || (u.raidActsPerRound ?? 1) > 1
  );
}

function spreadMultiActionIds(
  baseIds: string[],
  multiUnits: CombatUnit[]
): string[] {
  let result = [...baseIds];
  for (const mu of multiUnits) {
    const acts = Math.max(2, Math.floor(mu.raidActsPerRound ?? 1));
    const totalLen = result.length + acts;
    const bossIndices = new Set<number>();
    for (let k = 0; k < acts; k++) {
      let pos = Math.floor((k * totalLen) / acts);
      while (bossIndices.has(pos) && pos < totalLen - 1) pos += 1;
      bossIndices.add(pos);
    }
    const next: string[] = [];
    let baseIdx = 0;
    for (let i = 0; i < totalLen; i++) {
      if (bossIndices.has(i)) {
        next.push(mu.id);
      } else if (baseIdx < result.length) {
        next.push(result[baseIdx++]);
      }
    }
    while (baseIdx < result.length) {
      next.push(result[baseIdx++]);
    }
    result = next;
  }
  return result;
}

export function sortTurnOrder(units: CombatUnit[]): string[] {
  if (!hasRaidTurnOrderSpecials(units)) {
    return units
      .filter((u) => u.alive)
      .sort(compareUnitTurnPriority)
      .map((u) => u.id);
  }
  const activeAlive = units.filter((u) => u.alive && !u.raidPassive);
  const singleIds = activeAlive
    .filter((u) => (u.raidActsPerRound ?? 1) <= 1)
    .sort(compareUnitTurnPriority)
    .map((u) => u.id);
  const multiUnits = activeAlive
    .filter((u) => (u.raidActsPerRound ?? 1) > 1)
    .sort(compareUnitTurnPriority);
  return spreadMultiActionIds(singleIds, multiUnits);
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

  if (!hasRaidTurnOrderSpecials(units)) {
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

  // Raid multi-action / passive-aware reconciliation:
  // Preserve remaining slot positions of multi-action units while re-sorting single-action units
  // and inserting newly spawned non-passive alive units.
  const rawRemaining = turnOrder.slice(activeTurnIndex + 1).filter((id) => {
    const u = unitMap.get(id);
    return Boolean(u && u.alive && !u.raidPassive);
  });
  const multiCounts = new Map<string, number>();
  const singleRemaining: string[] = [];
  for (const id of rawRemaining) {
    const u = unitMap.get(id);
    if (u && (u.raidActsPerRound ?? 1) > 1) {
      multiCounts.set(id, (multiCounts.get(id) ?? 0) + 1);
    } else {
      singleRemaining.push(id);
    }
  }
  for (const u of units) {
    if (u.alive && !u.raidPassive && !existingIds.has(u.id)) {
      if ((u.raidActsPerRound ?? 1) > 1) {
        multiCounts.set(
          u.id,
          Math.max(1, Math.floor(u.raidActsPerRound ?? 1))
        );
      } else {
        singleRemaining.push(u.id);
      }
    }
  }
  singleRemaining.sort((idA, idB) => {
    const a = unitMap.get(idA);
    const b = unitMap.get(idB);
    if (!a && !b) return idA.localeCompare(idB);
    if (!a) return 1;
    if (!b) return -1;
    return compareUnitTurnPriority(a, b);
  });
  let merged = singleRemaining;
  for (const [id, count] of multiCounts.entries()) {
    const totalLen = merged.length + count;
    const positions = new Set<number>();
    for (let k = 0; k < count; k++) {
      let pos = Math.floor(((k + 1) * totalLen) / (count + 1));
      while (positions.has(pos) && pos < totalLen - 1) pos += 1;
      positions.add(pos);
    }
    const next: string[] = [];
    let si = 0;
    for (let i = 0; i < totalLen; i++) {
      if (positions.has(i)) next.push(id);
      else if (si < merged.length) next.push(merged[si++]);
    }
    while (si < merged.length) next.push(merged[si++]);
    merged = next;
  }
  return [...actedAndCurrent, ...merged];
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
    if (!u || !u.alive || u.raidPassive) continue;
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
    if (u.alive && !u.raidPassive && !seenIds.has(u.id)) {
      upcomingUnits.push(u);
    }
  }

  // Remaining un-acted units sorted strictly by live effective Speed DESC
  const sortedUpcomingUnits = hasRaidTurnOrderSpecials(battle.units)
    ? upcomingUnits
    : [...upcomingUnits].sort(compareUnitTurnPriority);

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

  // Next round: ALL living non-passive units
  const nextIds = sortTurnOrder(battle.units);
  const next: TurnQueueEntry[] = nextIds
    .map((id) => unitMap.get(id))
    .filter((u): u is CombatUnit => Boolean(u && u.alive && !u.raidPassive))
    .map((u) => toTurnQueueEntry(u, 'next_round'));

  return {
    round: battle.round,
    current,
    next,
  };
}
