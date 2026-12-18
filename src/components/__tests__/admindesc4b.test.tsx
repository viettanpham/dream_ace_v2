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

function openCampaignSections(sectionIds: readonly string[]) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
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

function assertTranslationKeys(
  hintPrefixes: readonly string[],
  exactKeys: readonly string[],
  expectedHintCount: number
) {
  const matchesHint = (k: string) => hintPrefixes.some((p) => k.startsWith(p));
  const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
  const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

  expect(viHints.length).toBe(expectedHintCount);
  expect(enHints.sort()).toEqual(viHints.slice().sort());

  for (const k of [...viHints, ...exactKeys]) {
    const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
    const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
    expect(typeof viVal).toBe('string');
    expect(typeof enVal).toBe('string');
    expect(viVal.trim().length).toBeGreaterThan(0);
    expect(enVal.trim().length).toBeGreaterThan(0);
    if (k.startsWith('admin.hint.')) {
      expect(viVal.length).toBeLessThanOrEqual(110);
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

describe('TASK ADMIN-DESC-4b — Admin tab Chiến dịch (base-siege & pirates) hints & live examples', () => {
  it('1) campaign-base-siege & campaign-pirates keys exist in vi/en and render AdminFieldHint', () => {
    assertTranslationKeys(
      ['admin.hint.campaign-base-siege.', 'admin.hint.campaign-pirates.'],
      [
        'admin.pirates.maxActiveEx',
        'admin.pirates.spawnChanceEx',
        'admin.pirates.expiryMonthsEx',
        'admin.pirates.rewardMultEx',
        'admin.pirates.sizeWeightEx',
      ],
      24 // 17 base-siege + 7 pirates
    );

    openCampaignSections(['campaign-base-siege', 'campaign-pirates']);

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-campaign-base-siege-"]'
      ).length
    ).toBe(27);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-campaign-pirates-"]'
      ).length
    ).toBe(9);
  });

  it('2) campaign-pirates 7 live examples recompute dynamically from current values', () => {
    openCampaignSections(['campaign-pirates']);

    const maxActiveInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-max-active"]'
    )!;
    const spawnInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-spawn-chance"]'
    )!;
    const expiryInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-expiry-months"]'
    )!;
    const rewardInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-reward-mult"]'
    )!;
    const w4Input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-weight-4"]'
    )!;
    const w6Input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-weight-6"]'
    )!;
    const w8Input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-pirates-weight-8"]'
    )!;

    act(() => {
      setReactInputValue(maxActiveInput, '5');
    });
    act(() => {
      setReactInputValue(spawnInput, '0.4');
    });
    act(() => {
      setReactInputValue(expiryInput, '6');
    });
    act(() => {
      setReactInputValue(rewardInput, '2.5');
    });
    act(() => {
      setReactInputValue(w4Input, '60');
    });
    act(() => {
      setReactInputValue(w6Input, '20');
    });
    act(() => {
      setReactInputValue(w8Input, '20');
    });

    expect(
      container!.querySelector('[data-testid="admin-pirates-max-active-ex"]')
        ?.textContent
    ).toBe('Trên bản đồ có tối đa 5 ổ cướp biển cùng lúc');
    expect(
      container!.querySelector('[data-testid="admin-pirates-spawn-chance-ex"]')
        ?.textContent
    ).toBe('Tỉ lệ 0.4 → khoảng 40% sinh cướp biển mỗi tháng');
    expect(
      container!.querySelector('[data-testid="admin-pirates-expiry-months-ex"]')
        ?.textContent
    ).toBe('Xuất hiện ở Tháng 1 → hết hạn ở Tháng 7');
    expect(
      container!.querySelector('[data-testid="admin-pirates-reward-mult-ex"]')
        ?.textContent
    ).toBe('Trận thường 1.000 CR → thắng cướp biển nhận 2.500 CR');
    expect(
      container!.querySelector('[data-testid="admin-pirates-weight-4-ex"]')
        ?.textContent
    ).toBe('Trọng số 60/100 → tỉ lệ ra trận 4v4 là 60%');
    expect(
      container!.querySelector('[data-testid="admin-pirates-weight-6-ex"]')
        ?.textContent
    ).toBe('Trọng số 20/100 → tỉ lệ ra trận 6v6 là 20%');
    expect(
      container!.querySelector('[data-testid="admin-pirates-weight-8-ex"]')
        ?.textContent
    ).toBe('Trọng số 20/100 → tỉ lệ ra trận 8v8 là 20%');
  });
});
