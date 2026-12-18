// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getSectorById } from '../../data/maps';
import { getExpForNextLevel } from '../../engine/stats';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, BaseLifeState, PilotAccount, ScreenState } from '../../types/game';
import {
  formatClockDateTime,
  getWorldClockView,
  pad2,
} from '../../utils/worldClockView';
import { BaseForcesTab } from '../base/BaseForcesTab';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let baseScreenSnapshot: ScreenState = 'HANGAR';

function clonePilot(pilot: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(pilot)) as PilotAccount;
}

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

function makeTestLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 12000,
    supply: 60,
    score: 50,
    traits: [],
    fund: 10000,
    garrison: { ready: 2, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    buildings: [{ id: 'doanh_trai', level: 1, prebuilt: true, doneDay: null }],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK TOPHUD-FIX-2 — narrow top bar, credits wallet tooltip & price labels', () => {
  beforeEach(() => {
    const cur = useGameStore.getState();
    basePilotSnapshot = clonePilot(cur.pilot);
    baseAdminSnapshot = JSON.parse(JSON.stringify(cur.adminConfig)) as AdminConfig;
    baseScreenSnapshot = cur.screen;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    const activeGear = cur.pilot.gears[cur.pilot.activeGearId];
    useGameStore.setState({
      screen: 'HANGAR',
      pilot: {
        ...clonePilot(cur.pilot),
        gears: {
          ...clonePilot(cur.pilot).gears,
          [cur.pilot.activeGearId]: {
            ...activeGear,
            exp: 284,
          },
        },
      },
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: basePilotSnapshot,
        adminConfig: baseAdminSnapshot,
        screen: baseScreenSnapshot,
        battle: null,
      });
    }
  });

  it('(1) below 1280px hides EXP numbers behind xl breakpoint and shows compact clock text', () => {
    setViewport(1125, 768);
    act(() => {
      root!.render(createElement(TopHud));
    });

    const expEl = container!.querySelector(
      '[data-testid="tophud-exp-text"]'
    ) as HTMLElement;
    expect(expEl.className).toContain('hidden');
    expect(expEl.className).toContain('xl:inline');

    const activeGear = useGameStore.getState().pilot.gears[
      useGameStore.getState().pilot.activeGearId
    ];
    const expectedExp = `284 / ${getExpForNextLevel(activeGear.level)} EXP`;
    expect(expEl.textContent).toBe(expectedExp);
    const barWrap = expEl.parentElement as HTMLElement;
    expect(barWrap.getAttribute('title')).toBe(expectedExp);

    const compactClock = container!.querySelector(
      '[data-testid="tophud-clock-compact"]'
    ) as HTMLElement;
    const worldTime = sanitizeWorldTimeConfig(
      useGameStore.getState().adminConfig.worldTime
    );
    const clockView = getWorldClockView(
      useGameStore.getState().pilot,
      worldTime,
      Date.now(),
      'vi'
    );
    const expectedCompact = `${pad2(clockView.hour)}:${pad2(clockView.minute)} · ${pad2(clockView.dayOfMonth)}/${pad2(clockView.monthOfYear)}/${clockView.year}`;
    expect(compactClock.className).toContain('sm:max-xl:inline');
    expect(compactClock.textContent).toBe(expectedCompact);

    const fullClock = container!.querySelector(
      '[data-testid="tophud-world-clock"] .sm\\:inline'
    ) as HTMLElement;
    expect(fullClock.className).toContain('sm:max-xl:hidden');
  });

  it('(2) 1280px and above keeps full EXP text and full clock date/time text', () => {
    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(TopHud));
    });

    const expEl = container!.querySelector(
      '[data-testid="tophud-exp-text"]'
    ) as HTMLElement;
    expect(expEl.className).toContain('xl:inline');
    expect(expEl.textContent).toContain('284 /');

    const clockChip = container!.querySelector(
      '[data-testid="tophud-world-clock"]'
    ) as HTMLElement;
    const fullClock = clockChip.querySelector('.sm\\:inline') as HTMLElement;
    const worldTime = sanitizeWorldTimeConfig(
      useGameStore.getState().adminConfig.worldTime
    );
    const clockView = getWorldClockView(
      useGameStore.getState().pilot,
      worldTime,
      Date.now(),
      'vi'
    );
    expect(fullClock.textContent).toBe(formatClockDateTime(clockView, 'vi'));
  });

  it('(3) credits chip has "Ví chỉ huy" tooltip/aria-label and opens popover on click/hover', () => {
    setViewport(1280, 800);
    const cur = useGameStore.getState();
    useGameStore.setState({
      pilot: { ...cur.pilot, credits: 4321 },
    });

    act(() => {
      root!.render(createElement(TopHud));
    });

    const crBtn = container!.querySelector(
      '[data-testid="tophud-credits"]'
    ) as HTMLButtonElement;
    expect(crBtn.getAttribute('aria-label')).toContain('Ví chỉ huy');
    expect(crBtn.getAttribute('aria-label')).toContain('4.321 CR');
    expect(crBtn.getAttribute('title')).toBe('Ví chỉ huy: 4.321 CR');

    act(() => {
      crBtn.click();
    });
    const popover = container!.querySelector(
      '[data-testid="tophud-credits-popover"]'
    ) as HTMLElement;
    expect(popover).not.toBeNull();
    expect(popover.textContent).toBe('Ví chỉ huy: 4.321 CR');
  });

  it('(4) recruit, support and supply wallet buttons include the matching CR price', () => {
    const cur = useGameStore.getState();
    const sector = getSectorById('aegis_relay');
    const baseState = cur.pilot.baseStates['aegis_relay'];
    const life = makeTestLife();
    const pilot: PilotAccount = { ...cur.pilot, credits: 50000 };

    act(() => {
      root!.render(
        createElement(BaseForcesTab, {
          sector,
          baseState,
          life,
          pilot,
          adminConfig: cur.adminConfig,
        })
      );
    });

    const pairs: Array<[string, string]> = [
      ['forces-recruit-base-btn', 'forces-recruit-cmd-btn'],
      ['forces-support-base-btn', 'forces-support-cmd-btn'],
      ['forces-supply-base-btn', 'forces-supply-cmd-btn'],
    ];
    for (const [baseId, cmdId] of pairs) {
      const baseText =
        container!.querySelector(`[data-testid="${baseId}"]`)?.textContent ?? '';
      const cmdText =
        container!.querySelector(`[data-testid="${cmdId}"]`)?.textContent ?? '';
      const basePrice = baseText.match(/[\d.,]+\s*CR/)?.[0];
      expect(basePrice).toBeTruthy();
      expect(cmdText).toContain('Mua bằng ví chỉ huy');
      expect(cmdText).toContain(basePrice!);
    }
  });

  it('(5) wallet line above buy sections displays formatted pilot.credits', () => {
    const cur = useGameStore.getState();
    const sector = getSectorById('aegis_relay');
    const baseState = cur.pilot.baseStates['aegis_relay'];
    const life = makeTestLife();
    const pilot: PilotAccount = { ...cur.pilot, credits: 98765 };

    act(() => {
      root!.render(
        createElement(BaseForcesTab, {
          sector,
          baseState,
          life,
          pilot,
          adminConfig: cur.adminConfig,
        })
      );
    });

    const walletLine = container!.querySelector(
      '[data-testid="base-forces-wallet-line"]'
    ) as HTMLElement;
    expect(walletLine).not.toBeNull();
    expect(walletLine.textContent).toBe('Ví chỉ huy: 98.765 CR');
  });
});
