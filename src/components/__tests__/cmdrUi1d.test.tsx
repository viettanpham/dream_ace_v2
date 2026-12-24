// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureStartingFleetAdmirals } from '../../engine/admirals';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import {
  createTaskForce,
  getBaseDispatchStatus,
  previewTaskForce,
  recallTaskForce,
  type BaseDispatchStatus,
} from '../../engine/taskForces';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount, TaskForce } from '../../types/game';
import { CommandView } from '../command/CommandView';

const {
  getBaseDispatchStatusMock,
  previewTaskForceMock,
  createTaskForceMock,
  recallTaskForceMock,
} = vi.hoisted(() => ({
  getBaseDispatchStatusMock: vi.fn<typeof getBaseDispatchStatus>(),
  previewTaskForceMock: vi.fn<typeof previewTaskForce>(),
  createTaskForceMock: vi.fn<typeof createTaskForce>(),
  recallTaskForceMock: vi.fn<typeof recallTaskForce>(),
}));

vi.mock('../../engine/taskForces', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/taskForces')>();
  getBaseDispatchStatusMock.mockImplementation((...args) =>
    actual.getBaseDispatchStatus(...args)
  );
  previewTaskForceMock.mockImplementation((...args) =>
    actual.previewTaskForce(...args)
  );
  createTaskForceMock.mockImplementation((...args) =>
    actual.createTaskForce(...args)
  );
  recallTaskForceMock.mockImplementation((...args) =>
    actual.recallTaskForce(...args)
  );
  return {
    ...actual,
    getBaseDispatchStatus: getBaseDispatchStatusMock,
    previewTaskForce: previewTaskForceMock,
    createTaskForce: createTaskForceMock,
    recallTaskForce: recallTaskForceMock,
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
    maxGear: 20,
    ...overrides,
  };
}

function makeTestPilot(taskForces: TaskForce[] = []): PilotAccount {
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
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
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
    pirateIncidents: [],
    taskForces,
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
    makeCmdrFleet('cmdr_1', 'VSS Alpha', {
      status: 'capital',
      locationId: 'iron_citadel',
      pool: { ready: 12, damagedUntil: [] },
      maxGear: 20,
    }),
    makeCmdrFleet('cmdr_2', 'VSS Beta', {
      status: 'moving',
      locationId: 'iron_citadel',
      targetId: 'vanguard_shipyard',
      etaDay: 13,
      pool: { ready: 8, damagedUntil: [] },
      maxGear: 20,
    })
  );
  return ensureStartingFleetAdmirals(nextPilot, admin, () => 0.25);
}

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function openCmdrDispatch() {
  act(() => {
    root = createRoot(container!);
    root.render(createElement(CommandView));
  });
  const tabBtn = container!.querySelector(
    '[data-testid="command-tab-cmdr"]'
  ) as HTMLButtonElement | null;
  expect(tabBtn).not.toBeNull();
  act(() => {
    tabBtn!.click();
  });
  const openBtn = container!.querySelector(
    '[data-testid="cmdr-multi-dispatch-btn"]'
  ) as HTMLButtonElement | null;
  expect(openBtn).not.toBeNull();
  act(() => {
    openBtn!.click();
  });
}

function makeStatus(kind: BaseDispatchStatus['kind']): BaseDispatchStatus {
  return {
    kind,
    requestedGear: kind === 'request' ? 10 : null,
    suggestedGear: kind === 'request' ? null : 8,
    ownGear: 4,
    enemyGear: kind === 'attack' || kind === 'pirate' ? 6 : null,
    deadlineDays: kind === 'normal' ? null : 5,
    shieldPct: 80,
    hpPct: 90,
  };
}

describe('CMDR-UI-1d — Task force dispatch UI', () => {
  beforeEach(() => {
    getBaseDispatchStatusMock.mockClear();
    previewTaskForceMock.mockClear();
    createTaskForceMock.mockClear();
    recallTaskForceMock.mockClear();

    const state = useGameStore.getState();
    if (!basePilotSnapshot) basePilotSnapshot = clone(state.pilot);
    if (!baseAdminSnapshot) baseAdminSnapshot = clone(state.adminConfig);

    const admin = clone(baseAdminSnapshot);
    admin.fleets = {
      ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
      switchOn: true,
      commander: {
        ...(admin.fleets?.commander ?? DEFAULT_COMMANDER_FLEETS_CONFIG),
        switchOn: true,
        escortMin: 0,
      },
    };
    useGameStore.setState({
      pilot: makeTestPilot(),
      adminConfig: admin,
      language: 'vi',
      hasSaveData: true,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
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
    const actual = await vi.importActual<typeof import('../../engine/taskForces')>(
      '../../engine/taskForces'
    );
    getBaseDispatchStatusMock.mockImplementation((...args) =>
      actual.getBaseDispatchStatus(...args)
    );
    previewTaskForceMock.mockImplementation((...args) =>
      actual.previewTaskForce(...args)
    );
    createTaskForceMock.mockImplementation((...args) =>
      actual.createTaskForce(...args)
    );
    recallTaskForceMock.mockImplementation((...args) =>
      actual.recallTaskForce(...args)
    );
  });

  it('1) shows status frame title in words for each kind and links capital word in waiting status', () => {
    const cases: Array<[BaseDispatchStatus['kind'], string]> = [
      ['attack', 'Khẩn cấp: đang bị đánh'],
      ['pirate', 'Có cướp biển'],
      ['request', 'Chính quyền xin thêm quân'],
      ['normal', 'Bình thường'],
    ];

    for (const [kind, expectedTitle] of cases) {
      getBaseDispatchStatusMock.mockReturnValue(makeStatus(kind));
      if (root) {
        act(() => {
          root!.unmount();
        });
        root = null;
      }
      openCmdrDispatch();
      const frame = container!.querySelector('[data-testid="cmdr-tf-status-frame"]');
      expect(frame?.getAttribute('data-kind')).toBe(kind);
      expect(
        container!.querySelector('[data-testid="cmdr-tf-status-title"]')?.textContent
      ).toBe(expectedTitle);
    }

    const waitingStatus = container!.querySelector(
      '[data-testid="cmdr-fleet-status-cmdr_1"]'
    );
    expect(waitingStatus?.textContent).toContain('Chờ ở thủ đô');
    const capitalLinkBtn = Array.from(
      waitingStatus?.querySelectorAll('button') ?? []
    ).find((b) => b.textContent?.trim() === 'thủ đô');
    expect(capitalLinkBtn).toBeDefined();
  });

  it('2) sends edited GEAR count to previewTaskForce', () => {
    openCmdrDispatch();
    previewTaskForceMock.mockClear();

    const gearInput = container!.querySelector(
      '[data-testid="cmdr-tf-gear-cmdr_1"]'
    ) as HTMLInputElement | null;
    expect(gearInput).not.toBeNull();
    act(() => {
      setInputValue(gearInput!, '5');
    });

    const hit = previewTaskForceMock.mock.calls.some((call) =>
      call[1].members.some((m) => m.fleetId === 'cmdr_1' && m.gear === 5)
    );
    expect(hit).toBe(true);
  });

  it('3) shows busy state and defaults busy fleet choice to after', () => {
    openCmdrDispatch();
    const busyBox = container!.querySelector('[data-testid="cmdr-tf-busy-cmdr_2"]');
    expect(busyBox).not.toBeNull();
    expect(busyBox!.textContent).toContain('đang bận');

    const afterBtn = container!.querySelector(
      '[data-testid="cmdr-tf-when-after-cmdr_2"]'
    );
    const nowBtn = container!.querySelector(
      '[data-testid="cmdr-tf-when-now-cmdr_2"]'
    );
    expect(afterBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(nowBtn?.getAttribute('aria-pressed')).toBe('false');
  });

  it('4) step 2 confirm calls createTaskForce with edited name, leader, and engageEarly false', () => {
    openCmdrDispatch();
    const check1 = container!.querySelector(
      '[data-testid="cmdr-tf-check-cmdr_1"]'
    ) as HTMLInputElement;
    act(() => {
      check1.click();
    });
    const nextBtn = container!.querySelector(
      '[data-testid="cmdr-tf-next-btn"]'
    ) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(false);
    act(() => {
      nextBtn.click();
    });

    const engageEarly = container!.querySelector(
      '[data-testid="cmdr-tf-engage-early"]'
    ) as HTMLInputElement;
    expect(engageEarly.checked).toBe(false);

    const nameInput = container!.querySelector(
      '[data-testid="cmdr-tf-name-input"]'
    ) as HTMLInputElement;
    act(() => {
      setInputValue(nameInput, 'Đội Tiên Phong');
    });

    const leaderSelect = container!.querySelector(
      '[data-testid="cmdr-tf-leader-select"]'
    ) as HTMLSelectElement;
    const expectedLeader = leaderSelect.value;

    const submitBtn = container!.querySelector(
      '[data-testid="cmdr-tf-submit-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      submitBtn.click();
    });

    expect(createTaskForceMock).toHaveBeenCalledTimes(1);
    const arg = createTaskForceMock.mock.calls[0][1];
    expect(arg.name).toBe('Đội Tiên Phong');
    expect(arg.leaderId).toBe(expectedLeader || null);
    expect(arg.engageEarly).toBe(false);
  });

  it('5) stays on step 2 and displays fleet + reason when createTaskForce refuses', () => {
    createTaskForceMock.mockImplementationOnce((pilot) => ({
      ok: false,
      reason: 'leader_required',
      fleetId: 'cmdr_1',
      pilot,
    }));
    openCmdrDispatch();

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-check-cmdr_1"]'
        ) as HTMLInputElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-next-btn"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-submit-btn"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(container!.querySelector('[data-testid="cmdr-tf-step2"]')).not.toBeNull();
    const errText =
      container!.querySelector('[data-testid="cmdr-tf-submit-error"]')?.textContent ?? '';
    expect(errText).toContain('VSS Alpha');
    expect(errText.length).toBeGreaterThan('VSS Alpha'.length);
  });

  it('6) confirming Gọi về in active task forces calls recallTaskForce', () => {
    const tf: TaskForce = {
      id: 'tf_1',
      name: 'Đội số 1',
      targetSectorId: 'debris_belt',
      role: 'defend',
      days: null,
      leaderId: 'adm_alpha',
      memberFleetIds: ['cmdr_1'],
      engageEarly: false,
      status: 'gathering',
      createdDay: 10,
    };
    useGameStore.setState({ pilot: makeTestPilot([tf]) });
    openCmdrDispatch();

    const activeSection = container!.querySelector(
      '[data-testid="cmdr-active-task-forces"]'
    );
    expect(activeSection).not.toBeNull();

    const recallBtn = container!.querySelector(
      '[data-testid="cmdr-tf-recall-btn-tf_1"]'
    ) as HTMLButtonElement;
    act(() => {
      recallBtn.click();
    });

    const confirmBtn = container!.querySelector(
      '[data-testid="cmdr-tf-recall-confirm-btn-tf_1"]'
    ) as HTMLButtonElement | null;
    expect(confirmBtn).not.toBeNull();
    act(() => {
      confirmBtn!.click();
    });

    expect(recallTaskForceMock).toHaveBeenCalledTimes(1);
    expect(recallTaskForceMock.mock.calls[0][1]).toBe('tf_1');
  });
});
