// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureStartingFleetAdmirals } from '../../engine/admirals';
import type { CommanderFleetViewRow } from '../../engine/commanderFleets';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import {
  recallLoan,
  type CommanderFleetAllocationRow,
} from '../../engine/fleetSupport';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';
import { buildCmdrFleetPlaces } from '../command/cmdrPlaces';

const { recallLoanMock } = vi.hoisted(() => ({
  recallLoanMock: vi.fn<typeof recallLoan>(),
}));

vi.mock('../../engine/fleetSupport', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../engine/fleetSupport')>();
  recallLoanMock.mockImplementation((...args) => actual.recallLoan(...args));
  return {
    ...actual,
    recallLoan: recallLoanMock,
  };
});

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeCmdrFleet(
  id: string,
  name: string,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name,
    kind: 'commander',
    faction: 'ally',
    flagship: 'balanced',
    admiralId: null,
    locationId: 'iron_citadel',
    role: 'defend',
    status: 'capital',
    autoOrders: false,
    pool: { ready: 20, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
    ...overrides,
  };
}

function makeTestPilot(): PilotAccount {
  const base = clone(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = clone(baseAdminSnapshot ?? useGameStore.getState().adminConfig);
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: ['iron_citadel', 'debris_belt', 'vanguard_shipyard'],
    lastBattleSectorId: 'iron_citadel',
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    baseStates: {
      ...(base.baseStates ?? {}),
      iron_citadel: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      debris_belt: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: true,
        attackCountdownMonths: 1,
        attackFromSectorId: 'vanguard_shipyard',
      },
      vanguard_shipyard: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
    pirateIncidents: [
      {
        id: 'pir_1',
        nodeId: 'vanguard_shipyard',
        size: 3,
        createdMonth: 1,
        expiresMonth: 3,
      },
    ],
    cmdrLoans: [
      {
        fleetId: 'cmdr_1',
        sectorId: 'debris_belt',
        purpose: 'mission',
        gearMax: 6,
        untilDay: null,
      },
    ],
  };
  nextPilot.fleets = createInitialPilotFleets(
    nextPilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  nextPilot.fleets.ally = nextPilot.fleets.ally.filter(
    (f) => f.kind !== 'commander'
  );
  nextPilot.fleets.ally.push(
    makeCmdrFleet('cmdr_1', 'Bắc Đẩu', {
      status: 'at_base',
      locationId: 'debris_belt',
      pool: { ready: 12, damagedUntil: [15, 16] },
    }),
    makeCmdrFleet('cmdr_2', 'Sao Mai', {
      status: 'at_base',
      locationId: 'debris_belt',
      pool: { ready: 8, damagedUntil: [] },
    }),
    makeCmdrFleet('cmdr_3', 'Tiên Phong', {
      status: 'at_base',
      locationId: 'vanguard_shipyard',
      pool: { ready: 10, damagedUntil: [] },
    }),
    makeCmdrFleet('cmdr_w1', 'Dự Bị', {
      status: 'capital',
      locationId: 'iron_citadel',
      pool: { ready: 10, damagedUntil: [] },
    })
  );
  return ensureStartingFleetAdmirals(nextPilot, admin, () => 0.25);
}

function openCmdrTab() {
  act(() => {
    root!.render(createElement(CommandView));
  });
  const btn = container!.querySelector(
    '[data-testid="command-tab-cmdr"]'
  ) as HTMLButtonElement | null;
  expect(btn).not.toBeNull();
  act(() => {
    btn!.click();
  });
}

function openByBaseView() {
  const toggle = container!.querySelector(
    '[data-testid="cmdr-view-toggle-base"]'
  ) as HTMLButtonElement | null;
  expect(toggle).not.toBeNull();
  act(() => {
    toggle!.click();
  });
}

beforeEach(() => {
  window.localStorage.clear();
  recallLoanMock.mockClear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clone(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = clone(useGameStore.getState().adminConfig);
  }
  const admin = clone(baseAdminSnapshot);
  admin.fleets = {
    ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
    },
  };
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'command',
    openBaseScreenId: null,
    pilot: makeTestPilot(),
    adminConfig: admin,
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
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
    useGameStore.setState({ pilot: clone(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: clone(baseAdminSnapshot) });
  }
});

describe('TASK CMDR-UI-1c — By-Fleet & By-Base views', () => {
  it('1) cmdrPlaces helper totals add up to fleet total and hides zero counts', () => {
    const alloc: CommanderFleetAllocationRow = {
      fleetId: 'f1',
      fleetName: 'Alpha',
      total: 20,
      ready: 11,
      escort: false,
      posted: 'debris_belt',
      waiting: false,
      moving: false,
      lentMax: 10,
      lentNow: 6,
      lentWhere: [
        { sectorId: 'vanguard_shipyard', count: 4, purpose: 'patrol' },
        { sectorId: 'vanguard_shipyard', count: 2, purpose: 'pirate' },
      ],
      repairing: 3,
      inBattle: 0,
      free: 11,
      unlentFree: 7,
    };
    const row: CommanderFleetViewRow = {
      id: 'f1',
      name: 'Alpha',
      admiral: null,
      flagship: 'balanced',
      flagshipName: 'Balanced',
      ready: 11,
      total: 20,
      maxGear: 100,
      group: 'posted',
      orderIndex: null,
      locationId: 'debris_belt',
      targetId: null,
      daysLeft: null,
      role: 'defend',
      status: 'at_base',
      priority: 1,
      pendingText: null,
      blockedBy: null,
    };

    const places = buildCmdrFleetPlaces({
      alloc,
      row,
      capitalId: 'iron_citadel',
      commanderPos: 'iron_citadel',
    });

    const sum = places.reduce((acc, p) => acc + p.total, 0);
    expect(sum).toBe(20);
    expect(places[0].sectorId).toBe('debris_belt');
    expect(places[0].isStation).toBe(true);
    expect(places[0].lines.some((l) => l.kind === 'in_battle')).toBe(false);
    expect(places[1].sectorId).toBe('vanguard_shipyard');
    expect(places[1].total).toBe(6);
  });

  it('2) cmdrPlaces puts repairing GEAR under station base (commander position for escort)', () => {
    const alloc: CommanderFleetAllocationRow = {
      fleetId: 'f_esc',
      fleetName: 'Escort 1',
      total: 15,
      ready: 12,
      escort: true,
      posted: null,
      waiting: false,
      moving: false,
      lentMax: 0,
      lentNow: 0,
      lentWhere: [],
      repairing: 3,
      inBattle: 0,
      free: 12,
      unlentFree: 12,
    };
    const row: CommanderFleetViewRow = {
      id: 'f_esc',
      name: 'Escort 1',
      admiral: null,
      flagship: 'balanced',
      flagshipName: 'Balanced',
      ready: 12,
      total: 15,
      maxGear: 100,
      group: 'escort',
      orderIndex: 0,
      locationId: 'iron_citadel',
      targetId: null,
      daysLeft: null,
      role: 'defend',
      status: 'escort',
      priority: 1,
      pendingText: null,
      blockedBy: null,
    };

    const places = buildCmdrFleetPlaces({
      alloc,
      row,
      capitalId: 'iron_citadel',
      commanderPos: 'debris_belt',
    });

    expect(places).toHaveLength(1);
    expect(places[0].sectorId).toBe('debris_belt');
    expect(places[0].isStation).toBe(true);
    expect(places[0].lines).toEqual([
      { kind: 'escort', count: 12 },
      { kind: 'repairing', count: 3 },
    ]);
  });

  it('3) by-base view groups two fleets and sorts under-attack then pirates first', () => {
    openCmdrTab();
    openByBaseView();

    const cards = Array.from(
      container!.querySelectorAll('[data-testid^="cmdr-base-card-"]')
    ).map((el) => el.getAttribute('data-testid'));

    expect(cards).toEqual([
      'cmdr-base-card-debris_belt',
      'cmdr-base-card-vanguard_shipyard',
      'cmdr-base-card-iron_citadel',
    ]);
    expect(
      container!.querySelector('[data-testid="cmdr-base-tag-attack-debris_belt"]')
        ?.textContent
    ).toBe('đang bị đánh');
    expect(
      container!.querySelector(
        '[data-testid="cmdr-base-tag-pirate-vanguard_shipyard"]'
      )?.textContent
    ).toBe('có cướp biển');
    expect(
      container!.querySelector('[data-testid="cmdr-base-total-debris_belt"]')
        ?.textContent
    ).toBe('(22)');
    expect(
      container!.querySelectorAll(
        '[data-testid^="cmdr-base-fleet-debris_belt-"]:not([data-testid^="cmdr-base-fleet-open-"])'
      ).length
    ).toBe(2);
  });

  it('4) [Gọi về] on base card calls recallLoan', () => {
    openCmdrTab();
    openByBaseView();

    const btn = container!.querySelector(
      '[data-testid="cmdr-base-recall-debris_belt-cmdr_1"]'
    ) as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn!.textContent).toBe('Gọi về');

    act(() => {
      btn!.click();
    });

    expect(recallLoanMock).toHaveBeenCalledTimes(1);
    expect(recallLoanMock.mock.calls[0][1]).toBe('cmdr_1');
    expect(recallLoanMock.mock.calls[0][2]).toBe('debris_belt');
  });

  it('5) [Điều quân tới đây] opens dispatch bar with the base preselected', () => {
    openCmdrTab();
    expect(container!.querySelector('[data-testid="cmdr-dispatch-bar"]')).toBeNull();

    openByBaseView();
    const dispatchHereBtn = container!.querySelector(
      '[data-testid="cmdr-dispatch-here-vanguard_shipyard"]'
    ) as HTMLButtonElement | null;
    expect(dispatchHereBtn).not.toBeNull();

    act(() => {
      dispatchHereBtn!.click();
    });

    const select = container!.querySelector(
      '[data-testid="cmdr-dispatch-base-select"]'
    ) as HTMLSelectElement | null;
    expect(select).not.toBeNull();
    expect(select!.value).toBe('vanguard_shipyard');
  });
});
