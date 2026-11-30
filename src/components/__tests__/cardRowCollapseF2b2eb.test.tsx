// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import { BattleScreen } from '../BattleScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

function makeUnit(
  id: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  index: number
): CombatUnit {
  return {
    id,
    name: `${side === 'ally' ? 'Ally' : 'Foe'}-${index}`,
    callsign: `${side}-${index}`,
    side,
    row,
    formationCol: index,
    isPlayer: side === 'ally' && index === 0,
    classId: side === 'ally' ? 'striker' : 'interceptor',
    level: 10,
    skillLevel: 1,
    skillLevels: { gen_hull_brace: 1 },
    equippedSkillIds: ['gen_hull_brace'],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 500,
      maxShield: 200,
      maxSp: 100,
      speed: 100,
      attackPower: 80,
      defenseRating: 50,
      dodgeChance: 10,
      critChance: 15,
      skillPower: 40,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
    },
    alive: true,
    hp: 400,
    shield: 150,
    sp: 50,
    isDefending: false,
    statuses: [],
    animState: 'idle',
  };
}

function make9v9Units(): CombatUnit[] {
  const rows: CombatRow[] = ['front', 'middle', 'back'];
  const units: CombatUnit[] = [];
  for (let i = 0; i < 9; i += 1) {
    units.push(makeUnit(`a_${i}`, 'ally', rows[i % 3], i));
    units.push(makeUnit(`e_${i}`, 'enemy', rows[i % 3], i));
  }
  return units;
}

function makeBattle(units: CombatUnit[], turnCounter = 1): BattleState {
  const firstEnemy = units.find((u) => u.side === 'enemy' && u.alive);
  return {
    sectorId: 'sector_1',
    deployedGearId: 'striker',
    squadSize: Math.ceil(units.length / 2),
    units,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    round: 1,
    turnCounter,
    selectedTargetId: firstEnemy?.id ?? null,
    selectedAllyTargetId: null,
    lastPlayerTargetId: firstEnemy?.id ?? null,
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

describe('TASK F2b-2e-b — Phone card view lane row collapse/expand', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({
      cardFramesPerRowDesktop: 3,
      cardFramesPerRowPhone: 2,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
    useGameStore.setState({ battle: null, screen: 'HANGAR', adminPanelOpen: false });
  });

  it('1) phone + 9v9: all rows open by default, tapping header collapses only that row to summary with zero frames', () => {
    useGameStore.setState({
      battle: makeBattle(make9v9Units()),
      screen: 'BATTLE',
      battleViewMode: 'card',
    });

    setViewport(360, 760);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    const toggles = container!.querySelectorAll<HTMLButtonElement>(
      '[data-testid^="card-row-toggle-"]'
    );
    expect(toggles).toHaveLength(6);
    toggles.forEach((btn) => {
      expect(btn.getAttribute('aria-expanded')).toBe('true');
      expect(btn.textContent).toContain('▼');
    });
    expect(
      container!.querySelectorAll(
        '[data-testid^="unit-frame-a_"], [data-testid^="unit-frame-e_"]'
      )
    ).toHaveLength(18);

    const allyFrontBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-front"]'
    )!;
    act(() => {
      allyFrontBtn.click();
    });

    const collapsedBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-front"]'
    )!;
    expect(collapsedBtn.getAttribute('aria-expanded')).toBe('false');
    expect(collapsedBtn.textContent).toContain('▶');
    expect(collapsedBtn.textContent).toContain('TIỀN TUYẾN · 3 tàu · HP 80%');
    expect(
      container!.querySelector('[data-testid="card-frame-grid-ally-front"]')
    ).toBeNull();
    const allyFrontBox = container!.querySelector<HTMLDivElement>(
      '[data-card-row="ally-front"]'
    )!;
    expect(allyFrontBox.querySelectorAll('[data-testid^="unit-frame-"]')).toHaveLength(
      0
    );
    expect(allyFrontBox.getAttribute('data-row-state')).toBe('exposed');

    const allyMidBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-middle"]'
    )!;
    expect(allyMidBtn.getAttribute('aria-expanded')).toBe('true');
    expect(
      container!.querySelector('[data-testid="card-frame-grid-ally-middle"]')
    ).not.toBeNull();
    expect(
      container!.querySelectorAll(
        '[data-testid^="unit-frame-a_"], [data-testid^="unit-frame-e_"]'
      )
    ).toHaveLength(15);
  });

  it('2) collapsed summary shows dead count only when a ship is dead and shows actor dot when actor is inside', () => {
    const units = make9v9Units();
    useGameStore.setState({
      battle: makeBattle(units, 1),
      screen: 'BATTLE',
      battleViewMode: 'card',
    });

    setViewport(360, 760);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    // a_0 is active turn in ally-front; ally-middle has no dead ship and no actor
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="card-row-toggle-ally-front"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="card-row-toggle-ally-middle"]'
        )!
        .click();
    });

    const frontCollapsed = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-front"]'
    )!;
    expect(frontCollapsed.textContent).not.toContain('tàu chết');
    expect(
      container!.querySelector('[data-testid="card-row-actor-dot-ally-front"]')
    ).not.toBeNull();

    const midAliveCollapsed = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-middle"]'
    )!;
    expect(midAliveCollapsed.textContent).not.toContain('tàu chết');
    expect(
      container!.querySelector('[data-testid="card-row-actor-dot-ally-middle"]')
    ).toBeNull();

    // Advance turn with one dead ship in ally-middle (collapse state persists mid-battle)
    const nextUnits = units.map((u) =>
      u.id === 'a_1' ? { ...u, alive: false, hp: 0 } : u
    );
    act(() => {
      useGameStore.setState({ battle: makeBattle(nextUnits, 2) });
    });

    const midDeadCollapsed = container!.querySelector<HTMLButtonElement>(
      '[data-testid="card-row-toggle-ally-middle"]'
    )!;
    expect(midDeadCollapsed.textContent).toContain('1 tàu chết');
    expect(midDeadCollapsed.textContent).toContain('HP 53%');
  });

  it('3) desktop (compact false) renders no row collapse toggle buttons', () => {
    useGameStore.setState({
      battle: makeBattle(make9v9Units()),
      screen: 'BATTLE',
      battleViewMode: 'card',
    });

    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    expect(
      container!.querySelectorAll('[data-testid^="card-row-toggle-"]')
    ).toHaveLength(0);
    expect(
      container!.querySelectorAll(
        '[data-testid^="unit-frame-a_"], [data-testid^="unit-frame-e_"]'
      )
    ).toHaveLength(18);
  });
});
