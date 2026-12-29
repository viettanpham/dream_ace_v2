import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  CommanderOpenRoadConfig,
  Fleet,
  PilotAccount,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  buildSmartAutoTargets,
  isCommanderFleetMovableBySmartAuto,
} from '../commanderSmartAuto';
import { runCommanderSmartAutoForDay } from '../fleetCommand';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  sanitizeCommanderOpenRoadConfig,
  sanitizePilotFleets,
} from '../fleets';
import {
  getEffectiveFleetSelfFight,
  getFleetSelfFightView,
  setFleetSelfFight,
} from '../fleetSelfFight';
import { getSectorFaction, neighbours } from '../frontline';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';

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
    pool: { ready: 40, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

/**
 * Builds a clean deterministic test world with an allied capital, interior allied bases,
 * and explicitly chosen frontier allied bases adjacent to hostile bases.
 */
function makeSmartWorld(opts?: {
  fleets?: Fleet[];
  hostileIds?: string[];
  alliedIds?: string[];
  openRoad?: Partial<CommanderOpenRoadConfig>;
}) {
  const adminConfig: AdminConfig = createDefaultAdminConfig();
  adminConfig.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  adminConfig.baseLife.switches.life = true;
  adminConfig.baseLife.switches.economy = true;
  adminConfig.baseLife.switches.security = true;
  adminConfig.nation = {
    ...DEFAULT_NATION_CONFIG,
    switches: { ...DEFAULT_NATION_CONFIG.switches, battleFund: true },
  };
  const openRoad = sanitizeCommanderOpenRoadConfig({
    ...DEFAULT_COMMANDER_FLEETS_CONFIG.openRoad,
    on: true,
    everyDays: 1,
    minReadyPct: 50,
    minWinPct: 55,
    ...(opts?.openRoad ?? {}),
  });
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      selfFight: { enabled: true, minReadyPct: 30 },
      openRoad,
    },
  };

  const fresh = createFreshCampaignState('SmartCmdr', 'striker', () => 0.5);
  let pilot = initBaseLife(fresh.pilot, adminConfig.baseLife);
  const nodes = getMapNodes();
  const alliedCap =
    nodes.find((n) => n.baseType === 'capital' && n.initialFaction === 'allied')
      ?.id ?? nodes[0].id;
  const hostileCap =
    nodes.find(
      (n) => n.baseType === 'capital' && n.initialFaction === 'hostile'
    )?.id ?? nodes[nodes.length - 1].id;

  const alliedSet = new Set<string>(opts?.alliedIds ?? [alliedCap]);
  alliedSet.add(alliedCap);
  const hostileSet = new Set<string>(opts?.hostileIds ?? [hostileCap]);

  const nextBaseStates: PilotAccount['baseStates'] = {};
  for (const n of nodes) {
    const prev = pilot.baseStates[n.id];
    const faction = hostileSet.has(n.id)
      ? 'hostile'
      : alliedSet.has(n.id)
        ? 'allied'
        : 'neutral';
    nextBaseStates[n.id] = {
      ...(prev ?? {
        faction,
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      }),
      faction,
      status: 'operational',
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
      siegeHp: undefined,
      siegeShield: undefined,
      life: prev?.life
        ? { ...prev.life, score: 15, security: 15 }
        : undefined,
    };
  }

  pilot = {
    ...pilot,
    baseStates: nextBaseStates,
    worldClock: { ...pilot.worldClock, worldDay: 10 },
    campaignMonth: 2,
    nationInbox: { items: [] },
    pirateIncidents: [],
    tradeRoutes: { month: 2, routes: [] },
    fleetLog: [],
    fleets: {
      ally: opts?.fleets ?? [],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
  };

  return { pilot, adminConfig, alliedCap, hostileCap };
}

/**
 * Picks N distinct allied frontier bases reachable from alliedCap, each bordering a hostile base.
 */
function pickConnectedFrontierSetup(count: number): {
  alliedCap: string;
  alliedIds: string[];
  frontierIds: string[];
  hostileByFrontier: Record<string, string>;
} {
  const nodes = getMapNodes();
  const alliedCap =
    nodes.find((n) => n.baseType === 'capital' && n.initialFaction === 'allied')
      ?.id ?? nodes[0].id;

  // Start with the real connected allied half of the map (plus neutral nodes if needed)
  const alliedSet = new Set<string>(
    nodes.filter((n) => n.initialFaction === 'allied').map((n) => n.id)
  );
  alliedSet.add(alliedCap);

  // If the default allied half has fewer than `count` boundary nodes, expand by 1 BFS ring
  const getBoundary = () =>
    Array.from(alliedSet).filter(
      (id) =>
        id !== alliedCap &&
        neighbours(id).some((nb) => !alliedSet.has(nb) && !neighbours(nb).includes(alliedCap))
    );

  while (getBoundary().length < count) {
    const frontier = Array.from(alliedSet).flatMap((id) =>
      neighbours(id).filter((nb) => !alliedSet.has(nb))
    );
    if (frontier.length === 0) break;
    // Add one non-hostile-capital node at a time to grow boundary
    const next = frontier.find(
      (id) => nodes.find((n) => n.id === id)?.baseType !== 'capital'
    );
    if (!next) break;
    alliedSet.add(next);
  }

  const boundary = getBoundary();
  const picked = boundary.slice(0, count);
  const hostileSet = new Set<string>();
  const hostileByFrontier: Record<string, string> = {};
  for (const fId of picked) {
    const eId = neighbours(fId).find(
      (nb) => !alliedSet.has(nb) && !neighbours(nb).includes(alliedCap)
    );
    if (eId) {
      hostileSet.add(eId);
      hostileByFrontier[fId] = eId;
    }
  }

  const exactFrontiers = Array.from(alliedSet).filter((aId) =>
    neighbours(aId).some((nb) => hostileSet.has(nb))
  );
  for (const fId of exactFrontiers) {
    if (!hostileByFrontier[fId]) {
      const eId = neighbours(fId).find((nb) => hostileSet.has(nb));
      if (eId) hostileByFrontier[fId] = eId;
    }
  }

  return {
    alliedCap,
    alliedIds: Array.from(alliedSet),
    frontierIds: exactFrontiers,
    hostileByFrontier,
  };
}

describe('CMDR-AUTO-1: Smart auto mode for Commander fleets', () => {
  it('1. No saved selfFight config defaults to smart (ON) and view returns mode, target, reason', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const setup = pickConnectedFrontierSetup(1);
    const f1 = makeCommanderFleet('cmdr-1', 'Hạm đội 1', setup.alliedCap);
    expect(f1.selfFight).toBeUndefined();
    expect(getEffectiveFleetSelfFight(f1)).toEqual({ mode: 'smart' });

    const { pilot, adminConfig } = makeSmartWorld({
      fleets: [f1],
      alliedIds: setup.alliedIds,
      hostileIds: Object.values(setup.hostileByFrontier),
    });

    const res = runCommanderSmartAutoForDay(pilot, 10, adminConfig, {
      rng: () => 0.99,
    });
    const updated = res.pilot.fleets!.ally[0];
    const view = getFleetSelfFightView(res.pilot, updated, adminConfig);
    expect(view.mode).toBe('smart');
    expect(view.target).toBeTruthy();
    expect(setup.frontierIds).toContain(view.target);
    expect(view.reason).toBeTruthy();
    expect(typeof view.reason).toBe('string');
  });

  it('2. Saved base choice is kept, setFleetSelfFight accepts smart, and TF/escort/detached/manual fleets never move', () => {
    const setup = pickConnectedFrontierSetup(1);
    const chosenBase = setup.alliedCap;
    const fSavedBase = makeCommanderFleet('cmdr-base', 'Hạm đội Cố định', chosenBase, {
      selfFight: { mode: 'base', sectorId: chosenBase },
    });
    const fOff = makeCommanderFleet('cmdr-off', 'Hạm đội Tắt', chosenBase, {
      selfFight: { off: true, mode: 'here' },
    });
    const fTf = makeCommanderFleet('cmdr-tf', 'Hạm đội TF', chosenBase, {
      taskForceId: 'tf-1',
    });
    const fEscort = makeCommanderFleet('cmdr-esc', 'Hạm đội Hộ tống', chosenBase, {
      status: 'escort',
    });
    const fDetached = makeCommanderFleet('cmdr-det', 'Biệt đội', chosenBase, {
      detachedFrom: {
        fleetId: 'cmdr-base',
        returnDay: null,
        leaderRank: 'vice',
      },
    });
    const fManual = makeCommanderFleet('cmdr-man', 'Hạm đội Lệnh tay', chosenBase, {
      orderedBy: 'commander',
      currentOrder: { kind: 'defend', priority: 3, day: 9 },
    });

    const { pilot, adminConfig } = makeSmartWorld({
      fleets: [fSavedBase, fOff, fTf, fEscort, fDetached, fManual],
      alliedIds: setup.alliedIds,
      hostileIds: Object.values(setup.hostileByFrontier),
    });

    const sanitized = sanitizePilotFleets(
      pilot.fleets,
      pilot,
      adminConfig.fleets
    );
    expect(
      sanitized?.ally.find((f) => f.id === 'cmdr-base')?.selfFight
    ).toEqual({
      mode: 'base',
      sectorId: chosenBase,
    });
    expect(
      sanitized?.ally.find((f) => f.id === 'cmdr-off')?.selfFight
    ).toEqual({
      off: true,
      mode: 'here',
    });

    expect(isCommanderFleetMovableBySmartAuto(pilot, fTf)).toBe(false);
    expect(isCommanderFleetMovableBySmartAuto(pilot, fEscort)).toBe(false);
    expect(isCommanderFleetMovableBySmartAuto(pilot, fDetached)).toBe(false);
    expect(isCommanderFleetMovableBySmartAuto(pilot, fManual)).toBe(false);

    const res = runCommanderSmartAutoForDay(pilot, 10, adminConfig);
    for (const f of res.pilot.fleets!.ally) {
      expect(f.status).not.toBe('moving');
    }

    const switched = setFleetSelfFight(
      pilot,
      'cmdr-base',
      { mode: 'smart' },
      10,
      adminConfig
    );
    expect(
      switched.fleets!.ally.find((f) => f.id === 'cmdr-base')?.selfFight
    ).toEqual({ mode: 'smart' });
  });

  it('3. Three targets and three fleets spread one each and do not bounce daily', () => {
    const setup = pickConnectedFrontierSetup(2);
    const nonCapAllied = setup.alliedIds.filter((id) => id !== setup.alliedCap);
    const threeTargets = nonCapAllied.slice(0, 3);
    expect(threeTargets.length).toBe(3);

    const f1 = makeCommanderFleet('cmdr-1', 'Hạm đội 1', setup.alliedCap);
    const f2 = makeCommanderFleet('cmdr-2', 'Hạm đội 2', setup.alliedCap);
    const f3 = makeCommanderFleet('cmdr-3', 'Hạm đội 3', setup.alliedCap);

    const { pilot: basePilot, adminConfig } = makeSmartWorld({
      fleets: [f1, f2, f3],
      alliedIds: setup.alliedIds,
      hostileIds: [],
    });

    const pilot: PilotAccount = {
      ...basePilot,
      nationInbox: {
        items: threeTargets.map((sectorId, idx) => ({
          id: `help-${idx + 1}`,
          kind: 'cmdr_help',
          action: 'counter_offensive',
          risk: 'medium',
          status: 'open',
          createdDay: 10,
          deadlineDay: 20,
          councilPick: 'approve',
          sectorId,
          amount: 10,
          titleVi: 'Xin chi viện',
          titleEn: 'Requesting help',
          bodyVi: 'Cần hỗ trợ',
          bodyEn: 'Need support',
        })),
      },
    };

    const plan = buildSmartAutoTargets(pilot, adminConfig);
    expect(plan.targets.length).toBe(3);

    const res = runCommanderSmartAutoForDay(pilot, 10, adminConfig);
    const targetsChosen = res.pilot.fleets!.ally.map(
      (f) => f.targetId ?? f.locationId
    );
    expect(new Set(targetsChosen).size).toBe(3);

    const moveLogs = (res.pilot.fleetLog ?? []).filter(
      (e) => e.kind === 'order_auto'
    );
    expect(moveLogs.length).toBe(3);
    for (const log of moveLogs) {
      expect((log.textVi ?? '').length).toBeGreaterThan(10);
      expect((log.textEn ?? '').length).toBeGreaterThan(10);
    }

    const arrivedPilot: PilotAccount = {
      ...res.pilot,
      fleets: {
        ...res.pilot.fleets!,
        ally: res.pilot.fleets!.ally.map((f) => ({
          ...f,
          status: 'at_base',
          locationId: f.targetId ?? f.locationId,
          targetId: undefined,
          route: undefined,
          etaDay: undefined,
          orderedBy: undefined,
        })),
      },
    };
    const noOpenRoadCfg: AdminConfig = {
      ...adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        ...adminConfig.fleets,
        commander: {
          ...DEFAULT_COMMANDER_FLEETS_CONFIG,
          ...adminConfig.fleets?.commander,
          openRoad: sanitizeCommanderOpenRoadConfig({
            ...adminConfig.fleets?.commander?.openRoad,
            on: false,
          }),
        },
      },
    };
    const nextDay = runCommanderSmartAutoForDay(arrivedPilot, 11, noOpenRoadCfg);
    for (const f of nextDay.pilot.fleets!.ally) {
      expect(f.status).toBe('at_base');
    }
  });

  it('4. Attacked base gets the second fleet and a fleet never leaves an attacked base', () => {
    const setup = pickConnectedFrontierSetup(2);
    const twoFrontiers = setup.frontierIds.slice(0, 2);
    expect(twoFrontiers.length).toBe(2);
    const [attackedBase, quietBase] = twoFrontiers;
    const hostileFor2 = Array.from(
      new Set(twoFrontiers.map((f) => setup.hostileByFrontier[f]))
    );

    const f1 = makeCommanderFleet('cmdr-1', 'Hạm đội 1', setup.alliedCap);
    const f2 = makeCommanderFleet('cmdr-2', 'Hạm đội 2', setup.alliedCap);
    const f3 = makeCommanderFleet('cmdr-3', 'Hạm đội 3', setup.alliedCap);

    const { pilot: basePilot, adminConfig } = makeSmartWorld({
      fleets: [f1, f2, f3],
      alliedIds: setup.alliedIds,
      hostileIds: hostileFor2,
    });

    const keepAllied = new Set<string>([setup.alliedCap, attackedBase, quietBase]);
    for (const id of setup.alliedIds) {
      const bordersHostile = neighbours(id).some((nb) => hostileFor2.includes(nb));
      if (!bordersHostile) keepAllied.add(id);
    }
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [attackedBase]: {
          ...basePilot.baseStates[attackedBase],
          faction: 'allied',
          underAttack: true,
          attackFromSectorId: setup.hostileByFrontier[attackedBase],
        },
      },
    };
    for (const id of Object.keys(pilot.baseStates)) {
      if (
        pilot.baseStates[id].faction === 'allied' &&
        !keepAllied.has(id) &&
        neighbours(id).some((nb) => hostileFor2.includes(nb))
      ) {
        pilot.baseStates[id] = { ...pilot.baseStates[id], faction: 'neutral' };
      }
    }

    const res = runCommanderSmartAutoForDay(pilot, 10, adminConfig);
    const assigned = res.pilot.fleets!.ally.map((f) => f.targetId ?? f.locationId);
    const onAttacked = assigned.filter((id) => id === attackedBase).length;
    const onQuiet = assigned.filter((id) => id === quietBase).length;
    expect(onAttacked).toBe(2);
    expect(onQuiet).toBe(1);

    const fLowAtAttacked = makeCommanderFleet('cmdr-low', 'Hạm đội Yếu', attackedBase, {
      pool: { ready: 5, damagedUntil: [20, 20, 20, 20, 20] },
    });
    const pilotHold: PilotAccount = {
      ...pilot,
      fleets: { ...pilot.fleets!, ally: [fLowAtAttacked] },
    };
    const holdRes = runCommanderSmartAutoForDay(pilotHold, 10, adminConfig);
    expect(holdRes.pilot.fleets!.ally[0].status).toBe('at_base');
    expect(holdRes.pilot.fleets!.ally[0].locationId).toBe(attackedBase);
  });

  it('5. Raid-blocked trade route outranks a quiet frontier, and captured route only logs', () => {
    const setup = pickConnectedFrontierSetup(1);
    const quietFrontier = setup.frontierIds[0];
    const hostileId = setup.hostileByFrontier[quietFrontier];
    const interiorCandidates = neighbours(setup.alliedCap).filter(
      (id) =>
        id !== quietFrontier &&
        id !== hostileId &&
        !neighbours(id).includes(hostileId)
    );
    const raidRouteBase = interiorCandidates[0] ?? setup.alliedCap;
    const alliedIds = Array.from(new Set([...setup.alliedIds, raidRouteBase]));

    const f1 = makeCommanderFleet('cmdr-1', 'Hạm đội 1', setup.alliedCap);
    const { pilot: basePilot, adminConfig } = makeSmartWorld({
      fleets: [f1],
      alliedIds,
      hostileIds: [hostileId],
    });

    const pilot: PilotAccount = {
      ...basePilot,
      tradeRoutes: {
        month: 2,
        routes: [
          {
            a: setup.alliedCap,
            b: raidRouteBase,
            path: [setup.alliedCap, raidRouteBase],
            value: 0,
            status: 'blocked',
            reason: 'raid',
            faction: 'allied',
            kind: 'backbone',
          },
          {
            a: setup.alliedCap,
            b: hostileId,
            path: [setup.alliedCap, quietFrontier, hostileId],
            value: 0,
            status: 'blocked',
            reason: 'captured',
            faction: 'allied',
            kind: 'backbone',
          },
        ],
      },
    };

    const plan = buildSmartAutoTargets(pilot, adminConfig);
    expect(plan.targets[0].sectorId).toBe(raidRouteBase);
    expect(plan.targets[0].priority).toBe(2);
    const quietEntry = plan.targets.find((t) => t.sectorId === quietFrontier);
    expect(quietEntry?.priority).toBe(5);
    expect(plan.capturedRoutes.length).toBe(1);
    expect(plan.targets.some((t) => t.sectorId === hostileId)).toBe(false);

    const res = runCommanderSmartAutoForDay(pilot, 10, adminConfig);
    const movedFleet = res.pilot.fleets!.ally[0];
    expect(movedFleet.targetId ?? movedFleet.locationId).toBe(raidRouteBase);
    const capturedLog = (res.pilot.fleetLog ?? []).find(
      (e) =>
        e.params?.smartCapturedRouteKey === `${setup.alliedCap}::${hostileId}`
    );
    expect(capturedLog).toBeDefined();
  });

  it('6. Win gate blocks a weak adjacent attack and allows a strong attack with rewards and log', () => {
    const setup = pickConnectedFrontierSetup(1);
    const frontier = setup.frontierIds[0];
    const enemyBase = setup.hostileByFrontier[frontier];

    const fWeak = makeCommanderFleet('cmdr-weak', 'Hạm đội Nhỏ', frontier, {
      maxGear: 10,
      pool: { ready: 2, damagedUntil: [] },
    });
    const { pilot: weakPilot, adminConfig: weakCfg } = makeSmartWorld({
      fleets: [fWeak],
      alliedIds: setup.alliedIds,
      hostileIds: [enemyBase],
      openRoad: { on: true, everyDays: 1, minReadyPct: 10, minWinPct: 85 },
    });
    const weakEnemyLife = weakPilot.baseStates[enemyBase].life!;
    weakPilot.baseStates[enemyBase] = {
      ...weakPilot.baseStates[enemyBase],
      faction: 'hostile',
      life: {
        ...weakEnemyLife,
        garrison: { ready: 80, damagedUntil: [] },
      },
    };

    const blockedRes = runCommanderSmartAutoForDay(weakPilot, 10, weakCfg, {
      rng: () => 0.01,
    });
    expect(getSectorFaction(blockedRes.pilot, enemyBase)).toBe('hostile');
    expect(
      (blockedRes.pilot.fleetLog ?? []).some((e) => e.kind === 'battle')
    ).toBe(false);
    expect(blockedRes.pilot.credits).toBe(weakPilot.credits);

    const fStrong = makeCommanderFleet('cmdr-strong', 'Hạm đội Mạnh', frontier, {
      maxGear: 200,
      pool: { ready: 200, damagedUntil: [] },
    });
    const { pilot: strongPilot, adminConfig: strongCfg } = makeSmartWorld({
      fleets: [fStrong],
      alliedIds: setup.alliedIds,
      hostileIds: [enemyBase],
      openRoad: { on: true, everyDays: 1, minReadyPct: 50, minWinPct: 50 },
    });
    const strongEnemyLife = strongPilot.baseStates[enemyBase].life!;
    strongPilot.baseStates[enemyBase] = {
      ...strongPilot.baseStates[enemyBase],
      faction: 'hostile',
      life: {
        ...strongEnemyLife,
        garrison: { ready: 2, damagedUntil: [] },
      },
    };

    const atkRes = runCommanderSmartAutoForDay(strongPilot, 10, strongCfg, {
      rng: () => 0.01,
    });
    const smartBattleLogs = (atkRes.pilot.fleetLog ?? []).filter(
      (e) => e.kind === 'battle' && e.params?.smartAuto === true
    );
    expect(smartBattleLogs.length).toBe(1);
    expect((smartBattleLogs[0].textVi ?? '').length).toBeGreaterThan(10);
    expect(atkRes.pilot.credits).toBeGreaterThan(strongPilot.credits);
  });
});
