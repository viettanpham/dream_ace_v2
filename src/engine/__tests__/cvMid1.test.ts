import { beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseRuntimeState,
  PendingChiVienEntry,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { sanitizeReinforcementsConfig } from '../battleSize';
import {
  applyPostBattleGarrisonConsequences,
  rollChiVienForBattle,
} from '../chiVien';
import {
  applyChiVienArrivals,
  createInitialBattleState,
} from '../combat';
import { sortTurnOrder } from '../combatTurnOrder';
import { reserveBaseGear } from '../forceCommit';
import { neighbours } from '../frontline';
import { useGameStore } from '../../store/useGameStore';

function makeLifeCfg(
  overrides?: Partial<BaseLifeConfig['chiVien']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches = { ...cfg.switches, life: true, chiVien: true };
  if (overrides) {
    cfg.chiVien = { ...cfg.chiVien, ...overrides };
  }
  return cfg;
}

function makeAdmin(baseLife: BaseLifeConfig): AdminConfig {
  const base = useGameStore.getState().adminConfig;
  return {
    ...base,
    battleSizeOverride: null,
    reinforcements: {
      ...sanitizeReinforcementsConfig(base.reinforcements),
      enabled: false,
    },
    forceCommit: {
      ...base.forceCommit!,
      switchOn: false,
    },
    baseLife,
  };
}

describe('CV-MID-a: Mid-battle chi viện & enemy chi viện mirror', () => {
  beforeEach(() => {
    useGameStore.getState().startCampaign('Commander', 'striker');
  });

  it('1. late roll gives arriveRound in [lateMinRound, lateMaxRound]', () => {
    const cfg = makeLifeCfg({
      baseChancePct: 0, // force miss at start
      relayBonusPct: 0,
      lateChancePct: 100,
      lateMinRound: 2,
      lateMaxRound: 5,
    });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'cvmid-1',
      0
    );
    const target =
      getMapNodes().find(
        (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
      ) ?? getMapNodes()[0];
    const adj = neighbours(target.id);

    const nextStates: Record<string, BaseRuntimeState> = {
      ...basePilot.baseStates,
    };
    for (const [id, bs] of Object.entries(nextStates)) {
      nextStates[id] = {
        ...bs,
        underAttack: false,
        life: bs.life
          ? { ...bs.life, score: 25, garrison: { ready: 0, damagedUntil: [] } }
          : undefined,
      };
    }
    nextStates[target.id] = {
      ...nextStates[target.id],
      faction: 'allied',
      underAttack: true,
    };
    for (const sid of [adj[0], adj[1]]) {
      nextStates[sid] = {
        ...nextStates[sid],
        faction: 'allied',
        underAttack: false,
        life: {
          ...nextStates[sid].life!,
          tier: 3,
          score: 25,
          garrison: { ready: 8, damagedUntil: [] },
        },
      };
    }
    const preparedPilot = { ...basePilot, baseStates: nextStates };

    // Deterministic rolls covering bounds: start fails (baseChance=0), late succeeds (0.1 < 100),
    // round rolls 0.0 -> round 2 and 0.99 -> round 5.
    const seq = [0.1, 0.0, 0.1, 0.99];
    let idx = 0;
    const rolled = rollChiVienForBattle(
      preparedPilot,
      target.id,
      cfg,
      () => seq[idx++] ?? 0.5
    );

    expect(rolled.arrivedBySender).toHaveLength(0);
    expect(rolled.lateBySender).toHaveLength(2);
    for (const late of rolled.lateBySender) {
      expect(late.arriveRound).toBeGreaterThanOrEqual(2);
      expect(late.arriveRound).toBeLessThanOrEqual(5);
    }
    expect(rolled.lateBySender.map((l) => l.arriveRound).sort()).toEqual([2, 5]);
    expect(
      rolled.entries.every(
        (e) =>
          e.arrived === false &&
          e.side === 'ally' &&
          typeof e.arriveRound === 'number' &&
          e.arriveRound >= 2 &&
          e.arriveRound <= 5
      )
    ).toBe(true);
  });

  it('2. arrival at the round wrap adds units that act in that round, keeps existing rows, logs & sets banner', () => {
    const cfg = makeLifeCfg({ lateChancePct: 0, enemyChiVien: false });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'cvmid-2',
      0
    );
    const target = getMapNodes().find((n) => neighbours(n.id).length >= 1)!;
    const senderId = neighbours(target.id)[0];
    const admin = makeAdmin(cfg);

    const battle = createInitialBattleState(
      basePilot,
      target.id,
      () => 0.5,
      null,
      admin,
      'defend'
    );
    const existingRowsBefore = new Map(
      battle.units.map((u) => [u.id, { row: u.row, col: u.formationCol }])
    );
    const pending: PendingChiVienEntry[] = [
      {
        side: 'ally',
        sourceId: senderId,
        count: 3,
        level: 5,
        tier: 2,
        arriveRound: 2,
      },
    ];

    const res = applyChiVienArrivals(
      { ...battle, pendingChiVien: pending },
      2,
      admin,
      () => 0.4
    );

    const addedUnits = res.units.filter((u) =>
      u.id.startsWith(`ally_chivien_${senderId}_`)
    );
    expect(addedUnits).toHaveLength(3);
    expect(res.pendingChiVien).toHaveLength(0);
    expect(res.chiVienBanner).toEqual({
      side: 'ally',
      sourceId: senderId,
      count: 3,
      round: 2,
    });

    // Existing units keep exact rows & formation columns untouched
    for (const u of res.units) {
      const prev = existingRowsBefore.get(u.id);
      if (prev) {
        expect(u.row).toBe(prev.row);
        expect(u.formationCol).toBe(prev.col);
      }
    }

    // Newly added units are appended BEFORE sortTurnOrder so they act in round 2
    const nextOrder = sortTurnOrder(res.units);
    for (const u of addedUnits) {
      expect(nextOrder).toContain(u.id);
      expect(u.garrisonFrom).toBe(senderId);
    }

    const arrivedLog = res.logs.find((l) => l.templateKey === 'log.chiVienArrived');
    expect(arrivedLog).toBeDefined();
    expect(formatCombatLogMessage('vi', arrivedLog!)).toContain('Chi viện tới: 3 GEAR từ');
  });

  it('3. battle ceiling trims late arrivals and logs excess GEAR staying home', () => {
    const cfg = makeLifeCfg({ lateChancePct: 0, enemyChiVien: false });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'cvmid-3',
      0
    );
    const target = getMapNodes().find((n) => neighbours(n.id).length >= 1)!;
    const senderId = neighbours(target.id)[0];
    const admin: AdminConfig = makeAdmin(cfg);

    const battle = createInitialBattleState(
      basePilot,
      target.id,
      () => 0.5,
      null,
      admin,
      'defend'
    );
    // Pad ally units to 49 so only 1 free slot remains under ceiling 50
    const allyTemplate = battle.units.find((u) => u.side === 'ally')!;
    const paddedAllies = [...battle.units];
    let padIdx = 0;
    while (paddedAllies.filter((u) => u.side === 'ally').length < 49) {
      padIdx += 1;
      paddedAllies.push({
        ...allyTemplate,
        id: `ally_pad_${padIdx}`,
        isPlayer: false,
      });
    }

    const res = applyChiVienArrivals(
      {
        ...battle,
        units: paddedAllies,
        pendingChiVien: [
          {
            side: 'ally',
            sourceId: senderId,
            count: 3,
            level: 5,
            tier: 2,
            arriveRound: 3,
          },
        ],
      },
      3,
      admin,
      () => 0.5
    );

    expect(res.units.filter((u) => u.side === 'ally')).toHaveLength(50);
    expect(res.addedCount).toBe(1);
    const trimLog = res.logs.find((l) => l.templateKey === 'log.chiVienTrimmed');
    expect(trimLog).toBeDefined();
    expect(formatCombatLogMessage('vi', trimLog!)).toBe(
      '2 GEAR không vào được: trận đã đủ 50'
    );
  });

  it('4. enemy chi viện triggers only at hostile-base assaults (never at allied-base battles)', () => {
    const cfg = makeLifeCfg({
      baseChancePct: 100,
      lateChancePct: 0,
      enemyChiVien: true,
    });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'cvmid-4',
      0
    );
    const target =
      getMapNodes().find(
        (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
      ) ?? getMapNodes()[0];
    const adj = neighbours(target.id);
    const hostileNeighbor = adj[0];

    const makePilotWithTargetFaction = (faction: 'hostile' | 'allied') => {
      const states: Record<string, BaseRuntimeState> = { ...basePilot.baseStates };
      for (const [id, bs] of Object.entries(states)) {
        states[id] = {
          ...bs,
          underAttack: false,
          life: bs.life
            ? { ...bs.life, score: 25, garrison: { ready: 0, damagedUntil: [] } }
            : undefined,
        };
      }
      states[target.id] = { ...states[target.id], faction };
      states[hostileNeighbor] = {
        ...states[hostileNeighbor],
        faction: 'hostile',
        underAttack: false,
        life: {
          ...states[hostileNeighbor].life!,
          tier: 3,
          score: 25,
          garrison: { ready: 8, damagedUntil: [] },
        },
      };
      return { ...basePilot, baseStates: states };
    };

    const admin = makeAdmin(cfg);
    const hostileAssault = createInitialBattleState(
      makePilotWithTargetFaction('hostile'),
      target.id,
      () => 0.1,
      null,
      admin,
      'assault'
    );
    const enemyCvUnits = hostileAssault.units.filter((u) =>
      u.id.startsWith(`enemy_chivien_${hostileNeighbor}_`)
    );
    expect(enemyCvUnits.length).toBeGreaterThanOrEqual(1);
    expect(enemyCvUnits.every((u) => u.side === 'enemy' && u.garrisonFrom === hostileNeighbor)).toBe(
      true
    );
    expect(
      hostileAssault.lifeInfo?.chiVien.some(
        (e) => e.id === hostileNeighbor && e.side === 'enemy' && e.arrived
      )
    ).toBe(true);

    // Allied-base battle must NOT trigger enemy chi viện
    const alliedDefend = createInitialBattleState(
      makePilotWithTargetFaction('allied'),
      target.id,
      () => 0.1,
      null,
      admin,
      'defend'
    );
    expect(
      alliedDefend.units.some((u) => u.id.startsWith('enemy_chivien_'))
    ).toBe(false);
    expect(
      alliedDefend.lifeInfo?.chiVien.some((e) => e.side === 'enemy')
    ).toBe(false);
  });

  it('5. battle ending before arrival causes 0 loss and releases reservation; arrived enemy losses deduct hostile garrison', () => {
    const cfg = makeLifeCfg({
      baseChancePct: 0,
      relayBonusPct: 0,
      lateChancePct: 100,
      lateMinRound: 3,
      lateMaxRound: 3,
      enemyChiVien: true,
    });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'cvmid-5',
      10
    );
    const target =
      getMapNodes().find(
        (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
      ) ?? getMapNodes()[0];
    const adj = neighbours(target.id);
    const allySender = adj[0];
    const hostileSender = adj[1];

    const states: Record<string, BaseRuntimeState> = { ...basePilot.baseStates };
    states[target.id] = { ...states[target.id], faction: 'hostile' };
    states[allySender] = {
      ...states[allySender],
      faction: 'allied',
      underAttack: false,
      life: {
        ...states[allySender].life!,
        tier: 3,
        score: 25,
        garrison: { ready: 8, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
      },
    };
    states[hostileSender] = {
      ...states[hostileSender],
      faction: 'hostile',
      underAttack: false,
      life: {
        ...states[hostileSender].life!,
        tier: 3,
        score: 25,
        garrison: { ready: 8, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
      },
    };
    const prepared = {
      ...basePilot,
      worldClock: { ...basePilot.worldClock, worldDay: 10 },
      baseStates: states,
    };

    const admin = makeAdmin(cfg);
    const battle = createInitialBattleState(
      prepared,
      target.id,
      () => 0.1,
      null,
      admin,
      'assault'
    );
    expect(battle.forceRef).toBeDefined();
    expect(battle.pendingChiVien?.length).toBeGreaterThanOrEqual(2);

    // Reserve pending chi viện GEAR just like store launch does
    let reservedPilot = prepared;
    for (const p of battle.pendingChiVien ?? []) {
      reservedPilot = reserveBaseGear(
        reservedPilot,
        p.sourceId,
        'garrison',
        p.count,
        battle.forceRef!
      );
    }
    expect(reservedPilot.baseStates[allySender].life!.garrison.ready).toBeLessThan(8);
    expect(reservedPilot.baseStates[hostileSender].life!.garrison.ready).toBeLessThan(8);

    // Battle ends at round 1 BEFORE round-3 arrival -> pending units never fought -> 0 loss, full ready restored
    const afterEarlyEnd = applyPostBattleGarrisonConsequences(
      reservedPilot,
      battle.units,
      target.id,
      'assault',
      true,
      cfg,
      undefined,
      undefined,
      battle.forceRef,
      { switchOn: false, repairDays: cfg.garrison.repairDays }
    );
    expect(afterEarlyEnd.baseStates[allySender].life!.garrison.ready).toBe(8);
    expect(afterEarlyEnd.baseStates[allySender].life!.garrison.damagedUntil).toHaveLength(0);
    expect(afterEarlyEnd.baseStates[hostileSender].life!.garrison.ready).toBe(8);
    expect(afterEarlyEnd.baseStates[hostileSender].life!.garrison.damagedUntil).toHaveLength(0);

    // Now verify that if the round-3 enemy chi viện DOES arrive and dies, hostile sender loses garrison
    const arrived = applyChiVienArrivals(battle, 3, admin, () => 0.2);
    const arrivedEnemyCv = arrived.units.filter(
      (u) => u.side === 'enemy' && u.garrisonFrom === hostileSender
    );
    expect(arrivedEnemyCv.length).toBeGreaterThanOrEqual(1);
    const unitsWithDeadEnemyCv = arrived.units.map((u) =>
      u.side === 'enemy' && u.garrisonFrom === hostileSender
        ? { ...u, alive: false, hp: 0 }
        : u
    );
    const afterLateEnd = applyPostBattleGarrisonConsequences(
      reservedPilot,
      unitsWithDeadEnemyCv,
      target.id,
      'assault',
      true,
      cfg,
      undefined,
      undefined,
      battle.forceRef,
      { switchOn: false, repairDays: cfg.garrison.repairDays }
    );
    expect(afterLateEnd.baseStates[hostileSender].life!.garrison.ready).toBe(
      8 - arrivedEnemyCv.length
    );
  });
});
