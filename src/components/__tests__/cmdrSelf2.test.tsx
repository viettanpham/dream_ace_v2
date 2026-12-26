// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_AUTO_MISSIONS_CONFIG } from '../../engine/autoMissions';
import { getCommanderUpkeepView } from '../../engine/commanderFleets';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import { getFleetSelfFightView } from '../../engine/fleetSelfFight';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandCmdrTab } from '../command/CommandCmdrTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let origPilot: PilotAccount | null = null;
let origAdmin: AdminConfig | null = null;
let origSetFleetSelfFight: ReturnType<typeof useGameStore.getState>['setFleetSelfFight'] | null = null;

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
    pool: { ready: 50, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

function makeFixture(opts?: {
  fleets?: Fleet[];
  campaignMonth?: number;
  selfFightEnabled?: boolean;
  minReadyPct?: number;
  upkeepPerGearMonth?: number;
  nationMonthlyCapCr?: number;
  autoSwitchOn?: boolean;
}): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  baseA: string;
  baseB: string;
} {
  const adminConfig = createDefaultAdminConfig();
  adminConfig.autoMissions = {
    ...DEFAULT_AUTO_MISSIONS_CONFIG,
    switchOn: opts?.autoSwitchOn ?? true,
  };
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      upkeepPerGearMonth: opts?.upkeepPerGearMonth ?? 100,
      nationMonthlyCapCr: opts?.nationMonthlyCapCr ?? 0,
      selfFight: {
        enabled: opts?.selfFightEnabled ?? true,
        minReadyPct: opts?.minReadyPct ?? 30,
      },
    },
  };

  const nodes = getMapNodes();
  const cap =
    nodes.find((n) => n.baseType === 'capital' && n.initialFaction === 'allied') ??
    nodes[0];
  const other =
    nodes.find((n) => n.id !== cap.id && n.baseType !== 'capital') ??
    nodes[1];
  const baseA = cap.id;
  const baseB = other.id;

  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  const pilot: PilotAccount = {
    ...fresh.pilot,
    credits: 50_000,
    warPoints: 500,
    campaignMonth: opts?.campaignMonth ?? 4,
    unlockedSectorIds: [baseA, baseB],
    lastBattleSectorId: baseA,
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    baseStates: {
      ...(fresh.pilot.baseStates ?? {}),
      [baseA]: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      [baseB]: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
    autoRuns: [],
    fleets: {
      ally: opts?.fleets ?? [makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA)],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
      commanderInit: true,
    },
  };

  return { pilot, adminConfig, baseA, baseB };
}

beforeEach(() => {
  const st = useGameStore.getState();
  origPilot = clone(st.pilot);
  origAdmin = clone(st.adminConfig);
  origSetFleetSelfFight = st.setFleetSelfFight;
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
  if (origPilot && origAdmin && origSetFleetSelfFight) {
    useGameStore.setState({
      pilot: origPilot,
      adminConfig: origAdmin,
      setFleetSelfFight: origSetFleetSelfFight,
    });
  }
});

describe('CMDR-SELF-2 — getFleetSelfFightView', () => {
  it('returns active currentRun with hoursLeft = (rounds - round) * hoursPerRound and null restReason', () => {
    const { pilot, adminConfig, baseA } = makeFixture();
    const fleet = pilot.fleets!.ally[0];
    pilot.autoRuns = [
      {
        id: 'run_self_1',
        sectorId: baseA,
        faction: 'allied',
        kind: 'patrol',
        forceRef: 'cmdr_1',
        committedGroups: [],
        selfFleetId: fleet.id,
        ourStart: 40,
        enemyStart: 20,
        enemyLevel: 1,
        rewardMult: 1,
        won: false,
        ourTotalLosses: 0,
        enemyTotalLosses: 0,
        round: 1,
        rounds: 4,
        hoursPerRound: 2,
        startedAtWorldDay: 10,
        nextRoundWorldDay: 10.1,
        ourLeft: 40,
        enemyLeft: 15,
        startedDay: 10,
      },
    ];

    const view = getFleetSelfFightView(pilot, fleet, adminConfig);
    expect(view.restReason).toBeNull();
    expect(view.currentRun).not.toBeNull();
    expect(view.currentRun?.id).toBe('run_self_1');
    expect(view.currentRun?.kind).toBe('patrol');
    expect(view.currentRun?.hoursLeft).toBe(6);
  });

  it('zeroes monthStats when selfStats.month does not match pilot.campaignMonth', () => {
    const { pilot, adminConfig, baseA } = makeFixture({ campaignMonth: 5 });
    const fleet = makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA, {
      selfStats: { month: 4, cr: 9000, wp: 120, exp: 450, battles: 7 },
    });
    pilot.fleets!.ally = [fleet];

    const view = getFleetSelfFightView(pilot, fleet, adminConfig);
    expect(view.monthStats).toEqual({
      month: 5,
      cr: 0,
      wp: 0,
      exp: 0,
      battles: 0,
    });
  });

  it('splits commander wallet upkeep by total GEAR and returns 0 when fleet has no GEAR', () => {
    const { pilot, adminConfig, baseA } = makeFixture({
      campaignMonth: 3,
      upkeepPerGearMonth: 100,
      nationMonthlyCapCr: 0,
    });
    const f1 = makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA, {
      pool: { ready: 60, damagedUntil: [] },
      selfStats: { month: 3, cr: 7500, wp: 50, exp: 200, battles: 4 },
    });
    const f2 = makeCommanderFleet('cmdr_2', 'Nam Tào', baseA, {
      pool: { ready: 40, damagedUntil: [] },
    });
    pilot.fleets!.ally = [f1, f2];

    const totalWallet = getCommanderUpkeepView(pilot, adminConfig).walletPart;
    expect(totalWallet).toBe(10_000);

    const v1 = getFleetSelfFightView(pilot, f1, adminConfig);
    expect(v1.upkeep).toBe(6_000);
    expect(v1.profit).toBe(1_500);

    const v2 = getFleetSelfFightView(pilot, f2, adminConfig);
    expect(v2.upkeep).toBe(4_000);
    expect(v2.profit).toBe(-4_000);

    const empty = makeCommanderFleet('cmdr_3', 'Empty', baseA, {
      pool: { ready: 0, damagedUntil: [] },
    });
    pilot.fleets!.ally = [f1, f2, empty];
    const vEmpty = getFleetSelfFightView(pilot, empty, adminConfig);
    expect(vEmpty.upkeep).toBe(0);
    expect(vEmpty.profit).toBe(0);
  });

  it('reports low_ready reason with readyPct and minReadyPct when ready GEAR is below threshold', () => {
    const { pilot, adminConfig, baseA } = makeFixture({ minReadyPct: 40 });
    const fleet = makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA, {
      maxGear: 100,
      pool: { ready: 20, damagedUntil: [] },
    });
    pilot.fleets!.ally = [fleet];

    const view = getFleetSelfFightView(pilot, fleet, adminConfig);
    expect(view.currentRun).toBeNull();
    expect(view.restReason).toBe('low_ready');
    expect(view.readyPct).toBe(20);
    expect(view.minReadyPct).toBe(40);
  });

  it('reports off reason when fleet.selfFight.off is true', () => {
    const { pilot, adminConfig, baseA } = makeFixture();
    const fleet = makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA, {
      selfFight: { off: true, mode: 'here' },
    });
    pilot.fleets!.ally = [fleet];

    const view = getFleetSelfFightView(pilot, fleet, adminConfig);
    expect(view.currentRun).toBeNull();
    expect(view.restReason).toBe('off');
  });
});

describe('CMDR-SELF-2 — UI render & setFleetSelfFight wiring', () => {
  it('shows self-fight status line on fleet card and calls setFleetSelfFight when changing target and toggle', () => {
    const { pilot, adminConfig, baseA, baseB } = makeFixture({
      campaignMonth: 4,
      upkeepPerGearMonth: 10,
      nationMonthlyCapCr: 0,
    });
    const f1 = makeCommanderFleet('cmdr_1', 'Bắc Đẩu', baseA, {
      selfFight: { mode: 'here' },
      selfStats: { month: 4, cr: 2000, wp: 40, exp: 100, battles: 2 },
    });
    const f2 = makeCommanderFleet('cmdr_2', 'Nam Tào', baseA, {
      selfFight: { off: true, mode: 'here' },
    });
    pilot.fleets!.ally = [f1, f2];
    pilot.autoRuns = [
      {
        id: 'run_1',
        sectorId: baseA,
        faction: 'allied',
        kind: 'pirate',
        forceRef: 'cmdr_1',
        committedGroups: [],
        selfFleetId: 'cmdr_1',
        ourStart: 50,
        enemyStart: 20,
        enemyLevel: 1,
        rewardMult: 1,
        won: false,
        ourTotalLosses: 0,
        enemyTotalLosses: 0,
        round: 0,
        rounds: 3,
        hoursPerRound: 2,
        startedAtWorldDay: 10,
        nextRoundWorldDay: 10.1,
        ourLeft: 50,
        enemyLeft: 20,
        startedDay: 10,
      },
    ];

    const spy = vi.fn();
    useGameStore.setState({
      pilot,
      adminConfig,
      setFleetSelfFight: spy,
    });

    act(() => {
      root!.render(createElement(CommandCmdrTab));
    });

    // ITEM 2: one-line status on fleet cards in plain words
    const card1 = container!.querySelector('[data-testid="cmdr-fleet-self-fight-cmdr_1"]');
    const card2 = container!.querySelector('[data-testid="cmdr-fleet-self-fight-cmdr_2"]');
    expect(card1?.textContent).toContain('Tự đánh: Bật');
    expect(card1?.textContent).toContain('Lời');
    expect(card2?.textContent).toBe('Tự đánh: Tắt');

    // Open fleet detail for cmdr_1
    const openBtn = container!.querySelector(
      '[data-testid="cmdr-fleet-open-cmdr_1"]'
    ) as HTMLButtonElement | null;
    expect(openBtn).not.toBeNull();
    act(() => {
      openBtn!.click();
    });

    // Switch target to "commander"
    const cmdrBtn = container!.querySelector(
      '[data-testid="cmdr-self-fight-mode-commander"]'
    ) as HTMLButtonElement | null;
    expect(cmdrBtn).not.toBeNull();
    act(() => {
      cmdrBtn!.click();
    });
    expect(spy).toHaveBeenLastCalledWith('cmdr_1', { mode: 'commander' });

    // Switch target to "base"
    const baseBtn = container!.querySelector(
      '[data-testid="cmdr-self-fight-mode-base"]'
    ) as HTMLButtonElement | null;
    expect(baseBtn).not.toBeNull();
    act(() => {
      baseBtn!.click();
    });
    expect(spy).toHaveBeenLastCalledWith('cmdr_1', {
      mode: 'base',
      sectorId: baseA,
    });

    // Phone dropdown select changes target to "base" too (also check base select change)
    const modeSelect = container!.querySelector(
      '[data-testid="cmdr-self-fight-mode-select"]'
    ) as HTMLSelectElement | null;
    expect(modeSelect).not.toBeNull();
    act(() => {
      modeSelect!.value = 'here';
      modeSelect!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(spy).toHaveBeenLastCalledWith('cmdr_1', { mode: 'here' });

    // Verify status line shows active run hours left
    const statusLine = container!.querySelector('[data-testid="cmdr-self-fight-status"]');
    expect(statusLine?.textContent).toContain('6');

    // Toggle off
    const toggleBtn = container!.querySelector(
      '[data-testid="cmdr-self-fight-toggle"]'
    ) as HTMLButtonElement | null;
    expect(toggleBtn).not.toBeNull();
    act(() => {
      toggleBtn!.click();
    });
    expect(spy).toHaveBeenLastCalledWith('cmdr_1', { off: true, mode: 'here' });

    // Suppress unused variable warning for baseB while ensuring fixture had a second allied base
    expect(baseB).toBeTruthy();
  });
});
