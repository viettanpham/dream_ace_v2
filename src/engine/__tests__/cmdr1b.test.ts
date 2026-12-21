import { afterEach, describe, expect, it } from 'vitest';
import {
  createInitialBaseStates,
  getBuiltInMapPack,
  setActiveMapPack,
} from '../../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseType,
  Fleet,
  MapPackDefinition,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import {
  DEFAULT_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  ensureCommanderEscortInit,
  getCommanderFleets,
  getCommanderPosition,
  joinEscort,
  leaveEscort,
  orderMove,
  recallFleet,
  tickFleetsForDayWithEvents,
} from '../fleets';
import {
  dispatchCommanderFleets,
  getCommanderFleetsView,
  getDispatchPreview,
  setEscortCount,
  setEscortOrder,
} from '../commanderFleets';
import { createDefaultAdminConfig } from '../migration';
import { computeRoute } from '../travel';

interface NodeSpec {
  id: string;
  name: string;
  baseType: BaseType;
  faction: BaseFaction;
}

function installTestMap(
  nodeSpecs: readonly NodeSpec[],
  edges: ReadonlyArray<readonly [string, string]>
): void {
  const builtIn = getBuiltInMapPack();
  const template = builtIn.nodes[0];
  const nodes: SectorDefinition[] = nodeSpecs.map((spec, idx) => ({
    ...template,
    id: spec.id,
    name: spec.name,
    baseType: spec.baseType,
    initialFaction: spec.faction,
    mapPos: { x: 40 + (idx % 12) * 50, y: 100 + Math.floor(idx / 12) * 120 },
  }));
  const lanes = edges.map(([from, to], idx) => ({
    id: `lane_${idx}_${from}_${to}`,
    from,
    to,
    bidirectional: true,
    control: 'open' as const,
  }));
  const pack: MapPackDefinition = {
    ...builtIn,
    mapId: 'cmdr1b_test_map',
    nameVi: 'CMDR-1b Test Map',
    nameEn: 'CMDR-1b Test Map',
    defaultSelectedNodeId: nodes[0].id,
    nodes,
    lanes,
    initialRaid: null,
  };
  const installed = setActiveMapPack(pack);
  expect(installed.mapId).toBe('cmdr1b_test_map');
}

function makeChainMap(hops: number, extraNodes: NodeSpec[] = [], extraEdges: Array<[string, string]> = []): void {
  const nodes: NodeSpec[] = [];
  const edges: Array<[string, string]> = [];
  for (let i = 0; i <= hops; i++) {
    nodes.push({
      id: `n${i}`,
      name: `Base ${i}`,
      baseType: i === 0 ? 'capital' : 'fortress',
      faction: 'allied',
    });
    if (i > 0) {
      edges.push([`n${i - 1}`, `n${i}`]);
    }
  }
  nodes.push({ id: 'ecap', name: 'Enemy Cap', baseType: 'capital', faction: 'hostile' });
  edges.push([`n${hops}`, 'ecap']);
  for (const n of extraNodes) nodes.push(n);
  for (const e of extraEdges) edges.push(e);
  installTestMap(nodes, edges);
}

function makeCommanderFleet(
  index: number,
  locationId: string,
  status: Fleet['status'] = 'capital'
): Fleet {
  return {
    id: `fleet_cmdr_${index}`,
    name: `CMDR-${index}`,
    faction: 'ally',
    kind: 'commander',
    maxGear: 100,
    flagship: 'cruiser',
    role: 'reserve',
    status,
    locationId: status === 'escort' ? '' : locationId,
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };
}

function makeBasePilot(allyFleets: Fleet[], worldDay = 0): PilotAccount {
  const baseStates = createInitialBaseStates();
  return {
    name: 'CmdrTest',
    credits: 100000,
    nationFund: 100000,
    activeGearId: 'striker',
    gears: {} as PilotAccount['gears'],
    baseStates,
    worldClock: {
      worldDay,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    fleets: {
      ally: allyFleets,
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
      lastPoolCap: { ally: 100, enemy: 100 },
      commanderInit: true,
      lastCmdrUpkeepMonth: 0,
    },
  } as unknown as PilotAccount;
}

function makeAdmin(mult?: Partial<{ base: number; national: number; commander: number }>): AdminConfig {
  const base = createDefaultAdminConfig();
  return {
    ...base,
    fleets: {
      ...DEFAULT_FLEETS_CONFIG,
      commander: {
        ...DEFAULT_FLEETS_CONFIG.commander!,
        elite: { ...DEFAULT_FLEETS_CONFIG.commander!.elite },
      },
      speedMult: {
        base: mult?.base ?? 1,
        national: mult?.national ?? 2,
        commander: mult?.commander ?? 4,
      },
    },
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('CMDR-1b — Fleet speed & commander escort group', () => {
  it('1) speed multipliers match 5-hop and 10-hop day tables (x1..x5) and gate leg keeps exact gate day', () => {
    makeChainMap(10);
    const pilot = makeBasePilot([makeCommanderFleet(1, 'n0', 'capital')]);
    const fleet = pilot.fleets!.ally[0];

    const expected5 = [15, 8, 5, 4, 3];
    const expected10 = [30, 15, 10, 8, 6];

    for (let mult = 1; mult <= 5; mult++) {
      const cfg = makeAdmin({ commander: mult });
      const r5 = computeRoute(pilot, 'ally', 'n0', 'n5', fleet, cfg);
      const r10 = computeRoute(pilot, 'ally', 'n0', 'n10', fleet, cfg);
      expect(r5?.totalDays).toBe(expected5[mult - 1]);
      expect(r10?.totalDays).toBe(expected10[mult - 1]);
    }

    // Route with a major gate leg keeps exact gate day (1 day) even at x4 commander speed
    installTestMap(
      [
        { id: 'c0', name: 'Cap', baseType: 'capital', faction: 'allied' },
        { id: 'b1', name: 'B1', baseType: 'fortress', faction: 'allied' },
        { id: 'b2', name: 'B2', baseType: 'fortress', faction: 'allied' },
        { id: 'b3', name: 'B3', baseType: 'fortress', faction: 'allied' },
        { id: 'b4', name: 'B4', baseType: 'fortress', faction: 'allied' },
        { id: 'b5', name: 'B5', baseType: 'fortress', faction: 'allied' },
        { id: 'g1', name: 'Gate1', baseType: 'gate_station', faction: 'allied' },
        { id: 'tail', name: 'Tail', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'ECap', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['c0', 'b1'],
        ['b1', 'b2'],
        ['b2', 'b3'],
        ['b3', 'b4'],
        ['b4', 'b5'],
        ['b5', 'g1'],
        ['g1', 'tail'],
        ['tail', 'ecap'],
      ]
    );
    const gatePilot = makeBasePilot([makeCommanderFleet(1, 'c0', 'capital')]);
    const gateCfg = makeAdmin({ commander: 4 });
    // c0 (capital = major gate) -> g1 (gate_station = major gate) is 1d gate jump, g1 -> tail is 3/4 = 0.75d flight -> ceil(1.75) = 2d total
    const gateRoute = computeRoute(
      gatePilot,
      'ally',
      'c0',
      'tail',
      gatePilot.fleets!.ally[0],
      gateCfg
    );
    expect(gateRoute).not.toBeNull();
    expect(gateRoute!.legs.length).toBe(2);
    expect(gateRoute!.legs[0].kind).toBe('gate');
    expect(gateRoute!.legs[0].days).toBe(1);
    expect(gateRoute!.legs[1].kind).toBe('flight');
    expect(gateRoute!.totalDays).toBe(2);
  });

  it('2) tick moves a x4 commander fleet over 5 hops and arrives on day 4 (passing 0-day leg)', () => {
    makeChainMap(5);
    const fleet = makeCommanderFleet(1, 'n0', 'capital');
    const pilot = makeBasePilot([fleet], 0);
    // Mark cmdrEscortOrder present so daily refill doesn't interfere with movement test
    pilot.cmdrEscortOrder = [];
    const cfg = makeAdmin({ commander: 4 });
    cfg.fleets!.commander!.escortMin = 0;

    const moveRes = orderMove(pilot, fleet.id, 'n5', 'defend', 0, cfg.fleets, {
      adminConfig: cfg,
    });
    expect(moveRes.ok).toBe(true);
    expect(moveRes.fleet?.etaDay).toBe(4);
    expect(moveRes.fleet?.route?.some((l) => l.days === 0)).toBe(true);

    let cur = moveRes.pilot;
    for (let day = 1; day <= 3; day++) {
      cur = tickFleetsForDayWithEvents(cur, day, cfg).pilot;
      const f = cur.fleets!.ally.find((x) => x.id === fleet.id)!;
      expect(f.status).toBe('moving');
    }

    cur = tickFleetsForDayWithEvents(cur, 4, cfg).pilot;
    const arrived = cur.fleets!.ally.find((x) => x.id === fleet.id)!;
    expect(arrived.status).toBe('at_base');
    expect(arrived.locationId).toBe('n5');
  });

  it('3) joinEscort: same base 1 day, far 3 days, tick sets escort + log; cut off refused no_route', () => {
    makeChainMap(
      12,
      [
        { id: 'cut_enemy', name: 'Enemy Block', baseType: 'fortress', faction: 'hostile' },
        { id: 'cut_ally', name: 'Cut Ally', baseType: 'fortress', faction: 'allied' },
      ],
      [
        ['n12', 'cut_enemy'],
        ['cut_enemy', 'cut_ally'],
      ]
    );
    const fSame = makeCommanderFleet(1, 'n0', 'capital');
    const fFar = makeCommanderFleet(2, 'n12', 'at_base');
    const fCut = makeCommanderFleet(3, 'cut_ally', 'at_base');
    const pilot = makeBasePilot([fSame, fFar, fCut], 0);
    pilot.cmdrEscortOrder = [];
    const cfg = makeAdmin({ commander: 4 });
    cfg.fleets!.commander!.escortMin = 0;

    // Commander is at capital (n0)
    expect(getCommanderPosition(pilot, cfg)).toBe('n0');

    // Same base -> 1 day (min clamp)
    const joinSame = joinEscort(pilot, [fSame.id], 0, cfg);
    expect(joinSame.ok).toBe(true);
    expect(joinSame.results[0].days).toBe(1);
    expect(joinSame.results[0].etaDay).toBe(1);

    // Joining fleet cannot be recalled
    const recallJoining = recallFleet(joinSame.pilot, fSame.id, 0, cfg.fleets, {
      adminConfig: cfg,
    });
    expect(recallJoining.ok).toBe(false);
    expect(recallJoining.reason).toBe('joining');

    // Far base (12 hops * 3 / 4 = 9 days -> clamped to 3 days)
    const joinFar = joinEscort(joinSame.pilot, [fFar.id], 0, cfg);
    expect(joinFar.ok).toBe(true);
    expect(joinFar.results[0].days).toBe(3);
    expect(joinFar.results[0].etaDay).toBe(3);

    // Cut-off base -> refused 'no_route'
    const joinCut = joinEscort(joinFar.pilot, [fCut.id], 0, cfg);
    expect(joinCut.ok).toBe(false);
    expect(joinCut.reason).toBe('no_route');

    // Tick day 1 -> fSame arrives in escort, fFar still joining
    const day1 = tickFleetsForDayWithEvents(joinFar.pilot, 1, cfg).pilot;
    const sameAfter1 = day1.fleets!.ally.find((f) => f.id === fSame.id)!;
    expect(sameAfter1.status).toBe('escort');
    expect(sameAfter1.locationId).toBe('');
    expect(day1.cmdrEscortOrder).toContain(fSame.id);
    expect(
      day1.fleetLog?.some((e) => e.textVi === `${fSame.name} đã gia nhập đoàn hộ vệ`)
    ).toBe(true);
    expect(day1.fleets!.ally.find((f) => f.id === fFar.id)!.status).toBe('joining');

    // Tick day 3 -> fFar arrives in escort
    const day3 = tickFleetsForDayWithEvents(day1, 3, cfg).pilot;
    const farAfter3 = day3.fleets!.ally.find((f) => f.id === fFar.id)!;
    expect(farAfter3.status).toBe('escort');
    expect(farAfter3.locationId).toBe('');
    expect(day3.cmdrEscortOrder).toEqual([fSame.id, fFar.id]);
  });

  it('4) leaving below 5 refused (escort_min); with 6 allowed and starts from getCommanderPosition', () => {
    makeChainMap(6);
    const fiveFleets = Array.from({ length: 5 }, (_, i) =>
      makeCommanderFleet(i + 1, 'n0', 'capital')
    );
    const cfg = makeAdmin({ commander: 4 });
    let pilot5 = ensureCommanderEscortInit(makeBasePilot(fiveFleets, 0), cfg.fleets);
    pilot5.lastBattleSectorId = 'n3';
    expect(getCommanderPosition(pilot5, cfg)).toBe('n3');

    // Leaving with 5 escort fleets -> refused 'escort_min'
    const blocked = leaveEscort(pilot5, 'fleet_cmdr_5', 'n5', 'defend', 0, cfg);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('escort_min');

    // With 6 escort fleets -> leaving is allowed and starts from commander position (n3)
    const sixFleets = Array.from({ length: 6 }, (_, i) =>
      makeCommanderFleet(i + 1, 'n0', 'escort')
    );
    const pilot6 = makeBasePilot(sixFleets, 0);
    pilot6.cmdrEscortOrder = sixFleets.map((f) => f.id);
    pilot6.lastBattleSectorId = 'n3';

    // Preview confirms n3 -> n5 (2 hops * 3 / 4 = 1.5 -> 2 days)
    const preview = getDispatchPreview(pilot6, ['fleet_cmdr_6'], 'n5', cfg);
    expect(preview[0].ok).toBe(true);
    expect(preview[0].fromSectorId).toBe('n3');
    expect(preview[0].days).toBe(2);

    const allowed = leaveEscort(pilot6, 'fleet_cmdr_6', 'n5', 'defend', 0, cfg);
    expect(allowed.ok).toBe(true);
    expect(allowed.fleet?.status).toBe('moving');
    expect(allowed.fleet?.locationId).toBe('n3');
    expect(allowed.fleet?.route?.[0].from).toBe('n3');
    expect(allowed.fleet?.etaDay).toBe(2);
    expect(allowed.pilot.cmdrEscortOrder).not.toContain('fleet_cmdr_6');

    // Leaving to same base as commander position (n3) arrives at once
    const pilot6b = makeBasePilot(sixFleets, 0);
    pilot6b.cmdrEscortOrder = sixFleets.map((f) => f.id);
    pilot6b.lastBattleSectorId = 'n3';
    const instant = leaveEscort(pilot6b, 'fleet_cmdr_6', 'n3', 'defend', 0, cfg);
    expect(instant.ok).toBe(true);
    expect(instant.fleet?.status).toBe('at_base');
    expect(instant.fleet?.locationId).toBe('n3');

    // setEscortOrder & getCommanderFleetsView sanity
    const reordered = setEscortOrder(allowed.pilot, ['fleet_cmdr_5', 'fleet_cmdr_1'], cfg);
    expect(reordered.order[0]).toBe('fleet_cmdr_5');
    expect(reordered.order[1]).toBe('fleet_cmdr_1');
    const view = getCommanderFleetsView(reordered.pilot, cfg, 'vi');
    expect(view.escortCount).toBe(5);
    expect(view.movingCount).toBe(1);
    expect(view.speedMult).toBe(4);
  });

  it('5) setEscortCount 8 then 5 with 20 fleets leaves 15 outside escort, and daily refill works without pulling posted fleets', () => {
    makeChainMap(4);
    const twenty = Array.from({ length: 20 }, (_, i) =>
      makeCommanderFleet(i + 1, 'n0', 'capital')
    );
    const cfg = makeAdmin({ commander: 4 });
    let pilot = ensureCommanderEscortInit(makeBasePilot(twenty, 0), cfg.fleets);
    expect(pilot.cmdrEscortOrder?.length).toBe(5);

    // Raise to 8
    const up = setEscortCount(pilot, 8, 0, cfg);
    expect(up.ok).toBe(true);
    expect(up.joinedIds.length).toBe(3);

    // Tick until joined (at capital -> 1 day)
    pilot = tickFleetsForDayWithEvents(up.pilot, 1, cfg).pilot;
    expect(
      getCommanderFleets(pilot.fleets?.ally).filter((f) => f.status === 'escort').length
    ).toBe(8);

    // Lower back to 5
    const down = setEscortCount(pilot, 5, 1, cfg);
    expect(down.ok).toBe(true);
    expect(down.leftIds.length).toBe(3);

    const all20 = getCommanderFleets(down.pilot.fleets?.ally);
    const inEscort = all20.filter((f) => f.status === 'escort');
    const outside = all20.filter((f) => f.status !== 'escort');
    expect(inEscort.length).toBe(5);
    expect(outside.length).toBe(15);

    // Daily refill: post one fleet to n2, leave one waiting at capital, drop escort to 4 ->
    // daily tick auto-joins the capital fleet and NEVER pulls back the fleet posted at n2.
    const postedId = 'fleet_cmdr_20';
    const capitalWaiterId = 'fleet_cmdr_6';
    const dispatched = dispatchCommanderFleets(
      down.pilot,
      [postedId],
      'n2',
      'defend',
      1,
      cfg
    );
    expect(dispatched.ok).toBe(true);
    // Advance until postedId arrives at n2
    let refillPilot = tickFleetsForDayWithEvents(dispatched.pilot, 5, cfg).pilot;
    expect(
      refillPilot.fleets!.ally.find((f) => f.id === postedId)!.status
    ).toBe('at_base');

    // Simulate escort dropping to 3 (e.g. 2 fleets moved out earlier) while capital has idle fleet
    // and n2 has postedId; ensure only capital idle fleets join (not postedId at n2)
    refillPilot = {
      ...refillPilot,
      fleets: {
        ...refillPilot.fleets!,
        ally: refillPilot.fleets!.ally.map((f) => {
          if (f.id === 'fleet_cmdr_4' || f.id === 'fleet_cmdr_5') {
            return { ...f, status: 'at_base', locationId: 'n1' };
          }
          if (f.id !== capitalWaiterId && f.status === 'capital') {
            return { ...f, status: 'at_base', locationId: 'n1' };
          }
          return f;
        }),
      },
      cmdrEscortOrder: ['fleet_cmdr_1', 'fleet_cmdr_2', 'fleet_cmdr_3'],
    };

    const afterRefillTick = tickFleetsForDayWithEvents(refillPilot, 6, cfg).pilot;
    const waiter = afterRefillTick.fleets!.ally.find((f) => f.id === capitalWaiterId)!;
    const posted = afterRefillTick.fleets!.ally.find((f) => f.id === postedId)!;
    expect(waiter.status).toBe('joining');
    expect(posted.status).toBe('at_base');
    expect(posted.locationId).toBe('n2');
  });
});
