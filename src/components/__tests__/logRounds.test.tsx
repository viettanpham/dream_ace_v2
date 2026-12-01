// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sanitizeLogExpandedRecentRounds } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { CombatLogEntry } from '../../types/game';
import { AdminPanel } from '../AdminPanel';
import { CombatLogList } from '../CombatLogList';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeRoundEntries(totalRounds: number): CombatLogEntry[] {
  const entries: CombatLogEntry[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    entries.push({
      id: `lr_${r}_0`,
      round: r,
      actorName: 'Vanguard-01',
      actorSide: 'ally',
      tag: 'ATTACK',
      templateKey: 'log.damage',
      params: {
        actor: 'Vanguard-01',
        target: 'Raider-01',
        action: 'basic',
        damage: 100 + r,
        shieldDmg: 0,
        hpDmg: 100 + r,
      },
    });
  }
  return entries;
}

function setReactInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK LOG-ROUNDS', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({ logExpandedRecentRounds: 3 });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
  });

  it('1) log with 10 rounds and setting 3 has exactly 3 rounds expanded and no show-more button', () => {
    act(() => {
      root!.render(
        createElement(CombatLogList, {
          entries: makeRoundEntries(10),
          active: true,
          order: 'newest',
        })
      );
    });

    expect(
      container!.querySelector('[data-testid="combat-log-show-more-rounds"]')
    ).toBeNull();

    const headers = Array.from(
      container!.querySelectorAll<HTMLButtonElement>(
        '[data-testid^="combat-log-round-header-"]'
      )
    );
    expect(headers).toHaveLength(10);
    const expanded = headers.filter(
      (h) => h.getAttribute('aria-expanded') === 'true'
    );
    expect(expanded).toHaveLength(3);
    expect(
      expanded.map((h) => h.getAttribute('data-testid'))
    ).toEqual([
      'combat-log-round-header-10',
      'combat-log-round-header-9',
      'combat-log-round-header-8',
    ]);

    // Collapsed round renders 0 entry rows in DOM
    const collapsedBody = container!.querySelector(
      '[data-testid="combat-log-round-body-1"]'
    );
    expect(
      collapsedBody?.querySelectorAll('[data-testid="combat-log-entry"]')
    ).toHaveLength(0);
  });

  it('2) sanitizer maps 0/NaN/empty to 1, 5.7 to 5, missing to 3, and allows large values', () => {
    expect(sanitizeLogExpandedRecentRounds(0)).toBe(1);
    expect(sanitizeLogExpandedRecentRounds(Number.NaN)).toBe(1);
    expect(sanitizeLogExpandedRecentRounds('')).toBe(1);
    expect(sanitizeLogExpandedRecentRounds(5.7)).toBe(5);
    expect(sanitizeLogExpandedRecentRounds(undefined)).toBe(3);
    expect(sanitizeLogExpandedRecentRounds(500)).toBe(500);
  });

  it('3) Admin field resets 0 to 1 on blur and applies immediately', () => {
    useGameStore.getState().setAdminPanelOpen(true);

    act(() => {
      root!.render(createElement(AdminPanel));
    });

    const displayTab = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-tab-display"]'
    )!;
    act(() => {
      displayTab.click();
    });

    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-log-rounds"]'
    )!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      toggle.click();
    });

    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-log-expanded-rounds-input"]'
    )!;
    expect(input).not.toBeNull();

    act(() => {
      input.focus();
      setReactInputValue(input, '0');
    });

    act(() => {
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      input.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
      input.blur();
    });

    expect(input.value).toBe('1');
    expect(useGameStore.getState().adminConfig.logExpandedRecentRounds).toBe(1);
    expect(
      container!.querySelector(
        '[data-testid="admin-log-expanded-rounds-example"]'
      )?.textContent
    ).toContain('1 → vòng mới nhất và 0 vòng trước mở sẵn, các vòng cũ gập lại.');
  });
});
