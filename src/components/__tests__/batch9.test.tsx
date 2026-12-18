// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit, FloatingPopup } from '../../types/game';
import { getEnemyNationName, resolveBattleSideLabel } from '../../utils/battleDisplay';
import { BattleScreen } from '../BattleScreen';
import { BattleUnitFrame, computeFramePopupMetrics } from '../BattleUnitFrame';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number): void {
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
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow = 'front',
  opts: Partial<CombatUnit> = {}
): CombatUnit {
  const maxHp = opts.derived?.maxHp ?? 600;
  return {
    id,
    name,
    callsign: name,
    side,
    row,
    formationCol: opts.formationCol ?? 0,
    isPlayer: Boolean(opts.isPlayer),
    classId: opts.classId ?? (side === 'ally' ? 'striker' : 'interceptor'),
    level: opts.level ?? 12,
    skillLevel: 1,
    skillLevels: { gen_hull_brace: 1 },
    equippedSkillIds: ['gen_hull_brace'],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp,
      maxShield: 200,
      maxSp: 100,
      speed: 110,
      attackPower: 90,
      defenseRating: 60,
      dodgeChance: 12,
      critChance: 20,
      skillPower: 50,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
      ...(opts.derived ?? {}),
    },
    alive: opts.alive ?? true,
    hp: opts.hp ?? maxHp,
    shield: opts.shield ?? 150,
    sp: opts.sp ?? 60,
    isDefending: false,
    statuses: [],
    animState: 'idle',
  };
}

function makeBattle(units: CombatUnit[], allySize = 10, enemySize = 7): BattleState {
  const firstEnemy = units.find((u) => u.side === 'enemy' && u.alive);
  return {
    sectorId: 'sector_1',
    deployedGearId: 'striker',
    squadSize: allySize,
    allySize,
    enemySize,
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
    prestage: { active: false, appliedByUnit: {} },
  };
}

describe('TASK BATCH-9 — Card view polish', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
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
    vi.restoreAllMocks();
  });

  it('(a) BattleUnitFrame renders no level badge while keeping full ship name', () => {
    act(() => {
      root!.render(
        createElement(BattleUnitFrame, {
          unitId: 'a1',
          name: 'Chiến Hạm Xung Kích VSS-09',
          level: 27,
          classId: 'striker',
          side: 'ally',
          isPlayer: true,
          alive: true,
          hp: 500,
          maxHp: 600,
          shield: 120,
          maxShield: 200,
          sp: 50,
          maxSp: 100,
          buffCount: 1,
          debuffCount: 0,
          isActiveTurn: true,
          isTargeted: false,
          canTarget: false,
        })
      );
    });

    expect(container!.querySelector('[data-testid="unit-frame-lv-a1"]')).toBeNull();
    expect(container!.textContent).not.toContain('[27]');
    expect(container!.textContent).toContain('Chiến Hạm Xung Kích VSS-09');
  });

  it('(b) Popup element binds max-width to frame width and scales font size proportionally from frame width', () => {
    const narrow = computeFramePopupMetrics(100, 18, 100, 120);
    const wide = computeFramePopupMetrics(200, 18, 100, 120);
    expect(wide.fontPx).toBeCloseTo(narrow.fontPx * 2, 2);
    expect(narrow.maxWidthPx * 1.2).toBeLessThanOrEqual(100);
    expect(wide.maxWidthPx * 1.2).toBeLessThanOrEqual(200);

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    const popup: FloatingPopup = {
      id: 'p-batch9-1',
      unitId: 'e1',
      text: '-1752',
      tone: 'damage',
    };

    const renderWithWidth = (frameWidth: number) => {
      rectSpy.mockReturnValue({
        width: frameWidth,
        height: 60,
        top: 0,
        left: 0,
        bottom: 60,
        right: frameWidth,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect);

      act(() => {
        root!.render(
          createElement(BattleUnitFrame, {
            key: `w-${frameWidth}`,
            unitId: 'e1',
            name: 'Địch Tiên Phong',
            level: 10,
            classId: 'interceptor',
            side: 'enemy',
            isPlayer: false,
            alive: true,
            hp: 400,
            maxHp: 600,
            shield: 0,
            maxShield: 200,
            sp: 40,
            maxSp: 100,
            buffCount: 0,
            debuffCount: 0,
            isActiveTurn: false,
            isTargeted: false,
            canTarget: true,
            fxMode: 'float',
            fxPopups: [popup],
          })
        );
      });

      const el = container!.querySelector(
        '[data-testid="unit-frame-fx-float-e1"]'
      ) as HTMLElement | null;
      expect(el).not.toBeNull();
      return {
        fontPx: parseFloat(el!.style.fontSize),
        maxWidthPx: parseFloat(el!.style.maxWidth),
        zone: el!.getAttribute('data-popup-zone'),
      };
    };

    const small = renderWithWidth(110);
    const large = renderWithWidth(220);

    expect(small.zone).toBe('bars');
    expect(small.maxWidthPx).toBeLessThanOrEqual(110);
    expect(large.maxWidthPx).toBeLessThanOrEqual(220);
    expect(large.fontPx).toBeCloseTo(small.fontPx * 2, 1);
  });

  it('(c) Side labels use real nation names without ellipsis truncation and fall back when missing', () => {
    expect(
      resolveBattleSideLabel('ally', {
        allyNationName: 'Liên Minh VSS',
        enemyNationName: 'Đế Chế Sắt',
        fallbackLabel: 'Đồng minh',
      })
    ).toBe('Liên Minh VSS');
    expect(
      resolveBattleSideLabel('enemy', {
        allyNationName: 'Liên Minh VSS',
        enemyNationName: 'Đế Chế Sắt',
        fallbackLabel: 'Kẻ địch',
      })
    ).toBe('Đế Chế Sắt');
    expect(
      resolveBattleSideLabel('enemy', {
        allyNationName: '',
        enemyNationName: '   ',
        fallbackLabel: 'Kẻ địch',
      })
    ).toBe('Kẻ địch');
    expect(getEnemyNationName(null, undefined, { enemyFactionName: '' })).toBe('');

    setViewport(1440, 900);
    const pilot = useGameStore.getState().pilot;
    const units = [
      makeUnit('a1', 'Chiến Cơ Alpha', 'ally', 'front', { isPlayer: true }),
      makeUnit('e1', 'Tuần Dương Địch', 'enemy', 'front'),
    ];
    useGameStore.setState({
      screen: 'BATTLE',
      battleViewMode: 'card',
      pilot: pilot
        ? {
            ...pilot,
            enemyFaction: pilot.enemyFaction
              ? { ...pilot.enemyFaction, name: 'Hạm Đội Bóng Tối' }
              : {
                  name: 'Hạm Đội Bóng Tối',
                  leaderId: null,
                  termStartMonth: 1,
                  termsServed: 0,
                  approval: 50,
                  approvalVss: 50,
                  startHostileCount: 5,
                  startAlliedCount: 5,
                  history: [],
                },
          }
        : pilot,
      battle: makeBattle(units, 1, 1),
    });

    act(() => {
      root!.render(createElement(BattleScreen));
    });

    const allyLabel = container!.querySelector(
      '[data-testid="card-side-label-ally"]'
    ) as HTMLElement | null;
    const enemyLabel = container!.querySelector(
      '[data-testid="card-side-label-enemy"]'
    ) as HTMLElement | null;
    expect(allyLabel?.textContent).toBe('Liên Minh VSS');
    expect(enemyLabel?.textContent).toBe('Hạm Đội Bóng Tối');
    expect(allyLabel?.className).not.toContain('truncate');
    expect(enemyLabel?.className).not.toContain('truncate');
  });

  it('(d) Size badge renders before ally and enemy counts in battle top bar on desktop and 360px phone', () => {
    const units = [
      makeUnit('a1', 'Ally 1', 'ally', 'front', { isPlayer: true }),
      makeUnit('e1', 'Enemy 1', 'enemy', 'front'),
    ];
    useGameStore.setState({
      screen: 'BATTLE',
      battleViewMode: 'card',
      battle: makeBattle(units, 10, 7),
    });

    for (const [w, h] of [
      [1440, 900],
      [360, 780],
    ] as const) {
      act(() => {
        setViewport(w, h);
        root!.render(createElement(BattleScreen));
      });

      const bar = container!.querySelector(
        '[data-testid="battle-force-ratio-bar"]'
      ) as HTMLElement | null;
      expect(bar).not.toBeNull();
      const badge = bar!.querySelector('[data-testid="battle-size-badge"]') as HTMLElement | null;
      const allyCount = bar!.querySelector('[data-testid="battle-ally-count"]') as HTMLElement | null;
      const track = bar!.querySelector('[data-testid="battle-force-ratio-track"]') as HTMLElement | null;
      const enemyCount = bar!.querySelector('[data-testid="battle-enemy-count"]') as HTMLElement | null;

      expect(badge?.textContent?.trim()).toBe('10v7');
      expect(allyCount).not.toBeNull();
      expect(track).not.toBeNull();
      expect(enemyCount).not.toBeNull();
      expect(
        Boolean(badge!.compareDocumentPosition(allyCount!) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);
      expect(
        Boolean(allyCount!.compareDocumentPosition(track!) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);
      expect(
        Boolean(track!.compareDocumentPosition(enemyCount!) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);
    }
  });
});
