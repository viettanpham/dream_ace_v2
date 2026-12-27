// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { createTaskForce } from '../../engine/taskForces';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  Fleet,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { CmdrHelpInboxCard } from '../command/CmdrHelpInboxCard';
import { CommandCmdrDispatch } from '../command/CommandCmdrDispatch';
import type { DispatchBaseOption } from '../command/CommandCmdrEscortSection';
import { CommandCmdrTab } from '../command/CommandCmdrTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let origPilot: PilotAccount | null = null;
let origAdmin: AdminConfig | null = null;
let origLang: 'vi' | 'en' = 'vi';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeCommanderFleet(
  id: string,
  name: string,
  sectorId: string,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: 100,
    flagship: DEFAULT_FLEETS_CONFIG.flagships[0].id,
    role: 'patrol',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready: 40, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: 'adm_alpha',
    ...overrides,
  };
}

function makeFixture(): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  baseA: string;
  baseB: string;
  baseC: string;
  dispatchBases: DispatchBaseOption[];
} {
  const adminConfig = createDefaultAdminConfig();
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      selfFight: { enabled: true, minReadyPct: 30 },
    },
  };
  const nodes = getMapNodes();
  const baseA = nodes[0].id;
  const baseB = nodes[1].id;
  const baseC = nodes[2].id;
  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  const nextBaseStates = { ...(fresh.pilot.baseStates ?? {}) };
  for (const id of [baseA, baseB, baseC]) {
    nextBaseStates[id] = {
      faction: 'allied',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
  }
  const pilot: PilotAccount = {
    ...fresh.pilot,
    credits: 50_000,
    warPoints: 500,
    unlockedSectorIds: [baseA, baseB, baseC],
    lastBattleSectorId: baseA,
    baseStates: nextBaseStates,
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    admirals: {
      legendary: {},
      recruits: [
        {
          id: 'adm_alpha',
          name: 'Alpha Lead',
          classId: 'tactician',
          faction: 'ally',
          fleetId: 'cmdr_1',
        },
      ],
    },
    fleets: {
      ally: [makeCommanderFleet('cmdr_1', 'VSS Spear', baseA)],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
    taskForces: [],
  };
  const dispatchBases: DispatchBaseOption[] = [
    { id: baseA, travelDays: 0, underAttack: false, hasPirate: false },
    { id: baseB, travelDays: 1, underAttack: false, hasPirate: false },
    { id: baseC, travelDays: 2, underAttack: false, hasPirate: false },
  ];
  return { pilot, adminConfig, baseA, baseB, baseC, dispatchBases };
}

function render(node: ReturnType<typeof createElement>) {
  act(() => {
    root!.render(node);
  });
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

describe('CMDR-AUTO-3 UI — missions, help inbox card & fleet detail', () => {
  beforeEach(() => {
    const st = useGameStore.getState();
    origPilot = clone(st.pilot);
    origAdmin = clone(st.adminConfig);
    origLang = st.language;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      useGameStore.getState().setLanguage('vi');
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
    if (origPilot && origAdmin) {
      useGameStore.setState({
        pilot: origPilot,
        adminConfig: origAdmin,
        language: origLang,
        pendingTaskForceDraft: null,
      });
    }
    vi.restoreAllMocks();
  });

  it('dispatches border mission with empty list and shows auto text', () => {
    const { pilot, adminConfig, baseA, dispatchBases } = makeFixture();
    useGameStore.setState({ pilot, adminConfig });
    const onDispatched = vi.fn();

    render(
      createElement(CommandCmdrDispatch, {
        pilot,
        adminConfig,
        worldDay: 10,
        sortedDispatchBases: dispatchBases,
        initialTargetId: baseA,
        onClose: vi.fn(),
        onDispatched,
      })
    );

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-mission-border"]'
        ) as HTMLButtonElement
      ).click();
    });

    const borderList = container!.querySelector(
      '[data-testid="cmdr-tf-border-list"]'
    );
    expect(borderList?.textContent).toContain('Để trống: hạm tự đi');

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

    expect(onDispatched).toHaveBeenCalledTimes(1);
    const tfs = useGameStore.getState().pilot.taskForces ?? [];
    expect(tfs).toHaveLength(1);
    expect(tfs[0].mission).toBe('border');
    expect(tfs[0].assignedBases).toBeUndefined();
    expect(tfs[0].assignedBy).toBe('commander');
  });

  it('passes selected border bases into the created task force', () => {
    const { pilot, adminConfig, baseA, baseB, baseC, dispatchBases } =
      makeFixture();
    useGameStore.setState({ pilot, adminConfig });
    const onDispatched = vi.fn();

    render(
      createElement(CommandCmdrDispatch, {
        pilot,
        adminConfig,
        worldDay: 10,
        sortedDispatchBases: dispatchBases,
        initialTargetId: baseA,
        onClose: vi.fn(),
        onDispatched,
      })
    );

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-mission-border"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          `[data-testid="cmdr-tf-base-check-${baseB}"]`
        ) as HTMLInputElement
      ).click();
      (
        container!.querySelector(
          `[data-testid="cmdr-tf-base-check-${baseC}"]`
        ) as HTMLInputElement
      ).click();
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

    expect(onDispatched).toHaveBeenCalledTimes(1);
    const tf = useGameStore.getState().pilot.taskForces![0];
    expect(tf.mission).toBe('border');
    expect(tf.assignedBases).toEqual([baseB, baseC]);
  });

  it('quick-pick buttons set the days input accurately', () => {
    const { pilot, adminConfig, baseA, dispatchBases } = makeFixture();
    useGameStore.setState({ pilot, adminConfig });

    render(
      createElement(CommandCmdrDispatch, {
        pilot,
        adminConfig,
        worldDay: 10,
        sortedDispatchBases: dispatchBases,
        initialTargetId: baseA,
        onClose: vi.fn(),
        onDispatched: vi.fn(),
      })
    );

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-mission-border"]'
        ) as HTMLButtonElement
      ).click();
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

    const daysInput = container!.querySelector(
      '[data-testid="cmdr-tf-days-input"]'
    ) as HTMLInputElement;

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-days-quick-30"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(daysInput.value).toBe('30');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-days-quick-90"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(daysInput.value).toBe('90');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-days-quick-180"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(daysInput.value).toBe('180');

    act(() => {
      setInputValue(daysInput, '45');
    });
    expect(daysInput.value).toBe('45');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-tf-days-quick-unlimited"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(daysInput.value).toBe('');
  });

  it('help inbox card shows auto team list, edits draft, recalls, and displays no-free-fleet text', () => {
    const { pilot, adminConfig, baseB } = makeFixture();
    const created = createTaskForce(
      pilot,
      {
        mission: 'border',
        assignedBases: [baseB],
        assignedBy: 'auto',
        days: null,
        members: [{ fleetId: 'cmdr_1', gear: 40, whenBusy: 'after' }],
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    const tf = created.taskForce!;
    useGameStore.setState({ pilot: created.pilot, adminConfig });

    const onEdit = vi.fn();
    const onRecall = vi.fn();

    const item: NationInboxItem = {
      id: 'help_auto_1',
      kind: 'cmdr_help',
      action: 'cmdr_help',
      sectorId: baseB,
      amount: 40,
      createdDay: 10,
      deadlineDay: 13,
      status: 'open',
      councilPick: 'reject',
      risk: 'danger',
      payload: {
        sectorId: baseB,
        purpose: 'defend',
        fleetId: 'cmdr_1',
        fleetName: 'VSS Spear',
        gear: 40,
        autoTaskForce: {
          taskForceId: tf.id,
          name: tf.name,
          mission: 'border',
          assignedBy: 'auto',
          list: [baseB],
          leaderId: tf.leaderId,
          leaderName: 'Alpha Lead',
          fleets: [{ fleetId: 'cmdr_1', name: 'VSS Spear', gear: 40 }],
          totalGear: 40,
        },
        autoTaskForceStatus: 'created',
        noFreeFleet: false,
      },
    };

    render(
      createElement(CmdrHelpInboxCard, {
        item,
        pilot: created.pilot,
        remainingDays: 3,
        isInteractive: true,
        onResolve: vi.fn(),
        onEditAutoTeam: onEdit,
        onRecallAutoTeam: onRecall,
      })
    );

    const autoBox = container!.querySelector(
      '[data-testid="inbox-cmdr-help-auto-tf-help_auto_1"]'
    );
    expect(autoBox?.textContent).toContain('Căn cứ chỉ định');
    expect(autoBox?.textContent).toContain('VSS Spear (40 GEAR)');
    expect(autoBox?.textContent).toContain('Alpha Lead');
    expect(autoBox?.textContent).toContain('Không thời hạn');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-cmdr-help-edit-help_auto_1"]'
        ) as HTMLButtonElement
      ).click();
      (
        container!.querySelector(
          '[data-testid="inbox-cmdr-help-recall-help_auto_1"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.calls[0][0]).toMatchObject({
      mission: 'border',
      assignedBases: [baseB],
      replaceTaskForceId: tf.id,
    });
    expect(onRecall).toHaveBeenCalledWith(tf.id);

    // No free fleet variant says so in words
    const emptyItem: NationInboxItem = {
      ...item,
      id: 'help_none_1',
      payload: {
        sectorId: baseB,
        purpose: 'defend',
        gear: 20,
        autoTaskForce: null,
        autoTaskForceStatus: 'no_free_fleet',
        noFreeFleet: true,
      },
    };
    render(
      createElement(CmdrHelpInboxCard, {
        item: emptyItem,
        pilot: created.pilot,
        remainingDays: 3,
        isInteractive: true,
        onResolve: vi.fn(),
      })
    );
    expect(
      container!.querySelector(
        '[data-testid="inbox-cmdr-help-no-free-fleet-help_none_1"]'
      )?.textContent
    ).toContain('Không có hạm đội tự động rảnh');
  });

  it('fleet detail self-fight selector defaults to smart and shows task force info', () => {
    const { pilot, adminConfig, baseB } = makeFixture();
    const created = createTaskForce(
      pilot,
      {
        mission: 'border',
        assignedBases: [baseB],
        assignedBy: 'auto',
        days: 30,
        members: [{ fleetId: 'cmdr_1', gear: 40, whenBusy: 'after' }],
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    useGameStore.setState({ pilot: created.pilot, adminConfig });

    render(createElement(CommandCmdrTab));

    act(() => {
      (
        container!.querySelector(
          '[data-testid="cmdr-fleet-open-cmdr_1"]'
        ) as HTMLButtonElement
      ).click();
    });

    const smartBtn = container!.querySelector(
      '[data-testid="cmdr-self-fight-mode-smart"]'
    ) as HTMLButtonElement;
    expect(smartBtn).not.toBeNull();
    expect(smartBtn.getAttribute('aria-pressed')).toBe('true');
    expect(smartBtn.textContent).toContain('Tự động thông minh');

    const modeSelect = container!.querySelector(
      '[data-testid="cmdr-self-fight-mode-select"]'
    ) as HTMLSelectElement;
    expect(modeSelect.value).toBe('smart');

    const tfSection = container!.querySelector(
      '[data-testid="cmdr-detail-task-force-section"]'
    );
    expect(tfSection?.textContent).toContain('Hỗ trợ biên giới');
    expect(tfSection?.textContent).toContain('Người giao: Tự động');
    expect(tfSection?.textContent).toContain('Còn 30 ngày');
  });
});
