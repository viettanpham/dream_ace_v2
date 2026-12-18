// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import adminTheme from '../../data/adminTheme.json';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';
import { ADMIN_SECTION_META, ADMIN_TAB_META } from '../admin/adminSectionMeta';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK NAT-10a — Admin tab "Quốc gia" (switches, HR & seats, manager effects)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('NationTester', 'striker');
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

  it('1) tab "Quốc gia" exists with 2 groups, theme color #818cf8, and Admin search finds "Quốc gia" and "Trưởng căn cứ"', () => {
    expect(adminTheme.tabs.nation).toBe('#818cf8');
    expect(ADMIN_TAB_META.nation.color).toBe('#818cf8');
    expect(ADMIN_SECTION_META['nation-switches'].tab).toBe('nation');
    expect(ADMIN_SECTION_META['nation-hr'].tab).toBe('nation');
    expect(ADMIN_SECTION_META['nation-manager-effects'].tab).toBe('nation');

    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const nationTabBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-tab-nation"]'
    )!;
    const baselifeTabBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-tab-baselife"]'
    )!;
    expect(nationTabBtn).not.toBeNull();
    expect(nationTabBtn.textContent).toContain('Quốc gia');
    expect(
      baselifeTabBtn.compareDocumentPosition(nationTabBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Search finds "Quốc gia" and "Trưởng căn cứ"
    const searchInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-search-input"]'
    )!;
    act(() => {
      setInputValue(searchInput, 'Quốc gia');
    });
    expect(container!.textContent).toContain('Công tắc Quốc gia');

    act(() => {
      setInputValue(searchInput, 'Trưởng căn cứ');
    });
    expect(container!.textContent).toContain('Hiệu lực trưởng căn cứ');

    act(() => {
      setInputValue(searchInput, '');
      nationTabBtn.click();
    });

    const groups = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid^="admin-group-"]:not([data-testid^="admin-group-count-"])'
      )
    );
    expect(groups.map((g) => g.getAttribute('data-testid'))).toEqual([
      'admin-group-nation-switches',
      'admin-group-nation-managers',
    ]);
    expect(groups[0].textContent).toContain('Công tắc');
    expect(groups[1].textContent).toContain('Trưởng căn cứ & nhân sự');
  });

  it('2) toggling a switch writes adminConfig.nation.switches and Reset restores defaults', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    const switchesToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-nation-switches"]'
    )!;
    expect(switchesToggle.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      switchesToggle.click();
    });

    const mgrSwitch = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-switch-managers"]'
    )!;
    const hrSwitch = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-switch-hr"]'
    )!;
    expect(mgrSwitch.checked).toBe(false);
    expect(hrSwitch.checked).toBe(false);

    act(() => {
      mgrSwitch.click();
      hrSwitch.click();
    });

    expect(useGameStore.getState().adminConfig.nation?.switches.managers).toBe(
      true
    );
    expect(useGameStore.getState().adminConfig.nation?.switches.hr).toBe(true);

    // Reset switches section
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-reset-switches"]'
        )!
        .click();
    });

    expect(useGameStore.getState().adminConfig.nation?.switches).toEqual(
      DEFAULT_NATION_CONFIG.switches
    );
  });

  it('3) editing M06 incomePct persists to adminConfig.nation.managerEffects and HR examples match plain Vietnamese', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    // Open Ghế & nhân sự and check plain Vietnamese live examples
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-hr"]'
        )!
        .click();
    });

    const hrBlock = container!.querySelector<HTMLElement>(
      '[data-testid="admin-nation-hr-block"]'
    )!;
    expect(hrBlock.textContent).toContain('Thủ đô 3 ghế, căn cứ khác 1 ghế');
    expect(hrBlock.textContent).toContain(
      'Dự bị nhận 50%: Gideon 1.500 → 750 CR/tháng'
    );
    expect(hrBlock.textContent).toContain('Điều chuyển mất 3 ngày thế giới');

    // Open Hiệu lực trưởng căn cứ
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-manager-effects"]'
        )!
        .click();
    });

    const effBlock = container!.querySelector<HTMLElement>(
      '[data-testid="admin-nation-manager-effects-block"]'
    )!;
    expect(effBlock.textContent).toContain(
      'Trưởng căn cứ phe địch dùng hiệu lực của người tương ứng (E01 = M01)'
    );
    expect(effBlock.textContent).toContain('chờ PHẦN 2');
    expect(
      container!.querySelectorAll('[data-testid^="admin-nation-manager-card-"]')
        .length
    ).toBe(20);

    // Edit M06 row 0 (incomePct) from 10 to 25
    const m06Key = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-nation-mgr-eff-key-M06-0"]'
    )!;
    const m06Val = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-mgr-eff-val-M06-0"]'
    )!;
    expect(m06Key.value).toBe('incomePct');
    expect(m06Val.value).toBe('10');

    act(() => {
      setInputValue(m06Val, '25');
    });

    const savedRows =
      useGameStore.getState().adminConfig.nation?.managerEffects?.M06;
    expect(savedRows?.[0]).toEqual({ key: 'incomePct', value: 25 });

    // Reset manager effects section restores M06 back to 10
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-reset-managerEffects"]'
        )!
        .click();
    });
    expect(
      useGameStore.getState().adminConfig.nation?.managerEffects?.M06?.[0]
    ).toEqual({ key: 'incomePct', value: 10 });
  });
});
