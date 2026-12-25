// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleState, CombatUnit } from '../../types/game';
import {
  computeLiquidFillMetrics,
  computeLiquidHpOutlineColor,
} from '../../utils/battleDisplay';
import { BattleRadarView } from '../BattleRadarView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function makeUnit(
  id: string,
  side: 'ally' | 'enemy',
  row: 'front' | 'middle' | 'back',
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  const maxHp = overrides.derived?.maxHp ?? 100;
  const maxShield = overrides.derived?.maxShield ?? 100;
  return {
    id,
    name: id,
    side,
    isPlayer: id === 'player_0',
    row,
    formationCol: 0,
    level: 5,
    classId: 'interceptor',
    alive: true,
    hp: 80,
    shield: 40,
    sp: 50,
    gauge: 0,
    statuses: [],
    derived: {
      maxHp,
      maxShield,
      maxSp: 100,
      atk: 20,
      def: 10,
      spd: 100,
      critChance: 0.1,
      critDamage: 1.5,
      dodge: 0.05,
      accuracy: 0.95,
      armorPen: 0,
      shieldRegen: 0,
      hpRegen: 0,
      ...overrides.derived,
    },
    ...overrides,
  } as CombatUnit;
}

function makeBattle(units: CombatUnit[], overrides: Partial<BattleState> = {}): BattleState {
  return {
    sectorId: 'iron_citadel',
    deployedGearId: 'striker',
    squadSize: Math.max(
      units.filter((u) => u.side === 'ally').length,
      units.filter((u) => u.side === 'enemy').length
    ),
    round: 1,
    turnCounter: 1,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: null,
    selectedAllyTargetId: null,
    lastPlayerTargetId: null,
    autoStopNotice: null,
    wingmanChat: null,
    log: [],
    events: [],
    roundSnapshots: [],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
    ...overrides,
  };
}

function makeCountUnits(allyCount: number, enemyCount: number): CombatUnit[] {
  const rows: Array<'front' | 'middle' | 'back'> = ['front', 'middle', 'back'];
  const units: CombatUnit[] = [];
  for (let i = 0; i < allyCount; i += 1) {
    const id = i === 0 ? 'player_0' : `ally_${i}`;
    units.push(
      makeUnit(id, 'ally', rows[i % 3], {
        formationCol: Math.floor(i / 3),
      })
    );
  }
  for (let i = 0; i < enemyCount; i += 1) {
    units.push(
      makeUnit(`enemy_${i}`, 'enemy', rows[i % 3], {
        formationCol: Math.floor(i / 3),
      })
    );
  }
  return units;
}

function renderRadar(units: CombatUnit[], activeUnitId: string) {
  act(() => {
    root!.render(
      createElement(BattleRadarView, {
        battle: makeBattle(units),
        activeUnitId,
        layoutMode: 'pc',
        validBasicTargetIds: new Set<string>(),
        canPlayerManualAct: false,
        hasSingleAllySkill: false,
        autoBattleEnabled: false,
        skipAnimations: true,
        onSelectEnemy: vi.fn(),
        onSelectAlly: vi.fn(),
        onInspectUnit: vi.fn(),
      })
    );
  });
}

describe('RADAR-UI-1 — Medium & large liquid markers and acting brackets', () => {
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    vi.restoreAllMocks();
  });

  it('1) liquid fill heights follow HP and shield with black empty bg and 0.65 shield opacity', () => {
    const m = computeLiquidFillMetrics(60, 100, 30, 100, 12);
    expect(m.hpRatio).toBeCloseTo(0.6, 4);
    expect(m.shieldRatio).toBeCloseTo(0.3, 4);
    expect(m.hpHeight).toBeCloseTo(m.fillRadius * 2 * 0.6, 2);
    expect(m.shieldHeight).toBeCloseTo(m.fillRadius * 2 * 0.3, 2);
    expect(m.hpY).toBeCloseTo(m.fillRadius - m.hpHeight, 2);
    expect(m.shieldY).toBeCloseTo(m.fillRadius - m.shieldHeight, 2);

    const units = makeCountUnits(20, 20);
    units[0].hp = 60;
    units[0].shield = 30;
    renderRadar(units, 'ally_1');

    const bg = container!.querySelector('[data-testid="radar-liquid-bg-player_0"]');
    const hpRect = container!.querySelector('[data-testid="radar-liquid-hp-player_0"]');
    const shdRect = container!.querySelector('[data-testid="radar-liquid-shield-player_0"]');
    expect(bg?.getAttribute('fill')).toBe('#000000');
    expect(hpRect?.getAttribute('fill')).toBe('#22c55e');
    expect(Number(hpRect?.getAttribute('data-hp-ratio'))).toBeCloseTo(0.6, 3);
    expect(shdRect?.getAttribute('fill')).toBe('#38bdf8');
    expect(Number(shdRect?.getAttribute('fill-opacity'))).toBeCloseTo(0.65, 2);
    expect(Number(shdRect?.getAttribute('data-shield-ratio'))).toBeCloseTo(0.3, 3);
  });

  it('2) outline colour matches exact stops at 100 / 50 / 25 / 5', () => {
    expect(computeLiquidHpOutlineColor(100, 100)).toBe('#22c55e');
    expect(computeLiquidHpOutlineColor(50, 100)).toBe('#facc15');
    expect(computeLiquidHpOutlineColor(25, 100)).toBe('#f97316');
    expect(computeLiquidHpOutlineColor(5, 100)).toBe('#ef4444');
    const mid = computeLiquidHpOutlineColor(75, 100);
    expect(mid).not.toBe('#22c55e');
    expect(mid).not.toBe('#facc15');
  });

  it('3) large radar shows buff (green top) and debuff (red lower right) dots with no numbers', () => {
    const units = makeCountUnits(30, 30);
    units[1].statuses = [
      { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
      { type: 'shield_break', turnsRemaining: 2, sourceSkillId: 's2' },
    ] as CombatUnit['statuses'];
    units[2].statuses = [
      { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
    ] as CombatUnit['statuses'];

    renderRadar(units, 'player_0');

    const radarRoot = container!.querySelector('[data-testid="battle-radar-container"]');
    expect(radarRoot?.getAttribute('data-size-class')).toBe('large');

    const dotsGroup = container!.querySelector('[data-testid="radar-status-dots-ally_1"]');
    const buffDot = container!.querySelector('[data-testid="radar-buff-dot-ally_1"]');
    const debuffDot = container!.querySelector('[data-testid="radar-debuff-dot-ally_1"]');
    expect(buffDot?.getAttribute('fill')).toBe('#22c55e');
    expect(debuffDot?.getAttribute('fill')).toBe('#ef4444');
    expect(Number(debuffDot?.getAttribute('cy'))).toBeGreaterThan(
      Number(buffDot?.getAttribute('cy'))
    );
    expect(Number(debuffDot?.getAttribute('cx'))).toBeGreaterThan(
      Number(buffDot?.getAttribute('cx'))
    );
    expect(dotsGroup?.textContent ?? '').toBe('');
    expect(container!.querySelector('[data-testid="radar-buff-dot-ally_2"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-debuff-dot-ally_2"]')).toBeNull();
  });

  it('4) acting unit uses white corner brackets and 1.2x (medium) / 1.5x (large) scale, dots inside', () => {
    const medUnits = makeCountUnits(20, 20);
    medUnits[1].statuses = [
      { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
    ] as CombatUnit['statuses'];
    renderRadar(medUnits, 'ally_1');

    const medScale = container!.querySelector('[data-testid="radar-marker-scale-ally_1"]');
    expect(medScale?.getAttribute('data-scale')).toBe('1.2');
    expect(medScale?.getAttribute('transform')).toBe('scale(1.2)');
    expect(medScale?.querySelector('[data-testid="radar-buff-dot-ally_1"]')).not.toBeNull();
    const medBrackets = container!.querySelector('[data-testid="radar-acting-brackets-ally_1"]');
    expect(medBrackets?.getAttribute('stroke')).toBe('#ffffff');
    expect(container!.querySelector('[data-testid="radar-acting-ring-ally_1"]')).toBeNull();
    expect(
      container!.querySelector('[data-testid="radar-marker-shape-ally_1"]')?.getAttribute('stroke')
    ).not.toBe('#fef08a');
    expect(
      container!.querySelector('[data-testid="radar-marker-scale-ally_2"]')?.getAttribute('data-scale')
    ).toBe('1');

    const largeUnits = makeCountUnits(30, 30);
    largeUnits[1].statuses = [
      { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
    ] as CombatUnit['statuses'];
    renderRadar(largeUnits, 'ally_1');

    const lgScale = container!.querySelector('[data-testid="radar-blip-scale-ally_1"]');
    expect(lgScale?.getAttribute('data-scale')).toBe('1.5');
    expect(lgScale?.getAttribute('transform')).toBe('scale(1.5)');
    expect(lgScale?.querySelector('[data-testid="radar-buff-dot-ally_1"]')).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="radar-acting-brackets-ally_1"]')?.getAttribute('stroke')
    ).toBe('#ffffff');
    expect(container!.querySelector('[data-testid="radar-blip-actor-ring-ally_1"]')).toBeNull();
    expect(
      container!.querySelector('[data-testid="radar-blip-scale-ally_2"]')?.getAttribute('data-scale')
    ).toBe('1');
  });

  it('5) small radar keeps concentric HP/shield/SP rings and no liquid fill', () => {
    const units = makeCountUnits(3, 3);
    renderRadar(units, 'player_0');

    const radarRoot = container!.querySelector('[data-testid="battle-radar-container"]');
    expect(radarRoot?.getAttribute('data-size-class')).toBe('small');
    expect(container!.querySelector('[data-testid="radar-rings-player_0"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-ring-hp-player_0"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-ring-shield-player_0"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-ring-sp-player_0"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-liquid-player_0"]')).toBeNull();
    expect(container!.querySelector('[data-testid="radar-acting-ring-player_0"]')).not.toBeNull();
  });
});
