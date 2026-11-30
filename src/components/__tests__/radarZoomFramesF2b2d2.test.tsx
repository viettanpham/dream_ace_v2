// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import { BattleRadarView } from '../BattleRadarView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  col: number,
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name.slice(0, 6).toUpperCase(),
    side,
    classId: side === 'ally' ? 'striker' : 'interceptor',
    isPlayer,
    row,
    formationCol: col,
    hp: 300,
    shield: 100,
    sp: 50,
    isDefending: false,
    alive: true,
    animState: 'idle',
    statuses: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 400,
      maxShield: 100,
      maxSp: 100,
      speed: 80,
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
    level: 12,
    skillLevel: 1,
    equippedSkillIds: [],
    skillLevels: {},
    skillCooldowns: {},
    usedOnceSkills: [],
  };
}

function make21v21Units(): CombatUnit[] {
  const rowDist: Array<[CombatRow, number]> = [
    ['front', 9],
    ['middle', 6],
    ['back', 6],
  ];
  const units: CombatUnit[] = [];
  for (const side of ['ally', 'enemy'] as const) {
    let idx = 0;
    for (const [row, count] of rowDist) {
      for (let col = 0; col < count; col += 1) {
        const isPlayer = side === 'ally' && idx === 0;
        const id = isPlayer ? 'player_0' : `${side}_${idx}`;
        units.push(
          makeUnit(
            id,
            `${side === 'ally' ? 'Ally' : 'Enemy'}-${idx}`,
            side,
            row,
            col,
            isPlayer
          )
        );
        idx += 1;
      }
    }
  }
  return units;
}

function makeBattle(units: CombatUnit[]): BattleState {
  return {
    sectorId: 's1',
    deployedGearId: 'striker',
    squadSize: 21,
    round: 1,
    turnCounter: 1,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: 'enemy_0',
    selectedAllyTargetId: null,
    lastPlayerTargetId: 'enemy_0',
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
  };
}

describe('TASK F2b-2d2 — Radar zoomed lane BattleUnitFrame grid', () => {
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

  it('1) 21v21 large fixture: zooming an ally lane with 9 ships renders 9 BattleUnitFrames in a 2-col foreignObject grid and 0 zoom ring tokens', () => {
    const battle = makeBattle(make21v21Units());
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_0', 'enemy_1']),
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

    act(() => {
      (
        container!.querySelector(
          '[data-testid="radar-lane-header-ally-front"]'
        ) as HTMLElement
      ).click();
    });

    const zoomFo = container!.querySelector(
      '[data-testid="radar-zoom-body-ally-front"]'
    );
    expect(zoomFo).not.toBeNull();
    const grid = container!.querySelector<HTMLDivElement>(
      '[data-testid="radar-zoom-grid-ally-front"]'
    )!;
    expect(grid.getAttribute('data-grid-cols')).toBe('2');
    expect(grid.style.gridTemplateColumns).toMatch(
      /^repeat\(2,\s*minmax\(0(px)?,\s*1fr\)\)$/
    );
    expect(
      zoomFo!.querySelectorAll('[data-unit-id]')
    ).toHaveLength(9);
    expect(
      container!.querySelectorAll(
        '[data-testid^="radar-unit-"]:not([data-testid="radar-unit-name"])'
      )
    ).toHaveLength(0);
  });

  it('2) tapping a frame inside a zoomed lane triggers the same selection callback as a radar blip', () => {
    const units = make21v21Units();
    const battle = makeBattle(units);
    const onSelectEnemy = vi.fn();
    const onInspectUnit = vi.fn();

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(
            units.filter((u) => u.side === 'enemy' && u.row === 'front').map((u) => u.id)
          ),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          layoutMode: 'pc',
          onSelectEnemy,
          onSelectAlly: vi.fn(),
          onInspectUnit,
        })
      );
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="radar-lane-header-enemy-front"]'
        ) as HTMLElement
      ).click();
    });

    const enemyFrame = container!.querySelector<HTMLElement>(
      '[data-testid="unit-frame-enemy_1"]'
    )!;
    act(() => {
      enemyFrame.click();
    });
    expect(onSelectEnemy).toHaveBeenCalledWith('enemy_1');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="radar-lane-header-ally-front"]'
        ) as HTMLElement
      ).click();
    });
    const allyFrame = container!.querySelector<HTMLElement>(
      '[data-testid="unit-frame-ally_2"]'
    )!;
    act(() => {
      allyFrame.click();
    });
    expect(onInspectUnit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ally_2' })
    );
  });

  it('3) exiting via "Tất cả" restores blips and leaves no frames in the radar', () => {
    const battle = makeBattle(make21v21Units());
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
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

    act(() => {
      (
        container!.querySelector(
          '[data-testid="radar-lane-header-ally-front"]'
        ) as HTMLElement
      ).click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="unit-frame-"][data-unit-id]')
    ).toHaveLength(9);

    act(() => {
      (
        container!.querySelector(
          '[data-testid="radar-zoom-exit"]'
        ) as HTMLElement
      ).click();
    });

    expect(
      container!.querySelectorAll('[data-testid^="unit-frame-"][data-unit-id]')
    ).toHaveLength(0);
    expect(
      container!.querySelectorAll('[data-testid^="radar-blip-"][data-unit-id]')
    ).toHaveLength(42);
  });
});
