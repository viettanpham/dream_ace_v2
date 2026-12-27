// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { createFreshCampaignState } from '../../engine/migration';
import {
  calculateDerivedStats,
  calculateEffectiveStats,
} from '../../engine/stats';
import { useGameStore } from '../../store/useGameStore';
import {
  getBattleUnitRankMeta,
  getSmoothHpBorderColor,
  type BattleUnitRank,
} from '../../utils/battleUnitRank';
import { BattleUnitFrame } from '../BattleUnitFrame';
import { GearStatsBox, GEAR_STATS_EXPANDED_KEY } from '../gear/GearStatsBox';
import { RadarBlip } from '../RadarBlip';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('PilotUI1', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('PilotUI1', 'striker');
  useGameStore.getState().setLanguage('vi');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
});

function render(node: React.ReactElement) {
  act(() => {
    root?.render(node);
  });
}

describe('UI-PACK-1', () => {
  it('1. stat dialog opens docked at bottom with crit damage 150% base + bonus', () => {
    window.localStorage.setItem(GEAR_STATS_EXPANDED_KEY, 'true');
    const state = useGameStore.getState();
    const gear = state.pilot.gears[state.pilot.activeGearId];
    const stats = calculateEffectiveStats(
      gear.classId,
      gear.level,
      gear.allocatedPoints,
      EMPTY_STAT_BLOCK
    );
    const derived = {
      ...calculateDerivedStats(gear.classId, gear.level, stats),
      critDamagePct: 25,
    };

    render(
      createElement(GearStatsBox, {
        stats,
        derived,
        detectStealth: false,
        breakdownInput: {
          gear,
          inventory: state.pilot.inventory,
          warehouse: state.pilot.warehouse,
          adminConfig: state.adminConfig,
          activeBuffs: state.pilot.activeBuffs,
        },
      })
    );

    const critBtn = container?.querySelector(
      '[data-testid="gear-derived-crit-damage"]'
    ) as HTMLButtonElement | null;
    expect(critBtn).toBeTruthy();

    act(() => {
      critBtn?.click();
    });

    const sheet = document.body.querySelector(
      '[data-testid="gear-stat-detail-sheet"]'
    );
    expect(sheet?.getAttribute('data-dock')).toBe('bottom');
    const sourcesText =
      sheet?.querySelector('[data-testid="gear-stat-detail-sources"]')
        ?.textContent ?? '';
    expect(sourcesText).toContain('150%');
    expect(sourcesText).toContain('+25%');
    expect(
      sheet?.querySelector('[data-testid="gear-stat-detail-value"]')?.textContent
    ).toBe('175%');
  });

  it('2. buff/debuff arrows (green up / red down), side word, and smooth HP border colour', () => {
    expect(getSmoothHpBorderColor(100)).toBe('rgb(34, 197, 94)');
    expect(getSmoothHpBorderColor(55)).toBe('rgb(234, 179, 8)');
    expect(getSmoothHpBorderColor(25)).toBe('rgb(249, 115, 22)');
    expect(getSmoothHpBorderColor(8)).toBe('rgb(239, 68, 68)');

    render(
      createElement(
        'div',
        null,
        createElement(BattleUnitFrame, {
          unitId: 'ally-1',
          name: 'Alpha',
          level: 5,
          classId: 'striker',
          side: 'ally',
          isPlayer: true,
          alive: true,
          hp: 55,
          maxHp: 100,
          shield: 10,
          maxShield: 20,
          sp: 10,
          maxSp: 30,
          buffCount: 2,
          debuffCount: 1,
          isActiveTurn: false,
          isTargeted: false,
          canTarget: true,
        }),
        createElement(BattleUnitFrame, {
          unitId: 'enemy-1',
          name: 'Raider',
          level: 5,
          classId: 'interceptor',
          side: 'enemy',
          isPlayer: false,
          alive: true,
          hp: 25,
          maxHp: 100,
          shield: 0,
          maxShield: 10,
          sp: 0,
          maxSp: 10,
          buffCount: 0,
          debuffCount: 1,
          isActiveTurn: false,
          isTargeted: false,
          canTarget: true,
        })
      )
    );

    expect(
      container?.querySelector('[data-testid="unit-frame-side-ally-1"]')?.textContent
    ).toBe('Phe ta');
    expect(
      container?.querySelector('[data-testid="unit-frame-side-enemy-1"]')?.textContent
    ).toBe('Địch');

    const buffEl = container?.querySelector('[data-testid="unit-frame-buff-ally-1"]');
    const debuffEl = container?.querySelector('[data-testid="unit-frame-debuff-ally-1"]');
    expect(buffEl?.getAttribute('data-arrow')).toBe('up');
    expect(buffEl?.className).toContain('text-emerald-400');
    expect(buffEl?.textContent).toContain('arrow_upward');
    expect(debuffEl?.getAttribute('data-arrow')).toBe('down');
    expect(debuffEl?.className).toContain('text-red-400');
    expect(debuffEl?.textContent).toContain('arrow_downward');

    expect(
      container
        ?.querySelector('[data-testid="unit-frame-ally-1"]')
        ?.getAttribute('data-hp-border-color')
    ).toBe('rgb(234, 179, 8)');
    expect(
      container
        ?.querySelector('[data-testid="unit-frame-enemy-1"]')
        ?.getAttribute('data-hp-border-color')
    ).toBe('rgb(249, 115, 22)');
  });

  it('3. current-turn frame renders 4 corner brackets and scales without layout jump', () => {
    render(
      createElement(
        'div',
        null,
        createElement(BattleUnitFrame, {
          unitId: 'u-active',
          name: 'Active',
          level: 3,
          classId: 'striker',
          side: 'ally',
          isPlayer: false,
          alive: true,
          hp: 100,
          maxHp: 100,
          shield: 0,
          maxShield: 0,
          sp: 0,
          maxSp: 0,
          buffCount: 0,
          debuffCount: 0,
          isActiveTurn: true,
          isTargeted: false,
          canTarget: true,
        }),
        createElement(BattleUnitFrame, {
          unitId: 'u-idle',
          name: 'Idle',
          level: 3,
          classId: 'striker',
          side: 'ally',
          isPlayer: false,
          alive: true,
          hp: 100,
          maxHp: 100,
          shield: 0,
          maxShield: 0,
          sp: 0,
          maxSp: 0,
          buffCount: 0,
          debuffCount: 0,
          isActiveTurn: false,
          isTargeted: false,
          canTarget: true,
        })
      )
    );

    const brackets = container?.querySelector(
      '[data-testid="unit-frame-active-brackets-u-active"]'
    );
    expect(brackets).toBeTruthy();
    expect(brackets?.children.length).toBe(4);
    expect(
      container?.querySelector('[data-testid="unit-frame-u-active"]')?.className
    ).toContain('scale-[1.04]');
    expect(
      container?.querySelector('[data-testid="unit-frame-active-brackets-u-idle"]')
    ).toBeNull();
    expect(
      container?.querySelector('[data-testid="unit-frame-u-idle"]')?.className
    ).toContain('scale-100');
  });

  it('4. rank icon and colour match each existing role; ordinary pilot has no icon and grey', () => {
    const expected: Record<BattleUnitRank, { icon: string | null; color: string }> = {
      commander: { icon: 'star', color: '#F2C14E' },
      taskForceLeader: { icon: 'flag', color: '#F59A55' },
      captain: { icon: 'stat_3', color: '#6FB6FF' },
      viceCaptain: { icon: 'stat_2', color: '#5FD3C4' },
      officer: { icon: 'stat_1', color: '#E8E8E8' },
      pilot: { icon: null, color: '#94a3b8' },
    };

    for (const [rank, spec] of Object.entries(expected) as Array<
      [BattleUnitRank, { icon: string | null; color: string }]
    >) {
      const meta = getBattleUnitRankMeta(rank);
      expect(meta.icon).toBe(spec.icon);
      expect(meta.color).toBe(spec.color);
    }

    render(
      createElement(
        'div',
        null,
        createElement(BattleUnitFrame, {
          unitId: 'r-cmd',
          name: 'Vance',
          level: 10,
          classId: 'striker',
          side: 'ally',
          isPlayer: true,
          alive: true,
          hp: 100,
          maxHp: 100,
          shield: 0,
          maxShield: 0,
          sp: 0,
          maxSp: 0,
          buffCount: 0,
          debuffCount: 0,
          isActiveTurn: false,
          isTargeted: false,
          canTarget: true,
        }),
        createElement(BattleUnitFrame, {
          unitId: 'r-pilot',
          name: 'Wing',
          level: 10,
          classId: 'striker',
          side: 'ally',
          isPlayer: false,
          alive: true,
          hp: 100,
          maxHp: 100,
          shield: 0,
          maxShield: 0,
          sp: 0,
          maxSp: 0,
          buffCount: 0,
          debuffCount: 0,
          isActiveTurn: false,
          isTargeted: false,
          canTarget: true,
        })
      )
    );

    const cmdIcon = container?.querySelector('[data-testid="unit-frame-rank-icon-r-cmd"]');
    expect(cmdIcon?.getAttribute('data-rank-icon')).toBe('star');
    expect(
      container?.querySelector('[data-testid="unit-frame-rank-icon-r-pilot"]')
    ).toBeNull();
  });

  it('5. long name truncates with ellipsis class while rank icon stays shrink-0', () => {
    render(
      createElement(BattleUnitFrame, {
        unitId: 'long-1',
        name: 'Tàu Chỉ Huy Thiên Hà Cực Kỳ Dài Không Thể Hiển Thị Hết',
        level: 12,
        classId: 'striker',
        side: 'ally',
        isPlayer: true,
        rank: 'captain',
        alive: true,
        hp: 80,
        maxHp: 100,
        shield: 0,
        maxShield: 0,
        sp: 0,
        maxSp: 0,
        buffCount: 0,
        debuffCount: 0,
        isActiveTurn: false,
        isTargeted: false,
        canTarget: true,
      })
    );

    const iconEl = container?.querySelector('[data-testid="unit-frame-rank-icon-long-1"]');
    const nameEl = container?.querySelector('[data-testid="unit-frame-name-long-1"]');
    expect(iconEl?.className).toContain('shrink-0');
    expect(iconEl?.getAttribute('data-rank-icon')).toBe('stat_3');
    expect(nameEl?.className).toContain('truncate');
    expect(nameEl?.textContent).not.toContain('Hạm trưởng');
  });

  it('6. large battle RadarBlip hides names until hovered or selected', () => {
    const baseProps = {
      id: 'b-cmd',
      name: 'Vance Commander',
      shortName: 'Vance',
      shape: 'player-hex' as const,
      alive: true,
      isPlayer: true,
      side: 'ally' as const,
      x: 50,
      y: 50,
      radius: 10,
      hp: 100,
      maxHp: 100,
      shield: 20,
      maxShield: 20,
      isActor: false,
      isTargeted: false,
      reducedMotion: true,
      shieldLabel: 'SHD',
      nameTagWidth: 44,
      onTap: () => {},
    };

    render(
      createElement(
        'svg',
        null,
        createElement(RadarBlip, { ...baseProps, isSelected: false, isHovered: false })
      )
    );
    expect(
      container?.querySelector('[data-testid="radar-blip-rank-icon-b-cmd"]')?.textContent
    ).toBe('star');
    expect(
      container?.querySelector('[data-testid="radar-blip-name-tag-b-cmd"]')
    ).toBeNull();

    render(
      createElement(
        'svg',
        null,
        createElement(RadarBlip, { ...baseProps, isSelected: true, isHovered: false })
      )
    );
    const tag = container?.querySelector('[data-testid="radar-blip-name-tag-b-cmd"]');
    expect(tag).toBeTruthy();
    expect(tag?.textContent).toContain('star');
    expect(tag?.textContent).toContain('Vance');
  });
});
