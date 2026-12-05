import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getSectorName, translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount, SectorDefinition } from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { applyMonthlyBaseEconomy } from '../baseEconomy';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  applyExchangeNationWp,
  getBaseWpExchangeCap,
  getWpExchangeStatus,
} from '../battleFund';
import { advanceCampaignMonth } from '../mapWorld';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeAdmin(overrides?: {
  wpExchangeSwitch?: boolean;
  autoCoverDeficit?: boolean;
  rateCrPerWp?: number;
  economySwitch?: boolean;
}): AdminConfig {
  const admin = createDefaultAdminConfig();
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = true;
  baseLife.switches.economy = overrides?.economySwitch ?? true;
  baseLife.switches.garrison = true;
  baseLife.switches.clashes = false;
  baseLife.switches.traits = false;
  baseLife.switches.buildings = false;

  const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
  nation.switches.wpExchange = overrides?.wpExchangeSwitch ?? true;
  if (overrides?.autoCoverDeficit !== undefined) {
    nation.wpExchange.autoCoverDeficit = overrides.autoCoverDeficit;
  }
  if (overrides?.rateCrPerWp !== undefined) {
    nation.wpExchange.rateCrPerWp = overrides.rateCrPerWp;
  }

  return {
    ...admin,
    baseLife,
    nation,
  };
}

describe('TASK BATTLE-FUND-b — WP->CR exchange & auto-cover', () => {
  it('1) cap sum normal + capital from a fixture (life.tier vs startTierByType)', () => {
    const admin = makeAdmin();
    const fresh = createFreshCampaignState('BfundbCap', 'striker', () => 0.5);
    const fixtureNodes: Array<Pick<SectorDefinition, 'id' | 'baseType' | 'baseLevel' | 'initialFaction'>> = [
      { id: 'f_cap', baseType: 'capital', baseLevel: 5, initialFaction: 'allied' },
      { id: 'f_norm', baseType: 'colony', baseLevel: 3, initialFaction: 'allied' },
      { id: 'f_hostile', baseType: 'fortress', baseLevel: 4, initialFaction: 'hostile' },
    ];
    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 2,
      nationWp: 1200,
      wpExchange: { month: 2, usedWp: 300 },
      baseStates: {
        f_cap: {
          faction: 'allied',
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
        },
        f_norm: {
          faction: 'allied',
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
          life: {
            tier: 3,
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
        },
        f_hostile: {
          faction: 'hostile',
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
        },
      },
    };

    // f_cap (no life -> startTierByType.capital = 5): 3000 + 100*5 + 1000*5 = 8500
    expect(
      getBaseWpExchangeCap(fixtureNodes[0], pilot.baseStates.f_cap, admin.nation!.wpExchange)
    ).toBe(8500);
    // f_norm (life.tier = 3): 300 + 20*3 + 100*3 = 660
    expect(
      getBaseWpExchangeCap(fixtureNodes[1], pilot.baseStates.f_norm, admin.nation!.wpExchange)
    ).toBe(660);

    const status = getWpExchangeStatus(
      pilot,
      admin,
      fixtureNodes as unknown as SectorDefinition[]
    );
    expect(status).toEqual({
      cap: 9160,
      used: 300,
      remaining: 8860,
      rate: 20,
      nationWp: 1200,
    });

    // Different month in wpExchange -> used resets to 0
    const nextMonthStatus = getWpExchangeStatus(
      { ...pilot, campaignMonth: 3 },
      admin,
      fixtureNodes as unknown as SectorDefinition[]
    );
    expect(nextMonthStatus.used).toBe(0);
    expect(nextMonthStatus.remaining).toBe(9160);
  });

  it('2) exchange clamps to remaining and to nationWp, writes CR+WP ledger, cap resets next month', () => {
    const adminOff = makeAdmin({ wpExchangeSwitch: false });
    const adminOn = makeAdmin({ wpExchangeSwitch: true, rateCrPerWp: 20 });
    adminOn.nation!.wpExchange = {
      rateCrPerWp: 20,
      normal: { base: 100, perLevel: 0, perTier: 0 },
      capital: { base: 100, perLevel: 0, perTier: 0 },
      autoCoverDeficit: true,
    };

    const fresh = createFreshCampaignState('BfundbEx', 'striker', () => 0.5);
    const alliedNodes = getMapNodes().filter(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    );
    // Cap = 100 per allied base; pin exactly 1 allied base -> cap = 100
    const onlyAlliedId = alliedNodes[0].id;
    const baseStates = { ...fresh.pilot.baseStates };
    for (const n of getMapNodes()) {
      baseStates[n.id] = {
        ...baseStates[n.id],
        faction: n.id === onlyAlliedId ? 'allied' : 'hostile',
      };
    }

    const pilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 1,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 12 },
      nationFund: 500,
      nationWp: 150,
      baseStates,
    };

    // Switch off / bad amount / no_wp guards
    useGameStore.setState({ pilot, adminConfig: adminOff });
    expect(useGameStore.getState().exchangeNationWp(50)).toEqual({
      ok: false,
      reason: 'switch_off',
    });

    useGameStore.setState({ pilot, adminConfig: adminOn });
    expect(useGameStore.getState().exchangeNationWp(0)).toEqual({
      ok: false,
      reason: 'bad_amount',
    });
    expect(
      applyExchangeNationWp({ ...pilot, nationWp: 0 }, 10, adminOn)
    ).toMatchObject({ ok: false, reason: 'no_wp' });

    // Request 200 WP when nationWp=150 and cap=100 -> clamps to remaining (100)
    const r1 = useGameStore.getState().exchangeNationWp(200);
    expect(r1).toEqual({
      ok: true,
      wpSpent: 100,
      crGained: 2000,
      remaining: 0,
    });
    const after1 = useGameStore.getState().pilot;
    expect(after1.nationWp).toBe(50);
    expect(after1.nationFund).toBe(2500);
    expect(after1.wpExchange).toEqual({ month: 1, usedWp: 100 });
    expect(after1.nationLedger).toEqual([
      { day: 12, kind: 'wp_exchange', amount: 2000 },
      { day: 12, kind: 'wp_exchange', amount: -100, currency: 'wp' },
    ]);

    // Cap now 0 -> cap_reached
    expect(useGameStore.getState().exchangeNationWp(10)).toEqual({
      ok: false,
      reason: 'cap_reached',
      remaining: 0,
    });

    // Next month resets cap: request 100 when nationWp=50 -> clamps to nationWp (50)
    useGameStore.setState({
      pilot: { ...after1, campaignMonth: 2 },
      adminConfig: adminOn,
    });
    const r2 = useGameStore.getState().exchangeNationWp(100);
    expect(r2).toEqual({
      ok: true,
      wpSpent: 50,
      crGained: 1000,
      remaining: 50,
    });
    const after2 = useGameStore.getState().pilot;
    expect(after2.nationWp).toBe(0);
    expect(after2.nationFund).toBe(3500);
    expect(after2.wpExchange).toEqual({ month: 2, usedWp: 50 });
  });

  it('3) auto-cover pays a deficit before subsidy (keeps excess CR, counts in wpExchange.usedWp, emits economy news)', () => {
    const admin = makeAdmin({ wpExchangeSwitch: true, autoCoverDeficit: true, rateCrPerWp: 20 });
    admin.baseLife!.garrison.upkeepPerGearMonth = 395; // 2 GEAR -> upkeep 790
    admin.baseLife!.garrison.supportUpkeepMonth = 0;
    admin.nation!.wpExchange = {
      rateCrPerWp: 20,
      normal: { base: 300, perLevel: 0, perTier: 0 },
      capital: { base: 300, perLevel: 0, perTier: 0 },
      autoCoverDeficit: true,
    };

    const fresh = createFreshCampaignState('BfundbAuto', 'striker', () => 0.5);
    const alliedNode = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!;
    const baseStates: PilotAccount['baseStates'] = {};
    for (const n of getMapNodes()) {
      if (n.id === alliedNode.id) {
        baseStates[n.id] = {
          ...fresh.pilot.baseStates[n.id],
          faction: 'allied',
          status: 'damaged', // no monthly income -> pure 790 CR deficit
          life: {
            tier: 1,
            pop: 0,
            supply: 80,
            score: 20,
            traits: [],
            fund: 0,
            fundWp: 60,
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

    // 790 CR deficit -> ceil(790/20) = 40 WP converted to 800 CR; pays 790 CR upkeep; 10 CR excess stays in life.fund; 0 subsidy
    const econRes = applyMonthlyBaseEconomy(
      baseStates,
      baseStates,
      10000,
      30,
      admin.baseLife,
      getMapNodes(),
      admin.nation,
      2,
      { month: 2, usedWp: 10 }
    );
    const lifeAfter = econRes.baseStates[alliedNode.id].life!;
    expect(lifeAfter.fundWp).toBe(20);
    expect(lifeAfter.fund).toBe(10);
    expect(econRes.subsidyPaid).toBe(0);
    expect(econRes.nationFund).toBe(10000);
    expect(econRes.upkeepPaid).toBe(790);
    expect(econRes.desertedSectorIds).toEqual([]);
    expect(econRes.wpExchange).toEqual({ month: 2, usedWp: 50 });

    const autoNews = econRes.news.find(
      (n) => n.kind === 'economy' && n.params?.type === 'wp_autocover'
    );
    expect(autoNews).toBeDefined();
    const formatted = formatWorldNewsEntry(autoNews!, {
      lang: 'vi',
      t: (k, p) => translate('vi', k, p),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(formatted).toContain(
      `${getSectorName('vi', alliedNode.id)} đổi 40 WP → 800 CR để trả lương đồn trú`
    );
  });

  it('4) switch off -> month tick identical to baseline for a fixed seed', () => {
    const fresh = createFreshCampaignState('BfundbOff', 'striker', () => 0.42);
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.economy = true;

    const offNationA = cloneNationConfig(DEFAULT_NATION_CONFIG);
    const offNationB = cloneNationConfig(DEFAULT_NATION_CONFIG);
    offNationB.switches.wpExchange = false;
    offNationB.wpExchange.autoCoverDeficit = true;

    // Seed fundWp on allied base while switch is OFF -> untouched
    const alliedId = getMapNodes().find(
      (n) => (fresh.pilot.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied'
    )!.id;
    const seededPilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedId]: {
          ...fresh.pilot.baseStates[alliedId],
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
        },
      },
    };

    const mA = advanceCampaignMonth(
      seededPilot,
      10,
      undefined,
      undefined,
      () => 0.37,
      lifeCfg,
      offNationA
    );
    const mB = advanceCampaignMonth(
      seededPilot,
      10,
      undefined,
      undefined,
      () => 0.37,
      lifeCfg,
      offNationB
    );
    expect(mB.pilot).toEqual(mA.pilot);
    expect(mB.pilot.wpExchange).toBeUndefined();
    expect(mB.pilot.baseStates[alliedId].life?.fundWp).toBe(100);
  });
});
