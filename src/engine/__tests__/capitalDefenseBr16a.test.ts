import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseRuntimeState,
  BattleState,
  PilotAccount,
} from '../../types/game';
import { parseStructuredCombatLogRow } from '../../utils/combatLogFormat';
import { getBaseSiege } from '../baseSiege';
import { createInitialBattleState } from '../combat';
import {
  DEFAULT_CAPITAL_DEFENSE_CONFIG,
  getCapitalSkill19RawDamage,
  getCapitalSkill20ChancePct,
  getCapitalSkill20RawDamage,
  onRoundStart,
} from '../capitalDefense';
import { computePartyAnchorLevel } from '../enemyLevel';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';

function getCapitals() {
  const nodes = getMapNodes();
  const capitals = nodes.filter((n) => n.baseType === 'capital');
  const alliedCapital =
    capitals.find((n) => n.initialFaction === 'allied') ?? capitals[0];
  const hostileCapital =
    capitals.find((n) => n.initialFaction === 'hostile') ??
    capitals.find((n) => n.id !== alliedCapital?.id) ??
    capitals[1];
  return { alliedCapital, hostileCapital };
}

function makeCapitalSetup(
  sectorId: string,
  faction: 'allied' | 'hostile',
  avgPct: number,
  buildingLevelSum = 10
): { pilot: PilotAccount; admin: AdminConfig } {
  const fresh = createFreshCampaignState('TestCmdr', 'striker');
  const admin = createDefaultAdminConfig();
  admin.maxUnitsPerSide = 50;
  if (admin.forceCommit) {
    admin.forceCommit.switchOn = true;
  }
  const activeId = fresh.pilot.activeGearId;
  const pilot: PilotAccount = {
    ...fresh.pilot,
    squadFormation: fresh.pilot.squadFormation?.filter((u) => u.isPlayer) ?? [],
    gears: {
      ...fresh.pilot.gears,
      [activeId]: {
        ...fresh.pilot.gears[activeId],
        level: 20,
      },
    },
  };

  const node = getMapNodes().find((n) => n.id === sectorId)!;
  const life = {
    tier: 5,
    pop: 50000,
    supply: 100,
    score: 80,
    traits: [],
    fund: 10000,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    localSquad: { ready: 4, damagedUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [] },
    buildings:
      buildingLevelSum > 0
        ? [
            {
              id: 'nha_dan',
              level: buildingLevelSum,
              doneDay: null,
            },
          ]
        : [],
    lastUpdateDay: 1,
  };

  const existingBase = pilot.baseStates?.[sectorId];
  const baseStub: BaseRuntimeState = {
    ...(existingBase ?? {
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    }),
    faction,
    life,
  };
  const fullSiege = getBaseSiege(
    baseStub,
    node.baseType,
    admin.baseSiege,
    admin.baseLife,
    admin.baseTypes,
    node.baseTypeVariant
  );
  // Set both HP% and shield% to avgPct so avg(HP%, shield%) === avgPct exactly
  const targetHp = Math.round((fullSiege.maxHp * avgPct) / 100);
  const targetShield = Math.round((fullSiege.maxShield * avgPct) / 100);
  pilot.baseStates = {
    ...pilot.baseStates,
    [sectorId]: {
      ...baseStub,
      siegeHp: targetHp,
      siegeShield: targetShield,
      siegeMaxSnapshot: {
        hp: fullSiege.maxHp,
        shield: fullSiege.maxShield,
      },
    },
  };

  return { pilot, admin };
}

describe('BR-16a Capital Defense thresholds & skills #19/#20', () => {
  it('(a) thresholds at 65% (Báo động đỏ only), 41% (+ Viện binh +10 GEAR at anchor+3), 25% (all three + DEF + capitalGuardianCall)', () => {
    const { alliedCapital } = getCapitals();
    const quietRng = () => 0.99; // prevent round-1 skill proc from distorting setup checks

    // 65%: only Báo động đỏ
    const s65 = makeCapitalSetup(alliedCapital.id, 'allied', 65);
    const b65 = createInitialBattleState(
      s65.pilot,
      alliedCapital.id,
      quietRng,
      undefined,
      s65.admin,
      'defend'
    );
    expect(b65.capitalDefense?.active).toBe(true);
    expect(b65.capitalDefense?.activeStepIds).toEqual(['bao_dong_do']);
    expect(b65.capitalDefense?.skillsEnabled).toBe(true);
    expect(b65.units.filter((u) => u.forceGroup === 'royal')).toHaveLength(0);
    expect(b65.capitalGuardianCall).toBeUndefined();

    // 41%: Báo động đỏ + Viện binh hoàng gia (+10 GEAR at anchor + 3, right after local)
    const s41 = makeCapitalSetup(alliedCapital.id, 'allied', 41);
    const b41 = createInitialBattleState(
      s41.pilot,
      alliedCapital.id,
      quietRng,
      undefined,
      s41.admin,
      'defend'
    );
    expect(b41.capitalDefense?.activeStepIds).toEqual([
      'bao_dong_do',
      'vien_binh',
    ]);
    const royal41 = b41.units.filter(
      (u) => u.side === 'ally' && u.forceGroup === 'royal'
    );
    expect(royal41).toHaveLength(10);
    // Player is lv 20, no wingmen => anchor 20 => royal level 23
    expect(royal41.every((u) => u.level === 23)).toBe(true);
    expect(b41.capitalGuardianCall).toBeUndefined();
    const startLog41 = b41.log.find(
      (l) => l.templateKey === 'log.capitalDefenseStart'
    );
    expect(startLog41).toBeDefined();
    expect(parseStructuredCombatLogRow('vi', startLog41!).sentence).toBe(
      `Thủ đô ${alliedCapital.name} · Báo động đỏ · Viện binh hoàng gia (+10 GEAR)`
    );

    // 25%: all three steps + holder DEF bonus + capitalGuardianCall = true
    const s25 = makeCapitalSetup(alliedCapital.id, 'allied', 25);
    const b25 = createInitialBattleState(
      s25.pilot,
      alliedCapital.id,
      quietRng,
      undefined,
      s25.admin,
      'defend'
    );
    expect(b25.capitalDefense?.activeStepIds).toEqual([
      'bao_dong_do',
      'vien_binh',
      'tu_thu',
    ]);
    expect(b25.capitalGuardianCall).toBe(true);
    expect(
      b25.units.filter((u) => u.side === 'ally' && u.forceGroup === 'royal')
    ).toHaveLength(10);
    // Tử thủ adds +20% DEF to holder-side GEAR (compare player DEF at 25% vs 65%)
    const playerDef65 = b65.units.find((u) => u.isPlayer)!.derived.defenseRating;
    const playerDef25 = b25.units.find((u) => u.isPlayer)!.derived.defenseRating;
    expect(playerDef25).toBeGreaterThan(playerDef65);
  });

  it('(b) skill #19 fires at most once per 4 rounds (cooldown 3), exact raw damage, pierces shield, never evaded, capped at 30% current HP', () => {
    const { alliedCapital } = getCapitals();
    const { pilot, admin } = makeCapitalSetup(alliedCapital.id, 'allied', 65, 10);
    const baseBattle = createInitialBattleState(
      pilot,
      alliedCapital.id,
      () => 0.99,
      4,
      admin,
      'defend'
    );
    // Expected raw damage = 1000 * 5 + 200 * 10 = 7000
    expect(
      getCapitalSkill19RawDamage(
        baseBattle.capitalDefense!,
        DEFAULT_CAPITAL_DEFENSE_CONFIG,
        false
      )
    ).toBe(7000);

    // Prepare two opposing targets: one high HP (takes full 7000), one low HP (capped at 30% of 10000 = 3000)
    // Both have massive shield & 100% evasion to verify pierce + unavoidable.
    const enemies = baseBattle.units.filter((u) => u.side === 'enemy');
    const highEnemyId = enemies[0].id;
    const lowEnemyId = enemies[1].id;
    const preparedUnits = baseBattle.units.map((u) => {
      if (u.id === highEnemyId) {
        return {
          ...u,
          hp: 100000,
          shield: 50000,
          derived: { ...u.derived, maxHp: 100000, maxShield: 50000, dodgeChance: 100 },
        };
      }
      if (u.id === lowEnemyId) {
        return {
          ...u,
          hp: 10000,
          shield: 50000,
          derived: { ...u.derived, maxHp: 10000, maxShield: 50000, dodgeChance: 100 },
        };
      }
      return u;
    });

    // Reset lastProcessedRound to 0 so we can drive rounds 1..5 cleanly; rng sequence: 0.0 (skill19 hits), 0.99 (skill20 misses)
    let state: BattleState = {
      ...baseBattle,
      units: preparedUnits,
      capitalDefense: {
        ...baseBattle.capitalDefense!,
        lastProcessedRound: 0,
        lastSkill19Round: null,
      },
    };
    const makeOnly19Rng = () => {
      let call = 0;
      return () => {
        call += 1;
        return call === 1 ? 0.0 : 0.99;
      };
    };

    const r1 = onRoundStart(state, {
      round: 1,
      adminConfig: admin,
      rng: makeOnly19Rng(),
    });
    expect(r1.triggeredSkills).toEqual(['skill19']);
    const highAfterR1 = r1.units.find((u) => u.id === highEnemyId)!;
    const lowAfterR1 = r1.units.find((u) => u.id === lowEnemyId)!;
    // Pierced shield (50000 untouched) & never evaded
    expect(highAfterR1.shield).toBe(50000);
    expect(highAfterR1.hp).toBe(100000 - 7000);
    expect(lowAfterR1.shield).toBe(50000);
    expect(lowAfterR1.hp).toBe(10000 - 3000); // 30% cap of 10000

    // Verify log formatting & skill icon actionKind
    expect(r1.logs).toHaveLength(1);
    const structured = parseStructuredCombatLogRow('vi', r1.logs[0]);
    expect(structured.sentence).toContain(
      `Thủ đô ${alliedCapital.name}: [Thánh Quang Lĩnh Vực] gây`
    );
    expect(structured.sentence).toContain(`lên ${enemies.length} mục tiêu`);
    expect(structured.actionKind).toBe('skill');

    // Rounds 2, 3, 4: on cooldown (cooldownRounds = 3), #19 MUST NOT fire even with rng = 0
    state = { ...state, units: r1.units, capitalDefense: r1.capitalDefense };
    for (const r of [2, 3, 4]) {
      const res = onRoundStart(state, {
        round: r,
        adminConfig: admin,
        rng: () => 0.0,
      });
      expect(res.triggeredSkills).not.toContain('skill19');
      state = { ...state, units: res.units, capitalDefense: res.capitalDefense };
    }

    // Round 5: cooldown expired -> #19 fires again!
    const r5 = onRoundStart(state, {
      round: 5,
      adminConfig: admin,
      rng: makeOnly19Rng(),
    });
    expect(r5.triggeredSkills).toEqual(['skill19']);
  });

  it('(c) skill #20 chance 55%; Enhanced (guardianPresent) doubles damage, cooldown 2, chance 85%, cap 40%', () => {
    const { alliedCapital } = getCapitals();
    const { pilot, admin } = makeCapitalSetup(alliedCapital.id, 'allied', 65, 10);
    const baseBattle = createInitialBattleState(
      pilot,
      alliedCapital.id,
      () => 0.99,
      4,
      admin,
      'defend'
    );
    const cfg = DEFAULT_CAPITAL_DEFENSE_CONFIG;
    const capState = baseBattle.capitalDefense!;

    // Normal #20 chance = 30 + 5*5 = 55%, raw = 500*5 + 300*10 = 5500
    expect(getCapitalSkill20ChancePct(capState, cfg, false)).toBe(55);
    expect(getCapitalSkill20RawDamage(capState, cfg, false)).toBe(5500);
    // Enhanced #20 chance = 55 + 30 = 85%, raw = 11000; #19 raw = 14000
    expect(getCapitalSkill20ChancePct(capState, cfg, true)).toBe(85);
    expect(getCapitalSkill20RawDamage(capState, cfg, true)).toBe(11000);
    expect(getCapitalSkill19RawDamage(capState, cfg, true)).toBe(14000);

    const enemyId = baseBattle.units.find((u) => u.side === 'enemy')!.id;
    const prepBattle = (guardianPresent: boolean, hp = 20000, shield = 0) => ({
      ...baseBattle,
      guardianPresent,
      units: baseBattle.units.map((u) =>
        u.id === enemyId
          ? {
              ...u,
              hp,
              shield,
              derived: { ...u.derived, maxHp: hp, maxShield: shield },
            }
          : u
      ),
      capitalDefense: {
        ...capState,
        lastProcessedRound: 0,
        lastSkill19Round: null,
      },
    });

    // Normal #20 boundary: 0.54 (<55%) fires, 0.55 (>=55%) misses (and 0.54 >= 30% so #19 misses)
    const nHit = onRoundStart(prepBattle(false, 100000, 0), {
      round: 1,
      adminConfig: admin,
      rng: () => 0.54,
    });
    expect(nHit.triggeredSkills).toEqual(['skill20']);
    expect(nHit.units.find((u) => u.id === enemyId)!.hp).toBe(100000 - 5500);

    const nMiss = onRoundStart(prepBattle(false, 100000, 0), {
      round: 1,
      adminConfig: admin,
      rng: () => 0.55,
    });
    expect(nMiss.triggeredSkills).toEqual([]);

    // Enhanced #20 boundary: 0.84 (<85%) fires with 2x damage & 40% cap; 0.85 (>=85%) misses
    const eHitCap = onRoundStart(prepBattle(true, 20000, 0), {
      round: 1,
      adminConfig: admin,
      rng: () => 0.84,
    });
    expect(eHitCap.triggeredSkills).toEqual(['skill20']);
    // Raw 11000 > 40% of 20000 (8000) => capped at 8000
    expect(eHitCap.units.find((u) => u.id === enemyId)!.hp).toBe(20000 - 8000);
    expect(parseStructuredCombatLogRow('vi', eHitCap.logs[0]).sentence).toContain(
      '[Quang Kiếm lĩnh vực · Cường hóa]'
    );

    const eMiss = onRoundStart(prepBattle(true, 100000, 0), {
      round: 1,
      adminConfig: admin,
      rng: () => 0.85,
    });
    expect(eMiss.triggeredSkills).toEqual([]);

    // Enhanced #19 cooldown = 2 -> fires round 1, blocked rounds 2 & 3, fires round 4
    let eState: BattleState = prepBattle(true, 100000, 50000);
    const eR1 = onRoundStart(eState, {
      round: 1,
      adminConfig: admin,
      rng: () => 0.0,
    });
    expect(eR1.triggeredSkills).toContain('skill19');
    expect(parseStructuredCombatLogRow('vi', eR1.logs[0]).sentence).toContain(
      '[Thánh Quang Lĩnh Vực · Cường hóa]'
    );
    expect(eR1.units.find((u) => u.id === enemyId)!.hp).toBe(100000 - 14000);
    eState = { ...eState, units: eR1.units, capitalDefense: eR1.capitalDefense };
    for (const r of [2, 3]) {
      const res = onRoundStart(eState, {
        round: r,
        adminConfig: admin,
        rng: () => 0.0,
      });
      expect(res.triggeredSkills).not.toContain('skill19');
      eState = { ...eState, units: res.units, capitalDefense: res.capitalDefense };
    }
    const eR4 = onRoundStart(eState, {
      round: 4,
      adminConfig: admin,
      rng: () => 0.0,
    });
    expect(eR4.triggeredSkills).toContain('skill19');
  });

  it('(d) patrol & pirate battles at a capital get none; enemy capital works identically for the enemy side', () => {
    const { alliedCapital, hostileCapital } = getCapitals();
    const quietRng = () => 0.99;

    // Patrol at allied capital at 20% -> none
    const patrolSetup = makeCapitalSetup(alliedCapital.id, 'allied', 20);
    const patrolBattle = createInitialBattleState(
      patrolSetup.pilot,
      alliedCapital.id,
      quietRng,
      4,
      patrolSetup.admin,
      'patrol'
    );
    expect(patrolBattle.capitalDefense).toBeUndefined();
    expect(patrolBattle.capitalGuardianCall).toBeUndefined();
    expect(patrolBattle.units.filter((u) => u.forceGroup === 'royal')).toHaveLength(0);

    // Pirate battle (event + pirate sourceId) at allied capital at 20% -> none
    const pirateBattle = createInitialBattleState(
      patrolSetup.pilot,
      alliedCapital.id,
      quietRng,
      4,
      patrolSetup.admin,
      'event',
      'pirate_raid_test_1'
    );
    expect(pirateBattle.capitalDefense).toBeUndefined();
    expect(pirateBattle.capitalGuardianCall).toBeUndefined();
    expect(pirateBattle.units.filter((u) => u.forceGroup === 'royal')).toHaveLength(0);

    // Enemy capital at 25% assaulted by player -> enemy holder gets all 3 steps, +10 royal GEAR at anchor+3, capitalGuardianCall, and skills hit allies!
    const enemySetup = makeCapitalSetup(hostileCapital.id, 'hostile', 25, 10);
    const enemyBattle = createInitialBattleState(
      enemySetup.pilot,
      hostileCapital.id,
      quietRng,
      undefined,
      enemySetup.admin,
      'assault'
    );
    expect(enemyBattle.capitalDefense?.active).toBe(true);
    expect(enemyBattle.capitalDefense?.holderSide).toBe('enemy');
    expect(enemyBattle.capitalDefense?.activeStepIds).toEqual([
      'bao_dong_do',
      'vien_binh',
      'tu_thu',
    ]);
    expect(enemyBattle.capitalGuardianCall).toBe(true);
    const enemyRoyal = enemyBattle.units.filter(
      (u) => u.side === 'enemy' && u.forceGroup === 'royal'
    );
    expect(enemyRoyal).toHaveLength(10);
    const enemyAnchor = computePartyAnchorLevel(
      enemyBattle.units.filter((u) => u.side === 'ally' && u.forceGroup !== 'royal'),
      20
    );
    expect(enemyRoyal.every((u) => u.level === enemyAnchor + 3)).toBe(true);

    // Enemy capital skills damage ALLY units (opposing side of enemy holder)
    const playerBefore = enemyBattle.units.find((u) => u.isPlayer)!;
    const r2 = onRoundStart(
      {
        ...enemyBattle,
        units: enemyBattle.units.map((u) =>
          u.isPlayer
            ? {
                ...u,
                hp: 100000,
                shield: 50000,
                derived: { ...u.derived, maxHp: 100000, maxShield: 50000 },
              }
            : u
        ),
      },
      { round: 2, adminConfig: enemySetup.admin, rng: () => 0.0 }
    );
    expect(r2.triggeredSkills).toContain('skill19');
    const playerAfter = r2.units.find((u) => u.id === playerBefore.id)!;
    expect(playerAfter.hp).toBeLessThan(100000);
  });
});
