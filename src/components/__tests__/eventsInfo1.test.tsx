// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cloneDefaultEvents,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_WP_WEEK_ID,
} from '../../data/events';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import {
  applyWpWeekMonthsV1Migration,
  createDefaultAdminConfig,
  DEFAULT_WORLD_TIME_CONFIG,
} from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { CommandBasesTab } from '../command/CommandBasesTab';
import { CommandOverviewTab } from '../command/CommandOverviewTab';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK EVENTS-INFO-1', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('InfoTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('TEST A — showAdditionalInfo false hides extra info in CommandOverview and TopHud event popup; true shows them', () => {
    const golden = cloneDefaultEvents().find(
      (e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID
    )!;
    const nationCfg = sanitizeNationConfig(
      useGameStore.getState().adminConfig.nation
    );
    nationCfg.switches.enemyLeaders = true;

    useGameStore.getState().adminUpdateConfig({
      worldTime: {
        ...DEFAULT_WORLD_TIME_CONFIG,
        monthSeconds: 300,
        daysPerMonth: 30,
      },
      events: [{ ...golden, enabled: true }],
      nation: nationCfg,
      ui: {
        ...useGameStore.getState().adminConfig.ui,
        showAdditionalInfo: false,
      },
    });
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      screen: 'HANGAR',
      pilot: {
        ...pilot,
        worldClock: {
          ...(pilot.worldClock ?? {
            worldDay: 0,
            lastTickAt: null,
            speedMode: 'normal' as const,
            secondsPerDay: 10,
            paused: false,
          }),
          worldDay: 0,
          paused: false,
        },
      },
    });

    // 1. Flag = false -> hidden
    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });
    const splitFalse =
      container!.querySelector('[data-testid="command-monthly-split"]')
        ?.textContent ?? '';
    const vssFalse =
      container!.querySelector('[data-testid="overview-vss-approval"]')
        ?.textContent ?? '';
    expect(splitFalse).not.toContain('chia');
    expect(vssFalse).not.toContain('chỉ để xem');

    act(() => {
      root!.render(createElement(TopHud));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    const popupFalse =
      container!.querySelector('[data-testid="event-hud-popover"]')
        ?.textContent ?? '';
    expect(popupFalse).toContain('còn');
    expect(popupFalse).not.toContain('phút thật');
    expect(popupFalse).not.toContain('Chu kỳ:');

    // 2. Flag = true -> shown
    act(() => {
      useGameStore.getState().adminUpdateConfig({
        ui: {
          ...useGameStore.getState().adminConfig.ui,
          showAdditionalInfo: true,
        },
      });
    });

    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });
    const splitTrue =
      container!.querySelector('[data-testid="command-monthly-split"]')
        ?.textContent ?? '';
    const vssTrue =
      container!.querySelector('[data-testid="overview-vss-approval"]')
        ?.textContent ?? '';
    expect(splitTrue).toContain('chia');
    expect(vssTrue).toContain('chỉ để xem');

    act(() => {
      root!.render(createElement(TopHud));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    const popupTrue =
      container!.querySelector('[data-testid="event-hud-popover"]')
        ?.textContent ?? '';
    expect(popupTrue).toContain('phút thật');
    expect(popupTrue).toContain('Chu kỳ:');
  });

  it('TEST B — Tuần WP defaults to worldMonths 3/9 + startAfterMonths 3 and migration only updates untouched saves', () => {
    const defWp = cloneDefaultEvents().find(
      (ev) => ev.id === SYS_EVENT_WP_WEEK_ID
    )!;
    expect(defWp.duration).toEqual({
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    });
    expect(defWp.startAfterMonths).toBe(3);
    expect(defWp.modifiers).toEqual([
      { target: 'wp', percent: 100, side: 'player' },
    ]);
    expect(defWp.iconId).toBe('EV09');
    expect(defWp.enabled).toBe(true);

    // Untouched old save (untilOff, no startAfterMonths) -> migrated
    const baseCfg = createDefaultAdminConfig();
    const untouchedCfg = {
      ...baseCfg,
      wpWeekMonthsV1: undefined,
      events: baseCfg.events!.map((ev) =>
        ev.id === SYS_EVENT_WP_WEEK_ID
          ? {
              ...ev,
              duration: { kind: 'untilOff' as const },
              startAfterMonths: undefined,
            }
          : ev
      ),
    };
    const migratedUntouched = applyWpWeekMonthsV1Migration(untouchedCfg);
    expect(migratedUntouched.wpWeekMonthsV1).toBe(true);
    const updatedWp = migratedUntouched.events!.find(
      (ev) => ev.id === SYS_EVENT_WP_WEEK_ID
    )!;
    expect(updatedWp.duration).toEqual(defWp.duration);
    expect(updatedWp.startAfterMonths).toBe(3);

    // Edited save (e.g. startAfterMonths set to 1) -> left alone
    const editedCfg = {
      ...baseCfg,
      wpWeekMonthsV1: undefined,
      events: baseCfg.events!.map((ev) =>
        ev.id === SYS_EVENT_WP_WEEK_ID
          ? {
              ...ev,
              duration: { kind: 'untilOff' as const },
              startAfterMonths: 1,
            }
          : ev
      ),
    };
    const migratedEdited = applyWpWeekMonthsV1Migration(editedCfg);
    expect(migratedEdited.wpWeekMonthsV1).toBe(true);
    const keptWp = migratedEdited.events!.find(
      (ev) => ev.id === SYS_EVENT_WP_WEEK_ID
    )!;
    expect(keptWp.duration).toEqual({ kind: 'untilOff' });
    expect(keptWp.startAfterMonths).toBe(1);
  });

  it('TEST C — pop_milestone formats down into bucket 0 as "giảm xuống dưới 10%" and up as "tăng lên trên"', () => {
    const tVi = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
      translate('vi', key, params);
    const downLine = formatWorldNewsEntry(
      {
        day: 335,
        kind: 'pop_milestone',
        sectorId: 'aegis_relay',
        params: { fromPct: 10, toPct: 0, pop: 198, direction: 'down' },
      },
      {
        lang: 'vi',
        t: tVi,
        bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
      }
    );
    expect(downLine).toContain('giảm xuống dưới 10%');
    expect(downLine).not.toMatch(/\b0%/);

    // Old stored news without direction falls back to fromPct/toPct comparison
    const legacyDownLine = formatWorldNewsEntry(
      {
        day: 340,
        kind: 'pop_milestone',
        sectorId: 'aegis_relay',
        params: { fromPct: 10, toPct: 0, pop: 180 },
      },
      {
        lang: 'vi',
        t: tVi,
        bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
      }
    );
    expect(legacyDownLine).toContain('giảm xuống dưới 10%');

    const upLine = formatWorldNewsEntry(
      {
        day: 345,
        kind: 'pop_milestone',
        sectorId: 'aegis_relay',
        params: { fromPct: 20, toPct: 30, pop: 620, direction: 'up' },
      },
      {
        lang: 'vi',
        t: tVi,
        bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
      }
    );
    expect(upLine).toContain('tăng lên trên 30%');
  });

  it('TEST D — CommandBasesTab renders Dân số (red < 10%) and Thu nhập/tháng columns for two bases', () => {
    const nodes = getMapNodes();
    const sLow = nodes[0];
    const sHealthy = nodes[1];
    const st = useGameStore.getState();
    const lifeCfg = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      tiers: DEFAULT_BASE_LIFE_CONFIG.tiers.map((tr) => ({ ...tr })),
    };
    const nextStates = { ...st.pilot.baseStates };
    for (const n of nodes) {
      nextStates[n.id] = {
        ...nextStates[n.id],
        faction: n.id === sLow.id || n.id === sHealthy.id ? 'allied' : 'hostile',
        status: 'operational',
      };
    }
    const lowCap = lifeCfg.tiers[0].popCap;
    const lowPop = Math.max(1, Math.floor(lowCap * 0.08));
    const healthyCap = lifeCfg.tiers[1].popCap;
    const healthyPop = Math.floor(healthyCap * 0.6);

    nextStates[sLow.id] = {
      ...nextStates[sLow.id],
      life: {
        ...(nextStates[sLow.id].life ?? {
          tier: 1,
          pop: lowPop,
          supply: 80,
          score: 70,
          traits: [],
          fund: 500,
          garrison: { ready: 2, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          effectRows: [],
          lastUpdateDay: 0,
        }),
        tier: 1,
        pop: lowPop,
        garrison: { ready: 2, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        traits: [],
        buildings: [],
        effectRows: [],
      },
    };
    nextStates[sHealthy.id] = {
      ...nextStates[sHealthy.id],
      life: {
        ...(nextStates[sHealthy.id].life ?? {
          tier: 2,
          pop: healthyPop,
          supply: 90,
          score: 85,
          traits: [],
          fund: 1000,
          garrison: { ready: 3, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          effectRows: [],
          lastUpdateDay: 0,
        }),
        tier: 2,
        pop: healthyPop,
        garrison: { ready: 3, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        traits: [],
        buildings: [],
        effectRows: [],
      },
    };

    useGameStore.setState({
      pilot: { ...st.pilot, baseStates: nextStates },
      adminConfig: { ...st.adminConfig, baseLife: lifeCfg },
    });

    act(() => {
      root!.render(createElement(CommandBasesTab));
    });

    const headers = Array.from(
      container!.querySelectorAll('[data-testid="command-bases-table"] thead th')
    ).map((th) => th.textContent?.trim());
    const tierIdx = headers.indexOf('Cấp');
    expect(headers[tierIdx + 1]).toBe('Dân số');
    expect(headers).toContain('Thu nhập/tháng');

    const lowPopText =
      container!.querySelector(`[data-testid="command-base-pop-${sLow.id}"]`)
        ?.textContent ?? '';
    expect(lowPopText).toContain(`${lowPop.toLocaleString('vi-VN')} / ${lowCap.toLocaleString('vi-VN')}`);
    const lowBar = container!.querySelector(
      `[data-testid="command-base-pop-bar-${sLow.id}"]`
    );
    expect(lowBar?.className).toContain('bg-red-500');

    const healthyBar = container!.querySelector(
      `[data-testid="command-base-pop-bar-${sHealthy.id}"]`
    );
    expect(healthyBar?.className).toContain('bg-emerald-500');

    const lowIncomeText =
      container!.querySelector(`[data-testid="command-base-income-${sLow.id}"]`)
        ?.textContent ?? '';
    expect(lowIncomeText).toMatch(/^\+[\d.]+\sCR\s·\s\+[\d.]+\sWP$/);
  });
});
