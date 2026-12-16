// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import {
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
  orderMove,
} from '../../engine/fleets';
import { moveBaseGear } from '../../engine/travel';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, Fleet, WorldNewsEntry } from '../../types/game';
import { BaseScreen } from '../base/BaseScreen';

const { orderMoveMock, moveBaseGearMock } = vi.hoisted(() => ({
  orderMoveMock: vi.fn<typeof orderMove>(),
  moveBaseGearMock: vi.fn<typeof moveBaseGear>(),
}));

vi.mock('../../engine/fleets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/fleets')>();
  orderMoveMock.mockImplementation((...args) => actual.orderMove(...args));
  return {
    ...actual,
    orderMove: orderMoveMock,
  };
});

vi.mock('../../engine/travel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/travel')>();
  moveBaseGearMock.mockImplementation((...args) => actual.moveBaseGear(...args));
  return {
    ...actual,
    moveBaseGear: moveBaseGearMock,
  };
});

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 65,
    traits: [],
    fund: 12400,
    fundWp: 50,
    localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    garrison: { ready: 6, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 8, damagedUntil: [], restUntil: [] },
    buildings: [
      { id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true },
      { id: 'doanh_trai', level: 1, doneDay: null, prebuilt: false },
    ],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makePostedFleet(sectorId: string): Fleet {
  return {
    id: 'fleet_phoenix',
    faction: 'ally',
    name: 'VSS-Phoenix',
    flagship: 'cruiser',
    admiralId: 'adm_nguyen_hue',
    role: 'defend',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { defend: 100, assault: 30, patrol: 20, pirate: 10 },
    autoOrders: false,
  };
}

describe('TASK BR-24 — Base screen v2 part 2', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    orderMoveMock.mockClear();
    moveBaseGearMock.mockClear();

    const s = useGameStore.getState();
    s.resetCampaign();
    s.startCampaign('Commander', 'striker');
    s.setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.missions = true;
    baseLife.switches.buildings = true;
    baseLife.switches.economy = true;
    baseLife.switches.garrison = true;
    const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nation.switches.managers = true;

    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
        nation,
        fleets: DEFAULT_FLEETS_CONFIG,
      },
    }));

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('(a) forces table rows incl. a posted fleet with "Theo" values; editing base layer marks "Chỉ huy" and [Về mặc định] restores', () => {
    const s = useGameStore.getState();
    const alliedNodes = getMapNodes().filter(
      (n) => s.pilot.baseStates[n.id]?.faction === 'allied'
    );
    const alliedId = alliedNodes[0]?.id ?? 'sector_1';

    const fleetsState = createInitialPilotFleets(s.pilot, DEFAULT_FLEETS_CONFIG);
    fleetsState.ally = [makePostedFleet(alliedId)];

    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: alliedId,
      pilot: {
        ...st.pilot,
        fleets: fleetsState,
        baseStates: {
          ...st.pilot.baseStates,
          [alliedId]: {
            ...st.pilot.baseStates[alliedId],
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });

    // Pool bar labelled segments
    expect(
      container.querySelector('[data-testid="forces-pool-label-ready"]')?.textContent
    ).toContain('Sẵn sàng: 20');
    expect(
      container.querySelector('[data-testid="forces-commit-row-local"]')?.textContent
    ).toContain('Đội phòng thủ căn cứ (4)');
    expect(
      container.querySelector('[data-testid="forces-commit-row-garrison"]')?.textContent
    ).toContain('Đội đồn trú (6)');
    expect(
      container.querySelector('[data-testid="forces-commit-row-orbital"]')?.textContent
    ).toContain('Đội quỹ đạo (2)');
    expect(
      container.querySelector('[data-testid="forces-commit-row-patrol"]')?.textContent
    ).toContain('Đội tuần tra (8)');

    // Posted fleet row + Theo label
    const fleetRow = container.querySelector(
      '[data-testid="forces-commit-row-fleet-fleet_phoenix"]'
    );
    expect(fleetRow?.textContent).toContain('Hạm đội VSS-Phoenix (20)');
    expect(fleetRow?.textContent).toContain('Đô đốc');
    expect(fleetRow?.textContent).toContain('vai Phòng thủ');
    expect(fleetRow?.textContent).toContain('Theo Hạm đội');

    // Priority rule
    expect(
      container.querySelector('[data-testid="forces-priority-rule"]')?.textContent
    ).toContain('Ưu tiên: Hạm đội > Căn cứ > Quốc gia > Admin');

    // Initial base layer Theo is Admin
    expect(
      container.querySelector('[data-testid="forces-commit-cell-garrison-defend"]')?.textContent
    ).toContain('Theo Admin');

    // Open base ratio editor & edit -> marks "Theo Chỉ huy"
    act(() => {
      (
        container.querySelector('[data-testid="forces-edit-base-btn"]') as HTMLButtonElement
      ).click();
    });

    const inputEl = container.querySelector(
      '[data-testid="forces-base-editor-input-garrison-defend"]'
    ) as HTMLInputElement;
    expect(inputEl).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(inputEl, '90');
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      (
        container.querySelector('[data-testid="forces-base-editor-save"]') as HTMLButtonElement
      ).click();
    });

    expect(
      container.querySelector('[data-testid="forces-commit-cell-garrison-defend"]')?.textContent
    ).toContain('Theo Chỉ huy');

    // [Về mặc định] restores layer back to Admin
    act(() => {
      (
        container.querySelector('[data-testid="forces-reset-default-btn"]') as HTMLButtonElement
      ).click();
    });

    expect(
      container.querySelector('[data-testid="forces-commit-cell-garrison-defend"]')?.textContent
    ).toContain('Theo Admin');
  });

  it('(b) [Gọi hạm đội tới] calls orderMove with this base; [Điều quân] calls moveBaseGear', () => {
    const s = useGameStore.getState();
    const nodes = getMapNodes();
    const alliedFirst = nodes.find((n) => s.pilot.baseStates[n.id]?.faction === 'allied');
    const currentBaseId = alliedFirst?.id ?? nodes[0].id;
    const otherBaseId =
      nodes.find((n) => n.id !== currentBaseId)?.id ?? nodes[1].id;

    const fleetsState = createInitialPilotFleets(s.pilot, DEFAULT_FLEETS_CONFIG);
    const fleetAtOther = {
      ...makePostedFleet(otherBaseId),
      id: 'fleet_alpha',
      name: 'VSS-Alpha',
    };
    fleetsState.ally = [fleetAtOther];

    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: currentBaseId,
      pilot: {
        ...st.pilot,
        fleets: fleetsState,
        baseStates: {
          ...st.pilot.baseStates,
          [currentBaseId]: {
            ...st.pilot.baseStates[currentBaseId],
            faction: 'allied',
            life: makeLife(),
          },
          [otherBaseId]: {
            ...st.pilot.baseStates[otherBaseId],
            faction: 'allied',
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });

    // [Gọi hạm đội tới] -> opens dialog -> confirm calls orderMove with currentBaseId
    act(() => {
      (
        container.querySelector('[data-testid="base-action-call-fleet"]') as HTMLButtonElement
      ).click();
    });
    expect(
      container.querySelector('[data-testid="base-call-fleet-dialog"]')
    ).not.toBeNull();
    act(() => {
      (
        container.querySelector('[data-testid="call-fleet-submit-btn"]') as HTMLButtonElement
      ).click();
    });

    expect(orderMoveMock).toHaveBeenCalledTimes(1);
    expect(orderMoveMock.mock.calls[0][1]).toBe('fleet_alpha');
    expect(orderMoveMock.mock.calls[0][2]).toBe(currentBaseId);

    // [Điều quân] -> opens dialog -> confirm calls moveBaseGear from currentBaseId
    act(() => {
      (
        container.querySelector('[data-testid="base-action-move-gear"]') as HTMLButtonElement
      ).click();
    });
    expect(
      container.querySelector('[data-testid="base-move-gear-dialog"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="move-gear-route-days"]')?.textContent
    ).toContain('ngày');
    act(() => {
      (
        container.querySelector('[data-testid="move-gear-submit-btn"]') as HTMLButtonElement
      ).click();
    });

    expect(moveBaseGearMock).toHaveBeenCalledTimes(1);
    expect(moveBaseGearMock.mock.calls[0][1]).toBe(currentBaseId);
    expect(moveBaseGearMock.mock.calls[0][2]).toBe(otherBaseId);
  });

  it('(c) log filter [Tiếp quản] shows only takeover entries newest first', () => {
    const s = useGameStore.getState();
    const alliedId =
      getMapNodes().find((n) => s.pilot.baseStates[n.id]?.faction === 'allied')
        ?.id ?? 'sector_1';

    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: alliedId,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [alliedId]: {
            ...st.pilot.baseStates[alliedId],
            life: makeLife(),
          },
        },
        worldNews: [
          {
            day: 2,
            kind: 'skirmish',
            sectorId: alliedId,
            params: { won: true, enemy: 4 },
          },
          {
            day: 5,
            kind: 'takeover',
            sectorId: alliedId,
            params: { auto: false },
          },
          {
            day: 7,
            kind: 'building',
            sectorId: alliedId,
            params: { nameVi: 'Bến tàu', nameEn: 'Dock', level: 2 },
          },
          {
            day: 10,
            kind: 'capture',
            sectorId: alliedId,
            params: { faction: 'allied' },
          },
        ] as WorldNewsEntry[],
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });

    // Open log section
    act(() => {
      (
        container.querySelector('[data-testid="base-section-toggle-log"]') as HTMLButtonElement
      ).click();
    });

    const allItems = container.querySelectorAll('[data-testid^="base-log-item-"]');
    expect(allItems.length).toBe(4);
    // Day 10 entry (11/01/2150) comes before Day 2 entry (newest first)
    expect(allItems[0].textContent).toContain('11/01/2150');

    // Click [Tiếp quản]
    act(() => {
      (
        container.querySelector('[data-testid="base-log-filter-takeover"]') as HTMLButtonElement
      ).click();
    });

    const takeoverItems = container.querySelectorAll(
      '[data-testid^="base-log-item-"]'
    );
    expect(takeoverItems.length).toBe(2);
    expect(takeoverItems[0].textContent).toContain('11/01/2150');
    expect(takeoverItems[1].textContent).toContain('06/01/2150');
  });

  it('(d) the "(cũ)" sections are gone and every old testid still renders', () => {
    const s = useGameStore.getState();
    const alliedId =
      getMapNodes().find((n) => s.pilot.baseStates[n.id]?.faction === 'allied')
        ?.id ?? 'sector_1';

    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: alliedId,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [alliedId]: {
            ...st.pilot.baseStates[alliedId],
            underAttack: true,
            takeover: {
              faction: 'allied',
              startDay: 0,
              stepsUsed: 0,
            },
            life: makeLife({
              battleMonth: { month: 1, cr: 500, wp: 10, n: 2 },
            }),
          },
        },
        worldNews: [
          {
            day: 3,
            kind: 'building',
            sectorId: alliedId,
            params: { nameVi: 'Bến tàu', nameEn: 'Dock', level: 1 },
          },
        ],
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });

    // No "(cũ)" section headers or section IDs remain
    expect(container.querySelector('[data-testid="base-section-forces_old"]')).toBeNull();
    expect(container.querySelector('[data-testid="base-section-buildings_old"]')).toBeNull();
    expect(container.querySelector('[data-testid="base-section-missions_old"]')).toBeNull();
    expect(container.textContent).not.toContain('(cũ)');

    // Expand all sections and toggle [Xem tất cả] inside Công trình
    act(() => {
      (
        container.querySelector('[data-testid="base-screen-expand-all"]') as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container.querySelector('[data-testid="base-buildings-toggle-all"]') as HTMLButtonElement
      ).click();
    });

    const expectedTestIds = [
      'base-screen-overlay',
      'base-screen-header',
      'base-screen-back-btn',
      'base-screen-title',
      'base-screen-tier',
      'base-screen-basetype',
      'base-screen-size',
      'base-screen-faction',
      'base-screen-security-chip',
      'base-screen-takeover-block',
      'base-overview-manager-line',
      'base-overview-location-card',
      'base-overview-location-minimap',
      'base-overview-summary',
      'base-overview-summary-forces',
      'base-overview-summary-auto',
      'base-overview-summary-buildings',
      'base-overview-left',
      'base-overview-shield-value',
      'base-overview-shield-bar',
      'base-overview-hp-value',
      'base-overview-hp-bar',
      'base-overview-security-value',
      'base-overview-security-bar',
      'base-overview-supply-value',
      'base-overview-supply-bar',
      'base-overview-buffs',
      'base-overview-buffs-list',
      'base-overview-pop-line',
      'base-overview-fund',
      'base-overview-battle-month',
      'base-overview-income-split',
      'base-overview-news-list',
      'base-forces-tab',
      'base-buildings-tab',
      'base-missions-tab',
      'base-forces-section',
      'base-actions-section',
      'base-log-section',
    ];

    for (const id of expectedTestIds) {
      expect(
        container.querySelector(`[data-testid="${id}"]`),
        `missing data-testid="${id}"`
      ).not.toBeNull();
    }
  });
});
