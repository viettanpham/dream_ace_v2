// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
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

describe('TASK MAP-UX1b — Map base card icons, siege bars & state visuals', () => {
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

  it('1) allied capital card has the amber star, while a plain allied base does not', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        unlockedSectorIds: [...s.pilot.unlockedSectorIds, 'iron_citadel'],
        baseStates: {
          ...s.pilot.baseStates,
          iron_citadel: {
            ...s.pilot.baseStates.iron_citadel,
            faction: 'allied',
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const capitalCard = container.querySelector(
      '[data-testid="map-list-card-iron_citadel"]'
    )!;
    const plainCard = container.querySelector(
      '[data-testid="map-list-card-aegis_relay"]'
    )!;
    expect(
      capitalCard.querySelector('[data-testid="map-list-capital-star-iron_citadel"]')
    ).not.toBeNull();
    expect(
      plainCard.querySelector('[data-testid="map-list-capital-star-aegis_relay"]')
    ).toBeNull();
  });

  it('2) base below max siege renders two thin bars with aria-label, full base renders none', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        baseStates: {
          ...s.pilot.baseStates,
          border_outpost: {
            ...s.pilot.baseStates.border_outpost,
            siegeShield: 0,
            siegeHp: 1,
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const bars = container.querySelector(
      '[data-testid="map-list-siege-bars-border_outpost"]'
    );
    expect(bars).not.toBeNull();
    expect(bars!.getAttribute('role')).toBe('img');
    expect(bars!.getAttribute('aria-label')).toMatch(/\d+%.*\d+%/);
    expect(bars!.querySelector('.bg-cyan-400')).not.toBeNull();
    expect(bars!.querySelector('.bg-amber-400')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="map-list-siege-bars-aegis_relay"]')
    ).toBeNull();
  });

  it('3) underAttack card has pulse overlay with motion-safe:animate-pulse and contested card has dashed border', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            underAttack: true,
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const overlay = container.querySelector(
      '[data-testid="map-list-attack-overlay-aegis_relay"]'
    );
    expect(overlay).not.toBeNull();
    expect(overlay!.className).toContain('motion-safe:animate-pulse');

    const contestedCard = container.querySelector(
      '[data-testid="map-list-card-border_outpost"]'
    )!;
    expect(contestedCard.className).toContain('border-dashed');
  });
});
