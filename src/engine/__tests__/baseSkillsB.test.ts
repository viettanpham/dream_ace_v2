import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  BattleState,
  PilotAccount,
} from '../../types/game';
import { onRoundStart } from '../capitalDefense';
import { createInitialBattleState, resolveUnitAction } from '../combat';
import { getEffectiveUnitSpeed, isUnitStealthed } from '../combatStats';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';

function makeBaseSetup(
  sectorId: string,
  faction: 'allied' | 'hostile',
  buildings: Array<{ id: string; level: number }>
): { pilot: PilotAccount; admin: AdminConfig } {
  const fresh = createFreshCampaignState('TestCmdr', 'striker');
  const admin = createDefaultAdminConfig();
  admin.maxUnitsPerSide = 20;

  const life: BaseLifeState = {
    tier: 5,
    pop: 20000,
    supply: 100,
    score: 80,
    traits: [],
    fund: 50000,
    lastUpdateDay: 0,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    localSquad: { ready: 2, damagedUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [] },
    buildings: buildings.map((b) => ({
      id: b.id,
      level: b.level,
      doneDay: null,
    })),
  };

  const baseState: BaseRuntimeState = {
    ...(fresh.pilot.baseStates?.[sectorId] ?? {
      faction,
      status: 'operational',
      siegeShield: 10000,
      siegeHp: 10000,
    }),
    faction,
    status: 'operational',
    life,
  };

  const pilot: PilotAccount = {
    ...fresh.pilot,
    baseStates: {
      ...(fresh.pilot.baseStates ?? {}),
      [sectorId]: baseState,
    },
  };

  return { pilot, admin };
}

function pickNormalNode() {
  const nodes = getMapNodes();
  return (
    nodes.find(
      (n) => n.baseType !== 'capital' && n.baseType !== 'fire_platform'
    ) ?? nodes[0]
  );
}

describe('P2K PART B — Remaining 6 base combat skills (#10, #12, #13, #14, #15, #17)', () => {
  it('1) #14 drones at b5: spawns 3 invisible drones from round 3, fires for 3 rounds with 1 log line per round', () => {
    const node = pickNormalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'tt_uav_drone', level: 13 }, // b=5 -> 3 drones, uses=5
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );

    const enemyId = battle.units.find((u) => u.side === 'enemy')!.id;
    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
        usesCount: {},
        activeDrones: null,
      },
      units: battle.units
        .filter((u) => u.side === 'ally' || u.id === enemyId)
        .map((u) =>
          u.id === enemyId
            ? {
                ...u,
                hp: 50000,
                shield: 0,
                derived: { ...u.derived, maxHp: 50000 },
              }
            : u
        ),
    };
    const unitCountBefore = st.units.length;

    // Round 2: before startRound (3), does not fire
    const r2 = onRoundStart(st, { round: 2, adminConfig: admin, rng: () => 0 });
    expect(r2.triggeredBaseSkills).toEqual([]);

    // Round 3: spawns 3 drones and fires round 1 of 3
    // Each drone deals 2% * 50000 + 200 * 5 = 1000 + 1000 = 2000 -> 3 hits = 6000 total
    st = { ...st, units: r2.units, baseCombatSkills: r2.baseCombatSkills };
    const r3 = onRoundStart(st, { round: 3, adminConfig: admin, rng: () => 0 });
    expect(r3.triggeredBaseSkills).toContain('#14');
    expect(r3.units.length).toBe(unitCountBefore); // drones are invisible, no unit added
    expect(r3.logs.length).toBe(1); // one log line per round
    expect(r3.units.find((u) => u.id === enemyId)!.hp).toBe(50000 - 6000);
    expect(r3.baseCombatSkills?.activeDrones?.remainingRounds).toBe(2);

    // Round 4 & Round 5: drones continue firing even with rng=0.99 (high roll)
    st = { ...st, units: r3.units, baseCombatSkills: r3.baseCombatSkills };
    const r4 = onRoundStart(st, { round: 4, adminConfig: admin, rng: () => 0.99 });
    expect(r4.triggeredBaseSkills).toContain('#14');
    expect(r4.logs.length).toBe(1);
    expect(r4.baseCombatSkills?.activeDrones?.remainingRounds).toBe(1);

    st = { ...st, units: r4.units, baseCombatSkills: r4.baseCombatSkills };
    const r5 = onRoundStart(st, { round: 5, adminConfig: admin, rng: () => 0.99 });
    expect(r5.triggeredBaseSkills).toContain('#14');
    expect(r5.logs.length).toBe(1);
    expect(r5.baseCombatSkills?.activeDrones).toBeNull();

    // Round 6: drones finished and still on cooldown (cooldown=5 from round 3)
    st = { ...st, units: r5.units, baseCombatSkills: r5.baseCombatSkills };
    const r6 = onRoundStart(st, { round: 6, adminConfig: admin, rng: () => 0 });
    expect(r6.triggeredBaseSkills).not.toContain('#14');
  });

  it('2) #15 heals lowest-HP holder GEAR under 25% from round 5 with cooldown 2 at b>=3', () => {
    const node = pickNormalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'ben_tau', level: 7 }, // b=3 -> cooldown 2, heal 20% + 1500
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );
    const ally = battle.units.find((u) => u.side === 'ally')!;

    // At 30% HP (>= 25%): does not fire on round 5
    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
        usesCount: {},
      },
      units: battle.units.map((u) =>
        u.side === 'ally'
          ? {
              ...u,
              hp: u.id === ally.id ? 3000 : 10000,
              derived: { ...u.derived, maxHp: 10000 },
            }
          : u
      ),
    };
    const r5Skip = onRoundStart(st, { round: 5, adminConfig: admin, rng: () => 0 });
    expect(r5Skip.triggeredBaseSkills).toEqual([]);

    // Drop ally to 2000 (20% < 25%) on round 6 -> heals 20%*10000 + 500*3 = 3500 -> 5500
    st = {
      ...st,
      baseCombatSkills: r5Skip.baseCombatSkills,
      units: r5Skip.units.map((u) =>
        u.id === ally.id ? { ...u, hp: 2000 } : u
      ),
    };
    const r6 = onRoundStart(st, { round: 6, adminConfig: admin, rng: () => 0 });
    expect(r6.triggeredBaseSkills).toContain('#15');
    expect(r6.units.find((u) => u.id === ally.id)!.hp).toBe(5500);

    // Drop back to 1000 on rounds 7 & 8 (cooldown 2 -> 7 and 8 blocked), round 9 fires
    st = {
      ...st,
      baseCombatSkills: r6.baseCombatSkills,
      units: r6.units.map((u) => (u.id === ally.id ? { ...u, hp: 1000 } : u)),
    };
    const r7 = onRoundStart(st, { round: 7, adminConfig: admin, rng: () => 0 });
    expect(r7.triggeredBaseSkills).toEqual([]);
    st = { ...st, units: r7.units, baseCombatSkills: r7.baseCombatSkills };
    const r8 = onRoundStart(st, { round: 8, adminConfig: admin, rng: () => 0 });
    expect(r8.triggeredBaseSkills).toEqual([]);
    st = { ...st, units: r8.units, baseCombatSkills: r8.baseCombatSkills };
    const r9 = onRoundStart(st, { round: 9, adminConfig: admin, rng: () => 0 });
    expect(r9.triggeredBaseSkills).toContain('#15');
    expect(r9.units.find((u) => u.id === ally.id)!.hp).toBe(4500);
  });

  it('3) #13 mines trigger once on front row only and reduce Speed by 30*b for 2 rounds', () => {
    const node = pickNormalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'luoi_min', level: 4 }, // b=2 -> 6% max HP + 600, Speed -60
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );
    const enemies = battle.units.filter((u) => u.side === 'enemy');
    const frontId = enemies[0].id;
    const backId = enemies[enemies.length - 1].id;

    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        usedOnce: {},
      },
      units: battle.units.map((u) => {
        if (u.id === frontId) {
          return {
            ...u,
            row: 'front',
            hp: 10000,
            shield: 0,
            derived: { ...u.derived, maxHp: 10000, speed: 120 },
          };
        }
        if (u.id === backId && backId !== frontId) {
          return {
            ...u,
            row: 'back',
            hp: 10000,
            shield: 0,
            derived: { ...u.derived, maxHp: 10000, speed: 120 },
          };
        }
        return u;
      }),
    };

    // Round 1 fails at rng=0.95 (90%)
    const r1 = onRoundStart(st, { round: 1, adminConfig: admin, rng: () => 0.95 });
    expect(r1.triggeredBaseSkills).toEqual([]);

    // Round 2 succeeds at rng=0.75 (80%)
    st = { ...st, units: r1.units, baseCombatSkills: r1.baseCombatSkills };
    const r2 = onRoundStart(st, { round: 2, adminConfig: admin, rng: () => 0.75 });
    expect(r2.triggeredBaseSkills).toContain('#13');
    const frontAfter = r2.units.find((u) => u.id === frontId)!;
    // 6% of 10000 + 300*2 = 1200 damage
    expect(frontAfter.hp).toBe(8800);
    // Speed reduced by 30*2 = 60 -> 120 - 60 = 60
    expect(getEffectiveUnitSpeed(frontAfter, 2)).toBe(60);
    if (backId !== frontId) {
      const backAfter = r2.units.find((u) => u.id === backId)!;
      expect(backAfter.hp).toBe(10000);
      expect(getEffectiveUnitSpeed(backAfter, 2)).toBe(120);
    }

    // Round 3: mines already used once -> never fires again
    st = { ...st, units: r2.units, baseCombatSkills: r2.baseCombatSkills };
    const r3 = onRoundStart(st, { round: 3, adminConfig: admin, rng: () => 0 });
    expect(r3.triggeredBaseSkills).not.toContain('#13');
  });

  it('4) #10 counted once at higher tier and reveals b-2 stealthed enemies; #12 stuns 1 enemy and skips turn', () => {
    const node = pickNormalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'be_ten_lua_phong_khong', level: 7 }, // b=3
      { id: 'tram_radar', level: 13 }, // b=5 -> #10 should be counted ONCE at b=5 (reveals 3)
      { id: 'tram_gay_nhieu', level: 7 }, // b=3 -> #12 unlocked
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );

    const skill10Rows = battle.baseCombatSkills!.skills.filter(
      (s) => s.id === '#10'
    );
    expect(skill10Rows.length).toBe(1);
    expect(skill10Rows[0].bac).toBe(5);

    const enemies = battle.units.filter((u) => u.side === 'enemy');
    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
        usesCount: {},
      },
      units: battle.units.map((u) =>
        u.side === 'enemy'
          ? {
              ...u,
              statuses: [
                { type: 'stealth', turnsRemaining: 2, sourceSkillId: 'test' },
              ],
            }
          : u
      ),
    };

    // Round 2: #10 triggers and reveals min(enemies.length, 3) stealthed enemies
    const r2 = onRoundStart(st, { round: 2, adminConfig: admin, rng: () => 0 });
    expect(r2.triggeredBaseSkills).toContain('#10');
    const revealed = r2.units.filter(
      (u) => u.side === 'enemy' && !isUnitStealthed(u) && u.revealedThisRound
    );
    expect(revealed.length).toBe(Math.min(enemies.length, 3));

    // Round 8: #12 triggers stun (CC02) on one random enemy, who then skips its own turn
    const singleEnemyId = enemies[0].id;
    const allyId = battle.units.find((u) => u.side === 'ally')!.id;
    const stR8: BattleState = {
      ...st,
      baseCombatSkills: {
        ...r2.baseCombatSkills!,
        lastProcessedRound: 7,
      },
      units: r2.units
        .filter((u) => u.id === allyId || u.id === singleEnemyId)
        .map((u) => ({ ...u, statuses: [], isBoss: false })),
    };
    const r8 = onRoundStart(stR8, { round: 8, adminConfig: admin, rng: () => 0 });
    expect(r8.triggeredBaseSkills).toContain('#12');
    const stunnedEnemy = r8.units.find((u) => u.id === singleEnemyId)!;
    expect(stunnedEnemy.statuses.some((s) => s.registryId === 'CC02')).toBe(true);

    // When stunnedEnemy takes its turn, resolveUnitAction skips it completely
    const allyBefore = r8.units.find((u) => u.id === allyId)!;
    const actRes = resolveUnitAction(
      r8.units,
      singleEnemyId,
      'attack',
      allyId,
      8,
      admin,
      () => 0.5
    );
    const allyAfter = actRes.updatedUnits.find((u) => u.id === allyId)!;
    expect(allyAfter.hp).toBe(allyBefore.hp);
    expect(allyAfter.shield).toBe(allyBefore.shield);
    expect(actRes.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')).toBe(true);
  });
});
