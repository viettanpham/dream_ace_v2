// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ITEM_TEMPLATES } from '../../data/items';
import { generateItemInstance } from '../../engine/equipment';
import { useGameStore } from '../../store/useGameStore';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function createDeterministicRng(seed = 88): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const TPL_WEAPON = ITEM_TEMPLATES.find((t) => t.slot === 'main_weapon')!.id;

function makeItems(count: number) {
  const rng = createDeterministicRng(101);
  return Array.from({ length: count }, (_, idx) => {
    const item = generateItemInstance(
      {
        templateId: TPL_WEAPON,
        tier: 1,
        rarity: 'rare',
        requiredLevel: 1,
        rollQuality: 70,
      },
      rng
    );
    return {
      ...item,
      instanceId: `item_test_${idx}`,
      locked: false,
      favorited: false,
      isStarter: false,
      isNew: false,
      obtainedAt: 1700000000000,
    };
  });
}

describe('TASK POLISH-1 — GEAR-BAG-1a & GEAR-BAG-1b', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.setState({ language: 'vi' });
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

  it('1) capacity bar shows N / CAP with slate (<80%), amber (80-94%), red (>=95% + warning) and title notice tags', () => {
    const renderWithCount = (count: number) => {
      act(() => {
        useGameStore.setState((s) => ({
          ...s,
          adminConfig: { ...s.adminConfig, boxCapacity: 20 },
          pilot: {
            ...s.pilot,
            inventory: makeItems(count),
            activeEnchantBonusPct: 20,
            activeExpBoostBattles: 3,
          },
        }));
        root!.render(createElement(GearView));
      });
    };

    renderWithCount(10); // 50% -> slate
    expect(
      container!.querySelector('[data-testid="gear-box-capacity-text"]')?.textContent
    ).toBe('10 / 20');
    expect(
      container!.querySelector('[data-testid="gear-box-capacity-fill"]')?.getAttribute('data-capacity-tone')
    ).toBe('slate');
    expect(container!.querySelector('[data-testid="gear-box-nearly-full"]')).toBeNull();
    expect(
      container!.querySelector('[data-testid="gear-enchant-bonus-tag"]')?.getAttribute('title')
    ).toContain('Đá cường hóa sẵn sàng');
    expect(
      container!.querySelector('[data-testid="gear-exp-boost-tag"]')?.getAttribute('title')
    ).toContain('Tăng EXP đang bật');

    renderWithCount(16); // 80% -> amber
    expect(
      container!.querySelector('[data-testid="gear-box-capacity-fill"]')?.getAttribute('data-capacity-tone')
    ).toBe('amber');
    expect(container!.querySelector('[data-testid="gear-box-nearly-full"]')).toBeNull();

    renderWithCount(19); // 95% -> red + warning text
    expect(
      container!.querySelector('[data-testid="gear-box-capacity-fill"]')?.getAttribute('data-capacity-tone')
    ).toBe('red');
    expect(
      container!.querySelector('[data-testid="gear-box-nearly-full"]')?.textContent
    ).toBe('Hòm đồ gần đầy');
  });

  it('2) Vật tư / Rương / Thẻ và voucher chips switch rendered lists cleanly and group supplies', () => {
    act(() => {
      useGameStore.getState().adminGiveSupply('sup_hp_t1', 2);
      useGameStore.getState().adminGiveSupply('sup_sp_t1', 1);
      useGameStore.getState().adminGiveSupply('supply_crate', 1);
      useGameStore.setState((s) => ({
        ...s,
        pilot: {
          ...s.pilot,
          consumables: [
            ...(s.pilot.consumables ?? []),
            { id: 'c_stone_test', kind: 'enchant_stone', quantity: 1, bonusPct: 20 },
          ],
          cards: { card_exp_t1: 2 },
        },
      }));
      root!.render(createElement(GearView));
    });

    const suppliesChip = container!.querySelector<HTMLButtonElement>('[data-testid="inv-tab-consumables"]')!;
    const chestsChip = container!.querySelector<HTMLButtonElement>('[data-testid="inv-tab-chests"]')!;
    const cardsChip = container!.querySelector<HTMLButtonElement>('[data-testid="inv-tab-cards"]')!;
    expect(suppliesChip.textContent).toContain('Vật tư');
    expect(chestsChip.textContent).toContain('Rương');
    expect(cardsChip.textContent).toContain('Thẻ và voucher');

    // Click Vật tư -> shows supply groups (Bộ sửa chữa, Pin năng lượng (SP), Khác) & hides Rương
    act(() => {
      suppliesChip.click();
    });
    expect(container!.querySelector('[data-testid="supply-group-hp_kit"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="supply-group-sp_kit"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="supply-group-other"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="use-consumable-supply_crate"]')).toBeNull();

    // Click Rương -> shows crate & hides supplies
    act(() => {
      chestsChip.click();
    });
    expect(container!.querySelector('[data-testid="use-consumable-supply_crate"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="consumable-supply-sup_hp_t1"]')).toBeNull();

    // Click Thẻ và voucher -> hides supplies & crates, shows cards/vouchers panel
    act(() => {
      cardsChip.click();
    });
    expect(container!.querySelector('[data-testid="gear-cards-vouchers-panel"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="use-consumable-supply_crate"]')).toBeNull();
  });

  it('3) CardVoucherPanel in GearView defaults all 4 groups open and persists collapse state to dreamAce.bagGroups.v1', () => {
    act(() => {
      useGameStore.setState((s) => ({
        ...s,
        pilot: {
          ...s.pilot,
          cards: { card_credit_50000: 1 },
          vouchers: { v_credit_10000: 1 },
        },
        inventoryFilterState: { ...s.inventoryFilterState, slot: 'cards' },
      }));
      root!.render(createElement(GearView));
    });

    expect(container!.querySelector('[data-testid="bag-group-body-cards"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-vouchers"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-buffCards"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-medals"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="warehouse-voucher-auto-toggle"]')).not.toBeNull();

    // Collapse cards group -> persists to localStorage
    const toggleCards = container!.querySelector<HTMLButtonElement>(
      '[data-testid="bag-group-toggle-cards"]'
    )!;
    act(() => {
      toggleCards.click();
    });
    expect(container!.querySelector('[data-testid="bag-group-body-cards"]')).toBeNull();
    expect(JSON.parse(window.localStorage.getItem('dreamAce.bagGroups.v1')!)).toEqual({
      cards: true,
      vouchers: false,
      buffCards: false,
      medals: false,
    });

    // Re-mount reads collapsed state
    act(() => {
      root!.unmount();
      root = createRoot(container!);
      root.render(createElement(GearView));
    });
    expect(container!.querySelector('[data-testid="bag-group-body-cards"]')).toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-vouchers"]')).not.toBeNull();
  });

  it('4) collapse-all / expand-all toggles all 4 groups and EXP overflow dialog states missing and lost EXP', () => {
    act(() => {
      useGameStore.setState((s) => ({
        ...s,
        pilot: {
          ...s.pilot,
          cards: { card_exp_10000: 5 },
          gears: {
            ...s.pilot.gears,
            striker: {
              ...s.pilot.gears.striker,
              level: 99,
              exp: 0,
            },
          },
        },
        inventoryFilterState: { ...s.inventoryFilterState, slot: 'cards' },
      }));
      root!.render(createElement(GearView));
    });

    const toggleAllBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="bag-groups-toggle-all"]'
    )!;
    expect(toggleAllBtn.textContent).toContain('Thu tất cả');

    // Click Thu tất cả -> collapses all 4 groups and flips button label
    act(() => {
      toggleAllBtn.click();
    });
    expect(container!.querySelector('[data-testid="bag-group-body-cards"]')).toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-vouchers"]')).toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-buffCards"]')).toBeNull();
    expect(container!.querySelector('[data-testid="bag-group-body-medals"]')).toBeNull();
    expect(toggleAllBtn.textContent).toContain('Mở tất cả');

    // Click Mở tất cả -> expands all 4 groups again
    act(() => {
      toggleAllBtn.click();
    });
    expect(container!.querySelector('[data-testid="bag-group-body-cards"]')).not.toBeNull();
    expect(toggleAllBtn.textContent).toContain('Thu tất cả');

    // Trigger EXP waste confirm dialog -> states missing ("Còn thiếu") & lost ("sẽ mất") EXP
    const useAllExp = container!.querySelector<HTMLButtonElement>(
      '[data-testid="warehouse-card-useall-card_exp_10000"]'
    )!;
    act(() => {
      useAllExp.click();
    });
    const wasteBody = document.querySelector(
      '[data-testid="warehouse-card-waste-confirm-body"]'
    );
    expect(wasteBody?.textContent).toContain('Còn thiếu');
    expect(wasteBody?.textContent).toContain('sẽ mất');
  });
});
