// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NationSwitchesBlock } from '../admin/NationAdminBlocks';
import { NationIntelMerchantAdminBlock } from '../admin/NationIntelMerchantAdminBlock';
import {
  DEFAULT_INTEL_MERCHANT_CONFIG,
  DEFAULT_NATION_CONFIG,
  cloneNationConfig,
} from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function mount(element: ReturnType<typeof createElement>) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(element);
  });
  return container;
}

function setInputValue(input: HTMLInputElement, value: string) {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  act(() => {
    nativeSetter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('FOE-3c: Admin Intel Merchant section & switch', () => {
  beforeEach(() => {
    const freshNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    useGameStore.setState((s) => ({
      ...s,
      language: 'vi',
      adminConfig: {
        ...s.adminConfig,
        nation: freshNation,
      },
    }));
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('(1) lists intelMerchant switch and writes nation.switches.intelMerchant', () => {
    const el = mount(createElement(NationSwitchesBlock));

    const checkbox = el.querySelector(
      '[data-testid="admin-nation-switch-intelMerchant"]'
    ) as HTMLInputElement | null;
    expect(checkbox).not.toBeNull();
    expect(checkbox!.checked).toBe(true);

    const hint = el.querySelector(
      '[data-testid="admin-hint-nation-switches-intelMerchant"]'
    );
    expect(hint?.textContent).toContain('Tắt = không có thương nhân');

    act(() => {
      checkbox!.click();
    });
    expect(
      useGameStore.getState().adminConfig.nation?.switches.intelMerchant
    ).toBe(false);

    act(() => {
      checkbox!.click();
    });
    expect(
      useGameStore.getState().adminConfig.nation?.switches.intelMerchant
    ).toBe(true);
  });

  it('(2) editing basePriceCr updates live price rows for L2, L3, and Leader', () => {
    const el = mount(createElement(NationIntelMerchantAdminBlock));

    const l2 = () =>
      el.querySelector('[data-testid="admin-intel-merchant-price-l2"]')
        ?.textContent;
    const l3 = () =>
      el.querySelector('[data-testid="admin-intel-merchant-price-l3"]')
        ?.textContent;
    const leader = () =>
      el.querySelector('[data-testid="admin-intel-merchant-price-leader"]')
        ?.textContent;

    expect(l2()).toBe('Tin cấp 2: 100.000 CR + 1.000 WP');
    expect(l3()).toBe('Tin cấp 3: 200.000 CR + 2.000 WP');
    expect(leader()).toBe('Tin Chấp chính: 300.000 CR + 3.000 WP');

    const basePriceInput = el.querySelector(
      '[data-testid="admin-intel-merchant-basePriceCr"]'
    ) as HTMLInputElement;
    setInputValue(basePriceInput, '250000');

    expect(
      useGameStore.getState().adminConfig.nation?.intelMerchant?.basePriceCr
    ).toBe(250000);
    expect(l2()).toBe('Tin cấp 2: 250.000 CR + 1.000 WP');
    expect(l3()).toBe('Tin cấp 3: 500.000 CR + 2.000 WP');
    expect(leader()).toBe('Tin Chấp chính: 750.000 CR + 3.000 WP');
  });

  it('(3) keeps typed weights 70/40/5 in UI with warning while engine repair stays intact', () => {
    const el = mount(createElement(NationIntelMerchantAdminBlock));

    const wL2 = el.querySelector(
      '[data-testid="admin-intel-merchant-weight-l2"]'
    ) as HTMLInputElement;
    const wL3 = el.querySelector(
      '[data-testid="admin-intel-merchant-weight-l3"]'
    ) as HTMLInputElement;
    const wLeader = el.querySelector(
      '[data-testid="admin-intel-merchant-weight-leader"]'
    ) as HTMLInputElement;

    expect(wL2.value).toBe(String(DEFAULT_INTEL_MERCHANT_CONFIG.weights.l2));
    expect(wL3.value).toBe(String(DEFAULT_INTEL_MERCHANT_CONFIG.weights.l3));
    expect(wLeader.value).toBe(
      String(DEFAULT_INTEL_MERCHANT_CONFIG.weights.leader)
    );

    setInputValue(wL2, '70');
    setInputValue(wL3, '40');
    setInputValue(wLeader, '5');

    // Typed values remain in UI inputs
    expect(wL2.value).toBe('70');
    expect(wL3.value).toBe('40');
    expect(wLeader.value).toBe('5');

    // Sum line warns with amber styling
    const sumLine = el.querySelector(
      '[data-testid="admin-intel-merchant-weights-sum"]'
    ) as HTMLElement;
    expect(sumLine.getAttribute('data-warning')).toBe('true');
    expect(sumLine.textContent).toContain('115');
    expect(sumLine.className).toContain('amber');

    // Engine sanitizeNationConfig still repairs stored weights to sum 100
    const storedWeights =
      useGameStore.getState().adminConfig.nation?.intelMerchant?.weights;
    expect(storedWeights).toBeDefined();
    expect(
      (storedWeights?.l2 ?? 0) +
        (storedWeights?.l3 ?? 0) +
        (storedWeights?.leader ?? 0)
    ).toBe(100);
  });
});
