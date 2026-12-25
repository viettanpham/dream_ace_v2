// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_BASE_CAPTURE_CONFIG } from '../../engine/baseCapture';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { DEFAULT_BASE_SIEGE_CONFIG, getBaseSiege } from '../../engine/baseSiege';
import { isVisible } from '../../engine/frontline';
import { createFreshCampaignState } from '../../engine/migration';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, WorldNewsEntry } from '../../types/game';
import { CaptureBannerWatcher } from '../CaptureBannerWatcher';
import { MapView } from '../MapView';
import { BaseOverviewTab } from '../base/BaseOverviewTab';
import { TakeoverStatusLine } from '../base/TakeoverStatusLine';
import { CommandLogTab } from '../command/CommandLogTab';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const initialRequestMapFocus = useGameStore.getState().requestMapFocus;
const initialSelectSector = useGameStore.getState().selectSector;
const initialSetScreen = useGameStore.getState().setScreen;
const initialSetActiveTab = useGameStore.getState().setActiveTab;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  useGameStore.getState().resetCampaign();
  useGameStore.getState().startCampaign('Commander', 'striker');
  useGameStore.getState().setLanguage('vi');
  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      baseCapture: DEFAULT_BASE_CAPTURE_CONFIG,
    },
  }));
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  useGameStore.setState({
    requestMapFocus: initialRequestMapFocus,
    selectSector: initialSelectSector,
    setScreen: initialSetScreen,
    setActiveTab: initialSetActiveTab,
  });
});

function makeLifeState(sectorId: string): BaseLifeState {
  const cur = useGameStore.getState().pilot.baseStates[sectorId]?.life;
  return (
    cur ?? {
      tier: 2,
      pop: 1000,
      supply: 70,
      score: 50,
      traits: [],
      fund: 5000,
      garrison: { ready: 4, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
      lastUpdateDay: 1,
    }
  );
}

describe('TASK BR-8 — Takeover UI & Capture Banners', () => {
  it('(a) status line + button text: day 4 with 2 charges -> enabled; 0 charges next day 7 -> disabled; full base -> disabled', () => {
    const st = useGameStore.getState();
    const alliedNode = getMapNodes().find(
      (n) => st.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const baseState = st.pilot.baseStates[alliedNode.id];
    const siege = getBaseSiege(
      baseState,
      alliedNode.baseType,
      DEFAULT_BASE_SIEGE_CONFIG,
      DEFAULT_BASE_LIFE_CONFIG,
      st.adminConfig.baseTypes,
      alliedNode.baseTypeVariant
    );
    const startDay = 10;
    const day4 = startDay + 3;

    // Day 4, 0 used -> 2/3 charges available, base below max -> enabled
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldClock: { ...s.pilot.worldClock, worldDay: day4 },
          baseStates: {
            ...s.pilot.baseStates,
            [alliedNode.id]: {
              ...s.pilot.baseStates[alliedNode.id],
              faction: 'allied',
              siegeHp: Math.round(siege.maxHp * 0.3),
              siegeShield: Math.round(siege.maxShield * 0.3),
              siegeMaxSnapshot: { hp: siege.maxHp, shield: siege.maxShield },
              takeover: { faction: 'allied', startDay, stepsUsed: 0 },
            },
          },
        },
      }));
    });

    act(() => {
      root.render(
        createElement(TakeoverStatusLine, {
          sectorId: alliedNode.id,
          showButton: true,
        })
      );
    });

    const line = container.querySelector(
      `[data-testid="takeover-status-${alliedNode.id}-line"]`
    );
    expect(line?.textContent).toContain('Đang tiếp quản (còn 7 ngày)');
    expect(line?.textContent).toContain('DEF +');
    expect(line?.textContent).toContain('EVA +');

    const btn = container.querySelector(
      `[data-testid="takeover-status-${alliedNode.id}-repair-btn"]`
    ) as HTMLButtonElement | null;
    expect(btn).toBeTruthy();
    expect(btn?.disabled).toBe(false);
    expect(btn?.textContent).toContain('(còn 2/3 lượt · +13,3% HP, +13,3% khiên)');

    // 0 charges available on day 4 (stepsUsed = 2), next on day 7 -> disabled
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            [alliedNode.id]: {
              ...s.pilot.baseStates[alliedNode.id],
              takeover: { faction: 'allied', startDay, stepsUsed: 2 },
            },
          },
        },
      }));
    });

    const btnNext = container.querySelector(
      `[data-testid="takeover-status-${alliedNode.id}-repair-btn"]`
    ) as HTMLButtonElement | null;
    expect(btnNext?.disabled).toBe(true);
    expect(btnNext?.textContent).toContain('hết lượt · lượt tiếp theo ngày 7');

    // Full HP & shield with charges available -> disabled "căn cứ đã đầy"
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            [alliedNode.id]: {
              ...s.pilot.baseStates[alliedNode.id],
              siegeHp: siege.maxHp,
              siegeShield: siege.maxShield,
              takeover: { faction: 'allied', startDay, stepsUsed: 0 },
            },
          },
        },
      }));
    });

    const btnFull = container.querySelector(
      `[data-testid="takeover-status-${alliedNode.id}-repair-btn"]`
    ) as HTMLButtonElement | null;
    expect(btnFull?.disabled).toBe(true);
    expect(btnFull?.textContent).toContain('căn cứ đã đầy');
  });

  it('(b) enemy base under takeover: intel 0 no line, intel 1 line without button', () => {
    const st = useGameStore.getState();
    const unseenEnemy = getMapNodes().find(
      (n) =>
        st.pilot.baseStates[n.id]?.faction === 'hostile' &&
        !isVisible(st.pilot, n.id)
    )!;
    expect(unseenEnemy).toBeTruthy();

    // Force selectedSectorId to the unseen enemy base with active takeover (intel = 0)
    act(() => {
      useGameStore.setState((s) => ({
        selectedSectorId: unseenEnemy.id,
        pilot: {
          ...s.pilot,
          worldClock: { ...s.pilot.worldClock, worldDay: 12 },
          unlockedSectorIds: (s.pilot.unlockedSectorIds ?? []).filter(
            (id) => id !== unseenEnemy.id
          ),
          baseStates: {
            ...s.pilot.baseStates,
            [unseenEnemy.id]: {
              ...s.pilot.baseStates[unseenEnemy.id],
              faction: 'hostile',
              takeover: { faction: 'hostile', startDay: 10, stepsUsed: 0 },
            },
          },
        },
      }));
    });

    act(() => {
      root.render(createElement(MapView));
    });
    expect(
      container.querySelector('[data-testid="map-briefing-takeover-block"]')
    ).toBeNull();

    // Grant intel 1 via unlockedSectorIds -> line shows, NO button
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          unlockedSectorIds: [...(s.pilot.unlockedSectorIds ?? []), unseenEnemy.id],
        },
      }));
    });

    const enemyTakeoverBlock = container.querySelector(
      '[data-testid="map-briefing-takeover-block"]'
    );
    expect(enemyTakeoverBlock).toBeTruthy();
    expect(enemyTakeoverBlock?.textContent).toContain('Đang tiếp quản');
    expect(
      container.querySelector(
        '[data-testid="map-briefing-takeover-block-repair-btn"]'
      )
    ).toBeNull();
  });

  it('(c) capture banner: allied win vs hostile win styling/icon/text; click focuses visible base and ignores unseen base', () => {
    const st = useGameStore.getState();
    const alliedNode = getMapNodes().find(
      (n) => st.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const unseenEnemy = getMapNodes().find(
      (n) =>
        st.pilot.baseStates[n.id]?.faction === 'hostile' &&
        !isVisible(st.pilot, n.id)
    )!;

    const focusSpy = vi.fn();
    const selectSpy = vi.fn();
    const setScreenSpy = vi.fn();
    const setTabSpy = vi.fn();

    act(() => {
      useGameStore.setState({
        screen: 'HANGAR',
        activeTab: 'command',
        requestMapFocus: focusSpy,
        selectSector: selectSpy,
        setScreen: setScreenSpy,
        setActiveTab: setTabSpy,
        pilot: {
          ...st.pilot,
          worldNews: [],
        },
      });
    });

    act(() => {
      root.render(createElement(CaptureBannerWatcher));
    });
    expect(container.querySelector('[data-testid="capture-banner"]')).toBeNull();

    // 1. Allied capture on visible base -> green, military_tech, "đã giành lại", clickable
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldNews: [
            {
              day: 15,
              kind: 'capture',
              sectorId: alliedNode.id,
              params: { winnerFaction: 'allied', loserFaction: 'hostile' },
            },
          ],
        },
      }));
    });

    const alliedBanner = container.querySelector(
      '[data-testid="capture-banner"]'
    ) as HTMLElement | null;
    expect(alliedBanner).toBeTruthy();
    expect(alliedBanner?.dataset.winner).toBe('allied');
    expect(alliedBanner?.style.backgroundColor).toContain('6, 78, 59');
    expect(
      container.querySelector('[data-testid="capture-banner-icon"]')?.textContent
    ).toBe('military_tech');
    expect(alliedBanner?.textContent).toContain('đã giành lại');

    act(() => {
      alliedBanner?.click();
    });
    expect(focusSpy).toHaveBeenCalledWith(alliedNode.id);
    expect(setTabSpy).toHaveBeenCalledWith('map');

    // 2. Hostile capture on unseen base -> red-orange, crisis_alert, "đã chiếm đóng", grey sector name, click does nothing
    focusSpy.mockClear();
    setTabSpy.mockClear();
    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          unlockedSectorIds: (s.pilot.unlockedSectorIds ?? []).filter(
            (id) => id !== unseenEnemy.id
          ),
          worldNews: [
            ...(s.pilot.worldNews ?? []),
            {
              day: 16,
              kind: 'capture',
              sectorId: unseenEnemy.id,
              params: { winnerFaction: 'hostile', loserFaction: 'allied' },
            },
          ],
        },
      }));
    });

    const enemyBanner = container.querySelector(
      '[data-testid="capture-banner"]'
    ) as HTMLElement | null;
    expect(enemyBanner).toBeTruthy();
    expect(enemyBanner?.dataset.winner).toBe('hostile');
    expect(enemyBanner?.style.backgroundColor).toContain('154, 52, 18');
    expect(
      container.querySelector('[data-testid="capture-banner-icon"]')?.textContent
    ).toBe('crisis_alert');
    expect(enemyBanner?.textContent).toContain('đã chiếm đóng');

    const sectorSpan = container.querySelector(
      '[data-testid="capture-banner-sector"]'
    );
    expect(sectorSpan?.className).toContain('text-slate-400');

    act(() => {
      enemyBanner?.click();
    });
    expect(focusSpy).not.toHaveBeenCalled();
    expect(setTabSpy).not.toHaveBeenCalled();
  });

  it('(d) CommandLogTab hides scope base takeover entries and tab label is "Nhật ký chiến trường"; BaseOverviewTab shows base entries', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;

    const worldNewsEntries: WorldNewsEntry[] = [
      {
        day: 20,
        kind: 'capture',
        sectorId: alliedNode.id,
        params: {
          winnerFaction: 'allied',
          loserFaction: 'hostile',
          buildingsPct: 30,
          fundCrPct: 40,
          evacuatedCr: 500,
          wpLostAll: true,
          popPct: 30,
        },
      },
      {
        day: 20,
        kind: 'takeover',
        sectorId: alliedNode.id,
        params: { scope: 'nation', phase: 'start', maxDays: 10 },
      },
      {
        day: 21,
        kind: 'takeover',
        sectorId: alliedNode.id,
        params: {
          scope: 'base',
          phase: 'step',
          step: 1,
          totalSteps: 3,
          hpPct: 13,
          shieldPct: 13,
          mode: 'player',
        },
      },
    ];

    act(() => {
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldNews: worldNewsEntries,
        },
      }));
    });

    // CommandView tab label is "Nhật ký chiến trường"
    act(() => {
      root.render(createElement(CommandView));
    });
    const logToggleBtn = container.querySelector('[data-testid="command-section-toggle-log"]');
    expect(logToggleBtn?.textContent).toContain('Nhật ký chiến trường');

    // CommandLogTab keeps capture + scope 'nation' takeover, hides scope 'base'
    act(() => {
      root.render(createElement(CommandLogTab));
    });
    const cmdLogText = container.textContent ?? '';
    expect(cmdLogText).toContain('Bắt đầu tiếp quản');
    expect(cmdLogText).not.toContain('sửa chữa siêu cấp');

    // BaseOverviewTab shows ALL takeover entries of that base including scope 'base'
    const stateNow = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseOverviewTab, {
          sector: alliedNode,
          baseState: stateNow.pilot.baseStates[alliedNode.id],
          life: makeLifeState(alliedNode.id),
          pilot: stateNow.pilot,
          adminConfig: stateNow.adminConfig,
        })
      );
    });
    const overviewNews = container.querySelector(
      '[data-testid="base-overview-news-list"]'
    );
    expect(overviewNews?.textContent).toContain(
      translate('vi', 'worldNews.takeover_step' as TranslationKey, {
        step: 1,
        total: 3,
        hpPct: 13,
        shieldPct: 13,
        mode: translate('vi', 'worldNews.takeover_mode_player' as TranslationKey),
      })
    );
  });
});
