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

function openStarterSections(sectionIds: readonly string[]) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-starter"]')!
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

describe('TASK ADMIN-DESC-6 — Admin starter hints & live examples', () => {
  it('1) vi/en key parity and non-empty strings without unrequested range wording', () => {
    const prefixes = [
      'admin.hint.starter-event.',
      'admin.hint.starter-slots.',
    ];
    const matchesHint = (k: string) => prefixes.some((p) => k.startsWith(p));
    const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
    const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

    expect(viHints.length).toBe(10);
    expect(enHints.sort()).toEqual(viHints.slice().sort());

    const liveKeys = [
      'admin.starterSlots.levelEx',
      'admin.starterSlots.qualityEx',
    ];

    for (const k of [...viHints, ...liveKeys]) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(viVal).not.toMatch(/1[–-]100%/);
      expect(enVal).not.toMatch(/1[–-]100%/);
    }
  });

  it('2) renders AdminFieldHint in starter-event and shared column hints in starter-slots', () => {
    openStarterSections(['starter-event', 'starter-slots']);

    expect(
      container!.querySelector('[data-testid="admin-hint-starter-event-enabled"]')
    ).not.toBeNull();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-starter-event-add-row"]'
        )!
        .click();
    });
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-starter-event-menu-buff-kind"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-starter-event-type-0"]')
    ).not.toBeNull();

    expect(
      container!.querySelectorAll(
        '[data-testid="admin-hint-starter-slots-template"]'
      ).length
    ).toBe(1);
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-hint-starter-slots-level"]'
      ).length
    ).toBe(1);
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-hint-starter-slots-quality"]'
      ).length
    ).toBe(1);
  });

  it('3) starter-slots live examples follow current level and quality input values', () => {
    openStarterSections(['starter-slots']);

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-starter-slot-main_weapon-level"]'
        )!,
        '12'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-starter-slot-main_weapon-quality"]'
        )!,
        '88'
      );
    });

    expect(
      container!.querySelector(
        '[data-testid="admin-starter-slot-main_weapon-level-ex"]'
      )?.textContent
    ).toBe('Đồ ở ô này được tạo ở Lv.12');
    expect(
      container!.querySelector(
        '[data-testid="admin-starter-slot-main_weapon-quality-ex"]'
      )?.textContent
    ).toBe('Chỉ số dòng roll đạt 88% mức tối đa của mẫu đồ');
  });
});
