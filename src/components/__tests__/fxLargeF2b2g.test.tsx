// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatRow, CombatUnit, FloatingPopup } from '../../types/game';
import {
  DEFAULT_FX_SETTINGS,
  readFxSettings,
  resolveEffectiveVfxConfig,
} from '../../utils/battleVfx';
import { BattleRadarView } from '../BattleRadarView';
import { EffectsSettingsPanel } from '../EffectsSettingsPanel';

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  formationCol: number,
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
    formationCol,
    hp: 100,
    shield: 50,
    sp: 50,
    isDefending: false,
    alive: true,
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
  };
}

function makeLargeUnits(perSide: number): CombatUnit[] {
  const rows: CombatRow[] = ['front', 'middle', 'back'];
  const units: CombatUnit[] = [];
  for (const side of ['ally', 'enemy'] as const) {
    for (let i = 0; i < perSide; i += 1) {
      const row = rows[i % 3];
      const isPlayer = side === 'ally' && i === 0;
      const id = isPlayer ? 'player_0' : `${side}_${i}`;
      units.push(
        makeUnit(
          id,
          `${side === 'ally' ? 'Ally' : 'Enemy'}-${i}`,
          side,
          row,
          Math.floor(i / 3),
          isPlayer
        )
      );
    }
  }
  return units;
}

function makeBattle(
  units: CombatUnit[],
  popups: FloatingPopup[]
): BattleState {
  return {
    sectorId: 's1',
    deployedGearId: 'striker',
    squadSize: Math.floor(units.length / 2),
    round: 1,
    turnCounter: 1,
    turnOrder: units.map((u) => u.id),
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
    popups,
    fxEvents: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
  };
}

describe('TASK F2b-2g — FX & floating labels by battle size', () => {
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
      skipAnimations: false,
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

  it('(1) large + minimalFxOnLarge ON skips particles/projectiles while keeping hit flash & numbers, and setting defaults ON in UI', () => {
    expect(DEFAULT_FX_SETTINGS.minimalFxOnLarge).toBe(true);
    expect(readFxSettings().minimalFxOnLarge).toBe(true);

    const largeOn = resolveEffectiveVfxConfig('full', 1, false, false, {
      sizeClass: 'large',
      minimalFxOnLarge: true,
    });
    expect(largeOn.showProjectiles).toBe(false);
    expect(largeOn.showDecorativeParticles).toBe(false);
    expect(largeOn.showAmbientSweep).toBe(false);
    expect(largeOn.showMainImpactOrHeal).toBe(true);
    expect(largeOn.showFloatingNumbers).toBe(true);

    const largeOff = resolveEffectiveVfxConfig('full', 1, false, false, {
      sizeClass: 'large',
      minimalFxOnLarge: false,
    });
    expect(largeOff.showProjectiles).toBe(true);
    expect(largeOff.showDecorativeParticles).toBe(true);

    act(() => {
      root!.render(createElement(EffectsSettingsPanel));
    });
    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="battle-toggle-minimal-fx-large"]'
    );
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute('aria-pressed')).toBe('true');

    act(() => {
      toggle?.click();
    });
    expect(toggle?.getAttribute('aria-pressed')).toBe('false');
    expect(readFxSettings().minimalFxOnLarge).toBe(false);
  });

  it('(2) medium and small effective VFX configs remain unchanged', () => {
    const baseline = resolveEffectiveVfxConfig('full', 1, false, false);
    const medium = resolveEffectiveVfxConfig('full', 1, false, false, {
      sizeClass: 'medium',
      minimalFxOnLarge: true,
    });
    const small = resolveEffectiveVfxConfig('full', 1, false, false, {
      sizeClass: 'small',
      minimalFxOnLarge: true,
    });

    expect(medium).toEqual(baseline);
    expect(small).toEqual(baseline);
  });

  it('(3) 6 floating labels queued in large battle show at most 4 (oldest dropped) and format "-1200" as "-1.2k"', () => {
    const units = makeLargeUnits(21);
    const popups: FloatingPopup[] = [
      { id: 'pop_1', unitId: 'enemy_0', text: '-100', tone: 'damage' },
      { id: 'pop_2', unitId: 'enemy_1', text: '-250', tone: 'damage' },
      { id: 'pop_3', unitId: 'enemy_2', text: '-1200', tone: 'damage' },
      { id: 'pop_4', unitId: 'enemy_3', text: '+850', tone: 'heal' },
      { id: 'pop_5', unitId: 'enemy_4', text: 'CRIT -1540', tone: 'crit' },
      { id: 'pop_6', unitId: 'enemy_5', text: '+999', tone: 'shield' },
    ];

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: makeBattle(units, popups),
          activeUnitId: 'player_0',
          validBasicTargetIds: new Set(['enemy_0']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: false,
          effectsMode: 'full',
          reducedMotionMode: 'off',
          layoutMode: 'pc',
          onSelectEnemy: vi.fn(),
          onSelectAlly: vi.fn(),
          onInspectUnit: vi.fn(),
        })
      );
    });

    const rendered = Array.from(
      container!.querySelectorAll<HTMLElement>('[data-testid="damage-popup"]')
    );
    expect(rendered).toHaveLength(4);
    expect(rendered.map((el) => el.getAttribute('data-unit-id'))).toEqual([
      'enemy_2',
      'enemy_3',
      'enemy_4',
      'enemy_5',
    ]);
    expect(rendered[0]?.textContent).toContain('-1.2k');
    expect(rendered[1]?.textContent).toContain('+850');
    expect(rendered[2]?.textContent).toContain('-1.5k');
  });
});
