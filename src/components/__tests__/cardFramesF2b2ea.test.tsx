// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import {
  sanitizeCardFramesPerRowDesktop,
  sanitizeCardFramesPerRowPhone,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import { AdminPanel } from '../AdminPanel';
import { BattleScreen } from '../BattleScreen';
import { BattleUnitFrame } from '../BattleUnitFrame';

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

function makeSideSquadUnits(perSide: number): CombatUnit[] {
  const rows: CombatRow[] = ['front', 'middle', 'back'];
  const units: CombatUnit[] = [];
  for (let i = 0; i < perSide; i += 1) {
    units.push(makeUnit(`a_${i}`, 'ally', rows[i % 3], i));
  }
  for (let i = 0; i < perSide; i += 1) {
    units.push(makeUnit(`e_${i}`, 'enemy', rows[i % 3], i));
  }
  return units;
}

function makeBattle(units: CombatUnit[]): BattleState {
  const firstEnemy = units.find((u) => u.side === 'enemy' && u.alive);
  return {
    sectorId: 'sector_1',
    deployedGearId: 'striker',
    squadSize: Math.ceil(units.length / 2),
    units,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    round: 1,
    turnCounter: 1,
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

function setReactInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK F2b-2e-a — BattleUnitFrame & medium/large card grid', () => {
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

  it('1) 9v9 fixture renders BattleUnitFrame (no BattleUnitCard) with desktop=3 and phone=2 grid columns', () => {
    const units = makeSideSquadUnits(9);
    useGameStore.setState({
      battle: makeBattle(units),
      screen: 'BATTLE',
      battleViewMode: 'card',
    });

    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    expect(
      container!.querySelectorAll('[data-testid^="unit-frame-a_"], [data-testid^="unit-frame-e_"]')
    ).toHaveLength(18);
    expect(
      container!.querySelectorAll('[data-testid^="unit-row-"]')
    ).toHaveLength(0);
    const desktopGrid = container!.querySelector<HTMLDivElement>(
      '[data-testid="card-frame-grid-ally-front"]'
    )!;
    expect(desktopGrid.getAttribute('data-frame-cols')).toBe('3');
    expect(desktopGrid.style.gridTemplateColumns).toMatch(
      /^repeat\(3,\s*minmax\(0(px)?,\s*1fr\)\)$/
    );

    setViewport(360, 760);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    const phoneGrid = container!.querySelector<HTMLDivElement>(
      '[data-testid="card-frame-grid-ally-front"]'
    )!;
    expect(phoneGrid.getAttribute('data-frame-cols')).toBe('2');
    expect(phoneGrid.style.gridTemplateColumns).toMatch(
      /^repeat\(2,\s*minmax\(0(px)?,\s*1fr\)\)$/
    );
  });

  it('2) 8v8 fixture keeps BattleUnitCard unchanged with zero BattleUnitFrame', () => {
    const units = makeSideSquadUnits(8);
    useGameStore.setState({
      battle: makeBattle(units),
      screen: 'BATTLE',
      battleViewMode: 'card',
    });

    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(BattleScreen));
    });

    expect(
      container!.querySelectorAll('[data-testid^="unit-row-a_"], [data-testid^="unit-row-e_"]')
    ).toHaveLength(16);
    expect(
      container!.querySelectorAll('[data-testid^="unit-frame-"]')
    ).toHaveLength(0);
    expect(
      container!.querySelector('[data-testid="card-frame-grid-ally-front"]')
    ).toBeNull();
  });

  it('3) frame bar renders hp 60/100 + shield 20/50 -> 40% & 13.33% and colors HP% (>50 green, 25-50 amber, <25 red)', () => {
    const baseProps = {
      unitId: 'u1',
      name: 'Vanguard-Alpha',
      level: 12,
      classId: 'striker' as const,
      side: 'ally' as const,
      isPlayer: true,
      alive: true,
      maxHp: 100,
      shield: 20,
      maxShield: 50,
      sp: 40,
      maxSp: 100,
      buffCount: 2,
      debuffCount: 1,
      isActiveTurn: false,
      isTargeted: false,
      canTarget: true,
    };

    act(() => {
      root!.render(createElement(BattleUnitFrame, { ...baseProps, hp: 60 }));
    });
    const hpSegGreen = container!.querySelector<HTMLDivElement>(
      '[data-testid="unit-frame-hp-seg-u1"]'
    )!;
    const shdSeg = container!.querySelector<HTMLDivElement>(
      '[data-testid="unit-frame-shd-seg-u1"]'
    )!;
    expect(hpSegGreen.style.width).toBe('40%');
    expect(shdSeg.style.width).toBe('13.33%');
    expect(hpSegGreen.className).toContain('bg-emerald-500');

    act(() => {
      root!.render(createElement(BattleUnitFrame, { ...baseProps, hp: 40 }));
    });
    expect(
      container!.querySelector('[data-testid="unit-frame-hp-seg-u1"]')?.className
    ).toContain('bg-amber-400');

    act(() => {
      root!.render(createElement(BattleUnitFrame, { ...baseProps, hp: 20 }));
    });
    expect(
      container!.querySelector('[data-testid="unit-frame-hp-seg-u1"]')?.className
    ).toContain('bg-red-500');
  });

  it('4) sanitizer maps 0/empty->1, 5.7->5, missing->3/2 and Admin fields reset 0 to 1 on blur', () => {
    expect(sanitizeCardFramesPerRowDesktop(0)).toBe(1);
    expect(sanitizeCardFramesPerRowDesktop('')).toBe(1);
    expect(sanitizeCardFramesPerRowDesktop(5.7)).toBe(5);
    expect(sanitizeCardFramesPerRowDesktop(undefined)).toBe(3);

    expect(sanitizeCardFramesPerRowPhone(0)).toBe(1);
    expect(sanitizeCardFramesPerRowPhone('')).toBe(1);
    expect(sanitizeCardFramesPerRowPhone(5.7)).toBe(5);
    expect(sanitizeCardFramesPerRowPhone(undefined)).toBe(2);

    useGameStore.getState().setAdminPanelOpen(true);
    act(() => {
      root!.render(createElement(AdminPanel));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-display"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-card-frames"]'
        )!
        .click();
    });

    const desktopInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-card-frames-desktop-input"]'
    )!;
    const phoneInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-card-frames-phone-input"]'
    )!;
    expect(
      container!.querySelector(
        '[data-testid="admin-card-frames-desktop-example"]'
      )?.textContent
    ).toContain('3 khung/hàng → mỗi khung khoảng 180px');

    act(() => {
      desktopInput.focus();
      setReactInputValue(desktopInput, '0');
    });
    act(() => {
      desktopInput.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      desktopInput.blur();
    });
    expect(desktopInput.value).toBe('1');
    expect(
      useGameStore.getState().adminConfig.cardFramesPerRowDesktop
    ).toBe(1);

    act(() => {
      phoneInput.focus();
      setReactInputValue(phoneInput, '');
    });
    act(() => {
      phoneInput.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      phoneInput.blur();
    });
    expect(phoneInput.value).toBe('1');
    expect(useGameStore.getState().adminConfig.cardFramesPerRowPhone).toBe(1);
  });
});
