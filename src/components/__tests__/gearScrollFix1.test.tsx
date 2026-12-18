// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ITEM_TEMPLATES } from '../../data/items';
import { generateItemInstance } from '../../engine/equipment';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('PilotScrollFix1', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('PilotScrollFix1', 'striker');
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

function hasToken(el: Element, token: string): boolean {
  return (el.getAttribute('class') ?? '').split(/\s+/).includes(token);
}

describe('TASK BUG-GEAR-SCROLL-1 — GEAR outer scroll + sticky/cargo containment', () => {
  it('1) GEAR root is the sole outer overflow-y-auto scroller and old max-h-[calc(100dvh-2rem)] + trailing empty wrapper are gone', () => {
    act(() => {
      root!.render(createElement(GearView));
    });

    const gearRoot = container!.firstElementChild as HTMLElement;
    expect(gearRoot).not.toBeNull();
    expect(hasToken(gearRoot, 'overflow-y-auto')).toBe(true);
    expect(hasToken(gearRoot, 'min-h-0')).toBe(true);

    // No element inside GearView keeps the unprefixed max-h-[calc(100dvh-2rem)]
    const allEls = Array.from(gearRoot.querySelectorAll('*'));
    expect(
      allEls.some((el) => hasToken(el, 'max-h-[calc(100dvh-2rem)]'))
    ).toBe(false);

    // Last rendered DOM block inside GearView root is the 2-col grid (no trailing empty lg:hidden div)
    expect(gearRoot.lastElementChild?.className).toContain('grid-cols-1');
    expect(gearRoot.querySelector(':scope > div.lg\\:hidden')).toBeNull();

    // Only the root scroller has bare overflow-y-auto at top level; sticky detail panel uses lg:-scoped scroll & viewport-safe max-h
    const stickyPanel = gearRoot.querySelector(
      'section.hidden.lg\\:flex.lg\\:col-span-5'
    ) as HTMLElement;
    expect(stickyPanel).not.toBeNull();
    expect(hasToken(stickyPanel, 'lg:max-h-[calc(100dvh-6.5rem)]')).toBe(true);
    expect(hasToken(stickyPanel, 'lg:overflow-y-auto')).toBe(true);
    expect(hasToken(stickyPanel, 'overflow-y-auto')).toBe(false);
  });

  it('2) cargo list card has exactly one scroll container per tab and sticky detail wrapper has no viewport-height min-height', () => {
    const tpl = ITEM_TEMPLATES.find((t) => t.slot === 'main_weapon')!;
    const spare = {
      ...generateItemInstance(
        { templateId: tpl.id, tier: 1, rarity: 'rare', rollQuality: 80 },
        () => 0.5
      ),
      instanceId: 'inst_scrollfix_1',
      locked: false,
      favorited: false,
      isStarter: false,
      isNew: false,
      obtainedAt: 1700000000000,
    };
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, spare],
        consumables: [
          {
            id: 'supply_sup_hp_t1',
            kind: 'battle_supply',
            templateId: 'sup_hp_t1',
            quantity: 5,
          },
          {
            id: 'supply_sup_sp_t1',
            kind: 'battle_supply',
            templateId: 'sup_sp_t1',
            quantity: 3,
          },
        ],
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    const gearRoot = container!.firstElementChild as HTMLElement;
    const cargoSection = gearRoot
      .querySelector('[data-testid="gear-box-capacity-text"]')
      ?.closest('section') as HTMLElement;
    expect(cargoSection).not.toBeNull();

    // Equipment tab: exactly 1 inner scroll container (inv-virtual-grid)
    const equipScrollers = Array.from(cargoSection.querySelectorAll('*')).filter(
      (el) => hasToken(el, 'overflow-y-auto') || hasToken(el, 'lg:overflow-y-auto')
    );
    expect(equipScrollers).toHaveLength(1);
    expect(equipScrollers[0].getAttribute('data-testid')).toBe(
      'inv-virtual-grid'
    );

    // Supplies tab ("Vật tư"): still exactly 1 inner scroll container (max-h-[380px])
    const suppliesTabBtn = cargoSection.querySelector(
      '[data-testid="inv-tab-consumables"]'
    ) as HTMLButtonElement;
    act(() => {
      suppliesTabBtn.click();
    });
    const supplyScrollers = Array.from(cargoSection.querySelectorAll('*')).filter(
      (el) => hasToken(el, 'overflow-y-auto') || hasToken(el, 'lg:overflow-y-auto')
    );
    expect(supplyScrollers).toHaveLength(1);
    expect(hasToken(supplyScrollers[0], 'max-h-[380px]')).toBe(true);

    // Sticky detail panel has no viewport-height min-height anywhere on its class list
    const stickyPanel = gearRoot.querySelector(
      'section.hidden.lg\\:flex.lg\\:col-span-5'
    ) as HTMLElement;
    const stickyClasses = (stickyPanel.getAttribute('class') ?? '').split(/\s+/);
    const hasViewportMinH = stickyClasses.some((c) =>
      /^(?:[a-z]+:)?min-h-(?:screen|dvh|svh|lvh|\[.*(?:vh|dvh|calc\().*\])$/.test(
        c
      )
    );
    expect(hasViewportMinH).toBe(false);
  });
});
