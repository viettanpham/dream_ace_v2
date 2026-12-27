// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';
import { AdminGroup } from '../admin/AdminGroup';
import { AdminSection } from '../admin/AdminSection';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK ADMIN-UX-3a — Display tab, Tools group, and AdminGroup', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Ux3aTester', 'striker');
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

  it('1) tab display sits right after battle and holds its 5 sections in order', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const tabIds = Array.from(
      container!.querySelectorAll<HTMLButtonElement>('[data-testid^="admin-tab-"]')
    ).map((el) => el.getAttribute('data-testid')?.replace('admin-tab-', ''));

    const battleIdx = tabIds.indexOf('battle');
    expect(battleIdx).toBeGreaterThan(-1);
    expect(tabIds[battleIdx + 1]).toBe('display');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-display"]')!
        .click();
    });

    const sectionIds = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid^="admin-section-"]:not([data-testid^="admin-section-toggle-"]):not([data-testid^="admin-section-body-"]):not([data-testid^="admin-section-icon-"])'
      )
    ).map((el) => el.getAttribute('data-testid')?.replace('admin-section-', ''));

    expect(sectionIds).toEqual([
      'frame-fx',
      'battle-status-strip',
      'card-popup',
      'card-frames',
      'status-defaults',
      'log-rounds',
      'notice-banner',
      'player-extra-info',
    ]);
  });

  it('2) tab system shows admin-group-tools first with the 3 tools followed by admin-group-system', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-system"]')!
        .click();
    });

    const groups = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid^="admin-group-"]:not([data-testid^="admin-group-count-"])'
      )
    );
    expect(groups.map((g) => g.getAttribute('data-testid'))).toEqual([
      'admin-group-tools',
      'admin-group-system',
    ]);

    const toolSectionIds = Array.from(
      groups[0].querySelectorAll<HTMLElement>(
        '[data-testid^="admin-section-"]:not([data-testid^="admin-section-toggle-"]):not([data-testid^="admin-section-body-"]):not([data-testid^="admin-section-icon-"])'
      )
    ).map((el) => el.getAttribute('data-testid')?.replace('admin-section-', ''));

    expect(toolSectionIds).toEqual(['cheats', 'live-battle', 'supply-give-test']);
  });

  it('3) AdminGroup shows the right AdminSection child count', () => {
    act(() => {
      root!.render(
        createElement(
          AdminGroup,
          { id: 'tools' },
          createElement(AdminSection, { id: 'cheats', title: 'Cheats' }),
          createElement(AdminSection, { id: 'live-battle', title: 'Live' }),
          false && createElement(AdminSection, { id: 'supply-give-test', title: 'Give' })
        )
      );
    });

    const countEl = container!.querySelector(
      '[data-testid="admin-group-count-tools"]'
    );
    expect(countEl?.textContent).toContain('2 mục');
  });
});
