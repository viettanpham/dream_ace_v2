// @vitest-environment jsdom
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SECTORS_CATALOG } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { AutoMissionRun, Fleet, PilotAccount } from '../../types/game';
import { MAP_FORCES_PREFS_STORAGE_KEY } from '../../utils/statusDisplayPrefs';
import { getBaseForceBadges, getMarchLines } from '../mapForcesBadges';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

function makeTestFleet(
  id: string,
  gear: number,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    flagship: 'cruiser',
    role: 'assault',
    status: 'at_base',
    locationId: 'border_outpost',
    pool: { ready: gear, damagedUntil: [] },
    missionPct: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;

beforeEach(() => {
  window.localStorage.clear();
  basePilotSnapshot = useGameStore.getState().pilot;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  setViewport(1280, 800);
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'map',
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  if (basePilotSnapshot) {
    useGameStore.setState({ pilot: basePilotSnapshot });
    basePilotSnapshot = null;
  }
  window.localStorage.clear();
});

describe('TASK MAP-FORCES-1', () => {
  it('(a) prioritizes garrison > orbit medals (commander, national, base) > patrol > pirateHunt with max 3 visible and hidden overflow', () => {
    const pilot = structuredClone(useGameStore.getState().pilot);
    const alliedSectorId =
      SECTORS_CATALOG.find(
        (s) => (pilot.baseStates[s.id]?.faction ?? s.initialFaction) === 'allied'
      )?.id ?? pilot.unlockedSectorIds[0];

    const existing = pilot.baseStates[alliedSectorId];
    pilot.baseStates[alliedSectorId] = {
      ...existing,
      faction: 'allied',
      life: {
        tier: 1,
        pop: 100,
        supply: 50,
        score: 50,
        traits: [],
        fund: 0,
        buildings: [],
        lastUpdateDay: 1,
        ...(existing?.life ?? {}),
        garrison: { ready: 12, damagedUntil: [] },
        localSquad: { ready: 0, damagedUntil: [] },
        support: { ready: 6, damagedUntil: [] },
        patrolSquad: { ready: 3, damagedUntil: [] },
      },
    };
    pilot.fleets = {
      ally: [
        makeTestFleet('f-cmd', 5, {
          locationId: alliedSectorId,
          kind: 'commander',
          orderedBy: 'commander',
        }),
        makeTestFleet('f-nat', 3, {
          locationId: alliedSectorId,
          orderedBy: 'auto',
          admiralId: null,
        }),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };
    const pirateRun: AutoMissionRun = {
      id: 'run-pirate-1',
      sectorId: alliedSectorId,
      faction: 'allied',
      kind: 'pirate',
      forceRef: 'base',
      committedGroups: [],
      ourStart: 4,
      enemyStart: 4,
      enemyLevel: 1,
      rewardMult: 1,
      won: false,
      ourTotalLosses: 0,
      enemyTotalLosses: 0,
      round: 1,
      rounds: 3,
      hoursPerRound: 4,
      startedAtWorldDay: 1,
      nextRoundWorldDay: 2,
      ourLeft: 4,
      enemyLeft: 3,
      startedDay: 1,
    };
    pilot.autoRuns = [pirateRun];

    const res = getBaseForceBadges(pilot, alliedSectorId);
    expect(res.orbit).toEqual({ commander: 5, national: 3, base: 6 });
    expect(res.garrison).toBe(12);
    expect(res.patrol).toBe(3);
    expect(res.pirateHunt).toBe(4);
    expect(res.visibleBadges.map((b) => [b.id, b.count])).toEqual([
      ['garrison', 12],
      ['orbit_commander', 5],
      ['orbit_national', 3],
    ]);
    // 6 active force items total -> 3 visible + remaining hidden
    expect(res.hidden).toBe(3);
  });

  it('(b) returns no force badges for enemy bases', () => {
    const pilot = structuredClone(useGameStore.getState().pilot);
    const enemySector = SECTORS_CATALOG.find(
      (s) => (pilot.baseStates[s.id]?.faction ?? s.initialFaction) === 'hostile'
    );
    expect(enemySector).toBeDefined();
    const enemyId = enemySector!.id;
    if (!pilot.unlockedSectorIds.includes(enemyId)) {
      pilot.unlockedSectorIds.push(enemyId);
    }
    pilot.fleets = {
      ally: [
        makeTestFleet('f-enemy-node', 7, {
          locationId: enemyId,
          orderedBy: 'commander',
        }),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    const res = getBaseForceBadges(pilot, enemyId);
    expect(res.orbit).toEqual({ base: 0, national: 0, commander: 0 });
    expect(res.garrison).toBe(0);
    expect(res.patrol).toBe(0);
    expect(res.pirateHunt).toBe(0);
    expect(res.besiegers).toBeNull();
    expect(res.pirate).toBe(false);
    expect(res.visibleBadges).toEqual([]);
    expect(res.hidden).toBe(0);
  });

  it('(c) getMarchLines merges fleets of the same kind on the same route and separates different kinds', () => {
    const pilot = structuredClone(useGameStore.getState().pilot);
    const fromId = 'sector_alpha';
    const toId = 'sector_beta';

    pilot.fleets = {
      ally: [
        makeTestFleet('f-nat-1', 4, {
          status: 'moving',
          locationId: fromId,
          targetId: toId,
          route: [{ from: fromId, to: toId, kind: 'flight', days: 2 }],
          currentLegIndex: 0,
          orderedBy: 'auto',
          admiralId: null,
        }),
        makeTestFleet('f-nat-2', 5, {
          status: 'moving',
          locationId: fromId,
          targetId: toId,
          route: [{ from: fromId, to: toId, kind: 'flight', days: 2 }],
          currentLegIndex: 0,
          orderedBy: 'auto',
          admiralId: null,
        }),
        makeTestFleet('f-cmd-1', 6, {
          status: 'moving',
          locationId: fromId,
          targetId: toId,
          route: [{ from: fromId, to: toId, kind: 'flight', days: 2 }],
          currentLegIndex: 0,
          kind: 'commander',
          orderedBy: 'commander',
        }),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    const lines = getMarchLines(pilot);
    expect(lines).toHaveLength(2);
    expect(lines).toContainEqual({
      fromId,
      toId,
      gear: 9,
      kind: 'national',
    });
    expect(lines).toContainEqual({
      fromId,
      toId,
      gear: 6,
      kind: 'commander',
    });
  });

  it('(d) renders medals with inner marks when ON, draws no force badges when OFF, and opens legend once on first visit', () => {
    const pilot = structuredClone(useGameStore.getState().pilot);
    const alliedSectorId =
      SECTORS_CATALOG.find(
        (s) => (pilot.baseStates[s.id]?.faction ?? s.initialFaction) === 'allied'
      )?.id ?? pilot.unlockedSectorIds[0];

    const existing = pilot.baseStates[alliedSectorId];
    pilot.baseStates[alliedSectorId] = {
      ...existing,
      faction: 'allied',
      life: {
        tier: 1,
        pop: 100,
        supply: 50,
        score: 50,
        traits: [],
        fund: 0,
        buildings: [],
        lastUpdateDay: 1,
        ...(existing?.life ?? {}),
        garrison: { ready: 0, damagedUntil: [] },
        localSquad: { ready: 0, damagedUntil: [] },
        support: { ready: 6, damagedUntil: [] },
        patrolSquad: { ready: 0, damagedUntil: [] },
      },
    };
    pilot.fleets = {
      ally: [
        makeTestFleet('f-cmd', 5, {
          locationId: alliedSectorId,
          kind: 'commander',
          orderedBy: 'commander',
        }),
        makeTestFleet('f-nat', 3, {
          locationId: alliedSectorId,
          orderedBy: 'auto',
        }),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    useGameStore.setState({ pilot, selectedSectorId: alliedSectorId });

    act(() => {
      root!.render(createElement(MapView));
    });

    // UI-FRAME-1 ITEM 2a: legend never opens automatically; opens only from (i) button
    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).toBeNull();

    const legendBtn = container!.querySelector(
      '[data-testid="map-forces-legend-btn"]'
    ) as HTMLButtonElement;
    expect(legendBtn).not.toBeNull();
    act(() => {
      legendBtn.click();
    });
    const legendModal = document.body.querySelector(
      '[data-testid="map-forces-legend"]'
    );
    expect(legendModal).not.toBeNull();

    // Close legend and re-mount: stays closed
    const closeBtn = document.body.querySelector(
      '[data-testid="map-forces-legend-close"]'
    ) as HTMLButtonElement;
    act(() => {
      closeBtn.click();
    });
    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).toBeNull();

    act(() => {
      root!.unmount();
      root = createRoot(container!);
      root.render(createElement(MapView));
    });
    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).toBeNull();

    // Toggle ON (default): commander (star), national (flag), base (dot) medals present
    const cmdMedal = container!.querySelector(
      `[data-testid="map-force-medal-${alliedSectorId}-commander"]`
    );
    const natMedal = container!.querySelector(
      `[data-testid="map-force-medal-${alliedSectorId}-national"]`
    );
    const baseMedal = container!.querySelector(
      `[data-testid="map-force-medal-${alliedSectorId}-base"]`
    );
    expect(cmdMedal?.querySelector('[data-medal-mark="star"]')).not.toBeNull();
    expect(natMedal?.querySelector('[data-medal-mark="flag"]')).not.toBeNull();
    expect(baseMedal?.querySelector('[data-medal-mark="dot"]')).not.toBeNull();

    // Tap-card summary renders non-zero plain-words lines under "Lực lượng"
    const summaryBox = container!.querySelector(
      '[data-testid="map-base-forces-card-summary"]'
    );
    expect(summaryBox?.textContent).toContain('Lực lượng');
    expect(summaryBox?.textContent).toContain(
      'Hạm VSS Commander trên quỹ đạo: 5 GEAR'
    );

    // Long-press (500 ms) on a medal shows tooltip with sentence + count
    vi.useFakeTimers();
    act(() => {
      cmdMedal!.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })
      );
      vi.advanceTimersByTime(520);
    });
    const tooltip = container!.querySelector(
      '[data-testid="map-force-tooltip"]'
    );
    expect(tooltip?.textContent).toBe(
      'Hạm VSS Commander trên quỹ đạo: 5 GEAR'
    );
    vi.useRealTimers();

    // Toggle OFF: no force badges or medals drawn
    const toggleBtn = container!.querySelector(
      '[data-testid="map-forces-toggle"]'
    ) as HTMLButtonElement;
    act(() => {
      toggleBtn.click();
    });
    expect(
      container!.querySelector(
        `[data-testid="map-force-medal-${alliedSectorId}-commander"]`
      )
    ).toBeNull();
    expect(
      container!.querySelector(
        `[data-testid="map-node-orbit-ring-${alliedSectorId}"]`
      )
    ).toBeNull();
  });
});
