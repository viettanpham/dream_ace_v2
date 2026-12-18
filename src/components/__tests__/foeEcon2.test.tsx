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
import {
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandIntelTab } from '../command/CommandIntelTab';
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
  economyEnabled?: boolean;
  fundHealthyAmount?: number;
  garrisonCap?: number;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const lifeCfg = sanitizeBaseLifeConfig(
    base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG
  );
  const tiers =
    typeof overrides?.garrisonCap === 'number'
      ? lifeCfg.tiers.map((tier) => ({
          ...tier,
          garrisonCap: overrides.garrisonCap as number,
        }))
      : lifeCfg.tiers;
  const sanitizedNation = sanitizeNationConfig(DEFAULT_NATION_CONFIG);
  return {
    ...base,
    baseLife: {
      ...lifeCfg,
      tiers,
    },
    nation: {
      ...sanitizedNation,
      switches: {
        ...sanitizedNation.switches,
        enemyLeaders: true,
        enemyManagers: true,
      },
      enemy: {
        ...sanitizedNation.enemy,
        fundHealthyAmount:
          overrides?.fundHealthyAmount ??
          sanitizedNation.enemy.fundHealthyAmount,
        economy: {
          ...sanitizedNation.enemy.economy!,
          enabled: overrides?.economyEnabled ?? true,
        },
      },
    },
  };
}

function buildFixture(worldDay = 40): {
  pilot: PilotAccount;
  alliedId: string;
  neighbourHostileId: string;
  remoteVisibleHostileId: string;
  hiddenHostileId: string;
  scoutedHostileId: string;
  remoteHostileIds: string[];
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
    .filter(
      (n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )
    .map((n) => n.id);
  const hostileIds = nodes
    .filter(
      (n) =>
        (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'hostile'
    )
    .map((n) => n.id);

  const alliedId = alliedIds[0];
  const neighbourHostileId = hostileIds.find((id) =>
    neighbours(id).some((nid) => alliedIds.includes(nid))
  )!;
  const remoteHostileIds = hostileIds.filter(
    (id) => !neighbours(id).some((nid) => alliedIds.includes(nid))
  );
  const hiddenHostileId = remoteHostileIds[0];
  const remoteVisibleHostileId = remoteHostileIds[1];
  const scoutedHostileId = remoteHostileIds[2] ?? remoteVisibleHostileId;

  // Ensure no hostile node accidentally has intel level 3 unless explicitly set
  const cleanStates = { ...withLife.baseStates };
  for (const id of hostileIds) {
    const st = cleanStates[id];
    if (st?.life) {
      cleanStates[id] = {
        ...st,
        life: {
          ...st.life,
          traits: [],
          buildings: [],
          intelUntil: undefined,
          intelLv2Until: undefined,
        },
      };
    }
  }
  // Ensure allied nodes do not grant revealHidden radius to neighbourHostileId
  for (const id of alliedIds) {
    const st = cleanStates[id];
    if (st?.life) {
      cleanStates[id] = {
        ...st,
        life: {
          ...st.life,
          traits: [],
          buildings: [],
        },
      };
    }
  }

  const pilot: PilotAccount = {
    ...withLife,
    baseStates: cleanStates,
    unlockedSectorIds: [alliedId, remoteVisibleHostileId],
    managers: {
      byId: {},
      candidateIds: [],
      candidatesMonth: 8,
    },
    enemyFaction: {
      name: 'Đế quốc Umbra',
      leaderId: 'l1-varnus',
      termStartMonth: 1,
      termsServed: 1,
      approval: 50,
      approvalVss: 70,
      startHostileCount: hostileIds.length,
      startAlliedCount: alliedIds.length,
      history: [],
      fund: 50000,
      fundLedger: [],
    },
  };

  return {
    pilot,
    alliedId,
    neighbourHostileId,
    remoteVisibleHostileId,
    hiddenHostileId,
    scoutedHostileId,
    remoteHostileIds,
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

describe('FOE-ECON-2 — Enemy treasury intel display', () => {
  it('1) shows band texts at intel level 2 in Tình báo tab and hostile base briefing', () => {
    const fx = buildFixture(40);
    const admin = makeAdmin({ fundHealthyAmount: 50000 });

    const setFunds = (nationalFund: number, baseFund: number): PilotAccount => {
      const target = fx.pilot.baseStates[fx.neighbourHostileId];
      return {
        ...fx.pilot,
        baseStates: {
          ...fx.pilot.baseStates,
          [fx.neighbourHostileId]: {
            ...target,
            life: {
              ...target.life!,
              fund: baseFund,
            },
          },
        },
        enemyFaction: {
          ...fx.pilot.enemyFaction!,
          fund: nationalFund,
        },
      };
    };

    // >= 150% -> Dồi dào (75.000 / 7.500)
    useGameStore.setState({
      pilot: setFunds(80000, 8000),
      adminConfig: admin,
      selectedSectorId: fx.neighbourHostileId,
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: Dồi dào');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
        ?.textContent
    ).toBe('Quỹ căn cứ: Dồi dào');

    // 50%-150% -> Ổn định (50.000 / 5.000)
    useGameStore.setState({
      pilot: setFunds(50000, 5000),
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: Ổn định');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
        ?.textContent
    ).toBe('Quỹ căn cứ: Ổn định');

    // < 50% -> Cạn kiệt (20.000 / 2.000)
    useGameStore.setState({
      pilot: setFunds(20000, 2000),
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: Cạn kiệt');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
        ?.textContent
    ).toBe('Quỹ căn cứ: Cạn kiệt');
  });

  it('2) shows exact CR, last-month net, and garrison at intel level 3', () => {
    const fx = buildFixture(40);
    const admin = makeAdmin({ garrisonCap: 8 });
    const scouted = fx.pilot.baseStates[fx.scoutedHostileId];
    const level3Pilot: PilotAccount = {
      ...fx.pilot,
      baseStates: {
        ...fx.pilot.baseStates,
        [fx.scoutedHostileId]: {
          ...scouted,
          life: {
            ...scouted.life!,
            intelUntil: 45,
            fund: 12400,
            garrison: {
              ...scouted.life!.garrison,
              ready: 6,
            },
          },
        },
      },
      enemyFaction: {
        ...fx.pilot.enemyFaction!,
        leaderIntelUntil: 50,
        fund: 84200,
        fundLedger: [
          {
            month: 8,
            income: 9000,
            subsidy: 1200,
            upkeep: 3100,
            spent: 1000,
          },
        ],
      },
    };

    useGameStore.setState({
      pilot: level3Pilot,
      adminConfig: admin,
      selectedSectorId: fx.scoutedHostileId,
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: 84.200 CR · tháng trước +6.100');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
        ?.textContent
    ).toBe('Quỹ căn cứ: 12.400 CR · đồn trú 6/8');
  });

  it('3) shows ??? / nothing at intel levels 0-1 and renders nothing when economy switch is off', () => {
    const fx = buildFixture(40);
    const nodes = getMapNodes();
    const lowIntelStates = { ...fx.pilot.baseStates };
    for (const n of nodes) {
      lowIntelStates[n.id] = {
        ...lowIntelStates[n.id],
        faction:
          n.id === fx.hiddenHostileId || n.id === fx.remoteVisibleHostileId
            ? 'hostile'
            : 'neutral',
      };
    }

    // Intel level 0 (hiddenHostileId, no visible hostiles)
    const zeroPilot: PilotAccount = {
      ...fx.pilot,
      baseStates: lowIntelStates,
      unlockedSectorIds: [],
    };
    useGameStore.setState({
      pilot: zeroPilot,
      adminConfig: makeAdmin({ economyEnabled: true }),
      selectedSectorId: fx.hiddenHostileId,
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: ???');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
    ).toBeNull();

    // Intel level 1 (remoteVisibleHostileId)
    const onePilot: PilotAccount = {
      ...zeroPilot,
      unlockedSectorIds: [fx.remoteVisibleHostileId],
    };
    useGameStore.setState({
      pilot: onePilot,
      selectedSectorId: fx.remoteVisibleHostileId,
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
        ?.textContent
    ).toBe('Ngân khố: ???');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
    ).toBeNull();

    // Switch OFF -> nothing rendered even at intel level 3
    const scouted = fx.pilot.baseStates[fx.scoutedHostileId];
    const level3Pilot: PilotAccount = {
      ...fx.pilot,
      baseStates: {
        ...fx.pilot.baseStates,
        [fx.scoutedHostileId]: {
          ...scouted,
          life: {
            ...scouted.life!,
            intelUntil: 45,
            fund: 12400,
          },
        },
      },
      enemyFaction: {
        ...fx.pilot.enemyFaction!,
        leaderIntelUntil: 50,
        fund: 84200,
      },
    };
    useGameStore.setState({
      pilot: level3Pilot,
      adminConfig: makeAdmin({ economyEnabled: false }),
      selectedSectorId: fx.scoutedHostileId,
    });
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector('[data-testid="intel-enemy-treasury"]')
    ).toBeNull();

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-enemy-fund-line"]')
    ).toBeNull();
  });
});
