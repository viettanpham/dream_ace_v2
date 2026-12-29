import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
  PilotAccount,
} from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import {
  formatGovAidLine,
  getBaseGovLine,
  runBaseGovernment,
} from '../baseGovernment';
import { initBaseLife, sanitizeBaseLifeState } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { getBaseEffectivePopCap } from '../capitalScale';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  DEFAULT_WORLD_TIME_CONFIG,
} from '../migration';
import { getBaseCampCapacity } from '../refugeeCamp';

function makeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.buildings = true;
  cfg.switches.economy = true;
  cfg.autoBuild = {
    ...cfg.autoBuild!,
    enabled: true,
    everyDays: 5,
    policy: {
      enabled: true,
      emergencySupply: 15,
      emergencySiegeHpPct: 50,
      emergencyReserveMonths: 1,
      emergencyCooldownDays: 5,
      overrideMinDays: 1,
      holdDaysMigrated: true,
    },
    aid: {
      enabled: true,
      budgetPctPerMonth: 5,
      emergencyBudgetPctPerMonth: 5,
      peacePolicyBonusPct: 50,
      essentialLevel: 3,
      emergencyLevel: 3,
      reliefUpkeepMonths: 1,
      priority: {
        enabled: true,
        camp: 100,
        siegeHpPct: 50,
        supplyCritical: 10,
        housingHighPct: 90,
        supplyLow: 30,
        deathMult: 1.5,
        happinessBelow: 40,
        unemploymentPct: 15,
        basicLevel: 3,
      },
    },
  };
  return cfg;
}

function makeCleanPilot(cfg: BaseLifeConfig, day = 10): PilotAccount {
  const fresh = createFreshCampaignState('P27bTest', 'striker').pilot;
  const withLife = initBaseLife(
    {
      ...fresh,
      worldClock: { ...fresh.worldClock, worldDay: day },
      nationFund: 2_000_000,
      nationWp: 5_000,
      credits: 12_345,
      worldNews: [],
      nationLedger: [],
    },
    cfg,
    () => 0.5
  );
  const baseStates = { ...withLife.baseStates };
  for (const id of Object.keys(baseStates)) {
    const st = baseStates[id];
    if (!st?.life) continue;
    baseStates[id] = {
      ...st,
      underAttack: false,
      life: {
        ...st.life,
        supply: 80,
        score: 20,
        happiness: 70,
        nmStock: 100_000,
        fundWp: 500,
        gov: { ...(st.life.gov ?? {}), lastCheckDay: day },
      },
    };
  }
  return { ...withLife, baseStates };
}

function computeMaxPop(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings
        .filter((b) => b.doneDay === null && b.level > 0)
        .map((b) => ({ id: b.id, level: b.level })),
      allBuildings: life.buildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg
  );
  return getBaseEffectivePopCap(life, baseType, cfg, mods.popCapMultPct);
}

describe('P2-7b — 4 priority levels for base building aid (both factions)', () => {
  it('1) camp 105% full -> khan_cap aids khu_dan_cu from emergency budget, formats gov line & preserves save v16', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(formatGovAidLine(12_000, 'khan_cap', 'vi')).toBe(
      'Quốc gia chi viện (Khẩn cấp): +12.000 CR'
    );

    const cfg = makeCfg();
    cfg.autoBuild!.aid!.budgetPctPerMonth = 0; // normal budget = 0
    cfg.autoBuild!.aid!.emergencyBudgetPctPerMonth = 5; // emergency budget = 100,000
    const pilot = makeCleanPilot(cfg, 10);
    const node = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const st = pilot.baseStates[node.id];

    const draftLife: BaseLifeState = {
      ...st.life!,
      fund: 0,
      supply: 80,
      score: 15,
      happiness: 70,
      mkFloor: 2,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
        { id: 'tram_y_te', level: 3, doneDay: null },
        { id: 'trai_tam_cu', level: 1, doneDay: null },
      ],
      gov: { lastCheckDay: 0 },
    };
    const maxPop = computeMaxPop(draftLife, node.baseType, cfg);
    const campCap = getBaseCampCapacity(draftLife, maxPop, cfg);
    expect(campCap).toBeGreaterThan(0);
    const campPop105 = Math.ceil(campCap * 1.05);

    pilot.baseStates[node.id] = {
      ...st,
      faction: 'allied',
      underAttack: false,
      life: {
        ...draftLife,
        pop: Math.floor(maxPop * 0.5),
        camp: { pop: campPop105, openedDay: 5 },
      },
    };

    const res = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const started = res.startedBySector[node.id] ?? [];
    expect(started.length).toBe(1);
    expect(started[0].buildingId).toBe('khu_dan_cu');
    expect(started[0].aidLevel).toBe('khan_cap');
    // trai_tam_cu must never be picked by building aid
    expect(started.some((s) => s.buildingId === 'trai_tam_cu')).toBe(false);
    // Paid from emergency budget (normal budget = 0), wallet & inbox untouched
    expect(res.pilot.govAidState?.allied?.emergencySpent).toBeGreaterThan(0);
    expect(res.pilot.govAidState?.allied?.normalSpent).toBe(0);
    expect(res.pilot.credits).toBe(12_345);
    expect(res.pilot.nationInbox?.items ?? []).toHaveLength(0);

    const govLine = getBaseGovLine(
      res.pilot,
      node.id,
      10,
      cfg,
      undefined,
      { worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG },
      'vi'
    );
    expect(govLine.aidLevel).toBe('khan_cap');
    expect(govLine.aidLevelLabel).toBe('Khẩn cấp');
    expect(govLine.aidText).toContain('Quốc gia chi viện (Khẩn cấp): +');

    // Sanitizer round-trip keeps optional monthAidLevel intact
    const sanitized = sanitizeBaseLifeState(
      res.pilot.baseStates[node.id].life,
      node.baseType,
      cfg
    );
    expect(sanitized?.gov?.monthAidLevel).toBe('khan_cap');
  });

  it('2) thap refused before basic set (khu_dan_cu, tram_y_te, kho_tiep_te + 1 military) is level 3 and allowed after', () => {
    const cfg = makeCfg();
    cfg.jobs = { ...cfg.jobs!, enabled: false }; // isolate thap from binh_thuong unemployment
    const pilot = makeCleanPilot(cfg, 10);
    const node = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const st = pilot.baseStates[node.id];

    // Before: tram_y_te is only level 2 (basic set incomplete)
    const beforeLife: BaseLifeState = {
      ...st.life!,
      fund: 0,
      pop: 100,
      supply: 80,
      score: 15,
      happiness: 80,
      mkFloor: 2,
      capitalScaled: true,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'tram_y_te', level: 2, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
        { id: 'thap_laser', level: 3, doneDay: null },
      ],
      gov: { lastCheckDay: 0 },
    };
    pilot.baseStates[node.id] = {
      ...st,
      faction: 'allied',
      underAttack: false,
      life: beforeLife,
    };

    const resBefore = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    expect(resBefore.startedBySector[node.id]).toBeUndefined();

    // After: tram_y_te reaches level 3 -> basic set complete -> thap economy/leisure aid allowed
    const afterPilot = makeCleanPilot(cfg, 10);
    afterPilot.baseStates[node.id] = {
      ...st,
      faction: 'allied',
      underAttack: false,
      life: {
        ...beforeLife,
        buildings: [
          { id: 'khu_dan_cu', level: 3, doneDay: null },
          { id: 'tram_y_te', level: 3, doneDay: null },
          { id: 'kho_tiep_te', level: 3, doneDay: null },
          { id: 'thap_laser', level: 3, doneDay: null },
        ],
      },
    };

    const resAfter = runBaseGovernment(afterPilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const started = resAfter.startedBySector[node.id] ?? [];
    expect(started.length).toBeGreaterThan(0);
    expect(started[0].aidLevel).toBe('thap');
    const pickedDef = cfg.buildings.catalog.find(
      (b) => b.id === started[0].buildingId
    );
    expect(
      pickedDef?.category === 'economy' || pickedDef?.jobGroup === 'leisure'
    ).toBe(true);
  });

  it('3) budget served in level order (khan_cap > cao > binh_thuong) then runs out -> lower request waits', () => {
    const cfg = makeCfg();
    cfg.jobs = { ...cfg.jobs!, enabled: false };
    cfg.autoBuild!.aid!.reliefUpkeepMonths = 0;
    const pilot = makeCleanPilot(cfg, 10);
    const nonCapNodes = getMapNodes().filter((n) => n.baseType !== 'capital');
    // Put binh_thuong at index 0, cao at index 1, khan_cap at index 2 (reverse of node order)
    const nodeNormal = nonCapNodes[0]!;
    const nodeHigh = nonCapNodes[1]!;
    const nodeCrit = nonCapNodes[2]!;

    // Probe cost of 1 building at each base first using ample budget (single-crew mkFloor: 0)
    const buildBaseLife = (overrides: Partial<BaseLifeState>): BaseLifeState => ({
      ...pilot.baseStates[nodeNormal.id].life!,
      fund: 0,
      pop: 100,
      supply: 80,
      score: 15,
      happiness: 80,
      mkFloor: 0,
      capitalScaled: true,
      buildings: [
        { id: 'khu_dan_cu', level: 1, doneDay: null },
        { id: 'kho_tiep_te', level: 1, doneDay: null },
      ],
      gov: { lastCheckDay: 0 },
      ...overrides,
    });

    // Normal: happiness < 40 -> binh_thuong
    pilot.baseStates[nodeNormal.id] = {
      ...pilot.baseStates[nodeNormal.id],
      faction: 'allied',
      underAttack: false,
      life: buildBaseLife({ happiness: 20 }),
    };
    // High: supply = 20 (< 30, >= 10) -> cao
    pilot.baseStates[nodeHigh.id] = {
      ...pilot.baseStates[nodeHigh.id],
      faction: 'allied',
      underAttack: false,
      life: buildBaseLife({ supply: 20 }),
    };
    // Critical: supply = 5 (< 10) -> khan_cap
    pilot.baseStates[nodeCrit.id] = {
      ...pilot.baseStates[nodeCrit.id],
      faction: 'allied',
      underAttack: false,
      life: buildBaseLife({ supply: 5 }),
    };

    const probe = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const critCost = probe.startedBySector[nodeCrit.id]![0].cost;
    const highCost = probe.startedBySector[nodeHigh.id]![0].cost;
    const normalCost = probe.startedBySector[nodeNormal.id]![0].cost;
    expect(critCost).toBeGreaterThan(0);
    expect(highCost).toBeGreaterThan(0);
    expect(normalCost).toBeGreaterThan(0);

    // Restrict normal budget to exactly fit critCost + highCost (NOT enough for normalCost too),
    // and emergency budget = 0 so all three compete for the exact same limited budget pool.
    const exactPool = critCost + highCost;
    const tightCfg = makeCfg();
    tightCfg.jobs = { ...tightCfg.jobs!, enabled: false };
    tightCfg.autoBuild!.aid!.budgetPctPerMonth = 100;
    tightCfg.autoBuild!.aid!.emergencyBudgetPctPerMonth = 0;
    tightCfg.autoBuild!.aid!.reliefUpkeepMonths = 0;
    const tightPilot: PilotAccount = {
      ...pilot,
      nationFund: exactPool,
    };

    const res = runBaseGovernment(tightPilot, 10, tightCfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });

    // khan_cap & cao served first; binh_thuong ran out of budget and waits
    expect(res.startedBySector[nodeCrit.id]?.[0].aidLevel).toBe('khan_cap');
    expect(res.startedBySector[nodeHigh.id]?.[0].aidLevel).toBe('cao');
    expect(res.startedBySector[nodeNormal.id]).toBeUndefined();
    const waitGov = res.pilot.baseStates[nodeNormal.id].life!.gov!;
    expect(waitGov.aidAskCr).toBeGreaterThan(0);
    expect(waitGov.aidAskLevel).toBe('binh_thuong');
    expect(waitGov.aidWaitSinceDay).toBe(10);
    expect(res.pilot.credits).toBe(12_345);
    expect(res.pilot.nationInbox?.items ?? []).toHaveLength(0);
  });

  it('4) khu_dan_cu at 95% housing -> cao (uses normal budget only & formats gov_aid news)', () => {
    const cfg = makeCfg();
    cfg.jobs = { ...cfg.jobs!, enabled: false };
    const pilot = makeCleanPilot(cfg, 10);
    const node = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const st = pilot.baseStates[node.id];

    const draftLife: BaseLifeState = {
      ...st.life!,
      fund: 0,
      supply: 80,
      score: 15,
      happiness: 80,
      mkFloor: 2,
      capitalScaled: true,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
      ],
      gov: { lastCheckDay: 0 },
    };
    const maxPop = computeMaxPop(draftLife, node.baseType, cfg);
    const pop95 = Math.round(maxPop * 0.95);

    pilot.baseStates[node.id] = {
      ...st,
      faction: 'allied',
      underAttack: false,
      life: {
        ...draftLife,
        pop: pop95,
      },
    };

    const res = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const started = res.startedBySector[node.id] ?? [];
    expect(started.length).toBe(1);
    expect(started[0].buildingId).toBe('khu_dan_cu');
    expect(started[0].aidLevel).toBe('cao');
    // Must use normal budget ONLY (never emergency budget)
    expect(res.pilot.govAidState?.allied?.normalSpent).toBeGreaterThan(0);
    expect(res.pilot.govAidState?.allied?.emergencySpent).toBe(0);

    const aidNews = res.news.find((n) => n.params?.type === 'gov_aid');
    expect(aidNews).toBeDefined();
    const formattedVi = formatWorldNewsEntry(aidNews!, {
      lang: 'vi',
      t: (k, v) => translate('vi', k, v),
      worldTime: DEFAULT_WORLD_TIME_CONFIG,
      bands: cfg.security.bands,
    });
    expect(formattedVi).toContain('Quốc gia chi viện (Cao): +');
  });

  it('5) priority.enabled = false matches legacy behaviour (no priority levels or camp/housing triggers)', () => {
    const cfgOff = makeCfg();
    cfgOff.autoBuild!.aid!.priority!.enabled = false;
    cfgOff.autoBuild!.aid!.budgetPctPerMonth = 0;
    cfgOff.autoBuild!.aid!.emergencyBudgetPctPerMonth = 5;

    const pilot = makeCleanPilot(cfgOff, 10);
    const node = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const st = pilot.baseStates[node.id];

    const draftLife: BaseLifeState = {
      ...st.life!,
      fund: 0,
      supply: 80,
      score: 15,
      happiness: 70,
      mkFloor: 2,
      capitalScaled: true,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
        { id: 'trai_tam_cu', level: 1, doneDay: null },
      ],
      gov: { lastCheckDay: 0 },
    };
    const maxPop = computeMaxPop(draftLife, node.baseType, cfgOff);
    const campCap = getBaseCampCapacity(draftLife, maxPop, cfgOff);
    expect(campCap).toBeGreaterThan(0);

    pilot.baseStates[node.id] = {
      ...st,
      faction: 'allied',
      underAttack: false,
      life: {
        ...draftLife,
        pop: Math.floor(maxPop * 0.95),
        camp: { pop: Math.ceil(campCap * 1.05), openedDay: 5 },
      },
    };

    const resOff = runBaseGovernment(pilot, 10, cfgOff, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    // Legacy system does not trigger emergency aid on camp occupancy and khu_dan_cu is already >= essentialLevel (3)
    expect(resOff.startedBySector[node.id]).toBeUndefined();
    expect(resOff.pilot.govAidState?.allied?.emergencySpent ?? 0).toBe(0);
    const govLineOff = getBaseGovLine(
      resOff.pilot,
      node.id,
      10,
      cfgOff,
      undefined,
      { worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG },
      'vi'
    );
    expect(govLineOff.aidLevel).toBeUndefined();
    expect(govLineOff.aidText).toBeUndefined();
  });
});
