// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import {
  BaseLifeBuildingsBlock,
  BaseLifeSecurityBlock,
  BaseLifeSwitchesBlock,
  BaseLifeTiersBlock,
  BaseLifeTraitsBlock,
} from '../admin/BaseLifeAdminBlocks';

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

describe('TASK ADMIN-DESC-2 — Admin tab Căn cứ hints & live examples', () => {
  it('1) renders AdminFieldHint testids across all 5 baselife target sections in vi', () => {
    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(BaseLifeSwitchesBlock, {}),
          createElement(BaseLifeTiersBlock, {}),
          createElement(BaseLifeSecurityBlock, {}),
          createElement(BaseLifeBuildingsBlock, {}),
          createElement(BaseLifeTraitsBlock, {})
        )
      );
    });

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-baselife-switches-"]'
      ).length
    ).toBe(9);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-baselife-tiers-"]')
        .length
    ).toBe(5);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-baselife-security-"]'
      ).length
    ).toBe(6);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-baselife-buildings-"]'
      ).length
    ).toBe(7);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-baselife-traits-"]')
        .length
    ).toBe(4);
  });

  it('2) every admin.hint.baselife-* key exists in both vi.ts and en.ts and is non-empty', () => {
    const viKeys = Object.keys(VI_TRANSLATIONS).filter((k) =>
      k.startsWith('admin.hint.baselife-')
    );
    const enKeys = Object.keys(EN_TRANSLATIONS).filter((k) =>
      k.startsWith('admin.hint.baselife-')
    );

    expect(viKeys.length).toBe(35);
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

  it('3) live example for Thu nhập (%) in baselife-tiers updates when input changes', () => {
    act(() => {
      root!.render(createElement(BaseLifeTiersBlock, {}));
    });

    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-tier-0-incomeMultPct"]'
    )!;
    const exBefore = container!.querySelector(
      '[data-testid="admin-baselife-tier-0-income-ex"]'
    )?.textContent;
    expect(exBefore).toContain('1.000');

    act(() => {
      setReactInputValue(input, '120');
    });

    const exAfter = container!.querySelector(
      '[data-testid="admin-baselife-tier-0-income-ex"]'
    )?.textContent;
    expect(exAfter).toBe('Thu nhập gốc 1.000 x 120% = 1.200 CR');
  });
});
