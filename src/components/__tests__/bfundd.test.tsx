// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getWpExchangeStatus } from '../../engine/battleFund';
import {
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { searchAdminSections } from '../../utils/adminSearch';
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

function openNationTab() {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
      .click();
  });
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

describe('TASK BATTLE-FUND-d — Admin Quốc gia: Thưởng trận & đổi WP', () => {
  it('1) battleFund and wpExchange switches default ON on fresh/missing-key config and explicit false persists', () => {
    expect(DEFAULT_NATION_CONFIG.switches.battleFund).toBe(true);
    expect(DEFAULT_NATION_CONFIG.switches.wpExchange).toBe(true);

    // Missing keys in old config -> treated as true, other 8 remain false
    const fromOld = sanitizeNationConfig({ switches: { managers: true } });
    expect(fromOld.switches.managers).toBe(true);
    expect(fromOld.switches.battleFund).toBe(true);
    expect(fromOld.switches.wpExchange).toBe(true);
    expect(fromOld.switches.hr).toBe(false);

    // Explicit false persists as false
    const explicitOff = sanitizeNationConfig({
      switches: { battleFund: false, wpExchange: false },
    });
    expect(explicitOff.switches.battleFund).toBe(false);
    expect(explicitOff.switches.wpExchange).toBe(false);

    openNationTab();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-switches"]'
        )!
        .click();
    });

    const swBf = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-switch-battleFund"]'
    )!;
    const swWp = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-switch-wpExchange"]'
    )!;
    expect(swBf.checked).toBe(true);
    expect(swWp.checked).toBe(true);
    expect(container!.textContent).toContain(
      'Cần bật Kinh tế căn cứ (Admin > Căn cứ > Công tắc)'
    );

    act(() => {
      swBf.click();
    });
    expect(useGameStore.getState().adminConfig.nation?.switches.battleFund).toBe(
      false
    );
  });

  it('2) editing event share range persists (min/max swap when reversed), live examples & search & jump-to-battle-size work', () => {
    const t = (key: TranslationKey, params?: Record<string, string | number>) =>
      translate('vi', key, params);
    expect(searchAdminSections('Thưởng trận', t).map((r) => r.id)).toContain(
      'nation-battle-fund'
    );
    expect(searchAdminSections('Đổi WP', t).map((r) => r.id)).toContain(
      'nation-wp-exchange'
    );
    expect(searchAdminSections('Tổng tỉ lệ trần', t).map((r) => r.id)).toContain(
      'nation-wp-exchange'
    );

    openNationTab();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-battle-fund"]'
        )!
        .click();
    });

    const defendEx = container!.querySelector(
      '[data-testid="admin-nation-bf-live-row-defend"]'
    )?.textContent;
    const eventEx = container!.querySelector(
      '[data-testid="admin-nation-bf-live-row-event"]'
    )?.textContent;
    expect(defendEx).toBe(
      'Phòng thủ 100~100% → căn cứ 3.864 CR + 101 WP, quốc gia 1.656 CR + 43 WP'
    );
    expect(eventEx).toContain('Sự kiện 30~80% → căn cứ 1.159 ~ 3.091 CR');

    const crMinInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-bf-event-crMin"]'
    )!;
    act(() => {
      setReactInputValue(crMinInput, '90');
    });

    expect(
      useGameStore.getState().adminConfig.nation?.battleFund.shareByKind.event
    ).toEqual({
      crMin: 80,
      crMax: 90,
      wpMin: 30,
      wpMax: 80,
    });

    // Jump to battle-size section opens battle tab & focuses battle-size
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-bf-goto-battle-size"]'
        )!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="admin-reward-soft-cap-units"]')
    ).not.toBeNull();
  });

  it('3) cap fields accept 0 and a big number without artificial cap, and reset restores 0', () => {
    openNationTab();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-battle-fund"]'
        )!
        .click();
    });

    const capCrInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-bf-capCrPerBaseMonth"]'
    )!;
    const capWpInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-bf-capWpPerBaseMonth"]'
    )!;

    act(() => {
      setReactInputValue(capCrInput, '50000000');
      setReactInputValue(capWpInput, '250000');
    });
    expect(
      useGameStore.getState().adminConfig.nation?.battleFund.capCrPerBaseMonth
    ).toBe(50000000);
    expect(
      useGameStore.getState().adminConfig.nation?.battleFund.capWpPerBaseMonth
    ).toBe(250000);

    act(() => {
      setReactInputValue(capCrInput, '0');
    });
    expect(
      useGameStore.getState().adminConfig.nation?.battleFund.capCrPerBaseMonth
    ).toBe(0);
    expect(
      container!.querySelector('[data-testid="admin-nation-bf-cap-ex"]')
        ?.textContent
    ).toContain('không giới hạn');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-reset-battle-fund"]'
        )!
        .click();
    });
    expect(
      useGameStore.getState().adminConfig.nation?.battleFund.capWpPerBaseMonth
    ).toBe(0);
  });

  it('4) totalCapRatio edit persists and the cap live example updates accordingly', () => {
    openNationTab();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-wp-exchange"]'
        )!
        .click();
    });

    expect(
      container!.querySelector('[data-testid="admin-nation-wpex-normal-ex"]')
        ?.textContent
    ).toBe(
      'Căn cứ cấp 2 bậc Tiền đồn: 10.000 + 2x100 + 1x500 = 10.700 WP/tháng = 214.000 CR'
    );

    const stateBefore = useGameStore.getState();
    const rawCap = getWpExchangeStatus(stateBefore.pilot, {
      ...stateBefore.adminConfig,
      nation: {
        ...sanitizeNationConfig(stateBefore.adminConfig.nation),
        wpExchange: {
          ...sanitizeNationConfig(stateBefore.adminConfig.nation).wpExchange,
          totalCapRatio: 1,
        },
      },
    }).cap;
    const rawCapStr = rawCap.toLocaleString('vi-VN');

    const ratioExBefore = container!.querySelector(
      '[data-testid="admin-nation-wpex-ratio-ex"]'
    )?.textContent;
    expect(ratioExBefore).toBe(
      `Hạn mức hiện tại của anh: ${rawCapStr} WP x 1.0 = ${rawCapStr} WP`
    );

    const ratioInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-wpex-totalCapRatio"]'
    )!;
    act(() => {
      setReactInputValue(ratioInput, '2.5');
    });

    expect(
      useGameStore.getState().adminConfig.nation?.wpExchange.totalCapRatio
    ).toBe(2.5);
    const scaledCapStr = Math.round(rawCap * 2.5).toLocaleString('vi-VN');
    expect(
      container!.querySelector('[data-testid="admin-nation-wpex-ratio-ex"]')
        ?.textContent
    ).toBe(
      `Hạn mức hiện tại của anh: ${rawCapStr} WP x 2.5 = ${scaledCapStr} WP`
    );
  });
});
