// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { aggregateBattleStats } from '../../engine/battleStats';
import { useGameStore } from '../../store/useGameStore';
import type { BattleEvent, BattleState, CombatUnit } from '../../types/game';
import { BattleStatsModal } from '../BattleStatsModal';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name.slice(0, 4).toUpperCase(),
    side,
    isPlayer,
    isBoss: false,
    isStructure: false,
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    stats: { ...EMPTY_STAT_BLOCK },
    row: 'front',
    formationCol: 0,
    hp: 900,
    shield: 300,
    sp: 100,
    alive: true,
    isDefending: false,
    statuses: [],
    equippedSkillIds: [],
    skillLevels: {},
    skillCooldowns: {},
    usedOnceSkills: [],
    animState: 'idle',
    derived: {
      maxHp: 1000,
      maxShield: 400,
      maxSp: 100,
      speed: 120,
      attackPower: 140,
      defenseRating: 80,
      dodgeChance: 10,
      critChance: 15,
      skillPower: 100,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 5,
      passiveSkillDmgPct: 0,
    },
  };
}

function makeBattle(events: BattleEvent[]): BattleState {
  const units = [
    makeUnit('a1', 'Vanguard One', 'ally', true),
    makeUnit('a2', 'Falcon Two', 'ally'),
    makeUnit('e1', 'Raider Alpha', 'enemy'),
  ];
  return {
    sectorId: 'sector_1',
    deployedGearId: 'striker',
    squadSize: 4,
    round: 2,
    turnCounter: 3,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: 'e1',
    selectedAllyTargetId: 'a1',
    lastPlayerTargetId: 'e1',
    log: [],
    events,
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
    autoStopNotice: null,
    roundSnapshots: [],
  };
}

describe('TASK DOT-STAT-1 — Battle stats DoT damage attribution & display', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('1) a burn tick applied by unit A adds to A.dotDamage and A.damageDealt, never to the target dealt', () => {
    const units = [
      makeUnit('a1', 'Pyro', 'ally', true),
      makeUnit('e1', 'Target', 'enemy'),
    ];
    const events: BattleEvent[] = [
      {
        id: 'ev_burn',
        round: 1,
        turn: 0,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 75,
        hpDamage: 75,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
    ];
    const summary = aggregateBattleStats(units, events, [], 1);
    const a1 = summary.units.find((u) => u.unitId === 'a1')!;
    const e1 = summary.units.find((u) => u.unitId === 'e1')!;

    expect(a1.dotDamage).toBe(75);
    expect(a1.damageDealt).toBe(75);
    expect(a1.hits).toBe(0);
    expect(a1.crits).toBe(0);
    expect(e1.dotDamage).toBe(0);
    expect(e1.damageDealt).toBe(0);
    expect(e1.damageTakenTotal).toBe(75);
  });

  it('2) dotDamage <= damageDealt always and team totals match the sum of units', () => {
    const units = [
      makeUnit('a1', 'Pyro', 'ally', true),
      makeUnit('a2', 'Gunner', 'ally'),
      makeUnit('e1', 'Raider', 'enemy'),
      makeUnit('e2', 'Cruiser', 'enemy'),
    ];
    const events: BattleEvent[] = [
      {
        id: 'ev1',
        round: 1,
        turn: 1,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 200,
        hpDamage: 150,
        shieldAbsorbed: 50,
      },
      {
        id: 'ev2',
        round: 1,
        turn: 0,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 60,
        hpDamage: 60,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
      {
        id: 'ev3',
        round: 2,
        turn: 2,
        type: 'damage',
        actorId: 'a2',
        targetId: 'e2',
        amount: 120,
        hpDamage: 120,
        shieldAbsorbed: 0,
      },
      {
        id: 'ev4',
        round: 2,
        turn: 0,
        type: 'damage',
        actorId: 'e2',
        targetId: 'a2',
        amount: 45,
        hpDamage: 45,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
    ];
    const summary = aggregateBattleStats(units, events, [], 2);
    for (const u of summary.units) {
      expect(u.dotDamage).toBeLessThanOrEqual(u.damageDealt);
    }
    const allyUnits = summary.units.filter((u) => u.side === 'ally');
    const enemyUnits = summary.units.filter((u) => u.side === 'enemy');
    expect(summary.ally.dotDamage).toBe(
      allyUnits.reduce((s, u) => s + u.dotDamage, 0)
    );
    expect(summary.ally.damageDealt).toBe(
      allyUnits.reduce((s, u) => s + u.damageDealt, 0)
    );
    expect(summary.ally.dotDamage).toBeLessThanOrEqual(summary.ally.damageDealt);
    expect(summary.enemy.dotDamage).toBe(
      enemyUnits.reduce((s, u) => s + u.dotDamage, 0)
    );
    expect(summary.enemy.damageDealt).toBe(
      enemyUnits.reduce((s, u) => s + u.damageDealt, 0)
    );
    expect(summary.enemy.dotDamage).toBeLessThanOrEqual(
      summary.enemy.damageDealt
    );
  });

  it('3) a DoT tick with unknown applier goes only to dotDamageUnattributed', () => {
    const units = [
      makeUnit('a1', 'Pyro', 'ally', true),
      makeUnit('e1', 'Target', 'enemy'),
    ];
    const events: BattleEvent[] = [
      {
        id: 'ev_burn_self',
        round: 1,
        turn: 0,
        type: 'damage',
        actorId: 'e1',
        targetId: 'e1',
        amount: 55,
        hpDamage: 55,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
      {
        id: 'ev_reg_self',
        round: 2,
        turn: 0,
        type: 'damage',
        actorId: 'e1',
        targetId: 'e1',
        amount: 40,
        hpDamage: 40,
        shieldAbsorbed: 0,
        flags: { kill: false },
      },
    ];
    const summary = aggregateBattleStats(units, events, [], 2);
    const a1 = summary.units.find((u) => u.unitId === 'a1')!;
    const e1 = summary.units.find((u) => u.unitId === 'e1')!;

    expect(a1.dotDamage).toBe(0);
    expect(a1.damageDealt).toBe(0);
    expect(e1.dotDamage).toBe(0);
    expect(e1.damageDealt).toBe(0);
    expect(e1.hits).toBe(0);
    expect(e1.damageTakenTotal).toBe(95);
    expect(summary.ally.dotDamage).toBe(0);
    expect(summary.ally.damageDealt).toBe(0);
    expect(summary.enemy.dotDamage).toBe(0);
    expect(summary.enemy.damageDealt).toBe(0);
    expect(summary.ally.dotDamageUnattributed).toBe(95);
    expect(summary.enemy.dotDamageUnattributed).toBe(0);
  });

  it('4) modal shows "trong đó DoT" only when dotDamage > 0', () => {
    const zeroDotBattle = makeBattle([
      {
        id: 'ev_direct',
        round: 1,
        turn: 1,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 1200,
        hpDamage: 1200,
        shieldAbsorbed: 0,
      },
    ]);

    act(() => {
      root.render(
        createElement(BattleStatsModal, {
          open: true,
          onClose: () => {},
          battle: zeroDotBattle,
          initialTab: 'overview',
        })
      );
    });
    expect(container.textContent).not.toContain('trong đó DoT:');

    const withDotBattle = makeBattle([
      {
        id: 'ev_direct',
        round: 1,
        turn: 1,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 1200,
        hpDamage: 1200,
        shieldAbsorbed: 0,
      },
      {
        id: 'ev_dot',
        round: 1,
        turn: 0,
        type: 'damage',
        actorId: 'a1',
        targetId: 'e1',
        amount: 1350,
        hpDamage: 1350,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
    ]);

    act(() => {
      root.render(
        createElement(BattleStatsModal, {
          open: true,
          onClose: () => {},
          battle: withDotBattle,
          initialTab: 'overview',
        })
      );
    });
    expect(container.textContent).toContain('trong đó DoT:');
    expect(container.textContent).toContain((1350).toLocaleString());

    const unitsTabBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Đơn vị')
    );
    expect(unitsTabBtn).toBeTruthy();
    act(() => {
      unitsTabBtn!.click();
    });
    const dotMatches = (container.textContent ?? '').match(/trong đó DoT:/g) ?? [];
    // Only unit a1 (dotDamage = 1350) shows the line; a2 and e1 (dotDamage = 0) do not
    expect(dotMatches).toHaveLength(1);
  });
});
