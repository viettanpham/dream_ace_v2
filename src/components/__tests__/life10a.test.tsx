// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { searchAdminSections } from '../../utils/adminSearch';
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

describe('TASK LIFE-10a — Admin tab Căn cứ (part 1)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Life10aTester', 'striker');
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

  it('1) baselife tab exists after campaign with 4 groups, 5 collapsed sections, and search finds An ninh / Dân cư', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const tabBtns = [...container!.querySelectorAll<HTMLButtonElement>('[data-testid^="admin-tab-"]')];
    const tabIds = tabBtns.map((b) => b.dataset.testid?.replace('admin-tab-', ''));
    const campaignIdx = tabIds.indexOf('campaign');
    const baselifeIdx = tabIds.indexOf('baselife');
    expect(campaignIdx).toBeGreaterThanOrEqual(0);
    expect(baselifeIdx).toBe(campaignIdx + 1);

    const baselifeTab = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-tab-baselife"]'
    )!;
    expect(baselifeTab.textContent).toContain('Căn cứ');

    act(() => {
      baselifeTab.click();
    });

    const groupEls = [
      ...container!.querySelectorAll<HTMLElement>('[data-testid^="admin-group-"]'),
    ].filter((el) => !el.dataset.testid?.startsWith('admin-group-count-'));
    expect(groupEls.map((el) => el.dataset.testid)).toEqual([
      'admin-group-baselife-switches',
      'admin-group-baselife-tiers',
      'admin-group-baselife-population',
      'admin-group-baselife-security',
    ]);
    expect(
      container!.querySelector('[data-testid="admin-group-count-baselife-security"]')
        ?.textContent
    ).toContain('2');

    const sectionIds = [
      'baselife-switches',
      'baselife-tiers',
      'baselife-population',
      'baselife-security',
      'baselife-clashes',
    ];
    for (const sid of sectionIds) {
      const toggle = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-section-toggle-${sid}"]`
      )!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
    }

    const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
      translate('vi', k, p);
    expect(
      searchAdminSections('An ninh', tVi).some((r) => r.id === 'baselife-security')
    ).toBe(true);
    expect(
      searchAdminSections('Dân cư', tVi).some((r) => r.id === 'baselife-population')
    ).toBe(true);
  });

  it('2) toggling a switch writes baseLife.switches and reset restores default', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-baselife"]')!
        .click();
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-baselife-switches"]'
        )!
        .click();
    });

    const lifeCheckbox = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-switch-life"]'
    )!;
    expect(lifeCheckbox.checked).toBe(false);

    act(() => {
      lifeCheckbox.click();
    });

    expect(useGameStore.getState().adminConfig.baseLife?.switches.life).toBe(true);
    expect(
      useGameStore.getState().adminConfig.baseLife?.switches.security
    ).toBe(false);

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-baselife-reset-switches"]'
        )!
        .click();
    });

    expect(useGameStore.getState().adminConfig.baseLife?.switches.life).toBe(
      false
    );
  });

  it('3) editing band 3 min re-sorts bands ascending and keeps all 8 rows', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-baselife"]')!
        .click();
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-baselife-security"]'
        )!
        .click();
    });

    const bandRowsBefore = container!.querySelectorAll(
      '[data-testid^="admin-baselife-band-row-"]'
    );
    expect(bandRowsBefore.length).toBe(8);
    expect(bandRowsBefore[2].getAttribute('data-band-key')).toBe('binh_thuong');

    const band3MinInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-band-binh_thuong-min"]'
    )!;
    expect(band3MinInput.value).toBe('25');

    act(() => {
      setInputValue(band3MinInput, '85');
    });

    const bandsAfter =
      useGameStore.getState().adminConfig.baseLife?.security.bands ?? [];
    expect(bandsAfter).toHaveLength(8);
    expect(bandsAfter.map((b) => b.min)).toEqual([0, 10, 40, 55, 70, 80, 85, 90]);
    expect(bandsAfter[6].key).toBe('binh_thuong');

    const bandRowsAfter = container!.querySelectorAll(
      '[data-testid^="admin-baselife-band-row-"]'
    );
    expect(bandRowsAfter.length).toBe(8);
    expect(bandRowsAfter[6].getAttribute('data-band-key')).toBe('binh_thuong');
  });
});
