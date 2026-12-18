// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUFF_CARD_LIST } from '../../data/buffCards';
import { MEDAL_IDS } from '../../engine/medals';
import { useGameStore } from '../../store/useGameStore';
import { GearView } from '../GearView';
import { CardVoucherPanel } from '../warehouse/CardVoucherPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function seedFullBagState() {
  const firstBuffId = BUFF_CARD_LIST[0].id;
  const firstMedalId = MEDAL_IDS[0];
  useGameStore.setState((s) => ({
    ...s,
    pilot: {
      ...s.pilot,
      cards: { card_exp_10000: 2, card_credit_50000: 1 },
      vouchers: { v_credit_10000: 3 },
      buffCards: { [firstBuffId]: 2 },
      medals: { [firstMedalId]: 2 },
    },
    inventoryFilterState: { ...s.inventoryFilterState, slot: 'cards' },
  }));
  return { firstBuffId, firstMedalId };
}

describe('TASK GEARBAG-UI-1 — CardVoucherPanel single-column & two-line layout', () => {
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

  it('(a) no name or description element in CardVoucherPanel has the truncate class', () => {
    act(() => {
      seedFullBagState();
      root!.render(createElement(CardVoucherPanel));
    });

    const truncated = container!.querySelectorAll('.truncate');
    expect(truncated.length).toBe(0);

    const cardRow = container!.querySelector('[data-testid="warehouse-card-row-card_exp_10000"]');
    expect(cardRow).not.toBeNull();
    expect(cardRow!.innerHTML).not.toContain('truncate');

    const voucherRow = container!.querySelector('[data-testid="warehouse-voucher-row-v_credit_10000"]');
    expect(voucherRow).not.toBeNull();
    expect(voucherRow!.innerHTML).not.toContain('truncate');
  });

  it('(b) action buttons container of every item row uses flex-wrap', () => {
    let ids = { firstBuffId: '', firstMedalId: '' };
    act(() => {
      ids = seedFullBagState();
      root!.render(createElement(CardVoucherPanel));
    });

    const cardActions = container!.querySelector(
      '[data-testid="warehouse-card-actions-card_exp_10000"]'
    );
    const buffActions = container!.querySelector(
      `[data-testid="warehouse-buff-actions-${ids.firstBuffId}"]`
    );
    const medalActions = container!.querySelector(
      `[data-testid="warehouse-medal-actions-${ids.firstMedalId}"]`
    );

    expect(cardActions?.className).toContain('flex-wrap');
    expect(buffActions?.className).toContain('flex-wrap');
    expect(medalActions?.className).toContain('flex-wrap');
  });

  it('(c) outer container is a single column without grid-cols-2 / lg:grid-cols-2 and GearView parent allows min-w-0', () => {
    act(() => {
      seedFullBagState();
      root!.render(createElement(GearView));
    });

    const panelHost = container!.querySelector('[data-testid="gear-cards-vouchers-panel"]');
    expect(panelHost?.className).toContain('min-w-0');
    expect(panelHost?.className).toContain('w-full');

    const cardSection = container!.querySelector('[data-testid="warehouse-card-section"]');
    const outer = cardSection?.parentElement;
    expect(outer).not.toBeNull();
    expect(outer!.className).toContain('flex-col');
    expect(outer!.className).not.toContain('grid-cols-2');
    expect(outer!.className).not.toContain('lg:grid-cols-2');

    // Empty-section slim header reuses empty key inline
    act(() => {
      useGameStore.setState((s) => ({
        ...s,
        pilot: { ...s.pilot, cards: {} },
      }));
    });
    expect(container!.querySelector('[data-testid="warehouse-card-empty"]')).not.toBeNull();
  });
});
