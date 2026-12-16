// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, BaseMission } from '../../types/game';
import { MapView } from '../MapView';
import { BaseScreen } from '../base/BaseScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLifeState(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 12000,
    supply: 70,
    score: 40,
    traits: [],
    fund: 2000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    lastUpdateDay: 5,
    ...overrides,
  };
}

function setMissionsSwitch(enabled: boolean): void {
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.security = true;
  baseLife.switches.missions = enabled;
  useGameStore.getState().adminUpdateConfig({ baseLife });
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

describe('TASK LIFE-8b — BaseScreen "Nhiệm vụ" tab & MapView intel line', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('MissionUiTester', 'striker');
    useGameStore.setState({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: 'aegis_relay',
      selectedSectorId: 'aegis_relay',
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  it('1) tab lists missions sorted by expiresDay with reward/expiry and hides when switch is OFF', () => {
    const missions: BaseMission[] = [
      {
        id: 'bm_later',
        kind: 'ho_tong',
        targetId: 'veridian_colony',
        expiresDay: 15,
        size: 4,
        rewardCredits: 300,
        rewardWp: 20,
      },
      {
        id: 'bm_sooner',
        kind: 'tuan_tra',
        expiresDay: 10.17, // from worldDay 7 -> ~3 days 4 hours
        size: 3,
        rewardCredits: 300,
        rewardWp: 20,
      },
    ];

    setMissionsSwitch(false);
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        worldClock: { ...s.pilot.worldClock, worldDay: 7 },
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeLifeState({ missions }),
          },
        },
      },
    }));

    act(() => {
      root!.render(createElement(BaseScreen));
    });
    expect(
      container!.querySelector('[data-testid="base-missions-tab"]')
    ).toBeNull();

    setMissionsSwitch(true);
    act(() => {
      root!.render(createElement(BaseScreen));
    });

    const activeOpsToggle = container!.querySelector(
      '[data-testid="base-section-toggle-active_ops"]'
    ) as HTMLButtonElement | null;
    expect(activeOpsToggle).not.toBeNull();
    expect(activeOpsToggle?.textContent).toContain('Nhiệm vụ / trận đang chạy');
    ensureSectionOpen(container!, 'active_ops');

    expect(
      container!.querySelector('[data-testid="base-missions-count"]')?.textContent
    ).toContain('2/3');

    const cards = Array.from(
      container!.querySelectorAll('[data-testid^="base-mission-card-"]')
    );
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'base-mission-card-bm_sooner',
      'base-mission-card-bm_later',
    ]);
    expect(cards[0].textContent).toContain('Tuần tra');
    expect(cards[0].textContent).toContain('Trận 3 vs 3 · An ninh −15');
    expect(cards[0].textContent).toContain('Thưởng 300 CR + 20 WP');
    expect(cards[0].textContent).toContain('Hết hạn sau 3 ngày 4 giờ');

    // Empty mission list shows empty guidance text
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            life: makeLifeState({ missions: [] }),
          },
        },
      },
    }));
    act(() => {
      root!.render(createElement(BaseScreen));
    });
    expect(
      container!.querySelector('[data-testid="base-missions-empty"]')?.textContent
    ).toContain('Chưa có nhiệm vụ. Bảng nhiệm vụ làm mới mỗi 5 ngày thế giới.');
  });

  it('2) "Xuất kích" calls startBattle with mission kind/id & closes BaseScreen; "Thực hiện" calls doScoutMission and shows result', () => {
    setMissionsSwitch(true);
    const scoutMission: BaseMission = {
      id: 'bm_scout_ui',
      kind: 'trinh_sat',
      expiresDay: 15,
      rewardCredits: 300,
      rewardWp: 20,
    };
    const strikeMission: BaseMission = {
      id: 'bm_strike_ui',
      kind: 'truy_quet',
      targetId: 'border_outpost',
      expiresDay: 15,
      size: 5,
      rewardCredits: 300,
      rewardWp: 20,
    };

    const startBattleSpy = vi.fn();
    const doScoutSpy = vi.fn().mockReturnValue({ ok: true });
    const openBaseSpy = vi.fn();

    useGameStore.setState((s) => ({
      startBattle: startBattleSpy,
      doScoutMission: doScoutSpy,
      openBaseScreen: openBaseSpy,
      pilot: {
        ...s.pilot,
        worldClock: { ...s.pilot.worldClock, worldDay: 5 },
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeLifeState({
              fund: 200, // insufficient for 500 CR scout
              missions: [scoutMission, strikeMission],
            }),
          },
        },
      },
    }));

    act(() => {
      root!.render(createElement(BaseScreen));
    });
    ensureSectionOpen(container!, 'active_ops');

    const scoutBtnDisabled = container!.querySelector(
      '[data-testid="base-mission-action-bm_scout_ui"]'
    ) as HTMLButtonElement;
    expect(scoutBtnDisabled.disabled).toBe(true);
    expect(
      container!.querySelector('[data-testid="base-mission-reason-bm_scout_ui"]')
        ?.textContent
    ).toContain('Quỹ căn cứ không đủ');

    // Raise base fund -> enable "Thực hiện"
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            life: makeLifeState({
              fund: 1000,
              missions: [scoutMission, strikeMission],
            }),
          },
        },
      },
    }));
    act(() => {
      root!.render(createElement(BaseScreen));
    });

    const scoutBtn = container!.querySelector(
      '[data-testid="base-mission-action-bm_scout_ui"]'
    ) as HTMLButtonElement;
    expect(scoutBtn.disabled).toBe(false);
    act(() => {
      scoutBtn.click();
    });
    expect(doScoutSpy).toHaveBeenCalledWith('aegis_relay', 'bm_scout_ui');
    expect(
      container!.querySelector('[data-testid="base-missions-result"]')?.textContent
    ).toContain('Đã trinh sát');

    const strikeBtn = container!.querySelector(
      '[data-testid="base-mission-action-bm_strike_ui"]'
    ) as HTMLButtonElement;
    act(() => {
      strikeBtn.click();
    });
    expect(startBattleSpy).toHaveBeenCalledWith('aegis_relay', {
      kind: 'mission',
      sourceId: 'bm_strike_ui',
    });
    expect(openBaseSpy).toHaveBeenCalledWith(null);
  });

  it('3) intel line appears on non-allied MapView base only when switches.missions ON and intelUntil >= today', () => {
    useGameStore.setState({
      openBaseScreenId: null,
      selectedSectorId: 'border_outpost',
    });

    const setHostileIntel = (intelUntil?: number, worldDay = 5) => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldClock: { ...s.pilot.worldClock, worldDay },
          baseStates: {
            ...s.pilot.baseStates,
            border_outpost: {
              ...s.pilot.baseStates.border_outpost,
              faction: 'hostile',
              life: makeLifeState({
                score: 63,
                garrison: { ready: 4, damagedUntil: [] },
                ...(intelUntil !== undefined ? { intelUntil } : {}),
              }),
            },
          },
        },
      }));
    };

    // Switch OFF -> hidden even with future intelUntil
    setMissionsSwitch(false);
    setHostileIntel(11, 5);
    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-line"]')
    ).toBeNull();

    // Switch ON, missing intelUntil -> hidden
    setMissionsSwitch(true);
    setHostileIntel(undefined, 5);
    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-line"]')
    ).toBeNull();

    // Expired intelUntil (11 < 12) -> hidden
    setHostileIntel(11, 12);
    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-line"]')
    ).toBeNull();

    // Valid intelUntil (11 >= 5) -> visible muted line
    setHostileIntel(11, 5);
    act(() => {
      root!.render(createElement(MapView));
    });
    const intelLine = container!.querySelector(
      '[data-testid="map-briefing-intel-line"]'
    );
    expect(intelLine).not.toBeNull();
    expect(intelLine!.textContent).toBe(
      'Tình báo: Đồn trú 4 GEAR · Điểm 63/100 · còn 6 ngày'
    );
  });
});
