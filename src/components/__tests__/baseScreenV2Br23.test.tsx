// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { runLifeUpdate, sanitizeBaseLifeState } from '../../engine/baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { advanceCampaignMonth } from '../../engine/mapWorld';
import { CURRENT_SAVE_VERSION } from '../../engine/migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseHistoryChart, formatBaseFundSummary, formatBaseHistorySummary } from '../base/BaseHistoryChart';
import { BaseScreen } from '../base/BaseScreen';
import { BASE_SECTION_STORAGE_KEY } from '../base/BaseSection';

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
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 3, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK BR-23 — Base screen v2 part 1', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    s.resetCampaign();
    s.startCampaign('Commander', 'striker');
    s.setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.missions = true;
    const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nation.switches.managers = true;

    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
        nation,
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

  it('(a) sections toggle and remember state; collapse/expand all works; 4-tab bar removed', () => {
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
            life: makeLife(),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });

    // Old 4-tab bar is gone; fixed header shows size & faction text & HP/Shield
    expect(container.querySelector('[data-testid="base-screen-tabs"]')).toBeNull();
    expect(
      container.querySelector('[data-testid="base-screen-faction"]')?.textContent
    ).toContain('Vệ Tinh Liên Minh');
    expect(
      container.querySelector('[data-testid="base-screen-size"]')?.textContent
    ).toContain('Level');
    expect(
      container.querySelector('[data-testid="base-header-hp-value"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="base-header-shield-value"]')
    ).not.toBeNull();

    // Default open: active_ops (when any) and forces; manager/history closed
    expect(
      container
        .querySelector('[data-testid="base-section-toggle-active_ops"]')
        ?.getAttribute('aria-expanded')
    ).toBe('true');
    expect(
      container
        .querySelector('[data-testid="base-section-toggle-forces"]')
        ?.getAttribute('aria-expanded')
    ).toBe('true');
    expect(
      container
        .querySelector('[data-testid="base-section-toggle-history"]')
        ?.getAttribute('aria-expanded')
    ).toBe('false');

    // Toggle history open and verify remembered in localStorage across remount
    const histToggle = container.querySelector(
      '[data-testid="base-section-toggle-history"]'
    ) as HTMLButtonElement;
    act(() => {
      histToggle.click();
    });
    expect(histToggle.getAttribute('aria-expanded')).toBe('true');
    expect(localStorage.getItem(BASE_SECTION_STORAGE_KEY)).toContain(
      '"history":true'
    );

    act(() => {
      root.unmount();
    });
    root = createRoot(container);
    act(() => {
      root.render(createElement(BaseScreen));
    });
    expect(
      container
        .querySelector('[data-testid="base-section-toggle-history"]')
        ?.getAttribute('aria-expanded')
    ).toBe('true');

    // Collapse all & Expand all
    const collapseBtn = container.querySelector(
      '[data-testid="base-screen-collapse-all"]'
    ) as HTMLButtonElement;
    act(() => {
      collapseBtn.click();
    });
    const allTogglesAfterCollapse = Array.from(
      container.querySelectorAll('[data-testid^="base-section-toggle-"]')
    );
    expect(allTogglesAfterCollapse.length).toBeGreaterThanOrEqual(7);
    for (const btn of allTogglesAfterCollapse) {
      expect(btn.getAttribute('aria-expanded')).toBe('false');
    }

    const expandBtn = container.querySelector(
      '[data-testid="base-screen-expand-all"]'
    ) as HTMLButtonElement;
    act(() => {
      expandBtn.click();
    });
    for (const btn of container.querySelectorAll(
      '[data-testid^="base-section-toggle-"]'
    )) {
      expect(btn.getAttribute('aria-expanded')).toBe('true');
    }
  });

  it('(b) history ring keeps 30 days and 6 months for both factions; old saves start empty', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const oldSaveSanitized = sanitizeBaseLifeState(
      { tier: 1, pop: 5000, supply: 70, score: 50, fund: 1000 },
      'outpost'
    );
    expect(oldSaveSanitized).toBeDefined();
    expect(oldSaveSanitized?.history).toBeUndefined();

    const nodes = getMapNodes();
    let pilot = useGameStore.getState().pilot;
    const alliedId =
      nodes.find((n) => pilot.baseStates[n.id]?.faction === 'allied')?.id ??
      nodes[0].id;
    const hostileId =
      nodes.find((n) => pilot.baseStates[n.id]?.faction === 'hostile')?.id ??
      nodes[1].id;

    pilot = {
      ...pilot,
      worldClock: {
        ...(pilot.worldClock ?? { worldDay: 0, dayStartedAtMs: 0, elapsedSec: 0 }),
        worldDay: 0,
      },
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          faction: 'allied',
          life: makeLife({ lastUpdateDay: 0 }),
        },
        [hostileId]: {
          ...pilot.baseStates[hostileId],
          faction: 'hostile',
          life: makeLife({ lastUpdateDay: 0 }),
        },
      },
    };

    const cfg = useGameStore.getState().adminConfig;
    const lifeCfg = sanitizeBaseLifeConfig(cfg.baseLife);
    for (let day = 1; day <= 35; day++) {
      const res = runLifeUpdate(
        {
          ...pilot,
          worldClock: { ...pilot.worldClock!, worldDay: day },
        },
        lifeCfg,
        day,
        undefined,
        cfg.baseSiege,
        cfg.worldTime,
        cfg.nation,
        cfg.baseBuffs,
        cfg.baseCapture,
        cfg.baseTypes,
        cfg.forceCommit,
        cfg
      );
      pilot = res.pilot;
    }

    // Re-running on same day 35 replaces instead of duplicating
    const sameDayRes = runLifeUpdate(
      pilot,
      lifeCfg,
      35,
      undefined,
      cfg.baseSiege,
      cfg.worldTime,
      cfg.nation,
      cfg.baseBuffs,
      cfg.baseCapture,
      cfg.baseTypes,
      cfg.forceCommit,
      cfg
    );
    pilot = sameDayRes.pilot;

    const alliedDays = pilot.baseStates[alliedId].life?.history?.days ?? [];
    const hostileDays = pilot.baseStates[hostileId].life?.history?.days ?? [];
    expect(alliedDays.length).toBe(30);
    expect(hostileDays.length).toBe(30);
    expect(alliedDays[0].day).toBe(6);
    expect(alliedDays[29].day).toBe(35);

    for (let m = 0; m < 8; m++) {
      const mRes = advanceCampaignMonth(
        pilot,
        10,
        cfg.baseSiege,
        cfg.monthlyEconomy,
        undefined,
        cfg.baseLife,
        cfg.nation,
        cfg.worldTime,
        cfg.baseBuffs,
        cfg.baseCapture,
        cfg.baseTypes,
        cfg.nationBuffs,
        cfg.capitalGuardian
      );
      pilot = mRes.pilot;
    }
    const alliedMonths = pilot.baseStates[alliedId].life?.history?.months ?? [];
    const hostileMonths =
      pilot.baseStates[hostileId].life?.history?.months ?? [];
    expect(alliedMonths.length).toBe(6);
    expect(hostileMonths.length).toBe(6);
    expect(typeof alliedMonths[5].crIn).toBe('number');
    expect(typeof alliedMonths[5].crOut).toBe('number');
    expect(typeof alliedMonths[5].wpIn).toBe('number');
  });

  it('(c) chart summary text from history, empty state, fund summary, and manager actions', () => {
    const tVi = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
      translate('vi', key, params);

    expect(formatBaseHistorySummary([], tVi)).toBe('Chưa có dữ liệu');

    const thirtyDays = Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      hpPct: i === 0 ? 30 : i === 29 ? 82 : 55,
      shieldPct: i === 29 ? 90 : 60,
    }));
    expect(formatBaseHistorySummary(thirtyDays, tVi)).toBe(
      'HP 82% (+52% / 30 ngày)'
    );
    expect(formatBaseFundSummary(12400, 3200, 'vi-VN', tVi)).toBe(
      'Quỹ 12.400 CR · +3.200 / tháng'
    );

    act(() => {
      root.render(createElement(BaseHistoryChart, { days: [], lang: 'vi' }));
    });
    expect(
      container.querySelector('[data-testid="base-history-empty"]')?.textContent
    ).toBe('Chưa có dữ liệu');

    act(() => {
      root.render(
        createElement(BaseHistoryChart, { days: thirtyDays, lang: 'vi' })
      );
    });
    expect(
      container.querySelector('[data-testid="base-history-line-hp"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="base-history-line-shield"]')
    ).not.toBeNull();
    expect(container.textContent).toContain('HP%');
    expect(container.textContent).toContain('Khiên%');

    // Verify manager avatar profile click & Đổi trưởng action inside BaseScreen
    const s = useGameStore.getState();
    const alliedId =
      getMapNodes().find((n) => s.pilot.baseStates[n.id]?.faction === 'allied')
        ?.id ?? 'sector_1';
    const managerId = getRosterGroup('vss_manager')[0].id;
    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: alliedId,
      pilot: {
        ...st.pilot,
        managers: {
          byId: { [managerId]: { status: 'active', sectorId: alliedId } },
          candidateIds: [],
          candidatesMonth: st.pilot.campaignMonth,
        },
        worldNews: [
          {
            day: 5,
            kind: 'building',
            sectorId: alliedId,
            params: { buildingId: 'khu_dan_cu', level: 2 },
          },
        ],
        baseStates: {
          ...st.pilot.baseStates,
          [alliedId]: {
            ...st.pilot.baseStates[alliedId],
            life: makeLife({ history: { days: thirtyDays, months: [] } }),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });
    act(() => {
      (
        container.querySelector(
          '[data-testid="base-section-toggle-manager"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(
      container.querySelector('[data-testid="base-manager-auto-action-0"]')
    ).not.toBeNull();

    act(() => {
      (
        container.querySelector(
          `[data-testid="base-manager-avatar-btn-${managerId}"]`
        ) as HTMLButtonElement
      ).click();
    });
    expect(useGameStore.getState().openBaseScreenId).toBeNull();
    expect(useGameStore.getState().activeTab).toBe('library');
  });

  it('(d) no content of the old tabs is lost (all old testids still render when expanded)', () => {
    const s = useGameStore.getState();
    const alliedId =
      getMapNodes().find((n) => s.pilot.baseStates[n.id]?.faction === 'allied')
        ?.id ?? 'sector_1';

    const managerId = getRosterGroup('vss_manager')[0].id;
    useGameStore.setState((st) => ({
      screen: 'HANGAR',
      activeTab: 'map',
      openBaseScreenId: alliedId,
      pilot: {
        ...st.pilot,
        managers: {
          byId: { [managerId]: { status: 'active', sectorId: alliedId } },
          candidateIds: [],
          candidatesMonth: st.pilot.campaignMonth,
        },
        worldNews: [
          {
            day: 1,
            kind: 'building',
            sectorId: alliedId,
            params: { buildingId: 'khu_dan_cu', level: 1 },
          },
        ],
        baseStates: {
          ...st.pilot.baseStates,
          [alliedId]: {
            ...st.pilot.baseStates[alliedId],
            buffs: {
              canh_giac: { rank: 1, idle: 0, monthLog: [] },
            },
            takeover: {
              faction: 'allied',
              startDay: 0,
              stepsUsed: 0,
            },
            life: makeLife({
              battleMonth: {
                month: st.pilot.campaignMonth || 1,
                cr: 300,
                wp: 12,
                n: 2,
              },
              history: {
                days: [
                  { day: 1, hpPct: 80, shieldPct: 75 },
                  { day: 2, hpPct: 85, shieldPct: 80 },
                ],
                months: [{ month: 1, crIn: 3200, crOut: 400, wpIn: 10 }],
              },
            }),
          },
        },
      },
    }));

    act(() => {
      root.render(createElement(BaseScreen));
    });
    act(() => {
      (
        container.querySelector(
          '[data-testid="base-screen-expand-all"]'
        ) as HTMLButtonElement
      ).click();
    });
    const toggleAllBuildings = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-buildings-toggle-all"]'
    );
    if (toggleAllBuildings) {
      act(() => {
        toggleAllBuildings.click();
      });
    }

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
    ];

    for (const id of expectedTestIds) {
      expect(
        container.querySelector(`[data-testid="${id}"]`),
        `missing data-testid="${id}"`
      ).not.toBeNull();
    }
  });
});
