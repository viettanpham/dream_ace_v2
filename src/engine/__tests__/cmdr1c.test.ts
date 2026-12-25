import { afterEach, describe, expect, it } from 'vitest';
import {
  createInitialBaseStates,
  getBuiltInMapPack,
  setActiveMapPack,
} from '../../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeState,
  BaseType,
  Fleet,
  MapPackDefinition,
  PilotAccount,
  SectorDefinition,
  SquadFormationUnit,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import { createInitialBattleState } from '../combatInit';
import {
  DEFAULT_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  markFleetsInBattle,
  settlePostBattleFleetLosses,
} from '../fleets';
import {
  DEFAULT_FORCE_COMMIT_CONFIG,
  distributeMusterTotal,
  getForceCommitView,
  getMusterView,
  planBattleForceCommit,
} from '../forceCommit';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';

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
    squadSize: 4,
    sizeRange: { fixed: 6 },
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
    mapId: 'cmdr1c_test_map',
    nameVi: 'CMDR-1c Test Map',
    nameEn: 'CMDR-1c Test Map',
    defaultSelectedNodeId: nodes[0].id,
    nodes,
    lanes,
    initialRaid: null,
  };
  setActiveMapPack(pack);
}

function makePool(ready: number) {
  return { ready, damagedUntil: [], restUntil: [] };
}

function makeEscortFleets(count: number, readyPerFleet = 20): Fleet[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `fleet_cmdr_${idx + 1}`,
    name: `Cận Vệ ${idx + 1}`,
    faction: 'ally' as const,
    kind: 'commander' as const,
    role: 'reserve' as const,
    flagship: 'cruiser',
    maxGear: 100,
    locationId: '',
    status: 'escort' as const,
    pool: makePool(readyPerFleet),
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  }));
}

function makeSquadFormation(ownCount: number): SquadFormationUnit[] {
  const slots: SquadFormationUnit[] = [
    {
      id: 'ally_player',
      name: 'Vance',
      callsign: 'Lead-1',
      classId: 'striker',
      row: 'front',
      formationCol: 0,
      isPlayer: true,
    },
  ];
  for (let i = 1; i < ownCount; i++) {
    slots.push({
      id: `wing_${i}`,
      name: `Wing ${i}`,
      callsign: `W-${i}`,
      classId: i % 2 === 0 ? 'interceptor' : 'striker',
      row: 'middle',
      formationCol: i - 1,
      isPlayer: false,
    });
  }
  return slots;
}

function setBaseReady(
  pilot: PilotAccount,
  sectorId: string,
  counts: { local?: number; garrison?: number; orbital?: number; patrol?: number }
): void {
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState) return;
  const life = baseState.life as BaseLifeState | undefined;
  if (!life) return;
  const local = counts.local ?? 0;
  const garrison = counts.garrison ?? 0;
  const orbital = counts.orbital ?? 0;
  const patrol = counts.patrol ?? 0;
  life.localSquad = makePool(local);
  life.garrison = {
    ...life.garrison,
    ready: garrison,
    damagedUntil: [],
    restUntil: [],
  };
  life.support = {
    ...life.support,
    ready: orbital,
    damagedUntil: [],
    restUntil: [],
  };
  life.patrolSquad = makePool(patrol);
}

function makeConfig(): Partial<AdminConfig> {
  const base = createDefaultAdminConfig();
  return {
    ...base,
    maxUnitsPerSide: 50,
    battleSizeOverride: null,
    forceCommit: {
      ...DEFAULT_FORCE_COMMIT_CONFIG,
      switchOn: true,
      fixedSizeAllyPct: 150,
      muster: {
        ...DEFAULT_FORCE_COMMIT_CONFIG.muster!,
        dialogOn: true,
        applyToEnemyAttack: true,
      },
      rows: {
        local: { defend: 100, assault: 50, patrol: 0, pirate: 0 },
        garrison: { defend: 100, assault: 50, patrol: 0, pirate: 0 },
        orbital: { defend: 100, assault: 50, patrol: 0, pirate: 0 },
        patrol: { defend: 100, assault: 0, patrol: 50, pirate: 50 },
        fleet: { defend: 100, assault: 100, patrol: 0, pirate: 0 },
      },
    },
    fleets: {
      ...DEFAULT_FLEETS_CONFIG,
      switchOn: true,
      commander: {
        ...DEFAULT_FLEETS_CONFIG.commander!,
        switchOn: true,
        escortSharePct: {
          defend: 50,
          assault: 50,
          patrol: 50,
          pirate: 50,
          mission: 50,
        },
        baseKeepHomePct: 30,
      },
    },
    ...(base.baseLife
      ? {
          baseLife: {
            ...base.baseLife,
            switches: {
              ...base.baseLife.switches,
              life: true,
              security: false,
              garrison: false,
              chiVien: false,
            },
          },
        }
      : {}),
    ...(base.capitalDefense
      ? {
          capitalDefense: {
            ...base.capitalDefense,
            switchOn: false,
          },
        }
      : {}),
  };
}

function makeTestPilot(opts: {
  ownCount?: number;
  escortFleets?: Fleet[];
}): PilotAccount {
  const fresh = createFreshCampaignState('Vance', 'striker', () => 0.5);
  const baseStates = createInitialBaseStates();
  const escortFleets = opts.escortFleets ?? makeEscortFleets(5, 20);
  const pilot: PilotAccount = initBaseLife({
    ...fresh.pilot,
    baseStates,
    squadFormation: makeSquadFormation(opts.ownCount ?? 8),
    hiredWingman: null,
    fleets: {
      ...fresh.pilot.fleets!,
      ally: escortFleets,
      enemy: [],
    },
    cmdrEscortOrder: escortFleets.map((f) => f.id),
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay: 10,
    },
  });
  for (const id of Object.keys(pilot.baseStates)) {
    setBaseReady(pilot, id, {});
  }
  return pilot;
}

function sumEscortAndBase(rows: ReadonlyArray<{ count: number; escort?: boolean }>) {
  let escort = 0;
  let base = 0;
  for (const r of rows) {
    if (r.escort) escort += r.count;
    else base += r.count;
  }
  return { escort, base };
}

describe('CMDR-1c — Commander escort fleets in player battles', () => {
  afterEach(() => {
    setActiveMapPack(getBuiltInMapPack());
  });

  it('1) Defend ITEM 2b prototype rows: base 20 (8+14+28), base 60 (8+21+21), one 20-GEAR escort (8+22+20) + getForceCommitView parity', () => {
    installTestMap(
      [
        { id: 'ally_cap', name: 'Allied Capital', baseType: 'capital', faction: 'allied' },
        { id: 'ally_front', name: 'Allied Front', baseType: 'fortress', faction: 'allied' },
        { id: 'enemy_front', name: 'Enemy Front', baseType: 'fortress', faction: 'hostile' },
      ],
      [
        ['ally_cap', 'ally_front'],
        ['ally_front', 'enemy_front'],
      ]
    );
    const cfg = makeConfig();

    // Base 20, 5 escort fleets x 20 -> 8 own + 14 base + 28 escorts (6 stay home)
    const pilot20 = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilot20, 'ally_front', { local: 20 });
    setBaseReady(pilot20, 'enemy_front', { local: 100 });
    const plan20 = planBattleForceCommit({
      pilot: pilot20,
      sectorId: 'ally_front',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });
    const counts20 = sumEscortAndBase(plan20.ally.rows);
    expect(counts20).toEqual({ escort: 28, base: 14 });
    expect(plan20.ally.stayedHome).toBe(6);
    // Escort rows come BEFORE base rows: fleet 1 (20), fleet 2 (8), then base local (14)
    expect(plan20.ally.rows.map((r) => ({ id: r.fleetId ?? r.group, count: r.count, escort: Boolean(r.escort) }))).toEqual([
      { id: 'fleet_cmdr_1', count: 20, escort: true },
      { id: 'fleet_cmdr_2', count: 8, escort: true },
      { id: 'local', count: 14, escort: false },
    ]);
    const view20 = getForceCommitView(pilot20, 'ally_front', 'defend', cfg);
    expect(view20.ally.totalInBattle).toBe(50);
    expect(sumEscortAndBase(view20.ally.rows)).toEqual({ escort: 28, base: 14 });

    // Base 60, 5 escort fleets x 20 -> 8 own + 21 base + 21 escorts
    const pilot60 = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilot60, 'ally_front', { local: 60 });
    setBaseReady(pilot60, 'enemy_front', { local: 100 });
    const plan60 = planBattleForceCommit({
      pilot: pilot60,
      sectorId: 'ally_front',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });
    expect(sumEscortAndBase(plan60.ally.rows)).toEqual({ escort: 21, base: 21 });

    // Base 60 with ONE 20-GEAR escort fleet -> 8 own + 22 base + 20 escorts
    const pilotOne = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(1, 20) });
    setBaseReady(pilotOne, 'ally_front', { local: 60 });
    setBaseReady(pilotOne, 'enemy_front', { local: 100 });
    const planOne = planBattleForceCommit({
      pilot: pilotOne,
      sectorId: 'ally_front',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });
    expect(sumEscortAndBase(planOne.ally.rows)).toEqual({ escort: 20, base: 22 });
  });

  it('2) Defend with applyToEnemyAttack on a small base: enemy attacker count is identical with and without escorts', () => {
    installTestMap(
      [
        { id: 'ally_small', name: 'Small Colony', baseType: 'colony', faction: 'allied' },
        { id: 'enemy_big', name: 'Enemy Fortress', baseType: 'fortress', faction: 'hostile' },
      ],
      [['ally_small', 'enemy_big']]
    );
    const cfg = makeConfig();

    const pilotWithEscorts = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilotWithEscorts, 'ally_small', { local: 10 });
    setBaseReady(pilotWithEscorts, 'enemy_big', { local: 100 });

    const pilotNoEscorts = makeTestPilot({ ownCount: 8, escortFleets: [] });
    setBaseReady(pilotNoEscorts, 'ally_small', { local: 10 });
    setBaseReady(pilotNoEscorts, 'enemy_big', { local: 100 });

    const planWith = planBattleForceCommit({
      pilot: pilotWithEscorts,
      sectorId: 'ally_small',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });
    const planWithout = planBattleForceCommit({
      pilot: pilotNoEscorts,
      sectorId: 'ally_small',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });

    // Defender without escorts = 8 + 10 = 18; enemy cap on colony (150% -> 27) must match exactly!
    expect(planWith.enemyCeiling).toBe(planWithout.enemyCeiling);
    expect(planWith.enemy.totalCommitted).toBe(planWithout.enemy.totalCommitted);
    expect(planWith.ally.totalCommitted).toBe(42);
    expect(planWithout.ally.totalCommitted).toBe(10);
  });

  it('3) Colony assault 12 -> 18 (8 + 5 + 5) and patrol 17 stays 17 (9 + 4 + 4)', () => {
    installTestMap(
      [
        { id: 'ally_base', name: 'Allied Base', baseType: 'fortress', faction: 'allied' },
        { id: 'enemy_col', name: 'Enemy Colony', baseType: 'colony', faction: 'hostile' },
      ],
      [['ally_base', 'enemy_col']]
    );
    const cfg = makeConfig();

    // Colony assault 12: enemy defender = 12, assault cap = 150% -> 18 -> 8 own + 5 base + 5 escorts
    const pilotAssault = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilotAssault, 'ally_base', { local: 40 });
    setBaseReady(pilotAssault, 'enemy_col', { local: 12 });

    const assaultBattle = createInitialBattleState(
      pilotAssault,
      'enemy_col',
      () => 0.5,
      null,
      cfg,
      'assault'
    );
    const assaultAllies = assaultBattle.units.filter((u) => u.side === 'ally');
    const assaultEscorts = assaultAllies.filter(
      (u) => u.forceGroup === 'fleet' && u.fleetId?.startsWith('fleet_cmdr_')
    );
    const assaultBase = assaultAllies.filter((u) => u.forceGroup === 'local');
    expect(assaultAllies.length).toBe(18);
    expect(assaultEscorts.length).toBe(5);
    expect(assaultBase.length).toBe(5);

    // Patrol 17: 9 own + 8 patrol base requested (= 17 without escorts) stays 17 = 9 + 4 base + 4 escorts
    const pilotPatrol = makeTestPilot({ ownCount: 9, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilotPatrol, 'ally_base', { patrol: 16 }); // 50% patrol commit = 8 requested

    const patrolBattle = createInitialBattleState(
      pilotPatrol,
      'ally_base',
      () => 0.5,
      null,
      cfg,
      'patrol'
    );
    const patrolAllies = patrolBattle.units.filter((u) => u.side === 'ally');
    const patrolEscorts = patrolAllies.filter(
      (u) => u.forceGroup === 'fleet' && u.fleetId?.startsWith('fleet_cmdr_')
    );
    const patrolBase = patrolAllies.filter((u) => u.forceGroup === 'patrol');
    expect(patrolAllies.length).toBe(17);
    expect(patrolEscorts.length).toBe(4);
    expect(patrolBase.length).toBe(4);
  });

  it('4) Manual escortCount: 30 on base 20 (8 + 12 + 30) and 0 on base 60 (8 + 42, no keepHome)', () => {
    installTestMap(
      [
        { id: 'ally_front', name: 'Allied Front', baseType: 'fortress', faction: 'allied' },
        { id: 'enemy_front', name: 'Enemy Front', baseType: 'fortress', faction: 'hostile' },
      ],
      [['ally_front', 'enemy_front']]
    );
    const cfg = makeConfig();

    const pilot20 = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilot20, 'ally_front', { local: 20 });
    setBaseReady(pilot20, 'enemy_front', { local: 100 });
    const battle30 = createInitialBattleState(
      pilot20,
      'ally_front',
      () => 0.5,
      null,
      cfg,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      30
    );
    const allies30 = battle30.units.filter((u) => u.side === 'ally');
    expect(allies30.length).toBe(50);
    expect(allies30.filter((u) => u.forceGroup === 'fleet').length).toBe(30);
    expect(allies30.filter((u) => u.forceGroup === 'local').length).toBe(12);

    const pilot60 = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilot60, 'ally_front', { local: 60 });
    setBaseReady(pilot60, 'enemy_front', { local: 100 });
    const battle0 = createInitialBattleState(
      pilot60,
      'ally_front',
      () => 0.5,
      null,
      cfg,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      0
    );
    const allies0 = battle0.units.filter((u) => u.side === 'ally');
    expect(allies0.length).toBe(50);
    expect(allies0.filter((u) => u.forceGroup === 'fleet').length).toBe(0);
    expect(allies0.filter((u) => u.forceGroup === 'local').length).toBe(42);
  });

  it('5) Fleet 1 wiped -> status escort restored, ready 0, log names battle base, next battle starts with fleet 2; muster keeps & fills escort first', () => {
    installTestMap(
      [
        { id: 'ally_front', name: 'Allied Front', baseType: 'fortress', faction: 'allied' },
        { id: 'enemy_target', name: 'Obsidian Spire', baseType: 'colony', faction: 'hostile' },
      ],
      [['ally_front', 'enemy_target']]
    );
    const cfg = makeConfig();

    const pilot = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(5, 20) });
    setBaseReady(pilot, 'ally_front', { local: 20 });
    setBaseReady(pilot, 'enemy_target', { local: 100 });

    // Launch defend battle at ally_front (fleet_cmdr_1 sends all 20, fleet_cmdr_2 sends 8)
    const battle1 = createInitialBattleState(
      pilot,
      'ally_front',
      () => 0.5,
      null,
      cfg,
      'defend'
    );
    const fleetIds = Array.from(
      new Set(
        battle1.units
          .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
          .filter((id): id is string => Boolean(id))
      )
    );
    expect(fleetIds).toEqual(['fleet_cmdr_1', 'fleet_cmdr_2']);

    const markedPilot = markFleetsInBattle(pilot, fleetIds);
    expect(markedPilot.fleets!.ally[0].status).toBe('in_battle');

    // Wipe every unit of fleet_cmdr_1
    const afterFightUnits = battle1.units.map((u) =>
      u.fleetId === 'fleet_cmdr_1' ? { ...u, alive: false, hp: 0 } : u
    );
    const settled = settlePostBattleFleetLosses(
      markedPilot,
      afterFightUnits,
      10,
      cfg,
      fleetIds,
      battle1.sectorId
    );
    const f1After = settled.pilot.fleets!.ally.find((f) => f.id === 'fleet_cmdr_1')!;
    expect(f1After.status).toBe('escort');
    expect(f1After.pool.ready).toBe(0);
    const f1Log = settled.pilot.fleetLog?.find((e) => e.fleetId === 'fleet_cmdr_1' && e.kind === 'battle');
    expect(f1Log?.params.sectorId).toBe('ally_front');
    expect(f1Log?.textEn).toContain('Allied Front');

    // Next battle starts with fleet_cmdr_2 (fleet 1 has 0 ready)
    const nextPlan = planBattleForceCommit({
      pilot: settled.pilot,
      sectorId: 'ally_front',
      kind: 'defend',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
    });
    expect(nextPlan.ally.rows[0]?.fleetId).toBe('fleet_cmdr_2');
    expect(nextPlan.ally.rows[0]?.escort).toBe(true);

    // Muster: escort rows at top even when neighbour base has 0 ready; kept & filled first
    const pilotEscortOnly = makeTestPilot({ ownCount: 8, escortFleets: makeEscortFleets(2, 20) });
    setBaseReady(pilotEscortOnly, 'ally_front', {}); // 0 base forces!
    setBaseReady(pilotEscortOnly, 'enemy_target', { local: 12 });
    const musterView = getMusterView(pilotEscortOnly, 'enemy_target', cfg);
    expect(musterView.ok).toBe(true);
    expect(musterView.rows[0].key).toBe('escort::fleet_cmdr_1');
    expect(musterView.rows[0].escort).toBe(true);
    expect(musterView.rows[0].sectorId).toBe('enemy_target');

    const dist = distributeMusterTotal(
      musterView.rows,
      18,
      8,
      musterView.rows.map((r) => r.key)
    );
    expect(dist['escort::fleet_cmdr_1']).toBe(10);

    // buildMusterAllyPlan accepts escort row without neighbour base and fills it first
    const musterPlan = planBattleForceCommit({
      pilot: pilotEscortOnly,
      sectorId: 'enemy_target',
      kind: 'assault',
      allyNonBaseCount: 8,
      adminConfig: cfg,
      rng: () => 0.5,
      musterOrder: {
        targetSectorId: 'enemy_target',
        rows: [
          {
            sectorId: 'enemy_target',
            group: 'fleet',
            fleetId: 'fleet_cmdr_1',
            escort: true,
            count: 10,
          },
        ],
      },
    });
    expect(musterPlan.ally.rows[0]).toMatchObject({
      group: 'fleet',
      fleetId: 'fleet_cmdr_1',
      escort: true,
      count: 10,
    });
  });
});
