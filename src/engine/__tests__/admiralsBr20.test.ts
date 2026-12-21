import { afterEach, describe, expect, it } from 'vitest';
import {
  createInitialBaseStates,
  getBuiltInMapPack,
  setActiveMapPack,
} from '../../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseType,
  CombatUnit,
  Fleet,
  MapPackDefinition,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import {
  applyBattleAdmiralEffectsToUnit,
  assignAdmiral,
  computeBattleAdmiralPlan,
  createInitialPilotAdmiralsState,
  formatAdmiralDisplayName,
  getAdmiralIntelBonusForSector,
  getEffectiveAdmiralRecruitCost,
  getScaledEffectValue,
  getUnitAdmiralRoundMods,
  recordBattleOutcomeForAdmirals,
  recruitAdmiral,
  resolveAdmiralById,
} from '../admirals';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { buildCombatUnit } from '../combatStats';
import { applyDamageToUnit } from '../combatTargeting';
import { getEnemyIntelLevel } from '../enemyFaction';
import { createDefaultAdminConfig } from '../migration';
import { createDefaultPilotAccount } from '../stats';
import { computeRoute } from '../travel';

interface TestNodeSpec {
  id: string;
  name: string;
  baseType: BaseType;
  faction: BaseFaction;
}

function installTestMap(
  nodeSpecs: readonly TestNodeSpec[],
  edges: ReadonlyArray<readonly [string, string]>
): void {
  const builtIn = getBuiltInMapPack();
  const template = builtIn.nodes[0];
  const nodes: SectorDefinition[] = nodeSpecs.map((spec, idx) => ({
    ...template,
    id: spec.id,
    name: spec.name,
    baseType: spec.baseType,
    initialFaction: spec.faction,
    mapPos: { x: 50 + (idx % 10) * 60, y: 100 + Math.floor(idx / 10) * 120 },
  }));
  const lanes = edges.map(([from, to], idx) => ({
    id: `lane_${idx}_${from}_${to}`,
    from,
    to,
    bidirectional: true,
    control: 'open' as const,
  }));
  const pack: MapPackDefinition = {
    ...builtIn,
    mapId: 'br20_test_map',
    nameVi: 'BR-20 Test Map',
    nameEn: 'BR-20 Test Map',
    defaultSelectedNodeId: nodes[0].id,
    nodes,
    lanes,
    initialRaid: null,
  };
  setActiveMapPack(pack);
}

function makeFleet(
  id: string,
  faction: 'ally' | 'enemy',
  locationId: string,
  admiralId: string | null = null
): Fleet {
  return {
    id,
    name: `VSS ${id}`,
    faction,
    flagship: 'cruiser',
    role: 'defend',
    status: 'at_base',
    locationId,
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { defend: 100, assault: 100, patrol: 100, pirate: 100 },
    autoOrders: true,
    admiralId,
  };
}

function makePilot(
  allyFleets: Fleet[],
  enemyFleets: Fleet[] = [],
  opts?: { nationFund?: number; unlockedSectorIds?: string[] }
): PilotAccount {
  const base = createDefaultPilotAccount('Commander', 'striker', []);
  return {
    ...base,
    unlockedSectorIds: opts?.unlockedSectorIds ?? [],
    baseStates: createInitialBaseStates(),
    nationFund: opts?.nationFund ?? 100000,
    fleets: {
      ally: allyFleets,
      enemy: enemyFleets,
      reserve: { ally: 0, enemy: 0 },
    },
    admirals: createInitialPilotAdmiralsState(),
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
  };
}

function makeUnit(
  id: string,
  side: 'ally' | 'enemy',
  fleetId?: string
): CombatUnit {
  const base = buildCombatUnit({
    id,
    name: id,
    callsign: id,
    side,
    row: 'front',
    isPlayer: false,
    classId: 'striker',
    level: 10,
    allocatedPoints: { ...EMPTY_STAT_BLOCK },
  });
  return {
    ...base,
    derived: {
      ...base.derived,
      dodgeChance: 0,
      critChance: 0,
      defenseRating: 100,
      attackPower: 200,
    },
    ...(fleetId ? { forceGroup: 'fleet' as const, fleetId } : {}),
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('BR-20 Fleet Admirals', () => {
  it('(a) Ranger fleet gets ATK +100% in round 1 and +10% from round 2; other fleets unchanged', () => {
    installTestMap(
      [
        { id: 'cap_a', name: 'Capital', baseType: 'capital', faction: 'allied' },
        { id: 'base_a', name: 'Base A', baseType: 'outpost', faction: 'allied' },
      ],
      [['cap_a', 'base_a']]
    );
    const adminConfig: AdminConfig = createDefaultAdminConfig();
    let pilot = makePilot([
      makeFleet('flt_ranger', 'ally', 'base_a'),
      makeFleet('flt_other', 'ally', 'base_a'),
    ]);
    const assigned = assignAdmiral(pilot, 'flt_ranger', 'A06', adminConfig.admirals);
    expect(assigned.ok).toBe(true);
    pilot = assigned.pilot;

    const plan = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_ranger', 'flt_other'],
      enemyFleetIds: [],
      adminConfig,
    });

    const rangerUnit = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_ranger', 'ally', 'flt_ranger'),
      plan
    );
    const otherUnit = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_other', 'ally', 'flt_other'),
      plan
    );
    const target = makeUnit('u_enemy', 'enemy');

    expect(
      getUnitAdmiralRoundMods(rangerUnit, 1, false, { dynamicOnly: true }).atkPct
    ).toBe(100);
    expect(
      getUnitAdmiralRoundMods(rangerUnit, 2, false, { dynamicOnly: true }).atkPct
    ).toBe(10);
    expect(
      getUnitAdmiralRoundMods(otherUnit, 1, false, { dynamicOnly: true }).atkPct
    ).toBe(0);
    expect(
      getUnitAdmiralRoundMods(otherUnit, 2, false, { dynamicOnly: true }).atkPct
    ).toBe(0);

    const unitsCtx = [rangerUnit, otherUnit, target];
    const r1RangerDmg = applyDamageToUnit(unitsCtx, rangerUnit, target, 200, {
      round: 1,
      tag: 'ATTACK',
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      rng: () => 0.5,
      adminConfig,
    }).damageDealt;
    const r1OtherDmg = applyDamageToUnit(unitsCtx, otherUnit, target, 200, {
      round: 1,
      tag: 'ATTACK',
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      rng: () => 0.5,
      adminConfig,
    }).damageDealt;
    const r2RangerDmg = applyDamageToUnit(unitsCtx, rangerUnit, target, 200, {
      round: 2,
      tag: 'ATTACK',
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      rng: () => 0.5,
      adminConfig,
    }).damageDealt;

    expect(r1RangerDmg).toBe(Math.round(r1OtherDmg * 2));
    expect(r2RangerDmg).toBe(Math.round(r1OtherDmg * 1.1));
  });

  it('(b) Thống soái at capital gives nothing to battle at base A; at A gives side DEF +10%; two recruits count once (+5%)', () => {
    installTestMap(
      [
        { id: 'cap_a', name: 'Capital', baseType: 'capital', faction: 'allied' },
        { id: 'base_a', name: 'Base A', baseType: 'outpost', faction: 'allied' },
      ],
      [['cap_a', 'base_a']]
    );
    const adminConfig = createDefaultAdminConfig();
    let pilot = makePilot([
      makeFleet('flt_cap', 'ally', 'cap_a'),
      makeFleet('flt_a1', 'ally', 'base_a'),
      makeFleet('flt_a2', 'ally', 'base_a'),
    ]);
    pilot = assignAdmiral(pilot, 'flt_cap', 'A04', adminConfig.admirals).pilot;

    // A04 is at capital, NOT fighting at base_a -> 0 side DEF bonus
    const planAway = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_a1'],
      enemyFleetIds: [],
      adminConfig,
    });
    const baseAlly = makeUnit('u_garrison', 'ally');
    const unitAway = applyBattleAdmiralEffectsToUnit(baseAlly, planAway);
    expect(unitAway.derived.defenseRating).toBe(100);

    // Move A04's fleet into battle at base_a -> every ally unit gets DEF +10%
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === 'flt_cap' ? { ...f, locationId: 'base_a' } : f
        ),
      },
    };
    const planPresent = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_cap'],
      enemyFleetIds: [],
      adminConfig,
    });
    const unitWithA04 = applyBattleAdmiralEffectsToUnit(baseAlly, planPresent);
    expect(unitWithA04.derived.defenseRating).toBe(110);

    // Two Thống soái recruits in one battle count ONCE (+5% DEF, not +10%)
    const rec1 = recruitAdmiral(pilot, 'thong_soai', adminConfig, {
      faction: 'ally',
      rng: () => 0.1,
    });
    expect(rec1.ok).toBe(true);
    const rec2 = recruitAdmiral(rec1.pilot, 'thong_soai', adminConfig, {
      faction: 'ally',
      rng: () => 0.7,
    });
    expect(rec2.ok).toBe(true);
    pilot = assignAdmiral(rec2.pilot, 'flt_a1', rec1.admiralId!, adminConfig.admirals).pilot;
    pilot = assignAdmiral(pilot, 'flt_a2', rec2.admiralId!, adminConfig.admirals).pilot;

    const planTwoRecruits = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_a1', 'flt_a2'],
      enemyFleetIds: [],
      adminConfig,
    });
    const unitTwoRecruits = applyBattleAdmiralEffectsToUnit(baseAlly, planTwoRecruits);
    expect(unitTwoRecruits.derived.defenseRating).toBe(105);
  });

  it('(c) Phản công: 2 losses at her base -> side ATK +20% / DEF +10%, fleet ATK +40%; win resets to 0', () => {
    installTestMap(
      [
        { id: 'cap_a', name: 'Capital', baseType: 'capital', faction: 'allied' },
        { id: 'base_a', name: 'Base A', baseType: 'outpost', faction: 'allied' },
      ],
      [['cap_a', 'base_a']]
    );
    const adminConfig = createDefaultAdminConfig();
    let pilot = makePilot([makeFleet('flt_a20', 'ally', 'base_a')]);
    pilot = assignAdmiral(pilot, 'flt_a20', 'A20', adminConfig.admirals).pilot;

    // 2 losses at base_a
    pilot = recordBattleOutcomeForAdmirals(pilot, 'base_a', 'enemy', adminConfig.admirals);
    pilot = recordBattleOutcomeForAdmirals(pilot, 'base_a', 'enemy', adminConfig.admirals);

    const planAfter2Losses = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_a20'],
      enemyFleetIds: [],
      adminConfig,
    });

    const sideUnit = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_side', 'ally'),
      planAfter2Losses
    );
    const fleetUnit = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_a20', 'ally', 'flt_a20'),
      planAfter2Losses
    );

    const sideMods = getUnitAdmiralRoundMods(sideUnit, 1, false, { dynamicOnly: true });
    const fleetMods = getUnitAdmiralRoundMods(fleetUnit, 1, false, { dynamicOnly: true });

    // Side: ATK +20%, DEF +10%
    expect(sideMods.atkPct).toBe(20);
    expect(sideUnit.derived.defenseRating).toBe(110);
    // Fleet: side ATK +20% + fleet ATK +40% = +60% (fleet portion = +40%)
    expect(fleetMods.atkPct - sideMods.atkPct).toBe(40);
    expect(fleetMods.atkPct).toBe(60);

    // A win at base_a resets stacks to 0
    pilot = recordBattleOutcomeForAdmirals(pilot, 'base_a', 'ally', adminConfig.admirals);
    const planAfterWin = computeBattleAdmiralPlan({
      pilot,
      sectorId: 'base_a',
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['flt_a20'],
      enemyFleetIds: [],
      adminConfig,
    });
    const resetSide = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_side2', 'ally'),
      planAfterWin
    );
    const resetFleet = applyBattleAdmiralEffectsToUnit(
      makeUnit('u_a20_2', 'ally', 'flt_a20'),
      planAfterWin
    );
    expect(
      getUnitAdmiralRoundMods(resetSide, 1, false, { dynamicOnly: true }).atkPct
    ).toBe(0);
    expect(resetSide.derived.defenseRating).toBe(100);
    expect(
      getUnitAdmiralRoundMods(resetFleet, 1, false, { dynamicOnly: true }).atkPct
    ).toBe(0);
  });

  it('(d) Recruit admiral = 50% numbers, costs 10.000 CR (with 10% floor), named "Đô đốc <random> · Chuyên môn: Xạ thủ"', () => {
    installTestMap(
      [{ id: 'cap_a', name: 'Capital', baseType: 'capital', faction: 'allied' }],
      []
    );
    const adminConfig = createDefaultAdminConfig();
    const pilot = makePilot([], [], { nationFund: 50000 });

    const res = recruitAdmiral(pilot, 'xa_thu', adminConfig, {
      faction: 'ally',
      rng: () => 0.25,
    });
    expect(res.ok).toBe(true);
    expect(res.costPaid).toBe(10000);
    expect(res.pilot.nationFund).toBe(40000);

    const adm = resolveAdmiralById(res.pilot, res.admiralId!, adminConfig.admirals);
    expect(adm).not.toBeNull();
    expect(adm!.tier).toBe('recruit');
    expect(adm!.scale).toBe(0.5);

    const displayVi = formatAdmiralDisplayName(adm!, 'vi');
    expect(displayVi).toMatch(/^Đô đốc .+ · Chuyên môn: Xạ thủ$/);
    expect(displayVi).not.toBe('Đô đốc Xạ thủ');

    // 50% of Xạ thủ (accuracy 5 -> 2.5, crit 5 -> 2.5, critDmg 20 -> 10)
    const accEff = adm!.classDef.effects.find((e) => e.key === 'accuracyPct')!;
    const critEff = adm!.classDef.effects.find((e) => e.key === 'critPct')!;
    const critDmgEff = adm!.classDef.effects.find((e) => e.key === 'critDmgPct')!;
    expect(getScaledEffectValue(accEff, adm!)).toBe(2.5);
    expect(getScaledEffectValue(critEff, adm!)).toBe(2.5);
    expect(getScaledEffectValue(critDmgEff, adm!)).toBe(10);

    // 10% reduction floor respected under extreme Hỗ trợ QG recruit reductions
    const heavilyDiscountedPilot: PilotAccount = {
      ...pilot,
      nationBuffs: {
        ally: {
          support: { rank: 10 },
          guard: { rank: 0, battleThisMonth: false },
          momentum: { rank: 0, idle: 0 },
        },
        enemy: {
          support: { rank: 0 },
          guard: { rank: 0, battleThisMonth: false },
          momentum: { rank: 0, idle: 0 },
        },
      },
    };
    const extremeAdmin: AdminConfig = {
      ...adminConfig,
      nationBuffs: {
        ...adminConfig.nationBuffs!,
        floorPct: 10,
        support: {
          ...adminConfig.nationBuffs!.support,
          recruitPctPerRank: -20, // -200% raw -> floored to 10% of 10000 = 1000
        },
      },
    };
    expect(getEffectiveAdmiralRecruitCost(heavilyDiscountedPilot, extremeAdmin)).toBe(
      1000
    );
  });

  it('(e) Thần tốc fleet 5 flight hops = 10 days; Trinh sát at a base gives +2 intel on an adjacent enemy base', () => {
    installTestMap(
      [
        { id: 'n0', name: 'N0', baseType: 'outpost', faction: 'allied' },
        { id: 'n1', name: 'N1', baseType: 'outpost', faction: 'allied' },
        { id: 'n2', name: 'N2', baseType: 'outpost', faction: 'allied' },
        { id: 'n3', name: 'N3', baseType: 'outpost', faction: 'allied' },
        { id: 'n4', name: 'N4', baseType: 'outpost', faction: 'allied' },
        { id: 'n5', name: 'N5', baseType: 'outpost', faction: 'allied' },
        { id: 'e1', name: 'Enemy 1', baseType: 'outpost', faction: 'hostile' },
        { id: 'e2', name: 'Enemy 2', baseType: 'outpost', faction: 'hostile' },
      ],
      [
        ['n0', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', 'n4'],
        ['n4', 'n5'],
        ['n5', 'e1'],
        ['e1', 'e2'],
      ]
    );
    const baseAdmin = createDefaultAdminConfig();
    const adminConfig: AdminConfig = {
      ...baseAdmin,
      fleets: {
        ...baseAdmin.fleets!,
        speedMult: { base: 1, national: 1, commander: 1 },
      },
    };
    let pilot = makePilot(
      [
        makeFleet('flt_speed', 'ally', 'n0'),
        makeFleet('flt_recon', 'ally', 'n5'),
      ],
      [],
      { unlockedSectorIds: [] }
    );

    // Baseline 5 flight hops without Thần tốc = 15 days; base intel on adjacent e1 = 2, 2-hop e2 = 0
    const baseRoute = computeRoute(
      pilot,
      'ally',
      'n0',
      'n5',
      pilot.fleets!.ally[0],
      adminConfig
    );
    expect(baseRoute?.totalDays).toBe(15);
    expect(getEnemyIntelLevel(pilot, 'e1')).toBe(2);
    expect(getEnemyIntelLevel(pilot, 'e2')).toBe(0);

    // Assign A10 Rin Kisaragi (Thần tốc) -> 5 hops * (3 - 1) = 10 days
    pilot = assignAdmiral(pilot, 'flt_speed', 'A10', adminConfig.admirals).pilot;
    const speedFleet = pilot.fleets!.ally.find((f) => f.id === 'flt_speed')!;
    const speedRoute = computeRoute(
      pilot,
      'ally',
      'n0',
      'n5',
      speedFleet,
      adminConfig
    );
    expect(speedRoute?.totalDays).toBe(10);

    // Assign A18 Hana Mizuki (Trinh sát) at n5 -> +2 intel on adjacent e1 (2+2 -> capped at 3) and +1 on 2-hop e2 (0+1 -> 1)
    pilot = assignAdmiral(pilot, 'flt_recon', 'A18', adminConfig.admirals).pilot;
    expect(getAdmiralIntelBonusForSector(pilot, 'e1', adminConfig.admirals)).toBe(2);
    expect(getEnemyIntelLevel(pilot, 'e1')).toBe(3);
    expect(getAdmiralIntelBonusForSector(pilot, 'e2', adminConfig.admirals)).toBe(1);
    expect(getEnemyIntelLevel(pilot, 'e2')).toBe(1);
  });
});
