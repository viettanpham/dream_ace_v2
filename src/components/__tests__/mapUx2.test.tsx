// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateMapPack } from '../../engine/mapGenerator';
import { useGameStore } from '../../store/useGameStore';
import { MAP_LIST_COLLAPSED_STORAGE_KEY } from '../../utils/baseListGroups';
import { WorldGenAdminBlock } from '../admin/WorldGenAdminBlock';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setDesktopViewport(): void {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: 1280,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: 800,
  });
  window.dispatchEvent(new Event('resize'));
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('TASK MAP-UX2 — Collapsible base list groups & Admin capital names', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    setDesktopViewport();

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

  it('(1) default state opens hop 0, selected group, and attacked group while keeping other groups collapsed', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        unlockedSectorIds: [
          'aegis_relay',
          'border_outpost',
          'veridian_colony',
          'debris_belt',
          'vanguard_shipyard',
          'iron_citadel',
        ],
        selectedSectorId: 'border_outpost',
        baseStates: {
          ...s.pilot.baseStates,
          debris_belt: {
            ...s.pilot.baseStates.debris_belt,
            underAttack: true,
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const toggle0 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-0"]'
    )!;
    const toggle1 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-1"]'
    )!;
    const toggle2 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-2"]'
    )!;
    const toggle3 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-3"]'
    )!;

    expect(toggle0.getAttribute('aria-expanded')).toBe('true');
    expect(toggle0.textContent).toContain('Thủ đô:');
    expect(toggle0.textContent).not.toContain('Căn cứ gốc');
    expect(toggle1.getAttribute('aria-expanded')).toBe('true');
    expect(toggle1.textContent).toContain('Thủ đô kết nối trực tiếp với 2 căn cứ');
    expect(toggle2.getAttribute('aria-expanded')).toBe('true');
    expect(toggle2.textContent).toContain('Cách thủ đô 2 chặng · 2 căn cứ');
    expect(toggle3.getAttribute('aria-expanded')).toBe('false');
    expect(toggle3.textContent).toContain('▶');
    expect(
      container.querySelector('[data-testid="map-list-card-iron_citadel"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="map-list-card-debris_belt"]')
    ).not.toBeNull();
  });

  it('(2) tapping a header collapses it, removes cards from DOM, saves to localStorage, and restores on re-render', () => {
    act(() => {
      root.render(createElement(MapView));
    });

    const toggle1 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-1"]'
    )!;
    expect(toggle1.getAttribute('aria-expanded')).toBe('true');
    expect(
      container.querySelector('[data-testid="map-list-card-border_outpost"]')
    ).not.toBeNull();

    act(() => {
      toggle1.click();
    });

    expect(toggle1.getAttribute('aria-expanded')).toBe('false');
    expect(
      container.querySelector('[data-testid="map-list-card-border_outpost"]')
    ).toBeNull();

    const saved = JSON.parse(
      localStorage.getItem(MAP_LIST_COLLAPSED_STORAGE_KEY) || '{}'
    ) as Record<string, boolean>;
    expect(saved['1']).toBe(true);

    // Selecting a base in a collapsed group with a saved choice does NOT force-open it,
    // and re-mounting restores the saved collapsed state.
    act(() => {
      root.unmount();
    });
    root = createRoot(container);
    act(() => {
      root.render(createElement(MapView));
    });

    const restoredToggle1 = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-toggle-1"]'
    )!;
    expect(restoredToggle1.getAttribute('aria-expanded')).toBe('false');
    expect(
      container.querySelector('[data-testid="map-list-card-border_outpost"]')
    ).toBeNull();
  });

  it('(3) collapsed group with an attacked base shows "1 đang bị tấn công" chip (hidden when open)', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        unlockedSectorIds: [...s.pilot.unlockedSectorIds, 'debris_belt'],
        baseStates: {
          ...s.pilot.baseStates,
          debris_belt: {
            ...s.pilot.baseStates.debris_belt,
            underAttack: true,
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const collapseAllBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-collapse-all"]'
    )!;
    expect(
      container.querySelector('[data-testid="map-list-attack-chip-2"]')
    ).toBeNull();

    act(() => {
      collapseAllBtn.click();
    });

    const chip2 = container.querySelector<HTMLElement>(
      '[data-testid="map-list-attack-chip-2"]'
    );
    expect(chip2).not.toBeNull();
    expect(chip2?.textContent).toBe('1 đang bị tấn công');
  });

  it('(4) generator uses alliedCapitalName when non-empty and keeps "Liên Minh VSS" when empty; Admin inputs update live example', () => {
    const customPack = generateMapPack({
      nodeCount: 14,
      seed: 'UX2CAP',
      lang: 'vi',
      alliedCapitalName: 'ABC',
    });
    expect(customPack.nodes[0].name).toBe('ABC');

    const emptyPack = generateMapPack({
      nodeCount: 14,
      seed: 'UX2CAP',
      lang: 'vi',
      alliedCapitalName: '   ',
    });
    expect(emptyPack.nodes[0].name).toBe('Liên Minh VSS');

    act(() => {
      root.render(createElement(WorldGenAdminBlock));
    });

    const alliedInput = container.querySelector<HTMLInputElement>(
      '[data-testid="world-gen-allied-capital-input"]'
    )!;
    const alliedEx = container.querySelector<HTMLElement>(
      '[data-testid="world-gen-allied-capital-example"]'
    )!;
    expect(alliedEx.textContent).toBe('Thủ đô sẽ tên: Liên Minh VSS');

    act(() => {
      setInputValue(alliedInput, 'ABC');
    });
    expect(alliedEx.textContent).toBe('Thủ đô sẽ tên: ABC');
  });
});
