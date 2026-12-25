// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateItemInstance } from '../../engine/equipment';
import { createFreshCampaignState } from '../../engine/migration';
import { formatItemTraitsList } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { GarageView } from '../GarageView';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('RadarPilot', 'striker', makeRng(1)),
    language: 'vi',
  });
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
  if (container) {
    container.remove();
    container = null;
  }
});

describe('TASK RAD1b — GEAR live Radar tile + Accuracy / Stealth UI text', () => {
  it('1) radar tile renders empty / filled and tap selects the radar slot while Extender tiles stay locked', () => {
    act(() => {
      root!.render(createElement(GearView));
    });

    const emptyDesktopRadar = container!.querySelector(
      '[data-testid="gear-slot-tile-desktop-radar"]'
    ) as HTMLButtonElement;
    expect(emptyDesktopRadar).not.toBeNull();
    expect(emptyDesktopRadar.disabled).toBe(false);
    expect(emptyDesktopRadar.getAttribute('data-locked')).toBe('false');
    expect(emptyDesktopRadar.textContent).toContain('RADAR');
    expect(emptyDesktopRadar.textContent).toContain('—');

    const extCollapsed = container!.querySelector(
      '[data-testid="gear-ext-locked-collapsed"]'
    ) as HTMLElement;
    expect(extCollapsed).not.toBeNull();
    expect(extCollapsed.textContent).toContain('Ext 1-5');

    // Equip a radar item and verify filled tile + tap selection opens detail panel
    const hunter = generateItemInstance(
      { templateId: 'tpl_rd_hunter', rarity: 'epic', requiredLevel: 1, rollQuality: 72 },
      makeRng(2)
    );
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, hunter],
        gears: {
          ...pilot.gears,
          striker: {
            ...pilot.gears.striker,
            equipped: { ...pilot.gears.striker.equipped, radar: hunter.instanceId },
          },
        },
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    const filledDesktopRadar = container!.querySelector(
      '[data-testid="gear-slot-tile-desktop-radar"]'
    ) as HTMLButtonElement;
    expect(filledDesktopRadar.textContent).toContain('72%');

    act(() => {
      filledDesktopRadar.click();
    });
    expect(filledDesktopRadar.className).toContain('border-sky-400');
    expect(document.body.querySelector('[data-testid="detail-unequip-shortcut"]')).not.toBeNull();
  });

  it('2) formatItemTraitsList returns accuracy and stealth lines in vi and en', () => {
    const hunter = generateItemInstance(
      { templateId: 'tpl_rd_hunter', rarity: 'epic', rollQuality: 50 },
      makeRng(3)
    );
    const viLines = formatItemTraitsList('vi', hunter);
    const enLines = formatItemTraitsList('en', hunter);

    expect(viLines).toContain('Chính xác +8%');
    expect(viLines).not.toContain('Dò tàng hình');
    expect(enLines).toContain('Accuracy +8%');
    expect(enLines).not.toContain('Stealth detect');
  });

  it('3) accuracy row and stealth chip are hidden at 0 and shown with a radar equipped in GearView and GarageView', () => {
    act(() => {
      root!.render(createElement(GearView));
    });
    act(() => {
      (container!.querySelector('[data-testid="gear-stats-toggle"]') as HTMLButtonElement).click();
    });
    expect(container!.querySelector('[data-testid="gear-derived-accuracy"]')?.textContent).toContain('0%');
    expect(container!.querySelector('[data-testid="gear-stealth-detect-chip"]')?.textContent).toContain('0');

    act(() => {
      root!.render(createElement(GarageView));
    });
    const baseGarageAcc = container!.querySelector(
      '[data-testid="garage-derived-accuracy"]'
    );
    expect(baseGarageAcc?.textContent).toContain('Chính xác');
    expect(baseGarageAcc?.textContent).toContain('0%');
    expect(container!.querySelector('[data-testid="garage-stealth-detect-chip"]')).toBeNull();

    const hunter = generateItemInstance(
      { templateId: 'tpl_rd_hunter', rarity: 'epic', requiredLevel: 1, rollQuality: 50 },
      makeRng(4)
    );
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, hunter],
        gears: {
          ...pilot.gears,
          striker: {
            ...pilot.gears.striker,
            equipped: { ...pilot.gears.striker.equipped, radar: hunter.instanceId },
          },
        },
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });
    const gearAcc = container!.querySelector('[data-testid="gear-derived-accuracy"]');
    const gearChip = container!.querySelector('[data-testid="gear-stealth-detect-chip"]');
    expect(gearAcc?.textContent).toContain('Chính xác');
    expect(gearAcc?.textContent).toContain('8%');
    expect(gearAcc?.getAttribute('title')).toBe('Giảm né tránh của mục tiêu 8 điểm');
    expect(gearChip?.textContent).toContain('0');

    act(() => {
      root!.render(createElement(GarageView));
    });
    const garageAcc = container!.querySelector('[data-testid="garage-derived-accuracy"]');
    const garageChip = container!.querySelector('[data-testid="garage-stealth-detect-chip"]');
    expect(garageAcc?.textContent).toContain('Chính xác');
    expect(garageAcc?.textContent).toContain('8%');
    expect(garageChip).toBeNull();
  });

  it('4) equip preview shows delta for accuracy when selecting an unequipped radar item', () => {
    const hunter = generateItemInstance(
      { templateId: 'tpl_rd_hunter', rarity: 'epic', requiredLevel: 1, rollQuality: 50 },
      makeRng(5)
    );
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        inventory: [...pilot.inventory, hunter],
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });
    expect(container!.querySelector('[data-testid="gear-derived-accuracy"]')).toBeNull();

    const card = container!.querySelector(
      `[data-testid="inv-card-${hunter.instanceId}"]`
    ) as HTMLButtonElement;
    expect(card).not.toBeNull();
    act(() => {
      card.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="gear-detail-dialog"]'
    ) as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Chính xác +8%');
    expect(dialog.querySelector('[data-testid="gear-compare-table"]')).not.toBeNull();
  });

  it('5) cargo tab RADAR is present from EQUIPMENT_SLOTS', () => {
    act(() => {
      root!.render(createElement(GearView));
    });

    const buttons = Array.from(container!.querySelectorAll('button'));
    const radarTab = buttons.find((b) => b.textContent?.includes('RADAR') && b.textContent?.includes('(0)'));
    expect(radarTab).toBeDefined();
  });
});
