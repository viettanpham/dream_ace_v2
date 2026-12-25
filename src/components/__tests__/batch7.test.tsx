// @vitest-environment jsdom
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getGarageUnlockCost } from '../../data/balance';
import { MECH_CLASS_LIST } from '../../data/classes';
import { useGameStore } from '../../store/useGameStore';
import { GarageView } from '../GarageView';
import { GearView } from '../GearView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  localStorage.clear();
  useGameStore.getState().startCampaign('ACE-B7');
  useGameStore.setState({ language: 'vi', activeTab: 'garage' });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  vi.restoreAllMocks();
});

describe('TASK BATCH-7 — CHAR-UI-1 (GearChooserBar + slim GarageView)', () => {
  it('(a) GearView renders GearChooserBar with one chip per class and selected chip has selected style', () => {
    act(() => {
      root!.render(createElement(GearView));
    });

    const bar = container!.querySelector('[data-testid="gear-chooser-bar"]')!;
    expect(bar).not.toBeNull();
    expect(bar.textContent).toContain('(1/4)');
    act(() => {
      (bar.querySelector('[data-testid="gear-chooser-toggle"]') as HTMLButtonElement).click();
    });

    for (const cls of MECH_CLASS_LIST) {
      const chip = bar!.querySelector(`[data-testid="gear-chooser-chip-${cls.id}"]`);
      expect(chip).not.toBeNull();
    }

    const activeId = useGameStore.getState().pilot.activeGearId;
    const selectedChip = bar!.querySelector(
      `[data-testid="gear-chooser-chip-${activeId}"]`
    )!;
    expect(selectedChip.getAttribute('data-selected')).toBe('true');
    expect(selectedChip.className).toContain('border-amber-400');
    expect(selectedChip.className).toContain('font-bold');
  });

  it('(b) clicking an owned chip calls selectActiveGear, and a locked chip shows its price in CR', () => {
    const pilot = useGameStore.getState().pilot;
    const origSelect = useGameStore.getState().selectActiveGear;
    const selectSpy = vi.fn(origSelect);
    useGameStore.setState({
      selectActiveGear: selectSpy,
      pilot: {
        ...pilot,
        gears: {
          ...pilot.gears,
          interceptor: { ...pilot.gears.interceptor, owned: true },
        },
      },
    });

    act(() => {
      root!.render(createElement(GearView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="gear-chooser-toggle"]'
        ) as HTMLButtonElement
      ).click();
    });

    const ownedChip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="gear-chooser-chip-interceptor"]'
    )!;
    expect(ownedChip.textContent).toContain('Lv 1');
    act(() => {
      ownedChip.click();
    });
    expect(selectSpy).toHaveBeenCalledTimes(1);
    expect(selectSpy).toHaveBeenCalledWith('interceptor');

    const expectedCost = getGarageUnlockCost(2).toLocaleString();
    const lockedChip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="gear-chooser-chip-support"]'
    )!;
    expect(lockedChip.textContent).toContain(`${expectedCost} CR`);
  });

  it('(c) GarageView removes roster section and shows "GEAR đang dùng" bar with button opening GEAR tab', () => {
    act(() => {
      root!.render(createElement(GarageView));
    });

    expect(container!.textContent).not.toContain('Danh sách Gear (');
    expect(container!.textContent).not.toContain('Chọn Gear');

    const bar = container!.querySelector('[data-testid="garage-active-gear-bar"]');
    expect(bar).not.toBeNull();
    expect(bar!.textContent).toContain('GEAR đang dùng:');
    expect(bar!.textContent).toContain('Đổi GEAR ở menu GEAR');

    const goBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="garage-go-gear-btn"]'
    )!;
    expect(goBtn).not.toBeNull();
    act(() => {
      goBtn.click();
    });
    expect(useGameStore.getState().activeTab).toBe('gear');
  });

  it('(d) stat detail rows are hidden until "Chi tiết" is toggled and aria-expanded flips', () => {
    act(() => {
      root!.render(createElement(GarageView));
    });

    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="total-stats-detail-toggle"]'
    )!;
    expect(toggle).not.toBeNull();
    expect(toggle.textContent).toContain('Chi tiết');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    expect(
      container!.querySelector('[data-testid="total-stats-compact"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="total-stats-legend"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="total-stat-row-attack"]')
    ).toBeNull();

    act(() => {
      toggle.click();
    });

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      container!.querySelector('[data-testid="total-stats-legend"]')
    ).not.toBeNull();
    const atkRow = container!.querySelector<HTMLButtonElement>(
      '[data-testid="total-stat-row-attack"]'
    )!;
    expect(atkRow).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="total-stat-detail-attack"]')
    ).toBeNull();

    act(() => {
      atkRow.click();
    });
    expect(
      container!.querySelector('[data-testid="total-stat-detail-attack"]')
    ).not.toBeNull();
  });
});
