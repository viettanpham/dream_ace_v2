// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { NAV_LAYOUT_STORAGE_KEY, readNavLayoutPrefs } from '../../utils/hubNav';
import { BattleScreen } from '../BattleScreen';
import { GarageView } from '../GarageView';
import { SidebarNav } from '../SidebarNav';
import { SkillView } from '../SkillView';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

describe('TASK UI-PHICO — Left menu, Top bar, Phone panel, Garage & Skill', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setActiveTab('gear');
    setViewport(1440, 900);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1) SidebarNav expands/collapses groups and highlights collapsed active group with badge', () => {
    useGameStore.setState((s) => {
      const id = s.pilot.activeGearId;
      return {
        pilot: {
          ...s.pilot,
          gears: {
            ...s.pilot.gears,
            [id]: { ...s.pilot.gears[id], unspentPoints: 4 },
          },
        },
      };
    });

    act(() => {
      root.render(createElement(SidebarNav));
    });

    // Groups open by default; unspentPoints badge on Nhân vật child
    const toggleAircraft = container.querySelector<HTMLButtonElement>(
      '[data-testid="nav-group-toggle-aircraft"]'
    )!;
    expect(toggleAircraft.getAttribute('aria-expanded')).toBe('true');
    expect(
      container.querySelector('[data-testid="nav-group-children-aircraft"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="nav-desktop-aircraft-badge"]')?.textContent
    ).toBe('+4');

    // Collapse group -> children gone, header highlighted (amber) & still shows badge
    act(() => {
      toggleAircraft.click();
    });
    expect(toggleAircraft.getAttribute('aria-expanded')).toBe('false');
    expect(
      container.querySelector('[data-testid="nav-group-children-aircraft"]')
    ).toBeNull();
    expect(toggleAircraft.className).toContain('text-amber-300');
    expect(
      container.querySelector('[data-testid="nav-desktop-aircraft-badge"]')?.textContent
    ).toBe('+4');
    expect(readNavLayoutPrefs().desktop.collapsedGroups.aircraft).toBe(true);
  });

  it('2) SidebarNav cycles 3 modes and persists separately for tablet and desktop in dreamAce.navLayout.v1', () => {
    act(() => {
      root.render(createElement(SidebarNav));
    });

    // Desktop default = full
    expect(
      container
        .querySelector('[data-testid="nav-desktop-sidebar"]')
        ?.getAttribute('data-sidebar-mode')
    ).toBe('full');

    // Cycle full -> mini -> hidden
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="nav-sidebar-mode-btn"]')!
        .click();
    });
    expect(
      container
        .querySelector('[data-testid="nav-desktop-sidebar"]')
        ?.getAttribute('data-sidebar-mode')
    ).toBe('mini');
    expect(readNavLayoutPrefs().desktop.sidebarMode).toBe('mini');

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="nav-sidebar-mode-btn"]')!
        .click();
    });
    expect(
      container.querySelector('[data-testid="nav-sidebar-restore-btn"]')
    ).not.toBeNull();
    expect(readNavLayoutPrefs().desktop.sidebarMode).toBe('hidden');

    // Tablet bucket (768-1023px) still defaults to mini independently
    act(() => {
      setViewport(820, 1180);
    });
    expect(
      container
        .querySelector('[data-testid="nav-desktop-sidebar"]')
        ?.getAttribute('data-sidebar-mode')
    ).toBe('mini');
    expect(readNavLayoutPrefs().tablet.sidebarMode).toBe('mini');
    expect(localStorage.getItem(NAV_LAYOUT_STORAGE_KEY)).toContain('"desktop"');
    expect(localStorage.getItem(NAV_LAYOUT_STORAGE_KEY)).toContain('"tablet"');
  });

  it('3) TopHud cycles 3 modes and BattleScreen toolbar exposes Về căn cứ with leave confirmation when hidden', () => {
    useGameStore.getState().startBattle('border_outpost');

    act(() => {
      root.render(
        createElement(
          'div',
          null,
          createElement(TopHud),
          createElement(BattleScreen)
        )
      );
    });

    expect(
      container
        .querySelector('[data-testid="tophud-standard"]')
        ?.getAttribute('data-topbar-mode')
    ).toBe('full');
    expect(
      container.querySelector('[data-testid="battle-toolbar-return-hangar"]')
    ).toBeNull();

    // full -> mini
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="tophud-mode-btn"]')!
        .click();
    });
    expect(
      container
        .querySelector('[data-testid="tophud-standard"]')
        ?.getAttribute('data-topbar-mode')
    ).toBe('mini');
    expect(readNavLayoutPrefs().desktop.topBarMode).toBe('mini');

    // mini -> hidden
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="tophud-mode-btn"]')!
        .click();
    });
    expect(
      container.querySelector('[data-testid="tophud-restore-btn"]')
    ).not.toBeNull();
    const toolbarReturn = container.querySelector<HTMLButtonElement>(
      '[data-testid="battle-toolbar-return-hangar"]'
    );
    expect(toolbarReturn).not.toBeNull();

    // Clicking toolbar Về căn cứ opens the exact same leave confirmation dialog
    act(() => {
      toolbarReturn!.click();
    });
    expect(
      container.querySelector('[data-testid="leave-battle-dialog"]')
    ).not.toBeNull();

    // Cancel closes it, restore handle brings TopHud back
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="leave-battle-cancel"]')!
        .click();
      container
        .querySelector<HTMLButtonElement>('[data-testid="tophud-restore-btn"]')!
        .click();
    });
    expect(
      container
        .querySelector('[data-testid="tophud-standard"]')
        ?.getAttribute('data-topbar-mode')
    ).toBe('full');
  });

  it('4) Phone bottom bar opens group panel, navigates, and closes on repeat tap, outside click, or Escape', () => {
    setViewport(390, 800);
    useGameStore.getState().setActiveTab('gear');

    act(() => {
      root.render(createElement(SidebarNav));
    });

    const aircraftBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="nav-mobile-aircraft"]'
    )!;
    const mapBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="nav-mobile-map"]'
    )!;

    // Open Phi cơ group panel
    act(() => {
      aircraftBtn.click();
    });
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).not.toBeNull();

    // Close by pressing same entry again
    act(() => {
      aircraftBtn.click();
    });
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).toBeNull();

    // Reopen and close via Escape
    act(() => {
      aircraftBtn.click();
    });
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).not.toBeNull();
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).toBeNull();

    // Reopen and close via outside click
    act(() => {
      aircraftBtn.click();
    });
    act(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).toBeNull();

    // Reopen and choose Kỹ năng -> navigates & closes
    act(() => {
      aircraftBtn.click();
    });
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="nav-mobile-panel-item-skill"]')!
        .click();
    });
    expect(useGameStore.getState().activeTab).toBe('skill');
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).toBeNull();

    // Bản đồ opens directly without panel
    act(() => {
      mapBtn.click();
    });
    expect(useGameStore.getState().activeTab).toBe('map');
    expect(
      container.querySelector('[data-testid="nav-mobile-group-panel"]')
    ).toBeNull();
  });

  it('5) GarageView switch Cộng điểm / Đội hình preserves pending unconfirmed points', () => {
    useGameStore.setState((s) => {
      const id = s.pilot.activeGearId;
      return {
        pilot: {
          ...s.pilot,
          gears: {
            ...s.pilot.gears,
            [id]: { ...s.pilot.gears[id], unspentPoints: 5 },
          },
        },
      };
    });

    act(() => {
      root.render(createElement(GarageView));
    });

    // Allocate +1 attack (pending, not confirmed)
    const addAtk = container.querySelector<HTMLButtonElement>(
      'button[aria-label="+ATK"]'
    )!;
    expect(addAtk).not.toBeNull();
    act(() => {
      addAtk.click();
    });
    expect(
      container.querySelector('[data-testid="pending-count-attack"]')?.textContent
    ).toBe('1');

    // Switch to Đội hình -> Formation visible, allocation hidden
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="garage-tab-formation"]')!
        .click();
    });
    expect(
      container.querySelector('[data-testid="formation-info-btn"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="pending-count-attack"]')
    ).toBeNull();

    // Switch back to Cộng điểm -> pending point preserved
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="garage-tab-alloc"]')!
        .click();
    });
    expect(
      container.querySelector('[data-testid="pending-count-attack"]')?.textContent
    ).toBe('1');
  });

  it('6) SkillView shows 1-line locked passive slots summary and opens detail dialog from compact row', () => {
    act(() => {
      root.render(createElement(SkillView));
    });

    const lockedSummary = container.querySelector(
      '[data-testid="passive-slots-locked-summary"]'
    );
    expect(lockedSummary).not.toBeNull();
    expect(lockedSummary?.textContent).toMatch(/Còn \d+ ô khóa/);

    // Compact row exists and opens detail dialog
    const firstRow = container.querySelector<HTMLButtonElement>(
      '[data-testid^="skill-row-"]'
    );
    expect(firstRow).not.toBeNull();
    act(() => {
      firstRow!.click();
    });
    expect(
      document.body.querySelector('[data-testid="skill-detail-dialog"]')
    ).not.toBeNull();
  });
});
