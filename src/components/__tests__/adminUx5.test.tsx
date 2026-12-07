// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { normalizeVi, searchAdminSections } from '../../utils/adminSearch';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('TASK ADMIN-UX-5 — Admin CP search box & cross-tab jump', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Ux5Tester', 'striker');
    useGameStore.getState().setLanguage('vi');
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

  it('1) normalizeVi & searchAdminSections match khien/gia, enforce all words, and return [] on empty', () => {
    expect(normalizeVi('  Độ   Khiên  Giá  ')).toBe('do khien gia');

    const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
      translate('vi', k, p);

    expect(searchAdminSections('', tVi)).toEqual([]);
    expect(searchAdminSections('   ', tVi)).toEqual([]);

    const khienHits = searchAdminSections('khien', tVi);
    expect(khienHits.some((r) => r.id === 'shield-regen')).toBe(true);

    const giaHits = searchAdminSections('gia', tVi);
    expect(giaHits.some((r) => r.id === 'price-table')).toBe(true);

    const multiOk = searchAdminSections('bang gia', tVi);
    expect(multiOk.some((r) => r.id === 'price-table')).toBe(true);

    expect(searchAdminSections('gia khongtontai999', tVi)).toEqual([]);
  });

  it('2) clicking admin-search-result-price-table switches to tab shop and opens price-table', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-search-input"]'
    )!;
    expect(input).not.toBeNull();

    act(() => {
      setInputValue(input, 'gia');
    });

    const chip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-search-result-price-table"]'
    )!;
    expect(chip).not.toBeNull();

    act(() => {
      chip.click();
    });

    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-price-table"]'
    )!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(input.value).toBe('gia');
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'smooth',
    });
  });

  it('3) Escape clears query and hides search results', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-search-input"]'
    )!;

    act(() => {
      setInputValue(input, 'khien');
    });
    expect(
      container!.querySelector('[data-testid="admin-search-result-shield-regen"]')
    ).not.toBeNull();

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        })
      );
    });

    expect(input.value).toBe('');
    expect(
      container!.querySelectorAll('[data-testid^="admin-search-result-"]')
    ).toHaveLength(0);
    expect(
      container!.querySelector('[data-testid="admin-search-empty"]')
    ).toBeNull();
  });
});
