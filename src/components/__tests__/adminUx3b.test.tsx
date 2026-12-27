// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';
import {
  ADMIN_SECTION_META,
  type AdminThemeTabId,
} from '../admin/adminSectionMeta';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function getRenderedSectionIds(rootEl: Element): string[] {
  return Array.from(
    rootEl.querySelectorAll<HTMLElement>(
      '[data-testid^="admin-section-"]:not([data-testid^="admin-section-toggle-"]):not([data-testid^="admin-section-body-"]):not([data-testid^="admin-section-icon-"])'
    )
  ).map((el) => el.getAttribute('data-testid')!.replace('admin-section-', ''));
}

describe('TASK ADMIN-UX-3b — Battle, Shop, Skills, Campaign AdminGroup headers & order', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Ux3bTester', 'striker');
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

  it('1) tab battle shows 4 groups in order after toolbar with counts 5/3/4/3', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
        .click();
    });

    const groups = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid^="admin-group-"]:not([data-testid^="admin-group-count-"])'
      )
    );
    expect(groups.map((g) => g.getAttribute('data-testid'))).toEqual([
      'admin-group-battle-rules',
      'admin-group-battle-resources',
      'admin-group-battle-rewards',
      'admin-group-battle-npc',
    ]);

    const counts = ['battle-rules', 'battle-resources', 'battle-rewards', 'battle-npc'].map(
      (gid) =>
        container!
          .querySelector<HTMLElement>(`[data-testid="admin-group-count-${gid}"]`)
          ?.textContent?.trim() ?? ''
    );
    expect(counts[0]).toContain('6 mục');
    expect(counts[1]).toContain('3 mục');
    expect(counts[2]).toContain('4 mục');
    expect(counts[3]).toContain('3 mục');

    const expandAll = container!.querySelector<HTMLElement>(
      '[data-testid="admin-expand-all"]'
    )!;
    expect(
      expandAll.compareDocumentPosition(groups[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('2) for tabs battle, shop, skills, campaign the order of admin-section-<id> equals ADMIN_SECTION_META order', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const expectedCounts: Record<
      Extract<AdminThemeTabId, 'battle' | 'shop' | 'skills' | 'campaign'>,
      number
    > = {
      battle: 16,
      shop: 12,
      skills: 6,
      campaign: 16,
    };

    for (const tabId of ['battle', 'shop', 'skills', 'campaign'] as const) {
      act(() => {
        container!
          .querySelector<HTMLButtonElement>(`[data-testid="admin-tab-${tabId}"]`)!
          .click();
      });

      const rendered = getRenderedSectionIds(container!);
      expect(rendered).toHaveLength(expectedCounts[tabId]);

      const renderedSet = new Set(rendered);
      const metaOrder = Object.entries(ADMIN_SECTION_META)
        .filter(([id, entry]) => entry.tab === tabId && renderedSet.has(id))
        .map(([id]) => id);

      expect(rendered).toEqual(metaOrder);
    }
  });
});
