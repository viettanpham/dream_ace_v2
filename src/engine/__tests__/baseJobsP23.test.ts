import { describe, expect, it } from 'vitest';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { getMapNodes } from '../../data/maps';
import type {
  BaseLifeBuildingDef,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { computeMonthlyIncomeSplit } from '../baseEconomy';
import {
  applyMonthlyBaseJobsTick,
  computeWelfareCost,
  computeWelfareEffect,
  getBaseJobsView,
  getBuildingStaffing,
  setBaseTax,
  stepBaseAutoTaxForMonth,
} from '../baseJobs';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    mkFloor: 1,
    pop: 800_000,
    popCarry: 0,
    supply: 100,
    score: 20,
    traits: [],
    fund: 50_000,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function makeCfgWithCatalog(extraDefs?: BaseLifeBuildingDef[]): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  if (extraDefs && extraDefs.length > 0) {
    cfg.buildings.catalog = [...DEFAULT_BASE_BUILDINGS, ...extraDefs];
  }
  return cfg;
}

describe('P2-3 baseJobs engine', () => {
  it('1. Trạm cap 1.000.000, 7 buildings avg Lv6 at jobsPctPerLevel 1 -> 420.000 jobs, pop 800.000 -> unemployment 12.5%', () => {
    const defs: BaseLifeBuildingDef[] = Array.from({ length: 7 }, (_, i) => ({
      id: `test_job_b_${i + 1}`,
      nameVi: `Nhà ${i + 1}`,
      nameEn: `Facility ${i + 1}`,
      category: 'economy',
      jobGroup: 'trade',
      jobsPctPerLevel: 1,
      minTier: 1,
      capitalOnly: false,
      maxLevel: 15,
      costByLevel: [1000],
      effectsByLevel: [{}],
    }));
    const cfg = makeCfgWithCatalog(defs);
    const levels = [4, 5, 6, 6, 6, 7, 8]; // avg 6, sum 42
    const life = makeLife({
      tier: 2,
      mkFloor: 1,
      pop: 800_000,
      buildings: defs.map((d, idx) => ({
        id: d.id,
        level: levels[idx],
        doneDay: null,
      })),
    });

    const view = getBaseJobsView(life, 'outpost', cfg);
    expect(view.maxPop).toBe(1_000_000);
    expect(view.totalJobs).toBe(420_000);
    expect(view.workforce).toBe(480_000);
    expect(view.totalFilled).toBe(420_000);
    expect(view.unemployed).toBe(60_000);
    expect(view.unemploymentPct).toBe(12.5);
  });

  it('2. low workforce: every higher-priority building gets 30% minimum first, one extra building below minimum is stopped', () => {
    const defs: BaseLifeBuildingDef[] = [
      {
        id: 'test_core_b',
        nameVi: 'Lõi',
        nameEn: 'Core',
        category: 'core',
        jobGroup: 'service',
        jobsPctPerLevel: 10,
        minTier: 1,
        capitalOnly: false,
        maxLevel: 15,
        costByLevel: [1000],
        effectsByLevel: [{ incomePct: 10 }],
      },
      {
        id: 'test_mil_b',
        nameVi: 'Quân sự',
        nameEn: 'Military',
        category: 'military',
        jobGroup: 'military',
        jobsPctPerLevel: 10,
        minTier: 1,
        capitalOnly: false,
        maxLevel: 15,
        costByLevel: [1000],
        effectsByLevel: [{ defPct: 15 }],
      },
      {
        id: 'test_other_b',
        nameVi: 'Thương mại',
        nameEn: 'Trade',
        category: 'economy',
        jobGroup: 'trade',
        jobsPctPerLevel: 10,
        minTier: 1,
        capitalOnly: false,
        maxLevel: 15,
        costByLevel: [1000],
        effectsByLevel: [{ incomePct: 20 }],
      },
    ];
    const cfg = makeCfgWithCatalog(defs);
    // maxPop = 1_000_000 -> each Lv1 building needs 100_000 jobs, minStaff (30%) = 30_000.
    // pop = 125_000 -> workforce (60%) = 75_000: enough for 2 minimums (60_000), not 3 (90_000).
    const life = makeLife({
      tier: 2,
      mkFloor: 1,
      pop: 125_000,
      buildings: defs.map((d) => ({ id: d.id, level: 1, doneDay: null })),
    });

    const view = getBaseJobsView(life, 'outpost', cfg);
    expect(view.workforce).toBe(75_000);
    expect(view.byBuildingId.test_core_b.stopped).toBe(false);
    expect(view.byBuildingId.test_core_b.filled).toBeGreaterThanOrEqual(30_000);
    expect(view.byBuildingId.test_mil_b.stopped).toBe(false);
    expect(view.byBuildingId.test_mil_b.filled).toBeGreaterThanOrEqual(30_000);

    const extra = getBuildingStaffing(life, 'test_other_b', cfg, 'outpost');
    expect(extra?.stopped).toBe(true);
    expect(extra?.filled).toBe(0);
    expect(extra?.ratio).toBe(0);
    expect(view.stoppedBuildings).toEqual(['test_other_b']);
    expect(view.groups.trade.output).toBe(0);

    // Stopped building's non-housing/defence effects (incomePct) are disabled.
    const mods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: life.tier,
        mkFloor: life.mkFloor,
        pop: life.pop,
        buildings: life.buildings.map((b) => ({ id: b.id, level: b.level })),
      },
      cfg
    );
    expect(mods.defPct).toBe(15);
    // test_core_b (running at ratio 0.375) contributes ~3.75%, test_other_b (stopped) contributes 0%.
    expect(mods.incomePct).toBeLessThan(110);
  });

  it('3. 300.000 trade workers x 25/1000 x 10% = 750 CR added before split; jobs.enabled false keeps income identical', () => {
    const tradeDef: BaseLifeBuildingDef = {
      id: 'test_trade_hub',
      nameVi: 'Chợ thử',
      nameEn: 'Test Market',
      category: 'economy',
      jobGroup: 'trade',
      jobsPctPerLevel: 10,
      minTier: 1,
      capitalOnly: false,
      maxLevel: 15,
      costByLevel: [1000],
      effectsByLevel: [{}],
    };
    const cfgOn = makeCfgWithCatalog([tradeDef]);
    const cfgOff = makeCfgWithCatalog([tradeDef]);
    cfgOff.jobs = { ...cfgOff.jobs!, enabled: false };

    const life = makeLife({
      tier: 2,
      mkFloor: 1,
      pop: 800_000, // workforce 480_000 >= 300_000 jobs
      buildings: [{ id: 'test_trade_hub', level: 3, doneDay: null }], // 3 * 10% * 1_000_000 = 300_000 jobs
    });

    const view = getBaseJobsView(life, 'outpost', cfgOn);
    expect(view.groups.trade.filled).toBe(300_000);
    expect(view.groups.trade.output).toBe(7_500);
    expect(view.taxIncome).toBe(750);

    const sector: SectorDefinition = {
      ...getMapNodes()[0],
      id: 'sec_test_trade',
      baseType: 'outpost',
      monthlyCredits: 1000,
      monthlyWarPoints: 10,
    };
    const baseStates: Record<string, BaseRuntimeState> = {
      [sector.id]: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life,
      },
    };

    const splitOff = computeMonthlyIncomeSplit(baseStates, cfgOff, [sector], 'allied');
    const splitOn = computeMonthlyIncomeSplit(baseStates, cfgOn, [sector], 'allied');

    const totalOff =
      splitOff.baseFundEarned +
      splitOff.nationFundEarned +
      splitOff.commanderCreditsEarned;
    const totalOn =
      splitOn.baseFundEarned +
      splitOn.nationFundEarned +
      splitOn.commanderCreditsEarned;

    expect(totalOn - totalOff).toBe(750);
    // Added BEFORE split (70/25/5 default): base share increases by ~525 CR
    expect(splitOn.baseFundEarned - splitOff.baseFundEarned).toBe(
      Math.round((750 * cfgOn.economy.splitBasePct) / 100)
    );
  });

  it('4. manual tax 80% allowed with warning flag, government auto tax never exceeds 30%', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const life = makeLife({
      fund: 0,
      score: 10,
      taxAuto: {
        mining: 30,
        industry: 30,
        trade: 30,
        service: 30,
        leisure: 30,
        research: 30,
        military: 30,
      },
    });
    const pilot = {
      baseStates: {
        sec_tax: { faction: 'allied', status: 'operational', life },
      },
    } as unknown as PilotAccount;

    const manualRes = setBaseTax(pilot, 'sec_tax', 'trade', 80, cfg);
    expect(manualRes.ok).toBe(true);
    expect(manualRes.rate).toBe(80);
    expect(manualRes.heavyWarn).toBe(true);

    const viewAfterManual = getBaseJobsView(
      manualRes.pilot.baseStates!.sec_tax.life,
      'outpost',
      cfg
    );
    expect(viewAfterManual.groups.trade.mode).toBe('manual');
    expect(viewAfterManual.groups.trade.rate).toBe(80);
    expect(viewAfterManual.groups.trade.heavyWarn).toBe(true);
    expect(viewAfterManual.heavyTaxGroups).toContain('trade');

    // Try raising auto tax when happiness is very high (95) and fund is 0
    const nextAuto = stepBaseAutoTaxForMonth(
      manualRes.pilot.baseStates!.sec_tax.life!,
      cfg,
      10_000,
      { happiness: 95 }
    );
    for (const rate of Object.values(nextAuto)) {
      expect(rate).toBeLessThanOrEqual(30);
    }
  });

  it('5. welfare 200% cancels 100% of penalty and costs 2x, An sinh xã hội halves base cost', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const eff100 = computeWelfareEffect(100, cfg, 0);
    const eff200 = computeWelfareEffect(200, cfg, 0);
    expect(eff100.cancelPct).toBe(50);
    expect(eff100.penaltyMultiplier).toBe(0.5);
    expect(eff200.cancelPct).toBe(100);
    expect(eff200.penaltyMultiplier).toBe(0);

    const cost100 = computeWelfareCost(100_000, 100, cfg, 0);
    const cost200 = computeWelfareCost(100_000, 200, cfg, 0);
    expect(cost100.totalCost).toBe(500);
    expect(cost200.totalCost).toBe(1_000);
    expect(cost200.totalCost).toBe(cost100.totalCost * 2);

    // Run monthly tick with & without 'an_sinh_xa_hoi' policy active
    const sector: SectorDefinition = {
      ...getMapNodes()[0],
      id: 'sec_welfare',
      baseType: 'outpost',
    };
    const life = makeLife({
      tier: 2,
      mkFloor: 1,
      pop: 200_000, // workforce = 120_000, 0 buildings -> unemployed = 120_000
      fund: 10_000,
      welfareLevelPct: 200,
      welfareManual: true,
    });
    const basePilot = {
      nationFund: 20_000,
      nationLedger: [],
      baseStates: {
        [sector.id]: { faction: 'allied', status: 'operational', life },
      },
      nationPolicies: {
        slots: { posture: [null], domestic: [null, null] },
        cooldownUntilMonth: {},
        lastChangedMonth: {},
      },
    } as unknown as PilotAccount;

    const withoutPolicy = applyMonthlyBaseJobsTick(
      basePilot,
      1,
      30,
      { baseLife: cfg, nation: DEFAULT_NATION_CONFIG },
      [sector]
    );
    const pilotWithPolicy = {
      ...basePilot,
      nationPolicies: {
        slots: { posture: [null], domestic: ['an_sinh_xa_hoi', null] },
        cooldownUntilMonth: {},
        lastChangedMonth: {},
      },
    } as unknown as PilotAccount;
    const withPolicy = applyMonthlyBaseJobsTick(
      pilotWithPolicy,
      1,
      30,
      { baseLife: cfg, nation: DEFAULT_NATION_CONFIG },
      [sector]
    );

    const baseCostWithout =
      withoutPolicy.pilot.baseStates![sector.id].life!.lastJobsMonth!.welfareCost;
    const baseCostWith =
      withPolicy.pilot.baseStates![sector.id].life!.lastJobsMonth!.welfareCost;

    expect(baseCostWithout).toBe(1_200);
    expect(baseCostWith).toBe(600);
    expect(withPolicy.totalNationWelfareCost).toBe(600);
    expect(withPolicy.pilot.nationFund).toBe(20_000 - 600);
    expect(
      withPolicy.pilot.nationLedger?.some(
        (e) => e.kind === 'welfare' && e.amount === -600
      )
    ).toBe(true);
  });
});
