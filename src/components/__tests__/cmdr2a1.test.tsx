// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureStartingFleetAdmirals } from '../../engine/admirals';
import { getCommanderFleetsView } from '../../engine/commanderFleets';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import { createTaskForce } from '../../engine/taskForces';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';

const { createTaskForceMock } = vi.hoisted(() => ({
  createTaskForceMock: vi.fn<typeof createTaskForce>(),
}));

vi.mock('../../engine/taskForces', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/taskForces')>();
  createTaskForceMock.mockImplementation((...args) =>
    actual.createTaskForce(...args)
  );
  return {
    ...actual,
    createTaskForce: createTaskForceMock,
  };
});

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
    targetId: undefined,
    etaDay: undefined,
    role: 'reserve',
    status: 'capital',
    autoOrders: false,
    pool: {
      ready: 20,
      damagedUntil: [],
    },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
    ...overrides,
  };
}

function makePilotWithCmdrFleets(): PilotAccount {
  const base = clonePilot(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: [
      'iron_citadel',
      'debris_belt',
      'vanguard_shipyard',
      'border_outpost',
    ],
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
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      vanguard_shipyard: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      border_outpost: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      veridian_colony: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      aegis_relay: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    cmdrEscortOrder: ['cmdr_e1', 'cmdr_e2'],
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
    makeCmdrFleet('cmdr_e1', 'Hạm đội Hộ vệ 1', { status: 'escort' }),
    makeCmdrFleet('cmdr_e2', 'Hạm đội Hộ vệ 2', { status: 'escort' }),
    makeCmdrFleet('cmdr_j1', 'Hạm đội Gia nhập 1', {
      status: 'joining',
      locationId: 'iron_citadel',
      targetId: 'iron_citadel',
      etaDay: 12,
    }),
    makeCmdrFleet('cmdr_w1', 'Hạm đội Chờ 1', { status: 'capital' }),
    makeCmdrFleet('cmdr_w2', 'Hạm đội Chờ 2', { status: 'capital' }),
    makeCmdrFleet('cmdr_m1', 'Hạm đội Đang đi 1', {
      status: 'moving',
      locationId: 'iron_citadel',
      targetId: 'debris_belt',
      role: 'defend',
      etaDay: 13,
    }),
    makeCmdrFleet('cmdr_p1', 'Hạm đội Đóng quân 1', {
      status: 'at_base',
      locationId: 'debris_belt',
      role: 'defend',
    })
  );
  return ensureStartingFleetAdmirals(nextPilot, admin, () => 0.25);
}

function openCmdrTab() {
  act(() => {
    root!.render(createElement(CommandView));
  });
  const cmdrTabBtn = container!.querySelector(
    '[data-testid="command-tab-cmdr"]'
  ) as HTMLButtonElement | null;
  expect(cmdrTabBtn).not.toBeNull();
  act(() => {
    cmdrTabBtn!.click();
  });
}

function setRangeValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
  window.localStorage.clear();
  createTaskForceMock.mockClear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  const admin = cloneAdmin(baseAdminSnapshot);
  admin.fleets = {
    ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      ...(admin.fleets?.commander ?? {}),
      switchOn: true,
    },
  };
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'command',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: makePilotWithCmdrFleets(),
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
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
});

describe('TASK CMDR-2a1 — CommandCmdrTab ("Hạm đội VSS Commander") UI', () => {
  it('1) renders header numbers and one row per fleet in the right block', () => {
    const state = useGameStore.getState();
    const view = getCommanderFleetsView(state.pilot, state.adminConfig, 'vi');

    openCmdrTab();

    expect(container!.querySelector('[data-testid="command-cmdr-tab"]')).not.toBeNull();

    const countsLine =
      container!.querySelector('[data-testid="cmdr-counts-line"]')?.textContent ?? '';
    expect(countsLine).toContain(`${view.total} hạm (tối đa ${view.maxFleets})`);
    expect(countsLine).toContain(`Đi cùng ${view.escortCount}`);
    expect(countsLine).toContain(`Chờ ở thủ đô ${view.waitingCount}`);
    expect(countsLine).toContain(`Đang đi ${view.movingCount}`);
    expect(countsLine).toContain(`Đóng ở căn cứ ${view.postedCount}`);

    const poolLine =
      container!.querySelector('[data-testid="cmdr-pool-line"]')?.textContent ?? '';
    expect(poolLine).toContain(`${view.pool.used}/${view.pool.cap}`);

    expect(container!.querySelectorAll('[data-testid^="cmdr-fleet-row-"]').length).toBe(7);
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-row-cmdr_e1"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-row-cmdr_j1"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-row-cmdr_w1"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-row-cmdr_m1"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-row-cmdr_p1"]')
    ).not.toBeNull();
  });

  it('2) clicking the up button changes the escort order', () => {
    openCmdrTab();

    const escortToggle = container!.querySelector(
      '[data-testid="cmdr-escort-toggle"]'
    ) as HTMLButtonElement | null;
    expect(escortToggle).not.toBeNull();
    act(() => {
      escortToggle!.click();
    });

    const beforeRows = Array.from(
      container!.querySelectorAll('[data-testid^="cmdr-escort-row-"]')
    ).map((el) => el.getAttribute('data-testid'));
    expect(beforeRows).toEqual([
      'cmdr-escort-row-cmdr_e1',
      'cmdr-escort-row-cmdr_e2',
    ]);

    const upBtn = container!.querySelector(
      '[data-testid="cmdr-escort-up-cmdr_e2"]'
    ) as HTMLButtonElement | null;
    expect(upBtn).not.toBeNull();
    expect(upBtn!.disabled).toBe(false);

    act(() => {
      upBtn!.click();
    });

    expect(useGameStore.getState().pilot.cmdrEscortOrder).toEqual([
      'cmdr_e2',
      'cmdr_e1',
    ]);
    const afterRows = Array.from(
      container!.querySelectorAll('[data-testid^="cmdr-escort-row-"]')
    ).map((el) => el.getAttribute('data-testid'));
    expect(afterRows).toEqual([
      'cmdr-escort-row-cmdr_e2',
      'cmdr-escort-row-cmdr_e1',
    ]);
  });

  it('3) dispatching 2 selected waiting fleets calls createTaskForce and shows days', () => {
    openCmdrTab();

    const multiBtn = container!.querySelector(
      '[data-testid="cmdr-multi-dispatch-btn"]'
    ) as HTMLButtonElement | null;
    expect(multiBtn).not.toBeNull();
    act(() => {
      multiBtn!.click();
    });

    const baseSelect = container!.querySelector(
      '[data-testid="cmdr-dispatch-base-select"]'
    ) as HTMLSelectElement | null;
    expect(baseSelect).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        'value'
      )?.set;
      setter?.call(baseSelect!, 'debris_belt');
      baseSelect!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const check1 = container!.querySelector(
      '[data-testid="cmdr-tf-check-cmdr_w1"]'
    ) as HTMLInputElement | null;
    const check2 = container!.querySelector(
      '[data-testid="cmdr-tf-check-cmdr_w2"]'
    ) as HTMLInputElement | null;
    expect(check1).not.toBeNull();
    expect(check2).not.toBeNull();

    act(() => {
      check1!.click();
      check2!.click();
    });

    const nextBtn = container!.querySelector(
      '[data-testid="cmdr-tf-next-btn"]'
    ) as HTMLButtonElement | null;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn!.disabled).toBe(false);
    act(() => {
      nextBtn!.click();
    });

    const preview =
      container!.querySelector('[data-testid="cmdr-tf-group-arrive"]')
        ?.textContent ?? '';
    expect(preview).toMatch(/\d+\s*ngày/);

    const dispatchBtn = container!.querySelector(
      '[data-testid="cmdr-tf-submit-btn"]'
    ) as HTMLButtonElement | null;
    expect(dispatchBtn).not.toBeNull();

    act(() => {
      dispatchBtn!.click();
    });

    expect(createTaskForceMock).toHaveBeenCalledTimes(1);
    expect(
      createTaskForceMock.mock.calls[0][1].members.map((m) => m.fleetId).sort()
    ).toEqual(['cmdr_w1', 'cmdr_w2']);

    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_w1"]')
        ?.textContent
    ).toContain('Đang đi');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_w2"]')
        ?.textContent
    ).toContain('Đang đi');
  });

  it('4) [100% quỹ chỉ huy] stores 0 and the slider stores its value', () => {
    openCmdrTab();

    const allWalletBtn = container!.querySelector(
      '[data-testid="cmdr-wallet-all-btn"]'
    ) as HTMLButtonElement | null;
    expect(allWalletBtn).not.toBeNull();

    act(() => {
      allWalletBtn!.click();
    });
    expect(useGameStore.getState().pilot.cmdrNationSharePct).toBe(0);
    expect(allWalletBtn!.getAttribute('aria-pressed')).toBe('true');

    const slider = container!.querySelector(
      '[data-testid="cmdr-nation-share-slider"]'
    ) as HTMLInputElement | null;
    expect(slider).not.toBeNull();

    act(() => {
      setRangeValue(slider!, '55');
    });
    expect(useGameStore.getState().pilot.cmdrNationSharePct).toBe(55);
    expect(allWalletBtn!.getAttribute('aria-pressed')).toBe('false');
  });
});
