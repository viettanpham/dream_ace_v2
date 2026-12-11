import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
} from '../../types/game';
import { getSectorBaseTypeRow } from '../baseTypes';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { createInitialBattleState } from '../combat';
import {
  applyForceCommitRowBudget,
  computePatrolSquadSize,
  computePatrolSquadSizeFromStats,
  DEFAULT_FORCE_COMMIT_CONFIG,
  FORCE_COMMIT_ROWS,
  getForceCommitView,
  planBattleForceCommit,
  reserveBaseGear,
  sumForceCommitRow,
  tickForceCommitManagerAutoForDay,
} from '../forceCommit';
import { neighbours } from '../frontline';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { createDefaultPilotAccount } from '../stats';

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
    tier: 1,
    pop: 10000,
    supply: 100,
    score: 25,
    traits: [],
    fund: 5000,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    localSquad: { ready: 0, damagedUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function makeFreshPilotAndAdmin(): {
  pilot: PilotAccount;
  admin: AdminConfig;
} {
  const admin = createDefaultAdminConfig();
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.life = true;
  lifeCfg.switches.garrison = true;
  lifeCfg.switches.chiVien = false;
  admin.baseLife = lifeCfg;
  admin.maxUnitsPerSide = 50;

  let pilot = createDefaultPilotAccount('Commander', 'striker');
  pilot = initBaseLife(pilot, lifeCfg, undefined, 'br10-seed', 1);
  // Keep only player in squadFormation (0 wingmen) for crisp math
  pilot = {
    ...pilot,
    squadFormation: (pilot.squadFormation ?? []).filter((u) => u.isPlayer),
    hiredWingman: null,
  };
  return { pilot, admin };
}

describe('TASK BR-10 — Force Commit', () => {
  it('(a) defend commits 100/80/70/10% rounded up (6+4+3+1) and patrol formula matches level/MK/typeMult', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const target =
      getMapNodes().find(
        (n) =>
          pilot.baseStates[n.id]?.faction === 'allied' &&
          n.baseType !== 'capital'
      ) ?? getMapNodes()[0];

    const prepared: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [target.id]: {
          ...pilot.baseStates[target.id],
          faction: 'allied',
          underAttack: true,
          life: makeLife({
            localSquad: { ready: 6, damagedUntil: [] },
            garrison: { ready: 5, damagedUntil: [] },
            support: { ready: 4, damagedUntil: [] },
            patrolSquad: { ready: 2, damagedUntil: [] },
          }),
        },
      },
    };

    const plan = planBattleForceCommit({
      pilot: prepared,
      sectorId: target.id,
      kind: 'defend',
      allyNonBaseCount: 1,
      adminConfig: admin,
      rng: makeSeededRng(101),
    });

    expect(plan.ally.hasCommittingBase).toBe(true);
    const byGroup = Object.fromEntries(
      plan.ally.rows.map((r) => [r.group, r.count])
    );
    expect(byGroup).toEqual({
      local: 6, // ceil(100% * 6)
      garrison: 4, // ceil(80% * 5)
      orbital: 3, // ceil(70% * 4)
      patrol: 1, // ceil(10% * 2)
    });
    expect(plan.ally.totalCommitted).toBe(14);

    const battle = createInitialBattleState(
      prepared,
      target.id,
      makeSeededRng(101),
      null,
      admin,
      'defend'
    );
    const taggedAllies = battle.units.filter(
      (u) => u.side === 'ally' && u.garrisonFrom === target.id
    );
    expect(taggedAllies.length).toBe(14);
    expect(taggedAllies.filter((u) => u.forceGroup === 'local').length).toBe(6);
    expect(taggedAllies.filter((u) => u.forceGroup === 'garrison').length).toBe(4);
    expect(taggedAllies.filter((u) => u.forceGroup === 'orbital').length).toBe(3);
    expect(taggedAllies.filter((u) => u.forceGroup === 'patrol').length).toBe(1);

    // Patrol size formula: level 10, MK 2, typeMult 1 -> (4 + 2*2 + 6*2) = 20; fortress typeMult 2 -> 40
    const outpostRow = getSectorBaseTypeRow({ baseType: 'outpost' });
    const fortressRow = getSectorBaseTypeRow({ baseType: 'fortress' });
    expect(outpostRow.patrolTypeMult).toBe(1);
    expect(fortressRow.patrolTypeMult).toBe(2);
    expect(computePatrolSquadSizeFromStats(10, 2, outpostRow.patrolTypeMult)).toBe(20);
    expect(computePatrolSquadSizeFromStats(10, 2, fortressRow.patrolTypeMult)).toBe(40);
    // Also verify building-backed computePatrolSquadSize (level 20, MK 2 -> (4 + 2*4 + 6*2)=24 / fortress=48)
    const lv20Mk2Life = makeLife({
      buildings: [
        { id: 'mo_rong', level: 2, doneDay: null },
        { id: 'khu_dan_cu', level: 18, doneDay: null },
      ],
    });
    expect(computePatrolSquadSize({ baseType: 'outpost' }, lv20Mk2Life)).toBe(24);
    expect(computePatrolSquadSize({ baseType: 'fortress' }, lv20Mk2Life)).toBe(48);
  });

  it('(b) assault: two adjacent allied bases commit assault, target enemy base commits defend', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const target = getMapNodes().find(
      (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
    )!;
    const adj = neighbours(target.id);
    const allyA = adj[0];
    const allyB = adj[1];

    const nextBaseStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(pilot.baseStates)) {
      nextBaseStates[id] = {
        ...bs,
        faction: 'neutral',
        life: undefined,
      };
    }
    nextBaseStates[target.id] = {
      ...pilot.baseStates[target.id],
      faction: 'hostile',
      life: makeLife({
        localSquad: { ready: 4, damagedUntil: [] }, // defend 100% -> 4
        garrison: { ready: 5, damagedUntil: [] }, // defend 80% -> 4
        support: { ready: 0, damagedUntil: [] },
        patrolSquad: { ready: 0, damagedUntil: [] },
      }),
    };
    nextBaseStates[allyA] = {
      ...pilot.baseStates[allyA],
      faction: 'allied',
      life: makeLife({
        localSquad: { ready: 4, damagedUntil: [] }, // assault 30% -> ceil(1.2) = 2
        garrison: { ready: 4, damagedUntil: [] }, // assault 50% -> 2
        support: { ready: 0, damagedUntil: [] },
        patrolSquad: { ready: 0, damagedUntil: [] },
      }),
    };
    nextBaseStates[allyB] = {
      ...pilot.baseStates[allyB],
      faction: 'allied',
      life: makeLife({
        localSquad: { ready: 0, damagedUntil: [] },
        garrison: { ready: 0, damagedUntil: [] },
        support: { ready: 3, damagedUntil: [] }, // assault 50% -> ceil(1.5) = 2
        patrolSquad: { ready: 5, damagedUntil: [] }, // assault 20% -> 1
      }),
    };

    const prepared: PilotAccount = { ...pilot, baseStates: nextBaseStates };
    const battle = createInitialBattleState(
      prepared,
      target.id,
      makeSeededRng(202),
      null,
      admin,
      'assault'
    );

    const allyFromA = battle.units.filter(
      (u) => u.side === 'ally' && u.garrisonFrom === allyA
    );
    const allyFromB = battle.units.filter(
      (u) => u.side === 'ally' && u.garrisonFrom === allyB
    );
    const enemyFromTarget = battle.units.filter(
      (u) => u.side === 'enemy' && u.garrisonFrom === target.id
    );

    expect(allyFromA.length).toBe(4);
    expect(allyFromB.length).toBe(3);
    expect(enemyFromTarget.length).toBe(8);
    expect(battle.lifeInfo?.forceRows?.ally.some((r) => r.sectorId === allyA)).toBe(true);
    expect(battle.lifeInfo?.forceRows?.ally.some((r) => r.sectorId === allyB)).toBe(true);
    expect(
      battle.lifeInfo?.forceRows?.enemy.every((r) => r.sectorId === target.id)
    ).toBe(true);
  });

  it('(c) rowBudget 200 rescales every row to 200; commander layer survives auto; besieged base shifts 20; base managerAuto disabled skips shift', () => {
    const rescaled = applyForceCommitRowBudget(DEFAULT_FORCE_COMMIT_CONFIG, 200);
    expect(rescaled.rowBudget).toBe(200);
    for (const rowId of FORCE_COMMIT_ROWS) {
      expect(sumForceCommitRow(rescaled.rows[rowId])).toBe(200);
    }

    const { pilot, admin } = makeFreshPilotAndAdmin();
    const nodes = getMapNodes().filter((n) => n.baseType !== 'capital');
    const baseAuto = nodes[0];
    const baseCmd = nodes[1];
    const baseAutoOff = nodes[2];

    const cmdCustomRows = {
      local: { defend: 55, assault: 55, patrol: 35, pirate: 35 },
    };

    const nextBaseStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(pilot.baseStates)) {
      nextBaseStates[id] = {
        ...bs,
        underAttack: false,
        siegeHp: 99999,
        siegeShield: 99999,
      };
    }

    // Besiege all 3 bases (underAttack + low HP/shield -> avgPct < 70%)
    for (const n of [baseAuto, baseCmd, baseAutoOff]) {
      nextBaseStates[n.id] = {
        ...nextBaseStates[n.id],
        faction: 'allied',
        underAttack: true,
        siegeHp: 100,
        siegeShield: 0,
        life: makeLife(),
      };
    }
    nextBaseStates[baseCmd.id] = {
      ...nextBaseStates[baseCmd.id],
      forceCommit: {
        rows: cmdCustomRows,
        setBy: 'commander',
      },
    };
    nextBaseStates[baseAutoOff.id] = {
      ...nextBaseStates[baseAutoOff.id],
      forceCommit: {
        managerAuto: { enabled: false },
      },
    };

    const prepared: PilotAccount = { ...pilot, baseStates: nextBaseStates };
    const tick1 = tickForceCommitManagerAutoForDay(prepared, 5, {
      forceCommitCfg: admin.forceCommit,
      baseSiegeCfg: admin.baseSiege,
      baseLifeCfg: admin.baseLife,
      baseTypesCfg: admin.baseTypes,
    });

    // Besieged auto base shifts 20 points from assault -> defend in every row
    const shifted = tick1.pilot.baseStates[baseAuto.id].forceCommit;
    expect(shifted?.setBy).toBe('manager');
    expect(shifted?.managerShiftActive).toBe(true);
    expect(shifted?.rows?.local?.defend).toBe(120); // 100 + 20
    expect(shifted?.rows?.local?.assault).toBe(10); // 30 - 20
    expect(shifted?.rows?.garrison?.defend).toBe(100); // 80 + 20
    expect(shifted?.rows?.garrison?.assault).toBe(30); // 50 - 20
    expect(shifted?.rows?.patrol?.defend).toBe(30); // 10 + 20
    expect(shifted?.rows?.patrol?.assault).toBe(0); // 20 - 20 clamped at 0
    expect(
      tick1.news.filter(
        (n) =>
          n.sectorId === baseAuto.id &&
          n.kind === 'managers' &&
          n.params?.type === 'force_commit_defend'
      ).length
    ).toBe(1);

    // Commander-set base survives manager auto untouched
    expect(tick1.pilot.baseStates[baseCmd.id].forceCommit?.setBy).toBe('commander');
    expect(tick1.pilot.baseStates[baseCmd.id].forceCommit?.rows).toEqual(cmdCustomRows);

    // Base with managerAuto { enabled: false } does not shift
    expect(tick1.pilot.baseStates[baseAutoOff.id].forceCommit?.managerShiftActive).toBeFalsy();
    expect(tick1.pilot.baseStates[baseAutoOff.id].forceCommit?.rows).toBeUndefined();
  });

  it('(d) 60 committed on one side -> 50 in battle, 10 stay ready at home, fillOrder & base fillOrder override respected', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const target = getMapNodes().find((n) => n.baseType !== 'capital')!;

    // Enemy defending base requests 60: local 20 (100%->20), garrison 25 (80%->20), orbital 20 (70%->14), patrol 60 (10%->6) => 60
    const baseLife60 = makeLife({
      localSquad: { ready: 20, damagedUntil: [] },
      garrison: { ready: 25, damagedUntil: [] },
      support: { ready: 20, damagedUntil: [] },
      patrolSquad: { ready: 60, damagedUntil: [] },
    });

    const nextBaseStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(pilot.baseStates)) {
      nextBaseStates[id] = { ...bs, faction: 'neutral', life: undefined };
    }
    nextBaseStates[target.id] = {
      ...pilot.baseStates[target.id],
      faction: 'hostile',
      life: baseLife60,
    };

    const prepared: PilotAccount = { ...pilot, baseStates: nextBaseStates };
    const defaultView = getForceCommitView(prepared, target.id, 'assault', admin);
    expect(defaultView.enemy.totalRequested).toBe(60);
    expect(defaultView.enemy.totalInBattle).toBe(50);
    expect(defaultView.enemy.stayedHome).toBe(10);
    expect(defaultView.enemy.stayedHomeTextVi).toBe('10 GEAR ở nhà (đủ 50)');

    // Default fillOrder ['local','fleet','garrison','orbital','patrol'] -> local 20, garrison 20, orbital 10, patrol 0
    const defaultBattle = createInitialBattleState(
      prepared,
      target.id,
      makeSeededRng(404),
      null,
      admin,
      'assault'
    );
    const defaultEnemies = defaultBattle.units.filter((u) => u.side === 'enemy');
    expect(defaultEnemies.length).toBe(50);
    expect(defaultEnemies.filter((u) => u.forceGroup === 'local').length).toBe(20);
    expect(defaultEnemies.filter((u) => u.forceGroup === 'garrison').length).toBe(20);
    expect(defaultEnemies.filter((u) => u.forceGroup === 'orbital').length).toBe(10);
    expect(defaultEnemies.filter((u) => u.forceGroup === 'patrol').length).toBe(0);

    // Reserve committed units -> the 10 not committed stay ready at home
    let afterReserve = prepared;
    for (const row of defaultBattle.lifeInfo?.forceRows?.enemy ?? []) {
      if (row.group === 'fleet') continue;
      afterReserve = reserveBaseGear(
        afterReserve,
        row.sectorId,
        row.group,
        row.count,
        'battle-404'
      );
    }
    const afterLife = afterReserve.baseStates[target.id].life!;
    const readyAfter =
      (afterLife.localSquad?.ready ?? 0) +
      afterLife.garrison.ready +
      afterLife.support.ready +
      (afterLife.patrolSquad?.ready ?? 0);
    expect(readyAfter).toBe(20 + 25 + 20 + 60 - 50); // 75 total ready (including the 10 extra requested)
    expect(afterLife.support.ready).toBe(10); // 20 - 10 committed
    expect(afterLife.patrolSquad?.ready).toBe(60); // 60 - 0 committed

    // Base fillOrder override reorders priority: ['patrol','orbital','garrison','local','fleet'] -> patrol 6, orbital 14, garrison 20, local 10
    const overridden: PilotAccount = {
      ...prepared,
      baseStates: {
        ...prepared.baseStates,
        [target.id]: {
          ...prepared.baseStates[target.id],
          forceCommit: {
            fillOrder: ['patrol', 'orbital', 'garrison', 'local', 'fleet'],
          },
        },
      },
    };
    const reorderedBattle = createInitialBattleState(
      overridden,
      target.id,
      makeSeededRng(404),
      null,
      admin,
      'assault'
    );
    const reorderedEnemies = reorderedBattle.units.filter((u) => u.side === 'enemy');
    expect(reorderedEnemies.length).toBe(50);
    expect(reorderedEnemies.filter((u) => u.forceGroup === 'patrol').length).toBe(6);
    expect(reorderedEnemies.filter((u) => u.forceGroup === 'orbital').length).toBe(14);
    expect(reorderedEnemies.filter((u) => u.forceGroup === 'garrison').length).toBe(20);
    expect(reorderedEnemies.filter((u) => u.forceGroup === 'local').length).toBe(10);
  });

  it('(e) neutral base keeps REINF-1, owned base gets no REINF rows; old save loads with local/patrol squads filled once', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const target = getMapNodes().find((n) => n.baseType !== 'capital')!;

    // Force REINF-1 to add +4 units when eligible
    const reinfAdmin: AdminConfig = {
      ...admin,
      reinforcements: {
        enabled: true,
        byBaseType: {
          ...admin.reinforcements!.byBaseType,
          [target.baseType]: { min: 4, max: 4 },
        },
      },
    };

    // 1. Neutral base (no life / no pool) keeps REINF-1
    const neutralPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [target.id]: {
          ...pilot.baseStates[target.id],
          faction: 'neutral',
          life: undefined,
        },
      },
    };
    const neutralBattle = createInitialBattleState(
      neutralPilot,
      target.id,
      makeSeededRng(505),
      null,
      reinfAdmin,
      'assault'
    );
    const hasNeutralReinfLog = neutralBattle.log.some(
      (l) => l.templateKey === 'log.defenderReinforcements'
    );
    expect(hasNeutralReinfLog).toBe(true);

    // 2. Owned hostile base (has life pool) gets NO REINF rows
    const ownedPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [target.id]: {
          ...pilot.baseStates[target.id],
          faction: 'hostile',
          life: makeLife({
            localSquad: { ready: 4, damagedUntil: [] },
            garrison: { ready: 4, damagedUntil: [] },
          }),
        },
      },
    };
    const ownedBattle = createInitialBattleState(
      ownedPilot,
      target.id,
      makeSeededRng(505),
      null,
      reinfAdmin,
      'assault'
    );
    const hasOwnedReinfLog = ownedBattle.log.some(
      (l) => l.templateKey === 'log.defenderReinforcements'
    );
    expect(hasOwnedReinfLog).toBe(false);
    expect(ownedBattle.lifeInfo?.forceRows?.enemy.length).toBeGreaterThan(0);

    // 3. Old save (v16 without localSquad/patrolSquad) loads & fills local/patrol once
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const oldSavePilot: PilotAccount = JSON.parse(JSON.stringify(ownedPilot));
    delete oldSavePilot.baseStates[target.id].life!.localSquad;
    delete oldSavePilot.baseStates[target.id].life!.patrolSquad;

    const migrated1 = migrateSaveData(
      {
        saveVersion: CURRENT_SAVE_VERSION,
        pilot: oldSavePilot,
        adminConfig: admin,
      },
      CURRENT_SAVE_VERSION
    );
    const filledLife = migrated1.pilot.baseStates[target.id].life!;
    expect(filledLife.localSquad).toBeDefined();
    expect(filledLife.patrolSquad).toBeDefined();
    expect(filledLife.localSquad!.ready).toBeGreaterThan(0);
    expect(filledLife.patrolSquad!.ready).toBeGreaterThan(0);

    // Mutate ready count and re-migrate: must NOT overwrite already-filled squads
    const mutatedPilot: PilotAccount = {
      ...migrated1.pilot,
      baseStates: {
        ...migrated1.pilot.baseStates,
        [target.id]: {
          ...migrated1.pilot.baseStates[target.id],
          life: {
            ...filledLife,
            localSquad: { ready: 1, damagedUntil: [] },
            patrolSquad: { ready: 1, damagedUntil: [] },
          },
        },
      },
    };
    const migrated2 = migrateSaveData(
      {
        saveVersion: CURRENT_SAVE_VERSION,
        pilot: mutatedPilot,
        adminConfig: admin,
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated2.pilot.baseStates[target.id].life!.localSquad!.ready).toBe(1);
    expect(migrated2.pilot.baseStates[target.id].life!.patrolSquad!.ready).toBe(1);
  });
});
