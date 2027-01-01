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

const HINT_PREFIXES = [
  'admin.hint.battle-size.',
  'admin.hint.reinforcements.',
  'admin.hint.enrage.',
  'admin.hint.enemy-level.',
  'admin.hint.sp-economy.',
  'admin.hint.shield-regen.',
] as const;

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

describe('TASK ADMIN-DESC-3a — Admin tab Chiến đấu (part 1) hints & live examples', () => {
  it('1) renders AdminFieldHint testids and turn-phase live examples across battle part-1 sections in vi', () => {
    act(() => {
      root!.render(createElement(AdminPanel));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-expand-all"]')!
        .click();
    });

    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-battle-size-"]')
        .length
    ).toBeGreaterThanOrEqual(2);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-reinforcements-"]'
      ).length
    ).toBe(1);
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-turn-phase-section"] [data-testid$="-example"]'
      ).length
    ).toBe(5);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-enrage-"]').length
    ).toBe(14);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-enemy-level-"]')
        .length
    ).toBe(3);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-sp-economy-"]')
        .length
    ).toBe(9);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-shield-regen-"]')
        .length
    ).toBe(8);
  });

  it('2) every battle part-1 admin.hint.* key exists in both vi.ts and en.ts, is non-empty, and VI <= 110 chars', () => {
    const matchesPrefix = (k: string) =>
      HINT_PREFIXES.some((p) => k.startsWith(p));

    const viKeys = Object.keys(VI_TRANSLATIONS).filter(matchesPrefix);
    const enKeys = Object.keys(EN_TRANSLATIONS).filter(matchesPrefix);

    expect(viKeys.length).toBe(34);
    expect(enKeys.sort()).toEqual(viKeys.slice().sort());

    for (const k of viKeys) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(viVal.length).toBeLessThanOrEqual(110);
    }
  });

  it('3) live examples update when Trần số tàu mỗi bên and SP regen inputs change', () => {
    act(() => {
      root!.render(createElement(AdminPanel));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-expand-all"]')!
        .click();
    });

    const ceilingInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-max-units-per-side"]'
    )!;
    act(() => {
      setReactInputValue(ceilingInput, '24');
    });
    expect(
      container!.querySelector('[data-testid="admin-battle-size-ceiling-ex"]')
        ?.textContent
    ).toBe('Đặt 24 → mọi cấu hình trận không vượt quá 24v24');

    const regenInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-sp-regen-per-spirit"]'
    )!;
    act(() => {
      setReactInputValue(regenInput, '0.5');
    });
    expect(
      container!.querySelector(
        '[data-testid="admin-sp-regen-per-spirit-ex"]'
      )?.textContent
    ).toBe('SPIRIT 50 x 0.5 = +25 SP hồi mỗi lượt');
  });
});
