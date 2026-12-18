// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { ItemInstance } from '../../types/game';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function makeWeapon(
  instanceId: string,
  rolledBaseStats: ItemInstance['rolledBaseStats'],
  affixes: ItemInstance['affixes'] = []
): ItemInstance {
  return {
    instanceId,
    templateId: 'tpl_mw_pulse',
    slot: 'main_weapon',
    tier: 2,
    requiredLevel: 1,
    classRestriction: null,
    rarity: 'rare',
    rolledBaseStats,
    affixes,
    suffixId: null,
    rollQuality: 82,
    price: 240,
    enchantLevel: 0,
    locked: false,
    favorited: false,
    isStarter: false,
    isNew: false,
    obtainedAt: 1700000000000,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('PilotUx1', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('PilotUx1', 'striker');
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

describe('TASK GEAR-UX-1 — Single bottom item compare UI', () => {
  it('(b) rendered Chênh cells contain words hơn / thua / mất nếu thay / mới có and no nested scroll', () => {
    const equippedWpn = makeWeapon('inst_eq_ux1', { attack: 10, defense: 5, fuel: 8 });
    const viewedWpn = makeWeapon('inst_vw_ux1', { attack: 15, defense: 2 }, [
      { stat: 'spirit', value: 7, suffixId: 'spr' },
    ]);
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, equippedWpn, viewedWpn],
        gears: {
          ...pilot.gears,
          striker: {
            ...pilot.gears.striker,
            equipped: {
              ...pilot.gears.striker.equipped,
              main_weapon: equippedWpn.instanceId,
            },
          },
        },
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    const card = container!.querySelector(
      '[data-testid="inv-card-inst_vw_ux1"]'
    ) as HTMLButtonElement;
    act(() => {
      card.click();
    });

    const statsBar = container!.querySelector(
      '[data-testid="gear-stats-bar"]'
    ) as HTMLElement;
    expect(statsBar).not.toBeNull();
    expect(statsBar.className).toContain('flex');
    expect(statsBar.querySelector('.overflow-x-auto, .overflow-y-auto')).toBeNull();

    const eqCard = statsBar.querySelector('[data-testid="gear-compare-card-equipped"]')!;
    const vwCard = statsBar.querySelector('[data-testid="gear-compare-card-viewed"]')!;
    expect(eqCard.textContent).toContain('Đang lắp:');
    expect(eqCard.textContent).toContain('Chất lượng 82%');
    expect(eqCard.textContent).toContain('Lực chiến:');
    expect(eqCard.textContent).toContain('Giá shop tham khảo:');
    expect(vwCard.textContent).toContain('Đang xem:');
    expect(vwCard.textContent).toContain('Chất lượng 82%');

    const table = statsBar.querySelector('[data-testid="gear-compare-table"]')!;
    expect(table.querySelector('thead')?.textContent).toContain('Chỉ số');
    expect(table.querySelector('thead')?.textContent).toContain('Đang lắp');
    expect(table.querySelector('thead')?.textContent).toContain('Đang xem');
    expect(table.querySelector('thead')?.textContent).toContain('Chênh');

    expect(
      table.querySelector('[data-testid="gear-compare-diff-attack"]')?.textContent
    ).toContain('▲ +5 · hơn');
    expect(
      table.querySelector('[data-testid="gear-compare-diff-defense"]')?.textContent
    ).toContain('▼ −3 · thua');
    expect(
      table.querySelector('[data-testid="gear-compare-diff-fuel"]')?.textContent
    ).toContain('○ mất nếu thay');
    expect(
      table.querySelector('[data-testid="gear-compare-row-fuel"] .line-through')?.textContent
    ).toBe('8');
    expect(
      table.querySelector('[data-testid="gear-compare-diff-spirit"]')?.textContent
    ).toContain('● mới có');
  });

  it('(c) right detail panel no longer contains the comparison heading', () => {
    const viewedWpn = makeWeapon('inst_right_ux1', { attack: 20 });
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, viewedWpn],
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    const card = container!.querySelector(
      '[data-testid="inv-card-inst_right_ux1"]'
    ) as HTMLButtonElement;
    act(() => {
      card.click();
    });

    const rightPanel = container!.querySelector(
      'section.hidden.lg\\:flex.lg\\:col-span-5'
    ) as HTMLElement;
    expect(rightPanel).not.toBeNull();
    expect(rightPanel.textContent).not.toContain(
      'So sánh chỉ số (+/- so với đồ đang lắp)'
    );
    expect(rightPanel.textContent).toContain('Trang bị cho');
  });

  it('(d) empty equipped slot shows "Ô đang trống" and all viewed stats as mới có', () => {
    const viewedWpn = makeWeapon('inst_empty_slot_ux1', { attack: 12, shield: 9 });
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, viewedWpn],
        gears: {
          ...pilot.gears,
          striker: {
            ...pilot.gears.striker,
            equipped: {
              ...pilot.gears.striker.equipped,
              main_weapon: null,
            },
          },
        },
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    const card = container!.querySelector(
      '[data-testid="inv-card-inst_empty_slot_ux1"]'
    ) as HTMLButtonElement;
    act(() => {
      card.click();
    });

    const eqCard = container!.querySelector(
      '[data-testid="gear-compare-card-equipped"]'
    ) as HTMLElement;
    expect(eqCard.textContent).toContain('Ô đang trống');
    expect(
      container!.querySelector('[data-testid="gear-compare-diff-attack"]')
        ?.textContent
    ).toContain('● mới có');
    expect(
      container!.querySelector('[data-testid="gear-compare-diff-shield"]')
        ?.textContent
    ).toContain('● mới có');
  });
});
