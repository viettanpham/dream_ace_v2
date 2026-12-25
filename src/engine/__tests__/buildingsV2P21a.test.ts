import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingDisplayName,
  getBuildingEffectFormulaValue,
  getBuildingLevelEffectRows,
  getBuildingRawCostAtLevel,
  sanitizeBaseBuildingCatalog,
} from '../../data/baseBuildings';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeBuildingDef, BaseLifeState } from '../../types/game';
import {
  canBuild,
  getBaseBuildCrews,
  getUsedBuildSlots,
  startBaseBuild,
} from '../baseBuildingsEngine';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { getBaseSiege, getBaseSiegeMax } from '../baseSiege';
import { getBaseManagerSeats } from '../managers';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 10000,
    supply: 70,
    score: 20,
    traits: [],
    fund: 500000,
    fundWp: 0,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    buildsStarted: 5, // skip first-N discount for clean baseline checks
    ...overrides,
  };
}

describe('P2-1a Buildings v2 engine', () => {
  it('(a) formula atL1=2 perLevel=2 perBac=1 at L7 = 16; old row L3 unchanged and L4 continues by formula', () => {
    expect(
      getBuildingEffectFormulaValue({ atL1: 2, perLevel: 2, perBac: 1 }, 7)
    ).toBe(16);

    const legacyCatalog: BaseLifeBuildingDef[] = [
      {
        id: 'khu_dan_cu',
        nameVi: 'Khu dân cư',
        nameEn: 'Residential District',
        maxLevel: 3,
        minTier: 1,
        capitalOnly: false,
        costByLevel: [3000, 6000, 12000],
        effectsByLevel: [
          { popCapPct: 20 },
          { popCapPct: 40 },
          { popCapPct: 60 },
        ],
      },
      {
        id: 'ben_tau',
        nameVi: 'Bến tàu',
        nameEn: 'Shipyard Berth',
        maxLevel: 3,
        minTier: 1,
        capitalOnly: false,
        costByLevel: [3000, 6000, 12000],
        effectsByLevel: [
          { repairFeePct: -20, repairDays: -1 },
          { repairFeePct: -40, repairDays: -2 },
          { repairFeePct: -60, repairDays: -3 },
        ],
      },
      {
        id: 'kho_tiep_te',
        nameVi: 'Kho tiếp tế',
        nameEn: 'Supply Depot',
        maxLevel: 3,
        minTier: 1,
        capitalOnly: false,
        costByLevel: [3000, 6000, 12000],
        effectsByLevel: [
          { supplyDecayPct: -20 },
          { supplyDecayPct: -40 },
          { supplyDecayPct: -60 },
        ],
      },
    ];

    const migrated = sanitizeBaseBuildingCatalog(legacyCatalog);
    const khu = migrated.find((b) => b.id === 'khu_dan_cu')!;
    const ben = migrated.find((b) => b.id === 'ben_tau')!;
    const kho = migrated.find((b) => b.id === 'kho_tiep_te')!;

    expect(khu.maxLevel).toBe(15);
    expect(ben.nameVi).toBe('Xưởng sửa chữa');
    expect(getBuildingDisplayName(khu, 3)).toBe('Khu dân cư');
    expect(getBuildingDisplayName(khu, 10)).toBe('Khu nhà ở cao cấp');
    expect(getBuildingDisplayName(kho, 7)).toBe('Mega storage');
    expect(getBuildingDisplayName(kho, 13)).toBe('Giga storage');

    // Old row L3 unchanged, L4 continues by formula
    expect(getBuildingLevelEffectRows(khu, 3)).toEqual([
      { key: 'popCapPct', value: 60 },
    ]);
    expect(getBuildingLevelEffectRows(khu, 4)).toEqual([
      { key: 'popCapPct', value: 80 },
    ]);
    expect(getBuildingLevelEffectRows(ben, 3)).toEqual([
      { key: 'repairFeePct', value: -60 },
      { key: 'repairDays', value: -3 },
    ]);
    expect(getBuildingLevelEffectRows(ben, 4)).toEqual([
      { key: 'repairFeePct', value: -62 },
      { key: 'repairDays', value: -4 },
    ]);
    expect(getBuildingLevelEffectRows(kho, 4)).toEqual([
      { key: 'supplyDecayPct', value: -62 },
      { key: 'supplyCapPlus', value: 5 },
      { key: 'nmStorageCapPlus', value: 100000 },
    ]);
    expect(getBuildingRawCostAtLevel(khu, 3)).toBe(12000);
    expect(getBuildingRawCostAtLevel(khu, 4)).toBe(15000);
  });

  it('(b) core rows exist at Lv1 on fresh allied & enemy bases, use no slot, and migration adds them once', () => {
    const fresh = createFreshCampaignState();
    const pilot = initBaseLife(fresh.pilot, DEFAULT_BASE_LIFE_CONFIG);
    const nodes = getMapNodes();
    const alliedNode = nodes.find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
    )!;
    const enemyNode = nodes.find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'hostile'
    )!;

    for (const node of [alliedNode, enemyNode]) {
      const life = pilot.baseStates![node.id].life!;
      for (const coreId of ['khu_dan_cu', 'cho', 'trung_tam_chi_huy']) {
        const inst = life.buildings.find((b) => b.id === coreId);
        expect(inst?.level).toBe(1);
      }
      // Core buildings consume 0 slots
      const coreOnlyLife = {
        buildings: life.buildings.filter((b) =>
          ['khu_dan_cu', 'cho', 'trung_tam_chi_huy', 'mo_rong'].includes(b.id)
        ),
      };
      expect(getUsedBuildSlots(coreOnlyLife, DEFAULT_BASE_LIFE_CONFIG)).toBe(0);
    }

    // Legacy save without cho/trung_tam_chi_huy and khu_dan_cu at Lv3: migration adds core rows once and keeps khu_dan_cu Lv3
    const legacySave = createFreshCampaignState();
    const legacyPilot = initBaseLife(legacySave.pilot, DEFAULT_BASE_LIFE_CONFIG);
    delete legacyPilot.coreBuildingsV2Applied;
    legacyPilot.baseStates![alliedNode.id].life!.buildings = [
      { id: 'khu_dan_cu', level: 3, doneDay: null, prebuilt: true },
    ];
    legacyPilot.baseStates![enemyNode.id].life!.buildings = [
      { id: 'khu_dan_cu', level: 2, doneDay: null, prebuilt: true },
    ];

    const migrated1 = migrateSaveData(
      {
        ...legacySave,
        pilot: legacyPilot,
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated1.pilot.coreBuildingsV2Applied).toBe(true);
    const alliedAfter1 = migrated1.pilot.baseStates![alliedNode.id].life!;
    const enemyAfter1 = migrated1.pilot.baseStates![enemyNode.id].life!;
    expect(alliedAfter1.buildings.find((b) => b.id === 'khu_dan_cu')?.level).toBe(3);
    expect(alliedAfter1.buildings.find((b) => b.id === 'cho')?.level).toBe(1);
    expect(
      alliedAfter1.buildings.find((b) => b.id === 'trung_tam_chi_huy')?.level
    ).toBe(1);
    expect(enemyAfter1.buildings.find((b) => b.id === 'khu_dan_cu')?.level).toBe(2);
    expect(enemyAfter1.buildings.find((b) => b.id === 'cho')?.level).toBe(1);
    expect(
      enemyAfter1.buildings.find((b) => b.id === 'trung_tam_chi_huy')?.level
    ).toBe(1);

    // Chợ marketTaxPct is active since P2-3 and populates extra.marketTaxPct
    const choMods = getBaseModifiers(
      {
        baseType: alliedNode.baseType,
        buildings: [{ id: 'cho', level: 1, prebuilt: true }],
        pop: 10000,
      },
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(choMods.extra.marketTaxPct).toBe(2);
    expect(choMods.later?.some((e) => e.key === 'marketTaxPct')).toBeFalsy();
  });

  it('(c) Trung tâm chỉ huy bậc III gives crews = today + 2 (+1 manager seat) and capital build days -50%', () => {
    const cfg = sanitizeBaseLifeConfig(cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG));

    // Base with MK-0 outpost: today's crews = 1; Trung tâm chỉ huy Lv1 (bậc I) => +0, Lv7 (bậc III) => +2
    const lifeBac1 = makeLife({
      buildings: [{ id: 'trung_tam_chi_huy', level: 1, doneDay: null }],
    });
    const lifeBac3 = makeLife({
      buildings: [{ id: 'trung_tam_chi_huy', level: 7, doneDay: null }],
    });
    const baseCrews = getBaseBuildCrews(lifeBac1, 'outpost', cfg);
    expect(baseCrews).toBe(1);
    expect(getBaseBuildCrews(lifeBac3, 'outpost', cfg)).toBe(baseCrews + 2);

    // Manager seats: floor(managerSeatsPlus) -> bậc III = floor(0 + 0.5*2) = +1
    const fresh = createFreshCampaignState();
    const pilot = initBaseLife(fresh.pilot, cfg);
    const alliedOutpost = getMapNodes().find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital'
    )!;
    const seatsBefore = getBaseManagerSeats(pilot, alliedOutpost.id, undefined, cfg);
    pilot.baseStates![alliedOutpost.id].life!.buildings = [
      { id: 'khu_dan_cu', level: 1, doneDay: null },
      { id: 'cho', level: 1, doneDay: null },
      { id: 'trung_tam_chi_huy', level: 7, doneDay: null },
    ];
    const seatsAfter = getBaseManagerSeats(pilot, alliedOutpost.id, undefined, cfg);
    expect(seatsAfter).toBe(seatsBefore + 1);

    // Capital build days -50% (30 -> 15 at bậc I, buildsStarted >= discountFirstN)
    const outpostCheck = canBuild(makeLife(), 'ben_tau', cfg, 10, {
      baseType: 'outpost',
    });
    const capitalCheck = canBuild(makeLife({ tier: 5 }), 'ben_tau', cfg, 10, {
      baseType: 'capital',
    });
    expect(outpostCheck.days).toBe(30);
    expect(capitalCheck.days).toBe(15);
  });

  it('(d) L3 -> L4 costs NM 4000 (when NM exists) and WP 50, days 30 x 1.5 = 45; refused without WP', () => {
    const cfg = sanitizeBaseLifeConfig(cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG));
    // MK-I outpost with khu_dan_cu at Lv3 ready for Lv4 (bậc II step)
    const mk1Buildings = [
      { id: 'khu_dan_cu', level: 3, doneDay: null },
      { id: 'ben_tau', level: 3, doneDay: null },
      { id: 'kho_tiep_te', level: 3, doneDay: null },
      { id: 'doanh_trai', level: 1, doneDay: null },
      { id: 'mo_rong', level: 1, doneDay: null },
    ];

    // Without WP (with NM enabled since P2-2 and enough NM) -> refused with 'not_enough_wp'; days = 30 * 1.5 = 45; NM cost = 4000
    const noWpLife = makeLife({ buildings: mk1Buildings, fundWp: 0, nmStock: 4000 });
    const noWpCheck = canBuild(noWpLife, 'khu_dan_cu', cfg, 10, {
      baseType: 'outpost',
      payer: 'base',
    });
    expect(noWpCheck.ok).toBe(false);
    expect(noWpCheck.reason).toBe('not_enough_wp');
    expect(noWpCheck.wpCost).toBe(50);
    expect(noWpCheck.nmCost).toBe(4000);
    expect(noWpCheck.days).toBe(45);
    expect(noWpCheck.bac).toBe(2);
    expect(noWpCheck.isBacStep).toBe(true);

    // When NM exists -> NM cost is 1000 * 2^2 = 4000; refused if short, succeeds with 4000 NM & 50 WP
    const shortNmCheck = canBuild(
      makeLife({ buildings: mk1Buildings, fundWp: 50, nmStock: 3999 }),
      'khu_dan_cu',
      cfg,
      10,
      { baseType: 'outpost', payer: 'base' }
    );
    expect(shortNmCheck.ok).toBe(false);
    expect(shortNmCheck.reason).toBe('not_enough_nm');
    expect(shortNmCheck.nmCost).toBe(4000);
    expect(shortNmCheck.wpCost).toBe(50);

    const okCheck = canBuild(
      makeLife({ buildings: mk1Buildings, fundWp: 50, nmStock: 4000 }),
      'khu_dan_cu',
      cfg,
      10,
      { baseType: 'outpost', payer: 'base' }
    );
    expect(okCheck.ok).toBe(true);
    expect(okCheck.nmCost).toBe(4000);
    expect(okCheck.wpCost).toBe(50);
    expect(okCheck.days).toBe(45);

    // startBaseBuild falls back from base fundWp to nationWp when base WP is short
    const fresh = createFreshCampaignState();
    const pilot = initBaseLife(fresh.pilot, cfg);
    const alliedNode = getMapNodes().find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital'
    )!;
    pilot.nationWp = 40;
    pilot.baseStates![alliedNode.id].life = makeLife({
      buildings: mk1Buildings,
      fund: 50000,
      fundWp: 20,
      nmStock: 4000,
    });
    const started = startBaseBuild(pilot, alliedNode.id, 'khu_dan_cu', 'base', cfg, 10);
    expect(started.ok).toBe(true);
    expect(started.pilot?.baseStates?.[alliedNode.id].life?.fundWp).toBe(0);
    expect(started.pilot?.nationWp).toBe(10);
  });

  it('(e) siegeShieldMaxPct +10 raises max shield by 10% and siegeHpPlus adds flat HP', () => {
    const basePool = getBaseSiegeMax('outpost', undefined, 0, { level: 1, mk: 0 });
    const boostedPool = getBaseSiegeMax('outpost', undefined, 0, {
      level: 1,
      mk: 0,
      siegeShieldMaxPct: 10,
      siegeHpPlus: 250,
    });
    expect(boostedPool.maxShield).toBe(Math.round(basePool.maxShield * 1.1));
    expect(boostedPool.maxHp).toBe(basePool.maxHp + 250);

    // Also works automatically through building effects -> getBaseModifiers -> getBaseSiege
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.buildings.catalog = [
      ...DEFAULT_BASE_BUILDINGS,
      {
        id: 'test_shield_gen',
        nameVi: 'Máy phát khiên',
        nameEn: 'Shield Gen',
        maxLevel: 15,
        minTier: 1,
        capitalOnly: false,
        costL1: 1000,
        costByLevel: [],
        effectsByLevel: [],
        effects: [
          { key: 'siegeShieldMaxPct', atL1: 10, perLevel: 0, perBac: 0 },
          { key: 'siegeHpPlus', atL1: 250, perLevel: 0, perBac: 0 },
        ],
      },
    ];
    const lifeWithGen = makeLife({
      buildings: [{ id: 'test_shield_gen', level: 1, doneDay: null }],
    });
    const siegeWithGen = getBaseSiege(
      {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: lifeWithGen,
      },
      'outpost',
      undefined,
      cfg
    );
    expect(siegeWithGen.maxShield).toBe(Math.round(basePool.maxShield * 1.1));
    expect(siegeWithGen.maxHp).toBe(basePool.maxHp + 250);
  });
});
