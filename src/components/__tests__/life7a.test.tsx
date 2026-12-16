// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodeById } from '../../data/maps';
import { computeBaseLifeMonthlyCredits } from '../../engine/baseEconomy';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, WorldNewsEntry } from '../../types/game';
import { MapView } from '../MapView';
import { BaseScreen } from '../base/BaseScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLifeState(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 12400,
    supply: 70,
    score: 32,
    traits: ['vanh_dai_tieu_hanh_tinh', 'nga_ba_thuong_mai'],
    fund: 8500,
    garrison: { ready: 6, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function enableLifeSwitches(): void {
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.security = true;
  baseLife.switches.traits = true;
  baseLife.switches.economy = true;
  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      baseLife,
    },
  }));
}

function ensureSectionOpen(container: HTMLElement, sectionId: string): void {
  const toggle = container.querySelector(
    `[data-testid="base-section-toggle-${sectionId}"]`
  ) as HTMLButtonElement | null;
  expect(toggle).not.toBeNull();
  if (toggle && toggle.getAttribute('aria-expanded') !== 'true') {
    act(() => {
      toggle.click();
    });
  }
}

describe('TASK LIFE-7a — BaseScreen shell + Tổng quan tab', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setActiveTab('map');
    useGameStore.getState().selectSector('aegis_relay');
    enableLifeSwitches();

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

  it('1) opens from the map button, closes with Esc and back button, and blocks non-allied / leaving map', () => {
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          unlockedSectorIds: Array.from(
            new Set([...s.pilot.unlockedSectorIds, 'iron_citadel'])
          ),
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState(),
            },
            iron_citadel: {
              ...s.pilot.baseStates.iron_citadel,
              faction: 'hostile',
              life: makeLifeState({ score: 80 }),
            },
          },
        },
      }));
      root.render(
        createElement('div', null, createElement(MapView), createElement(BaseScreen))
      );
    });

    expect(container.querySelector('[data-testid="base-screen-overlay"]')).toBeNull();

    // Open via MapView "Vào căn cứ" button
    const enterBtn = container.querySelector(
      '[data-testid="map-enter-base-btn"]'
    ) as HTMLButtonElement | null;
    expect(enterBtn).not.toBeNull();
    act(() => {
      enterBtn?.click();
    });

    expect(useGameStore.getState().openBaseScreenId).toBe('aegis_relay');
    expect(container.querySelector('[data-testid="base-screen-overlay"]')).not.toBeNull();

    // Close with Esc
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();
    expect(container.querySelector('[data-testid="base-screen-overlay"]')).toBeNull();

    // Re-open via map button and close with "← Bản đồ"
    act(() => {
      (
        container.querySelector(
          '[data-testid="map-enter-base-btn"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(container.querySelector('[data-testid="base-screen-overlay"]')).not.toBeNull();

    const backBtn = container.querySelector(
      '[data-testid="base-screen-back-btn"]'
    ) as HTMLButtonElement | null;
    expect(backBtn?.textContent).toContain('← Bản đồ');
    act(() => {
      backBtn?.click();
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();

    // Opening a hostile base or base without life must NOT render and clears openBaseScreenId
    act(() => {
      useGameStore.getState().openBaseScreen('iron_citadel');
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();
    expect(container.querySelector('[data-testid="base-screen-overlay"]')).toBeNull();

    // Leaving the map or losing allied status closes an open BaseScreen
    act(() => {
      useGameStore.getState().openBaseScreen('aegis_relay');
    });
    expect(container.querySelector('[data-testid="base-screen-overlay"]')).not.toBeNull();

    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'hostile',
            },
          },
        },
      }));
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();

    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
            },
          },
        },
      }));
      useGameStore.getState().openBaseScreen('aegis_relay');
    });
    expect(useGameStore.getState().openBaseScreenId).toBe('aegis_relay');

    act(() => {
      useGameStore.setState({ activeTab: 'gear' });
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();
  });

  it('2) header shows tier stars, trait chips with effect tooltip, security chip with score, and only Tổng quan tab', () => {
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState({
                tier: 3,
                score: 32,
                traits: ['vanh_dai_tieu_hanh_tinh', 'mat_khuat_hanh_tinh'],
              }),
            },
          },
        },
        openBaseScreenId: 'aegis_relay',
      }));
      root.render(createElement(BaseScreen));
    });

    const tierEl = container.querySelector('[data-testid="base-screen-tier"]');
    expect(tierEl?.textContent).toBe('★ Cấp 1 Tiền đồn');

    const baseTypeEl = container.querySelector('[data-testid="base-screen-basetype"]');
    expect(baseTypeEl?.textContent).toBe('Trạm tiếp sóng');

    const secChip = container.querySelector('[data-testid="base-screen-security-chip"]');
    expect(secChip?.textContent).toContain('An toàn (32/100)');

    // Collapsible sections replaced the old tab bar ("Vị trí, an ninh & tin tức" + "Quỹ căn cứ" hold Tổng quan content)
    const sectionToggles = container.querySelectorAll('[data-testid^="base-section-toggle-"]');
    expect(sectionToggles.length).toBeGreaterThanOrEqual(1);
    expect(
      container.querySelector('[data-testid="base-section-toggle-overview_info"]')?.textContent
    ).toContain('Vị trí, an ninh & tin tức');
    expect(
      container.querySelector('[data-testid="base-section-toggle-fund"]')?.textContent
    ).toContain('Quỹ căn cứ');

    // Trait chips + tap tooltip listing effects
    const traitChip = container.querySelector(
      '[data-testid="base-screen-trait-vanh_dai_tieu_hanh_tinh"]'
    ) as HTMLButtonElement | null;
    expect(traitChip?.textContent).toBe('Vành đai tiểu hành tinh');
    expect(
      container.querySelector('[data-testid="base-screen-trait-tooltip-vanh_dai_tieu_hanh_tinh"]')
    ).toBeNull();

    act(() => {
      traitChip?.click();
    });
    const tooltip = container.querySelector(
      '[data-testid="base-screen-trait-tooltip-vanh_dai_tieu_hanh_tinh"]'
    );
    expect(tooltip).not.toBeNull();
    expect(tooltip?.textContent).toContain('Thủ %: +10%');
    expect(tooltip?.textContent).toContain('Cướp biển x: 0.5x');
  });

  it('3) overview displays Khiên/HP/An ninh/Tiếp tế bars, Dân line, Quỹ căn cứ + monthly split, and max 5 base news lines', () => {
    const worldNews: WorldNewsEntry[] = [
      { day: 1, kind: 'supply_low', sectorId: 'aegis_relay', params: { supply: 20 } },
      { day: 2, kind: 'supply_low', sectorId: 'other_sector_x', params: { supply: 15 } },
      { day: 3, kind: 'pop_milestone', sectorId: 'aegis_relay', params: { toPct: 25, pop: 6250 } },
      { day: 4, kind: 'security_band', sectorId: 'aegis_relay', params: { fromBand: 'an_toan', toBand: 'binh_thuong', score: 32 } },
      { day: 5, kind: 'skirmish', sectorId: 'frontier_node', otherId: 'aegis_relay', params: { winner: 'allied', shieldLost: 0 } },
      { day: 6, kind: 'garrison', sectorId: 'aegis_relay', params: { damaged: 2, lost: 1 } },
      { day: 7, kind: 'economy', sectorId: 'aegis_relay', params: { type: 'desertion' } },
    ];

    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldNews,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              status: 'operational',
              siegeShield: 750,
              siegeHp: 450,
              life: makeLifeState({
                tier: 3,
                pop: 12400,
                supply: 70,
                score: 32,
                traits: [],
                fund: 8500,
              }),
            },
          },
        },
        openBaseScreenId: 'aegis_relay',
      }));
      root.render(createElement(BaseScreen));
    });

    ensureSectionOpen(container, 'overview_info');
    ensureSectionOpen(container, 'fund');

    // Bars widths match siege / security / supply
    const shieldBar = container.querySelector('[data-testid="base-overview-shield-bar"]') as HTMLElement;
    const hpBar = container.querySelector('[data-testid="base-overview-hp-bar"]') as HTMLElement;
    const secBar = container.querySelector('[data-testid="base-overview-security-bar"]') as HTMLElement;
    const supplyBar = container.querySelector('[data-testid="base-overview-supply-bar"]') as HTMLElement;

    expect(shieldBar.style.width).toBe('75%');
    expect(hpBar.style.width).toBe('75%');
    expect(secBar.style.width).toBe('32%');
    expect(supplyBar.style.width).toBe('70%');

    // Population line (effectiveTier 1 with empty buildings -> tiers[0].popCap)
    const tier1Cap = DEFAULT_BASE_LIFE_CONFIG.tiers[0].popCap.toLocaleString('vi-VN');
    const popLine = container.querySelector('[data-testid="base-overview-pop-line"]')?.textContent ?? '';
    expect(popLine).toContain(`Dân 12.400 / ${tier1Cap}`);
    expect(popLine).toMatch(/\([+-]?\d+,\d+%\/ngày\)/);

    // Fund + monthly income split
    const state = useGameStore.getState();
    const sector = getMapNodeById('aegis_relay')!;
    const baseState = state.pilot.baseStates.aegis_relay;
    const cfg = state.adminConfig.baseLife ?? DEFAULT_BASE_LIFE_CONFIG;
    const totalMonthly = computeBaseLifeMonthlyCredits(sector, baseState, cfg);
    const expectedBaseShare = Math.round((totalMonthly * cfg.economy.splitBasePct) / 100);

    expect(container.querySelector('[data-testid="base-overview-fund"]')?.textContent).toBe(
      'Quỹ căn cứ 8.500 CR'
    );
    expect(
      container.querySelector('[data-testid="base-overview-income-split"]')?.textContent
    ).toBe(`+${expectedBaseShare.toLocaleString('vi-VN')}/tháng`);

    // News: filtered to aegis_relay (sectorId or otherId), newest 5 only -> day 7, 6, 5, 4, 3 (excludes day 1 and day 2)
    const newsItems = Array.from(
      container.querySelectorAll('[data-testid^="base-overview-news-item-"]')
    );
    expect(newsItems.length).toBe(5);
    expect(newsItems[0].textContent).toContain('08/01/2150');
    expect(newsItems[4].textContent).toContain('04/01/2150');
    expect(newsItems.some((el) => el.textContent?.includes('02/01/2150'))).toBe(false);
    expect(newsItems.some((el) => el.textContent?.includes('other_sector_x'))).toBe(false);
  });
});
