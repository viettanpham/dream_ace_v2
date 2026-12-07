// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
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
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK NAT-10b — Admin tab "Quốc gia" (part 2)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Nat10bTester', 'striker');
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

  it('1) search finds Hộp thư/Chính sách/Phe địch, live examples match, and risk change persists', () => {
    const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
      translate('vi', k, p);
    expect(
      searchAdminSections('Hộp thư', tVi).some(
        (r) => r.id === 'nation-inbox-auto'
      )
    ).toBe(true);
    expect(
      searchAdminSections('Chính sách', tVi).some(
        (r) => r.id === 'nation-policies'
      )
    ).toBe(true);
    expect(
      searchAdminSections('Phe địch', tVi).some(
        (r) => r.id === 'nation-enemy-faction'
      )
    ).toBe(true);

    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    for (const gid of ['nation-inbox', 'nation-policies', 'nation-enemy']) {
      expect(
        container!.querySelector(`[data-testid="admin-group-${gid}"]`)
      ).not.toBeNull();
    }
    for (const sid of [
      'nation-inbox-auto',
      'nation-inbox-risk',
      'nation-withdraw',
      'nation-policies',
      'nation-council',
      'nation-enemy-faction',
      'nation-enemy-doctrines',
    ]) {
      const toggle = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-section-toggle-${sid}"]`
      );
      expect(toggle).not.toBeNull();
      expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    }

    // Open inbox auto + withdraw + risk + policies to verify live examples & risk toggle
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-inbox-auto"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-withdraw"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-policies"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-inbox-risk"]'
        )!
        .click();
    });

    expect(
      container!.querySelector('[data-testid="admin-nation-inbox-auto-banner"]')
        ?.textContent
    ).toContain('Quỹ 100.000: tự duyệt tới 10.000, luôn giữ 20.000');
    expect(
      container!.querySelector('[data-testid="admin-nation-withdraw-banner"]')
        ?.textContent
    ).toContain('Quỹ 500.000 x 3% = 15.000/tháng, trần 1.000.000');
    expect(
      container!.querySelector('[data-testid="admin-nation-policies-slots-ex"]')
        ?.textContent
    ).toContain('2 = tối đa 2 chính sách chạy cùng lúc');
    expect(
      container!.querySelector('[data-testid="admin-nation-inbox-risk-rule"]')
        ?.textContent
    ).toContain(
      'An toàn/Trung bình: hết hạn thì hội đồng tự quyết · Nguy hiểm: hết hạn thì không làm gì'
    );

    // Change subsidy_over_cap risk from safe -> danger and verify persistence
    const dangerBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-nation-risk-subsidy_over_cap-danger"]'
    )!;
    act(() => {
      dangerBtn.click();
    });

    expect(
      useGameStore.getState().adminConfig.nation?.inbox.riskByAction
        .subsidy_over_cap
    ).toBe('danger');
  });

  it('2) weights not summing to 100 show red note, disable Lưu, and block save', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-enemy-faction"]'
        )!
        .click();
    });

    expect(
      container!.querySelector(
        '[data-testid="admin-nation-enemy-weights-live-ex"]'
      )?.textContent
    ).toContain(
      'Yên ổn 70 x 60% + chiến sự 40 x 30% + quỹ 80 x 10% = 62 ≥ 50: tái đắc cử'
    );

    const calmInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-enemy-weight-calm"]'
    )!;
    const warInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-enemy-weight-war"]'
    )!;
    const saveBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-nation-enemy-save"]'
    )!;

    // Make sum = 80 + 30 + 10 = 120 (!= 100)
    act(() => {
      setInputValue(calmInput, '80');
    });

    const errNote = container!.querySelector<HTMLElement>(
      '[data-testid="admin-nation-enemy-weights-error"]'
    );
    expect(errNote).not.toBeNull();
    expect(errNote?.textContent).toContain('120%');
    expect(saveBtn.disabled).toBe(true);
    expect(
      useGameStore.getState().adminConfig.nation?.enemy.weights ??
        DEFAULT_NATION_CONFIG.enemy.weights
    ).toEqual(DEFAULT_NATION_CONFIG.enemy.weights);

    // Adjust war to 10 so sum = 80 + 10 + 10 = 100 -> Lưu enabled & saves
    act(() => {
      setInputValue(warInput, '10');
    });
    expect(saveBtn.disabled).toBe(false);

    act(() => {
      saveBtn.click();
    });

    expect(useGameStore.getState().adminConfig.nation?.enemy.weights).toEqual({
      calm: 80,
      war: 10,
      fund: 10,
    });
  });

  it('3) adding a name to enemy namePool persists and enforces at least 1 name', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-enemy-faction"]'
        )!
        .click();
    });

    const nameInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-enemy-name-input"]'
    )!;
    const addBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-nation-enemy-name-add"]'
    )!;

    act(() => {
      setInputValue(nameInput, 'Đế quốc Obsidian');
    });
    act(() => {
      addBtn.click();
    });

    expect(
      useGameStore.getState().adminConfig.nation?.enemy.namePool
    ).toContain('Đế quốc Obsidian');

    // Removing down to 1 name disables the last remove button
    while (
      (useGameStore.getState().adminConfig.nation?.enemy.namePool.length ?? 0) >
      1
    ) {
      const delBtn = container!.querySelector<HTMLButtonElement>(
        '[data-testid="admin-nation-enemy-name-del-0"]'
      )!;
      act(() => {
        delBtn.click();
      });
    }

    expect(
      useGameStore.getState().adminConfig.nation?.enemy.namePool.length
    ).toBe(1);
    const lastDel = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-nation-enemy-name-del-0"]'
    )!;
    expect(lastDel.disabled).toBe(true);
  });
});
