// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  Fleet,
  FleetLogEntry,
  PilotAccount,
} from '../../types/game';
import {
  CommandCmdrBattleLog,
  getFleetBattleColorClass,
} from '../command/CommandCmdrBattleLog';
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
  sectorId: string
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
    admiralId: null,
  };
}

function makeBattleEntry(
  day: number,
  fleetId: string,
  fleetName: string,
  baseId: string,
  battleType: NonNullable<FleetLogEntry['battle']>['battleType'],
  won: boolean,
  cr: number,
  wp: number,
  exp: number,
  taskForceName?: string
): FleetLogEntry {
  return {
    day,
    faction: 'ally',
    fleetId,
    kind: 'battle',
    params: { won, cmdrCr: cr, cmdrWp: wp, cmdrExp: exp },
    battle: {
      day,
      fleetId,
      fleetName,
      ...(taskForceName ? { taskForceName } : {}),
      baseId,
      battleType,
      won,
      cr,
      wp,
      exp,
    },
  };
}

function makeFixture(fleetLog: FleetLogEntry[]): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  baseA: string;
  baseB: string;
} {
  const adminConfig = createDefaultAdminConfig();
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
    },
  };
  const nodes = getMapNodes();
  const baseA = nodes[0].id;
  const baseB = nodes[1].id;
  const fresh = createFreshCampaignState('FleetLog2Tester', 'striker', () => 0.5);
  const f1 = makeCommanderFleet('cmdr_1', 'Hạm Alpha', baseA);
  const f2 = makeCommanderFleet('cmdr_2', 'Hạm Beta', baseB);
  const pilot: PilotAccount = {
    ...fresh.pilot,
    baseStates: {
      ...fresh.pilot.baseStates,
      [baseA]: {
        ...(fresh.pilot.baseStates[baseA] ?? {
          faction: 'allied',
          battleCount: 0,
          lastBattleMonth: 0,
          underAttack: false,
        }),
        faction: 'allied',
      },
      [baseB]: {
        ...(fresh.pilot.baseStates[baseB] ?? {
          faction: 'allied',
          battleCount: 0,
          lastBattleMonth: 0,
          underAttack: false,
        }),
        faction: 'allied',
      },
    },
    fleets: {
      ally: [f1, f2],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
    fleetLog,
  };
  return { pilot, adminConfig, baseA, baseB };
}

beforeEach(() => {
  const st = useGameStore.getState();
  origPilot = clone(st.pilot);
  origAdmin = clone(st.adminConfig);
  origLang = st.language;
  st.setLanguage('vi');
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
  const st = useGameStore.getState();
  if (origPilot && origAdmin) {
    useGameStore.setState({ pilot: origPilot, adminConfig: origAdmin });
  }
  st.setLanguage(origLang);
});

describe('FLEET-LOG-2: Commander battle log UI', () => {
  it('1) renders collapsed block, expands to show newest-first rows, CR/WP/EXP totals, THẮNG/THUA text, and 50-row paging', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const logs: FleetLogEntry[] = [];
    for (let d = 1; d <= 52; d++) {
      logs.push(
        makeBattleEntry(
          d,
          'cmdr_1',
          'Hạm Alpha',
          'border_outpost',
          'patrol',
          d % 2 === 0,
          100,
          10,
          20
        )
      );
    }
    const { pilot } = makeFixture(logs);
    act(() => {
      root!.render(createElement(CommandCmdrBattleLog, { pilot }));
    });

    // Collapsed initially
    expect(container!.querySelector('[data-testid="cmdr-battle-log-body"]')).toBeNull();
    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="cmdr-battle-log-toggle"]'
    )!;
    act(() => {
      toggle.click();
    });

    // Shows first 50 rows newest first + totals for ALL 52 matching rows
    const rowsBefore = container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]');
    expect(rowsBefore.length).toBe(50);
    expect(rowsBefore[0].textContent).toContain('52');
    expect(rowsBefore[0].textContent).toContain('THẮNG');
    expect(rowsBefore[1].textContent).toContain('THUA');

    const totals = container!.querySelector('[data-testid="cmdr-battle-log-totals"]')!;
    expect(totals.textContent).toContain('5.200 CR');
    expect(totals.textContent).toContain('520 WP');
    expect(totals.textContent).toContain('1.040 EXP');

    // Click "Xem thêm" reveals remaining 2 rows
    const moreBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="cmdr-battle-log-show-more"]'
    )!;
    act(() => {
      moreBtn.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]').length
    ).toBe(52);
  });

  it('2) narrows both rows and totals when applying filters', () => {
    const nodes = getMapNodes();
    const baseA = nodes[0].id;
    const baseB = nodes[1].id;
    const { pilot } = makeFixture([
      makeBattleEntry(10, 'cmdr_1', 'Hạm Alpha', baseA, 'defend', true, 300, 30, 60, 'Đội Bắc'),
      makeBattleEntry(11, 'cmdr_1', 'Hạm Alpha', baseB, 'attack', false, 50, 5, 10, 'Đội Bắc'),
      makeBattleEntry(12, 'cmdr_2', 'Hạm Beta', baseA, 'escort', true, 500, 50, 100),
    ]);
    act(() => {
      root!.render(
        createElement(CommandCmdrBattleLog, { pilot, defaultOpen: true })
      );
    });

    expect(
      container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]').length
    ).toBe(3);

    const fleetSel = container!.querySelector<HTMLSelectElement>(
      '[data-testid="cmdr-battle-log-filter-fleet"]'
    )!;
    act(() => {
      fleetSel.value = 'cmdr_1';
      fleetSel.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(
      container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]').length
    ).toBe(2);
    expect(
      container!.querySelector('[data-testid="cmdr-battle-log-totals"]')!.textContent
    ).toContain('350 CR');

    const outcomeSel = container!.querySelector<HTMLSelectElement>(
      '[data-testid="cmdr-battle-log-filter-outcome"]'
    )!;
    act(() => {
      outcomeSel.value = 'win';
      outcomeSel.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(
      container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]').length
    ).toBe(1);
    const totalsText = container!.querySelector(
      '[data-testid="cmdr-battle-log-totals"]'
    )!.textContent!;
    expect(totalsText).toContain('300 CR');
    expect(totalsText).toContain('30 WP');
    expect(totalsText).toContain('60 EXP');
  });

  it('3) assigns deterministic readable colour per fleet across rows and remounts', () => {
    const baseA = getMapNodes()[0].id;
    const { pilot } = makeFixture([
      makeBattleEntry(10, 'cmdr_1', 'Hạm Alpha', baseA, 'defend', true, 100, 10, 20),
      makeBattleEntry(11, 'cmdr_2', 'Hạm Beta', baseA, 'patrol', true, 120, 12, 24),
      makeBattleEntry(12, 'cmdr_1', 'Hạm Alpha', baseA, 'attack', false, 40, 4, 8),
    ]);
    act(() => {
      root!.render(
        createElement(CommandCmdrBattleLog, { pilot, defaultOpen: true })
      );
    });

    const firstRenderAlpha = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid="cmdr-battle-log-fleet-name"][data-fleet-id="cmdr_1"]'
      )
    ).map((el) => el.className);
    expect(firstRenderAlpha.length).toBeGreaterThanOrEqual(2);
    const expectedAlpha = getFleetBattleColorClass('cmdr_1');
    for (const cls of firstRenderAlpha) {
      expect(cls).toContain(expectedAlpha);
    }

    // Simulate reload/remount
    act(() => {
      root!.unmount();
    });
    root = createRoot(container!);
    act(() => {
      root!.render(
        createElement(CommandCmdrBattleLog, { pilot, defaultOpen: true })
      );
    });

    const secondRenderAlpha = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid="cmdr-battle-log-fleet-name"][data-fleet-id="cmdr_1"]'
      )
    ).map((el) => el.className);
    expect(secondRenderAlpha[0]).toBe(firstRenderAlpha[0]);
    expect(secondRenderAlpha[0]).toContain(expectedAlpha);
  });

  it('4) fleet detail shows last 5 rows and "Xem tất cả" opens the battle log filtered to that fleet', () => {
    const logs: FleetLogEntry[] = [];
    for (let d = 1; d <= 7; d++) {
      logs.push(
        makeBattleEntry(d, 'cmdr_1', 'Hạm Alpha', 'border_outpost', 'patrol', true, 100, 10, 20)
      );
    }
    logs.push(
      makeBattleEntry(8, 'cmdr_2', 'Hạm Beta', 'border_outpost', 'defend', false, 50, 5, 10)
    );
    const { pilot, adminConfig } = makeFixture(logs);
    useGameStore.setState({ pilot, adminConfig });

    act(() => {
      root!.render(createElement(CommandCmdrTab));
    });

    // Open fleet detail for cmdr_1
    const fleetBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="cmdr-fleet-open-cmdr_1"]'
    );
    expect(fleetBtn).not.toBeNull();
    act(() => {
      fleetBtn!.click();
    });

    // Fleet detail shows last 5 rows for cmdr_1 only
    const detailRows = container!.querySelectorAll(
      '[data-testid^="cmdr-detail-battle-row-"]'
    );
    expect(detailRows.length).toBe(5);
    expect(detailRows[0].textContent).toContain('7');
    expect(detailRows[4].textContent).toContain('3');

    // Click "Xem tất cả" -> returns to main list with battle log open & filtered to cmdr_1
    const viewAllBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="cmdr-detail-battle-log-all-btn"]'
    )!;
    act(() => {
      viewAllBtn.click();
    });

    expect(container!.querySelector('[data-testid="cmdr-battle-log-body"]')).not.toBeNull();
    const fleetSel = container!.querySelector<HTMLSelectElement>(
      '[data-testid="cmdr-battle-log-filter-fleet"]'
    )!;
    expect(fleetSel.value).toBe('cmdr_1');
    expect(
      container!.querySelectorAll('[data-testid^="cmdr-battle-log-row-"]').length
    ).toBe(7);
  });
});
