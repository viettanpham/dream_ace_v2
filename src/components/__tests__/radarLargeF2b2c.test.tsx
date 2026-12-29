// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import {
  BattleRadarView,
  buildRowLanes,
  computeLaneTokenRadius,
  computeUnitPositions,
} from '../BattleRadarView';

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  const alive = overrides.alive ?? true;
  return {
    id,
    name,
    callsign: name.slice(0, 6).toUpperCase(),
    side,
    classId: side === 'ally' ? 'striker' : 'interceptor',
    isPlayer: false,
    row,
    formationCol: 0,
    hp: alive ? 100 : 0,
    shield: alive ? 50 : 0,
    sp: 50,
    isDefending: false,
    alive,
    animState: 'idle',
    statuses: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 100,
      maxShield: 100,
      maxSp: 100,
      speed: 75,
      attackPower: 120,
      defenseRating: 45,
      dodgeChance: 8,
      critChance: 12,
      skillPower: 30,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    level: 10,
    skillLevel: 1,
    equippedSkillIds: [],
    skillLevels: {},
    skillCooldowns: {},
    usedOnceSkills: [],
    ...overrides,
  };
}

function makeLarge50v50Units(): CombatUnit[] {
  const rowDist: Array<[CombatRow, number]> = [
    ['front', 17],
    ['middle', 17],
    ['back', 16],
  ];
  const units: CombatUnit[] = [];
  for (const side of ['ally', 'enemy'] as const) {
    let idx = 0;
    for (const [row, count] of rowDist) {
      for (let col = 0; col < count; col++) {
        const isPlayer = side === 'ally' && idx === 0;
        const id = isPlayer ? 'player_0' : `${side}_${idx}`;
        const hp = idx === 1 ? 35 : idx === 2 ? 15 : 80;
        const shield = idx === 3 ? 0 : 40;
        units.push(
          makeUnit(id, `${side === 'ally' ? 'Ally' : 'Enemy'}-${idx}`, side, row, {
            isPlayer,
            formationCol: col,
            hp,
            shield,
          })
        );
        idx += 1;
      }
    }
  }
  return units;
}

function makeBattle(units: CombatUnit[], overrides: Partial<BattleState> = {}): BattleState {
  return {
    sectorId: 's1',
    deployedGearId: 'striker',
    squadSize: 50,
    round: 1,
    turnCounter: 1,
    turnOrder: units.filter((u) => u.alive).map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: 'enemy_0',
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

describe('TASK F2b-2c — Radar LARGE class (21-50 per side): blips + lane summary', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    useGameStore.setState({
      language: 'vi',
      battleViewMode: 'radar',
      autoBattleEnabled: false,
      skipAnimations: true,
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    container = null;
  });

  it('1) Large 50v50: 100 blips rendered, 0 RadarUnitMarker, HP bands, outlines/brackets/rings, player name tag, title, tap select', () => {
    const units = makeLarge50v50Units();
    const onSelectEnemy = vi.fn();
    const onInspectUnit = vi.fn();

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(units, { selectedTargetId: 'enemy_0' }),
          activeUnitId: 'ally_1',
          validBasicTargetIds: new Set(['enemy_0']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          reducedMotionMode: 'on',
          layoutMode: 'pc',
          selectedUnitId: 'ally_2',
          onSelectEnemy,
          onSelectAlly: vi.fn(),
          onInspectUnit,
        })
      );
    });

    const radarRoot = container!.querySelector('[data-testid="battle-radar-container"]');
    expect(radarRoot?.getAttribute('data-size-class')).toBe('large');

    const blips = container!.querySelectorAll('[data-testid^="radar-blip-"][data-unit-id]');
    expect(blips.length).toBe(100);
    expect(container!.querySelectorAll('[data-testid^="radar-unit-"]').length).toBe(0);

    // No foreignObject inside any blip
    for (const blip of Array.from(blips)) {
      expect(blip.querySelector('foreignObject')).toBeNull();
    }

    // HP% colors (>=50 green, 25-50 amber, <25 red)
    expect(
      container!.querySelector('[data-testid="radar-blip-player_0"]')?.getAttribute('data-hp-band')
    ).toBe('green');
    expect(
      container!.querySelector('[data-testid="radar-blip-ally_1"]')?.getAttribute('data-hp-band')
    ).toBe('amber');
    expect(
      container!.querySelector('[data-testid="radar-blip-ally_2"]')?.getAttribute('data-hp-band')
    ).toBe('red');

    // 1px HP-blended outline + liquid fill inside team shape
    const shieldShape = container!.querySelector('[data-testid="radar-blip-shape-player_0"]');
    expect(shieldShape?.getAttribute('stroke-width')).toBe('1');
    expect(shieldShape?.getAttribute('fill')).toBe('#000000');
    const shieldLiquid = container!.querySelector('[data-testid="radar-liquid-shield-player_0"]');
    expect(Number(shieldLiquid?.getAttribute('fill-opacity'))).toBeCloseTo(0.65, 2);
    const noShieldShape = container!.querySelector('[data-testid="radar-blip-shape-ally_3"]');
    expect(noShieldShape?.getAttribute('stroke-width')).toBe('1');

    // Acting unit: 1.5x scale + 4 white corner brackets (no orange actor ring)
    expect(container!.querySelector('[data-testid="radar-blip-actor-ring-ally_1"]')).toBeNull();
    expect(
      container!.querySelector('[data-testid="radar-blip-scale-ally_1"]')?.getAttribute('data-scale')
    ).toBe('1.5');
    expect(
      container!.querySelector('[data-testid="radar-acting-brackets-ally_1"]')?.getAttribute('stroke')
    ).toBe('#ffffff');
    expect(
      container!.querySelector('[data-testid="radar-blip-ally_1"]')?.getAttribute('data-reduced-motion')
    ).toBe('true');

    const selectedRing = container!.querySelector('[data-testid="radar-blip-selected-ring-ally_2"]');
    expect(selectedRing?.getAttribute('stroke')).toBe('#ffffff');
    expect(selectedRing?.getAttribute('stroke-dasharray')).toBe('3 2');

    const targetBrackets = container!.querySelector('[data-testid="radar-blip-target-brackets-enemy_0"]');
    expect(targetBrackets?.getAttribute('stroke')).toBe('#ef4444');

    // Player name tag hidden by default in large battles until hovered or selected (UI-PACK-1) + exact <title>
    expect(container!.querySelectorAll('[data-testid="radar-blip-player-name"]').length).toBe(0);
    const titleEl = container!.querySelector('[data-testid="radar-blip-player_0"] title');
    expect(titleEl?.textContent).toBe('Ally-0 · HP 80/100 · Khiên 40/100');

    // Tap selects unit
    const ally5 = container!.querySelector('[data-testid="radar-blip-ally_5"]') as SVGGElement;
    act(() => {
      ally5.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onInspectUnit).toHaveBeenCalledWith(expect.objectContaining({ id: 'ally_5' }));
  });

  it('2) Large 50v50: 17 units in a desktop lane -> r === 12, all inside lane & x >= 8 (desktop & phone)', () => {
    const units = makeLarge50v50Units();
    const lanes = buildRowLanes(true, 720, 420, units);
    const allyFront = lanes.find((l) => l.side === 'ally' && l.row === 'front')!;

    expect(computeLaneTokenRadius(true, allyFront, 17, 50, 'large')).toBe(12);
    const posMap = computeUnitPositions(units, lanes, true, 'large');
    const frontAllies = units.filter((u) => u.side === 'ally' && u.row === 'front');
    expect(frontAllies.length).toBe(17);

    const distinctXs = new Set(frontAllies.map((u) => Number(posMap.get(u.id)!.x.toFixed(1))));
    expect(distinctXs.size).toBe(2);

    for (const u of units) {
      const p = posMap.get(u.id)!;
      const lane = lanes.find((l) => l.side === u.side && l.row === u.row)!;
      expect(p.x).toBeGreaterThanOrEqual(8);
      expect(p.x - 12).toBeGreaterThanOrEqual(lane.x);
      expect(p.x + 12).toBeLessThanOrEqual(lane.x + lane.w);
      expect(p.y - 12).toBeGreaterThanOrEqual(lane.y + 32);
      expect(p.y + 12).toBeLessThanOrEqual(lane.y + lane.h);
    }

    // Phone 2 sub-rows x ceil(n/2)
    const phoneLanes = buildRowLanes(false, 380, 500, units);
    const phonePos = computeUnitPositions(units, phoneLanes, false, 'large');
    for (const u of units) {
      const p = phonePos.get(u.id)!;
      const lane = phoneLanes.find((l) => l.side === u.side && l.row === u.row)!;
      const r = computeLaneTokenRadius(false, lane, u.row === 'back' ? 16 : 17, 50, 'large');
      expect(r).toBeGreaterThanOrEqual(6);
      expect(r).toBeLessThanOrEqual(12);
      expect(p.x).toBeGreaterThanOrEqual(8);
      expect(p.x - r).toBeGreaterThanOrEqual(lane.x);
      expect(p.x + r).toBeLessThanOrEqual(lane.x + lane.w);
      expect(p.y - r).toBeGreaterThanOrEqual(lane.y + 20);
      expect(p.y + r).toBeLessThanOrEqual(lane.y + lane.h);
    }
  });

  it('3) Large 50v50: dead ship keeps exact slot as grey X at 50% opacity (no tap) so neighbours never jump', () => {
    const aliveUnits = makeLarge50v50Units();
    const lanes = buildRowLanes(true, 720, 420, aliveUnits);
    const posBefore = computeUnitPositions(aliveUnits, lanes, true, 'large');

    const withDead = aliveUnits.map((u) =>
      u.id === 'ally_4' ? { ...u, alive: false, hp: 0, shield: 0 } : u
    );
    const posAfter = computeUnitPositions(withDead, lanes, true, 'large');

    for (const u of aliveUnits) {
      expect(posAfter.get(u.id)).toEqual(posBefore.get(u.id));
    }

    const onInspectUnit = vi.fn();
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(withDead),
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_0']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          layoutMode: 'pc',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit,
        })
      );
    });

    const deadBlip = container!.querySelector('[data-testid="radar-blip-ally_4"]') as SVGGElement;
    expect(deadBlip.getAttribute('data-unit-down')).toBe('true');
    expect(deadBlip.getAttribute('opacity')).toBe('0.5');
    expect(deadBlip.getAttribute('pointer-events')).toBe('none');
    expect(deadBlip.querySelector('[data-testid="radar-blip-dead-x-ally_4"]')).not.toBeNull();
    act(() => {
      deadBlip.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onInspectUnit).not.toHaveBeenCalled();
  });

  it('4) Large 50v50: lane headers show "12/17" + two 3px bars on desktop, and "Tiền tuyến · 12/17 · HP 64% · Khiên 31%" on phone', () => {
    // Build ally front lane with 17 units: 12 alive, 5 dead; total HP = 12*90.66 = 1088 / 1700 -> 64%; total Shield = 527 / 1700 -> 31%
    let frontIdx = 0;
    const units = makeLarge50v50Units().map((u) => {
      if (u.side === 'ally' && u.row === 'front') {
        const cur = frontIdx;
        frontIdx += 1;
        if (cur >= 12) {
          return { ...u, alive: false, hp: 0, shield: 0 };
        }
        // 12 alive sum to 1088 HP (64% of 1700) and 527 Shield (31% of 1700)
        return {
          ...u,
          hp: cur < 8 ? 91 : 90, // 8*91 + 4*90 = 728 + 360 = 1088
          shield: cur < 11 ? 44 : 43, // 11*44 + 43 = 484 + 43 = 527
        };
      }
      return u;
    });

    // Desktop 2-line header
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(units),
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_0']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          layoutMode: 'pc',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit: vi.fn(),
        })
      );
    });

    const desktopHeader = container!.querySelector(
      '[data-testid="radar-lane-header-ally-front"]'
    );
    expect(desktopHeader?.textContent).toContain('TIỀN TUYẾN');
    expect(
      container!.querySelector('[data-testid="radar-lane-count-ally-front"]')?.textContent
    ).toBe('12/17');
    const hpBar = container!.querySelector('[data-testid="radar-lane-hp-bar-ally-front"]');
    const shieldBar = container!.querySelector('[data-testid="radar-lane-shield-bar-ally-front"]');
    expect(hpBar?.className).toContain('h-[3px]');
    expect(shieldBar?.className).toContain('h-[3px]');
    expect((hpBar?.firstElementChild as HTMLElement)?.style.width).toBe('64%');
    expect((shieldBar?.firstElementChild as HTMLElement)?.style.width).toBe('31%');

    // Phone 1-line header
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(units),
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_0']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          layoutMode: 'phone-portrait',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit: vi.fn(),
        })
      );
    });

    const phoneHeader = container!.querySelector(
      '[data-testid="radar-lane-header-ally-front"]'
    );
    expect(phoneHeader?.textContent).toBe('TIỀN TUYẾN · 12/17 · HP 64% · Khiên 31%');
  });
});
