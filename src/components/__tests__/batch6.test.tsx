// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_SAVE_VERSION, migrateSaveData } from '../../engine/migration';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { BattleSummary, GameEvent } from '../../types/game';
import {
  getBannerBackground,
  sanitizeBannerOpacityPct,
} from '../../utils/bannerStyle';
import { BattleResultDialog } from '../BattleResultDialog';
import { EventToastWatcher } from '../EventToastWatcher';
import { SidebarNav } from '../SidebarNav';
import { StarterSupportAdminBlock } from '../admin/StarterSupportAdminBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function makeSummary(overrides: Partial<BattleSummary> = {}): BattleSummary {
  return {
    outcome: 'victory',
    deployedGearId: 'striker',
    sectorId: 'sec_01',
    rounds: 3,
    expGained: 2690,
    creditsGained: 400,
    warPointsGained: 20,
    baseCaptureBonusWp: 0,
    leveledUp: false,
    previousLevel: 5,
    newLevel: 5,
    statPointsGained: 0,
    battlesToNextLevel: 1,
    unlockedSectorId: null,
    enemiesDestroyed: 4,
    totalEnemies: 4,
    alliesSurviving: 4,
    droppedItems: [],
    ...overrides,
  };
}

describe('TASK BATCH-6 — Starter Support UI, Sidebar, Banner Config', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Batch6Tester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('(1) BattleResultDialog renders Hỗ trợ chiến binh VSS line with 800 + 630 and omits it when total = 0', () => {
    const tVi = (key: TranslationKey, params?: Record<string, string | number>) =>
      translate('vi', key, params);

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: makeSummary({
            starterSupport: {
              hpLost: 400,
              lossPart: 800,
              winPart: 630,
              total: 1430,
              maxLevel: 55,
            },
          }),
          squadSize: 4,
          lang: 'vi',
          t: tVi,
          onOpenReport: () => {},
          onOpenLog: () => {},
          onReturnHangar: () => {},
          onNextSortie: () => {},
        })
      );
    });

    const line = container!.querySelector(
      '[data-testid="battle-result-starter-support"]'
    );
    expect(line?.textContent).toBe(
      'Hỗ trợ chiến binh VSS: +800 EXP (mất 400 HP × 2) · +630 EXP (thắng 1.260 × 50%)'
    );

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: makeSummary({
            starterSupport: {
              hpLost: 0,
              lossPart: 0,
              winPart: 0,
              total: 0,
              maxLevel: 55,
            },
          }),
          squadSize: 4,
          lang: 'vi',
          t: tVi,
          onOpenReport: () => {},
          onOpenLog: () => {},
          onReturnHangar: () => {},
          onNextSortie: () => {},
        })
      );
    });

    expect(
      container!.querySelector('[data-testid="battle-result-starter-support"]')
    ).toBeNull();
  });

  it('(2) Admin StarterSupportAdminBlock edit persists to adminConfig and updates live example lines', () => {
    function Harness() {
      const adminConfig = useGameStore((s) => s.adminConfig);
      const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
      return createElement(StarterSupportAdminBlock, {
        adminConfig,
        adminUpdateConfig,
      });
    }

    act(() => {
      root!.render(createElement(Harness));
    });

    expect(
      container!.querySelector('[data-testid="admin-starter-support-live-cap"]')
        ?.textContent
    ).toBe('Cấp tối đa = 30 + 50 × 50% = 55 (GEAR dưới cấp 55 mới được hỗ trợ)');
    expect(
      container!.querySelector('[data-testid="admin-starter-support-live-exp"]')
        ?.textContent
    ).toBe('Thua mất 400 HP → +800 EXP · Thắng nhận 1.260 EXP → +630 EXP');

    const baseInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-starter-support-base-level"]'
    )!;
    const lossRatioInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-starter-support-loss-hp-ratio"]'
    )!;

    act(() => {
      setInputValue(baseInput, '40');
    });
    act(() => {
      setInputValue(lossRatioInput, '3');
    });

    expect(useGameStore.getState().adminConfig.starterSupport?.baseLevel).toBe(40);
    expect(
      useGameStore.getState().adminConfig.starterSupport?.lossHpRatio
    ).toBe(3);
    expect(
      container!.querySelector('[data-testid="admin-starter-support-live-cap"]')
        ?.textContent
    ).toBe('Cấp tối đa = 40 + 50 × 50% = 65 (GEAR dưới cấp 65 mới được hỗ trợ)');
    expect(
      container!.querySelector('[data-testid="admin-starter-support-live-exp"]')
        ?.textContent
    ).toBe('Thua mất 400 HP → +1.200 EXP · Thắng nhận 1.260 EXP → +630 EXP');
  });

  it('(3) SidebarNav places Thư viện in bottom group after nav list and gives selected hub/library font-bold + active amber color', () => {
    act(() => {
      useGameStore.getState().setActiveTab('gear');
      root!.render(createElement(SidebarNav));
    });

    const mainNav = container!.querySelector('[data-testid="nav-desktop-sidebar"] nav[aria-label="Base navigation"]')!;
    const bottomGroup = container!.querySelector('[data-testid="sidebar-bottom-group"]')!;
    const desktopAircraft = container!.querySelector<HTMLButtonElement>('[data-testid="nav-desktop-aircraft"]')!;
    const desktopLibrary = container!.querySelector<HTMLButtonElement>('[data-testid="nav-desktop-library"]')!;

    expect(mainNav.contains(desktopLibrary)).toBe(false);
    expect(bottomGroup.contains(desktopLibrary)).toBe(true);
    expect(desktopAircraft.className).toContain('font-bold');
    expect(desktopAircraft.className).toContain('border-amber-400/75');
    expect(desktopAircraft.className).toContain('text-amber-300');
    expect(desktopLibrary.className).toContain('font-normal');
    expect(desktopLibrary.className).toContain('text-slate-400');

    act(() => {
      desktopLibrary.click();
    });

    const aircraftAfter = container!.querySelector<HTMLButtonElement>('[data-testid="nav-desktop-aircraft"]')!;
    const libraryAfter = container!.querySelector<HTMLButtonElement>('[data-testid="nav-desktop-library"]')!;
    expect(libraryAfter.className).toContain('font-bold');
    expect(libraryAfter.className).toContain('border-amber-400/75');
    expect(libraryAfter.className).toContain('bg-amber-500/10');
    expect(aircraftAfter.className).toContain('font-normal');
  });

  it('(4) EventToastWatcher auto-dismisses after default 5s via fake timers and shows next queued toast at top-center', () => {
    vi.useFakeTimers();
    const makeEv = (id: string, nameVi: string): GameEvent => ({
      id,
      nameVi,
      nameEn: nameVi,
      descriptionVi: nameVi,
      descriptionEn: nameVi,
      iconId: 'star',
      enabled: true,
      modifiers: [],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 10,
    });

    act(() => {
      root!.render(createElement(EventToastWatcher));
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    act(() => {
      const existing = useGameStore.getState().adminConfig.events ?? [];
      useGameStore.getState().adminUpdateConfig({
        events: [
          ...existing,
          makeEv('b6_ev_1', 'Sự kiện 1'),
          makeEv('b6_ev_2', 'Sự kiện 2'),
        ],
      });
    });

    const toast1 = container!.querySelector<HTMLElement>('[data-testid="event-toast"]')!;
    expect(toast1).not.toBeNull();
    expect(toast1.textContent).toContain('Sự kiện 1');
    expect(toast1.className).toContain('bottom-[calc(4.75rem+env(safe-area-inset-bottom))]');
    expect(toast1.className).toContain('left-1/2');
    expect(toast1.style.backgroundColor).toBe('rgba(15, 23, 42, 0.8)');

    act(() => {
      vi.advanceTimersByTime(4900);
    });
    expect(
      container!.querySelector('[data-testid="event-toast"]')?.textContent
    ).toContain('Sự kiện 1');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    const toast2 = container!.querySelector('[data-testid="event-toast"]');
    expect(toast2?.textContent).toContain('Sự kiện 2');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();
  });

  it('(5) bannerOpacityPct sanitizes (default 80, 150 -> 100), getBannerBackground sets alpha, and bannerDefaultsV1 upgrades 10->5 once', () => {
    expect(sanitizeBannerOpacityPct(undefined)).toBe(80);
    expect(sanitizeBannerOpacityPct(150)).toBe(100);
    expect(sanitizeBannerOpacityPct(-20)).toBe(0);
    expect(getBannerBackground(80)).toBe('rgba(15, 23, 42, 0.8)');
    expect(getBannerBackground(150, '11, 24, 20')).toBe('rgba(11, 24, 20, 1)');

    const st = useGameStore.getState();
    const migratedFrom10 = migrateSaveData(
      {
        ...st,
        adminConfig: {
          ...st.adminConfig,
          noticeDurationSec: 10,
          bannerDefaultsV1: undefined,
          ui: undefined,
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(migratedFrom10.adminConfig.noticeDurationSec).toBe(5);
    expect(migratedFrom10.adminConfig.bannerDefaultsV1).toBe(true);
    expect(migratedFrom10.adminConfig.ui?.bannerOpacityPct).toBe(80);

    const keptCustom7 = migrateSaveData(
      {
        ...st,
        adminConfig: {
          ...st.adminConfig,
          noticeDurationSec: 7,
          bannerDefaultsV1: undefined,
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(keptCustom7.adminConfig.noticeDurationSec).toBe(7);
  });
});
