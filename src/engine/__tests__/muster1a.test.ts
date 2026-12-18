import { afterEach, describe, expect, it } from 'vitest';
import { getActiveMap, getMapNodes, setActiveMapPack } from '../../data/maps';
import type {
  AdminConfig,
  AssaultSizeRule,
  BaseLifeState,
  BaseType,
  Fleet,
  MusterOrder,
  PilotAccount,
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
  DEFAULT_FORCE_COMMIT_MUSTER_CONFIG,
  distributeMusterTotal,
  getForceCommitView,
  getMusterView,
  planBattleForceCommit,
} from '../forceCommit';
import { neighbours } from '../frontline';
import {
  SPARE_GEAR_BUILDING_ID,
  togglePrestageSpareGear,
} from '../gearRecovery';
import { createDefaultAdminConfig } from '../migration';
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
    lastUpdateDay: 10,
    ...overrides,
  };
}

function makeAllyFleet(
  id: string,
  name: string,
  locationId: string,
  ready: number
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    role: 'assault',
    flagship: 'cruiser',
    locationId,
    status: 'at_base',
    pool: { ready, damagedUntil: [] },
    missionPct: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
    autoOrders: false,
    admiralId: null,
  };
}

interface MusterFixture {
  pilot: PilotAccount;
  admin: AdminConfig;
  targetId: string;
  alphaId: string;
  betaId: string;
  farAlliedId: string;
  fleetId: string;
}

function buildMusterWorld(opts?: {
  targetBaseType?: BaseType;
  assaultRule?: AssaultSizeRule;
  applyToEnemyAttack?: boolean;
  withSpares?: boolean;
}): MusterFixture {
  setActiveMapPack(null);
  const basePack = getActiveMap();
  const targetNode =
    basePack.nodes.find((n) => neighbours(n.id).length >= 2) ??
    basePack.nodes[0];
  const nbs = neighbours(targetNode.id);
  const alphaId = nbs[0];
  const betaId = nbs[1];
  const nbSet = new Set([targetNode.id, ...nbs]);
  const farNode = basePack.nodes.find((n) => !nbSet.has(n.id))!;

  const adjustedNodes = basePack.nodes.map((n) => {
    if (n.id === targetNode.id) {
      return { ...n, baseType: opts?.targetBaseType ?? ('colony' as BaseType) };
    }
    if (n.id === alphaId) {
      return {
        ...n,
        name: 'Alpha Base',
        baseType: opts?.withSpares ? ('shipyard' as BaseType) : n.baseType,
      };
    }
    if (n.id === betaId) {
      return { ...n, name: 'Beta Base' };
    }
    return n;
  });
  setActiveMapPack({ ...basePack, nodes: adjustedNodes });

  const admin = createDefaultAdminConfig();
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.life = true;
  lifeCfg.switches.garrison = true;
  lifeCfg.switches.chiVien = false;
  lifeCfg.switches.security = false;
  admin.baseLife = lifeCfg;
  admin.maxUnitsPerSide = 50;
  admin.battleSizeOverride = null;
  const fc = cloneForceCommitConfig(DEFAULT_FORCE_COMMIT_CONFIG);
  fc.switchOn = true;
  fc.muster = {
    ...DEFAULT_FORCE_COMMIT_MUSTER_CONFIG,
    bigBaseTypes: [...DEFAULT_FORCE_COMMIT_MUSTER_CONFIG.bigBaseTypes],
    assaultRule: opts?.assaultRule ?? 'C',
    applyToEnemyAttack: opts?.applyToEnemyAttack ?? true,
  };
  admin.forceCommit = fc;
  admin.fleets = {
    ...admin.fleets!,
    switchOn: true,
  };
  admin.gearRecovery = {
    switchOn: true,
    repairDays: 10,
    pilotRestDays: 5,
    spareStatPct: 85,
  };
  admin.prestage = {
    ...admin.prestage!,
    enabled: true,
  };

  let pilot = createDefaultPilotAccount('Commander', 'striker');
  pilot = initBaseLife(pilot, lifeCfg, undefined, 'muster1a-seed', 10);
  pilot = {
    ...pilot,
    worldClock: { ...pilot.worldClock, worldDay: 10 },
    squadFormation: [
      {
        id: 'player',
        name: 'Commander',
        callsign: 'CMD',
        isPlayer: true,
        classId: 'striker',
        row: 'front',
        formationCol: 0,
      },
      {
        id: 'w1',
        name: 'Wing 1',
        callsign: 'W1',
        isPlayer: false,
        classId: 'striker',
        row: 'front',
        formationCol: 1,
      },
      {
        id: 'w2',
        name: 'Wing 2',
        callsign: 'W2',
        isPlayer: false,
        classId: 'striker',
        row: 'middle',
        formationCol: 0,
      },
      {
        id: 'w3',
        name: 'Wing 3',
        callsign: 'W3',
        isPlayer: false,
        classId: 'striker',
        row: 'back',
        formationCol: 0,
      },
    ],
    hiredWingman: null,
  };

  // Set all bases neutral except Target (hostile), Alpha/Beta/Far (allied)
  const nextStates = { ...pilot.baseStates };
  for (const n of getMapNodes()) {
    nextStates[n.id] = {
      ...nextStates[n.id],
      faction: 'neutral',
      life: makeLife(),
    };
  }
  // Target hostile colony: defender plan gives 12 (local 12 @ 100% defend = 12)
  nextStates[targetNode.id] = {
    ...nextStates[targetNode.id],
    faction: 'hostile',
    life: makeLife({
      localSquad: { ready: 12, damagedUntil: [] },
    }),
  };
  // Neighbour Alpha: local 20, garrison 30, orbital 10, patrol 8 (+ optional spares)
  nextStates[alphaId] = {
    ...nextStates[alphaId],
    faction: 'allied',
    life: makeLife({
      localSquad: opts?.withSpares
        ? {
            ready: 5,
            damagedUntil: [20, 20, 20],
            restUntil: [5, 5, 5],
          }
        : { ready: 20, damagedUntil: [] },
      garrison: opts?.withSpares
        ? {
            ready: 6,
            damagedUntil: [20, 20],
            restUntil: [5, 5],
          }
        : { ready: 30, damagedUntil: [] },
      support: { ready: 10, damagedUntil: [] },
      patrolSquad: { ready: 8, damagedUntil: [] },
      buildings: opts?.withSpares
        ? [{ id: SPARE_GEAR_BUILDING_ID, level: 3, doneDay: null }]
        : [],
    }),
  };
  // Neighbour Beta: local 10, garrison 20
  nextStates[betaId] = {
    ...nextStates[betaId],
    faction: 'allied',
    life: makeLife({
      localSquad: { ready: 10, damagedUntil: [] },
      garrison: { ready: 20, damagedUntil: [] },
    }),
  };
  // Far non-adjacent allied base
  nextStates[farNode.id] = {
    ...nextStates[farNode.id],
    faction: 'allied',
    life: makeLife({
      localSquad: { ready: 25, damagedUntil: [] },
      garrison: { ready: 25, damagedUntil: [] },
    }),
  };

  const fleetId = 'fleet_alpha_1';
  pilot = {
    ...pilot,
    baseStates: nextStates,
    fleets: {
      ally: [makeAllyFleet(fleetId, 'Hạm đội Alpha', alphaId, 40)],
      enemy: [],
      reserve: {
        ally: 0,
        enemy: 0,
      },
    },
  };

  return {
    pilot,
    admin,
    targetId: targetNode.id,
    alphaId,
    betaId,
    farAlliedId: farNode.id,
    fleetId,
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('TASK MUSTER-1a — Assault muster & size rules A/B/C', () => {
  it('(a) assault size rule A=50, B=18, C=18 on colony (defender 12, nonBase 4); fortress with C=50', () => {
    const runRule = (targetBaseType: BaseType, rule: AssaultSizeRule) => {
      const fx = buildMusterWorld({ targetBaseType, assaultRule: rule });
      const plan = planBattleForceCommit({
        pilot: fx.pilot,
        sectorId: fx.targetId,
        kind: 'assault',
        allyNonBaseCount: 4,
        enemyNonBaseCount: 0,
        adminConfig: fx.admin,
        rng: makeSeededRng(101),
      });
      const view = getForceCommitView(
        fx.pilot,
        fx.targetId,
        'assault',
        fx.admin
      );
      return {
        enemyTotal: plan.enemy.totalCommitted,
        allyTotal: 4 + plan.ally.totalCommitted,
        viewAllyTotal: view.ally.totalInBattle,
        viewEnemyTotal: view.enemy.totalInBattle,
      };
    };

    const rA = runRule('colony', 'A');
    expect(rA.enemyTotal).toBe(12);
    expect(rA.allyTotal).toBe(50);
    expect(rA.viewAllyTotal).toBe(50);
    expect(rA.viewEnemyTotal).toBe(12);

    const rB = runRule('colony', 'B');
    expect(rB.enemyTotal).toBe(12);
    expect(rB.allyTotal).toBe(18);
    expect(rB.viewAllyTotal).toBe(18);

    const rCColony = runRule('colony', 'C');
    expect(rCColony.enemyTotal).toBe(12);
    expect(rCColony.allyTotal).toBe(18);
    expect(rCColony.viewAllyTotal).toBe(18);

    const rCFortress = runRule('fortress', 'C');
    expect(rCFortress.enemyTotal).toBe(12);
    expect(rCFortress.allyTotal).toBe(50);
    expect(rCFortress.viewAllyTotal).toBe(50);
  });

  it('(b) defend with applyToEnemyAttack: our side 10 -> enemy attackers 15 under B/C, up to 50 under A', () => {
    const runDefend = (rule: AssaultSizeRule) => {
      const fx = buildMusterWorld({
        targetBaseType: 'colony',
        assaultRule: rule,
        applyToEnemyAttack: true,
      });
      // Flip target to allied defender (nonBase 4 + local 6 = 10), Alpha & Beta to hostile attackers
      const states = { ...fx.pilot.baseStates };
      states[fx.targetId] = {
        ...states[fx.targetId],
        faction: 'allied',
        underAttack: true,
        life: makeLife({
          localSquad: { ready: 6, damagedUntil: [] },
        }),
      };
      states[fx.alphaId] = {
        ...states[fx.alphaId],
        faction: 'hostile',
        life: makeLife({
          localSquad: { ready: 40, damagedUntil: [] },
          garrison: { ready: 80, damagedUntil: [] },
        }),
      };
      states[fx.betaId] = {
        ...states[fx.betaId],
        faction: 'hostile',
        life: makeLife({
          localSquad: { ready: 40, damagedUntil: [] },
          garrison: { ready: 80, damagedUntil: [] },
        }),
      };
      const pilot: PilotAccount = {
        ...fx.pilot,
        baseStates: states,
        fleets: {
          ally: [],
          enemy: [],
          reserve: {
            ally: 0,
            enemy: 0,
          },
        },
      };
      const plan = planBattleForceCommit({
        pilot,
        sectorId: fx.targetId,
        kind: 'defend',
        allyNonBaseCount: 4,
        enemyNonBaseCount: 0,
        adminConfig: fx.admin,
        rng: makeSeededRng(202),
      });
      return {
        allyTotal: 4 + plan.ally.totalCommitted,
        enemyTotal: plan.enemy.totalCommitted,
      };
    };

    const resB = runDefend('B');
    expect(resB.allyTotal).toBe(10);
    expect(resB.enemyTotal).toBe(15);

    const resC = runDefend('C');
    expect(resC.allyTotal).toBe(10);
    expect(resC.enemyTotal).toBe(15);

    const resA = runDefend('A');
    expect(resA.allyTotal).toBe(10);
    expect(resA.enemyTotal).toBe(50);
  });

  it('(c) muster order keeps counts, sets layer commander, ignores non-adjacent base, clamps over-ready, cuts over-ceiling from end, bypasses rule cap', () => {
    const fx = buildMusterWorld({
      targetBaseType: 'colony',
      assaultRule: 'C',
    });
    // Rule C cap would be 18, but muster order ignores rule cap (only battleCeiling 50 & ready limit it)
    const musterOrder: MusterOrder = {
      targetSectorId: fx.targetId,
      rows: [
        // Out of fill order on purpose to verify cut happens from end of effective fill order
        { sectorId: fx.alphaId, group: 'patrol', count: 5 },
        { sectorId: fx.farAlliedId, group: 'local', count: 10 }, // non-adjacent -> ignored
        { sectorId: fx.alphaId, group: 'local', count: 15 },
        {
          sectorId: fx.alphaId,
          group: 'fleet',
          fleetId: fx.fleetId,
          count: 10,
        },
        { sectorId: fx.betaId, group: 'garrison', count: 30 }, // ready 20 -> clamped to 20
      ],
    };

    const plan = planBattleForceCommit({
      pilot: fx.pilot,
      sectorId: fx.targetId,
      kind: 'assault',
      allyNonBaseCount: 4,
      enemyNonBaseCount: 0,
      adminConfig: fx.admin,
      rng: makeSeededRng(303),
      musterOrder,
    });

    // After ignoring farAllied and clamping Beta garrison 30->20:
    // fill order: local(15) + fleet(10) + garrison(20) + patrol(5) = 50 requested
    // battleCeiling 50 - allyNonBase 4 = 46 slots -> patrol cut from 5 to 1!
    expect(plan.ally.totalCommitted).toBe(46);
    expect(4 + plan.ally.totalCommitted).toBe(50);
    expect(plan.enemy.totalCommitted).toBe(12);
    expect(plan.ally.rows.every((r) => r.layer === 'commander')).toBe(true);
    expect(
      plan.ally.rows.some((r) => r.sectorId === fx.farAlliedId)
    ).toBe(false);

    const byKey = new Map(
      plan.ally.rows.map((r) => [
        r.group === 'fleet'
          ? `${r.sectorId}::fleet::${r.fleetId}`
          : `${r.sectorId}::${r.group}`,
        r.count,
      ])
    );
    expect(byKey.get(`${fx.alphaId}::local`)).toBe(15);
    expect(byKey.get(`${fx.alphaId}::fleet::${fx.fleetId}`)).toBe(10);
    expect(byKey.get(`${fx.betaId}::garrison`)).toBe(20);
    expect(byKey.get(`${fx.alphaId}::patrol`)).toBe(1);
  });

  it('(d) distributeMusterTotal: defaultTotal -> defaultCount, raising fills past suggested in fill order, lowering cuts from end, unticked = 0', () => {
    const fx = buildMusterWorld({
      targetBaseType: 'colony',
      assaultRule: 'C',
    });
    const view = getMusterView(fx.pilot, fx.targetId, fx.admin);
    expect(view.ok).toBe(true);
    expect(view.defaultTotal).toBe(18);
    expect(view.ruleCap).toBe(18);
    expect(view.maxTotal).toBe(50);

    const allKeys = view.rows.map((r) => r.key);
    const atDefault = distributeMusterTotal(
      view.rows,
      view.defaultTotal,
      view.allyNonBase,
      allKeys
    );
    for (const row of view.rows) {
      expect(atDefault[row.key]).toBe(row.defaultCount);
    }

    // Lowering total below defaultTotal (e.g. 12 -> need 8) removes from the end of fill order
    const sortedByFill = [...view.rows].sort((a, b) => a.fillRank - b.fillRank);
    const lowered = distributeMusterTotal(
      view.rows,
      12,
      view.allyNonBase,
      allKeys
    );
    const loweredSum = Object.values(lowered).reduce((s, n) => s + n, 0);
    expect(loweredSum).toBe(8);
    // First row (Alpha local, suggested 6) stays 6; second row (Beta local, suggested 3) trimmed to 2; rest 0
    expect(lowered[sortedByFill[0].key]).toBe(sortedByFill[0].suggested);
    expect(lowered[sortedByFill[1].key]).toBe(8 - sortedByFill[0].suggested);
    for (let i = 2; i < sortedByFill.length; i++) {
      expect(lowered[sortedByFill[i].key]).toBe(0);
    }

    // Raising past sum(suggested) fills past suggested in fillRank order
    // Use just 2 ticked rows: Alpha local (ready 20, suggested 6) and Beta local (ready 10, suggested 3)
    const twoRows = sortedByFill.slice(0, 2);
    const twoKeys = twoRows.map((r) => r.key);
    // need = 15 (total 19 - allyNonBase 4): Pass 1 gives 6 + 3 = 9, Pass 2 gives +6 to fillRank 0 -> 12, 3
    const raised = distributeMusterTotal(
      view.rows,
      19,
      view.allyNonBase,
      twoKeys
    );
    expect(raised[twoRows[0].key]).toBe(12);
    expect(raised[twoRows[1].key]).toBe(3);
    // All unticked rows must be 0
    for (let i = 2; i < sortedByFill.length; i++) {
      expect(raised[sortedByFill[i].key]).toBe(0);
    }
  });

  it('(e) getMusterView.defaultTotal equals createInitialBattleState ally count without muster; spares OFF trims muster rows', () => {
    const fx = buildMusterWorld({
      targetBaseType: 'colony',
      assaultRule: 'C',
    });
    const view = getMusterView(fx.pilot, fx.targetId, fx.admin);
    expect(view.ok).toBe(true);

    const battle = createInitialBattleState(
      fx.pilot,
      fx.targetId,
      makeSeededRng(505),
      null,
      fx.admin,
      'assault'
    );
    const allyCount = battle.units.filter((u) => u.side === 'ally').length;
    expect(allyCount).toBe(view.defaultTotal);

    // Spares OFF trims muster rows to normal ready
    const spareFx = buildMusterWorld({
      targetBaseType: 'colony',
      assaultRule: 'C',
      withSpares: true,
    });
    const spareView = getMusterView(
      spareFx.pilot,
      spareFx.targetId,
      spareFx.admin
    );
    const alphaLocalRow = spareView.rows.find(
      (r) => r.sectorId === spareFx.alphaId && r.group === 'local'
    )!;
    const alphaGarrisonRow = spareView.rows.find(
      (r) => r.sectorId === spareFx.alphaId && r.group === 'garrison'
    )!;
    expect(alphaLocalRow.ready).toBe(5);
    expect(alphaLocalRow.spareReady).toBe(3);
    expect(alphaGarrisonRow.ready).toBe(6);
    expect(alphaGarrisonRow.spareReady).toBe(2);

    const musterOrder: MusterOrder = {
      targetSectorId: spareFx.targetId,
      rows: [
        { sectorId: spareFx.alphaId, group: 'local', count: 8 },
        { sectorId: spareFx.alphaId, group: 'garrison', count: 8 },
      ],
    };

    const battleWithSpares = createInitialBattleState(
      spareFx.pilot,
      spareFx.targetId,
      makeSeededRng(606),
      null,
      spareFx.admin,
      'assault',
      null,
      undefined,
      undefined,
      true,
      null,
      musterOrder
    );
    expect(
      battleWithSpares.units.filter((u) => u.side === 'ally').length
    ).toBe(4 + 16);
    expect(
      battleWithSpares.units.filter((u) => u.side === 'ally' && u.spare).length
    ).toBe(5);

    const trimmed = togglePrestageSpareGear(battleWithSpares, false);
    expect(trimmed.units.filter((u) => u.side === 'ally').length).toBe(4 + 11);
    expect(
      trimmed.units.filter((u) => u.side === 'ally' && u.spare).length
    ).toBe(0);
    const trimmedRows = trimmed.lifeInfo?.forceRows?.ally ?? [];
    expect(trimmedRows.find((r) => r.group === 'local')?.count).toBe(5);
    expect(trimmedRows.find((r) => r.group === 'garrison')?.count).toBe(6);
    expect(trimmedRows.every((r) => r.layer === 'commander')).toBe(true);
  });
});
