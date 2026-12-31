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
    const gearScroller = gearRoot.children[1] as HTMLElement;
    expect(gearScroller).not.toBeNull();
    expect(hasToken(gearScroller, 'overflow-y-auto')).toBe(true);
    expect(hasToken(gearScroller, 'min-h-0')).toBe(true);

    // No element inside GearView keeps the unprefixed max-h-[calc(100dvh-2rem)]
    const allEls = Array.from(gearRoot.querySelectorAll('*'));
    expect(
      allEls.some((el) => hasToken(el, 'max-h-[calc(100dvh-2rem)]'))
    ).toBe(false);

    // Right column lg:col-span-5 is removed in GEAR-UI-2a; layout is single full-width column
    expect(gearRoot.querySelector('section.hidden.lg\\:flex.lg\\:col-span-5')).toBeNull();
    expect(gearScroller.lastElementChild?.className).toContain('flex-col');
    expect(gearScroller.querySelector(':scope > div.lg\\:hidden')).toBeNull();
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

    // GEAR-UI-2a: right-column sticky panel is removed (detail opens in bottom-docked dialog)
    expect(
      gearRoot.querySelector('section.hidden.lg\\:flex.lg\\:col-span-5')
    ).toBeNull();
  });
});
