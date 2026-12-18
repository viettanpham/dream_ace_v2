// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ForceCommitPanel } from '../../components/ForceCommitPanel';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  PilotAccount,
  SquadFormationUnit,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { createInitialBattleState } from '../combat';
import {
  cloneForceCommitConfig,
  DEFAULT_FORCE_COMMIT_CONFIG,
  getForceCommitView,
  planBattleForceCommit,
  type ForceCommitView,
} from '../forceCommit';
import { createDefaultAdminConfig } from '../migration';
import { createDefaultPilotAccount } from '../stats';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 100,
    score: 50,
    traits: [],
    fund: 5000,
    garrison: { ready: 0, damagedUntil: [], restUntil: [] },
    support: { ready: 0, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function make4UnitSquad(pilot: PilotAccount): SquadFormationUnit[] {
  const playerSlot =
    (pilot.squadFormation ?? []).find((u) => u.isPlayer) ?? {
      id: 'slot_player',
      name: pilot.name,
      callsign: 'CMD-1',
      classId: 'striker' as const,
      isPlayer: true,
      row: 'front' as const,
      formationCol: 0,
    };
  return [
    playerSlot,
    {
      id: 'wing_1',
      name: 'Wingman Alpha',
      callsign: 'ALP-1',
      classId: 'striker',
      isPlayer: false,
      row: 'front',
      formationCol: 1,
    },
    {
      id: 'wing_2',
      name: 'Wingman Beta',
      callsign: 'BET-2',
      classId: 'interceptor',
      isPlayer: false,
      row: 'back',
      formationCol: 0,
    },
    {
      id: 'wing_3',
      name: 'Wingman Gamma',
      callsign: 'GAM-3',
      classId: 'siege',
      isPlayer: false,
      row: 'front',
      formationCol: 2,
    },
  ];
}

function makeSetup(fixedSizeAllyPct = 150): {
  pilot: PilotAccount;
  admin: AdminConfig;
  alliedSectorId: string;
  hostileSectorId: string;
} {
  const admin = createDefaultAdminConfig();
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.life = true;
  lifeCfg.switches.garrison = true;
  lifeCfg.switches.chiVien = false;
  admin.baseLife = lifeCfg;
  admin.maxUnitsPerSide = 50;
  admin.battleSizeOverride = null;
  admin.forceCommit = {
    ...cloneForceCommitConfig(DEFAULT_FORCE_COMMIT_CONFIG),
    switchOn: true,
    fixedSizeAllyPct,
  };

  let pilot = createDefaultPilotAccount('Commander', 'striker');
  pilot = initBaseLife(pilot, lifeCfg, undefined, 'force-fix-1-seed', 1);
  pilot = {
    ...pilot,
    squadFormation: make4UnitSquad(pilot),
    hiredWingman: null,
  };

  const nodes = getMapNodes();
  const alliedNode =
    nodes.find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital'
    ) ?? nodes[0];
  const hostileNode =
    nodes.find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'hostile' &&
        n.baseType !== 'capital'
    ) ?? nodes[nodes.length - 1];

  return {
    pilot,
    admin,
    alliedSectorId: alliedNode.id,
    hostileSectorId: hostileNode.id,
  };
}

describe('TASK FORCE-FIX-1 — Fixed-size battle force commit, preview & layer labels', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('(a) pirate-like override 8, ally pool 20 ready, non-base 4 -> real battle ally = 12, 8 from base, enemy = 8', () => {
    const { pilot, admin, alliedSectorId } = makeSetup(150);
    const prepared: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedSectorId]: {
          ...pilot.baseStates[alliedSectorId],
          faction: 'allied',
          life: makeLife({
            patrolSquad: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const battle = createInitialBattleState(
      prepared,
      alliedSectorId,
      makeSeededRng(101),
      8,
      admin,
      'event',
      'pirate_inc_1'
    );

    const allies = battle.units.filter((u) => u.side === 'ally');
    const enemies = battle.units.filter((u) => u.side === 'enemy');
    const baseAllies = allies.filter((u) => Boolean(u.garrisonFrom));

    expect(battle.sizeOverride).toBe(8);
    expect(allies.length).toBe(12);
    expect(baseAllies.length).toBe(8);
    expect(enemies.length).toBe(8);
  });

  it('(b) getForceCommitView with sizeOverride 8 matches real battle ally total and stayedHome of (a)', () => {
    const { pilot, admin, alliedSectorId } = makeSetup(150);
    const prepared: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedSectorId]: {
          ...pilot.baseStates[alliedSectorId],
          faction: 'allied',
          life: makeLife({
            patrolSquad: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const battle = createInitialBattleState(
      prepared,
      alliedSectorId,
      makeSeededRng(101),
      8,
      admin,
      'event',
      'pirate_inc_1'
    );
    const plan = planBattleForceCommit({
      pilot: prepared,
      sectorId: alliedSectorId,
      kind: 'event',
      sourceId: 'pirate_inc_1',
      allyNonBaseCount: 4,
      enemyNonBaseCount: 0,
      adminConfig: admin,
      rng: () => 0.5,
      allyCeilingOverride: 12,
      skipEnemyCommit: true,
    });
    const view = getForceCommitView(
      prepared,
      alliedSectorId,
      'event',
      admin,
      'pirate_inc_1',
      8
    );

    const realAllyCount = battle.units.filter((u) => u.side === 'ally').length;
    const realBaseCount = battle.units.filter(
      (u) => u.side === 'ally' && Boolean(u.garrisonFrom)
    ).length;
    const viewBaseCount = view.ally.rows.reduce((s, r) => s + r.count, 0);

    expect(view.ally.totalInBattle).toBe(realAllyCount);
    expect(viewBaseCount).toBe(realBaseCount);
    expect(view.ally.battleCeiling).toBe(12);
    expect(view.ally.stayedHome).toBe(plan.ally.stayedHome);
    expect(view.ally.stayedHome).toBe(2);
    expect(view.ally.stayedHomeTextVi).toBe('2 GEAR ở nhà (đủ 12)');
    expect(view.enemy.totalInBattle).toBe(8);
    expect(view.enemy.rows).toHaveLength(0);
  });

  it('(c) fixedSizeAllyPct 100 -> ally 8; base without a pool -> no base GEAR (same as before)', () => {
    const { pilot, admin, alliedSectorId } = makeSetup(100);
    const withPool: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedSectorId]: {
          ...pilot.baseStates[alliedSectorId],
          faction: 'allied',
          life: makeLife({
            patrolSquad: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const pct100Battle = createInitialBattleState(
      withPool,
      alliedSectorId,
      makeSeededRng(202),
      8,
      admin,
      'event',
      'pirate_inc_2'
    );
    const pct100Allies = pct100Battle.units.filter((u) => u.side === 'ally');
    expect(pct100Allies.length).toBe(8);
    expect(pct100Allies.filter((u) => Boolean(u.garrisonFrom)).length).toBe(4);

    // Base without a pool (life undefined): no base GEAR join
    const noPoolSetup = makeSetup(150);
    const noPoolPilot: PilotAccount = {
      ...noPoolSetup.pilot,
      baseStates: {
        ...noPoolSetup.pilot.baseStates,
        [noPoolSetup.alliedSectorId]: {
          ...noPoolSetup.pilot.baseStates[noPoolSetup.alliedSectorId],
          faction: 'allied',
          life: undefined,
        },
      },
    };
    const noPoolBattle = createInitialBattleState(
      noPoolPilot,
      noPoolSetup.alliedSectorId,
      makeSeededRng(203),
      8,
      noPoolSetup.admin,
      'event',
      'pirate_inc_3'
    );
    const noPoolAllies = noPoolBattle.units.filter((u) => u.side === 'ally');
    expect(noPoolAllies.filter((u) => Boolean(u.garrisonFrom)).length).toBe(0);
    expect(noPoolAllies.length).toBe(8);
  });

  it('(d) defend with override keeps filling to ceiling; assault with override keeps no base forces', () => {
    const { pilot, admin, alliedSectorId, hostileSectorId } = makeSetup(150);
    const prepared: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedSectorId]: {
          ...pilot.baseStates[alliedSectorId],
          faction: 'allied',
          underAttack: true,
          life: makeLife({
            localSquad: { ready: 20, damagedUntil: [], restUntil: [] },
            garrison: { ready: 25, damagedUntil: [], restUntil: [] },
            support: { ready: 20, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
        },
        [hostileSectorId]: {
          ...pilot.baseStates[hostileSectorId],
          faction: 'hostile',
          life: makeLife({
            localSquad: { ready: 12, damagedUntil: [], restUntil: [] },
            garrison: { ready: 12, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const defendBattle = createInitialBattleState(
      prepared,
      alliedSectorId,
      makeSeededRng(303),
      8,
      admin,
      'defend'
    );
    const defendAllies = defendBattle.units.filter((u) => u.side === 'ally');
    const defendEnemies = defendBattle.units.filter((u) => u.side === 'enemy');
    expect(defendAllies.length).toBe(50);
    expect(defendAllies.filter((u) => Boolean(u.garrisonFrom)).length).toBe(46);
    expect(defendEnemies.length).toBe(8);

    const defendView = getForceCommitView(
      prepared,
      alliedSectorId,
      'defend',
      admin,
      null,
      8
    );
    expect(defendView.ally.totalInBattle).toBe(50);
    expect(defendView.ally.battleCeiling).toBe(50);
    expect(defendView.enemy.totalInBattle).toBe(8);

    // Assault with override: no base forces on either side (real battle & preview)
    const assaultBattle = createInitialBattleState(
      prepared,
      hostileSectorId,
      makeSeededRng(304),
      8,
      admin,
      'assault'
    );
    const assaultAllies = assaultBattle.units.filter((u) => u.side === 'ally');
    const assaultEnemies = assaultBattle.units.filter((u) => u.side === 'enemy');
    expect(assaultAllies.filter((u) => Boolean(u.garrisonFrom)).length).toBe(0);
    expect(assaultEnemies.filter((u) => Boolean(u.garrisonFrom)).length).toBe(0);
    expect(assaultAllies.length).toBe(8);
    expect(assaultEnemies.length).toBe(8);

    const assaultView = getForceCommitView(
      prepared,
      hostileSectorId,
      'assault',
      admin,
      null,
      8
    );
    expect(assaultView.ally.hasCommittingBase).toBe(false);
    expect(assaultView.ally.rows).toHaveLength(0);
    expect(assaultView.enemy.hasCommittingBase).toBe(false);
    expect(assaultView.enemy.rows).toHaveLength(0);
  });

  it('(e) admin layer label shows "VSS" for ally rows and enemy faction name for enemy rows', () => {
    const view: ForceCommitView = {
      switchOn: true,
      sectorId: 'aegis_relay',
      kind: 'defend',
      battleCeiling: 50,
      ally: {
        hasCommittingBase: true,
        nonBaseCount: 4,
        rows: [
          {
            sectorId: 'aegis_relay',
            group: 'patrol',
            count: 8,
            layer: 'admin',
          },
        ],
        totalRequested: 10,
        totalInBattle: 12,
        stayedHome: 2,
        battleCeiling: 12,
        stayedHomeTextVi: '2 GEAR ở nhà (đủ 12)',
        stayedHomeTextEn: '2 GEAR at home (at cap 12)',
        effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      },
      enemy: {
        hasCommittingBase: true,
        nonBaseCount: 0,
        rows: [
          {
            sectorId: 'iron_citadel',
            group: 'garrison',
            count: 10,
            layer: 'admin',
          },
        ],
        totalRequested: 10,
        totalInBattle: 10,
        stayedHome: 0,
        battleCeiling: 50,
        stayedHomeTextVi: '',
        stayedHomeTextEn: '',
        effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      },
      effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      effectiveManagerAuto: {
        enabled: true,
        besiegedAvgPct: 70,
        shiftPoints: 20,
      },
    };

    act(() => {
      root.render(
        createElement(ForceCommitPanel, {
          view,
          intelLevel: 2,
          enemyFactionName: 'Đế quốc Umbra',
        })
      );
    });

    const allyCol = container.querySelector('[data-testid="force-commit-ally-col"]')!;
    const enemyCol = container.querySelector('[data-testid="force-commit-enemy-col"]')!;

    expect(allyCol.textContent).toContain('8 (VSS)');
    expect(allyCol.textContent).not.toContain('(Admin)');
    expect(allyCol.textContent).toContain('2 GEAR ở nhà (đủ 12)');

    expect(enemyCol.textContent).toContain('10 (Đế quốc Umbra)');
    expect(enemyCol.textContent).not.toContain('(Admin)');
  });
});
