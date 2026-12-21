import { afterEach, describe, expect, it } from 'vitest';
import { SUB_GATE_BUILDING_ID } from '../../data/baseBuildings';
import {
  createInitialBaseStates,
  getBuiltInMapPack,
  setActiveMapPack,
} from '../../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeBuildingState,
  BaseLifeState,
  BaseType,
  Fleet,
  MapPackDefinition,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { getBaseMk } from '../baseTypes';
import {
  createInitialPilotFleets,
  orderMove,
  recallFleet,
  tickFleetsForDayWithEvents,
} from '../fleets';
import { createDefaultAdminConfig } from '../migration';
import {
  computeRoute,
  getMovesView,
  moveBaseGear,
  tickGearTransfersForDay,
} from '../travel';

interface TestNodeSpec {
  id: string;
  name: string;
  baseType: BaseType;
  faction: BaseFaction;
}

function installTestMap(
  nodeSpecs: readonly TestNodeSpec[],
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
    mapPos: { x: 50 + (idx % 10) * 60, y: 100 + Math.floor(idx / 10) * 120 },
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
    mapId: 'br19_test_map',
    nameVi: 'BR-19 Test Map',
    nameEn: 'BR-19 Test Map',
    defaultSelectedNodeId: nodes[0].id,
    nodes,
    lanes,
    initialRaid: null,
  };
  const installed = setActiveMapPack(pack);
  expect(installed.mapId).toBe('br19_test_map');
}

function makeLife(opts?: {
  mk?: number;
  subGate?: boolean;
  garrisonReady?: number;
}): BaseLifeState {
  const buildings: BaseLifeBuildingState[] = [];
  const mk = opts?.mk ?? 0;
  if (mk > 0) {
    buildings.push({ id: 'mo_rong', level: mk, doneDay: null });
    buildings.push({ id: 'nha_dan', level: mk * 10 - mk, doneDay: null });
  }
  if (opts?.subGate) {
    buildings.push({ id: SUB_GATE_BUILDING_ID, level: 1, doneDay: null });
  }
  const ready = opts?.garrisonReady ?? 10;
  return {
    tier: 1,
    pop: 1000,
    popCarry: 0,
    supply: 100,
    score: 80,
    traits: [],
    fund: 0,
    lastUpdateDay: 0,
    garrison: {
      ready,
      damagedUntil: [],
      restUntil: [],
    },
    support: {
      ready: 0,
      damagedUntil: [],
      restUntil: [],
    },
    buildings,
  };
}

function makePilot(
  lifeOverrides: Record<string, { mk?: number; subGate?: boolean; garrisonReady?: number }> = {},
  worldDay = 0
): PilotAccount {
  const baseStates = createInitialBaseStates();
  for (const [id, bs] of Object.entries(baseStates)) {
    const ov = lifeOverrides[id];
    baseStates[id] = {
      ...bs,
      life: makeLife(ov),
    };
  }
  const basePilot = {
    name: 'Commander',
    credits: 100000,
    warPoints: 500,
    ownedOpeningCards: [],
    inventory: [],
    warehouse: [],
    worldClock: {
      worldDay,
      lastTickAt: null,
      speedMode: 'normal' as const,
      secondsPerDay: 300,
      paused: false,
    },
    gears: [],
    activeGearId: '',
    unlockedSectorIds: Object.keys(baseStates),
    capturedSectorIds: [],
    campaignMonth: 1,
    baseStates,
    hiredWingman: null,
    engineerShieldBoost: false,
    activeBonusMission: null,
    consumables: { repairKit: 0, shieldCell: 0 },
    vouchers: [],
    activeEnchantBonusPct: 0,
  } as unknown as PilotAccount;

  return {
    ...basePilot,
    fleets: createInitialPilotFleets(basePilot),
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('BR-19 Marching & Smart Routing', () => {
  it('(a) 3 flight hops = 9 days; leaving own transit_station MK-I = 1 day; battleship +1 per flight hop', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Kahlua', baseType: 'capital', faction: 'allied' },
        { id: 'tr1', name: 'Orina', baseType: 'transit_station', faction: 'allied' },
        { id: 'b2', name: 'Vega', baseType: 'outpost', faction: 'allied' },
        { id: 'b3', name: 'Lyra', baseType: 'colony', faction: 'allied' },
        { id: 'ecap', name: 'VoidPrime', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'tr1'],
        ['tr1', 'b2'],
        ['b2', 'b3'],
        ['b3', 'ecap'],
      ]
    );
    const rawAdmin = createDefaultAdminConfig();
    const admin: AdminConfig = {
      ...rawAdmin,
      fleets: {
        ...rawAdmin.fleets!,
        speedMult: { base: 1, national: 1, commander: 1 },
      },
    };

    // Plain 3-hop flight without transit station bonus (use non-transit b3 -> b2 -> tr1 -> cap:
    // wait: tr1 is transit_station! Test plain 3 hops first by switching transitBaseMinus=0, transitPerMkMinus=0)
    const plainPilot = makePilot();
    const plainAdmin: AdminConfig = {
      ...admin,
      travel: {
        ...admin.travel!,
        transitBaseMinus: 0,
        transitPerMkMinus: 0,
      },
    };
    const cruiser: Pick<Fleet, 'flagship'> = { flagship: 'cruiser' };
    const plainRoute = computeRoute(plainPilot, 'ally', 'cap', 'b3', cruiser, plainAdmin);
    expect(plainRoute).not.toBeNull();
    expect(plainRoute!.legs).toHaveLength(3);
    expect(plainRoute!.totalDays).toBe(9);

    // Leaving own transit_station MK-I: 3 - (1 + 1*1) = 1 day for the hop leaving tr1
    const mk1Pilot = makePilot({ tr1: { mk: 1 } });
    expect(getBaseMk(mk1Pilot.baseStates.tr1.life)).toBe(1);
    const transitRoute = computeRoute(mk1Pilot, 'ally', 'cap', 'b3', cruiser, admin);
    expect(transitRoute).not.toBeNull();
    expect(transitRoute!.legs.map((l) => l.days)).toEqual([3, 1, 3]);
    expect(transitRoute!.totalDays).toBe(7);

    // Battleship adds +1 per flight hop: plain 3 hops -> 3 * 4 = 12 days;
    // with transit_station MK-I -> [4, 4 - 2 = 2, 4] = 10 days.
    const battleship: Pick<Fleet, 'flagship'> = { flagship: 'battleship' };
    const bsPlain = computeRoute(plainPilot, 'ally', 'cap', 'b3', battleship, plainAdmin);
    expect(bsPlain!.totalDays).toBe(12);
    const bsTransit = computeRoute(mk1Pilot, 'ally', 'cap', 'b3', battleship, admin);
    expect(bsTransit!.legs.map((l) => l.days)).toEqual([4, 2, 4]);
    expect(bsTransit!.totalDays).toBe(10);
  });

  it('(b) gate_station <-> capital = 1 day at any distance', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Kahlua', baseType: 'capital', faction: 'allied' },
        { id: 'n1', name: 'N1', baseType: 'outpost', faction: 'allied' },
        { id: 'n2', name: 'N2', baseType: 'outpost', faction: 'allied' },
        { id: 'n3', name: 'N3', baseType: 'outpost', faction: 'allied' },
        { id: 'n4', name: 'N4', baseType: 'outpost', faction: 'allied' },
        { id: 'n5', name: 'N5', baseType: 'outpost', faction: 'allied' },
        { id: 'gate1', name: 'Cổng Sirius', baseType: 'gate_station', faction: 'allied' },
        { id: 'ecap', name: 'VoidPrime', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', 'n4'],
        ['n4', 'n5'],
        ['n5', 'gate1'],
        ['gate1', 'ecap'],
      ]
    );
    const admin = createDefaultAdminConfig();
    const pilot = makePilot();

    const toGate = computeRoute(pilot, 'ally', 'cap', 'gate1', { flagship: 'cruiser' }, admin);
    expect(toGate).not.toBeNull();
    expect(toGate!.totalDays).toBe(1);
    expect(toGate!.legs).toEqual([
      { from: 'cap', to: 'gate1', kind: 'gate', days: 1 },
    ]);

    const backToCap = computeRoute(pilot, 'ally', 'gate1', 'cap', { flagship: 'battleship' }, admin);
    expect(backToCap).not.toBeNull();
    expect(backToCap!.totalDays).toBe(1);
    expect(backToCap!.legs).toEqual([
      { from: 'gate1', to: 'cap', kind: 'gate', days: 1 },
    ]);
  });

  it('(c) sub-gate MK-0 to MK-III at 10 map hops = 6 days (slower factor 5); smart route mixes gate + flight', () => {
    const specs: TestNodeSpec[] = [
      { id: 'cap', name: 'Kahlua', baseType: 'capital', faction: 'allied' },
      { id: 's0', name: 'SubAlpha', baseType: 'outpost', faction: 'allied' },
    ];
    const edges: Array<[string, string]> = [['cap', 's0']];
    for (let i = 1; i <= 9; i++) {
      specs.push({
        id: `m${i}`,
        name: `Mid${i}`,
        baseType: 'outpost',
        faction: 'allied',
      });
      edges.push([i === 1 ? 's0' : `m${i - 1}`, `m${i}`]);
    }
    specs.push({ id: 's10', name: 'SubOmega', baseType: 'colony', faction: 'allied' });
    edges.push(['m9', 's10']);
    specs.push({ id: 'gate_far', name: 'Cổng Varn', baseType: 'gate_station', faction: 'allied' });
    edges.push(['s10', 'gate_far']);
    specs.push({ id: 'wing', name: 'RimPost', baseType: 'outpost', faction: 'allied' });
    edges.push(['gate_far', 'wing']);
    specs.push({ id: 'ecap', name: 'VoidPrime', baseType: 'capital', faction: 'hostile' });
    edges.push(['wing', 'ecap']);

    installTestMap(specs, edges);
    const rawAdmin = createDefaultAdminConfig();
    const admin: AdminConfig = {
      ...rawAdmin,
      fleets: {
        ...rawAdmin.fleets!,
        speedMult: { base: 1, national: 1, commander: 1 },
      },
    };
    // Sub-gate MK-0 at s0, sub-gate MK-III at s10. Distance s0 <-> s10 is 10 hops (30 normal flight days).
    // Test direct sub-gate computation without gate_far shortcuts by making gate_far hostile temporarily for sub-gate-only check:
    const pilotSubOnly = makePilot({
      s0: { mk: 0, subGate: true },
      s10: { mk: 3, subGate: true },
    });
    pilotSubOnly.baseStates.cap = { ...pilotSubOnly.baseStates.cap, faction: 'neutral' };
    pilotSubOnly.baseStates.gate_far = { ...pilotSubOnly.baseStates.gate_far, faction: 'neutral' };

    expect(getBaseMk(pilotSubOnly.baseStates.s0.life)).toBe(0);
    expect(getBaseMk(pilotSubOnly.baseStates.s10.life)).toBe(3);

    const subRoute = computeRoute(pilotSubOnly, 'ally', 's0', 's10', { flagship: 'cruiser' }, admin);
    expect(subRoute).not.toBeNull();
    // Slower factor = min(5 + 0, 5 + 3) = 5 -> ceil(30 / 5) = 6 days
    expect(subRoute!.legs).toEqual([
      { from: 's0', to: 's10', kind: 'subgate', days: 6 },
    ]);
    expect(subRoute!.totalDays).toBe(6);

    // Smart route mixing major gate + flight: cap -> gate_far (gate 1d) -> wing (flight 3d) = 4 days
    // (much shorter than 13 flight hops = 39 days!)
    const pilotMixed = makePilot({
      s0: { mk: 0, subGate: true },
      s10: { mk: 3, subGate: true },
    });
    const mixed = computeRoute(pilotMixed, 'ally', 'cap', 'wing', { flagship: 'cruiser' }, admin);
    expect(mixed).not.toBeNull();
    expect(mixed!.legs).toEqual([
      { from: 'cap', to: 'gate_far', kind: 'gate', days: 1 },
      { from: 'gate_far', to: 'wing', kind: 'flight', days: 3 },
    ]);
    expect(mixed!.totalDays).toBe(4);
  });

  it('(d) recall mid flight returns via leg start base; captured base forces re-route or halts with lost-route log', () => {
    // Diamond topology: cap -- a1 -- b_top -- dest
    //                         \-- b_bot --/
    installTestMap(
      [
        { id: 'cap', name: 'Kahlua', baseType: 'capital', faction: 'allied' },
        { id: 'a1', name: 'Orina', baseType: 'outpost', faction: 'allied' },
        { id: 'b_top', name: 'North', baseType: 'outpost', faction: 'allied' },
        { id: 'b_bot', name: 'South', baseType: 'outpost', faction: 'allied' },
        { id: 'dest', name: 'Frontier', baseType: 'outpost', faction: 'allied' },
        { id: 'ecap', name: 'VoidPrime', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'a1'],
        ['a1', 'b_top'],
        ['b_top', 'dest'],
        ['a1', 'b_bot'],
        ['b_bot', 'dest'],
        ['dest', 'ecap'],
      ]
    );
    const rawAdmin = createDefaultAdminConfig();
    const admin: AdminConfig = {
      ...rawAdmin,
      fleets: {
        ...rawAdmin.fleets!,
        speedMult: { base: 1, national: 1, commander: 1 },
      },
    };
    let pilot = makePilot({}, 10);
    const fleetId = pilot.fleets!.ally[0].id;

    // Order fleet from cap -> dest on day 10 (3 hops = 9 days: cap->a1->b_top->dest)
    const moveRes = orderMove(pilot, fleetId, 'dest', 'defend', 10, admin.fleets, {
      adminConfig: admin,
    });
    expect(moveRes.ok).toBe(true);
    pilot = moveRes.pilot;

    // Advance to day 14: leg 0 (cap->a1, 3d) finished on day 13, now 1 day into leg 1 (a1->b_top)
    pilot = tickFleetsForDayWithEvents(pilot, 14, admin).pilot;
    const midFleet = pilot.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(midFleet.status).toBe('moving');
    expect(midFleet.locationId).toBe('a1');
    expect(midFleet.currentLegIndex).toBe(1);

    // Recall mid-flight on day 14: turns back 1 day to a1, then 3 days a1 -> cap = 4 days total (ETA day 18)
    const recallRes = recallFleet(pilot, fleetId, 14, admin.fleets, {
      adminConfig: admin,
    });
    expect(recallRes.ok).toBe(true);
    expect(recallRes.fleet!.targetId).toBe('cap');
    expect(recallRes.fleet!.route).toEqual([
      { from: midFleet.route![1].to, to: 'a1', kind: 'flight', days: 1 },
      { from: 'a1', to: 'cap', kind: 'flight', days: 3 },
    ]);
    expect(recallRes.fleet!.etaDay).toBe(18);

    // Complete recall by day 18 -> back at capital as reserve
    pilot = tickFleetsForDayWithEvents(recallRes.pilot, 18, admin).pilot;
    const returned = pilot.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(returned.status).toBe('capital');
    expect(returned.locationId).toBe('cap');

    // Now test captured base on route -> re-route through alternate branch
    const move2 = orderMove(pilot, fleetId, 'dest', 'defend', 20, admin.fleets, {
      adminConfig: admin,
    });
    expect(move2.ok).toBe(true);
    pilot = move2.pilot;
    const chosenMid = move2.fleet!.route![1].to; // either b_top or b_bot
    const altMid = chosenMid === 'b_top' ? 'b_bot' : 'b_top';

    // Capture chosenMid on day 21 while fleet is still on leg 0 (cap -> a1)
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [chosenMid]: { ...pilot.baseStates[chosenMid], faction: 'hostile' },
      },
    };
    pilot = tickFleetsForDayWithEvents(pilot, 21, admin).pilot;
    const rerouted = pilot.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(rerouted.status).toBe('moving');
    expect(rerouted.route!.some((l) => l.to === altMid)).toBe(true);
    expect(rerouted.route!.some((l) => l.to === chosenMid)).toBe(false);

    // Also capture altMid on day 24 (after fleet passed a1 on day 23) -> no route remains -> stops at a1 & logs lost route
    pilot = tickFleetsForDayWithEvents(pilot, 23, admin).pilot;
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [altMid]: { ...pilot.baseStates[altMid], faction: 'hostile' },
      },
    };
    pilot = tickFleetsForDayWithEvents(pilot, 24, admin).pilot;
    const halted = pilot.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(halted.status).toBe('at_base');
    expect(halted.locationId).toBe('a1');
    const lostLog = (pilot.fleetLog ?? []).find(
      (e) => e.fleetId === fleetId && e.textVi?.includes('Mất đường hành quân, dừng tại Orina')
    );
    expect(lostLog).toBeDefined();
  });

  it('(e) moveBaseGear sends 4 garrison GEAR, shows in getMovesView, and delivers to target garrison after route time', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Kahlua', baseType: 'capital', faction: 'allied' },
        { id: 'mid', name: 'Orina', baseType: 'outpost', faction: 'allied' },
        { id: 'dst', name: 'Vega', baseType: 'outpost', faction: 'allied' },
        { id: 'ecap', name: 'VoidPrime', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'mid'],
        ['mid', 'dst'],
        ['dst', 'ecap'],
      ]
    );
    const admin = createDefaultAdminConfig();
    let pilot = makePilot(
      {
        cap: { garrisonReady: 10 },
        dst: { garrisonReady: 5 },
      },
      10
    );

    const res = moveBaseGear(pilot, 'cap', 'dst', 'garrison', 4, 10, admin);
    expect(res.ok).toBe(true);
    expect(res.transfer).toBeDefined();
    expect(res.transfer!.etaDay).toBe(16); // 2 hops * 3 days = 6 days
    pilot = res.pilot;

    // Source pool immediately dropped by 4 (reserved as moving); target not yet increased
    expect(pilot.baseStates.cap.life!.garrison.ready).toBe(6);
    expect(pilot.baseStates.dst.life!.garrison.ready).toBe(5);

    // Appears in getMovesView with formatted legs text & progress
    const movesDay13 = getMovesView(
      { ...pilot, worldClock: { ...pilot.worldClock, worldDay: 13 } },
      'vi',
      admin
    );
    expect(movesDay13).toHaveLength(1);
    expect(movesDay13[0].kind).toBe('gear_transfer');
    expect(movesDay13[0].unitLabel).toContain('4 GEAR');
    expect(movesDay13[0].legsText).toContain('Kahlua');
    expect(movesDay13[0].legsText).toContain('Vega');
    expect(movesDay13[0].progressPct).toBe(50);
    expect(movesDay13[0].daysLeft).toBe(3);

    // Still in transit at day 15
    pilot = tickGearTransfersForDay(pilot, 15, admin);
    expect(pilot.baseStates.dst.life!.garrison.ready).toBe(5);
    expect(pilot.gearTransfers).toHaveLength(1);

    // Arrives on day 16 -> target garrison increases by 4 (5 -> 9) and transfer completes
    pilot = tickGearTransfersForDay(pilot, 16, admin);
    expect(pilot.baseStates.dst.life!.garrison.ready).toBe(9);
    expect(pilot.gearTransfers).toHaveLength(0);
  });
});
