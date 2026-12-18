// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { AdminFieldHint } from '../admin/AdminFieldHint';
import {
  NationBattleFundBlock,
  NationCouncilBlock,
  NationEnemyBlock,
  NationHrBlock,
  NationManagerEffectsBlock,
  NationPoliciesBlock,
  NationSwitchesBlock,
  NationWpExchangeBlock,
} from '../admin/NationAdminBlocks';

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

describe('TASK ADMIN-DESC-1 — Quốc gia AdminFieldHint & live examples', () => {
  it('1) AdminFieldHint renders text with expected styling and renders nothing when empty', () => {
    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(AdminFieldHint, {
            testId: 'hint-filled',
            text: 'Giải thích ngắn',
            className: 'custom-cls',
          }),
          createElement(AdminFieldHint, {
            testId: 'hint-empty',
            text: '',
          }),
          createElement(AdminFieldHint, {
            testId: 'hint-spaces',
            text: '   ',
          })
        )
      );
    });

    const filled = container!.querySelector('[data-testid="hint-filled"]');
    expect(filled).not.toBeNull();
    expect(filled!.tagName).toBe('P');
    expect(filled!.textContent).toBe('Giải thích ngắn');
    expect(filled!.className).toContain('text-[11px]');
    expect(filled!.className).toContain('text-slate-400');
    expect(filled!.className).toContain('break-words');
    expect(filled!.className).toContain('custom-cls');

    expect(container!.querySelector('[data-testid="hint-empty"]')).toBeNull();
    expect(container!.querySelector('[data-testid="hint-spaces"]')).toBeNull();
  });

  it('2) Quốc gia blocks render admin-hint-* for each target section and computed live examples', () => {
    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(NationSwitchesBlock, {}),
          createElement(NationHrBlock, {}),
          createElement(NationManagerEffectsBlock, {}),
          createElement(NationPoliciesBlock, {}),
          createElement(NationCouncilBlock, {}),
          createElement(NationEnemyBlock, {}),
          createElement(NationBattleFundBlock, {}),
          createElement(NationWpExchangeBlock, {})
        )
      );
    });

    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-nation-switches-"]')
        .length
    ).toBe(10);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-nation-hr-"]')
        .length
    ).toBe(2);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-nation-policies-"]')
        .length
    ).toBeGreaterThanOrEqual(2);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-nation-council-"]')
        .length
    ).toBe(1);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-nation-enemy-faction-"]'
      ).length
    ).toBe(2);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-nation-battle-fund-"]'
      ).length
    ).toBe(5);
    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-nation-wp-exchange-"]'
      ).length
    ).toBe(3);

    const mgrLive = container!.querySelector(
      '[data-testid^="admin-nation-mgr-eff-live-"]'
    );
    expect(mgrLive).not.toBeNull();
    expect(mgrLive!.textContent).toContain('Hiệu lực này tại căn cứ:');

    const policyLive = container!.querySelector(
      '[data-testid^="admin-nation-policy-eff-"][data-testid*="-live-"]'
    );
    expect(policyLive).not.toBeNull();
    expect(policyLive!.textContent).toContain('Áp cho mọi căn cứ đồng minh:');
  });

  it('3) every admin.hint.* key exists in both vi.ts and en.ts and is non-empty', () => {
    const viHintKeys = Object.keys(VI_TRANSLATIONS).filter((k) =>
      k.startsWith('admin.hint.')
    );
    const enHintKeys = Object.keys(EN_TRANSLATIONS).filter((k) =>
      k.startsWith('admin.hint.')
    );

    expect(viHintKeys.length).toBeGreaterThanOrEqual(25);
    expect(enHintKeys.sort()).toEqual(viHintKeys.slice().sort());

    for (const k of viHintKeys) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(viVal.length).toBeLessThanOrEqual(110);
    }
  });
});
