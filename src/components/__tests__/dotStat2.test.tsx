// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getStatusEntry } from '../../data/statusEffects';
import { aggregateBattleStats } from '../../engine/battleStats';
import { resolveUnitAction } from '../../engine/combat';
import { applyStatus } from '../../engine/statusEngine';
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
  opts: Partial<CombatUnit> = {}
): CombatUnit {
  return {
    id,
    name,
    callsign: name.slice(0, 4).toUpperCase(),
    side,
    isPlayer: opts.isPlayer ?? false,
    isBoss: false,
    isStructure: false,
    classId: opts.classId ?? 'striker',
    level: 10,
    skillLevel: 1,
    stats: { ...EMPTY_STAT_BLOCK },
    row: 'front',
    formationCol: 0,
    hp: opts.hp ?? 1000,
    shield: opts.shield ?? 0,
    sp: 100,
    alive: opts.alive ?? true,
    isDefending: false,
    statuses: opts.statuses ?? [],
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

describe('TASK DOT-STAT-2 — DoT tick applier attribution & unattributed display', () => {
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

  it('1) burn applied by unit A ticking on enemy B emits dotSourceId and credits A.dotDamage and A.damageDealt', () => {
    const a1 = makeUnit('a1', 'Pyro', 'ally', { isPlayer: true });
    const e1 = makeUnit('e1', 'Raider', 'enemy', {
      statuses: applyStatus([], {
        type: 'burn',
        turnsRemaining: 2,
        isDebuff: true,
        sourceId: 'a1',
      }),
    });

    const res = resolveUnitAction([a1, e1], 'e1', 'defend', null, 1);
    const burnEv = res.events.find(
      (ev) => ev.type === 'damage' && ev.flags?.isBurn
    );
    expect(burnEv).toBeDefined();
    expect(burnEv?.dotSourceId).toBe('a1');
    expect(burnEv?.amount).toBeGreaterThan(0);

    const summary = aggregateBattleStats(res.updatedUnits, res.events, [], 1);
    const aStats = summary.units.find((u) => u.unitId === 'a1')!;
    const eStats = summary.units.find((u) => u.unitId === 'e1')!;

    expect(aStats.dotDamage).toBe(burnEv!.amount);
    expect(aStats.damageDealt).toBe(burnEv!.amount);
    expect(aStats.hits).toBe(0);
    expect(eStats.dotDamage).toBe(0);
    expect(eStats.damageDealt).toBe(0);
    expect(eStats.damageTakenTotal).toBe(burnEv!.amount);
    expect(summary.ally.dotDamageUnattributed).toBe(0);
  });

  it('2) registry DoT tick applied by unit A emits dotSourceId and credits A.dotDamage, A.damageDealt, and skill entry', () => {
    const dt03 = getStatusEntry('DT03')!;
    const a1 = makeUnit('a1', 'Interceptor', 'ally', {
      isPlayer: true,
      classId: 'interceptor',
    });
    const e1 = makeUnit('e1', 'Raider', 'enemy', {
      statuses: applyStatus([], dt03, {
        sourceId: 'a1',
        sourceSkillId: 'int_corrosive_round',
        turns: 2,
      }),
    });

    const res = resolveUnitAction([a1, e1], 'e1', 'defend', null, 1);
    const dotEv = res.events.find((ev) => ev.type === 'damage');
    expect(dotEv).toBeDefined();
    expect(dotEv?.dotSourceId).toBe('a1');
    expect(dotEv?.skillId).toBe('int_corrosive_round');

    const summary = aggregateBattleStats(res.updatedUnits, res.events, [], 1);
    const aStats = summary.units.find((u) => u.unitId === 'a1')!;
    const eStats = summary.units.find((u) => u.unitId === 'e1')!;

    expect(aStats.dotDamage).toBe(dotEv!.amount);
    expect(aStats.damageDealt).toBe(dotEv!.amount);
    expect(aStats.skills.int_corrosive_round?.damage).toBe(dotEv!.amount);
    expect(eStats.damageDealt).toBe(0);
    expect(eStats.damageTakenTotal).toBe(dotEv!.amount);
    expect(summary.ally.dotDamageUnattributed).toBe(0);
  });

  it('3) dead or unknown applier goes only to dotDamageUnattributed and renders team summary unknown-source line', () => {
    const deadAlly = makeUnit('a_dead', 'Fallen', 'ally', { alive: false });
    const aliveAlly = makeUnit('a_live', 'Vanguard', 'ally', { isPlayer: true });
    const enemy = makeUnit('e1', 'Raider', 'enemy');
    const events: BattleEvent[] = [
      {
        id: 'ev_dead_burn',
        round: 1,
        turn: 0,
        type: 'damage',
        actorId: 'e1',
        targetId: 'e1',
        dotSourceId: 'a_dead',
        amount: 600,
        hpDamage: 600,
        shieldAbsorbed: 0,
        flags: { isBurn: true },
      },
      {
        id: 'ev_unknown_dot',
        round: 2,
        turn: 0,
        type: 'damage',
        actorId: 'e1',
        targetId: 'e1',
        dotSourceId: 'ghost_caster',
        amount: 450,
        hpDamage: 450,
        shieldAbsorbed: 0,
      },
    ];

    const units = [deadAlly, aliveAlly, enemy];
    const summary = aggregateBattleStats(units, events, [], 2);
    expect(summary.ally.dotDamage).toBe(0);
    expect(summary.ally.damageDealt).toBe(0);
    expect(summary.ally.dotDamageUnattributed).toBe(1050);
    expect(summary.enemy.dotDamageUnattributed).toBe(0);

    const battle: BattleState = {
      sectorId: 'sector_1',
      deployedGearId: 'striker',
      squadSize: 3,
      round: 2,
      turnCounter: 2,
      turnOrder: units.map((u) => u.id),
      activeTurnIndex: 0,
      units,
      selectedTargetId: 'e1',
      selectedAllyTargetId: 'a_live',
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

    act(() => {
      root.render(
        createElement(BattleStatsModal, {
          open: true,
          onClose: () => {},
          battle,
          initialTab: 'overview',
        })
      );
    });

    const sideDamageBox = container.querySelector(
      '[data-testid="live-side-damage"]'
    );
    expect(sideDamageBox?.textContent).toContain('DoT không rõ nguồn:');
    expect(sideDamageBox?.textContent).toContain((1050).toLocaleString());
  });
});
