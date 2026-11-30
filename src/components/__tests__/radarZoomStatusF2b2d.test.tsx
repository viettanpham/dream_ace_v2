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
} from '../BattleRadarView';
import { RadarStatusBoard } from '../RadarStatusBoard';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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
        units.push(
          makeUnit(id, `${side === 'ally' ? 'Ally' : 'Enemy'}-${idx}`, side, row, {
            isPlayer,
            formationCol: col,
          })
        );
        idx += 1;
      }
    }
  }
  return units;
}

function makeBattle(
  units: CombatUnit[],
  overrides: Partial<BattleState> = {}
): BattleState {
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

describe('TASK F2b-2d — Large radar lane zoom + status board priority', () => {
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

  it('1) tap lane header -> zoomed lane takes side width with MEDIUM tokens, other 2 lanes on side become strips, other side unchanged', () => {
    const units = makeLarge50v50Units();
    const battle = makeBattle(units);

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

    const headerBtn = container!.querySelector(
      '[data-testid="radar-lane-header-ally-front"]'
    ) as HTMLElement;
    expect(headerBtn).not.toBeNull();

    act(() => {
      headerBtn.click();
    });

    const radarContainer = container!.querySelector(
      '[data-testid="battle-radar-container"]'
    )!;
    expect(radarContainer.getAttribute('data-zoomed-lane')).toBe('ally-front');

    // Zoomed lane rect takes side's remaining width after two 24px strips; enemy side unchanged
    const allyFrontGroup = container!.querySelector(
      '[data-row-band="ally-front"] rect'
    )!;
    const allyMidStrip = container!.querySelector(
      '[data-row-band="ally-middle"] rect'
    )!;
    const allyBackStrip = container!.querySelector(
      '[data-row-band="ally-back"] rect'
    )!;
    const enemyFrontRect = container!.querySelector(
      '[data-row-band="enemy-front"] rect'
    )!;
    expect(Number(allyMidStrip.getAttribute('width'))).toBe(24);
    expect(Number(allyBackStrip.getAttribute('width'))).toBe(24);
    expect(Number(allyFrontGroup.getAttribute('width'))).toBeGreaterThan(270);
    expect(Number(enemyFrontRect.getAttribute('width'))).toBeCloseTo(110.67, 1);

    // Strip headers show only "17/17" / "16/16"
    expect(
      container!
        .querySelector('[data-testid="radar-lane-header-ally-middle"]')
        ?.textContent?.trim()
    ).toBe('17/17');
    expect(
      container!
        .querySelector('[data-testid="radar-lane-header-ally-back"]')
        ?.textContent?.trim()
    ).toBe('16/16');

    // Zoomed lane renders BattleUnitFrame grid (17) with 0 medium ring tokens while enemy side keeps 50 blips
    expect(
      container!.querySelectorAll(
        '[data-testid^="radar-unit-"]:not([data-testid="radar-unit-name"])'
      )
    ).toHaveLength(0);
    expect(
      container!.querySelectorAll(
        '[data-testid="radar-zoom-body-ally-front"] [data-unit-id]'
      )
    ).toHaveLength(17);
    expect(
      container!.querySelectorAll('[data-testid^="radar-blip-"][data-unit-id]')
    ).toHaveLength(50);

    // Phone layout check: zoomed lane takes remaining height, others collapse to 20px, other side unchanged
    const phoneBaseLanes = buildRowLanes(false, 380, 500, units, null);
    const phoneLanes = buildRowLanes(false, 380, 500, units, {
      side: 'ally',
      row: 'front',
    });
    const phoneZoomed = phoneLanes.find(
      (l) => l.side === 'ally' && l.row === 'front'
    )!;
    const phoneStrip = phoneLanes.find(
      (l) => l.side === 'ally' && l.row === 'middle'
    )!;
    const phoneEnemy = phoneLanes.find(
      (l) => l.side === 'enemy' && l.row === 'front'
    )!;
    const phoneBaseEnemy = phoneBaseLanes.find(
      (l) => l.side === 'enemy' && l.row === 'front'
    )!;
    expect(phoneZoomed.h).toBeGreaterThan(150);
    expect(phoneStrip.h).toBe(20);
    expect(phoneEnemy.h).toBeCloseTo(phoneBaseEnemy.h, 2);
  });

  it('2) exit zoom via "Tất cả" chip restores full 6-lane large view with 100 blips', () => {
    const units = makeLarge50v50Units();
    const battle = makeBattle(units);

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

    const exitChip = container!.querySelector(
      '[data-testid="radar-zoom-exit"]'
    ) as HTMLButtonElement;
    expect(exitChip).not.toBeNull();
    expect(exitChip.textContent).toContain('Tất cả');

    act(() => {
      exitChip.click();
    });

    expect(
      container!
        .querySelector('[data-testid="battle-radar-container"]')
        ?.getAttribute('data-zoomed-lane')
    ).toBe('none');
    expect(
      container!.querySelector('[data-testid="radar-zoom-exit"]')
    ).toBeNull();
    expect(
      container!.querySelectorAll(
        '[data-testid^="radar-unit-"]:not([data-testid="radar-unit-name"])'
      )
    ).toHaveLength(0);
    expect(
      container!.querySelectorAll('[data-testid^="radar-blip-"][data-unit-id]')
    ).toHaveLength(100);
  });

  it('3) zoom auto-exits when the zoomed lane has no alive ships left', () => {
    const units = makeLarge50v50Units();
    const battle = makeBattle(units);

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
          '[data-testid="radar-lane-header-enemy-front"]'
        ) as HTMLElement
      ).click();
    });
    expect(
      container!
        .querySelector('[data-testid="battle-radar-container"]')
        ?.getAttribute('data-zoomed-lane')
    ).toBe('enemy-front');

    // All enemy-front ships are defeated
    const updatedUnits = units.map((u) =>
      u.side === 'enemy' && u.row === 'front'
        ? { ...u, alive: false, hp: 0, shield: 0 }
        : u
    );
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(updatedUnits),
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_17']),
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

    expect(
      container!
        .querySelector('[data-testid="battle-radar-container"]')
        ?.getAttribute('data-zoomed-lane')
    ).toBe('none');
    expect(
      container!.querySelectorAll(
        '[data-testid^="radar-unit-"]:not([data-testid="radar-unit-name"])'
      )
    ).toHaveLength(0);
    expect(
      container!.querySelectorAll('[data-testid^="radar-blip-"][data-unit-id]')
    ).toHaveLength(100);
  });

  it('4) RadarStatusBoard shows 8 prioritized rows + "Xem tất cả" in large class, and all rows without button in small class', () => {
    const largeUnits = makeLarge50v50Units().map((u, idx) => {
      // Give 14 units statuses (including debuffs & priority candidates)
      if (u.id === 'player_0') {
        return {
          ...u,
          statuses: [{ type: 'atk_up' as const, sourceId: u.id, turnsRemaining: 2, magnitude: 0.15 }],
        };
      }
      if (u.id === 'ally_5' || u.id === 'enemy_5' || u.id === 'enemy_9') {
        return {
          ...u,
          statuses: [{ type: 'def_up' as const, sourceId: u.id, turnsRemaining: 2, magnitude: 0.2 }],
        };
      }
      if (u.id === 'enemy_10' || u.id === 'ally_10') {
        return {
          ...u,
          statuses: [
            { type: 'burn' as const, sourceId: 'player_0', turnsRemaining: 2, magnitude: 0.1 },
            { type: 'slow' as const, sourceId: 'player_0', turnsRemaining: 2, magnitude: 0.15 },
          ],
        };
      }
      if (idx < 20) {
        return {
          ...u,
          statuses: [{ type: 'burn' as const, sourceId: 'player_0', turnsRemaining: 2, magnitude: 0.1 }],
        };
      }
      return u;
    });

    act(() => {
      root!.render(
        createElement(RadarStatusBoard, {
          units: largeUnits,
          variant: 'desktop',
          collapsed: false,
          onToggleCollapse: vi.fn(),
          selectedUnitId: 'enemy_9',
          activeUnitId: 'ally_5',
          actorTargetIds: ['enemy_5'],
          onSelectUnit: vi.fn(),
        })
      );
    });

    const initialLargeRows = container!.querySelectorAll(
      '[data-testid^="status-board-row-"]'
    );
    expect(initialLargeRows).toHaveLength(8);
    // Priority units included: selected (enemy_9), player (player_0), actor (ally_5), target (enemy_5), most debuffs ally first (ally_10, enemy_10)
    expect(
      container!.querySelector('[data-testid="status-board-row-enemy_9"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="status-board-row-player_0"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="status-board-row-ally_5"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="status-board-row-enemy_5"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="status-board-row-ally_10"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="status-board-row-enemy_10"]')
    ).not.toBeNull();

    const showAllBtn = container!.querySelector(
      '[data-testid="status-board-show-all"]'
    ) as HTMLButtonElement;
    expect(showAllBtn).not.toBeNull();
    expect(showAllBtn.textContent).toContain('Xem tất cả');

    // Expand -> shows all rows; tap again -> collapses back to 8
    act(() => {
      showAllBtn.click();
    });
    const expandedCount = container!.querySelectorAll(
      '[data-testid^="status-board-row-"]'
    ).length;
    expect(expandedCount).toBeGreaterThan(8);

    act(() => {
      showAllBtn.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="status-board-row-"]')
    ).toHaveLength(8);

    // Small class (8v8 = 12 units with statuses) shows ALL 12 rows and NO "Xem tất cả" button
    const smallUnits: CombatUnit[] = [];
    for (let i = 0; i < 6; i++) {
      smallUnits.push(
        makeUnit(`sa_${i}`, `SAlly-${i}`, 'ally', 'front', {
          isPlayer: i === 0,
          formationCol: i,
          statuses: [{ type: 'atk_up', sourceId: `sa_${i}`, turnsRemaining: 2, magnitude: 0.1 }],
        }),
        makeUnit(`se_${i}`, `SEnemy-${i}`, 'enemy', 'front', {
          formationCol: i,
          statuses: [{ type: 'burn', sourceId: 'sa_0', turnsRemaining: 2, magnitude: 0.1 }],
        })
      );
    }

    act(() => {
      root!.render(
        createElement(RadarStatusBoard, {
          units: smallUnits,
          variant: 'desktop',
          collapsed: false,
          onToggleCollapse: vi.fn(),
          onSelectUnit: vi.fn(),
        })
      );
    });

    expect(
      container!.querySelectorAll('[data-testid^="status-board-row-"]')
    ).toHaveLength(12);
    expect(
      container!.querySelector('[data-testid="status-board-show-all"]')
    ).toBeNull();
  });
});
