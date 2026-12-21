import { beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseRuntimeState,
  CombatUnit,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  applyPostBattleGarrisonConsequences,
  computeChiVienChancePct,
  rollChiVienForBattle,
} from '../chiVien';
import {
  getEffectiveBattleCeiling,
  sanitizeReinforcementsConfig,
} from '../battleSize';
import { createInitialBattleState } from '../combat';
import { neighbours } from '../frontline';
import { useGameStore } from '../../store/useGameStore';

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

function makeLifeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  if (overrides) {
    cfg.switches = { ...cfg.switches, ...overrides };
  }
  return cfg;
}

function makeAdminWithBaseLife(baseLife: BaseLifeConfig): AdminConfig {
  const base = useGameStore.getState().adminConfig;
  return {
    ...base,
    battleSizeOverride: null,
    reinforcements: {
      ...sanitizeReinforcementsConfig(base.reinforcements),
      enabled: false,
    },
    baseLife,
  };
}

describe('LIFE-4: security band battle modifiers, garrison/chi viện joins & post-battle casualties/repairs', () => {
  beforeEach(() => {
    useGameStore.getState().startCampaign('Commander', 'striker');
  });

  it('1. all switches off -> identical battle state for a fixed seed', () => {
    const pilot = useGameStore.getState().pilot;
    const nodes = getMapNodes();
    const target = nodes.find((n) => n.initialFaction === 'hostile') ?? nodes[0];

    const adminWithout = makeAdminWithBaseLife(
      cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG)
    );
    const baseAdmin = useGameStore.getState().adminConfig;
    const adminDefault: Partial<AdminConfig> = {
      ...baseAdmin,
      battleSizeOverride: null,
      reinforcements: {
        ...sanitizeReinforcementsConfig(baseAdmin.reinforcements),
        enabled: false,
      },
      baseLife: undefined,
    };

    const battleA = createInitialBattleState(
      pilot,
      target.id,
      makeSeededRng(2026),
      null,
      adminDefault,
      'assault'
    );
    const battleB = createInitialBattleState(
      pilot,
      target.id,
      makeSeededRng(2026),
      null,
      adminWithout,
      'assault'
    );

    expect(battleB.lifeInfo).toBeUndefined();
    expect(battleB.allySize).toBe(battleA.allySize);
    expect(battleB.enemySize).toBe(battleA.enemySize);
    expect(
      battleB.units.map((u) => ({
        id: u.id,
        side: u.side,
        level: u.level,
        hp: u.hp,
        garrisonFrom: u.garrisonFrom,
      }))
    ).toEqual(
      battleA.units.map((u) => ({
        id: u.id,
        side: u.side,
        level: u.level,
        hp: u.hp,
        garrisonFrom: u.garrisonFrom,
      }))
    );
  });

  it('2. band nguy_hiem_cao -> patrol gets allies unchanged (never reduced), enemies +50% and enemy GEAR +1 (skipped on assault and Admin battleSizeOverride)', () => {
    const offCfg = makeLifeCfg({ life: false, security: false });
    const onCfg = makeLifeCfg({ life: true, security: true });
    onCfg.chiVien = {
      ...onCfg.chiVien,
      enemyChiVien: false,
      lateChancePct: 0,
    };
    const nodes = getMapNodes();
    // Pick a sector with base size >= 4 so enemy +50% is clear
    const target =
      nodes.find((n) => n.baseType === 'fortress') ??
      nodes.find((n) => n.baseType !== 'capital') ??
      nodes[0];

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      onCfg,
      undefined,
      'life4-band',
      0
    );
    const dangerPilot = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [target.id]: {
          ...basePilot.baseStates[target.id],
          life: {
            ...basePilot.baseStates[target.id].life!,
            score: 95, // nguy_hiem_cao: allyShips 0, enemyShipPct +50, enemyGear +1
          },
        },
      },
    };

    const baseBattle = createInitialBattleState(
      dangerPilot,
      target.id,
      makeSeededRng(777),
      null,
      { ...makeAdminWithBaseLife(offCfg), battleLevelOffsetOverride: 0 },
      'patrol'
    );
    const bandBattle = createInitialBattleState(
      dangerPilot,
      target.id,
      makeSeededRng(777),
      null,
      { ...makeAdminWithBaseLife(onCfg), battleLevelOffsetOverride: 0 },
      'patrol'
    );

    const baseAllies = baseBattle.units.filter((u) => u.side === 'ally');
    const bandAllies = bandBattle.units.filter((u) => u.side === 'ally');
    const baseEnemies = baseBattle.units.filter((u) => u.side === 'enemy');
    const bandEnemies = bandBattle.units.filter((u) => u.side === 'enemy');

    expect(bandAllies.length).toBe(baseAllies.length);
    expect(bandEnemies.length).toBe(Math.round(baseEnemies.length * 1.5));
    const baseE1 = baseEnemies.find((u) => u.id === 'enemy_1')!;
    const bandE1 = bandEnemies.find((u) => u.id === 'enemy_1')!;
    expect(bandE1.level).toBe(baseE1.level + 1);
    expect(bandBattle.lifeInfo?.band.key).toBe('nguy_hiem_cao');
    expect(bandBattle.lifeInfo?.score).toBe(95);

    // Assault ignores the security band completely
    const assaultBase = createInitialBattleState(
      dangerPilot,
      target.id,
      makeSeededRng(777),
      null,
      { ...makeAdminWithBaseLife(offCfg), battleLevelOffsetOverride: 0 },
      'assault'
    );
    const assaultWithSec = createInitialBattleState(
      dangerPilot,
      target.id,
      makeSeededRng(777),
      null,
      { ...makeAdminWithBaseLife(onCfg), battleLevelOffsetOverride: 0 },
      'assault'
    );
    expect(assaultWithSec.units.filter((u) => u.side === 'enemy').length).toBe(
      assaultBase.units.filter((u) => u.side === 'enemy').length
    );

    // When Admin battleSizeOverride is set, band effects are skipped
    const overrideAdmin: AdminConfig = {
      ...makeAdminWithBaseLife(onCfg),
      battleSizeOverride: 4,
    };
    const overrideBattle = createInitialBattleState(
      dangerPilot,
      target.id,
      makeSeededRng(777),
      null,
      overrideAdmin,
      'patrol'
    );
    expect(overrideBattle.units.filter((u) => u.side === 'ally').length).toBe(4);
    expect(overrideBattle.units.filter((u) => u.side === 'enemy').length).toBe(4);
  });

  it('3. defend battle with switches.garrison adds min(ready + support, joinDefendMax) tagged allies clamped to ceiling', () => {
    const offCfg = makeLifeCfg({ life: false, garrison: false });
    const onCfg = makeLifeCfg({ life: true, garrison: true });
    onCfg.garrison.joinDefendMax = 4;

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      onCfg,
      undefined,
      'life4-gar',
      0
    );
    const alliedNode =
      getMapNodes().find(
        (n) =>
          basePilot.baseStates[n.id]?.faction === 'allied' &&
          n.baseType !== 'capital'
      ) ?? getMapNodes()[0];

    const pilotWithGarrison = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [alliedNode.id]: {
          ...basePilot.baseStates[alliedNode.id],
          faction: 'allied' as const,
          underAttack: true,
          life: {
            ...basePilot.baseStates[alliedNode.id].life!,
            tier: 3,
            garrison: { ready: 5, damagedUntil: [] },
            support: { ready: 1, damagedUntil: [] },
          },
        },
      },
    };

    const baseBattle = createInitialBattleState(
      pilotWithGarrison,
      alliedNode.id,
      makeSeededRng(99),
      null,
      makeAdminWithBaseLife(offCfg),
      'defend'
    );
    const garBattle = createInitialBattleState(
      pilotWithGarrison,
      alliedNode.id,
      makeSeededRng(99),
      null,
      makeAdminWithBaseLife(onCfg),
      'defend'
    );

    const tagged = garBattle.units.filter(
      (u) => u.side === 'ally' && u.garrisonFrom === alliedNode.id
    );
    const ceiling = getEffectiveBattleCeiling(
      useGameStore.getState().adminConfig
    );
    const life = pilotWithGarrison.baseStates[alliedNode.id].life!;
    const expectedCommitted =
      Math.ceil((life.localSquad?.ready ?? 0) * 1.0) +
      Math.ceil(life.garrison.ready * 0.8) +
      Math.ceil(life.support.ready * 0.7) +
      Math.ceil((life.patrolSquad?.ready ?? 0) * 0.1);
    const nonBaseAllyCount = garBattle.units.filter(
      (u) => u.side === 'ally' && !u.garrisonFrom
    ).length;
    const expectedAdded = Math.min(
      expectedCommitted,
      Math.max(0, ceiling - nonBaseAllyCount)
    );

    expect(tagged.length).toBe(expectedAdded);
    expect(garBattle.lifeInfo?.garrisonJoined).toBe(expectedAdded);
    expect(
      garBattle.units.filter((u) => u.side === 'ally').length
    ).toBeLessThanOrEqual(ceiling);
  });

  it('4. chi viện chance formula + seeded kịp/không kịp roll adds tagged sender allies when arrived', () => {
    const cfg = makeLifeCfg({ life: true, chiVien: true });
    // Verify pure formula: base 70 - 15*(2-1) - 10*(4-2) + 15(relay) + 10(trait) = 60
    expect(
      computeChiVienChancePct(
        { hops: 2, senderBandIndex: 4, viaRelay: true, traitChiVienPct: 10 },
        cfg
      )
    ).toBe(60);

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life4-cv',
      0
    );
    // Pick an allied node that has at least 2 neighbours, set 2 neighbours allied with high ready garrison
    const targetNode =
      getMapNodes().find(
        (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
      ) ?? getMapNodes()[0];
    const adj = neighbours(targetNode.id);
    const senderA = adj[0];
    const senderB = adj[1];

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
    nextStates[targetNode.id] = {
      ...nextStates[targetNode.id],
      faction: 'allied',
      underAttack: true,
    };
    for (const sid of [senderA, senderB]) {
      nextStates[sid] = {
        ...nextStates[sid],
        faction: 'allied',
        underAttack: false,
        life: {
          ...nextStates[sid].life!,
          tier: 2, // garrisonCap 6, keepPct 50% -> need ready > 3
          score: 25, // bandIndex 2 -> 0 danger penalty
          garrison: { ready: 6, damagedUntil: [] }, // send = floor(6 * 30%) = 1 (or 2 if sendPct 35)
        },
      };
    }
    const preparedPilot = { ...basePilot, baseStates: nextStates };

    // First roll 0.10 (< 70% -> kịp), second roll 0.95 (>= 70% -> không kịp)
    let callIdx = 0;
    const seq = [0.1, 0.95];
    const rolled = rollChiVienForBattle(
      preparedPilot,
      targetNode.id,
      cfg,
      () => seq[callIdx++] ?? 0.99
    );

    expect(rolled.entries.length).toBe(2);
    expect(rolled.entries[0].arrived).toBe(true);
    expect(rolled.entries[1].arrived).toBe(false);
    expect(rolled.arrivedBySender.length).toBe(1);
    expect(rolled.arrivedBySender[0].count).toBeGreaterThanOrEqual(1);

    // Also verify battle init tags arrived chi viện units with sender id and records lifeInfo.chiVien
    const battle = createInitialBattleState(
      preparedPilot,
      targetNode.id,
      () => 0.1,
      null,
      makeAdminWithBaseLife(cfg),
      'defend'
    );
    const taggedFromSenders = battle.units.filter(
      (u) =>
        u.side === 'ally' &&
        (u.garrisonFrom === senderA || u.garrisonFrom === senderB)
    );
    expect(taggedFromSenders.length).toBeGreaterThanOrEqual(1);
    expect(battle.lifeInfo?.chiVien.length).toBe(2);
  });

  it('5. post-battle casualties: LOST removes dead garrison & damages defend survivors; WON damages dead & charges fund', () => {
    const cfg = makeLifeCfg({ life: true, security: true, garrison: true });
    cfg.security.v2Enabled = false;
    cfg.garrison.repairDays = 3;
    cfg.garrison.repairFee = 400;

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life4-post',
      10
    );
    const targetNode =
      getMapNodes().find(
        (n) =>
          basePilot.baseStates[n.id]?.faction === 'allied' &&
          n.baseType !== 'capital'
      ) ?? getMapNodes()[0];

    const startPilot = {
      ...basePilot,
      worldClock: { ...basePilot.worldClock, worldDay: 10 },
      baseStates: {
        ...basePilot.baseStates,
        [targetNode.id]: {
          ...basePilot.baseStates[targetNode.id],
          faction: 'allied' as const,
          life: {
            ...basePilot.baseStates[targetNode.id].life!,
            score: 50,
            fund: 500,
            garrison: { ready: 4, damagedUntil: [] },
            support: { ready: 0, damagedUntil: [] },
            buildings: [],
          },
        },
      },
    };

    const dummyTaggedUnits: CombatUnit[] = [
      { id: 'g1', side: 'ally', alive: false, garrisonFrom: targetNode.id },
      { id: 'g2', side: 'ally', alive: false, garrisonFrom: targetNode.id },
      { id: 'g3', side: 'ally', alive: true, garrisonFrom: targetNode.id },
    ] as CombatUnit[];

    // WON defend: 2 dead become damaged (until day 10 + 3 = 13), fund 500 - 800 floors at 0, wonDefend jump applied
    const afterWin = applyPostBattleGarrisonConsequences(
      startPilot,
      dummyTaggedUnits,
      targetNode.id,
      'defend',
      true,
      cfg,
      undefined,
      undefined,
      undefined,
      { switchOn: false, repairDays: cfg.garrison.repairDays }
    );
    const winLife = afterWin.baseStates[targetNode.id].life!;
    expect(winLife.garrison.ready).toBe(2);
    expect(winLife.garrison.damagedUntil).toEqual([13, 13]);
    expect(winLife.fund).toBe(0);
    expect(winLife.score).toBe(50 + cfg.security.jumps.wonDefend);
    expect(afterWin.worldNews?.some((n) => n.kind === 'garrison')).toBe(true);

    // LOST defend: 2 dead removed (not in damagedUntil), 1 surviving joined unit of defended base damaged (until 13), lostBattle jump applied
    const afterLoss = applyPostBattleGarrisonConsequences(
      startPilot,
      dummyTaggedUnits,
      targetNode.id,
      'defend',
      false,
      cfg,
      undefined,
      undefined,
      undefined,
      { switchOn: false, repairDays: cfg.garrison.repairDays }
    );
    const lossLife = afterLoss.baseStates[targetNode.id].life!;
    expect(lossLife.garrison.ready).toBe(1);
    expect(lossLife.garrison.damagedUntil).toEqual([13]);
    expect(lossLife.fund).toBe(500);
    expect(lossLife.score).toBe(50 + cfg.security.jumps.lostBattle);
  });
});
