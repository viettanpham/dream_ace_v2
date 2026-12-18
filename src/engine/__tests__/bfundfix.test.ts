import { describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  CombatUnit,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  applyBattleFund,
  getBaseWpExchangeCap,
  getWpExchangeStatus,
} from '../battleFund';
import { DEFAULT_REWARD_SOFT_CAP_UNITS } from '../battleSize';
import { calculateBattleRewards } from '../combat';
import { advanceCampaignMonth } from '../mapWorld';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG, sanitizeNationConfig } from '../nationConfig';

function makeBfFixAdmin(): AdminConfig {
  const admin = createDefaultAdminConfig();
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.economy = true;
  baseLife.switches.garrison = true;
  baseLife.switches.clashes = false;
  baseLife.switches.traits = false;
  baseLife.switches.buildings = false;

  const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
  nation.switches.battleFund = true;
  nation.switches.wpExchange = true;

  return {
    ...admin,
    baseLife,
    nation,
  };
}

describe('TASK BATTLE-FUND-fix — ranges, uncapped defaults, soft cap 50, WP caps & uncapped auto-cover', () => {
  it('1) seeded rng: event share pct stays within 30..80 and defend 100~100 pays exact 100%; reversed/old shares sanitized', () => {
    const admin = makeBfFixAdmin();
    const fresh = createFreshCampaignState('BfFix1', 'striker', () => 0.5);
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 0,
      nationWp: 0,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedId]: {
          ...fresh.pilot.baseStates[alliedId],
          faction: 'allied',
          life: {
            tier: 1,
            pop: 1000,
            supply: 80,
            score: 20,
            traits: [],
            fund: 0,
            fundWp: 0,
            garrison: { ready: 2, damagedUntil: [] },
            support: { ready: 0, damagedUntil: [] },
            buildings: [],
            lastUpdateDay: 0,
          },
        },
      },
    };

    // Sanitizer swaps reversed bounds and ignores old crPct/wpPct
    const sanitized = sanitizeNationConfig({
      battleFund: {
        shareByKind: {
          event: { crMin: 90, crMax: 40, wpMin: 85, wpMax: 25 },
          assault: { crPct: 12, wpPct: 12 } as unknown as never,
        },
      },
    } as unknown as Partial<AdminConfig['nation']>);
    expect(sanitized.battleFund.shareByKind.event).toEqual({
      crMin: 40,
      crMax: 90,
      wpMin: 25,
      wpMax: 85,
    });
    expect(sanitized.battleFund.shareByKind.assault).toEqual({
      crMin: 30,
      crMax: 30,
      wpMin: 30,
      wpMax: 30,
    });

    // Event share rolls within 30..80 for various seeded rng values
    for (const rVal of [0, 0.25, 0.5, 0.999]) {
      const evRes = applyBattleFund(
        pilot,
        {
          sectorId: alliedId,
          kind: 'event',
          valueCr: 1000,
          valueWp: 100,
          won: true,
          retreated: false,
        },
        admin,
        () => rVal
      );
      const totalCr = evRes.summary!.cr + evRes.summary!.taxCr;
      const totalWp = evRes.summary!.wp + evRes.summary!.taxWp;
      expect(totalCr).toBeGreaterThanOrEqual(300);
      expect(totalCr).toBeLessThanOrEqual(800);
      expect(totalWp).toBeGreaterThanOrEqual(30);
      expect(totalWp).toBeLessThanOrEqual(80);
    }

    // Defend 100~100 pays exactly 100% of value regardless of rng
    const defRes = applyBattleFund(
      pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 1000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      admin,
      () => 0.123
    );
    expect(defRes.summary).toEqual({
      sectorId: alliedId,
      cr: 700,
      wp: 70,
      taxCr: 300,
      taxWp: 30,
      capped: false,
    });
  });

  it('2) cap 0: a base receives value above old 20000 CR / 500 WP in one month without clipping and capped is false', () => {
    const admin = makeBfFixAdmin();
    expect(DEFAULT_NATION_CONFIG.battleFund.capCrPerBaseMonth).toBe(0);
    expect(DEFAULT_NATION_CONFIG.battleFund.capWpPerBaseMonth).toBe(0);

    const fresh = createFreshCampaignState('BfFix2', 'striker', () => 0.5);
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 1,
      nationFund: 0,
      nationWp: 0,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedId]: {
          ...fresh.pilot.baseStates[alliedId],
          faction: 'allied',
          life: {
            tier: 1,
            pop: 1000,
            supply: 80,
            score: 20,
            traits: [],
            fund: 0,
            fundWp: 0,
            garrison: { ready: 2, damagedUntil: [] },
            support: { ready: 0, damagedUntil: [] },
            buildings: [],
            lastUpdateDay: 0,
          },
        },
      },
    };

    const res = applyBattleFund(
      pilot,
      {
        sectorId: alliedId,
        kind: 'defend',
        valueCr: 50000,
        valueWp: 1200,
        won: true,
        retreated: false,
      },
      admin,
      () => 0.5
    );
    expect(res.summary).toEqual({
      sectorId: alliedId,
      cr: 35000,
      wp: 840,
      taxCr: 15000,
      taxWp: 360,
      capped: false,
    });
    expect(res.pilot.baseStates[alliedId].life?.battleMonth).toEqual({
      month: 1,
      cr: 50000,
      wp: 1200,
      n: 1,
    });
  });

  it('3) default soft cap 50: 50 enemies all count at full weight', () => {
    expect(DEFAULT_REWARD_SOFT_CAP_UNITS).toBe(50);

    const mkEnemy = (idx: number): CombatUnit => ({
      id: `e_${idx}`,
      name: `Enemy ${idx}`,
      callsign: `E-${idx}`,
      side: 'enemy',
      row: 'front',
      formationCol: 0,
      isPlayer: false,
      isBoss: false,
      classId: 'striker',
      level: 10,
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
    });

    const single = calculateBattleRewards([mkEnemy(0)], true, 1, 'border_outpost', true, createDefaultAdminConfig(), 30);
    const fifty = calculateBattleRewards(
      Array.from({ length: 50 }, (_, i) => mkEnemy(i)),
      true,
      1,
      'border_outpost',
      true,
      createDefaultAdminConfig(),
      30
    );
    expect(fifty.fullVictoryExp).toBe(single.fullVictoryExp * 50);
    expect(fifty.fullVictoryCredits).toBe(single.fullVictoryCredits * 50);
    expect(fifty.fullVictoryWp).toBe(single.fullVictoryWp * 50);
  });

  it('4) default wpExchange cap numbers (normal lv2 tier1 = 10700) and totalCapRatio 2 doubles status cap', () => {
    const admin = makeBfFixAdmin();
    const normSector = {
      id: 'fx_n1',
      baseType: 'outpost',
      baseLevel: 2,
      initialFaction: 'allied',
    } as SectorDefinition;
    const normState = {
      faction: 'allied' as const,
      status: 'operational' as const,
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
      life: {
        tier: 1,
        pop: 1000,
        supply: 80,
        score: 20,
        traits: [],
        fund: 0,
        garrison: { ready: 2, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        buildings: [],
        lastUpdateDay: 0,
      },
    };
    const capSector = {
      id: 'fx_cap',
      baseType: 'capital',
      baseLevel: 1,
      initialFaction: 'allied',
    } as SectorDefinition;
    const capState = {
      ...normState,
      life: { ...normState.life, tier: 1 },
    };

    // Unmultiplied getBaseWpExchangeCap: normal lv2 tier1 = 10000 + 200 + 500 = 10700
    expect(
      getBaseWpExchangeCap(normSector, normState, admin.nation!.wpExchange)
    ).toBe(10700);
    // capital lv1 tier1 = 300000 + 1000 + 10000 = 311000
    expect(
      getBaseWpExchangeCap(capSector, capState, admin.nation!.wpExchange)
    ).toBe(311000);

    const fresh = createFreshCampaignState('BfFix4', 'striker', () => 0.5);
    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 1,
      nationWp: 500,
      baseStates: {
        fx_n1: normState,
        fx_cap: capState,
      },
    };

    const s1 = getWpExchangeStatus(pilot, admin, [normSector, capSector]);
    expect(s1.cap).toBe(321700);

    const adminRatio2: AdminConfig = {
      ...admin,
      nation: {
        ...admin.nation!,
        wpExchange: {
          ...admin.nation!.wpExchange,
          totalCapRatio: 2,
        },
      },
    };
    // getBaseWpExchangeCap remains unmultiplied
    expect(
      getBaseWpExchangeCap(normSector, normState, adminRatio2.nation!.wpExchange)
    ).toBe(10700);
    // getWpExchangeStatus cap doubles
    const s2 = getWpExchangeStatus(pilot, adminRatio2, [normSector, capSector]);
    expect(s2.cap).toBe(643400);

    // Old save missing totalCapRatio defaults cleanly to 1.0
    const san = sanitizeNationConfig({ wpExchange: { rateCrPerWp: 20 } } as Partial<AdminConfig['nation']>);
    expect(san.wpExchange.totalCapRatio).toBe(1.0);
  });

  it('5) auto-cover pays a deficit even when exchange cap is 0 remaining and leaves pilot.wpExchange unchanged', () => {
    const admin = makeBfFixAdmin();
    admin.baseLife!.garrison.upkeepPerGearMonth = 400; // 2 GEAR -> 800 CR upkeep
    admin.baseLife!.garrison.supportUpkeepMonth = 0;
    admin.nation!.wpExchange = {
      rateCrPerWp: 20,
      normal: { base: 50, perLevel: 0, perTier: 0 },
      capital: { base: 50, perLevel: 0, perTier: 0 },
      totalCapRatio: 1,
      autoCoverDeficit: true,
    };

    const fresh = createFreshCampaignState('BfFix5', 'striker', () => 0.5);
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const baseStates: PilotAccount['baseStates'] = {};
    for (const n of getMapNodes()) {
      if (n.id === alliedId) {
        baseStates[n.id] = {
          ...fresh.pilot.baseStates[n.id],
          faction: 'allied',
          status: 'damaged',
          life: {
            tier: 1,
            pop: 0,
            supply: 80,
            score: 20,
            traits: [],
            fund: 0,
            fundWp: 100,
            garrison: { ready: 2, damagedUntil: [] },
            support: { ready: 0, damagedUntil: [] },
            buildings: [],
            lastUpdateDay: 0,
          },
        };
      } else {
        baseStates[n.id] = {
          ...fresh.pilot.baseStates[n.id],
          faction: 'hostile',
        };
      }
    }

    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 1,
      nationFund: 0,
      wpExchange: { month: 1, usedWp: 50 }, // 100% exhausted (cap = 50)
      baseStates,
    };

    expect(getWpExchangeStatus(pilot, admin).remaining).toBe(0);

    const tick = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      () => 0.5,
      admin.baseLife,
      admin.nation
    );

    // Covered full 800 CR deficit using 40 WP despite 0 remaining exchange cap
    expect(tick.pilot.baseStates[alliedId].life?.fundWp).toBe(60);
    expect(tick.pilot.baseStates[alliedId].life?.fund).toBe(0);
    expect(tick.upkeepPaid).toBe(800);
    expect(tick.desertedSectorIds).toEqual([]);
    // pilot.wpExchange left untouched
    expect(tick.pilot.wpExchange).toEqual({ month: 1, usedWp: 50 });
    expect(
      (tick.pilot.worldNews ?? []).some(
        (n) => n.kind === 'economy' && n.params?.type === 'wp_autocover'
      )
    ).toBe(true);
  });
});
