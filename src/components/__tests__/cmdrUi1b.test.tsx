// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let openLibraryEntrySpy: ReturnType<typeof vi.fn>;
let origOpenLibraryEntry: ReturnType<typeof useGameStore.getState>['openLibraryEntry'];

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeTestPilot(): PilotAccount {
  const base = clonePilot(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: ['iron_citadel', 'debris_belt'],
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
    },
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    admirals: {
      legendary: {
        A01: { fleetId: 'cmdr_e1' },
      },
      recruits: [
        {
          id: 'rec_01',
          name: 'Minh Anh',
          classId: 'dot_kich',
          faction: 'ally',
          fleetId: 'cmdr_e1',
        },
      ],
    },
  };
  nextPilot.fleets = createInitialPilotFleets(
    nextPilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  nextPilot.fleets.ally = nextPilot.fleets.ally.filter(
    (f) => f.kind !== 'commander'
  );
  const fleet: Fleet = {
    id: 'cmdr_e1',
    name: 'Bắc Đẩu',
    kind: 'commander',
    faction: 'ally',
    flagship: 'balanced',
    admiralId: 'A01',
    locationId: 'iron_citadel',
    role: 'defend',
    status: 'escort',
    autoOrders: false,
    pool: { ready: 24, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
    command: {
      vices: [null],
      officers: ['rec_01'],
      reserve: [],
    },
  };
  nextPilot.fleets.ally.push(fleet);
  return nextPilot;
}

function openFleetDetail() {
  act(() => {
    root!.render(createElement(CommandView));
  });
  const tabBtn = container!.querySelector(
    '[data-testid="command-tab-cmdr"]'
  ) as HTMLButtonElement | null;
  expect(tabBtn).not.toBeNull();
  act(() => {
    tabBtn!.click();
  });
  const openBtn = container!.querySelector(
    '[data-testid="cmdr-fleet-open-cmdr_e1"]'
  ) as HTMLButtonElement | null;
  expect(openBtn).not.toBeNull();
  act(() => {
    openBtn!.click();
  });
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  origOpenLibraryEntry = useGameStore.getState().openLibraryEntry;
  openLibraryEntrySpy = vi.fn();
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
    openLibraryEntry: openLibraryEntrySpy as typeof origOpenLibraryEntry,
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
  useGameStore.setState({ openLibraryEntry: origOpenLibraryEntry });
  if (basePilotSnapshot) {
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
});

describe('TASK CMDR-UI-1b — Officer Detail Dialog & [Xem gallery]', () => {
  it('1) clicking a filled legendary officer row opens dialog with name, class, tier, and bio', () => {
    openFleetDetail();

    const captainBtn = container!.querySelector(
      '[data-testid="cmdr-officer-row-captain"]'
    ) as HTMLButtonElement | null;
    expect(captainBtn).not.toBeNull();
    expect(captainBtn!.tagName).toBe('BUTTON');

    act(() => {
      captainBtn!.click();
    });

    const dialog = document.body.querySelector('[data-testid="cmdr-officer-dialog"]');
    expect(dialog).not.toBeNull();
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-name"]')?.textContent
    ).toBe('Dorian Wolfe');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-class"]')?.textContent
    ).toContain('Đột kích');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-rank"]')?.textContent
    ).toBe('Hạm trưởng');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-tier"]')?.textContent
    ).toBe('Huyền thoại');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-bio"]')?.textContent
    ).toContain('38');
    expect(dialog!.querySelector('[aria-label="Tăng"], [aria-label="Giảm"]')).not.toBeNull();
  });

  it('2) empty "Trống" row is not tappable and opens no dialog', () => {
    openFleetDetail();

    const viceRow = container!.querySelector(
      '[data-testid="cmdr-officer-row-vice-0"]'
    ) as HTMLElement | null;
    expect(viceRow).not.toBeNull();
    expect(viceRow!.tagName).toBe('DIV');
    expect(viceRow!.textContent).toContain('Trống');

    act(() => {
      viceRow!.click();
    });

    expect(document.body.querySelector('[data-testid="cmdr-officer-dialog"]')).toBeNull();
  });

  it('3) [Xem gallery] calls openLibraryEntry("admiral", id) for legendary admirals', () => {
    openFleetDetail();

    const captainBtn = container!.querySelector(
      '[data-testid="cmdr-officer-row-captain"]'
    ) as HTMLButtonElement | null;
    act(() => {
      captainBtn!.click();
    });

    const galleryBtn = document.body.querySelector(
      '[data-testid="cmdr-officer-gallery-btn"]'
    ) as HTMLButtonElement | null;
    expect(galleryBtn).not.toBeNull();
    expect(galleryBtn!.textContent).toContain('Xem gallery');

    act(() => {
      galleryBtn!.click();
    });

    expect(openLibraryEntrySpy).toHaveBeenCalledTimes(1);
    expect(openLibraryEntrySpy).toHaveBeenCalledWith('admiral', 'A01');
    expect(document.body.querySelector('[data-testid="cmdr-officer-dialog"]')).toBeNull();
  });

  it('4) recruit officer dialog shows "Tuyển mộ", detachment note, and no gallery button', () => {
    openFleetDetail();

    const officerBtn = container!.querySelector(
      '[data-testid="cmdr-officer-row-officer-0"]'
    ) as HTMLButtonElement | null;
    expect(officerBtn).not.toBeNull();
    expect(officerBtn!.tagName).toBe('BUTTON');

    act(() => {
      officerBtn!.click();
    });

    const dialog = document.body.querySelector('[data-testid="cmdr-officer-dialog"]');
    expect(dialog).not.toBeNull();
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-name"]')?.textContent
    ).toBe('Minh Anh');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-tier"]')?.textContent
    ).toBe('Tuyển mộ');
    expect(
      dialog!.querySelector('[data-testid="cmdr-officer-dialog-detachment-note"]')?.textContent
    ).toContain('biệt đội');
    expect(dialog!.querySelector('[data-testid="cmdr-officer-gallery-btn"]')).toBeNull();

    const closeBtn = dialog!.querySelector(
      '[data-testid="cmdr-officer-close-btn"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn).not.toBeNull();
    act(() => {
      closeBtn!.click();
    });
    expect(document.body.querySelector('[data-testid="cmdr-officer-dialog"]')).toBeNull();
  });
});
