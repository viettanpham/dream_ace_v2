// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function openShopSections(sectionIds: readonly string[]) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-shop"]')!
      .click();
  });
  for (const id of sectionIds) {
    const toggle = container!.querySelector<HTMLButtonElement>(
      `[data-testid="admin-section-toggle-${id}"]`
    );
    if (toggle && toggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        toggle.click();
      });
    }
  }
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: cloneAdmin(baseAdminSnapshot),
    adminPanelOpen: true,
    language: 'vi',
  });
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

describe('TASK ADMIN-DESC-7b — Admin shop hints part 2 & live examples', () => {
  it('1) vi/en key parity and non-empty strings for all 37 hints across 5 shop sections + voucher table live example', () => {
    const prefixes = [
      'admin.hint.crate-shop.',
      'admin.hint.card-shop.',
      'admin.hint.buff-cards.',
      'admin.hint.card-tiers-medals.',
      'admin.hint.vouchers.',
    ];
    const matchesHint = (k: string) => prefixes.some((p) => k.startsWith(p));
    const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
    const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

    expect(viHints.length).toBe(37);
    expect(enHints.sort()).toEqual(viHints.slice().sort());

    for (const k of [...viHints, 'admin.voucher.tableMaxStockEx']) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(viVal?.trim().length, `missing vi: ${k}`).toBeGreaterThan(0);
      expect(enVal?.trim().length, `missing en: ${k}`).toBeGreaterThan(0);
      if (k.startsWith('admin.hint.')) {
        expect(viVal.length, `vi too long: ${k}`).toBeLessThanOrEqual(110);
      }
    }
  });

  it('2) renders one hint testid per section across crate-shop, card-shop, buff-cards, card-tiers-medals, and vouchers', () => {
    openShopSections([
      'crate-shop',
      'card-shop',
      'buff-cards',
      'card-tiers-medals',
      'vouchers',
    ]);

    expect(
      container!.querySelector('[data-testid="admin-hint-crate-shop-wp-chancePct"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-card-shop-enabled"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-buff-cards-battlesPerCard"]')
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-card-tiers-medals-expValues"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-vouchers-createKind"]')
    ).not.toBeNull();
  });

  it('3) live example reflects real current value of voucher table maxStock input', () => {
    openShopSections(['vouchers']);

    const maxStockInput = container!.querySelector<HTMLInputElement>(
      '[data-testid^="admin-voucher-maxStock-"]'
    )!;
    expect(maxStockInput).not.toBeNull();
    const id = maxStockInput
      .getAttribute('data-testid')!
      .replace('admin-voucher-maxStock-', '');

    act(() => {
      setReactInputValue(maxStockInput, '7');
    });

    const ex = container!.querySelector(
      `[data-testid="admin-voucher-maxStock-ex-${id}"]`
    );
    expect(ex?.textContent).toContain('7');
  });
});
