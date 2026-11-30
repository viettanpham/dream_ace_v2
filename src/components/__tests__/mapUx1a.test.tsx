// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { groupBasesByHops } from '../../utils/baseListGroups';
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

describe('TASK MAP-UX1a — Clear deploy button & grouped open base list', () => {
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

  it('1) groupBasesByHops puts home at hop 0, direct neighbours at hop 1, 2-step base at hop 2, and omits locked bases', () => {
    const sectors = [
      { id: 'home', name: 'Home' },
      { id: 'n1', name: 'North 1' },
      { id: 'n2', name: 'Two Step' },
      { id: 'locked', name: 'Locked Base' },
    ];
    const adj: Record<string, string[]> = {
      home: ['n1', 'locked'],
      n1: ['home', 'n2'],
      n2: ['n1'],
      locked: ['home'],
    };

    const groups = groupBasesByHops(
      sectors,
      (id) => adj[id] ?? [],
      ['home'],
      (id) => id !== 'locked'
    );

    expect(groups.map((g) => ({ hop: g.hop, ids: g.ids }))).toEqual([
      { hop: 0, ids: ['home'] },
      { hop: 1, ids: ['n1'] },
      { hop: 2, ids: ['n2'] },
    ]);
  });

  it('2) linkedNamesById lists lower-hop neighbours capped at 2 names plus +N count', () => {
    const sectors = [
      { id: 'h', name: 'Root' },
      { id: 'a1', name: 'Alpha' },
      { id: 'a2', name: 'Beta' },
      { id: 'a3', name: 'Gamma' },
      { id: 't2', name: 'Target' },
    ];
    const adj: Record<string, string[]> = {
      h: ['a1', 'a2', 'a3'],
      a1: ['h', 't2'],
      a2: ['h', 't2'],
      a3: ['h', 't2'],
      t2: ['a1', 'a2', 'a3'],
    };

    const groups = groupBasesByHops(
      sectors,
      (id) => adj[id] ?? [],
      ['h'],
      () => true
    );
    const hop2 = groups.find((g) => g.hop === 2)!;
    expect(hop2.linkedNamesById['t2']).toBe('Alpha, Beta +1');
  });

  it('3) MapView top deploy button text includes selected enemy base name and "Tấn công"', () => {
    useGameStore.getState().selectSector('border_outpost');

    act(() => {
      root.render(createElement(MapView));
    });

    const topBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="map-header-deploy-btn"]'
    )!;
    expect(topBtn).not.toBeNull();
    expect(topBtn.textContent).toContain(
      getSectorName('vi', 'border_outpost')
    );
    expect(topBtn.textContent).toContain('Tấn công');
  });

  it('4) locked base renders no card and list header displays open X/Y count', () => {
    act(() => {
      root.render(createElement(MapView));
    });

    const unlockedCount = useGameStore.getState().pilot.unlockedSectorIds.length;
    const titleEl = container.querySelector(
      '[data-testid="map-base-list-title"]'
    )!;
    expect(titleEl.textContent).toContain(`${unlockedCount}/6`);
    expect(
      container.querySelector('[data-testid="map-list-card-iron_citadel"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="map-list-card-aegis_relay"]')
    ).not.toBeNull();
  });
});
