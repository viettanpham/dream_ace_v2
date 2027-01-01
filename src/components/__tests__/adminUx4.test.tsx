// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK ADMIN-UX-4 — Split battle-size into proper tabs/sections', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Ux4Tester', 'striker');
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

  it('1) battle-size no longer holds skill/capacity/notice/level-offset fields and level-offset sits at top of enemy-level', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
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

    const battleSizeToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-battle-size"]'
    )!;
    expect(battleSizeToggle.getAttribute('aria-expanded')).toBe('true');

    const battleSizeBody = container!.querySelector<HTMLElement>(
      '[data-testid="admin-section-body-battle-size"]'
    )!;
    expect(
      battleSizeBody.querySelector('[data-testid="admin-battle-size-override"]')
    ).not.toBeNull();

    for (const removedTestId of [
      'admin-skill-max-level',
      'admin-passive-scale-after5',
      'admin-restore-pct-cap',
      'admin-box-capacity-input',
      'admin-warehouse-capacity-input',
      'admin-notice-duration-input',
    ]) {
      expect(
        battleSizeBody.querySelector(`[data-testid="${removedTestId}"]`)
      ).toBeNull();
    }
    expect(battleSizeBody.textContent).not.toContain('Độ lệch cấp địch');

    const enemyLevelBody = container!.querySelector<HTMLElement>(
      '[data-testid="admin-section-body-enemy-level"]'
    )!;
    expect(enemyLevelBody.textContent).toContain('Độ lệch cấp địch');
    const firstLabel = enemyLevelBody.querySelector('label');
    expect(firstLabel?.textContent).toContain('Độ lệch cấp địch');
  });

  it('2) each moved field exists once and sits inside its new collapsed section (skill-limits, inventory-capacity, notice-banner)', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const checks: Array<{
      tab: string;
      section: string;
      fieldTestIds: string[];
    }> = [
      {
        tab: 'items',
        section: 'inventory-capacity',
        fieldTestIds: [
          'admin-box-capacity-input',
          'admin-warehouse-capacity-input',
        ],
      },
      {
        tab: 'skills',
        section: 'skill-limits',
        fieldTestIds: [
          'admin-skill-max-level',
          'admin-passive-scale-after5',
          'admin-restore-pct-cap',
        ],
      },
      {
        tab: 'display',
        section: 'notice-banner',
        fieldTestIds: ['admin-notice-duration-input'],
      },
    ];

    for (const { tab, section, fieldTestIds } of checks) {
      act(() => {
        container!
          .querySelector<HTMLButtonElement>(`[data-testid="admin-tab-${tab}"]`)!
          .click();
      });

      const toggle = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-section-toggle-${section}"]`
      )!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      // The section is only built once it is opened
      for (const fid of fieldTestIds) {
        expect(container!.querySelector(`[data-testid="${fid}"]`)).toBeNull();
      }
      act(() => {
        toggle.click();
      });

      const secBody = container!.querySelector<HTMLElement>(
        `[data-testid="admin-section-body-${section}"]`
      )!;
      for (const fid of fieldTestIds) {
        expect(container!.querySelectorAll(`[data-testid="${fid}"]`)).toHaveLength(1);
        expect(secBody.querySelector(`[data-testid="${fid}"]`)).not.toBeNull();
      }
    }
  });
});
