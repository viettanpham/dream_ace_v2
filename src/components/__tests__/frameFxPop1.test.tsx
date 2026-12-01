// @vitest-environment jsdom
import { act, createElement, memo } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import {
  DEFAULT_FRAME_FX_CONFIG,
  sanitizeFrameFxConfig,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { CombatUnit, FloatingPopup } from '../../types/game';
import {
  buildFrameFxPresetBundle,
  EMPTY_FRAME_FX_POPUPS,
  frameFxSlot,
  selectFramePopups,
} from '../../utils/frameFx';
import { AdminPanel } from '../AdminPanel';
import {
  BattleUnitFrame,
  type BattleUnitFrameProps,
} from '../BattleUnitFrame';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeUnit(id: string, maxHp = 500): CombatUnit {
  return {
    id,
    name: `Unit-${id}`,
    callsign: id.toUpperCase(),
    side: id.startsWith('a') ? 'ally' : 'enemy',
    row: 'front',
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
      maxHp,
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
    hp: maxHp,
    shield: 100,
    sp: 50,
    isDefending: false,
    statuses: [],
    animState: 'idle',
  };
}

function makePopup(
  id: string,
  unitId: string,
  text: string,
  tone: FloatingPopup['tone']
): FloatingPopup {
  return { id, unitId, text, tone };
}

describe('TASK POPUP-FRAME-1 — Frame FX & Admin Battle Effects', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({
      frameFx: { ...DEFAULT_FRAME_FX_CONFIG },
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
    useGameStore.setState({ adminPanelOpen: false });
  });

  it('1) selectFramePopups maps gain/loss, ignores SP, filters float significance, caps 2/unit & maxTotal, and reuses EMPTY ref', () => {
    const u1 = makeUnit('a0', 500);
    const u2 = makeUnit('a1', 500);
    const u3 = makeUnit('e0', 500);
    const units = [u1, u2, u3];

    expect(frameFxSlot(makePopup('s1', 'a0', '+25 SP', 'buff'))).toBeNull();
    expect(frameFxSlot(makePopup('g1', 'a0', '+60 HP', 'heal'))).toBe('gain');
    expect(frameFxSlot(makePopup('g2', 'a0', 'ATK +20%', 'buff'))).toBe('gain');
    expect(frameFxSlot(makePopup('g3', 'a0', '+80 SHD', 'shield'))).toBe('gain');
    expect(frameFxSlot(makePopup('l1', 'a0', '-80', 'damage'))).toBe('loss');
    expect(frameFxSlot(makePopup('l2', 'a0', 'CRIT -120', 'crit'))).toBe('loss');
    expect(frameFxSlot(makePopup('l3', 'a0', 'SHD -40', 'damage'))).toBe('loss');
    expect(frameFxSlot(makePopup('l4', 'a0', 'SHD BREAK', 'status'))).toBe('loss');

    const popups: FloatingPopup[] = [
      makePopup('p1', 'a0', '+20 SP', 'buff'), // ignored SP
      makePopup('p2', 'a0', '-20', 'damage'), // 4% maxHp -> insignificant for float
      makePopup('p3', 'a0', '+60 HP', 'heal'), // 12% maxHp -> significant
      makePopup('p4', 'a0', 'ATK +20%', 'buff'), // buff -> significant
      makePopup('p5', 'a0', 'CRIT -30', 'crit'), // crit -> significant (replaces oldest of u1 so p4,p5 kept)
      makePopup('p6', 'a1', 'SHD BREAK', 'status'), // shield break -> significant
    ];

    const floatMap = selectFramePopups(popups, units, 'float', 2);
    expect(floatMap.get('e0')).toBe(EMPTY_FRAME_FX_POPUPS);
    // p4, p5 on a0 and p6 on a1 -> newest 2 globally are p5 (a0) and p6 (a1)
    expect(floatMap.get('a0')?.map((p) => p.id)).toEqual(['p5']);
    expect(floatMap.get('a1')?.map((p) => p.id)).toEqual(['p6']);

    const badgesMap = selectFramePopups(popups, units, 'badges', 10);
    // p2..p5 on a0 -> newest 2 per unit = p4, p5 (p1 SP ignored)
    expect(badgesMap.get('a0')?.map((p) => p.id)).toEqual(['p4', 'p5']);
    expect(badgesMap.get('e0')).toBe(EMPTY_FRAME_FX_POPUPS);

    const offMap = selectFramePopups(popups, units, 'off', 10);
    expect(offMap.get('a0')).toBe(EMPTY_FRAME_FX_POPUPS);
    expect(offMap.get('a1')).toBe(EMPTY_FRAME_FX_POPUPS);
  });

  it('2) sanitizeFrameFxConfig restores defaults and handles unknown modes and min-1 maxTotal', () => {
    expect(sanitizeFrameFxConfig(undefined)).toEqual({
      mediumMode: 'float',
      largeMode: 'badges',
      maxTotal: 12,
    });
    expect(
      sanitizeFrameFxConfig({
        mediumMode: 'bogus',
        largeMode: 123,
        maxTotal: 0,
      })
    ).toEqual({
      mediumMode: 'float',
      largeMode: 'badges',
      maxTotal: 1,
    });
    expect(
      sanitizeFrameFxConfig({
        mediumMode: 'nudge',
        largeMode: 'flash',
        maxTotal: 25.9,
      })
    ).toEqual({
      mediumMode: 'nudge',
      largeMode: 'flash',
      maxTotal: 25,
    });
  });

  it('3) BattleUnitFrame badges puts gain left & loss right of name, off renders nothing, and EMPTY ref avoids re-render', () => {
    const baseProps: BattleUnitFrameProps = {
      unitId: 'a0',
      name: 'Vanguard-Prime',
      level: 12,
      classId: 'striker',
      side: 'ally',
      isPlayer: true,
      alive: true,
      hp: 420,
      maxHp: 500,
      shield: 100,
      maxShield: 200,
      sp: 40,
      maxSp: 100,
      buffCount: 1,
      debuffCount: 0,
      isActiveTurn: false,
      isTargeted: false,
      canTarget: true,
    };

    const gainPop = makePopup('g1', 'a0', '+80 HP', 'heal');
    const lossPop = makePopup('l1', 'a0', '-120', 'damage');
    act(() => {
      root!.render(
        createElement(BattleUnitFrame, {
          ...baseProps,
          fxMode: 'badges',
          fxPopups: [gainPop, lossPop],
        })
      );
    });

    const gainEl = container!.querySelector(
      '[data-testid="unit-frame-badge-gain-a0"]'
    )!;
    const nameEl = container!.querySelector(
      '[data-testid="unit-frame-name-a0"]'
    )!;
    const lossEl = container!.querySelector(
      '[data-testid="unit-frame-badge-loss-a0"]'
    )!;
    expect(gainEl).not.toBeNull();
    expect(lossEl).not.toBeNull();
    expect(
      gainEl.compareDocumentPosition(nameEl) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      nameEl.compareDocumentPosition(lossEl) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    act(() => {
      root!.render(
        createElement(BattleUnitFrame, {
          ...baseProps,
          fxMode: 'off',
          fxPopups: [gainPop, lossPop],
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="unit-frame-fx-ring-a0"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="unit-frame-badge-gain-a0"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="unit-frame-badge-loss-a0"]')
    ).toBeNull();

    // Memo render-counter check: unit a0 with EMPTY ref must not re-render when unit a1 popups change
    let a0Renders = 0;
    const TrackedFrame = memo(function TrackedFrame(
      props: BattleUnitFrameProps
    ) {
      if (props.unitId === 'a0') a0Renders += 1;
      return createElement(BattleUnitFrame, props);
    });
    const units = [makeUnit('a0'), makeUnit('a1')];
    const noopSelect = () => {};

    function Harness({ popups }: { popups: FloatingPopup[] }) {
      const map = selectFramePopups(popups, units, 'badges', 12);
      return createElement(
        'div',
        null,
        createElement(TrackedFrame, {
          ...baseProps,
          unitId: 'a0',
          fxMode: 'badges',
          fxPopups: map.get('a0') ?? EMPTY_FRAME_FX_POPUPS,
          onSelectUnit: noopSelect,
        }),
        createElement(TrackedFrame, {
          ...baseProps,
          unitId: 'a1',
          fxMode: 'badges',
          fxPopups: map.get('a1') ?? EMPTY_FRAME_FX_POPUPS,
          onSelectUnit: noopSelect,
        })
      );
    }

    act(() => {
      root!.render(createElement(Harness, { popups: [] }));
    });
    expect(a0Renders).toBe(1);

    act(() => {
      root!.render(
        createElement(Harness, {
          popups: [makePopup('b1', 'a1', '-150', 'damage')],
        })
      );
    });
    expect(a0Renders).toBe(1);
  });

  it('4) Admin FrameFx section keeps config unchanged on draft click until Apply, and Undo restores', () => {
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
          '[data-testid="admin-section-toggle-frame-fx"]'
        )!
        .click();
    });

    const nudgeCard = container!.querySelector<HTMLButtonElement>(
      '[data-testid="frame-fx-card-medium-nudge"]'
    )!;
    act(() => {
      nudgeCard.click();
    });

    expect(nudgeCard.getAttribute('data-draft-selected')).toBe('true');
    expect(useGameStore.getState().adminConfig.frameFx?.mediumMode).toBe('float');
    expect(
      container!.querySelector('[data-testid="frame-fx-in-use-medium-float"]')
    ).not.toBeNull();

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="frame-fx-undo-btn"]')!
        .click();
    });
    expect(nudgeCard.getAttribute('data-draft-selected')).toBe('false');
    expect(useGameStore.getState().adminConfig.frameFx?.mediumMode).toBe('float');

    act(() => {
      nudgeCard.click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="frame-fx-apply-btn"]')!
        .click();
    });
    expect(useGameStore.getState().adminConfig.frameFx?.mediumMode).toBe('nudge');
    expect(
      container!.querySelector('[data-testid="frame-fx-in-use-medium-nudge"]')
    ).not.toBeNull();
  });

  it('5) Export/import preset round-trip preserves frameFx & cardPopup* fields and invalid file changes nothing', async () => {
    useGameStore.getState().adminUpdateConfig({
      frameFx: { mediumMode: 'flash', largeMode: 'nudge', maxTotal: 9 },
      cardPopupStaggerMs: 140,
      cardPopupFlightMs: 260,
      cardPopupFontNormalPx: 20,
    });
    const exportedJson = JSON.stringify(
      buildFrameFxPresetBundle(useGameStore.getState().adminConfig)
    );

    // Change store to other values before importing back
    useGameStore.getState().adminUpdateConfig({
      frameFx: { mediumMode: 'off', largeMode: 'off', maxTotal: 3 },
      cardPopupStaggerMs: 50,
    });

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
          '[data-testid="admin-section-toggle-frame-fx"]'
        )!
        .click();
    });

    const fileInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="frame-fx-import-input"]'
    )!;

    // Invalid file first -> inline error, nothing changes
    const badFile = new File(['{invalid json'], 'bad.json', {
      type: 'application/json',
    });
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [badFile],
    });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(
      container!.querySelector('[data-testid="frame-fx-import-error"]')
    ).not.toBeNull();
    expect(useGameStore.getState().adminConfig.frameFx).toEqual({
      mediumMode: 'off',
      largeMode: 'off',
      maxTotal: 3,
    });

    // Valid exported bundle -> restored cleanly
    const goodFile = new File([exportedJson], 'preset.json', {
      type: 'application/json',
    });
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [goodFile],
    });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(
      container!.querySelector('[data-testid="frame-fx-import-error"]')
    ).toBeNull();
    expect(useGameStore.getState().adminConfig.frameFx).toEqual({
      mediumMode: 'flash',
      largeMode: 'nudge',
      maxTotal: 9,
    });
    expect(useGameStore.getState().adminConfig.cardPopupStaggerMs).toBe(140);
    expect(useGameStore.getState().adminConfig.cardPopupFlightMs).toBe(260);
    expect(useGameStore.getState().adminConfig.cardPopupFontNormalPx).toBe(20);
  });
});
