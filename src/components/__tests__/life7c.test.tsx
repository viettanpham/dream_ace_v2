// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseScreen } from '../base/BaseScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLifeState(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3, // Tier 3 slots = 4
    pop: 12000,
    supply: 70,
    score: 32,
    traits: [],
    fund: 10000,
    garrison: { ready: 4, damagedUntil: [] }, // crew = 200 -> available = 11800
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 2, doneDay: null, prebuilt: true }],
    lastUpdateDay: 5,
    buildsStarted: 0,
    ...overrides,
  };
}

function setBuildingSwitch(opts: {
  buildingsEnabled?: boolean;
  customCapitalOnlyId?: boolean;
  customHighMinTierId?: boolean;
  customNotForCapitalId?: boolean;
} = {}): void {
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.economy = true;
  baseLife.switches.buildings = opts.buildingsEnabled ?? true;

  if (
    opts.customCapitalOnlyId ||
    opts.customHighMinTierId ||
    opts.customNotForCapitalId
  ) {
    const extra = [...DEFAULT_BASE_BUILDINGS];
    if (opts.customCapitalOnlyId) {
      extra.push({
        id: 'vien_nghien_cuu',
        nameVi: 'Viện nghiên cứu',
        nameEn: 'Research Institute',
        maxLevel: 1,
        minTier: 1,
        capitalOnly: true,
        costByLevel: [4000],
        effectsByLevel: [{ incomePct: 10 }],
      });
    }
    if (opts.customHighMinTierId) {
      extra.push({
        id: 'phao_hang_nang',
        nameVi: 'Pháo hạng nặng',
        nameEn: 'Heavy Turret',
        maxLevel: 1,
        minTier: 4,
        capitalOnly: false,
        costByLevel: [4000],
        effectsByLevel: [{ defPct: 15 }],
      });
    }
    if (opts.customNotForCapitalId) {
      extra.push({
        id: 'tien_don_ngoai_vi',
        nameVi: 'Tiền đồn ngoại vi',
        nameEn: 'Frontier Outpost',
        maxLevel: 1,
        minTier: 1,
        capitalOnly: false,
        notForCapital: true,
        costByLevel: [4000],
        effectsByLevel: [{ defPct: 10 }],
      });
    }
    baseLife.buildings.catalog = extra;
  }

  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      baseLife,
    },
  }));
}

function openBuildingsTab(
  sectorId: 'aegis_relay' | 'iron_citadel',
  lifeOverrides: Partial<BaseLifeState> = {},
  extraPilot: { credits?: number; worldDay?: number } = {}
): void {
  useGameStore.setState((s) => ({
    pilot: {
      ...s.pilot,
      credits: extraPilot.credits ?? 8000,
      worldClock: {
        ...s.pilot.worldClock,
        worldDay: extraPilot.worldDay ?? 5,
      },
      baseStates: {
        ...s.pilot.baseStates,
        [sectorId]: {
          ...s.pilot.baseStates[sectorId],
          faction: 'allied',
          life: makeLifeState(lifeOverrides),
        },
      },
    },
    openBaseScreenId: sectorId,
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

function ensureBuildingsFullOpen(container: HTMLElement): void {
  ensureSectionOpen(container, 'buildings');
  if (!container.querySelector('[data-testid="base-buildings-full"]')) {
    const showAllBtn = container.querySelector(
      '[data-testid="base-buildings-toggle-all"]'
    ) as HTMLButtonElement | null;
    expect(showAllBtn).not.toBeNull();
    act(() => {
      showAllBtn?.click();
    });
  }
}

describe('TASK LIFE-7c — BaseScreen "Công trình" tab', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setActiveTab('map');
    setBuildingSwitch({
      buildingsEnabled: true,
      customCapitalOnlyId: true,
      customHighMinTierId: true,
      customNotForCapitalId: true,
    });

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

  it('1) empty slot opens build list filtered by tier and capital rules, and hides controls when switch is OFF', () => {
    act(() => {
      openBuildingsTab('aegis_relay', {
        tier: 2, // Tier 2 slots = 3; effective tier 2 < minTier 4
        buildings: [{ id: 'khu_dan_cu', level: 2, doneDay: null, prebuilt: true }],
      });
      root.render(createElement(BaseScreen));
    });

    const buildingsToggle = container.querySelector(
      '[data-testid="base-section-toggle-buildings"]'
    ) as HTMLButtonElement | null;
    expect(buildingsToggle?.textContent).toContain('Công trình');
    ensureBuildingsFullOpen(container);

    // Staff line & slots line & built prebuilt card
    expect(
      container.querySelector('[data-testid="buildings-staff-line"]')?.textContent
    ).toBe('Nhân sự: 400 / 11.800 dân đang làm việc');
    expect(
      container.querySelector('[data-testid="buildings-slots-line"]')?.textContent
    ).toBe('Ô xây: 1/2');
    expect(
      container.querySelector('[data-testid="building-prebuilt-tag-khu_dan_cu"]')
        ?.textContent
    ).toBe('Có sẵn');

    // Click "+ Xây" on empty slot #1 -> dialog hides capitalOnly & minTier > 1
    act(() => {
      (
        container.querySelector(
          '[data-testid="building-empty-add-btn-1"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container.querySelector('[data-testid="buildings-build-dialog"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-ben_tau"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-mo_rong"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-tien_don_ngoai_vi"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-vien_nghien_cuu"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-phao_hang_nang"]')
    ).toBeNull();

    // Capital hides not_for_capital ('tien_don_ngoai_vi') and allows capitalOnly ('vien_nghien_cuu')
    act(() => {
      openBuildingsTab('iron_citadel', {
        tier: 5,
        buildings: [],
      });
    });
    ensureBuildingsFullOpen(container);
    act(() => {
      (
        container.querySelector(
          '[data-testid="building-empty-add-btn-0"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container.querySelector('[data-testid="build-dialog-row-vien_nghien_cuu"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="build-dialog-row-tien_don_ngoai_vi"]')
    ).toBeNull();

    // Switch OFF -> single line, no buttons
    act(() => {
      setBuildingSwitch({ buildingsEnabled: false });
    });
    expect(
      container.querySelector('[data-testid="buildings-switch-off-msg"]')?.textContent
    ).toBe('Chưa bật công trình căn cứ');
    expect(
      container.querySelector('[data-testid="base-buildings-tab"] button')
    ).toBeNull();
  });

  it('2) starting a build closes the dialog, shows result text and remaining progress duration', () => {
    act(() => {
      openBuildingsTab(
        'aegis_relay',
        {
          tier: 3, // 4 slots
          fund: 10000,
          buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
          buildsStarted: 0, // 50% discount on 30 days -> 15 days
        },
        { worldDay: 5, credits: 8000 }
      );
      root.render(createElement(BaseScreen));
    });
    ensureBuildingsFullOpen(container);

    act(() => {
      (
        container.querySelector(
          '[data-testid="building-empty-add-btn-1"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container.querySelector(
          '[data-testid="build-dialog-base-btn-ben_tau"]'
        ) as HTMLButtonElement
      ).click();
    });

    // Dialog closes & result line appears
    expect(
      container.querySelector('[data-testid="buildings-build-dialog"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="buildings-action-result"]')?.textContent
    ).toBe('Đã bắt đầu xây Bến tàu');

    // Progress card rendered with remaining duration (doneDay = 5 + 15 = 20 -> còn 15 ngày)
    expect(
      container.querySelector('[data-testid="building-progress-text-ben_tau"]')
        ?.textContent
    ).toBe('Đang xây · còn 15 ngày');
    expect(
      container.querySelector('[data-testid="building-cancel-btn-ben_tau"]')
    ).not.toBeNull();
  });

  it('3) cancel refunds 50% to the original payer (base fund / commander wallet) and frees the slot', () => {
    act(() => {
      openBuildingsTab(
        'aegis_relay',
        {
          tier: 3, // 4 slots
          fund: 4000,
          buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
          buildsStarted: 0,
        },
        { worldDay: 5, credits: 6000 }
      );
      root.render(createElement(BaseScreen));
    });
    ensureBuildingsFullOpen(container);

    // Start ben_tau (3000 CR) paid from commander wallet: 6000 -> 3000
    act(() => {
      (
        container.querySelector(
          '[data-testid="building-empty-add-btn-1"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container.querySelector(
          '[data-testid="build-dialog-cmd-btn-ben_tau"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(useGameStore.getState().pilot.credits).toBe(3000);
    expect(
      container.querySelector('[data-testid="buildings-slots-line"]')?.textContent
    ).toBe('Ô xây: 2/2');

    // Cancel refunds 50% (1500 CR) back to commander wallet: 3000 -> 4500, slot freed (1/2)
    act(() => {
      (
        container.querySelector(
          '[data-testid="building-cancel-btn-ben_tau"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(useGameStore.getState().pilot.credits).toBe(4500);
    expect(useGameStore.getState().pilot.baseStates.aegis_relay.life!.fund).toBe(4000);
    expect(
      container.querySelector('[data-testid="building-card-ben_tau"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="buildings-slots-line"]')?.textContent
    ).toBe('Ô xây: 1/2');
    expect(
      container.querySelector('[data-testid="building-empty-add-btn-1"]')
    ).not.toBeNull();
  });
});
