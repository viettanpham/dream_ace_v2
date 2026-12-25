// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ITEM_TEMPLATES } from '../../data/items';
import { generateItemInstance } from '../../engine/equipment';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { GEAR_CHOOSER_EXPANDED_KEY } from '../GearChooserBar';
import { GEAR_STATS_EXPANDED_KEY } from '../gear/GearStatsBox';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('Pilot2a', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('Pilot2a', 'striker');
  useGameStore.getState().setLanguage('vi');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
});

function renderGear() {
  act(() => {
    root!.render(createElement(GearView));
  });
}

describe('TASK GEAR-UI-2a — GEAR screen layout', () => {
  it('1) removes desktop right column and orders chooser -> stats -> paper doll -> cargo full width', () => {
    renderGear();

    expect(container!.querySelector('.lg\\:col-span-5')).toBeNull();
    expect(container!.querySelector('.lg\\:grid-cols-12')).toBeNull();

    const chooser = container!.querySelector('[data-testid="gear-chooser-bar"]')!;
    const stats = container!.querySelector('[data-testid="gear-stats-bar"]')!;
    const paperDoll = container!.querySelector('[data-testid="gear-paper-doll"]')!;
    expect(chooser).not.toBeNull();
    expect(stats).not.toBeNull();
    expect(paperDoll).not.toBeNull();

    expect(
      chooser.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      stats.compareDocumentPosition(paperDoll) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    const desktopTile = container!.querySelector(
      '[data-testid="gear-slot-tile-desktop-main_weapon"]'
    ) as HTMLElement;
    expect(desktopTile.className).toContain('w-[132px]');
  });

  it('2) GearChooserBar starts collapsed, expands chips on click, and persists in localStorage', () => {
    renderGear();

    const bar = container!.querySelector('[data-testid="gear-chooser-bar"]')!;
    const toggle = container!.querySelector(
      '[data-testid="gear-chooser-toggle"]'
    ) as HTMLButtonElement;
    expect(bar.getAttribute('data-expanded')).toBe('false');
    expect(container!.querySelector('[data-testid="gear-chooser-chips"]')).toBeNull();
    expect(toggle.textContent).toContain('Mở');

    act(() => {
      toggle.click();
    });
    expect(bar.getAttribute('data-expanded')).toBe('true');
    expect(container!.querySelector('[data-testid="gear-chooser-chips"]')).not.toBeNull();
    expect(toggle.textContent).toContain('Thu gọn');
    expect(window.localStorage.getItem(GEAR_CHOOSER_EXPANDED_KEY)).toBe('true');
  });

  it('3) GearStatsBox starts collapsed with 6 summary stats and expands to all 13 incl. crit damage 150% and detect stealth 0', () => {
    renderGear();

    const bar = container!.querySelector('[data-testid="gear-stats-bar"]')!;
    const toggle = container!.querySelector(
      '[data-testid="gear-stats-toggle"]'
    ) as HTMLButtonElement;
    expect(bar.getAttribute('data-expanded')).toBe('false');
    const summary = container!.querySelector('[data-testid="gear-stats-summary"]')!;
    expect(summary.children.length).toBe(6);
    expect(container!.querySelector('[data-testid="gear-stats-grid"]')).toBeNull();

    act(() => {
      toggle.click();
    });
    expect(bar.getAttribute('data-expanded')).toBe('true');
    const grid = container!.querySelector('[data-testid="gear-stats-grid"]')!;
    expect(grid.children.length).toBe(13);
    expect(
      container!.querySelector('[data-testid="gear-derived-crit-damage"]')
        ?.textContent
    ).toContain('150%');
    expect(
      container!.querySelector('[data-testid="gear-stealth-detect-chip"]')
        ?.textContent
    ).toContain('0');
    expect(window.localStorage.getItem(GEAR_STATS_EXPANDED_KEY)).toBe('true');
  });

  it('4) tapping cargo item opens bottom-docked dialog with no dim/blur, compare table inside, closes on Esc and [X]', () => {
    const tpl = ITEM_TEMPLATES.find((t) => t.slot === 'main_weapon')!;
    const extra = {
      ...generateItemInstance(
        { templateId: tpl.id, tier: tpl.tier, rarity: 'rare', rollQuality: 80 },
        () => 0.5
      ),
      instanceId: 'inst_cargo_2a',
      locked: false,
      favorited: false,
      isStarter: false,
      isNew: false,
      obtainedAt: 1700000000000,
    };
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, extra],
      },
    });

    renderGear();

    const card = container!.querySelector(
      '[data-testid="inv-card-inst_cargo_2a"]'
    ) as HTMLButtonElement;
    expect(card).not.toBeNull();

    act(() => {
      card.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="gear-detail-dialog"]'
    ) as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('data-dock')).toBe('bottom');
    expect(dialog.getAttribute('aria-modal')).toBe('false');
    expect(dialog.className).not.toContain('backdrop-blur-sm');
    expect(dialog.className).not.toContain('bg-slate-950/75');
    expect(dialog.querySelector('[data-testid="gear-compare-table"]')).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(document.body.querySelector('[data-testid="gear-detail-dialog"]')).toBeNull();

    act(() => {
      card.click();
    });
    const closeBtn = document.body.querySelector(
      '[data-testid="gear-detail-dialog"] button[aria-label]'
    ) as HTMLButtonElement;
    act(() => {
      closeBtn.click();
    });
    expect(document.body.querySelector('[data-testid="gear-detail-dialog"]')).toBeNull();
  });

  it('5) radar rings and glow are scoped inside gear-ship-box', () => {
    const tpl = ITEM_TEMPLATES.find((t) => t.id === 'tpl_rd_hunter')!;
    const radar = {
      ...generateItemInstance(
        { templateId: tpl.id, tier: tpl.tier, rarity: 'epic', rollQuality: 70 },
        () => 0.5
      ),
      instanceId: 'inst_radar_2a',
      locked: false,
      favorited: false,
      isStarter: false,
      isNew: false,
      obtainedAt: 1700000000000,
    };
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, radar],
        gears: {
          ...pilot.gears,
          striker: {
            ...pilot.gears.striker,
            equipped: { ...pilot.gears.striker.equipped, radar: radar.instanceId },
          },
        },
      },
    });

    renderGear();

    const shipBox = container!.querySelector('[data-testid="gear-ship-box"]')!;
    expect(shipBox).not.toBeNull();
    const rings = container!.querySelector('[data-testid="gear-radar-rings"]');
    const glow = container!.querySelector('[data-testid="gear-radar-glow"]');
    expect(rings).not.toBeNull();
    expect(glow).not.toBeNull();
    expect(shipBox.contains(rings)).toBe(true);
    expect(shipBox.contains(glow)).toBe(true);
  });
});
