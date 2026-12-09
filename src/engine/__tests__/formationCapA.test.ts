import { describe, expect, it } from 'vitest';
import {
  cloneFormationConfig,
  DEFAULT_FORMATION_CONFIG,
} from '../../data/formationConfig';
import type { MechClassId } from '../../types/game';
import {
  autoPlaceFormation,
  canMoveUnitToRow,
  getRowCounts,
  getRowMinimumShortfalls,
  moveUnitToRow,
  sanitizeFormationConfig,
} from '../formation';

describe('TASK FORMATION-CAP-a — Minimum ships per formation row', () => {
  it('1) mins 1-1-1 + 6 mixed units -> every row has >= 1', () => {
    const cfg = cloneFormationConfig(DEFAULT_FORMATION_CONFIG);
    cfg.rowMinimums = { front: 1, middle: 1, back: 1 };

    const mixed: Array<{ id: string; classId: MechClassId }> = [
      { id: 'u1', classId: 'striker' },
      { id: 'u2', classId: 'striker' },
      { id: 'u3', classId: 'interceptor' },
      { id: 'u4', classId: 'striker' },
      { id: 'u5', classId: 'striker' },
      { id: 'u6', classId: 'interceptor' },
    ];

    const placed = autoPlaceFormation(mixed, cfg);
    const counts = getRowCounts(placed);
    expect(counts.front).toBeGreaterThanOrEqual(1);
    expect(counts.middle).toBeGreaterThanOrEqual(1);
    expect(counts.back).toBeGreaterThanOrEqual(1);
    expect(getRowMinimumShortfalls(placed, cfg)).toEqual([]);
  });

  it('2) mins 1-1-1 + 2 units (Striker, Support) -> front 1, middle 1, back 0, no throw', () => {
    const cfg = cloneFormationConfig(DEFAULT_FORMATION_CONFIG);
    cfg.rowMinimums = { front: 1, middle: 1, back: 1 };

    const twoUnits: Array<{ id: string; classId: MechClassId }> = [
      { id: 'st1', classId: 'striker' },
      { id: 'sup1', classId: 'support' },
    ];

    const placed = autoPlaceFormation(twoUnits, cfg);
    const counts = getRowCounts(placed);
    expect(counts).toEqual({ front: 1, middle: 1, back: 0 });
    expect(getRowMinimumShortfalls(counts, cfg)).toEqual([
      { row: 'back', min: 1, count: 0 },
    ]);
  });

  it('3) canMoveUnitToRow lets the last unit leave a row with min >= 1', () => {
    const cfg = cloneFormationConfig(DEFAULT_FORMATION_CONFIG);
    cfg.rowMinimums = { front: 1, middle: 1, back: 0 };

    const units = [
      { id: 'u_front', row: 'front' as const, formationCol: 0 },
      { id: 'u_mid', row: 'middle' as const, formationCol: 0 },
    ];

    const check = canMoveUnitToRow(units, 'u_front', 'middle', cfg);
    expect(check.ok).toBe(true);
    const moved = moveUnitToRow(units, 'u_front', 'middle', cfg);
    expect(moved.ok).toBe(true);
    expect(getRowCounts(moved.units)).toEqual({ front: 0, middle: 2, back: 0 });
  });

  it('4) sanitizeFormationConfig clamps min > max to max, missing -> 0, defaults 25/25/30 total 50', () => {
    expect(DEFAULT_FORMATION_CONFIG.rowCapacities).toEqual({
      front: 25,
      middle: 25,
      back: 30,
    });
    expect(DEFAULT_FORMATION_CONFIG.rowMinimums).toEqual({
      front: 0,
      middle: 0,
      back: 0,
    });
    expect(DEFAULT_FORMATION_CONFIG.maxUnitsPerSide).toBe(50);

    const missingMins = sanitizeFormationConfig({
      rowCapacities: { front: 10, middle: 10, back: 10 },
      maxUnitsPerSide: 20,
    });
    expect(missingMins.rowMinimums).toEqual({ front: 0, middle: 0, back: 0 });

    const clampedMins = sanitizeFormationConfig({
      rowCapacities: { front: 3, middle: 5, back: 0 },
      rowMinimums: { front: 9, middle: -2, back: 4 },
      maxUnitsPerSide: 8,
    });
    expect(clampedMins.rowMinimums).toEqual({ front: 3, middle: 0, back: 0 });
  });
});
