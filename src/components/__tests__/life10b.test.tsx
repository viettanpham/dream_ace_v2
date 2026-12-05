// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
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

describe('TASK LIFE-10b — Admin tab Căn cứ (part 2)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Life10bTester', 'striker');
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

  it('1) renders new groups, Admin search finds Chi viện/Công trình/Đặc điểm, and split != 100 blocks save', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
      translate('vi', k, p);
    expect(searchAdminSections('Chi viện', tVi).some((r) => r.id === 'baselife-chivien')).toBe(
      true
    );
    expect(
      searchAdminSections('Công trình', tVi).some((r) => r.id === 'baselife-buildings')
    ).toBe(true);
    expect(
      searchAdminSections('Đặc điểm', tVi).some((r) => r.id === 'baselife-traits')
    ).toBe(true);

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-baselife"]')!
        .click();
    });

    for (const gid of ['baselife-garrison', 'baselife-economy', 'baselife-buildings']) {
      expect(
        container!.querySelector(`[data-testid="admin-group-${gid}"]`)
      ).not.toBeNull();
    }
    for (const sid of [
      'baselife-garrison',
      'baselife-chivien',
      'baselife-supply',
      'baselife-economy',
      'baselife-buildings',
      'baselife-traits',
    ]) {
      const toggle = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-section-toggle-${sid}"]`
      );
      expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    }

    // Open Chia thu nhập
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-section-toggle-baselife-economy"]')!
        .click();
    });

    const baseInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-economy-splitBasePct"]'
    )!;
    const nationInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-economy-splitNationPct"]'
    )!;
    const saveBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-baselife-economy-save"]'
    )!;
    expect(saveBtn.disabled).toBe(false);

    // Change base share 70 -> 80 (sum = 110 != 100)
    act(() => {
      setInputValue(baseInput, '80');
    });
    const errorEl = container!.querySelector(
      '[data-testid="admin-baselife-economy-sum-error"]'
    );
    expect(errorEl).not.toBeNull();
    expect(errorEl?.textContent).toContain('110%');
    expect(saveBtn.disabled).toBe(true);
    expect(useGameStore.getState().adminConfig.baseLife?.economy.splitBasePct).toBe(70);

    // Adjust nation 25 -> 15 (sum = 80 + 15 + 5 = 100) and save
    act(() => {
      setInputValue(nationInput, '15');
    });
    expect(
      container!.querySelector('[data-testid="admin-baselife-economy-sum-error"]')
    ).toBeNull();
    expect(saveBtn.disabled).toBe(false);

    act(() => {
      saveBtn.click();
    });
    expect(useGameStore.getState().adminConfig.baseLife?.economy).toMatchObject({
      splitBasePct: 80,
      splitNationPct: 15,
      splitCommanderPct: 5,
    });
  });

  it('2) build-time live example text updates dynamically with config and resets cleanly', () => {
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
          '[data-testid="admin-section-toggle-baselife-buildings"]'
        )!
        .click();
    });

    const liveExample = container!.querySelector(
      '[data-testid="admin-baselife-buildings-live-example"]'
    )!;
    expect(liveExample.textContent).toBe(
      'Theo cấu hình: 2 công trình đầu chỉ mất 15 ngày (50% của 30), từ công trình thứ 3 mất 30 ngày'
    );

    const daysInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-buildings-baseBuildDays"]'
    )!;
    const firstNInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-buildings-discountFirstN"]'
    )!;
    const discountInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-buildings-discountPct"]'
    )!;

    act(() => {
      setInputValue(daysInput, '40');
      setInputValue(firstNInput, '3');
      setInputValue(discountInput, '25');
    });

    expect(liveExample.textContent).toBe(
      'Theo cấu hình: 3 công trình đầu chỉ mất 30 ngày (75% của 40), từ công trình thứ 4 mất 40 ngày'
    );

    // Reset restores default example
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-baselife-reset-buildings"]')!
        .click();
    });
    expect(liveExample.textContent).toBe(
      'Theo cấu hình: 2 công trình đầu chỉ mất 15 ngày (50% của 30), từ công trình thứ 3 mất 30 ngày'
    );
  });

  it('3) shows 20 traits with muted note and adding a trait row persists after sanitizeBaseLifeConfig', () => {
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
          '[data-testid="admin-section-toggle-baselife-traits"]'
        )!
        .click();
    });

    expect(
      container!.querySelector('[data-testid="admin-baselife-traits-old-note"]')
        ?.textContent
    ).toBe('Đặc điểm đã tung cho căn cứ cũ giữ nguyên; bảng mới áp cho bản đồ mới');

    const initialRows = container!.querySelectorAll(
      '[data-testid^="admin-baselife-trait-row-"]'
    );
    expect(initialRows).toHaveLength(20);

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-baselife-trait-add"]')!
        .click();
    });

    const updatedRows = container!.querySelectorAll(
      '[data-testid^="admin-baselife-trait-row-"]'
    );
    expect(updatedRows).toHaveLength(21);

    const sanitized = sanitizeBaseLifeConfig(
      useGameStore.getState().adminConfig.baseLife
    );
    expect(sanitized.traits.table).toHaveLength(21);
    expect(sanitized.traits.table[20].id).toBe('custom_trait_21');
    expect(sanitized.traits.table[20].effects.incomePct).toBe(5);
  });
});
