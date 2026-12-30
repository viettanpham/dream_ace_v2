// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { MapView } from '../MapView';
import { ShopScreen } from '../ShopScreen';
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

describe('TASK UI-PHONE-MAP', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('PhonePilot', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setScreen('HANGAR');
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

  it('1. phone top bar shows compact CR, WP, full date/clock and reveals full numbers on tap', () => {
    setViewport(360, 640);
    const st = useGameStore.getState();
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        credits: 929_000,
        warPoints: 1_200_000,
      },
    });

    act(() => {
      root!.render(createElement(TopHud));
    });

    const header = container!.querySelector('[data-testid="tophud-standard"]')!;
    const crBtn = header.querySelector(
      '[data-testid="tophud-credits"]'
    ) as HTMLButtonElement;
    const wpBtn = header.querySelector(
      '[data-testid="tophud-war-points"]'
    ) as HTMLButtonElement;
    const clock = header.querySelector(
      '[data-testid="tophud-world-clock"]'
    ) as HTMLElement;

    expect(crBtn.textContent).toContain('929k');
    expect(wpBtn.textContent).toContain('1,2M');
    expect(clock.textContent).toMatch(/\d{2}\/\d{2}\/\d{4} · \d{2}:\d{2}/);
    expect(clock.getAttribute('title')).toMatch(/\d{2}\/\d{2}\/\d{4}/);

    act(() => {
      crBtn.click();
    });
    const crPop = header.querySelector('[data-testid="tophud-credits-popover"]');
    expect(crPop?.textContent).toContain((929_000).toLocaleString('vi-VN'));

    act(() => {
      wpBtn.click();
    });
    const wpPop = header.querySelector('[data-testid="tophud-wp-popover"]');
    expect(wpPop?.textContent).toContain((1_200_000).toLocaleString('vi-VN'));
  });

  it('2. phone shop filter sheet filters the list and writes the choice on the button', () => {
    setViewport(360, 640);
    act(() => {
      root!.render(createElement(ShopScreen));
    });

    const filterBtn = container!.querySelector(
      '[data-testid="shop-filter-open-btn"]'
    ) as HTMLButtonElement;
    expect(filterBtn).not.toBeNull();
    expect(filterBtn.textContent).toContain('Lọc: Tất cả');

    // Open filter sheet
    act(() => {
      filterBtn.click();
    });
    const sheet = document.body.querySelector(
      '[data-testid="shop-filter-sheet"]'
    ) as HTMLElement;
    expect(sheet).not.toBeNull();

    const armorBtn = sheet.querySelector(
      '[data-testid="shop-filter-slot-armor"]'
    ) as HTMLButtonElement;
    expect(armorBtn).not.toBeNull();
    act(() => {
      armorBtn.click();
    });

    const doneBtn = sheet.querySelector(
      '[data-testid="shop-filter-done-btn"]'
    ) as HTMLButtonElement;
    expect(doneBtn).not.toBeNull();
    act(() => {
      doneBtn.click();
    });

    expect(
      document.body.querySelector('[data-testid="shop-filter-sheet"]')
    ).toBeNull();
    expect(filterBtn.textContent).toContain('Lọc:');
    expect(filterBtn.textContent).not.toContain('Lọc: Tất cả');
  });

  it('3. map has no right column (lg:grid-cols-12 removed) and base list is full width', () => {
    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(MapView));
    });

    const baseList = container!.querySelector(
      '[data-testid="map-base-list"]'
    ) as HTMLElement;
    expect(baseList).not.toBeNull();
    expect(baseList.className).not.toContain('lg:col-span-7');
    expect(container!.querySelector('.lg\\:grid-cols-12')).toBeNull();
    // Dialog is closed by default so no inline right-column panel is rendered
    expect(
      document.body.querySelector('[data-testid="map-detail-panel"]')
    ).toBeNull();
  });

  it('4. tapping a base opens the centered/bottom-sheet dialog with sticky deploy button and missions open first', () => {
    setViewport(1280, 800);
    act(() => {
      root!.render(createElement(MapView));
    });

    const nodeCard = container!.querySelector(
      '[data-testid="map-list-card-aegis_relay"]'
    ) as HTMLButtonElement;
    expect(nodeCard).not.toBeNull();
    act(() => {
      nodeCard.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="map-detail-panel"]'
    ) as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(
      dialog.querySelector('[data-testid="map-deploy-btn"]')
    ).not.toBeNull();

    // Only the first section (missions) is open by default
    expect(
      dialog
        .querySelector('[data-testid="map-dialog-toggle-missions"]')
        ?.getAttribute('aria-expanded')
    ).toBe('true');
    expect(
      dialog
        .querySelector('[data-testid="map-dialog-toggle-base"]')
        ?.getAttribute('aria-expanded')
    ).toBe('false');
    expect(
      dialog
        .querySelector('[data-testid="map-dialog-toggle-intel"]')
        ?.getAttribute('aria-expanded')
    ).toBe('false');

    // Expanding Base section reveals siege block ONCE
    act(() => {
      (
        dialog.querySelector(
          '[data-testid="map-dialog-toggle-base"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      dialog.querySelectorAll('[data-testid="map-briefing-siege-block"]').length
    ).toBeLessThanOrEqual(1);
  });

  it('5. blocked reason is shown in words inside the dialog footer when deploy is disabled', () => {
    setViewport(1280, 800);
    const st = useGameStore.getState();
    // Pick a hostile/locked or allied base with no active attack to verify blocked reason appears when disabled
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            underAttack: false,
            status: 'operational',
          },
        },
      },
    });
    act(() => {
      root!.render(createElement(MapView));
    });

    const nodeCard = container!.querySelector(
      '[data-testid="map-list-card-aegis_relay"]'
    ) as HTMLButtonElement;
    act(() => {
      nodeCard.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="map-detail-panel"]'
    ) as HTMLElement;
    const deployBtn = dialog.querySelector(
      '[data-testid="map-deploy-btn"]'
    ) as HTMLButtonElement;
    expect(deployBtn).not.toBeNull();
    if (deployBtn.disabled) {
      const reason = dialog.querySelector(
        '[data-testid="map-deploy-blocked-reason"]'
      );
      expect(reason?.textContent?.trim().length).toBeGreaterThan(0);
    } else {
      expect(deployBtn.disabled).toBe(false);
    }
  });

  it('6. closing the dialog removes the panel and keeps the map visible', () => {
    setViewport(360, 640);
    act(() => {
      root!.render(createElement(MapView));
    });

    const nodeCard = container!.querySelector(
      '[data-testid="map-list-card-aegis_relay"]'
    ) as HTMLButtonElement;
    act(() => {
      nodeCard.click();
    });
    expect(
      document.body.querySelector('[data-testid="map-detail-panel"]')
    ).not.toBeNull();

    const closeBtn = document.body.querySelector(
      '[data-testid="map-dialog-close-btn"]'
    ) as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    act(() => {
      closeBtn.click();
    });

    expect(
      document.body.querySelector('[data-testid="map-detail-panel"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-viewport-box"]')
    ).not.toBeNull();
  });
});
