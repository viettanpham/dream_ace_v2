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

function openTabAndSections(
  tabId: 'pilot' | 'items' | 'skills',
  sectionIds: readonly string[]
) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>(`[data-testid="admin-tab-${tabId}"]`)!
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

describe('TASK ADMIN-DESC-5 — Admin skills, pilot, items hints & live examples', () => {
  it('1) vi/en key parity and non-empty strings for all 22 hints and 12 live examples', () => {
    const prefixes = [
      'admin.hint.skill-editor.',
      'admin.hint.skill-tiers.',
      'admin.hint.items-generator.',
    ];
    const matchesHint = (k: string) => prefixes.some((p) => k.startsWith(p));
    const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
    const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

    expect(viHints.length).toBe(22);
    expect(enHints.sort()).toEqual(viHints.slice().sort());

    const liveKeys = [
      'admin.passiveSlotsEveryLevelsEx',
      'admin.pilot.setLevelEx',
      'admin.pilot.maxLevelEx',
      'admin.pilot.addExpEx',
      'admin.pilot.statPointsEx',
      'admin.pilot.creditsEx',
      'admin.pilot.wpEx',
      'admin.items.boxCapacityEx',
      'admin.items.warehouseCapacityEx',
      'admin.items.genReqLevelEx',
      'admin.items.genQualityEx',
      'admin.items.genQtyEx',
    ];

    for (const k of [...viHints, ...liveKeys]) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
    }
  });

  it('2) renders AdminFieldHint in skill-editor, skill-tiers, and items-generator', () => {
    openTabAndSections('skills', ['skill-editor', 'skill-tiers']);

    expect(
      container!.querySelector('[data-testid="admin-hint-skill-editor-sysSearch"]')
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-skill-tiers-credit-striker-active"]'
      )
    ).not.toBeNull();

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="admin-hint-skill-editor-id"]')
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-skill-editor-effectKind-0"]'
      )
    ).not.toBeNull();

    openTabAndSections('items', ['items-generator']);
    expect(
      container!.querySelector('[data-testid="admin-hint-items-generator-slot"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-items-generator-qty"]')
    ).not.toBeNull();
  });

  it('3) live examples in passive-slots, pilot, and items recompute from current input values', () => {
    openTabAndSections('pilot', [
      'pilot-level-exp',
      'pilot-stats-gears',
      'pilot-currency',
    ]);

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-pilot-set-level-input"]'
        )!,
        '25'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-pilot-credits-input"]'
        )!,
        '5000'
      );
    });
    expect(
      container!.querySelector('[data-testid="admin-pilot-set-level-ex"]')
        ?.textContent
    ).toBe('Bấm Áp dụng → Gear đang chọn chuyển ngay sang Lv.25');
    expect(
      container!.querySelector('[data-testid="admin-pilot-credits-ex"]')
        ?.textContent
    ).toBe('Bấm Set = 5000 CR hoặc +CR để cộng thêm 5000 CR vào ví');

    openTabAndSections('skills', ['passive-slots']);
    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-passive-slots-every"]'
        )!,
        '7'
      );
    });
    expect(
      container!.querySelector('[data-testid="admin-passive-slots-every-ex"]')
        ?.textContent
    ).toBe('Cứ +7 cấp mở thêm 1 ô → ô tiếp theo mở ở GEAR Lv.8');

    openTabAndSections('items', ['inventory-capacity', 'items-generator']);
    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-box-capacity-input"]'
        )!,
        '150'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-items-gen-qty"]'
        )!,
        '4'
      );
    });
    const usedBox = useGameStore.getState().pilot.inventory.length;
    expect(
      container!.querySelector('[data-testid="admin-box-capacity-ex"]')
        ?.textContent
    ).toBe(`Hòm đồ chứa tối đa 150 món (đang dùng ${usedBox}/150 ô)`);
    expect(
      container!.querySelector('[data-testid="admin-items-gen-qty-ex"]')
        ?.textContent
    ).toBe('Mỗi lần bấm tạo thêm 4 món vào Hòm đồ');
  });
});
