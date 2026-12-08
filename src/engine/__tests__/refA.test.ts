import { describe, expect, it } from 'vitest';
import * as C from '../combat';

describe('REF-A — combat.ts re-exports every moved symbol', () => {
  it('re-exports all PART A rewards functions', () => {
    expect(typeof C.calculateSingleEnemyReward).toBe('function');
    expect(typeof C.calculateBattleRewards).toBe('function');
  });

  it('re-exports all PART B turn order & queue functions', () => {
    expect(typeof C.getTeamColorRole).toBe('function');
    expect(typeof C.sortTurnOrder).toBe('function');
    expect(typeof C.createRoundHpSnapshot).toBe('function');
    expect(typeof C.reconcileRemainingTurnOrder).toBe('function');
    expect(typeof C.buildTurnQueue).toBe('function');
  });

  it('re-exports all PART C unit stats, status, loadout & buildCombatUnit symbols', () => {
    expect(typeof C.hasStatus).toBe('function');
    expect(typeof C.getStatus).toBe('function');
    expect(typeof C.isUnitStealthed).toBe('function');
    expect(typeof C.getEffectiveUnitSpeed).toBe('function');
    expect(typeof C.getEffectiveUnitDefense).toBe('function');
    expect(typeof C.getEffectiveUnitDodge).toBe('function');
    expect(typeof C.NPC_ROLE_SKILL_PRIORITY).toBe('object');
    expect(Array.isArray(C.NPC_ROLE_SKILL_PRIORITY.striker)).toBe(true);
    expect(typeof C.buildNpcSkillLoadout).toBe('function');
    expect(typeof C.buildCombatUnit).toBe('function');
  });

  it('keeps REF-B init & roster symbols exported', () => {
    expect(typeof C.createInitialBattleState).toBe('function');
    expect(typeof C.getEnemyArchetypeRoster).toBe('function');
    expect(typeof C.ARCHETYPE_ROSTER_BY_SIZE).toBe('object');
  });
});
