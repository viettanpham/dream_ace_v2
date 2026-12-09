// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { createInitialBattleState } from '../../engine/combatInit';
import { generateMapPack } from '../../engine/mapGenerator';
import {
  CURRENT_SAVE_VERSION,
  createDefaultAdminConfig,
  createFreshCampaignState,
  migrateSaveData,
} from '../../engine/migration';
import {
  cloneWorldLevelConfig,
  DEFAULT_WORLD_LEVEL_CONFIG,
  getWorldLevelView,
} from '../../engine/worldLevel';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseRuntimeState,
  BattleKind,
  MechClassId,
  PilotAccount,
} from '../../types/game';
import { getNewsTrend, NEWS_KIND_STYLES } from '../../utils/newsKindStyle';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';
import { CommandOverviewTab } from '../command/CommandOverviewTab';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildScenario(opts: {
  yearsPast: number;
  ownedGearLevels: number[];
  allyCaptured: number;
  enemyCaptured: number;
}): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const rng = makeSeededRng(20261209);
  const fresh = createFreshCampaignState('WorldFloor2Tester', 'striker', rng);
  const adminConfig = createDefaultAdminConfig();
  adminConfig.worldLevel = cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG);
  adminConfig.worldTime = {
    ...adminConfig.worldTime!,
    daysPerMonth: 30,
  };

  const gearIds = Object.keys(fresh.pilot.gears) as MechClassId[];
  const gears = { ...fresh.pilot.gears };
  for (const id of gearIds) {
    gears[id] = { ...gears[id], owned: false, level: 1 };
  }
  opts.ownedGearLevels.forEach((lv, idx) => {
    const id = gearIds[idx];
    gears[id] = { ...gears[id], owned: true, level: lv };
  });

  const nodes = getMapNodes();
  const baseStates: Record<string, BaseRuntimeState> = {};
  let allyCapLeft = opts.allyCaptured;
  let enemyCapLeft = opts.enemyCaptured;

  for (const node of nodes) {
    const st = fresh.pilot.baseStates[node.id];
    let faction = node.initialFaction;
    if (node.initialFaction !== 'allied' && allyCapLeft > 0) {
      faction = 'allied';
      allyCapLeft -= 1;
    } else if (node.initialFaction === 'allied' && enemyCapLeft > 0) {
      faction = 'hostile';
      enemyCapLeft -= 1;
    }
    baseStates[node.id] = {
      ...st,
      faction,
    };
  }

  const worldDay = opts.yearsPast * 30 * 12;
  const pilot: PilotAccount = {
    ...fresh.pilot,
    gears,
    activeGearId: gearIds[0],
    baseStates,
    worldNews: [],
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay,
      lastTickAt: 1_000_000,
      paused: false,
    },
  };

  return { pilot, adminConfig };
}

function makeBattle(
  pilot: PilotAccount,
  adminConfig: AdminConfig,
  kind: BattleKind
) {
  const nodes = getMapNodes();
  const targetNode =
    nodes.find((n) => n.initialFaction === 'hostile') ?? nodes[0];
  return createInitialBattleState(
    pilot,
    targetNode.id,
    makeSeededRng(77),
    4,
    adminConfig,
    kind
  );
}

function applyTestMapPack() {
  const pack = generateMapPack({
    nodeCount: 24,
    seed: 'level-floor-1',
    lang: 'vi',
  });
  let extraAllied = 2;
  const adjustedNodes = pack.nodes.map((n) => {
    if (
      extraAllied > 0 &&
      n.initialFaction !== 'allied' &&
      n.baseType !== 'capital'
    ) {
      extraAllied -= 1;
      return { ...n, initialFaction: 'allied' as const };
    }
    return n;
  });
  setActiveMapPack({ ...pack, nodes: adjustedNodes });
}

describe('TASK LEVEL-FLOOR-2: player visibility & world news', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeAll(() => {
    applyTestMapPack();
  });

  afterAll(() => {
    setActiveMapPack(null);
  });

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('LevelFloor2UI', 'striker');
    useGameStore.getState().setLanguage('vi');
    applyTestMapPack();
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

  it('(a) tân thủ -> card, line and news absent', () => {
    const { pilot, adminConfig } = buildScenario({
      yearsPast: 5,
      ownedGearLevels: [90, 85, 80],
      allyCaptured: 8,
      enemyCaptured: 2,
    });
    expect(getWorldLevelView(pilot, adminConfig).active).toBe(false);

    useGameStore.setState({
      screen: 'HANGAR',
      pilot,
      adminConfig,
    });

    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });
    expect(
      container!.querySelector('[data-testid="overview-world-level-card"]')
    ).toBeNull();

    const assaultBattle = makeBattle(pilot, adminConfig, 'assault');
    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          battle: assaultBattle,
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t: (k, p) => translate('vi', k, p),
          onConfirm: () => {},
          pilot,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="prestage-info-world-level"]')
    ).toBeNull();

    useGameStore.getState().tickWorldClock(1_000_000);
    const updatedPilot = useGameStore.getState().pilot;
    expect(
      (updatedPilot.worldNews ?? []).filter((n) => n.kind === 'world_level')
    ).toHaveLength(0);
    expect(updatedPilot.worldLevelState?.lastAnnounced).toBeUndefined();
  });

  it('(b) year 20 fixture -> card texts 72 / 75 / 69 / 50 and Chuẩn bị trận line gated by battle kind', () => {
    const { pilot, adminConfig } = buildScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      allyCaptured: 8,
      enemyCaptured: 2,
    });
    const view = getWorldLevelView(pilot, adminConfig);
    expect(view.active).toBe(true);
    expect(view.worldValue).toBe(72);
    expect(view.ally.value).toBe(75);
    expect(view.enemy.value).toBe(69);
    expect(view.enemyFloor).toBe(50);

    useGameStore.setState({
      screen: 'HANGAR',
      pilot,
      adminConfig,
    });

    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });
    const card = container!.querySelector(
      '[data-testid="overview-world-level-card"]'
    );
    expect(card).not.toBeNull();
    const cardText = card?.textContent ?? '';
    expect(cardText).toContain('72');
    expect(cardText).toContain('(Năm 20)');
    expect(cardText).toContain('75');
    expect(cardText).toContain('69');
    expect(cardText).toContain('50');
    expect(cardText).toContain('Tấn công/Phòng thủ');

    const assaultBattle = makeBattle(pilot, adminConfig, 'assault');
    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          battle: assaultBattle,
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t: (k, p) => translate('vi', k, p),
          onConfirm: () => {},
          pilot,
        })
      );
    });
    const prestageLine = container!.querySelector(
      '[data-testid="prestage-info-world-level"]'
    );
    expect(prestageLine?.textContent).toBe(
      'Cấp thế giới 72 · địch tối thiểu cấp 50'
    );

    const patrolBattle = makeBattle(pilot, adminConfig, 'patrol');
    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          battle: patrolBattle,
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t: (k, p) => translate('vi', k, p),
          onConfirm: () => {},
          pilot,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="prestage-info-world-level"]')
    ).toBeNull();
  });

  it('(c) news emitted once when the value rises, not again at the same value, and keeps save v16', () => {
    const { pilot, adminConfig } = buildScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      allyCaptured: 8,
      enemyCaptured: 2,
    });

    useGameStore.setState({
      screen: 'HANGAR',
      pilot,
      adminConfig,
    });

    // First activation / rise emits once and records lastAnnounced = 72
    useGameStore.getState().tickWorldClock(1_000_000);
    let afterFirst = useGameStore.getState().pilot;
    let wlNews = (afterFirst.worldNews ?? []).filter(
      (n) => n.kind === 'world_level'
    );
    expect(wlNews).toHaveLength(1);
    expect(wlNews[0].params?.level).toBe(72);
    expect(afterFirst.worldLevelState?.lastAnnounced).toBe(72);
    expect(NEWS_KIND_STYLES.world_level).toBeDefined();
    expect(
      getNewsTrend(wlNews[0], DEFAULT_BASE_LIFE_CONFIG.security.bands)
    ).toBe('up');
    expect(
      formatWorldNewsParts(wlNews[0], {
        lang: 'vi',
        t: (k, p) => translate('vi', k, p),
        bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
      }).bodyText
    ).toBe('Cấp thế giới tăng lên 72');

    // Next tick at the same value -> NOT emitted again
    useGameStore.getState().tickWorldClock(1_001_000);
    const afterSame = useGameStore.getState().pilot;
    wlNews = (afterSame.worldNews ?? []).filter(
      (n) => n.kind === 'world_level'
    );
    expect(wlNews).toHaveLength(1);

    // Advance to year 21 (worldValue rises from 72 to 73) -> emits once at 73
    useGameStore.setState({
      pilot: {
        ...afterSame,
        worldClock: {
          ...afterSame.worldClock,
          worldDay: 21 * 30 * 12,
          lastTickAt: 2_000_000,
        },
      },
    });
    useGameStore.getState().tickWorldClock(2_000_000);
    const afterRise = useGameStore.getState().pilot;
    wlNews = (afterRise.worldNews ?? []).filter(
      (n) => n.kind === 'world_level'
    );
    expect(wlNews).toHaveLength(2);
    expect(wlNews[1].params?.level).toBe(73);
    expect(afterRise.worldLevelState?.lastAnnounced).toBe(73);

    // Save stays v16 and migration preserves lastAnnounced & world_level news
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const migrated = migrateSaveData(
      {
        version: CURRENT_SAVE_VERSION,
        pilot: afterRise,
        adminConfig,
      },
      CURRENT_SAVE_VERSION,
      makeSeededRng(99)
    );
    expect(migrated.pilot.worldLevelState?.lastAnnounced).toBe(73);
    expect(
      (migrated.pilot.worldNews ?? []).filter((n) => n.kind === 'world_level')
    ).toHaveLength(2);
  });
});
