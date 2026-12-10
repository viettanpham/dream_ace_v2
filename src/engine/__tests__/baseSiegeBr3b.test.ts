import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import type { AdminConfig, BaseLifeState, PilotAccount } from '../../types/game';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  buildAutoClashSiegeInput,
  computeSiegeDamage,
  DEFAULT_BASE_SIEGE_CONFIG,
  getBaseSiegeMax,
} from '../baseSiege';
import { createInitialBattleState } from '../combat';
import { advanceCampaignMonth, getBaseState } from '../mapWorld';
import { createFreshCampaignState } from '../migration';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeMinimalLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    traits: [],
    pop: 1000,
    supply: 100,
    score: 80,
    fund: 0,
    buildings: [],
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    lastUpdateDay: 1,
    ...overrides,
  };
}

describe('TASK BR-3b — Siege damage formula & base defence bonuses in commander battles', () => {
  it('(a) 8 v 8 win, 2,000 HP GEAR, shipyard MK-I L12 (6,000 shield) -> shield -1,200, HP unchanged', () => {
    const pool = getBaseSiegeMax('shipyard', DEFAULT_BASE_SIEGE_CONFIG, 0, {
      level: 12,
      mk: 1,
    });
    expect(pool.maxShield).toBe(6000);

    const res = computeSiegeDamage(
      {
        attackerTotalMaxHp: 8 * 2000,
        winnersCount: 8,
        losersCount: 8,
        shield: pool.maxShield,
        hp: pool.maxHp,
        maxShield: pool.maxShield,
        maxHp: pool.maxHp,
      },
      DEFAULT_BASE_SIEGE_CONFIG
    );

    expect(res.rawDamage).toBe(1200);
    expect(res.shieldDamage).toBe(1200);
    expect(res.shield).toBe(4800);
    expect(res.hpDamage).toBe(0);
    expect(res.hp).toBe(pool.maxHp);
    expect(res.broken).toBe(false);
  });

  it('(b) huge battle caps at 25% max shield, leftover spills to HP capped at 25% max HP; 1 v 1 win deals at least 2% floor', () => {
    // Huge battle against full shield -> shield capped at 25% (1,500), no HP damage
    const hugeFullShield = computeSiegeDamage(
      {
        attackerTotalMaxHp: 500_000,
        winnersCount: 20,
        losersCount: 20,
        shield: 6000,
        hp: 4000,
        maxShield: 6000,
        maxHp: 4000,
      },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(hugeFullShield.shieldDamage).toBe(1500);
    expect(hugeFullShield.shield).toBe(4500);
    expect(hugeFullShield.hpDamage).toBe(0);
    expect(hugeFullShield.hp).toBe(4000);

    // Huge battle breaks low shield -> leftover spills into HP capped at 25% of maxHp (1,000)
    const hugeSpill = computeSiegeDamage(
      {
        attackerTotalMaxHp: 500_000,
        winnersCount: 20,
        losersCount: 20,
        shield: 500,
        hp: 4000,
        maxShield: 6000,
        maxHp: 4000,
      },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(hugeSpill.shieldDamage).toBe(500);
    expect(hugeSpill.shield).toBe(0);
    expect(hugeSpill.hpDamage).toBe(1000);
    expect(hugeSpill.hp).toBe(3000);

    // 1 v 1 win with tiny GEAR still deals at least 2% floor on shield or HP
    const tinyShield = computeSiegeDamage(
      {
        attackerTotalMaxHp: 100,
        winnersCount: 1,
        losersCount: 1,
        shield: 10_000,
        hp: 10_000,
        maxShield: 10_000,
        maxHp: 10_000,
      },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(tinyShield.shieldDamage).toBe(200);

    const tinyHp = computeSiegeDamage(
      {
        attackerTotalMaxHp: 100,
        winnersCount: 1,
        losersCount: 1,
        shield: 0,
        hp: 10_000,
        maxShield: 10_000,
        maxHp: 10_000,
      },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(tinyHp.hpDamage).toBe(200);
  });

  it('(c) NPC skirmish = 20% of the raid formula for the same counts', () => {
    const raidShieldInput = buildAutoClashSiegeInput({
      attackerCount: 6,
      defenderCount: 6,
      attackerGearLevel: 10,
      siege: { shield: 6000, hp: 4500, maxShield: 6000, maxHp: 4500 },
    });
    const raidShield = computeSiegeDamage(
      raidShieldInput,
      DEFAULT_BASE_SIEGE_CONFIG
    );
    const skirmishShield = computeSiegeDamage(
      { ...raidShieldInput, scalePct: DEFAULT_BASE_SIEGE_CONFIG.skirmishPct },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(raidShield.shieldDamage).toBeGreaterThan(0);
    expect(skirmishShield.shieldDamage).toBe(
      Math.round(raidShield.shieldDamage * 0.2)
    );

    const raidHpInput = buildAutoClashSiegeInput({
      attackerCount: 6,
      defenderCount: 6,
      attackerGearLevel: 10,
      siege: { shield: 0, hp: 4500, maxShield: 6000, maxHp: 4500 },
    });
    const raidHp = computeSiegeDamage(raidHpInput, DEFAULT_BASE_SIEGE_CONFIG);
    const skirmishHp = computeSiegeDamage(
      { ...raidHpInput, scalePct: DEFAULT_BASE_SIEGE_CONFIG.skirmishPct },
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(raidHp.hpDamage).toBeGreaterThan(0);
    expect(skirmishHp.hpDamage).toBe(Math.round(raidHp.hpDamage * 0.2));
  });

  it('(d) allied capital never drops below 1 HP from a raid', () => {
    const fresh = createFreshCampaignState('Tester', 'striker').pilot;
    const nodes = getMapNodes();
    const capitalNode = nodes.find((n) => n.baseType === 'capital');
    expect(capitalNode).toBeDefined();
    const capId = capitalNode!.id;
    const neighborId = nodes.find((n) => n.id !== capId)!.id;
    expect(neighborId).toBeDefined();

    const capPool = getBaseSiegeMax('capital', DEFAULT_BASE_SIEGE_CONFIG);

    // Monthly raid strike via advanceCampaignMonth
    const pilot: PilotAccount = {
      ...fresh,
      baseStates: {
        ...fresh.baseStates,
        [neighborId]: {
          ...getBaseState(fresh, neighborId),
          faction: 'hostile',
          status: 'operational',
        },
        [capId]: {
          ...getBaseState(fresh, capId),
          faction: 'allied',
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: true,
          attackFromSectorId: neighborId,
          attackCountdownMonths: 1,
          siegeShield: 0,
          siegeHp: 50,
          siegeMaxSnapshot: { shield: capPool.maxShield, hp: capPool.maxHp },
          lastAttackedMonth: fresh.campaignMonth,
        },
      },
    };
    const next = advanceCampaignMonth(pilot);
    expect(next.raidedSectorIds).toContain(capId);
    const capAfter = getBaseState(next.pilot, capId);
    expect(capAfter.faction).toBe('allied');
    expect(capAfter.siegeHp).toBe(1);
  });

  it('(e) trait defPct +10 gives +10% DEF to the holding side only (and logs base defense bonus)', () => {
    const basePilot = createFreshCampaignState('Tester', 'striker').pilot;
    const sectorId = 'border_outpost';
    const adminCfg: Partial<AdminConfig> = {
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: true,
          traits: true,
          security: false,
          garrison: false,
          chiVien: false,
        },
      },
      prestage: { enabled: false, countdownSec: 0 },
    };

    const withBase = (
      faction: 'allied' | 'hostile',
      traits: string[],
      effectRows?: BaseLifeState['effectRows']
    ): PilotAccount => ({
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...getBaseState(basePilot, sectorId),
          faction,
          life: makeMinimalLife({ traits, effectRows }),
        },
      },
    });

    // 1. Our base: baseline vs trait defPct +10 & shieldPctBoth +5
    const alliedBaseline = createInitialBattleState(
      withBase('allied', []),
      sectorId,
      makeSeededRng(101),
      2,
      adminCfg,
      'defend'
    );
    const alliedWithBonus = createInitialBattleState(
      withBase('allied', ['vanh_dai_tieu_hanh_tinh'], [
        { key: 'shieldPctBoth', value: 5, src: 'test:shield' },
      ]),
      sectorId,
      makeSeededRng(101),
      2,
      adminCfg,
      'defend'
    );

    const baseAllyPlayer = alliedBaseline.units.find((u) => u.isPlayer)!;
    const bonusAllyPlayer = alliedWithBonus.units.find((u) => u.isPlayer)!;
    const baseEnemy1 = alliedBaseline.units.find((u) => u.side === 'enemy')!;
    const bonusEnemy1 = alliedWithBonus.units.find((u) => u.side === 'enemy')!;

    expect(bonusAllyPlayer.derived.defenseRating).toBe(
      Math.round(baseAllyPlayer.derived.defenseRating * 1.1)
    );
    expect(bonusAllyPlayer.derived.maxShield).toBe(
      Math.round(baseAllyPlayer.derived.maxShield * 1.05)
    );
    expect(bonusEnemy1.derived.defenseRating).toBe(
      baseEnemy1.derived.defenseRating
    );
    expect(bonusEnemy1.derived.maxShield).toBe(baseEnemy1.derived.maxShield);

    const alliedLog = alliedWithBonus.log.find(
      (e) => e.templateKey === 'log.baseDefenseBonus'
    );
    expect(alliedLog).toBeDefined();
    expect(formatCombatLogMessage('vi', alliedLog!)).toContain(
      ': phe giữ DEF +10% · khiên +5%'
    );

    // 2. Same base held by enemy: trait defPct +10 gives +10% DEF to enemy and nothing to us
    const enemyBaseline = createInitialBattleState(
      withBase('hostile', []),
      sectorId,
      makeSeededRng(202),
      2,
      adminCfg,
      'assault'
    );
    const enemyWithTrait = createInitialBattleState(
      withBase('hostile', ['vanh_dai_tieu_hanh_tinh']),
      sectorId,
      makeSeededRng(202),
      2,
      adminCfg,
      'assault'
    );

    const baseAssaultPlayer = enemyBaseline.units.find((u) => u.isPlayer)!;
    const traitAssaultPlayer = enemyWithTrait.units.find((u) => u.isPlayer)!;
    const baseAssaultEnemy = enemyBaseline.units.find((u) => u.side === 'enemy')!;
    const traitAssaultEnemy = enemyWithTrait.units.find(
      (u) => u.side === 'enemy'
    )!;

    expect(traitAssaultPlayer.derived.defenseRating).toBe(
      baseAssaultPlayer.derived.defenseRating
    );
    expect(traitAssaultEnemy.derived.defenseRating).toBe(
      Math.round(baseAssaultEnemy.derived.defenseRating * 1.1)
    );

    const enemyLog = enemyWithTrait.log.find(
      (e) => e.templateKey === 'log.baseDefenseBonus'
    );
    expect(enemyLog).toBeDefined();
    expect(enemyLog?.params.side).toBe('enemy');
    expect(formatCombatLogMessage('vi', enemyLog!)).toContain(
      ': phe giữ DEF +10%'
    );
  });
});
