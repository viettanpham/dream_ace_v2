// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import {
  computePhoneMediumRadius,
  estimateRadarRingOuterRadius,
} from '../../utils/radarSizeLayout';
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
    hp: alive ? 600 : 0,
    shield: alive ? 120 : 0,
    sp: 50,
    isDefending: false,
    alive,
    animState: 'idle',
    statuses: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 600,
      maxShield: 120,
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

function makeMedium20v20Units(): CombatUnit[] {
  const rowDist: Array<[CombatRow, number]> = [
    ['front', 7],
    ['middle', 7],
    ['back', 6],
  ];
  const units: CombatUnit[] = [];
  for (const side of ['ally', 'enemy'] as const) {
    let idx = 0;
    for (const [row, count] of rowDist) {
      for (let col = 0; col < count; col++) {
        const isPlayer = side === 'ally' && idx === 0;
        const id = isPlayer ? 'player_0' : `${side}_${idx}`;
        const statuses: CombatUnit['statuses'] =
          idx === 1
            ? [
                { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
                { type: 'shield_break', turnsRemaining: 2, sourceSkillId: 's2' },
              ]
            : idx === 2
            ? [{ type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' }]
            : [];
        units.push(
          makeUnit(id, `${side === 'ally' ? 'A' : 'E'}-${idx}`, side, row, {
            isPlayer,
            formationCol: col,
            statuses,
          })
        );
        idx += 1;
      }
    }
  }
  return units;
}

function makeSmall8v8Units(): CombatUnit[] {
  const rowDist: Array<[CombatRow, number]> = [
    ['front', 2],
    ['middle', 3],
    ['back', 3],
  ];
  const units: CombatUnit[] = [];
  for (const side of ['ally', 'enemy'] as const) {
    let idx = 0;
    for (const [row, count] of rowDist) {
      for (let col = 0; col < count; col++) {
        const isPlayer = side === 'ally' && idx === 0;
        const id = isPlayer ? 'player_0' : `${side}_${idx}`;
        units.push(
          makeUnit(id, `${side === 'ally' ? 'A' : 'E'}-${idx}`, side, row, {
            isPlayer,
            formationCol: col,
            statuses: [
              { type: 'atk_up', turnsRemaining: 2, sourceSkillId: 's1' },
            ],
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
    squadSize: Math.max(
      units.filter((u) => u.side === 'ally').length,
      units.filter((u) => u.side === 'enemy').length
    ),
    round: 1,
    turnCounter: 1,
    turnOrder: units.filter((u) => u.alive).map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: units.find((u) => u.side === 'enemy' && u.alive)?.id ?? null,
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

describe('TASK F2b-2b — Radar MEDIUM class (9-20 per side): compact ring tokens', () => {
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

  it('1) Medium 20v20: no SP ring, no chip row, 6px buff/debuff dots, slot-rect hit areas >=28px, and filtered floating labels', () => {
    // Include an enemy lane with <=2 units (r=30) to confirm SP ring & chips stay suppressed even at r=30
    const units = makeMedium20v20Units().map((u) => {
      if (u.side === 'enemy') {
        if (u.id === 'enemy_0' || u.id === 'enemy_1') {
          return { ...u, row: 'back' as CombatRow };
        }
        if (u.row === 'back') {
          return { ...u, row: 'middle' as CombatRow };
        }
      }
      return u;
    });

    const battle = makeBattle(units, {
      selectedTargetId: 'enemy_0',
      fxEvents: [
        {
          id: 'fx_1',
          kind: 'laser',
          fromSide: 'ally',
          fromSlotIndex: 0,
          fromUnitId: 'ally_3',
          toSide: 'enemy',
          toSlotIndices: [4],
          toUnitIds: ['enemy_4'],
          accentHex: '#38bdf8',
        },
      ],
      popups: [
        { id: 'pop_player', unitId: 'player_0', text: '+50', tone: 'heal' },
        { id: 'pop_actor', unitId: 'ally_3', text: '+10 SP', tone: 'buff' },
        { id: 'pop_selected', unitId: 'enemy_0', text: '-120', tone: 'damage' },
        { id: 'pop_target', unitId: 'enemy_4', text: '-240', tone: 'crit' },
        { id: 'pop_bystander_a', unitId: 'ally_10', text: '+25', tone: 'heal' },
        { id: 'pop_bystander_e', unitId: 'enemy_12', text: '-30', tone: 'damage' },
      ],
    });

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: 'ally_3',
          validBasicTargetIds: new Set(['enemy_0', 'enemy_4']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: false,
          battleSpeed: 1,
          layoutMode: 'pc',
          selectedUnitId: 'ally_7',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit: vi.fn(),
        })
      );
    });

    const radarRoot = container!.querySelector('[data-testid="battle-radar-container"]');
    expect(radarRoot?.getAttribute('data-size-class')).toBe('medium');

    // No SP rings, no HP/shield rings (replaced by liquid fill), & no mini chip rows
    expect(container!.querySelectorAll('[data-testid^="radar-ring-sp-"]').length).toBe(0);
    expect(container!.querySelectorAll('[data-testid^="radar-status-icon-"]').length).toBe(0);
    expect(container!.querySelectorAll('[data-testid^="radar-ring-hp-"]').length).toBe(0);
    expect(container!.querySelectorAll('[data-testid^="radar-ring-shield-"]').length).toBe(0);
    expect(container!.querySelectorAll('[data-testid^="radar-liquid-bg-"]').length).toBe(40);

    // 6px buff (green) and debuff (red) dots at top-right
    const buffDot1 = container!.querySelector('[data-testid="radar-buff-dot-ally_1"]');
    const debuffDot1 = container!.querySelector('[data-testid="radar-debuff-dot-ally_1"]');
    expect(buffDot1?.getAttribute('fill')).toBe('#22c55e');
    expect(buffDot1?.getAttribute('data-dot-size')).toBe('6');
    expect(debuffDot1?.getAttribute('fill')).toBe('#ef4444');
    expect(debuffDot1?.getAttribute('data-dot-size')).toBe('6');
    expect(container!.querySelector('[data-testid="radar-buff-dot-ally_2"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-debuff-dot-ally_2"]')).toBeNull();

    // Slot-rect hit areas (>= 28px, non-overlapping within lanes)
    const hitAreas = Array.from(
      container!.querySelectorAll('[data-testid^="radar-hit-area-"]')
    );
    expect(hitAreas.length).toBe(40);
    for (const rect of hitAreas) {
      expect(Number(rect.getAttribute('width'))).toBeGreaterThanOrEqual(28);
      expect(Number(rect.getAttribute('height'))).toBeGreaterThanOrEqual(28);
    }

    // Floating labels ONLY for player, selected, current actor, and actor's targets
    const popupUnitIds = Array.from(
      container!.querySelectorAll('[data-testid="damage-popup"]')
    ).map((el) => el.getAttribute('data-unit-id'));
    expect(popupUnitIds).toContain('player_0');
    expect(popupUnitIds).toContain('ally_3');
    expect(popupUnitIds).toContain('enemy_0');
    expect(popupUnitIds).toContain('enemy_4');
    expect(popupUnitIds).not.toContain('ally_10');
    expect(popupUnitIds).not.toContain('enemy_12');
  });

  it('2) Medium 20v20: name plate renders ONLY on player, current actor, and selected unit, drawn above neighbours', () => {
    const units = makeMedium20v20Units();
    const battle = makeBattle(units, {
      selectedTargetId: 'enemy_5',
    });

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: 'ally_8',
          validBasicTargetIds: new Set(['enemy_5']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: true,
          layoutMode: 'pc',
          selectedUnitId: 'ally_15',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit: vi.fn(),
        })
      );
    });

    const markers = Array.from(
      container!.querySelectorAll('[data-testid^="radar-unit-"]')
    ).filter((el) => {
      const tid = el.getAttribute('data-testid') ?? '';
      return tid !== 'radar-unit-name' && !tid.startsWith('radar-unit-rank-icon-');
    });

    const withNameIds: string[] = [];
    for (const marker of markers) {
      const testId = marker.getAttribute('data-testid')!;
      const hasName = marker.querySelector('[data-testid="radar-unit-name"]') !== null;
      if (hasName) {
        withNameIds.push(testId.replace('radar-unit-', ''));
      }
    }

    expect(new Set(withNameIds)).toEqual(
      new Set(['player_0', 'ally_8', 'ally_15', 'enemy_5'])
    );

    // Featured markers must appear AFTER all non-featured markers in SVG DOM order
    const allIdsInDomOrder = markers.map((m) =>
      m.getAttribute('data-testid')!.replace('radar-unit-', '')
    );
    expect(allIdsInDomOrder.slice(-4).sort()).toEqual(
      ['ally_15', 'ally_8', 'enemy_5', 'player_0'].sort()
    );
  });

  it('3) Medium 20v20: 7 units in a desktop lane -> r === 19, evenly spaced, nothing outside lane or at x < 8', () => {
    const units = makeMedium20v20Units();
    const lanes = buildRowLanes(true, 720, 420, units);
    const allyFront = lanes.find((l) => l.side === 'ally' && l.row === 'front')!;
    expect(computeLaneTokenRadius(true, allyFront, 7, 20, 'medium')).toBe(19);

    const posMap = computeUnitPositions(units, lanes, true, 'medium');
    const frontAllies = units
      .filter((u) => u.side === 'ally' && u.row === 'front')
      .map((u) => posMap.get(u.id)!);
    expect(frontAllies.length).toBe(7);

    const outer = estimateRadarRingOuterRadius(19, 'medium');
    expect(outer).toBe(19);

    for (let i = 0; i < frontAllies.length; i++) {
      const p = frontAllies[i];
      expect(p.x).toBeGreaterThanOrEqual(8);
      expect(p.x - outer).toBeGreaterThanOrEqual(allyFront.x);
      expect(p.x + outer).toBeLessThanOrEqual(allyFront.x + allyFront.w);
      expect(p.y - outer).toBeGreaterThanOrEqual(allyFront.y + 20);
      expect(p.y + outer + 16).toBeLessThanOrEqual(allyFront.y + allyFront.h);
      if (i >= 2) {
        const gapPrev = frontAllies[i - 1].y - frontAllies[i - 2].y;
        const gapCur = frontAllies[i].y - frontAllies[i - 1].y;
        expect(gapCur).toBeCloseTo(gapPrev, 2);
        expect(gapCur).toBeGreaterThanOrEqual(2 * outer + 4);
      }
    }

    // Phone formula check & x >= 8 inside lane
    const phoneLanes = buildRowLanes(false, 380, 500, units);
    const phoneFront = phoneLanes.find(
      (l) => l.side === 'ally' && l.row === 'front'
    )!;
    expect(computePhoneMediumRadius(phoneFront.w, 7)).toBe(16);
    const phonePos = computeUnitPositions(units, phoneLanes, false, 'medium');
    for (const u of units) {
      const p = phonePos.get(u.id)!;
      expect(p.x).toBeGreaterThanOrEqual(8);
      const lane = phoneLanes.find((l) => l.side === u.side && l.row === u.row)!;
      const r = computeLaneTokenRadius(false, lane, u.row === 'back' ? 6 : 7, 20, 'medium');
      expect(p.x - r).toBeGreaterThanOrEqual(lane.x);
      expect(p.x + r).toBeLessThanOrEqual(lane.x + lane.w);
      expect(p.y - r).toBeGreaterThanOrEqual(lane.y + 20);
      expect(p.y + r).toBeLessThanOrEqual(lane.y + lane.h);
    }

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
    expect(
      container!
        .querySelector('[data-testid="radar-unit-player_0"]')
        ?.getAttribute('data-visual-radius')
    ).toBe('19');
  });

  it('4) Small fixture (8v8) remains unchanged (SP ring, mini chips, all name plates, 44x44 hit area)', () => {
    const units = makeSmall8v8Units();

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

    const radarRoot = container!.querySelector('[data-testid="battle-radar-container"]');
    expect(radarRoot?.getAttribute('data-size-class')).toBe('small');

    // Front lanes have 2 units (r=41): SP ring & mini chips still render as before
    expect(container!.querySelector('[data-testid="radar-ring-sp-player_0"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="radar-status-player_0"]')).not.toBeNull();
    expect(container!.querySelectorAll('[data-testid="radar-unit-name"]').length).toBe(16);

    const hitPlayer = container!.querySelector('[data-testid="radar-hit-area-player_0"]');
    expect(hitPlayer?.getAttribute('width')).toBe('64');
    expect(hitPlayer?.getAttribute('height')).toBe('64');
    expect(hitPlayer?.getAttribute('data-hit-width')).toBeNull();
    expect(container!.querySelectorAll('[data-testid^="radar-buff-dot-"]').length).toBe(0);
  });
});
