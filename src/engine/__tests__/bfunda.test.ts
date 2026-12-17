import { describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  CombatUnit,
  PilotAccount,
} from '../../types/game';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { initBaseLife } from '../baseLife';
import { applyBattleFund, getBattleFundReceiver } from '../battleFund';
import { calculateBattleRewards } from '../combat';
import { neighbours } from '../frontline';
import { applyBattleBaseConsequences } from '../mapWorld';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeAdmin(overrides?: {
  battleFund?: boolean;
  economy?: boolean;
  capWpPerBaseMonth?: number;
  capCrPerBaseMonth?: number;
}): AdminConfig {
  const admin = createDefaultAdminConfig();
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.economy = overrides?.economy ?? true;

  const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
  nation.switches.battleFund = overrides?.battleFund ?? true;
  if (overrides?.capWpPerBaseMonth !== undefined) {
    nation.battleFund.capWpPerBaseMonth = overrides.capWpPerBaseMonth;
  }
  if (overrides?.capCrPerBaseMonth !== undefined) {
    nation.battleFund.capCrPerBaseMonth = overrides.capCrPerBaseMonth;
  }

  return {
    ...admin,
    baseLife,
    nation,
  };
}

function makeBaseLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 1000,
    supply: 80,
    score: 50,
    traits: [],
    fund: 0,
    garrison: { ready: 2, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeEnemyUnit(id: string, level: number, isBoss = false): CombatUnit {
  return {
    id,
    name: id,
    callsign: id,
    side: 'enemy',
    row: 'front',
    formationCol: 0,
    isPlayer: false,
    isBoss,
    classId: 'striker',
    level,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 500,
      maxShield: 200,
      maxSp: 100,
      speed: 50,
      attackPower: 30,
      defenseRating: 10,
      dodgeChance: 5,
      critChance: 5,
      skillPower: 20,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
    },
    hp: 0,
    shield: 0,
    sp: 0,
    isDefending: false,
    alive: false,
    statuses: [],
    animState: 'idle',
  };
}

describe('TASK BATTLE-FUND-a — Battle fund payout, tax, WP pots & ledger', () => {
  it('1) switch off -> pilot identical; defeat/retreat pay nothing; calculateBattleRewards exposes fullVictoryWp', () => {
    const fresh = createFreshCampaignState('BfSwitchOff', 'striker', () => 0.5);
    const adminOff = makeAdmin({ battleFund: false, economy: true });
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;

    const resOff = applyBattleFund(
      fresh.pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      adminOff
    );
    expect(resOff.pilot).toBe(fresh.pilot);
    expect(resOff.summary).toBeUndefined();

    // Even when switch ON, defeat or retreat pay nothing
    const adminOn = makeAdmin({ battleFund: true, economy: true });
    const resDefeat = applyBattleFund(
      fresh.pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: false,
        retreated: false,
      },
      adminOn
    );
    expect(resDefeat.pilot).toBe(fresh.pilot);
    expect(resDefeat.summary).toBeUndefined();

    const resRetreat = applyBattleFund(
      fresh.pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: true,
      },
      adminOn
    );
    expect(resRetreat.pilot).toBe(fresh.pilot);
    expect(resRetreat.summary).toBeUndefined();

    // calculateBattleRewards returns fullVictoryWp with soft cap
    const enemies = [
      makeEnemyUnit('e1', 10),
      makeEnemyUnit('e2', 10),
      makeEnemyUnit('e3', 10, true),
    ];
    const rew = calculateBattleRewards(enemies, true, 1, alliedId, true, adminOn, 99);
    expect(rew.fullVictoryWp).toBeGreaterThan(0);
    expect(rew.fullVictoryWp).toBe(rew.warPointsGained);
  });

  it('2) defend win at allied base: 35% split 70/30 base/nation, same-day ledger merges, migration v16 preserves fields', () => {
    const fresh = createFreshCampaignState('BfDefend', 'striker', () => 0.5);
    const admin = makeAdmin({ battleFund: true, economy: true });
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 2,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 35 },
      nationFund: 0,
      nationWp: 0,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedId]: {
          ...fresh.pilot.baseStates[alliedId],
          faction: 'allied',
          life: makeBaseLife({ tier: 2, fund: 100 }),
        },
      },
    };

    const first = applyBattleFund(
      pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      admin
    );
    // 100% of 1000 = 1000 -> 30% tax = 300, 70% base = 700
    // 100% of 100 = 100 -> 30% tax = 30, 70% base = 70
    expect(first.summary).toEqual({
      sectorId: alliedId,
      cr: 700,
      wp: 70,
      taxCr: 300,
      taxWp: 30,
      capped: false,
    });
    expect(first.pilot.baseStates[alliedId].life?.fund).toBe(800);
    expect(first.pilot.baseStates[alliedId].life?.fundWp).toBe(70);
    expect(first.pilot.baseStates[alliedId].life?.battleMonth).toEqual({
      month: 2,
      cr: 1000,
      wp: 100,
      n: 1,
    });
    expect(first.pilot.nationFund).toBe(300);
    expect(first.pilot.nationWp).toBe(30);
    expect(first.pilot.nationLedger).toHaveLength(2);
    expect(first.pilot.nationLedger?.[0]).toMatchObject({
      day: 35,
      kind: 'battle_tax',
      amount: 300,
    });
    expect(first.pilot.nationLedger?.[0].currency).toBeUndefined();
    expect(first.pilot.nationLedger?.[1]).toMatchObject({
      day: 35,
      kind: 'battle_tax',
      amount: 30,
      currency: 'wp',
    });

    // Second battle on same day merges into existing CR & WP battle_tax rows (no flood)
    const second = applyBattleFund(
      first.pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      admin
    );
    expect(second.pilot.nationLedger).toHaveLength(2);
    expect(second.pilot.nationLedger?.[0].amount).toBe(600);
    expect(second.pilot.nationLedger?.[1].amount).toBe(60);

    // Save v16 migration preserves new optional fields
    const migrated = migrateSaveData(
      {
        ...fresh,
        adminConfig: admin,
        pilot: {
          ...second.pilot,
          wpExchange: { month: 2, usedWp: 40 },
        },
      },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migrated.pilot.nationWp).toBe(60);
    expect(migrated.pilot.wpExchange).toEqual({ month: 2, usedWp: 40 });
    expect(migrated.pilot.baseStates[alliedId].life?.fundWp).toBe(140);
    expect(migrated.pilot.baseStates[alliedId].life?.battleMonth).toEqual({
      month: 2,
      cr: 2000,
      wp: 200,
      n: 2,
    });
  });

  it('3) assault on hostile: receiver = allied neighbour with highest tier', () => {
    const fresh = createFreshCampaignState('BfHostile', 'striker', () => 0.5);
    const admin = makeAdmin({ battleFund: true, economy: true });
    const nodes = getMapNodes();
    const targetNode = nodes.find((n) => neighbours(n.id).length >= 2)!;
    const [nbA, nbB] = neighbours(targetNode.id);

    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 0,
      nationWp: 0,
      baseStates: {
        ...fresh.pilot.baseStates,
        [targetNode.id]: {
          ...fresh.pilot.baseStates[targetNode.id],
          faction: 'hostile',
          life: makeBaseLife({ tier: 5, fund: 0 }),
        },
        [nbA]: {
          ...fresh.pilot.baseStates[nbA],
          faction: 'allied',
          life: makeBaseLife({ tier: 2, fund: 0 }),
        },
        [nbB]: {
          ...fresh.pilot.baseStates[nbB],
          faction: 'allied',
          life: makeBaseLife({ tier: 4, fund: 0 }),
        },
      },
    };

    expect(getBattleFundReceiver(pilot, targetNode.id)).toBe(nbB);

    const res = applyBattleFund(
      pilot,
      {
        sectorId: targetNode.id,
        kind: 'assault',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      admin
    );
    // assault share 30%: cr 300 -> tax 90, base 210; wp 30 -> tax 9, base 21
    expect(res.summary?.sectorId).toBe(nbB);
    expect(res.pilot.baseStates[nbB].life?.fund).toBe(210);
    expect(res.pilot.baseStates[nbB].life?.fundWp).toBe(21);
    expect(res.pilot.baseStates[nbA].life?.fund).toBe(0);
    expect(res.pilot.nationFund).toBe(90);
    expect(res.pilot.nationWp).toBe(9);
  });

  it('4) capture pays the captured base (after applyBattleBaseConsequences)', () => {
    const fresh = createFreshCampaignState('BfCapture', 'striker', () => 0.5);
    const admin = makeAdmin({ battleFund: true, economy: true });
    const withLife = initBaseLife(fresh.pilot, admin.baseLife!, () => 0.5);

    const hostileId = getMapNodes().find(
      (n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'hostile'
    )!.id;
    const preCapture: PilotAccount = {
      ...withLife,
      baseStates: {
        ...withLife.baseStates,
        [hostileId]: {
          ...withLife.baseStates[hostileId],
          faction: 'hostile',
          siegeShield: 0,
          siegeHp: 1,
          life: {
            ...withLife.baseStates[hostileId].life!,
            fund: 0,
            fundWp: 0,
          },
        },
      },
    };

    const conseq = applyBattleBaseConsequences(
      preCapture,
      hostileId,
      true,
      'assault',
      admin.baseSiege,
      admin.nation,
      admin.baseLife
    );
    expect(conseq.capturedFreshly).toBe(true);
    expect(conseq.pilot.baseStates[hostileId].faction).toBe('allied');
    expect(conseq.pilot.baseStates[hostileId].life).toBeDefined();

    const paid = applyBattleFund(
      conseq.pilot,
      {
        sectorId: hostileId,
        kind: 'assault',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      admin
    );
    expect(paid.summary?.sectorId).toBe(hostileId);
    expect(paid.summary?.cr).toBe(210);
    expect(paid.summary?.wp).toBe(21);
    expect(paid.pilot.baseStates[hostileId].life?.fund).toBe(210);
    expect(paid.pilot.baseStates[hostileId].life?.fundWp).toBe(21);
  });

  it('5) cap 500 WP stops further WP and sets capped (resets on new month)', () => {
    const fresh = createFreshCampaignState('BfCap', 'striker', () => 0.5);
    const admin = makeAdmin({
      battleFund: true,
      economy: true,
      capWpPerBaseMonth: 500,
      capCrPerBaseMonth: 0,
    });
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 3,
      nationFund: 0,
      nationWp: 0,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedId]: {
          ...fresh.pilot.baseStates[alliedId],
          faction: 'allied',
          life: makeBaseLife({
            fund: 0,
            fundWp: 0,
            battleMonth: { month: 3, cr: 0, wp: 480, n: 2 },
          }),
        },
      },
    };

    // Battle 1 wants 100% of 200 = 200 WP, only 20 WP left before 500 cap
    const r1 = applyBattleFund(
      pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 0,
        valueWp: 200,
        won: true,
        retreated: false,
      },
      admin
    );
    // 20 WP paid -> 30% tax = 6, base = 14
    expect(r1.summary).toEqual({
      sectorId: alliedId,
      cr: 0,
      wp: 14,
      taxCr: 0,
      taxWp: 6,
      capped: true,
    });
    expect(r1.pilot.baseStates[alliedId].life?.battleMonth?.wp).toBe(500);

    // Battle 2 in same month gets 0 WP and capped = true
    const r2 = applyBattleFund(
      r1.pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 0,
        valueWp: 200,
        won: true,
        retreated: false,
      },
      admin
    );
    expect(r2.summary).toEqual({
      sectorId: alliedId,
      cr: 0,
      wp: 0,
      taxCr: 0,
      taxWp: 0,
      capped: true,
    });
    expect(r2.pilot.baseStates[alliedId].life?.fundWp).toBe(14);
    expect(r2.pilot.nationWp).toBe(6);

    // Next month resets battleMonth and pays full 200 WP (base 140, nation 60)
    const r3 = applyBattleFund(
      { ...r2.pilot, campaignMonth: 4 },
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 0,
        valueWp: 200,
        won: true,
        retreated: false,
      },
      admin
    );
    expect(r3.summary).toEqual({
      sectorId: alliedId,
      cr: 0,
      wp: 140,
      taxCr: 0,
      taxWp: 60,
      capped: false,
    });
    expect(r3.pilot.baseStates[alliedId].life?.battleMonth).toEqual({
      month: 4,
      cr: 0,
      wp: 200,
      n: 1,
    });
  });
});
