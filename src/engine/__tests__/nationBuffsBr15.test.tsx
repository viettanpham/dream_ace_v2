import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import type {
  AutoMissionRun,
  BaseRuntimeState,
  PilotAccount,
} from '../../types/game';
import { generateMapPack } from '../mapGenerator';
import { createFreshCampaignState } from '../migration';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { getEffectiveRecruitCost } from '../baseEconomy';
import { computeEffectiveGearRepairDays } from '../gearRecovery';
import {
  DEFAULT_NATION_BUFFS_CONFIG,
  getGuardCapitalRepairPct,
  getGuardDefBonusPct,
  getNationBuffsBattleSideBonus,
  getRevengeBattleBonus,
  getSupportRecruitCostPct,
  onNationBuffsBaseOwnerChange,
  recordCapitalDefenceBattle,
  recordCommanderBattleRevenge,
  syncSupportRankUpward,
  tickMonthlyNationBuffs,
} from '../nationBuffs';
import { tickAutoMissionsForDay } from '../autoMissions';

function setAlliedBaseCount(
  pilot: PilotAccount,
  count: number
): PilotAccount {
  const nodes = getMapNodes();
  const alliedCap = nodes.find(
    (n) => n.baseType === 'capital' && n.initialFaction === 'allied'
  );
  const nonCap = nodes.filter((n) => n.baseType !== 'capital');
  const hostileCap = nodes.find(
    (n) => n.baseType === 'capital' && n.initialFaction === 'hostile'
  );
  const ordered = [
    ...(alliedCap ? [alliedCap] : []),
    ...nonCap,
    ...(hostileCap ? [hostileCap] : []),
  ];
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  for (let i = 0; i < ordered.length; i++) {
    const node = ordered[i];
    const prev = nextBaseStates[node.id];
    const faction = i < count ? 'allied' : 'hostile';
    nextBaseStates[node.id] = {
      ...(prev ?? {
        sectorId: node.id,
        faction,
        status: 'operational',
        hp: 100,
        maxHp: 100,
        shield: 100,
        maxShield: 100,
      }),
      faction,
    };
  }
  return { ...pilot, baseStates: nextBaseStates };
}

describe('BR-15 National Buffs & Global Floor', () => {
  beforeAll(() => {
    setActiveMapPack(generateMapPack({ nodeCount: 20, seed: 'br15-42' }));
  });

  afterAll(() => {
    setActiveMapPack(null);
  });

  it('(a) Thủ vệ Thủ đô: lost battle -> R3, 4 won defences -> R7 (+40% DEF, -60% repair), quiet month -> R4', () => {
    const fresh = createFreshCampaignState('Br15Guard', 'striker');
    const alliedCap = getMapNodes().find(
      (n) => n.baseType === 'capital' && n.initialFaction === 'allied'
    )!;
    let pilot = fresh.pilot;

    // Enemy wins at our capital -> turns ON at R3 (+gainLost)
    const afterLoss = recordCapitalDefenceBattle(
      pilot,
      alliedCap.id,
      'allied',
      false,
      10,
      DEFAULT_NATION_BUFFS_CONFIG
    );
    pilot = afterLoss.pilot;
    expect(pilot.nationBuffs?.ally.guard.rank).toBe(3);
    expect(afterLoss.news.some((n) => n.kind === 'nation_buff')).toBe(true);

    // 4 more won defence battles -> R7
    for (let i = 0; i < 4; i++) {
      pilot = recordCapitalDefenceBattle(
        pilot,
        alliedCap.id,
        'allied',
        true,
        11 + i,
        DEFAULT_NATION_BUFFS_CONFIG
      ).pilot;
    }
    expect(pilot.nationBuffs?.ally.guard.rank).toBe(7);
    expect(
      getGuardDefBonusPct(pilot, alliedCap.id, 'allied', DEFAULT_NATION_BUFFS_CONFIG)
    ).toBe(40); // 10 + 5 * (7 - 1)
    expect(
      getGuardCapitalRepairPct(
        pilot,
        alliedCap.id,
        'allied',
        DEFAULT_NATION_BUFFS_CONFIG
      )
    ).toBe(-60); // -50 + -10 * floor(7 / 5)

    // Capital guardian ship of BR-16 does NOT receive Guard DEF bonus
    const guardianBonus = getNationBuffsBattleSideBonus(
      pilot,
      alliedCap.id,
      'defend',
      'ally',
      {
        isCapitalGuardian: true,
        nationBuffsCfg: DEFAULT_NATION_BUFFS_CONFIG,
      }
    );
    expect(guardianBonus.defPct).toBe(0);

    // First month tick clears battleThisMonth (battle happened this month -> no decay yet)
    pilot = tickMonthlyNationBuffs(pilot, 30, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.guard.rank).toBe(7);

    // Next quiet month (no defence battle) halves R7 -> ceil(7/2) = R4
    pilot = tickMonthlyNationBuffs(pilot, 60, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.guard.rank).toBe(4);
  });

  it('(b) Hỗ trợ Quốc gia: 10 bases R1, lose 3 -> R4; regain 2 (9 bases) -> month halves to R2 & stays R2; 12 bases -> halves until off', () => {
    const fresh = createFreshCampaignState('Br15Support', 'striker');
    let pilot = setAlliedBaseCount(fresh.pilot, 10);
    pilot = syncSupportRankUpward(pilot, 'allied', 1, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(1);

    // Lose 3 bases -> 7 bases -> target = 11 - 7 = R4 immediately
    pilot = setAlliedBaseCount(pilot, 7);
    pilot = syncSupportRankUpward(pilot, 'allied', 2, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(4);

    // Regain 2 bases -> 9 bases (target = 11 - 9 = R2); month start halves R4 -> R2 and stays R2
    pilot = setAlliedBaseCount(pilot, 9);
    pilot = tickMonthlyNationBuffs(pilot, 30, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(2);
    // Another month at 9 bases still stays at target R2 (never below count's rank)
    pilot = tickMonthlyNationBuffs(pilot, 60, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(2);

    // Grow to 12 bases (> rankMax 10) -> halves each month until off (R2 -> R1 -> 0)
    pilot = setAlliedBaseCount(pilot, 12);
    pilot = tickMonthlyNationBuffs(pilot, 90, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(1);
    pilot = tickMonthlyNationBuffs(pilot, 120, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(0);
  });

  it('(c) Khí thế: 3 captures R3 (+9% ATK in assaults only), 1 base lost -> 0; 3 idle months halves', () => {
    const fresh = createFreshCampaignState('Br15Momentum', 'striker');
    const nodes = getMapNodes().filter((n) => n.baseType !== 'capital');
    let pilot = fresh.pilot;

    // 3 captures -> R3
    for (let i = 0; i < 3; i++) {
      pilot = onNationBuffsBaseOwnerChange(
        pilot,
        nodes[i].id,
        'hostile',
        'allied',
        10 + i,
        DEFAULT_NATION_BUFFS_CONFIG
      ).pilot;
    }
    expect(pilot.nationBuffs?.ally.momentum.rank).toBe(3);

    // Assault gets +9% ATK, defend gets 0%
    const assaultBonus = getNationBuffsBattleSideBonus(
      pilot,
      nodes[3].id,
      'assault',
      'ally',
      {
        forPlayerUnit: false,
        nationBuffsCfg: DEFAULT_NATION_BUFFS_CONFIG,
      }
    );
    const defendBonus = getNationBuffsBattleSideBonus(
      pilot,
      nodes[0].id,
      'defend',
      'ally',
      {
        forPlayerUnit: false,
        nationBuffsCfg: DEFAULT_NATION_BUFFS_CONFIG,
      }
    );
    expect(assaultBonus.atkPct).toBe(9);
    expect(defendBonus.atkPct).toBe(0);

    // 3 idle months halves R3 -> ceil(3/2) = R2
    pilot = tickMonthlyNationBuffs(pilot, 30, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.momentum.rank).toBe(3);
    pilot = tickMonthlyNationBuffs(pilot, 60, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    pilot = tickMonthlyNationBuffs(pilot, 90, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.momentum.rank).toBe(3);
    pilot = tickMonthlyNationBuffs(pilot, 120, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.momentum.rank).toBe(2);
    expect(pilot.nationBuffs?.ally.momentum.idle).toBe(0);

    // Any base lost -> rank 0 immediately
    pilot = onNationBuffsBaseOwnerChange(
      pilot,
      nodes[0].id,
      'allied',
      'hostile',
      125,
      DEFAULT_NATION_BUFFS_CONFIG
    ).pilot;
    expect(pilot.nationBuffs?.ally.momentum.rank).toBe(0);
  });

  it('(d) Phục thù: 2 losses -> chỉ huy +12% ATK & side +6%; win resets; BR-12 auto runs do not count', () => {
    const fresh = createFreshCampaignState('Br15Revenge', 'striker');
    const alliedSector =
      getMapNodes().find(
        (n) =>
          n.baseType !== 'capital' &&
          fresh.pilot.baseStates[n.id]?.faction === 'allied'
      ) ??
      getMapNodes().find((n) => n.baseType !== 'capital') ??
      getMapNodes()[0];
    let pilot = fresh.pilot;

    // 2 chỉ huy losses -> streak 2
    pilot = recordCommanderBattleRevenge(
      pilot,
      false,
      alliedSector.id,
      5,
      DEFAULT_NATION_BUFFS_CONFIG
    ).pilot;
    pilot = recordCommanderBattleRevenge(
      pilot,
      false,
      alliedSector.id,
      6,
      DEFAULT_NATION_BUFFS_CONFIG
    ).pilot;
    expect(pilot.revengeStreak).toBe(2);

    const rev = getRevengeBattleBonus(pilot, DEFAULT_NATION_BUFFS_CONFIG);
    expect(rev.cmdAtkPct).toBe(12);
    expect(rev.sideAtkPct).toBe(6);

    const cmdSide = getNationBuffsBattleSideBonus(
      pilot,
      alliedSector.id,
      'patrol',
      'ally',
      {
        forPlayerUnit: true,
        nationBuffsCfg: DEFAULT_NATION_BUFFS_CONFIG,
      }
    );
    const allySide = getNationBuffsBattleSideBonus(
      pilot,
      alliedSector.id,
      'patrol',
      'ally',
      {
        forPlayerUnit: false,
        nationBuffsCfg: DEFAULT_NATION_BUFFS_CONFIG,
      }
    );
    expect(cmdSide.atkPct).toBe(12);
    expect(allySide.atkPct).toBe(6);

    // BR-12 auto mission finishing (lost or won) does NOT change revengeStreak
    const run: AutoMissionRun = {
      id: 'auto-test-revenge',
      sectorId: alliedSector.id,
      faction: 'allied',
      kind: 'patrol',
      forceRef: 'auto-test-revenge',
      committedGroups: [
        { group: 'local', regularCount: 1, spareCount: 0, total: 1 },
      ],
      ourStart: 1,
      enemyStart: 20,
      enemyLevel: 1,
      rewardMult: 1,
      won: false,
      ourTotalLosses: 1,
      enemyTotalLosses: 0,
      round: 0,
      rounds: 1,
      hoursPerRound: 2,
      startedAtWorldDay: 6,
      nextRoundWorldDay: 6.1,
      ourLeft: 1,
      enemyLeft: 20,
      startedDay: 6,
    };
    const pilotWithRun: PilotAccount = {
      ...pilot,
      autoRuns: [run],
    };
    const afterAuto = tickAutoMissionsForDay(
      pilotWithRun,
      20,
      fresh.adminConfig,
      () => 0.99
    ).pilot;
    expect(afterAuto.revengeStreak).toBe(2);

    // A win resets streak to 0
    pilot = recordCommanderBattleRevenge(
      pilot,
      true,
      alliedSector.id,
      21,
      DEFAULT_NATION_BUFFS_CONFIG
    ).pilot;
    expect(pilot.revengeStreak ?? 0).toBe(0);
  });

  it('(e) Global 10% floor: -140% on 10-day repair -> 1 day; recruit 1,500 with -90% Support and -50% policy -> 150', () => {
    // 10-day repair with total -140% reduction -> floored to 10% = 1 day
    expect(
      computeEffectiveGearRepairDays(
        10,
        0,
        0,
        -140,
        DEFAULT_NATION_BUFFS_CONFIG
      )
    ).toBe(1);

    // Recruit 1,500 CR with -90% Hỗ trợ QG (R9: 2 bases) and -50% policy -> 150 CR
    const fresh = createFreshCampaignState('Br15Floor', 'striker');
    let pilot = setAlliedBaseCount(fresh.pilot, 2); // 2 bases -> target R9 -> -90%
    pilot = syncSupportRankUpward(pilot, 'allied', 1, DEFAULT_NATION_BUFFS_CONFIG).pilot;
    expect(pilot.nationBuffs?.ally.support.rank).toBe(9);

    const supportPct = getSupportRecruitCostPct(
      pilot,
      'allied',
      DEFAULT_NATION_BUFFS_CONFIG
    );
    expect(supportPct).toBe(-90);

    const alliedCap = getMapNodes().find(
      (n) => n.baseType === 'capital' && n.initialFaction === 'allied'
    )!;
    const baseLife = pilot.baseStates[alliedCap.id]?.life;
    const lifeWithPolicy = {
      ...(baseLife ?? ({} as NonNullable<typeof baseLife>)),
      buildings: baseLife?.buildings ?? [],
      effectRows: [
        ...(baseLife?.effectRows ?? []),
        {
          key: 'recruitCostPct',
          value: -50,
          src: 'policy:test-50',
        },
      ],
    };
    const cfg = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      garrison: {
        ...DEFAULT_BASE_LIFE_CONFIG.garrison,
        recruitCost: 1500,
      },
    };
    const effectiveCost = getEffectiveRecruitCost(
      lifeWithPolicy,
      alliedCap.baseType,
      cfg,
      supportPct,
      DEFAULT_NATION_BUFFS_CONFIG
    );
    expect(effectiveCost).toBe(150);
  });
});
