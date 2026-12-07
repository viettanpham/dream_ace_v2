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

function setReactSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value'
  )?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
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

describe('TASK ADMIN-DESC-4a — Admin tab Chiến dịch hints & live examples', () => {
  it('1) ITEM 1 & 2: campaign-world-clock, campaign-month, events keys + AdminFieldHint + live example', () => {
    assertTranslationKeys(
      ['admin.hint.campaign-world-clock.', 'admin.hint.events.'],
      ['admin.campaignMonthEx'],
      27 // 6 world-clock + 21 events
    );

    openCampaignSections(['campaign-world-clock', 'campaign-month', 'events']);

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-campaign-world-clock-"]'
      ).length
    ).toBe(6);

    const monthInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-campaign-month-input"]'
    )!;
    act(() => {
      setReactInputValue(monthInput, '12');
    });
    expect(
      container!.querySelector('[data-testid="admin-campaign-month-ex"]')
        ?.textContent
    ).toBe('Nhập 12 và bấm Đặt tháng → chiến dịch chuyển sang Tháng 12');

    expect(
      container!.querySelector('[data-testid="admin-hint-events-actions"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-events-listToggle"]')
    ).not.toBeNull();

    const createBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-event-create-btn"]'
    )!;
    act(() => {
      createBtn.click();
    });

    for (const slug of [
      'id',
      'priority',
      'nameVi',
      'nameEn',
      'descVi',
      'descEn',
      'icon',
      'enabled',
      'modTarget-0',
      'modPercent-0',
      'modSide-0',
      'durationKind',
      'combatsN',
      'combatsDeadline',
    ]) {
      expect(
        container!.querySelector(`[data-testid="admin-hint-events-${slug}"]`),
        `missing events hint: ${slug}`
      ).not.toBeNull();
    }

    const durSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-event-form-duration-kind"]'
    )!;
    act(() => {
      setReactSelectValue(durSelect, 'window');
    });
    expect(
      container!.querySelector('[data-testid="admin-hint-events-windowStart"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-events-windowEnd"]')
    ).not.toBeNull();

    act(() => {
      setReactSelectValue(durSelect, 'weekly');
    });
    expect(
      container!.querySelector('[data-testid="admin-hint-events-weeklyDays"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-events-weeklyStart"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-events-weeklyLength"]')
    ).not.toBeNull();
  });

  it('2) ITEM 3: threat keys + AdminFieldHint + dynamic tier live examples', () => {
    assertTranslationKeys(
      ['admin.hint.threat.'],
      ['admin.threat.tierMinBasesEx', 'admin.threat.tierGearPlusEx'],
      9
    );

    openCampaignSections(['threat']);

    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-threat-"]').length
    ).toBe(9);

    const minInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-tier-min-0"]'
    )!;
    act(() => {
      setReactInputValue(minInput, '2');
    });

    const gearInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-tier-gear-0"]'
    )!;
    act(() => {
      setReactInputValue(gearInput, '3');
    });

    expect(
      container!.querySelector('[data-testid="admin-threat-tier-min-ex-0"]')
        ?.textContent
    ).toBe('Giữ ≥ 2 căn cứ kích hoạt mức này');
    expect(
      container!.querySelector('[data-testid="admin-threat-tier-gear-ex-0"]')
        ?.textContent
    ).toBe('Địch Lv.20 → Lv.23');
  });
});
