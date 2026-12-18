// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getExpForNextLevel } from '../../engine/stats';
import { useGameStore } from '../../store/useGameStore';
import { SidebarNav } from '../SidebarNav';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

describe('TASK TOPBAR-1 — Compact top bar & moved brand logo', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('AceTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    setViewport(1440, 900);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('(a) header has avatar with pilot first letter and EXP numbers text on desktop (plus phone EXP popover)', () => {
    const st = useGameStore.getState();
    const activeGear = st.pilot.gears[st.pilot.activeGearId];
    const expNeeded = getExpForNextLevel(activeGear.level);
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        name: 'AceTester',
        gears: {
          ...st.pilot.gears,
          [st.pilot.activeGearId]: { ...activeGear, exp: 125 },
        },
      },
    });

    act(() => {
      root!.render(createElement(TopHud));
    });

    const header = container!.querySelector('[data-testid="tophud-standard"]')!;
    expect(header.className).toContain('min-h-[52px]');
    expect(header.className).toContain('md:h-14');

    const avatar = header.querySelector('[data-testid="tophud-pilot-avatar"]');
    expect(avatar?.textContent).toBe('A');

    const expText = header.querySelector('[data-testid="tophud-exp-text"]');
    expect(expText?.textContent).toBe(
      `${(125).toLocaleString('vi-VN')} / ${expNeeded.toLocaleString('vi-VN')} EXP`
    );

    // Phone thin EXP bar tap toggles popover with same EXP text
    const phoneExpBtn = header.querySelector(
      '[data-testid="tophud-exp-phone-btn"]'
    ) as HTMLButtonElement;
    expect(phoneExpBtn).not.toBeNull();
    expect(header.querySelector('[data-testid="tophud-exp-popover"]')).toBeNull();
    act(() => {
      phoneExpBtn.click();
    });
    expect(
      header.querySelector('[data-testid="tophud-exp-popover"]')?.textContent
    ).toBe(
      `${(125).toLocaleString('vi-VN')} / ${expNeeded.toLocaleString('vi-VN')} EXP`
    );
  });

  it('(b) world clock chip renders one desktop line only and keeps formatNextMonth in title tooltip', () => {
    const st = useGameStore.getState();
    const now = Date.now();
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        worldClock: {
          worldDay: 11,
          lastTickAt: now,
          speedMode: 'normal',
          secondsPerDay: 10,
          paused: false,
          nextMonthAtDay: 30,
          lastSimDay: null,
        },
      },
    });

    act(() => {
      root!.render(createElement(TopHud));
    });

    const chip = container!.querySelector(
      '[data-testid="tophud-world-clock"]'
    ) as HTMLElement;
    expect(chip).not.toBeNull();
    expect(chip.textContent).not.toContain('Tháng sau còn');
    expect(chip.title).toContain('Tháng sau còn');
    expect(chip.querySelector('.hidden.sm\\:inline')).not.toBeNull();
  });

  it('(c) brand wordmark renders inside sidebar bottom group, not in TopHud header, and clicking triggers brand tap', () => {
    useGameStore.getState().setScreen('HANGAR');
    act(() => {
      root!.render(
        createElement('div', null, createElement(TopHud), createElement(SidebarNav))
      );
    });

    const header = container!.querySelector('[data-testid="tophud-standard"]')!;
    expect(header.querySelector('[data-testid="tophud-brand-logo"]')).toBeNull();

    const sidebarBottom = container!.querySelector(
      '[data-testid="sidebar-bottom-group"]'
    )!;
    const logoBtn = sidebarBottom.querySelector(
      '[data-testid="tophud-brand-logo"]'
    ) as HTMLButtonElement;
    expect(logoBtn).not.toBeNull();
    expect(logoBtn.textContent).toBe('DREAM ACE');

    act(() => {
      logoBtn.click();
    });
    expect(useGameStore.getState().screen).toBe('TITLE');
  });

  it('(d) CR and WP numbers render with icon aria-labels and without trailing CR/WP/Credits text', () => {
    const st = useGameStore.getState();
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        credits: 4321,
        warPoints: 890,
      },
    });

    act(() => {
      root!.render(createElement(TopHud));
    });

    const crEl = container!.querySelector(
      '[data-testid="tophud-credits"]'
    ) as HTMLElement;
    const wpEl = container!.querySelector(
      '[data-testid="tophud-war-points"]'
    ) as HTMLElement;
    expect(crEl.textContent?.trim()).toBe((4321).toLocaleString('vi-VN'));
    expect(crEl.getAttribute('aria-label')).toContain('Credits');
    expect(wpEl.textContent?.trim()).toBe((890).toLocaleString('vi-VN'));
    expect(wpEl.getAttribute('aria-label')).toContain('Điểm Chiến Trận');
  });
});
