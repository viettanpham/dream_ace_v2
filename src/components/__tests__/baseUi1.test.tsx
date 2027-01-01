// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getActiveMap,
  getMapNodeById,
  setActiveMapPack,
} from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { getBattleOptions } from '../../engine/frontline';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseMissionsTab } from '../base/BaseMissionsTab';
import { BaseScreen } from '../base/BaseScreen';
import { MapView, registerBaseScreen } from '../MapView';
import { updateMapForcesPrefs } from '../../utils/statusDisplayPrefs';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 55,
    traits: [],
    fund: 5000,
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 3, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [{ id: 'kho_luong', level: 2, doneDay: null }],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setViewportWidth(w: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: w,
  });
  window.dispatchEvent(new Event('resize'));
}

describe('TASK BASE-UI-1 — Base overview, auto-missions status, auto-run countdown, enter-base & briefing intro', () => {
  let container: HTMLDivElement;
  let root: Root;
  let origInnerWidth: number;
  let origActions: Pick<
    ReturnType<typeof useGameStore.getState>,
    'setActiveTab' | 'selectSector' | 'requestMapFocus' | 'openBaseScreen'
  >;

  beforeEach(() => {
    localStorage.clear();
    origInnerWidth = window.innerWidth;
    setViewportWidth(1280);
    registerBaseScreen(true);

    const s = useGameStore.getState();
    origActions = {
      setActiveTab: s.setActiveTab,
      selectSector: s.selectSector,
      requestMapFocus: s.requestMapFocus,
      openBaseScreen: s.openBaseScreen,
    };

    s.resetCampaign();
    useGameStore.getState().startCampaign('Commander', 'striker');
    useGameStore.getState().setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.missions = true;
    baseLife.switches.buildings = true;
    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
        autoMissions: {
          switchOn: true,
          autoPatrolEveryDays: 7,
          rounds: 5,
          hoursPerRound: 2,
          lossPctLoser: 50,
          lossPctWinner: 20,
          defaultAutoPatrolOn: true,
        },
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
    setActiveMapPack(null);
    useGameStore.setState(origActions);
    setViewportWidth(origInnerWidth);
    container.remove();
    vi.restoreAllMocks();
  });

  it('(1) Tổng quan shows Vị trí card with neighbour chips + [Xem trên bản đồ] jumps to map', () => {
    const openBaseSpy = vi.fn();
    const setActiveTabSpy = vi.fn();
    const selectSectorSpy = vi.fn();
    const requestMapFocusSpy = vi.fn();

    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: 'aegis_relay',
      openBaseScreen: openBaseSpy,
      setActiveTab: setActiveTabSpy,
      selectSector: selectSectorSpy,
      requestMapFocus: requestMapFocusSpy,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            underAttack: true,
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });
    const overviewInfoToggle = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-section-toggle-overview_info"]'
    );
    if (overviewInfoToggle?.getAttribute('aria-expanded') === 'false') {
      act(() => {
        overviewInfoToggle.click();
      });
    }

    const card = container.querySelector(
      '[data-testid="base-overview-location-card"]'
    );
    expect(card).not.toBeNull();
    expect(card!.textContent).toContain('Vị trí');

    const chipsBox = container.querySelector(
      '[data-testid="base-overview-location-chips"]'
    );
    expect(chipsBox).not.toBeNull();
    expect(chipsBox!.textContent).toContain(getSectorName('vi', 'aegis_relay'));
    expect(chipsBox!.textContent).toContain('Ta');
    expect(chipsBox!.textContent).toContain('đang giao tranh');
    expect(chipsBox!.textContent).toMatch(/\d+ chặng/);

    const viewMapBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-overview-view-map"]'
    );
    expect(viewMapBtn).not.toBeNull();
    expect(viewMapBtn!.textContent).toContain('Xem trên bản đồ');

    act(() => {
      viewMapBtn!.click();
    });
    expect(openBaseSpy).toHaveBeenCalledWith(null);
    expect(setActiveTabSpy).toHaveBeenCalledWith('map');
    expect(selectSectorSpy).toHaveBeenCalledWith('aegis_relay');
    expect(requestMapFocusSpy).toHaveBeenCalledWith('aegis_relay');
  });

  it('(2) Tổng quan shows the 3 summary lines for forces, auto missions, and buildings', () => {
    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: 'aegis_relay',
      pilot: {
        ...st.pilot,
        worldClock: {
          ...st.pilot.worldClock,
          worldDay: 5,
        },
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            autoOrders: {
              patrol: { on: true, untilDay: 20, setBy: 'commander' },
              pirate: { on: false, untilDay: null, setBy: 'commander' },
            },
            life: makeLife({
              garrison: { ready: 3, damagedUntil: [10] },
              buildings: [
                { id: 'kho_luong', level: 2, doneDay: null },
                { id: 'thap_phong_thu', level: 0, doneDay: 8 },
              ],
            }),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });
    const overviewInfoToggle = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-section-toggle-overview_info"]'
    );
    if (overviewInfoToggle?.getAttribute('aria-expanded') === 'false') {
      act(() => {
        overviewInfoToggle.click();
      });
    }

    const forcesLine = container.querySelector(
      '[data-testid="base-overview-summary-forces"]'
    );
    const autoLine = container.querySelector(
      '[data-testid="base-overview-summary-auto"]'
    );
    const buildingsLine = container.querySelector(
      '[data-testid="base-overview-summary-buildings"]'
    );

    expect(forcesLine?.textContent).toMatch(
      /^Lực lượng: đồn trú 4\/\d+ · sẵn sàng 3 · đang sửa 1$/
    );
    expect(autoLine?.textContent).toBe(
      'Nhiệm vụ tự động: Tự tuần tra (còn 15 ngày)'
    );
    expect(buildingsLine?.textContent).toContain('Công trình: ô xây 2/');
    expect(buildingsLine?.textContent).toContain('đang xây');
  });

  it('(3) Nhiệm vụ top strip + per-card Đang bật/Đang tắt, active runs, and last run day', () => {
    const sector = getMapNodeById('aegis_relay')!;
    const life = makeLife();
    const state = useGameStore.getState();

    const pilotWithOrders = {
      ...state.pilot,
      worldClock: {
        ...state.pilot.worldClock,
        worldDay: 6,
      },
      autoRuns: [
        {
          id: 'run_patrol_1',
          sectorId: 'aegis_relay',
          faction: 'allied' as const,
          kind: 'patrol' as const,
          sourceId: null,
          forceRef: 'ref1',
          committedGroups: [],
          ourStart: 4,
          enemyStart: 4,
          enemyLevel: 2,
          rewardMult: 1,
          won: false,
          ourTotalLosses: 0,
          enemyTotalLosses: 1,
          round: 1,
          rounds: 5,
          hoursPerRound: 2,
          startedAtWorldDay: 6,
          nextRoundWorldDay: 6 + 2 / 24,
          ourLeft: 4,
          enemyLeft: 3,
          startedDay: 6,
        },
      ],
    };

    const baseStateOn = {
      ...state.pilot.baseStates.aegis_relay,
      faction: 'allied' as const,
      autoOrders: {
        patrol: { on: true, untilDay: null, setBy: 'commander' as const },
        pirate: { on: false, untilDay: null, setBy: 'commander' as const },
        lastAutoPatrolDay: 4,
      },
      life,
    };

    act(() => {
      root.render(
        createElement(BaseMissionsTab, {
          sector,
          baseState: baseStateOn,
          life,
          pilot: pilotWithOrders,
          adminConfig: state.adminConfig,
        })
      );
    });

    expect(
      container.querySelector('[data-testid="base-missions-auto-strip"]')
        ?.textContent
    ).toBe('Đang chạy tự động: Tự tuần tra');
    expect(
      container.querySelector('[data-testid="auto-order-state-patrol"]')
        ?.textContent
    ).toBe('ON');
    expect(
      container.querySelector('[data-testid="auto-order-state-pirate"]')
        ?.textContent
    ).toBe('OFF');
    expect(
      container.querySelector('[data-testid="auto-order-running-patrol"]')
        ?.textContent
    ).toBe('Đang xuất kích: 1 trận');
    expect(
      container.querySelector('[data-testid="auto-order-running-pirate"]')
        ?.textContent
    ).toBe('Đang chờ');
    expect(
      container.querySelector('[data-testid="auto-order-lastrun-patrol"]')
        ?.textContent
    ).toBe('Lần gần nhất: ngày 5');
    expect(
      container.querySelector('[data-testid="auto-order-lastrun-pirate"]')
        ?.textContent
    ).toBe('Lần gần nhất: chưa chạy');

    const baseStateOff = {
      ...baseStateOn,
      autoOrders: {
        patrol: { on: false, untilDay: null, setBy: 'commander' as const },
        pirate: { on: false, untilDay: null, setBy: 'commander' as const },
      },
    };
    act(() => {
      root.render(
        createElement(BaseMissionsTab, {
          sector,
          baseState: baseStateOff,
          life,
          pilot: pilotWithOrders,
          adminConfig: state.adminConfig,
        })
      );
    });
    expect(
      container.querySelector('[data-testid="base-missions-auto-strip"]')
        ?.textContent
    ).toBe('Chưa có lệnh tự động nào đang bật');
  });

  it('(4) MapView auto-deploy button shows (~X giờ), [i] explains it, and running row shows còn H giờ', () => {
    useGameStore.setState((st) => ({
      selectedSectorId: 'aegis_relay',
      pilot: {
        ...st.pilot,
        worldClock: {
          ...st.pilot.worldClock,
          worldDay: 5,
        },
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeLife({
              missions: [
                {
                  id: 'm_test_1',
                  kind: 'tuan_tra',
                  expiresDay: 12,
                  rewardCredits: 300,
                  rewardWp: 10,
                },
              ],
            }),
          },
        },
        autoRuns: [
          {
            id: 'ar_test_h',
            sectorId: 'aegis_relay',
            faction: 'allied',
            kind: 'patrol',
            sourceId: null,
            forceRef: 'ref_h',
            committedGroups: [],
            ourStart: 4,
            enemyStart: 4,
            enemyLevel: 2,
            rewardMult: 1,
            won: false,
            ourTotalLosses: 0,
            enemyTotalLosses: 1,
            round: 2,
            rounds: 5,
            hoursPerRound: 2,
            startedAtWorldDay: 5,
            nextRoundWorldDay: 5 + 2 / 24,
            ourLeft: 4,
            enemyLeft: 3,
            startedDay: 5,
          },
        ],
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>('[data-testid="map-node-aegis_relay"]')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const missionRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-mission"]'
    )!;
    act(() => {
      missionRow.click();
    });

    const autoBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-option-auto-mission"]'
    );
    expect(autoBtn).not.toBeNull();
    expect(autoBtn!.textContent).toContain('Tự điều quân (~10 giờ)');

    const infoBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-option-auto-info-mission"]'
    );
    expect(infoBtn).not.toBeNull();
    act(() => {
      infoBtn!.click();
    });
    const infoBox = dialog.querySelector(
      '[data-testid="map-option-auto-info-box-mission"]'
    );
    expect(infoBox).not.toBeNull();
    expect(infoBox!.textContent).toContain('~10 giờ');
    expect(infoBox!.textContent?.toLowerCase()).toContain('chỉ huy');

    const runningRow = dialog.querySelector(
      '[data-testid="map-running-autorun-ar_test_h"]'
    );
    expect(runningRow).not.toBeNull();
    expect(runningRow!.textContent).toContain(
      'lượt 2/5 · còn 6 giờ · còn 3 địch'
    );
  });

  it('(5) Allied briefing shows chip "Lệnh tự động: còn N ngày", unlimited, and hides when off', () => {
    useGameStore.setState((st) => ({
      selectedSectorId: 'aegis_relay',
      pilot: {
        ...st.pilot,
        worldClock: { ...st.pilot.worldClock, worldDay: 3 },
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            autoOrders: {
              patrol: { on: true, untilDay: 15, setBy: 'commander' },
              pirate: { on: false, untilDay: null, setBy: 'commander' },
            },
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });
    act(() => {
      container
        .querySelector<SVGGElement>('[data-testid="map-node-aegis_relay"]')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    act(() => {
      dialog
        .querySelector<HTMLButtonElement>(
          '[data-testid="map-dialog-toggle-base"]'
        )!
        .click();
    });
    expect(
      dialog.querySelector('[data-testid="map-briefing-auto-order-chip"]')
        ?.textContent
    ).toBe('Lệnh tự động: còn 12 ngày');

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            autoOrders: {
              patrol: { on: true, untilDay: null, setBy: 'commander' },
              pirate: { on: false, untilDay: null, setBy: 'commander' },
            },
          },
        },
      },
    }));
    act(() => {
      root.render(createElement(MapView));
    });
    expect(
      dialog.querySelector('[data-testid="map-briefing-auto-order-chip"]')
        ?.textContent
    ).toBe('Lệnh tự động: không thời hạn');

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            autoOrders: {
              patrol: { on: false, untilDay: null, setBy: 'commander' },
              pirate: { on: false, untilDay: null, setBy: 'commander' },
            },
          },
        },
      },
    }));
    act(() => {
      root.render(createElement(MapView));
    });
    expect(
      dialog.querySelector('[data-testid="map-briefing-auto-order-chip"]')
    ).toBeNull();
  });

  it('(6) [Vào căn cứ] closes mobile briefing modal before opening BaseScreen', () => {
    setViewportWidth(360);
    updateMapForcesPrefs({ legendSeen: true });
    useGameStore.setState((st) => ({
      selectedSectorId: 'aegis_relay',
      openBaseScreenId: null,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const mapNode = container.querySelector<SVGGElement>(
      '[data-testid="map-node-aegis_relay"]'
    );
    expect(mapNode).not.toBeNull();
    act(() => {
      mapNode!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const enterBtns = document.body.querySelectorAll<HTMLButtonElement>(
      '[data-testid="map-enter-base-btn"]'
    );
    expect(enterBtns.length).toBeGreaterThanOrEqual(1);
    const mobileEnterBtn = enterBtns[enterBtns.length - 1];

    act(() => {
      mobileEnterBtn.click();
    });

    expect(useGameStore.getState().openBaseScreenId).toBe('aegis_relay');
    const bottomSheetAfter = document.body.querySelector(
      '[role="dialog"][aria-modal="true"]'
    );
    expect(bottomSheetAfter).toBeNull();
  });

  it('(7) Allied intro shows "Thuộc địa · Lv2" without "4v"/English desc; non-allied intro uses battle row N/M', () => {
    const basePack = getActiveMap();
    const customColonyId = 'gen_colony_ui1';
    const baseColony = getMapNodeById('veridian_colony')!;
    setActiveMapPack({
      ...basePack,
      nodes: [
        ...basePack.nodes,
        {
          ...baseColony,
          id: customColonyId,
          name: 'Colony Horizon',
          description: 'Generated English 4v4 orbital sector description.',
          baseType: 'colony',
          baseLevel: 2,
          initialFaction: 'allied',
        },
      ],
      lanes: [
        ...basePack.lanes,
        { id: 'lane_aegis_gen', from: 'aegis_relay', to: customColonyId },
      ],
    });

    useGameStore.setState((st) => ({
      selectedSectorId: customColonyId,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [customColonyId]: {
            ...st.pilot.baseStates.veridian_colony,
            faction: 'allied',
            life: makeLife({
              buildings: [{ id: 'kho_luong', level: 2, doneDay: null }],
            }),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });
    act(() => {
      container
        .querySelector<SVGGElement>(
          `[data-testid="map-node-${customColonyId}"]`
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    act(() => {
      dialog
        .querySelector<HTMLButtonElement>(
          '[data-testid="map-dialog-toggle-intel"]'
        )!
        .click();
    });

    const alliedIntro = dialog.querySelector(
      '[data-testid="prebattle-intro"]'
    );
    expect(alliedIntro?.textContent).toContain('Thuộc địa · Lv2');
    expect(alliedIntro?.textContent).not.toContain('4v');
    expect(alliedIntro?.textContent).not.toContain('~Lv');

    const detailsToggle = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="prebattle-details-toggle"]'
    );
    act(() => {
      detailsToggle!.click();
    });
    const detailsContent = dialog.querySelector(
      '[data-testid="prebattle-details-content"]'
    );
    expect(detailsContent?.textContent).not.toContain('Generated English');
    expect(detailsContent?.textContent).not.toContain('4v4');
    expect(detailsContent?.textContent).toContain('Thuộc địa dân sự');

    // Now test a frontline non-allied base with forceCommit pool so N and M match selected battle row
    const hostileId = 'border_outpost';
    useGameStore.setState((st) => ({
      selectedSectorId: hostileId,
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [hostileId]: {
            ...st.pilot.baseStates[hostileId],
            faction: 'hostile',
            intelLevel: 2,
            life: makeLife({
              garrison: { ready: 7, damagedUntil: [] },
              support: { ready: 2, damagedUntil: [] },
            }),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(MapView));
    });

    const nonAlliedIntro = dialog.querySelector(
      '[data-testid="prebattle-intro"]'
    );
    const deployBtn = dialog.querySelector(
      '[data-testid="map-deploy-btn"]'
    );
    const optionRow = dialog.querySelector(
      '[data-testid="map-option-row-assault"]'
    );
    expect(nonAlliedIntro).not.toBeNull();
    expect(deployBtn).not.toBeNull();
    expect(optionRow).not.toBeNull();

    // Extract "Ta N · Địch M" from selected battle row and verify intro uses same N and M
    const rowMatch = optionRow!.textContent?.match(
      /Ta\s+(\d+)\s*·\s*Địch\s+([~?\d]+)/
    );
    const opts = getBattleOptions(useGameStore.getState().pilot, hostileId);
    expect(opts.length).toBeGreaterThan(0);
    expect(rowMatch).not.toBeNull();
    expect(nonAlliedIntro!.textContent).toContain(
      `Ta ${rowMatch![1]} · Địch ${rowMatch![2]} · ~Lv.`
    );
  });
});
