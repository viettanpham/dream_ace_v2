// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { sortTurnOrder } from '../../engine/combat';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import { resolveEffectiveVfxConfig } from '../../utils/battleVfx';
import {
  CARD_POPUP_INSET_PX,
  CARD_POPUP_ZONES,
  estimatePopupBoxSize,
  pickCardPopupEndPoint,
  pickCardPopupStartPoint,
} from '../../utils/cardPopupQueue';
import {
  readReduceFlashPref,
  REDUCE_FLASH_STORAGE_KEY,
  writeReduceFlashPref,
} from '../../utils/reduceFlashPref';
import { BattleVfxOverlay } from '../BattleVfxOverlay';
import { EffectsSettingsPanel } from '../EffectsSettingsPanel';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row,
    formationCol: 0,
    isPlayer: id === 'a0',
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 400,
      maxShield: 120,
      maxSp: 60,
      speed: 60,
      attackPower: 45,
      defenseRating: 20,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 30,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    hp: 350,
    shield: 80,
    sp: 40,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
  };
}

function makeBattle(units: CombatUnit[], overrides?: Partial<BattleState>): BattleState {
  return {
    sectorId: 'border_outpost',
    deployedGearId: 'striker',
    squadSize: 6,
    round: 1,
    turnCounter: 1,
    turnOrder: sortTurnOrder(units),
    activeTurnIndex: 0,
    units,
    selectedTargetId: 'e0',
    selectedAllyTargetId: null,
    lastPlayerTargetId: null,
    autoStopNotice: null,
    wingmanChat: null,
    log: [],
    events: [],
    roundSnapshots: [],
    fxEvents: [],
    popups: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
    ...overrides,
  };
}

function makeOverlayPoints(units: CombatUnit[]) {
  const map = new Map<string, { x: number; y: number }>();
  units.forEach((u, idx) => {
    map.set(u.id, {
      x: u.side === 'ally' ? 90 + (idx % 2) * 40 : 300,
      y: 40 + idx * 36,
    });
  });
  return map;
}

describe('RADAR-FX-1', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('defaults reduceFlash by screen width and respects explicit preference', () => {
    expect(readReduceFlashPref(360)).toBe(true);
    expect(readReduceFlashPref(640)).toBe(true);
    expect(readReduceFlashPref(641)).toBe(false);
    expect(readReduceFlashPref(1280)).toBe(false);

    writeReduceFlashPref(false);
    expect(readReduceFlashPref(360)).toBe(false);
    writeReduceFlashPref(true);
    expect(readReduceFlashPref(1280)).toBe(true);
    expect(window.localStorage.getItem(REDUCE_FLASH_STORAGE_KEY)).toBe('true');
  });

  it('renders >=44px reduce flashing switch in EffectsSettingsPanel and toggles pref', () => {
    writeReduceFlashPref(false);
    act(() => {
      root.render(createElement(EffectsSettingsPanel));
    });
    const btn = container.querySelector('[data-testid="battle-toggle-reduce-flash"]') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.className).toContain('min-h-[44px]');
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      btn.click();
    });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(readReduceFlashPref(1280)).toBe(true);
  });

  it('reduces flashing on attack + crit: hides hit-flash fill & yellow crit square, shows red ring and "!"', () => {
    writeReduceFlashPref(true);
    const ally = makeUnit('a0', 'A0', 'ally', 'front');
    const enemy = makeUnit('e0', 'E0', 'enemy', 'front');
    const battle = makeBattle([ally, enemy], {
      fxEvents: [
        {
          id: 'fx-crit-1',
          kind: 'laser',
          fromSide: 'ally',
          fromSlotIndex: 0,
          fromUnitId: 'a0',
          toSide: 'enemy',
          toSlotIndices: [0],
          toUnitIds: ['e0'],
          accentHex: '#38bdf8',
        },
      ],
      events: [
        {
          id: 'ev-1',
          round: 1,
          turn: 1,
          type: 'damage',
          actorId: 'a0',
          targetId: 'e0',
          amount: 90,
          hpDamage: 90,
          flags: { crit: true },
        },
      ],
    });
    const vfxConfig = resolveEffectiveVfxConfig('full', 1, false, false);

    act(() => {
      root.render(
        createElement(BattleVfxOverlay, {
          battle,
          containerRef: { current: container },
          markerElementsRef: { current: new Map() },
          svgPosMap: makeOverlayPoints([ally, enemy]),
          vw: 400,
          vh: 300,
          battleSpeed: 1,
          vfxConfig,
          manualAimLine: null,
          hitFlashUnitIds: new Set<string>(['e0']),
          defeatFadingUnitIds: new Set<string>(),
        })
      );
    });

    expect(container.querySelector('[data-testid="radar-hit-flash-e0"]')).toBeNull();
    expect(container.querySelector('[data-testid="vfx-crit-flash-fx-crit-1-e0"]')).toBeNull();
    const hitRing = container.querySelector('[data-testid="radar-hit-ring-e0"]') as HTMLElement;
    expect(hitRing).toBeTruthy();
    expect(hitRing.style.backgroundColor).toBe('transparent');
    expect(hitRing.style.border).toContain('1.5px');
    const critBang = container.querySelector('[data-testid="vfx-crit-bang-fx-crit-1-e0"]');
    expect(critBang?.textContent).toBe('!');
  });

  it('draws thin green buff lines from caster to ALL receivers when reduceFlash is ON', () => {
    writeReduceFlashPref(true);
    const caster = makeUnit('a0', 'Caster', 'ally', 'front');
    const receivers = ['a1', 'a2', 'a3', 'a4', 'a5'].map((id) =>
      makeUnit(id, id.toUpperCase(), 'ally', 'back')
    );
    const units = [caster, ...receivers];
    const battle = makeBattle(units, {
      fxEvents: [
        {
          id: 'fx-buff-1',
          kind: 'heal',
          tone: 'buff',
          fromSide: 'ally',
          fromSlotIndex: 0,
          fromUnitId: 'a0',
          toSide: 'ally',
          toSlotIndices: [1, 2, 3, 4, 5],
          toUnitIds: receivers.map((r) => r.id),
          accentHex: '#4ade80',
        },
      ],
    });
    const vfxConfig = resolveEffectiveVfxConfig('full', 1, false, false);

    act(() => {
      root.render(
        createElement(BattleVfxOverlay, {
          battle,
          containerRef: { current: container },
          markerElementsRef: { current: new Map() },
          svgPosMap: makeOverlayPoints(units),
          vw: 400,
          vh: 300,
          battleSpeed: 1,
          vfxConfig,
          manualAimLine: null,
          hitFlashUnitIds: new Set<string>(),
          defeatFadingUnitIds: new Set<string>(),
        })
      );
    });

    const lines = container.querySelectorAll('[data-testid^="vfx-buff-line-fx-buff-1-"]');
    expect(lines.length).toBe(5);
    expect((lines[0] as HTMLElement).style.height).toBe('1.5px');
    expect((lines[0] as HTMLElement).style.boxShadow).toBe('none');
  });

  it('preserves existing hit-flash and yellow crit square when reduceFlash is OFF', () => {
    writeReduceFlashPref(false);
    const ally = makeUnit('a0', 'A0', 'ally', 'front');
    const enemy = makeUnit('e0', 'E0', 'enemy', 'front');
    const battle = makeBattle([ally, enemy], {
      fxEvents: [
        {
          id: 'fx-crit-2',
          kind: 'laser',
          fromSide: 'ally',
          fromSlotIndex: 0,
          fromUnitId: 'a0',
          toSide: 'enemy',
          toSlotIndices: [0],
          toUnitIds: ['e0'],
          accentHex: '#38bdf8',
        },
      ],
      events: [
        {
          id: 'ev-2',
          round: 1,
          turn: 1,
          type: 'damage',
          actorId: 'a0',
          targetId: 'e0',
          amount: 90,
          hpDamage: 90,
          flags: { crit: true },
        },
      ],
    });
    const vfxConfig = resolveEffectiveVfxConfig('full', 1, false, false);

    act(() => {
      root.render(
        createElement(BattleVfxOverlay, {
          battle,
          containerRef: { current: container },
          markerElementsRef: { current: new Map() },
          svgPosMap: makeOverlayPoints([ally, enemy]),
          vw: 400,
          vh: 300,
          battleSpeed: 1,
          vfxConfig,
          manualAimLine: null,
          hitFlashUnitIds: new Set<string>(['e0']),
          defeatFadingUnitIds: new Set<string>(),
        })
      );
    });

    expect(container.querySelector('[data-testid="radar-hit-flash-e0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="vfx-crit-flash-fx-crit-2-e0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="radar-hit-ring-e0"]')).toBeNull();
  });

  it('rises long buff labels from center to the top third on a 120px card when flightDir is "out"', () => {
    const popup = {
      id: 'p-buff',
      unitId: 'a0',
      text: '+20% TẤN CÔNG SIÊU CẤP',
      tone: 'buff' as const,
    };
    const cardW = 140;
    const cardH = 120;
    const start = pickCardPopupStartPoint(
      popup,
      cardW,
      cardH,
      () => 0.5,
      CARD_POPUP_INSET_PX,
      'z6R',
      'out',
      true
    );
    const est = estimatePopupBoxSize(popup, 'vi');
    const end = pickCardPopupEndPoint(
      { widthPct: 70, heightPct: 55 },
      cardW,
      cardH,
      [],
      est,
      () => 0.5,
      CARD_POPUP_ZONES.z6R,
      'out',
      start,
      true
    );

    expect(Math.abs(start.x - cardW / 2)).toBeLessThanOrEqual(8);
    expect(Math.abs(start.y - cardH / 2)).toBeLessThanOrEqual(8);
    expect(end.y).toBeLessThan(cardH / 3);
    expect(end.y).toBeLessThan(start.y);
  });
});
