import { describe, expect, it } from 'vitest';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
} from '../../types/game';
import { createDefaultAdminConfig } from '../migration';
import { DEFAULT_BASE_LIFE_NANO } from '../baseLifeConfig';
import { applyBattleFund } from '../battleFund';
import {
  applyMonthlyNanoMaterial,
  computeBattleNmLoot,
  exchangeAtMarket,
  type NanoLaneInput,
  type NanoNodeInput,
} from '../nanoMaterial';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 100_000,
    popCarry: 0,
    supply: 80,
    score: 10,
    traits: [],
    fund: 10_000,
    fundWp: 0,
    nmStock: 0,
    garrison: { ready: 2, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeBase(
  lifeOverrides: Partial<BaseLifeState> = {},
  baseOverrides: Partial<BaseRuntimeState> = {}
): BaseRuntimeState {
  return {
    faction: 'allied',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
    life: makeLife(lifeOverrides),
    ...baseOverrides,
  };
}

function makePilot(
  baseStates: PilotAccount['baseStates'],
  overrides: Partial<PilotAccount> = {}
): PilotAccount {
  return {
    id: 'p_test',
    name: 'TestPilot',
    credits: 7_777,
    warPoints: 88,
    campaignMonth: 3,
    nationFund: 0,
    nationWp: 0,
    nationLedger: [],
    worldClock: { worldDay: 90, month: 3 },
    baseStates,
    ...overrides,
  } as unknown as PilotAccount;
}

describe('P2-2 Vật liệu nano (NM)', () => {
  it('1. Mining with trait Mỏ quặng giàu + mining_station gives x2.0 (additive +50% + +50%)', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const pilot = makePilot({
      mine_bonus: makeBase({
        traits: ['mo_quang_giau'],
        buildings: [{ id: 'mo_khai_thac', level: 1, doneDay: null }],
      }),
      mine_plain: makeBase({
        traits: [],
        buildings: [{ id: 'mo_khai_thac', level: 1, doneDay: null }],
      }),
    });
    const nodes: NanoNodeInput[] = [
      { id: 'mine_bonus', baseType: 'mining_station' },
      { id: 'mine_plain', baseType: 'outpost' },
    ];

    const res = applyMonthlyNanoMaterial(pilot, 3, 90, admin, nodes, undefined, []);
    const minedBonus = res.pilot.baseStates.mine_bonus.life?.lastNmMonth?.mined ?? 0;
    const minedPlain = res.pilot.baseStates.mine_plain.life?.lastNmMonth?.mined ?? 0;

    expect(minedPlain).toBe(1_000);
    expect(minedBonus).toBe(2_000);
    expect(minedBonus / minedPlain).toBe(2);
    expect(res.pilot.baseStates.mine_bonus.life?.nmStock).toBe(2_000);
  });

  it('2. Overflow above NM storage cap is auto-sold at Chợ with fee paid to the nation', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const pilot = makePilot({
      base_a: makeBase({
        fund: 0,
        nmStock: 199_500,
        buildings: [{ id: 'mo_khai_thac', level: 1, doneDay: null }],
      }),
    });
    const nodes: NanoNodeInput[] = [{ id: 'base_a', baseType: 'outpost' }];

    const res = applyMonthlyNanoMaterial(pilot, 3, 90, admin, nodes, undefined, []);
    const lifeAfter = res.pilot.baseStates.base_a.life!;

    expect(lifeAfter.nmStock).toBe(200_000);
    expect(lifeAfter.fund).toBe(22_500);
    expect(res.pilot.nationFund).toBe(2_500);
    expect(lifeAfter.lastNmMonth?.mined).toBe(1_000);
    expect(lifeAfter.lastNmMonth?.sold).toBe(500);
    expect(
      (res.pilot.nationLedger ?? []).some(
        (e) => e.kind === 'market_fee' && e.amount === 2_500 && e.sectorId === 'base_a'
      )
    ).toBe(true);
  });

  it('3. Battle loot: 4 enemies Lv50 with fixed rng rolling 3 yields 600 NM before share', () => {
    const fixedRng3 = () => 1 / 3;
    const rawLoot = computeBattleNmLoot(
      [50, 50, 50, 50],
      DEFAULT_BASE_LIFE_NANO,
      fixedRng3
    );
    expect(rawLoot).toBe(600);

    const admin: AdminConfig = createDefaultAdminConfig();
    admin.nation!.battleFund.shareByKind.assault = {
      crMin: 50,
      crMax: 50,
      wpMin: 50,
      wpMax: 50,
    };
    const pilot = makePilot({
      sec_1: makeBase({ nmStock: 0 }),
    });

    const bf = applyBattleFund(
      pilot,
      {
        sectorId: 'sec_1',
        kind: 'assault',
        valueCr: 1_000,
        valueWp: 100,
        won: true,
        retreated: false,
        enemyLevels: [50, 50, 50, 50],
      },
      admin,
      fixedRng3
    );

    expect(bf.summary?.nm).toBe(300);
    expect(bf.pilot.baseStates.sec_1.life?.nmStock).toBe(300);
    expect(bf.pilot.baseStates.sec_1.life?.lastNmMonth?.loot).toBe(300);
  });

  it('4. Chợ exchange: 1.000 NM -> 45.000 CR to base and 5.000 CR fee to nation, chỉ huy wallet untouched', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const pilot = makePilot({
      base_mkt: makeBase({ fund: 0, nmStock: 1_000 }),
    });

    const res = exchangeAtMarket(
      pilot,
      'base_mkt',
      'nm',
      'cr',
      1_000,
      'chi_huy',
      admin
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.received).toBe(45_000);
    expect(res.fee).toBe(5_000);
    expect(res.pilot.baseStates.base_mkt.life?.nmStock).toBe(0);
    expect(res.pilot.baseStates.base_mkt.life?.fund).toBe(45_000);
    expect(res.pilot.nationFund).toBe(5_000);
    expect(res.pilot.baseStates.base_mkt.life?.lastNmMonth?.sold).toBe(1_000);
    expect(
      (res.pilot.nationLedger ?? []).some(
        (e) => e.kind === 'market_fee' && e.amount === 5_000
      )
    ).toBe(true);
    expect(res.pilot.credits).toBe(7_777);
    expect(res.pilot.warPoints).toBe(88);
  });

  it('5. Starving base is served by the nearest bậc II warehouse (2 hops), not the stockless neighbour', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const pilot = makePilot({
      wh_2hop: makeBase({
        nmStock: 50_000_000_000,
        supply: 80,
        buildings: [{ id: 'kho_tiep_te', level: 4, doneDay: null }],
      }),
      empty_1hop: makeBase({
        nmStock: 0,
        supply: 30,
        buildings: [{ id: 'kho_tiep_te', level: 4, doneDay: null }],
      }),
      starving: makeBase({
        nmStock: 10_000,
        supply: 20,
        buildings: [],
      }),
    });
    const nodes: NanoNodeInput[] = [
      { id: 'wh_2hop', baseType: 'capital' },
      { id: 'empty_1hop', baseType: 'outpost' },
      { id: 'starving', baseType: 'outpost' },
    ];
    const lanes: NanoLaneInput[] = [
      { from: 'wh_2hop', to: 'empty_1hop' },
      { from: 'empty_1hop', to: 'starving' },
    ];

    const res = applyMonthlyNanoMaterial(
      pilot,
      3,
      90,
      admin,
      nodes,
      undefined,
      lanes
    );

    const starvingLife = res.pilot.baseStates.starving.life!;
    const whLife = res.pilot.baseStates.wh_2hop.life!;

    expect(starvingLife.nmStock).toBe(60_000);
    expect(starvingLife.lastNmMonth?.shared).toBe(50_000);
    expect(starvingLife.supply).toBe(28);
    expect(whLife.nmStock).toBeLessThan(50_000_000_000);
    expect(whLife.lastNmMonth?.shared).toBeLessThanOrEqual(-50_000);
    expect(res.worldNews.length).toBe(1);
    expect(res.worldNews[0].params?.type).toBe('nm_share');
    expect(res.sharedByFaction.allied.nm).toBeGreaterThanOrEqual(50_000);
    expect(res.sharedByFaction.allied.supply).toBe(8);
  });
});
