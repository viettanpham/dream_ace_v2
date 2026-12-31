// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import { initBaseLife } from '../../engine/baseLife';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { neighbours } from '../../engine/frontline';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeAdmin(overrides?: {
  managers?: boolean;
  enemyLeaders?: boolean;
  enemyManagers?: boolean;
  intelMerchant?: boolean;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  return {
    ...base,
    baseLife: {
      ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
    },
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        managers: overrides?.managers ?? false,
        enemyLeaders: overrides?.enemyLeaders ?? false,
        enemyManagers: overrides?.enemyManagers ?? false,
        intelMerchant: overrides?.intelMerchant ?? false,
      },
    },
  };
}

function buildFoe2Fixture(worldDay = 40): {
  pilot: PilotAccount;
  alliedId: string;
  neighbourHostileId: string;
  remoteVisibleHostileId: string;
  hiddenHostileId: string;
  scoutedHostileId: string;
} {
  const base = clonePilot(basePilotSnapshot ?? useGameStore.getState().pilot);
  const withLife = initBaseLife(
    {
      ...base,
      name: 'Vance',
      campaignMonth: 8,
      worldClock: { ...base.worldClock, worldDay },
    },
    DEFAULT_BASE_LIFE_CONFIG
  );

  const nodes = getMapNodes();
  const alliedIds = nodes
    .filter((n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied')
    .map((n) => n.id);
  const hostileIds = nodes
    .filter((n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'hostile')
    .map((n) => n.id);

  const alliedId = alliedIds[0];
  const neighbourHostileId = hostileIds.find((id) =>
    neighbours(id).some((nid) => alliedIds.includes(nid))
  )!;
  const remoteHostiles = hostileIds.filter(
    (id) => !neighbours(id).some((nid) => alliedIds.includes(nid))
  );
  const hiddenHostileId = remoteHostiles[0];
  const remoteVisibleHostileId = remoteHostiles[1];
  const scoutedHostileId = remoteHostiles[2] ?? remoteVisibleHostileId;

  const pilot: PilotAccount = {
    ...withLife,
    unlockedSectorIds: [alliedId, remoteVisibleHostileId],
    enemyFaction: {
      name: 'Đế quốc Umbra',
      leaderId: 'l1-varnus',
      termStartMonth: 1,
      termsServed: 2,
      approval: 48,
      approvalVss: 71,
      startHostileCount: hostileIds.length,
      startAlliedCount: alliedIds.length,
      history: [
        {
          leaderId: 'l2-seraphine',
          fromMonth: 1,
          toMonth: 13,
          reason: 'replaced',
        },
      ],
    },
  };

  return {
    pilot,
    alliedId,
    neighbourHostileId,
    remoteVisibleHostileId,
    hiddenHostileId,
    scoutedHostileId,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  setActiveMapPack(null);
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'command',
    openBaseScreenId: null,
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: makeAdmin(),
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  container = null;
  root = null;
  setActiveMapPack(null);
});

describe('FOE-2 — Faction leaders in Tổng quan, Tình báo tab, and Map briefing', () => {
  it('1) renders enemy leader card across intel 0/1/3, hides when switch OFF, and drops fog immediately when intel drops', () => {
    const fx = buildFoe2Fixture(40);
    // Switch OFF -> nothing rendered
    useGameStore.setState({
      pilot: fx.pilot,
      adminConfig: makeAdmin({ enemyLeaders: false, enemyManagers: false }),
    });
    act(() => {
      root!.render(createElement(CommandView));
    });
    expect(container!.querySelector('[data-testid="overview-leaders-grid"]')).toBeNull();
    expect(container!.querySelector('[data-testid="command-tab-intel"]')).toBeNull();

    // Force intel 0: make all map nodes neutral except remote hidden hostile bases
    const nodes = getMapNodes();
    const zeroIntelStates = { ...fx.pilot.baseStates };
    for (const n of nodes) {
      zeroIntelStates[n.id] = {
        ...zeroIntelStates[n.id],
        faction: n.id === fx.hiddenHostileId ? 'hostile' : 'neutral',
      };
    }
    const zeroPilot: PilotAccount = {
      ...fx.pilot,
      baseStates: zeroIntelStates,
      unlockedSectorIds: [],
    };
    useGameStore.setState({
      pilot: zeroPilot,
      adminConfig: makeAdmin({ enemyLeaders: true }),
    });
    act(() => {
      root!.render(createElement(CommandView));
    });
    const vssToggle = container!.querySelector(
      '[data-testid="overview-vss-leader-toggle"]'
    ) as HTMLButtonElement | null;
    const enemyToggle = container!.querySelector(
      '[data-testid="overview-enemy-leader-toggle"]'
    ) as HTMLButtonElement | null;
    if (vssToggle && vssToggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        vssToggle.click();
      });
    }
    if (enemyToggle && enemyToggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        enemyToggle.click();
      });
    }
    expect(container!.querySelector('[data-testid="overview-vss-leader-title"]')?.textContent).toBe(
      'Tổng chỉ huy Vance'
    );
    expect(container!.querySelector('[data-testid="overview-vss-approval"]')?.textContent).toBe(
      'Lòng dân 71'
    );
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-headline"]')?.textContent).toBe(
      '???'
    );
    expect(
      container!.querySelector('[data-testid="overview-enemy-leader-card"] [data-testid="roster-thumb-silhouette"]')
    ).not.toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-doctrine"]')).toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-metrics"]')).toBeNull();

    // Intel 1: one visible remote hostile base, no allied neighbours
    const oneIntelStates = { ...zeroIntelStates };
    oneIntelStates[fx.remoteVisibleHostileId] = {
      ...fx.pilot.baseStates[fx.remoteVisibleHostileId],
      faction: 'hostile',
    };
    const onePilot: PilotAccount = {
      ...fx.pilot,
      baseStates: oneIntelStates,
      unlockedSectorIds: [fx.remoteVisibleHostileId],
    };
    act(() => {
      useGameStore.setState({ pilot: onePilot });
      root!.render(createElement(CommandView));
    });
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-headline"]')?.textContent).toBe(
      'Chấp chính Varnus Krell · Đế quốc Umbra'
    );
    expect(
      container!.querySelector('[data-testid="overview-enemy-leader-card"] [data-testid="roster-thumb-silhouette"]')
    ).not.toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-doctrine"]')).toBeNull();

    // Intel 3: scouted (intelUntil >= worldDay)
    const threePilot: PilotAccount = {
      ...onePilot,
      baseStates: {
        ...onePilot.baseStates,
        [fx.remoteVisibleHostileId]: {
          ...onePilot.baseStates[fx.remoteVisibleHostileId],
          life: {
            ...onePilot.baseStates[fx.remoteVisibleHostileId].life!,
            intelUntil: 44,
          },
        },
      },
    };
    act(() => {
      useGameStore.setState({ pilot: threePilot });
      root!.render(createElement(CommandView));
    });
    expect(
      container!.querySelector('[data-testid="overview-enemy-leader-card"] [data-testid="pilot-thumb-code-tile"]')
    ).not.toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-doctrine"]')?.textContent).toContain(
      'Hiếu chiến:'
    );
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-metrics"]')?.textContent).toBe(
      'Lòng dân 48 · Nhiệm kỳ 2/3 · còn 5 tháng'
    );

    // ITEM 4: when intel drops back (intelUntil expired), card immediately reverts to intel 1 fog
    const droppedPilot: PilotAccount = {
      ...threePilot,
      worldClock: { ...threePilot.worldClock, worldDay: 50 },
    };
    act(() => {
      useGameStore.setState({ pilot: droppedPilot });
      root!.render(createElement(CommandView));
    });
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-doctrine"]')).toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-metrics"]')).toBeNull();
  });

  it('2) Tình báo tab lists only hostile bases with intel >= 1, shows manager fog levels, scout days & history', () => {
    const fx = buildFoe2Fixture(40);
    const scoutedPilot: PilotAccount = {
      ...fx.pilot,
      unlockedSectorIds: [fx.alliedId, fx.remoteVisibleHostileId, fx.scoutedHostileId],
      baseStates: {
        ...fx.pilot.baseStates,
        [fx.scoutedHostileId]: {
          ...fx.pilot.baseStates[fx.scoutedHostileId],
          life: {
            ...fx.pilot.baseStates[fx.scoutedHostileId].life!,
            intelUntil: 44,
          },
        },
      },
      enemyManagers: {
        byId: {
          'e01-garrick': fx.remoteVisibleHostileId,
          'e02-nyx': fx.neighbourHostileId,
          'e03-hadrik': fx.scoutedHostileId,
          'e04-vesna': fx.hiddenHostileId,
        },
      },
    };

    useGameStore.setState({
      pilot: scoutedPilot,
      adminConfig: makeAdmin({ enemyLeaders: true, enemyManagers: true }),
    });
    act(() => {
      root!.render(createElement(CommandView));
    });

    const milTabBtn = container!.querySelector(
      '[data-testid="command-tab-military"]'
    ) as HTMLButtonElement | null;
    expect(milTabBtn).not.toBeNull();
    act(() => {
      milTabBtn!.click();
    });
    const intelToggle = container!.querySelector(
      '[data-testid="command-section-toggle-intel"]'
    ) as HTMLButtonElement | null;
    if (intelToggle && intelToggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        intelToggle.click();
      });
    }

    expect(container!.querySelector('[data-testid="intel-faction-name"]')?.textContent).toBe(
      'Đế quốc Umbra'
    );
    expect(container!.querySelector('[data-testid="intel-leader-history"]')?.textContent).toContain(
      'Seraphine Vael'
    );

    // Hidden base (intel 0) excluded; visible (1), neighbour (2), scouted (3) included
    expect(container!.querySelector(`[data-testid="intel-base-card-${fx.hiddenHostileId}"]`)).toBeNull();
    const lv1Card = container!.querySelector(`[data-testid="intel-base-card-${fx.remoteVisibleHostileId}"]`);
    const lv2Card = container!.querySelector(`[data-testid="intel-base-card-${fx.neighbourHostileId}"]`);
    const lv3Card = container!.querySelector(`[data-testid="intel-base-card-${fx.scoutedHostileId}"]`);
    expect(lv1Card).not.toBeNull();
    expect(lv2Card).not.toBeNull();
    expect(lv3Card).not.toBeNull();

    expect(lv1Card!.textContent).toContain('Garrick Voss · Thủ thành');
    expect(lv1Card!.querySelector('[data-testid="roster-thumb-silhouette"]')).not.toBeNull();
    expect(lv2Card!.textContent).toContain('Nyx Valloran · Chiến lược gia');
    expect(lv2Card!.querySelector('[data-testid="pilot-thumb-code-tile"]')).not.toBeNull();
    expect(lv3Card!.textContent).toContain('Tình báo: còn 4 ngày');
  });

  it('3) Map briefing shows allied/hostile manager lines by switches & fog and renders nothing when switches OFF', () => {
    const fx = buildFoe2Fixture(40);
    const mgrPilot: PilotAccount = {
      ...fx.pilot,
      managers: {
        byId: {
          'm01-gideon': { status: 'active', sectorId: fx.alliedId },
        },
        candidateIds: [],
        candidatesMonth: 8,
      },
      enemyManagers: {
        byId: {
          'e01-garrick': fx.neighbourHostileId,
          'e02-nyx': fx.remoteVisibleHostileId,
          'e03-hadrik': fx.hiddenHostileId,
        },
      },
    };

    // (a) Switches OFF -> neither line rendered
    useGameStore.setState({
      pilot: mgrPilot,
      selectedSectorId: fx.alliedId,
      adminConfig: makeAdmin({ managers: false, enemyManagers: false }),
    });
    act(() => {
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-manager-line"]')).toBeNull();
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-line"]')).toBeNull();

    // (b) Allied base with Gideon -> "Trưởng căn cứ: Gideon Hale · Thủ thành"; without manager -> "Phó quan"
    act(() => {
      useGameStore.setState({
        adminConfig: makeAdmin({ managers: true, enemyManagers: true }),
      });
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-manager-line"]')?.textContent).toBe(
      'Trưởng căn cứ: Gideon Hale · Thủ thành'
    );

    act(() => {
      useGameStore.setState({
        pilot: { ...mgrPilot, managers: { byId: {}, candidateIds: [], candidatesMonth: 8 } },
      });
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-manager-line"]')?.textContent).toBe(
      'Trưởng căn cứ: Quyền quản lý'
    );

    // (c) Hostile bases at intel 0 / 1 / 2
    act(() => {
      useGameStore.setState({ pilot: mgrPilot, selectedSectorId: fx.hiddenHostileId });
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-line"]')?.textContent).toBe(
      'Trưởng căn cứ: ???'
    );

    act(() => {
      useGameStore.setState({ selectedSectorId: fx.remoteVisibleHostileId });
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-line"]')?.textContent).toBe(
      'Trưởng căn cứ: Nyx Valloran · Chiến lược gia'
    );
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-effect"]')).toBeNull();

    act(() => {
      useGameStore.setState({ selectedSectorId: fx.neighbourHostileId });
      root!.render(createElement(MapView));
    });
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-line"]')?.textContent).toContain(
      'Trưởng căn cứ: Garrick Voss · Thủ thành'
    );
    expect(container!.querySelector('[data-testid="map-briefing-enemy-manager-effect"]')).not.toBeNull();
  });

  it('4) Lòng dân & term metrics on enemy card appear ONLY at intel level 3 (never at level 0, 1, or 2)', () => {
    const fx = buildFoe2Fixture(40);
    // Intel 2 fixture: only neighbourHostileId is hostile & adjacent to alliedId, not scouted
    const nodes = getMapNodes();
    const lv2States = { ...fx.pilot.baseStates };
    for (const n of nodes) {
      if (n.id === fx.alliedId) {
        lv2States[n.id] = { ...lv2States[n.id], faction: 'allied' };
      } else if (n.id === fx.neighbourHostileId) {
        lv2States[n.id] = { ...lv2States[n.id], faction: 'hostile' };
      } else {
        lv2States[n.id] = { ...lv2States[n.id], faction: 'neutral' };
      }
    }

    const lv2Pilot: PilotAccount = {
      ...fx.pilot,
      baseStates: lv2States,
      unlockedSectorIds: [fx.alliedId, fx.neighbourHostileId],
    };

    useGameStore.setState({
      pilot: lv2Pilot,
      adminConfig: makeAdmin({ enemyLeaders: true }),
    });
    act(() => {
      root!.render(createElement(CommandView));
    });
    const enemyToggle4 = container!.querySelector(
      '[data-testid="overview-enemy-leader-toggle"]'
    ) as HTMLButtonElement | null;
    if (enemyToggle4 && enemyToggle4.getAttribute('aria-expanded') === 'false') {
      act(() => {
        enemyToggle4.click();
      });
    }

    // Portrait + doctrine ARE shown at intel 2, but Lòng dân / Nhiệm kỳ MUST be hidden
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-doctrine"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-metrics"]')).toBeNull();
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card"]')?.textContent).not.toContain(
      'Lòng dân'
    );
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card"]')?.textContent).not.toContain(
      'Nhiệm kỳ'
    );

    // Promote to intel 3 -> Lòng dân 48 & Nhiệm kỳ 2/3 appear
    const lv3Pilot: PilotAccount = {
      ...lv2Pilot,
      baseStates: {
        ...lv2Pilot.baseStates,
        [fx.neighbourHostileId]: {
          ...lv2Pilot.baseStates[fx.neighbourHostileId],
          life: {
            ...lv2Pilot.baseStates[fx.neighbourHostileId].life!,
            intelUntil: 45,
          },
        },
      },
    };
    act(() => {
      useGameStore.setState({ pilot: lv3Pilot });
      root!.render(createElement(CommandView));
    });
    expect(container!.querySelector('[data-testid="overview-enemy-leader-card-metrics"]')?.textContent).toBe(
      'Lòng dân 48 · Nhiệm kỳ 2/3 · còn 5 tháng'
    );
  });
});
