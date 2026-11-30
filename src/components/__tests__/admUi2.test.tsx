// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('TASK ADM-UI2 — Admin CP remaining 8 tabs collapsible sections', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('AdminTester', 'striker');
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

  it('1) each of the 8 remaining tabs renders a toolbar and at least one titled section with first section open', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const expectedTabs: Array<{ tab: string; firstSectionId: string }> = [
      { tab: 'pilot', firstSectionId: 'pilot-level-exp' },
      { tab: 'items', firstSectionId: 'items-generator' },
      { tab: 'starter', firstSectionId: 'starter-event' },
      { tab: 'shop', firstSectionId: 'shop-stock' },
      { tab: 'skills', firstSectionId: 'skills-actions' },
      { tab: 'campaign', firstSectionId: 'campaign-map-pack' },
      { tab: 'formation', firstSectionId: 'formation-capacities' },
      { tab: 'system', firstSectionId: 'system-i18n' },
    ];

    for (const { tab, firstSectionId } of expectedTabs) {
      const tabBtn = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-tab-${tab}"]`
      );
      expect(tabBtn).not.toBeNull();
      act(() => {
        tabBtn!.click();
      });

      expect(
        container!.querySelector('[data-testid="admin-collapse-all"]')
      ).not.toBeNull();
      expect(
        container!.querySelector('[data-testid="admin-expand-all"]')
      ).not.toBeNull();

      const sections = container!.querySelectorAll(
        '[data-testid^="admin-section-"]:not([data-testid^="admin-section-toggle-"]):not([data-testid^="admin-section-body-"])'
      );
      expect(sections.length).toBeGreaterThanOrEqual(1);

      const firstToggle = container!.querySelector<HTMLButtonElement>(
        `[data-testid="admin-section-toggle-${firstSectionId}"]`
      );
      expect(firstToggle).not.toBeNull();
      expect(firstToggle!.textContent?.trim().length).toBeGreaterThan(0);
      expect(firstToggle!.getAttribute('aria-expanded')).toBe('true');
    }
  });

  it('2) collapse-all then expand-all works on the formation tab and front capacity updates adminConfig', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-formation"]')!
        .click();
    });

    const capToggle = container!.querySelector(
      '[data-testid="admin-section-toggle-formation-capacities"]'
    )!;
    const modToggle = container!.querySelector(
      '[data-testid="admin-section-toggle-formation-modifiers"]'
    )!;
    expect(capToggle.getAttribute('aria-expanded')).toBe('true');
    expect(modToggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-collapse-all"]')!
        .click();
    });
    expect(capToggle.getAttribute('aria-expanded')).toBe('false');
    expect(modToggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-expand-all"]')!
        .click();
    });
    expect(capToggle.getAttribute('aria-expanded')).toBe('true');
    expect(modToggle.getAttribute('aria-expanded')).toBe('true');

    const capBody = container!.querySelector(
      '[data-testid="admin-section-body-formation-capacities"]'
    )!;
    const frontInput = capBody.querySelector<HTMLInputElement>(
      'input[type="number"]'
    )!;
    expect(frontInput).not.toBeNull();
    act(() => {
      setReactInputValue(frontInput, '5');
    });
    expect(useGameStore.getState().adminConfig.formation.rowCapacities.front).toBe(
      5
    );
  });

  it('3) targetGear selector on the pilot tab stays visible when all sections are collapsed', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-pilot"]')!
        .click();
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-collapse-all"]')!
        .click();
    });

    expect(
      container!
        .querySelector('[data-testid="admin-section-toggle-pilot-level-exp"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');
    expect(
      container!
        .querySelector('[data-testid="admin-section-toggle-pilot-stats-gears"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');
    expect(
      container!
        .querySelector('[data-testid="admin-section-toggle-pilot-currency"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');

    const targetGearBox = container!.querySelector<HTMLElement>(
      '[data-testid="admin-pilot-target-gear"]'
    );
    expect(targetGearBox).not.toBeNull();
    expect(targetGearBox!.closest('[hidden]')).toBeNull();
    expect(targetGearBox!.textContent).toContain('Gear mục tiêu');
  });
});
