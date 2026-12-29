import { describe, expect, it } from 'vitest';
import { getActiveMap, getMapNodes } from '../../data/maps';
import type { AdminConfig, BaseLifeState, PilotAccount } from '../../types/game';
import { getBaseGarrisonCap } from '../baseEconomy';
import { isEffectActive } from '../baseEffects';
import { initBaseLife, sanitizeBaseLifeState } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  applyMonthlyBaseProduction,
  computeBaseGearLevel,
  computeGearUnitPrice,
  formatGearProductionLine,
  getGearSaleMult,
} from '../baseProduction';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 1_000_000,
    supply: 100,
    score: 20,
    traits: [],
    fund: 5_000_000,
    nmStock: 1_000_000,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'xuong_che_tao', level: 7, doneDay: null }], // Bậc III -> gearPerMonth = 3
    mkFloor: 2, // effectiveTier = 3 -> garrisonCap = 8
    lastUpdateDay: 0,
    happiness: 60,
    ...overrides,
  };
}

function makeFixture(opts?: {
  activeGearLevel?: number;
  alliedFund?: number;
  alliedNationFund?: number;
  hostileFund?: number;
  hostileNationFund?: number;
  alliedLife?: Partial<BaseLifeState>;
  hostileLife?: Partial<BaseLifeState>;
  alliedB2Life?: Partial<BaseLifeState>;
  production?: Partial<NonNullable<AdminConfig['baseLife']>['production']>;
  gearSubsidy?: Partial<NonNullable<AdminConfig['nation']>['gearSubsidy']>;
}): {
  pilot: PilotAccount;
  admin: AdminConfig;
  baseA: string;
  baseA2: string;
  baseH: string;
} {
  const admin = createDefaultAdminConfig();
  admin.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  admin.baseLife.production = {
    ...admin.baseLife.production!,
    ...(opts?.production ?? {}),
  };
  admin.baseLife.nano = {
    ...admin.baseLife.nano!,
    enabled: true,
    crPerNm: 10,
    marketFeePct: 10,
  };
  admin.baseLife.jobs = {
    ...admin.baseLife.jobs!,
    enabled: false,
  };
  admin.nation = {
    ...DEFAULT_NATION_CONFIG,
    gearSubsidy: {
      ...DEFAULT_NATION_CONFIG.gearSubsidy!,
      ...(opts?.gearSubsidy ?? {}),
    },
  };

  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  let pilot = initBaseLife(fresh.pilot, admin.baseLife);
  if (opts?.activeGearLevel !== undefined) {
    const activeId = pilot.activeGearId;
    pilot = {
      ...pilot,
      gears: {
        ...pilot.gears,
        [activeId]: {
          ...pilot.gears[activeId],
          level: opts.activeGearLevel,
        },
      },
    };
  }

  const nodes = getMapNodes();
  const lanes = getActiveMap().lanes;
  const baseANode =
    nodes.find((n) => n.baseType !== 'capital') ?? nodes[0];
  const neighborLane = lanes.find(
    (l) => l.from === baseANode.id || l.to === baseANode.id
  );
  const baseA2Id =
    neighborLane && neighborLane.from === baseANode.id
      ? neighborLane.to
      : neighborLane?.from ??
        nodes.find((n) => n.id !== baseANode.id)!.id;
  const baseHNode =
    nodes.find((n) => n.id !== baseANode.id && n.id !== baseA2Id) ?? nodes[2];

  const baseStates: PilotAccount['baseStates'] = {};
  for (const n of nodes) {
    baseStates[n.id] = {
      faction: 'neutral',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
  }
  baseStates[baseANode.id] = {
    faction: 'allied',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
    life: makeLife({
      fund: opts?.alliedFund ?? 5_000_000,
      ...(opts?.alliedLife ?? {}),
    }),
  };
  baseStates[baseA2Id] = {
    faction: 'allied',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
    life: makeLife({
      buildings: [],
      garrison: { ready: 0, damagedUntil: [] },
      ...(opts?.alliedB2Life ?? {}),
    }),
  };
  baseStates[baseHNode.id] = {
    faction: 'hostile',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
    life: makeLife({
      fund: opts?.hostileFund ?? 5_000_000,
      ...(opts?.hostileLife ?? {}),
    }),
  };

  pilot = {
    ...pilot,
    nationFund: opts?.alliedNationFund ?? 5_000_000,
    nationLedger: [],
    worldNews: [],
    gearTransfers: [],
    baseStates,
    enemyFaction: {
      ...(pilot.enemyFaction ?? {
        name: 'Foe',
        leaderId: 'E01',
        termStartMonth: 1,
        termsServed: 1,
        approval: 50,
        approvalVss: 50,
        startHostileCount: 1,
        startAlliedCount: 2,
        history: [],
      }),
      fund: opts?.hostileNationFund ?? 5_000_000,
      fundCr: opts?.hostileNationFund ?? 5_000_000,
      fundLedger: [],
    },
  };

  return {
    pilot,
    admin,
    baseA: baseANode.id,
    baseA2: baseA2Id,
    baseH: baseHNode.id,
  };
}

describe('P2-7a — Base GEAR production (both factions)', () => {
  it('1) level 70, HP 2000, shield 1000 -> 78.000 CR + 7.800 NM, sold 117.000 & formats monthly line', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(isEffectActive('gearPerMonth')).toBe(true);
    expect(isEffectActive('gearLevelPlus')).toBe(true);

    const price = computeGearUnitPrice({ level: 70, hp: 2000, shield: 1000 });
    expect(price.cr).toBe(78_000);
    expect(price.nm).toBe(7_800);
    expect(price.saleCr).toBe(117_000);
    expect(getGearSaleMult({ id: 'sector_01', baseType: 'outpost' })).toBe(1);

    const line = formatGearProductionLine(
      { made: 6, toGarrison: 4, sent: 0, sold: 2, soldCr: 234_000 },
      'vi'
    );
    expect(line).toBe('Sản xuất GEAR: +6 (4 vào đồn trú, 2 bán +234.000 CR)');
  });

  it('2) Academy (hoc_vien) adds gearLevelPlus to produced GEAR level', () => {
    const { pilot, admin, baseA } = makeFixture({ activeGearLevel: 10 });
    const node = getMapNodes().find((n) => n.id === baseA)!;
    const lifeNoAcad = pilot.baseStates[baseA].life!;
    const lvNoAcad = computeBaseGearLevel(
      pilot,
      node,
      lifeNoAcad,
      admin.baseLife
    );

    const lifeWithAcadL1: BaseLifeState = {
      ...lifeNoAcad,
      buildings: [
        ...lifeNoAcad.buildings,
        { id: 'hoc_vien', level: 1, doneDay: null }, // Bậc I -> +1
      ],
    };
    const lvAcadL1 = computeBaseGearLevel(
      pilot,
      node,
      lifeWithAcadL1,
      admin.baseLife
    );
    expect(lvAcadL1.bonusLevel).toBe(1);
    expect(lvAcadL1.gearLevel).toBe(lvNoAcad.gearLevel + 1);

    const lifeWithAcadBac3: BaseLifeState = {
      ...lifeNoAcad,
      buildings: [
        ...lifeNoAcad.buildings,
        { id: 'hoc_vien', level: 7, doneDay: null }, // Bậc III -> +3
      ],
    };
    const lvAcadBac3 = computeBaseGearLevel(
      pilot,
      node,
      lifeWithAcadBac3,
      admin.baseLife
    );
    expect(lvAcadBac3.bonusLevel).toBe(3);
    expect(lvAcadBac3.gearLevel).toBe(lvNoAcad.gearLevel + 3);
  });

  it('3) base fund too small -> makes fewer units, buys missing NM if affordable, never pushes fund below 0', () => {
    const { pilot, admin, baseA, baseH } = makeFixture({
      activeGearLevel: 10,
      gearSubsidy: { enabled: false, pct: 0, budgetPerMonth: 0 },
      alliedLife: {
        // 4 planned units, low fund, zero NM stock so it must buy NM at Chợ
        buildings: [{ id: 'xuong_che_tao', level: 10, doneDay: null }], // Bậc IV -> 4/month
        nmStock: 0,
        garrison: { ready: 0, damagedUntil: [] },
      },
      hostileLife: { buildings: [] },
    });
    const nodeA = getMapNodes().find((n) => n.id === baseA)!;
    const { gearLevel } = computeBaseGearLevel(
      pilot,
      nodeA,
      pilot.baseStates[baseA].life!,
      admin.baseLife
    );
    // Compute cost of 1 unit + market NM cost (crPerNm=10, fee=10% -> ~11.12 CR per NM)
    const sample = applyMonthlyBaseProduction(
      {
        ...pilot,
        baseStates: {
          ...pilot.baseStates,
          [baseA]: {
            ...pilot.baseStates[baseA],
            life: {
              ...pilot.baseStates[baseA].life!,
              fund: 10_000_000,
              nmStock: 10_000_000,
            },
          },
        },
      },
      2,
      30,
      admin
    );
    const unitCr = sample.bySector[baseA].unitCr;
    const unitNm = sample.bySector[baseA].unitNm;
    expect(gearLevel).toBeGreaterThan(0);

    // Give enough CR for ~1 unit (unitCr + ~12 * unitNm) but strictly less than 2 units
    const budgetForOne = unitCr + Math.ceil(unitNm * 12);
    pilot.baseStates[baseA].life!.fund = budgetForOne;
    pilot.baseStates[baseH].life!.buildings = [];

    const res = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    expect(res.bySector[baseA].planned).toBe(4);
    expect(res.bySector[baseA].made).toBe(1);
    expect(res.pilot.baseStates[baseA].life!.fund).toBeGreaterThanOrEqual(0);
    expect(res.pilot.baseStates[baseA].life!.nmStock).toBeGreaterThanOrEqual(0);
  });

  it('4) nation subsidy pays 30% (ledger gear_subsidy) and falls back to full price when monthly budget is used up', () => {
    const { pilot, admin, baseA, baseH } = makeFixture({
      activeGearLevel: 10,
      alliedFund: 5_000_000,
      alliedNationFund: 5_000_000,
      alliedLife: {
        buildings: [{ id: 'xuong_che_tao', level: 7, doneDay: null }], // Bậc III -> 3 units
        mkFloor: 2, // effectiveTier = 3 -> cap = 8 so all go to garrison (no sale revenue)
        garrison: { ready: 0, damagedUntil: [] },
      },
      hostileLife: {
        buildings: [{ id: 'xuong_che_tao', level: 1, doneDay: null }], // 1 unit for hostile too
        garrison: { ready: 0, damagedUntil: [] },
      },
    });

    // Probe exact unitCr first
    const probe = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    const unitCr = probe.bySector[baseA].unitCr;
    const oneUnitSubsidy = Math.round((unitCr * 30) / 100);

    // Limit budgetPerMonth to exact subsidy of 1 unit
    admin.nation!.gearSubsidy = {
      enabled: true,
      pct: 30,
      budgetPerMonth: oneUnitSubsidy,
    };

    const res = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    const entryA = res.bySector[baseA];
    expect(entryA.made).toBe(3);
    expect(entryA.subsidy).toBe(oneUnitSubsidy);
    // Unit 1 subsidized 30%, units 2 & 3 paid full price by base
    expect(entryA.spentCr).toBe(unitCr * 3 - oneUnitSubsidy);
    expect(res.pilot.nationFund).toBe(5_000_000 - oneUnitSubsidy);
    expect(
      res.pilot.nationLedger?.some(
        (e) =>
          e.kind === 'gear_subsidy' &&
          e.sectorId === baseA &&
          e.amount === -oneUnitSubsidy
      )
    ).toBe(true);

    // Hostile faction also produced and received its own 30% subsidy from enemyFaction.fund
    const entryH = res.bySector[baseH];
    expect(entryH.made).toBe(1);
    expect(entryH.subsidy).toBe(oneUnitSubsidy);
    expect(res.pilot.enemyFaction?.fund).toBe(5_000_000 - oneUnitSubsidy);
  });

  it('5) fills own garrison up to cap first, sells or sends surplus, writes lastGearMonth & 1 news line', () => {
    const { pilot, admin, baseA, baseA2, baseH } = makeFixture({
      activeGearLevel: 10,
      gearSubsidy: { enabled: false, pct: 0, budgetPerMonth: 0 },
      production: { surplusMode: 'sell', saleMultPct: 150 },
      alliedLife: {
        tier: 2,
        mkFloor: 1, // effectiveTier = 2 -> garrisonCap = 6
        garrison: { ready: 4, damagedUntil: [] }, // room = 2
        buildings: [{ id: 'xuong_che_tao', level: 13, doneDay: null }], // Bậc V -> 5 units
      },
      hostileLife: { buildings: [] },
    });
    const nodeA = getMapNodes().find((n) => n.id === baseA)!;
    const capA = getBaseGarrisonCap(
      pilot.baseStates[baseA].life!,
      nodeA.baseType,
      admin.baseLife!
    );
    expect(capA).toBe(6);

    const resSell = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    const entry = resSell.bySector[baseA];
    expect(entry.made).toBe(5);
    expect(entry.toGarrison).toBe(2);
    expect(entry.sent).toBe(0);
    expect(entry.sold).toBe(3);
    expect(resSell.pilot.baseStates[baseA].life!.garrison.ready).toBe(6);
    expect(resSell.pilot.baseStates[baseA].life!.lastGearMonth).toEqual({
      made: 5,
      toGarrison: 2,
      sent: 0,
      sold: 3,
      spentCr: entry.spentCr,
      spentNm: entry.spentNm,
      subsidy: 0,
    });
    expect(resSell.worldNews).toHaveLength(1);
    expect(resSell.worldNews[0].sectorId).toBe(baseA);
    expect(resSell.worldNews[0].params?.type).toBe('gear_production');

    // Sanitizer round-trip keeps lastGearMonth intact
    const sanitized = sanitizeBaseLifeState(
      resSell.pilot.baseStates[baseA].life,
      nodeA.baseType,
      admin.baseLife
    );
    expect(sanitized?.lastGearMonth).toEqual(
      resSell.pilot.baseStates[baseA].life!.lastGearMonth
    );

    // Mode 'send' transfers surplus to nearest same-faction under-cap base via moveBaseGear
    admin.baseLife!.production!.surplusMode = 'send';
    pilot.baseStates[baseA2].life!.tier = 1;
    pilot.baseStates[baseA2].life!.mkFloor = 0; // effectiveTier = 1 -> cap = 4
    pilot.baseStates[baseA2].life!.garrison = { ready: 2, damagedUntil: [] }; // room = 2
    pilot.baseStates[baseH].life!.buildings = [];

    const resSend = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    expect(resSend.bySector[baseA].toGarrison).toBe(2);
    expect(resSend.bySector[baseA].sent).toBe(2);
    expect(resSend.bySector[baseA].sold).toBe(1);
    expect(resSend.pilot.gearTransfers?.length).toBe(1);
    expect(resSend.pilot.gearTransfers?.[0].toSectorId).toBe(baseA2);
    expect(resSend.pilot.gearTransfers?.[0].group).toBe('garrison');
    expect(resSend.pilot.gearTransfers?.[0].count).toBe(2);
  });

  it('6) switch off -> base funds, nation funds, garrisons, and news remain unchanged', () => {
    const { pilot, admin, baseA, baseH } = makeFixture({
      production: { enabled: false },
    });
    const beforeAlliedFund = pilot.baseStates[baseA].life!.fund;
    const beforeHostileFund = pilot.baseStates[baseH].life!.fund;
    const beforeNationFund = pilot.nationFund;
    const beforeEnemyFund = pilot.enemyFaction!.fund;

    const res = applyMonthlyBaseProduction(pilot, 2, 30, admin);
    expect(res.totalMade).toBe(0);
    expect(res.worldNews).toHaveLength(0);
    expect(res.pilot.baseStates[baseA].life!.fund).toBe(beforeAlliedFund);
    expect(res.pilot.baseStates[baseH].life!.fund).toBe(beforeHostileFund);
    expect(res.pilot.nationFund).toBe(beforeNationFund);
    expect(res.pilot.enemyFaction!.fund).toBe(beforeEnemyFund);
  });
});
