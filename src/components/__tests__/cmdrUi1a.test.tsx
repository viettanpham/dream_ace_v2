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
  recallFleet,
} from '../../engine/fleets';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';

const { recallFleetMock } = vi.hoisted(() => ({
  recallFleetMock: vi.fn<typeof recallFleet>(),
}));

vi.mock('../../engine/fleets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/fleets')>();
  recallFleetMock.mockImplementation((...args) => actual.recallFleet(...args));
  return {
    ...actual,
    recallFleet: recallFleetMock,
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
    role: 'reserve',
    status: 'capital',
    autoOrders: false,
    pool: { ready: 20, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
    ...overrides,
  };
}

function makeTestPilot(): PilotAccount {
  const base = clonePilot(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: ['iron_citadel', 'debris_belt', 'vanguard_shipyard'],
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
    },
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    cmdrEscortOrder: ['cmdr_e1'],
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
    makeCmdrFleet('cmdr_e1', 'Bắc Đẩu', {
      status: 'escort',
      role: 'defend',
      pool: { ready: 24, damagedUntil: [15, 16], restUntil: [] },
      command: { vices: [null], officers: [null], reserve: [] },
    }),
    makeCmdrFleet('cmdr_w1', 'Sao Mai', {
      status: 'capital',
      role: 'reserve',
    }),
    makeCmdrFleet('cmdr_m1', 'Tiên Phong', {
      status: 'moving',
      locationId: 'iron_citadel',
      targetId: 'debris_belt',
      role: 'patrol',
      etaDay: 13,
      route: [
        { from: 'iron_citadel', to: 'debris_belt', kind: 'flight', days: 3 },
      ],
      currentLegIndex: 0,
      legStartDay: 10,
      moveStartDay: 10,
    }),
    makeCmdrFleet('cmdr_p1', 'Canh Gác', {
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
  const btn = container!.querySelector(
    '[data-testid="command-tab-cmdr"]'
  ) as HTMLButtonElement | null;
  expect(btn).not.toBeNull();
  act(() => {
    btn!.click();
  });
}

function openFleetDetail(id: string) {
  const openBtn = container!.querySelector(
    `[data-testid="cmdr-fleet-open-${id}"]`
  ) as HTMLButtonElement | null;
  expect(openBtn).not.toBeNull();
  act(() => {
    openBtn!.click();
  });
}

beforeEach(() => {
  window.localStorage.clear();
  recallFleetMock.mockClear();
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
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
});

describe('TASK CMDR-UI-1a — Summary & Fleet Detail UI', () => {
  it('1) renders one row per fleet with status in words and GEAR count', () => {
    openCmdrTab();

    const rows = container!.querySelectorAll('[data-testid^="cmdr-fleet-row-"]');
    expect(rows.length).toBe(4);
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_e1"]')?.textContent
    ).toContain('Đi cùng chỉ huy');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_w1"]')?.textContent
    ).toContain('Chờ ở thủ đô');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_m1"]')?.textContent
    ).toContain('Đang đi, còn 3 ngày');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-status-cmdr_p1"]')?.textContent
    ).toContain('Đóng ở');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-gear-cmdr_e1"]')?.textContent
    ).toContain('24/26 GEAR');
    expect(
      container!.querySelector('[data-testid="cmdr-escort-toggle"]')?.getAttribute('aria-expanded')
    ).toBe('false');
  });

  it('2) tapping a fleet name opens detail page and [Quay lại] returns to summary', () => {
    openCmdrTab();
    openFleetDetail('cmdr_e1');

    expect(container!.querySelector('[data-testid="cmdr-fleet-detail"]')).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="cmdr-detail-title"]')?.textContent
    ).toBe('Hạm đội VSS Commander - Bắc Đẩu');
    expect(
      container!.querySelector('[data-testid="cmdr-detail-role"]')?.textContent
    ).toContain('Phòng thủ');
    expect(
      container!.querySelector('[data-testid="cmdr-fleet-detail"]')?.textContent
    ).toContain('Trụ sở hạm đội: Thủ đô');

    const backBtn = container!.querySelector(
      '[data-testid="cmdr-detail-back-btn"]'
    ) as HTMLButtonElement | null;
    expect(backBtn).not.toBeNull();
    act(() => {
      backBtn!.click();
    });

    expect(container!.querySelector('[data-testid="cmdr-fleet-detail"]')).toBeNull();
    expect(container!.querySelector('[data-testid="cmdr-fleet-list"]')).not.toBeNull();
  });

  it('3) GEAR status section hides zero counts and has no "Lính" line', () => {
    openCmdrTab();
    openFleetDetail('cmdr_e1');

    const section = container!.querySelector('[data-testid="cmdr-detail-gear-section"]');
    expect(section).not.toBeNull();
    expect(section!.querySelector('[data-testid="cmdr-gear-line-escort"]')?.textContent).toContain('24');
    expect(section!.querySelector('[data-testid="cmdr-gear-line-damaged"]')?.textContent).toContain('2');
    expect(section!.querySelector('[data-testid="cmdr-gear-line-rest"]')).toBeNull();
    expect(section!.querySelector('[data-testid="cmdr-gear-line-lent"]')).toBeNull();
    expect(section!.querySelector('[data-testid="cmdr-gear-line-in-battle"]')).toBeNull();
    expect(section!.textContent).not.toContain('Lính');
  });

  it('4) officer rows show Hạm trưởng, Hạm phó, Sĩ quan with buff + arrow or "Trống"', () => {
    openCmdrTab();
    openFleetDetail('cmdr_e1');

    const captainRow = container!.querySelector('[data-testid="cmdr-officer-row-captain"]');
    const viceRow = container!.querySelector('[data-testid="cmdr-officer-row-vice-0"]');
    const officerRow = container!.querySelector('[data-testid="cmdr-officer-row-officer-0"]');

    expect(captainRow).not.toBeNull();
    const isEmptyCaptain = captainRow!.textContent!.includes('Trống');
    expect(captainRow!.tagName).toBe(isEmptyCaptain ? 'DIV' : 'BUTTON');
    expect(captainRow!.textContent).toContain('Hạm trưởng');
    const hasArrowOrEmpty =
      captainRow!.querySelector('[aria-label="Tăng"], [aria-label="Giảm"]') !== null ||
      isEmptyCaptain;
    expect(hasArrowOrEmpty).toBe(true);

    expect(viceRow).not.toBeNull();
    expect(viceRow!.tagName).toBe('DIV');
    expect(viceRow!.textContent).toContain('Hạm phó');
    expect(viceRow!.textContent).toContain('Trống');

    expect(officerRow).not.toBeNull();
    expect(officerRow!.tagName).toBe('DIV');
    expect(officerRow!.textContent).toContain('Sĩ quan');
    expect(officerRow!.textContent).toContain('Trống');
  });

  it('5) "Gọi về" calls recallFleet and "Thu hồi" is gone', () => {
    openCmdrTab();
    openFleetDetail('cmdr_m1');

    const recallBtn = container!.querySelector(
      '[data-testid="cmdr-detail-recall-btn"]'
    ) as HTMLButtonElement | null;
    expect(recallBtn).not.toBeNull();
    expect(recallBtn!.textContent).toContain('Gọi về');
    expect(container!.textContent).not.toContain('Thu hồi');

    act(() => {
      recallBtn!.click();
    });

    expect(recallFleetMock).toHaveBeenCalledTimes(1);
    expect(recallFleetMock.mock.calls[0][1]).toBe('cmdr_m1');
  });
});
