// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { GarageView } from '../GarageView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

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

beforeEach(() => {
  window.localStorage.clear();
  setViewport(1280, 800);
  useGameStore.setState({
    ...createFreshCampaignState('PilotCharStats1', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('PilotCharStats1', 'striker');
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

describe('TASK CHAR-STATS-1 — Compact grouped combat stats panel', () => {
  it('(a) renders "Tốc độ đi (speed)" (EN "Move speed (speed)") and does not render "Tốc độ lượt"', () => {
    act(() => {
      root!.render(createElement(GarageView));
    });

    const panel = container!.querySelector(
      '[data-testid="garage-derived-panel"]'
    ) as HTMLElement;
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain('Tốc độ đi (speed)');
    expect(panel.textContent).not.toContain('Tốc độ lượt');

    act(() => {
      useGameStore.getState().setLanguage('en');
    });
    expect(
      container!.querySelector('[data-testid="garage-derived-panel"]')?.textContent
    ).toContain('Move speed (speed)');
  });

  it('(b) renders groups Sinh tồn / Tấn công / Năng lượng và tốc độ with Sát thương chí mạng, Xuyên giáp, Hồi SP mỗi lượt and collapses on phone by default', () => {
    act(() => {
      root!.render(createElement(GarageView));
    });

    const toggle = container!.querySelector(
      '[data-testid="garage-derived-toggle"]'
    ) as HTMLButtonElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const survival = container!.querySelector(
      '[data-testid="garage-derived-group-survival"]'
    ) as HTMLElement;
    const offense = container!.querySelector(
      '[data-testid="garage-derived-group-offense"]'
    ) as HTMLElement;
    const energySpeed = container!.querySelector(
      '[data-testid="garage-derived-group-energySpeed"]'
    ) as HTMLElement;
    expect(survival.textContent).toContain('Sinh tồn');
    expect(offense.textContent).toContain('Tấn công');
    expect(offense.textContent).toContain('Sát thương chí mạng');
    expect(offense.textContent).toContain('Xuyên giáp');
    expect(energySpeed.textContent).toContain('Năng lượng và tốc độ');
    expect(energySpeed.textContent).toContain('Hồi SP mỗi lượt');

    const panel = container!.querySelector(
      '[data-testid="garage-derived-panel"]'
    ) as HTMLElement;
    expect(panel.querySelector('.overflow-y-auto, .overflow-x-auto')).toBeNull();
    expect(panel.querySelector('[data-testid="status-icon-frame"]')).toBeNull();
    expect(survival.querySelector('.grid-cols-2.sm\\:grid-cols-3')).not.toBeNull();

    // Phone default collapsed
    act(() => {
      setViewport(360, 740);
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(
      container!.querySelector('[data-testid="garage-derived-panel"]')
    ).toBeNull();

    act(() => {
      toggle.click();
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      container!.querySelector('[data-testid="garage-derived-panel"]')
    ).not.toBeNull();
  });

  it('(c) hides passive rows whose value is 0 and shows a non-zero passive row', () => {
    act(() => {
      root!.render(createElement(GarageView));
    });

    // At fresh Lv.1 without passives, Bị động group and 0-value rows are hidden
    expect(
      container!.querySelector('[data-testid="garage-derived-group-passive"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="garage-derived-row-executeDmgPct"]')
    ).toBeNull();

    // Learn + equip a passive with non-zero executeDmgPct (int_passive_finisher Lv.2 = 20%)
    act(() => {
      const pilot = useGameStore.getState().pilot;
      useGameStore.setState({
        pilot: {
          ...pilot,
          activeGearId: 'interceptor',
          gears: {
            ...pilot.gears,
            interceptor: {
              ...pilot.gears.interceptor,
              owned: true,
              level: 40,
              skillLevels: {
                ...pilot.gears.interceptor.skillLevels,
                int_passive_finisher: 2,
              },
              equippedPassives: ['int_passive_finisher'],
            },
          },
        },
      });
    });

    const passiveGroup = container!.querySelector(
      '[data-testid="garage-derived-group-passive"]'
    ) as HTMLElement;
    expect(passiveGroup).not.toBeNull();
    expect(passiveGroup.textContent).toContain('Bị động');

    const execRow = container!.querySelector(
      '[data-testid="garage-derived-row-executeDmgPct"]'
    ) as HTMLElement;
    expect(execRow).not.toBeNull();
    expect(execRow.textContent).toContain('Sát thương kết liễu %');
    expect(execRow.textContent).toContain('20%');

    // Other passive rows still at 0 stay hidden
    expect(
      container!.querySelector('[data-testid="garage-derived-row-healPowerPct"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="garage-derived-row-lastStandDefPct"]')
    ).toBeNull();
  });
});
