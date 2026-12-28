import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  BattleState,
  PilotAccount,
} from '../../types/game';
import { onRoundStart } from '../capitalDefense';
import { createInitialBattleState } from '../combat';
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
    tier: 3,
    pop: 10000,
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

function pickNonCapitalNode() {
  const nodes = getMapNodes();
  return (
    nodes.find(
      (n) => n.baseType !== 'capital' && n.baseType !== 'fire_platform'
    ) ?? nodes[0]
  );
}

describe('P2K PART A — Base combat skills caster + 12 skills', () => {
  it('1) tower L7 gives DEF +9% and #2 chance 25% with cap and cooldown', () => {
    const node = pickNonCapitalNode();
    const { pilot: p0, admin } = makeBaseSetup(node.id, 'allied', []);
    const { pilot: p1 } = makeBaseSetup(node.id, 'allied', [
      { id: 'thap_laser', level: 7 },
    ]);

    const b0 = createInitialBattleState(
      p0,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );
    const b1 = createInitialBattleState(
      p1,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );

    expect(b0.baseCombatSkills).toBeUndefined();
    expect(b1.baseCombatSkills?.active).toBe(true);
    expect(b1.baseCombatSkills?.passiveMods.defPct).toBeCloseTo(9, 5);

    const def0 = b0.units.find((u) => u.isPlayer)!.derived.defenseRating;
    const def1 = b1.units.find((u) => u.isPlayer)!.derived.defenseRating;
    expect(def1).toBe(Math.round(def0 * 1.09));

    // Start log mentions active base skills
    const startLog = b1.log.find((l) => l.templateKey === 'log.baseSkillsStart');
    expect(startLog).toBeDefined();
    expect(formatCombatLogMessage('vi', startLog!)).toContain(
      'kỹ năng căn cứ hoạt động'
    );

    // #2 chance is 25% at L7 (b=3): rng=0.25 fails, rng=0.24 fires
    const resetBattle: BattleState = {
      ...b1,
      baseCombatSkills: {
        ...b1.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
      },
      units: b1.units.map((u) =>
        u.side === 'enemy'
          ? { ...u, hp: 5000, shield: 0, derived: { ...u.derived, maxHp: 50000 } }
          : u
      ),
    };

    const miss = onRoundStart(resetBattle, {
      round: 1,
      adminConfig: admin,
      rng: () => 0.25,
    });
    expect(miss.triggeredBaseSkills).toEqual([]);

    const hit = onRoundStart(resetBattle, {
      round: 1,
      adminConfig: admin,
      rng: () => 0.24,
    });
    expect(hit.triggeredBaseSkills).toContain('#2');
    // Per-hit cap: 30% of current HP 5000 = 1500 (raw = 3000 + 6%*50000 = 6000)
    const enemyAfter = hit.units.find((u) => u.side === 'enemy')!;
    expect(enemyAfter.hp).toBe(5000 - 1500);
    expect(formatCombatLogMessage('vi', hit.logs[0])).toContain(
      '[Hỏa lực hỗ trợ]'
    );

    // Cooldown 3 rounds: rounds 2, 3, 4 blocked; round 5 fires again
    let st: BattleState = {
      ...resetBattle,
      units: hit.units,
      baseCombatSkills: hit.baseCombatSkills,
    };
    for (const r of [2, 3, 4]) {
      const blocked = onRoundStart(st, {
        round: r,
        adminConfig: admin,
        rng: () => 0,
      });
      expect(blocked.triggeredBaseSkills).toEqual([]);
      st = {
        ...st,
        units: blocked.units,
        baseCombatSkills: blocked.baseCombatSkills,
      };
    }
    const r5 = onRoundStart(st, { round: 5, adminConfig: admin, rng: () => 0 });
    expect(r5.triggeredBaseSkills).toContain('#2');
  });

  it('2) #3 restores shield at rounds 10 and 20, and #4 triggers once below 30% shield', () => {
    const node = pickNonCapitalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'may_phat_khien', level: 7 }, // b=3, L=7
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );

    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
        usedOnce: {},
      },
      units: battle.units.map((u) =>
        u.side === 'ally'
          ? {
              ...u,
              shield: 500,
              derived: { ...u.derived, maxShield: 1000 },
            }
          : u
      ),
    };

    // Round 9: neither #3 nor #4 fires
    const r9 = onRoundStart(st, { round: 9, adminConfig: admin, rng: () => 0 });
    expect(r9.triggeredBaseSkills).toEqual([]);

    // Round 10: #3 fires: 10% + 5%*(3-1) + 1%*(7-1) = 26% of 1000 = +260 shield -> 760
    st = { ...st, units: r9.units, baseCombatSkills: r9.baseCombatSkills };
    const r10 = onRoundStart(st, { round: 10, adminConfig: admin, rng: () => 0 });
    expect(r10.triggeredBaseSkills).toContain('#3');
    expect(r10.units.find((u) => u.side === 'ally')!.shield).toBe(760);

    // Drop shield to 200 (20% < 30%) at round 11 -> #4 fires once (+25% = +250 -> 450)
    st = {
      ...st,
      baseCombatSkills: r10.baseCombatSkills,
      units: r10.units.map((u) =>
        u.side === 'ally' ? { ...u, shield: 200 } : u
      ),
    };
    const r11 = onRoundStart(st, { round: 11, adminConfig: admin, rng: () => 0 });
    expect(r11.triggeredBaseSkills).toContain('#4');
    expect(r11.units.find((u) => u.side === 'ally')!.shield).toBe(450);

    // Drop shield again to 100 at round 12 -> #4 MUST NOT fire a second time
    st = {
      ...st,
      baseCombatSkills: r11.baseCombatSkills,
      units: r11.units.map((u) =>
        u.side === 'ally' ? { ...u, shield: 100 } : u
      ),
    };
    const r12 = onRoundStart(st, { round: 12, adminConfig: admin, rng: () => 0 });
    expect(r12.triggeredBaseSkills).not.toContain('#4');

    // Round 20: #3 fires again (+260 -> 360)
    st = { ...st, units: r12.units, baseCombatSkills: r12.baseCombatSkills };
    const r20 = onRoundStart(st, { round: 20, adminConfig: admin, rng: () => 0 });
    expect(r20.triggeredBaseSkills).toContain('#3');
    expect(r20.units.find((u) => u.side === 'ally')!.shield).toBe(360);
  });

  it('3) #5 pierces shield on highest-HP enemy and #6 applies +15% damage taken mark for 2 rounds', () => {
    const node = pickNonCapitalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'phao_railgun', level: 7 }, // b=3 -> #5 9% max HP pierce, #6 unlocked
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
    const bigId = enemies[0].id;

    const st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        lastFiredRound: {},
      },
      units: battle.units.map((u) => {
        if (u.id === bigId) {
          return {
            ...u,
            hp: 10000,
            shield: 5000,
            derived: { ...u.derived, maxHp: 10000, maxShield: 5000 },
          };
        }
        if (u.side === 'enemy') {
          return {
            ...u,
            hp: 2000,
            shield: 2000,
            derived: { ...u.derived, maxHp: 2000 },
          };
        }
        return u;
      }),
    };

    const r5 = onRoundStart(st, { round: 5, adminConfig: admin, rng: () => 0 });
    expect(r5.triggeredBaseSkills).toContain('#5');
    expect(r5.triggeredBaseSkills).toContain('#6');

    const targetAfter = r5.units.find((u) => u.id === bigId)!;
    // Shield untouched (pierces shield), HP loses 9% of 10000 = 900
    expect(targetAfter.shield).toBe(5000);
    expect(targetAfter.hp).toBe(9100);
    const mark = targetAfter.statuses.find((s) => s.type === 'vulnerable');
    expect(mark).toBeDefined();
    expect(mark?.turnsRemaining).toBe(2);
    expect(mark?.magnitude).toBeCloseTo(0.15, 5);
  });

  it('4) fire_platform applies x1.5, enemy holder works, non-base battle has none', () => {
    const node = pickNonCapitalNode();
    const prevBaseType = node.baseType;
    const prevVariant = node.baseTypeVariant;
    try {
      node.baseType = 'fire_platform';
      node.baseTypeVariant = undefined;

      const { pilot: fpPilot, admin } = makeBaseSetup(node.id, 'hostile', [
        { id: 'thap_laser', level: 7 }, // b=3: DEF +9% * 1.5 = +13.5%
        { id: 'tram_radar', level: 1 }, // b=1: CRIT +3% * 1.5 = +4.5%
      ]);

      const fpBattle = createInitialBattleState(
        fpPilot,
        node.id,
        () => 0.99,
        null,
        admin,
        'assault'
      );
      expect(fpBattle.baseCombatSkills?.holderSide).toBe('enemy');
      expect(fpBattle.baseCombatSkills?.typeMult).toBe(1.5);
      expect(fpBattle.baseCombatSkills?.passiveMods.defPct).toBeCloseTo(13.5, 5);
      expect(fpBattle.baseCombatSkills?.passiveMods.critAddPct).toBeCloseTo(4.5, 5);

      // Enemy holder's #2 hits ally units (not enemy units)
      const st: BattleState = {
        ...fpBattle,
        baseCombatSkills: {
          ...fpBattle.baseCombatSkills!,
          lastProcessedRound: 0,
          lastFiredRound: {},
        },
        units: fpBattle.units.map((u) => ({
          ...u,
          hp: 20000,
          shield: 0,
          derived: { ...u.derived, maxHp: 20000 },
        })),
      };
      const r1 = onRoundStart(st, { round: 1, adminConfig: admin, rng: () => 0 });
      expect(r1.triggeredBaseSkills).toContain('#2');
      // Raw = (3000 + 6%*20000)*1.5 = 6300, capped at 30%*20000 = 6000
      const allyAfter = r1.units.find((u) => u.side === 'ally')!;
      const enemyAfter = r1.units.find((u) => u.side === 'enemy')!;
      expect(allyAfter.hp).toBe(20000 - 6000);
      expect(enemyAfter.hp).toBe(20000);

      // Non-base battle (pirate incident) has NO base combat skills
      const pirateBattle = createInitialBattleState(
        fpPilot,
        node.id,
        () => 0.99,
        null,
        admin,
        'event',
        'pir_1_1_test'
      );
      expect(pirateBattle.baseCombatSkills).toBeUndefined();
    } finally {
      node.baseType = prevBaseType;
      node.baseTypeVariant = prevVariant;
    }
  });

  it('5) #8 tries on 1/5/10/15 and stops after first success', () => {
    const node = pickNonCapitalNode();
    const { pilot, admin } = makeBaseSetup(node.id, 'allied', [
      { id: 'ten_lua_tam_xa', level: 7 }, // b=3 -> #8 unlocked
    ]);
    const battle = createInitialBattleState(
      pilot,
      node.id,
      () => 0.99,
      null,
      admin,
      'defend'
    );

    let st: BattleState = {
      ...battle,
      baseCombatSkills: {
        ...battle.baseCombatSkills!,
        lastProcessedRound: 0,
        usedOnce: {},
      },
      units: battle.units.map((u) =>
        u.side === 'enemy'
          ? { ...u, hp: 10000, shield: 0, derived: { ...u.derived, maxHp: 10000 } }
          : u
      ),
    };

    // Round 1: rng=0.95 fails 90%
    const r1 = onRoundStart(st, { round: 1, adminConfig: admin, rng: () => 0.95 });
    expect(r1.triggeredBaseSkills).not.toContain('#8');
    expect(r1.baseCombatSkills?.usedOnce['#8']).toBeFalsy();

    // Round 5: rng=0.75 succeeds 80% -> deals 5% max HP = 500
    st = { ...st, units: r1.units, baseCombatSkills: r1.baseCombatSkills };
    const r5 = onRoundStart(st, { round: 5, adminConfig: admin, rng: () => 0.75 });
    expect(r5.triggeredBaseSkills).toContain('#8');
    expect(r5.baseCombatSkills?.usedOnce['#8']).toBe(true);
    expect(r5.units.find((u) => u.side === 'enemy')!.hp).toBe(9500);

    // Round 10 & 15: even with rng=0, #8 MUST NOT fire again
    st = { ...st, units: r5.units, baseCombatSkills: r5.baseCombatSkills };
    const r10 = onRoundStart(st, { round: 10, adminConfig: admin, rng: () => 0 });
    expect(r10.triggeredBaseSkills).not.toContain('#8');
    st = { ...st, units: r10.units, baseCombatSkills: r10.baseCombatSkills };
    const r15 = onRoundStart(st, { round: 15, adminConfig: admin, rng: () => 0 });
    expect(r15.triggeredBaseSkills).not.toContain('#8');
  });
});
