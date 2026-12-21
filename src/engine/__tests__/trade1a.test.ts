import { describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import {
  applyMonthlyBaseEconomy,
  applyMonthlyEnemyEconomy,
  computeMonthlyIncomeSplit,
} from '../baseEconomy';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { advanceCampaignMonth } from '../mapWorld';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';
import { computeMonthlyTradeRoutes } from '../tradeRoutes';
import type {
  BaseFaction,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';

function createInitialPilot(name: string): PilotAccount {
  useGameStore.getState().startCampaign(name, 'striker');
  return useGameStore.getState().pilot;
}

function makeSector(
  id: string,
  baseType: BaseType,
  initialFaction: BaseFaction = 'allied'
): SectorDefinition {
  return {
    id,
    name: id,
    regionCode: id.toUpperCase(),
    baseType,
    tokenShape: 'round',
    baseLevel: 1,
    initialFaction,
    mapPos: { x: 0, y: 0 },
    difficulty: 'Standard',
    levelOffset: 0,
    squadSize: 4,
    enemyCount: 4,
    hasBoss: false,
    expMultiplier: 1,
    creditsMultiplier: 1,
    monthlyCredits: 1000,
    monthlyWarPoints: 10,
    repairCost: 500,
    repairMonths: 1,
    npcs: [],
    alliedGarrison: [],
    hostileGarrison: [],
    description: id,
  };
}

function makeLife(score = 0): BaseLifeState {
  return {
    tier: 1,
    pop: 100,
    supply: 100,
    security: score,
    score,
    fund: 0,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
  };
}

function makeBaseState(
  faction: BaseFaction = 'allied',
  opts?: { score?: number; underAttack?: boolean }
): BaseRuntimeState {
  return {
    faction,
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: opts?.underAttack ?? false,
    attackCountdownMonths: opts?.underAttack ? 1 : 0,
    attackFromSectorId: null,
    siegeShield: 100,
    siegeHp: 100,
    life: makeLife(opts?.score ?? 0),
  };
}

function makeLinearChain(
  faction: BaseFaction = 'allied',
  overrides?: Record<string, { score?: number; underAttack?: boolean }>
) {
  const nodes: SectorDefinition[] = [
    makeSector('n_trade', 'trade_station', faction),
    makeSector('n_mid1', 'outpost', faction),
    makeSector('n_mid2', 'outpost', faction),
    makeSector('n_cap', 'capital', faction),
  ];
  const adj: Record<string, string[]> = {
    n_trade: ['n_mid1'],
    n_mid1: ['n_trade', 'n_mid2'],
    n_mid2: ['n_mid1', 'n_cap'],
    n_cap: ['n_mid2'],
  };
  const states: Record<string, BaseRuntimeState> = {};
  for (const n of nodes) {
    states[n.id] = makeBaseState(faction, overrides?.[n.id]);
  }
  return {
    nodes,
    states,
    getNeighbours: (id: string) => adj[id] ?? [],
  };
}

describe('TASK TRADE-1a — trade routes', () => {
  it('1) two trade nodes 3 hops apart form one backbone route with exact value', () => {
    const { nodes, states, getNeighbours } = makeLinearChain('allied');
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.economy = true;

    const res = computeMonthlyTradeRoutes({
      preTickBaseStates: states,
      month: 2,
      baseLifeCfg: cfg,
      nodes,
      getNeighbours,
    });

    const backbones = res.allied.routes.filter((r) => r.kind === 'backbone');
    expect(backbones).toHaveLength(1);
    const route = backbones[0];
    expect(route.path.length - 1).toBe(3);
    expect(route.status).toBe('ok');
    // (800 + 3 * 200) * 150% = 2100
    expect(route.value).toBe(2100);
    expect(route.path).toEqual(['n_cap', 'n_mid2', 'n_mid1', 'n_trade']);
  });

  it('2) a danger band on the path halves the route value', () => {
    const { nodes, states, getNeighbours } = makeLinearChain('allied', {
      n_mid1: { score: 65 }, // 'nguy_hiem' band -> 50%
    });
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.economy = true;

    const res = computeMonthlyTradeRoutes({
      preTickBaseStates: states,
      month: 2,
      baseLifeCfg: cfg,
      nodes,
      getNeighbours,
    });

    const backbone = res.allied.routes.find((r) => r.kind === 'backbone')!;
    expect(backbone).toBeDefined();
    expect(backbone.value).toBe(1050);
    expect(backbone.status).toBe('reduced');
    expect(backbone.reason).toBe('security');
  });

  it('3) a raid on a base along the path blocks the route (0 CR)', () => {
    const { nodes, states, getNeighbours } = makeLinearChain('allied', {
      n_mid2: { underAttack: true },
    });
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.economy = true;

    const res = computeMonthlyTradeRoutes({
      preTickBaseStates: states,
      month: 2,
      baseLifeCfg: cfg,
      nodes,
      getNeighbours,
      raidedSectorIds: ['n_mid2'],
    });

    const backbone = res.allied.routes.find((r) => r.kind === 'backbone')!;
    expect(backbone).toBeDefined();
    expect(backbone.value).toBe(0);
    expect(backbone.status).toBe('blocked');
    expect(backbone.reason).toBe('raid');
  });

  it('4) hostile trade routes add income to the enemy side, not allied', () => {
    const { nodes, states, getNeighbours } = makeLinearChain('hostile');
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.economy = true;
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    if (nationCfg.enemy.economy) {
      nationCfg.enemy.economy.enabled = true;
      nationCfg.enemy.economy.incomeMultPct = 100;
    }

    const tradeRes = computeMonthlyTradeRoutes({
      preTickBaseStates: states,
      month: 2,
      baseLifeCfg: cfg,
      nodes,
      getNeighbours,
    });
    expect(tradeRes.allied.totalCredits).toBe(0);
    expect(tradeRes.hostile.totalCredits).toBeGreaterThan(0);

    const pilot = createInitialPilot('TradeHostile');
    pilot.baseStates = states;
    if (pilot.enemyFaction) {
      pilot.enemyFaction = {
        ...pilot.enemyFaction,
        fund: 0,
        fundCr: 0,
      };
    }

    const foeWithout = applyMonthlyEnemyEconomy(
      pilot,
      states,
      2,
      30,
      cfg,
      nationCfg,
      nodes
    );
    const foeWith = applyMonthlyEnemyEconomy(
      pilot,
      states,
      2,
      30,
      cfg,
      nationCfg,
      nodes,
      undefined,
      undefined,
      tradeRes.hostile.perBaseCredits
    );
    const alliedEcon = applyMonthlyBaseEconomy(
      states,
      states,
      0,
      30,
      cfg,
      nodes,
      nationCfg,
      pilot,
      undefined,
      tradeRes.allied.perBaseCredits
    );

    expect(foeWith.income - foeWithout.income).toBe(
      tradeRes.hostile.totalCredits
    );
    expect(alliedEcon.nationFundEarned).toBe(0);
    expect(alliedEcon.commanderCreditsEarned).toBe(0);
  });

  it('5) trade.enabled = false produces identical monthly income to no trade bonus', () => {
    const pilot = createInitialPilot('TradeDisabledCheck');
    const cfgDisabled = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfgDisabled.switches.economy = true;
    cfgDisabled.switches.life = true;
    cfgDisabled.switches.buildings = false;
    cfgDisabled.trade!.enabled = false;

    const cfgEnabled = cloneBaseLifeConfig(cfgDisabled);
    cfgEnabled.trade!.enabled = true;

    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = false;
    nationCfg.switches.policies = false;
    nationCfg.switches.enemyLeaders = false;

    const fixedRng = () => 0.99;
    const noRaidSiege = {
      raid: { enabled: false, shieldDamage: 0, hpDamage: 0 },
    };
    const summaryDisabled = advanceCampaignMonth(
      pilot,
      10,
      noRaidSiege,
      undefined,
      fixedRng,
      cfgDisabled,
      nationCfg
    );
    const summaryEnabled = advanceCampaignMonth(
      pilot,
      10,
      noRaidSiege,
      undefined,
      fixedRng,
      cfgEnabled,
      nationCfg
    );

    const directSplitNoTrade = computeMonthlyIncomeSplit(
      pilot.baseStates,
      cfgDisabled,
      undefined,
      'allied',
      undefined
    );
    const tradeWhenDisabled = computeMonthlyTradeRoutes({
      preTickBaseStates: pilot.baseStates,
      month: 2,
      baseLifeCfg: cfgDisabled,
    });
    const directSplitWithDisabled = computeMonthlyIncomeSplit(
      pilot.baseStates,
      cfgDisabled,
      undefined,
      'allied',
      tradeWhenDisabled.allied.perBaseCredits
    );

    expect(tradeWhenDisabled.enabled).toBe(false);
    expect(summaryDisabled.pilot.tradeRoutes).toBeUndefined();
    expect(directSplitWithDisabled.nationFundEarned).toBe(
      directSplitNoTrade.nationFundEarned
    );
    expect(directSplitWithDisabled.commanderCreditsEarned).toBe(
      directSplitNoTrade.commanderCreditsEarned
    );
    expect(directSplitWithDisabled.baseFundEarned).toBe(
      directSplitNoTrade.baseFundEarned
    );
    if ((summaryEnabled.pilot.tradeRoutes?.routes.length ?? 0) > 0) {
      expect(summaryEnabled.pilot.credits).toBeGreaterThanOrEqual(
        summaryDisabled.pilot.credits
      );
    }
  });
});
