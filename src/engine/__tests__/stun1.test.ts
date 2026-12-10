import { describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getStatusEntry, IMM_CONTROL_ID } from '../../data/statusEffects';
import { formatCombatLogMessage } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, CombatSide, CombatUnit } from '../../types/game';
import { createInitialBattleState, resolveUnitAction } from '../combat';
import { buildCombatUnit } from '../combatStats';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { applyStatusWithMeta } from '../statusEngine';
import {
  BOSS_STUN_RESIST_CD_ID,
  BOSS_STUN_RESIST_ID,
  DEFAULT_STUN_CONFIG,
} from '../stunConfig';

function makeUnit(
  id: string,
  side: CombatSide,
  overrides: Partial<CombatUnit> = {},
  adminConfig?: Partial<AdminConfig>
): CombatUnit {
  const base = buildCombatUnit({
    id,
    name: id,
    callsign: id,
    side,
    row: 'front',
    isPlayer: side === 'ally',
    classId: overrides.classId ?? 'striker',
    isBoss: overrides.isBoss,
    level: overrides.level ?? 20,
    allocatedPoints: { ...EMPTY_STAT_BLOCK, attack: 10, defense: 5 },
    equippedSkillIds: overrides.equippedSkillIds ?? [],
    skillLevels: overrides.skillLevels ?? {},
    adminConfig,
  });
  return {
    ...base,
    ...overrides,
    derived: {
      ...base.derived,
      dodgeChance: 0,
      critChance: 0,
      ...(overrides.derived ?? {}),
    },
    statuses: overrides.statuses ?? base.statuses,
  };
}

function makeAdmin(overrides: Partial<AdminConfig['stun']> = {}): AdminConfig {
  const base = createDefaultAdminConfig();
  return {
    ...base,
    stun: {
      ...DEFAULT_STUN_CONFIG,
      ...overrides,
      bossResist: {
        default: {
          ...DEFAULT_STUN_CONFIG.bossResist.default,
          ...(overrides?.bossResist?.default ?? {}),
        },
        byBossId: {
          ...(overrides?.bossResist?.byBossId ?? {}),
        },
      },
    },
  };
}

describe('STUN-1 — CC02 Stun, IMM_CONTROL, Boss Stun Resist, Player Auto-Skip', () => {
  const cc02Entry = getStatusEntry('CC02')!;

  it('1) stunned unit skips exactly one own turn, logs log.stunnedSkip, emits stunned popup/event, then acts next turn', () => {
    const admin = makeAdmin();
    const attacker = makeUnit('ally_1', 'ally', {}, admin);
    const target = makeUnit('enemy_1', 'enemy', { sp: 20 }, admin);

    const applied = applyStatusWithMeta(target.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: target,
    });
    expect(applied.applied).toBe(true);
    const stunnedTarget: CombatUnit = { ...target, statuses: applied.statuses };

    // Turn 1: stunned enemy tries to attack -> must lose turn completely
    const spBefore = stunnedTarget.sp;
    const t1 = resolveUnitAction(
      [attacker, stunnedTarget],
      stunnedTarget.id,
      'attack',
      attacker.id,
      1,
      admin,
      () => 0.5
    );
    const attackerAfter1 = t1.updatedUnits.find((u) => u.id === attacker.id)!;
    const targetAfter1 = t1.updatedUnits.find((u) => u.id === stunnedTarget.id)!;
    expect(attackerAfter1.hp).toBe(attacker.hp);
    expect(attackerAfter1.shield).toBe(attacker.shield);
    expect(targetAfter1.isDefending).toBe(false);
    expect(
      t1.events.some((e) => e.type === 'stunned' && e.actorId === stunnedTarget.id)
    ).toBe(true);
    expect(t1.events.some((e) => e.type === 'attack')).toBe(false);
    expect(
      t1.popups.some((p) => p.unitId === stunnedTarget.id && p.text === 'STUNNED')
    ).toBe(true);
    expect(
      t1.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')
    ).toBe(true);
    // No +15 basic attack SP gain (at most turn-start passive regen)
    expect(targetAfter1.sp).toBeLessThan(spBefore + 15);
    // CC02 expired during tick and IMM_CONTROL was granted
    expect(targetAfter1.statuses.some((s) => s.registryId === 'CC02')).toBe(false);
    expect(
      targetAfter1.statuses.some((s) => s.registryId === IMM_CONTROL_ID)
    ).toBe(true);

    // Turn 2: no longer stunned -> attacks normally and deals damage
    const t2 = resolveUnitAction(
      [attackerAfter1, targetAfter1],
      targetAfter1.id,
      'attack',
      attackerAfter1.id,
      2,
      admin,
      () => 0.5
    );
    const attackerAfter2 = t2.updatedUnits.find((u) => u.id === attacker.id)!;
    expect(attackerAfter2.hp + attackerAfter2.shield).toBeLessThan(
      attackerAfter1.hp + attackerAfter1.shield
    );
    expect(
      t2.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')
    ).toBe(false);
  });

  it('2) IMM_CONTROL granted after stun expires blocks a second stun for immunityTurnsAfter turns', () => {
    const admin = makeAdmin({ immunityTurnsAfter: 2 });
    const ally = makeUnit('ally_1', 'ally', {}, admin);
    const enemy = makeUnit('enemy_1', 'enemy', {}, admin);

    // Apply 1-turn CC02 and resolve enemy's stunned turn -> grants IMM_CONTROL (2 turns)
    const stun1 = applyStatusWithMeta(enemy.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: enemy,
    });
    const t1 = resolveUnitAction(
      [ally, { ...enemy, statuses: stun1.statuses }],
      enemy.id,
      'attack',
      ally.id,
      1,
      admin,
      () => 0.5
    );
    let currentEnemy = t1.updatedUnits.find((u) => u.id === enemy.id)!;
    const immStatus = currentEnemy.statuses.find(
      (s) => s.registryId === IMM_CONTROL_ID
    );
    expect(immStatus?.turnsRemaining).toBe(2);

    // Immediate second stun must be resisted by IMM_CONTROL
    const stunAttempt1 = applyStatusWithMeta(currentEnemy.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: currentEnemy,
    });
    expect(stunAttempt1.applied).toBe(false);
    expect(stunAttempt1.resisted).toBe(true);
    expect(stunAttempt1.resistReason).toBe('immunity');

    // After 1st own turn with IMM_CONTROL: turnsRemaining drops 2 -> 1, still blocks CC02
    const t2 = resolveUnitAction(
      [ally, currentEnemy],
      currentEnemy.id,
      'defend',
      null,
      2,
      admin,
      () => 0.5
    );
    currentEnemy = t2.updatedUnits.find((u) => u.id === enemy.id)!;
    expect(
      currentEnemy.statuses.find((s) => s.registryId === IMM_CONTROL_ID)
        ?.turnsRemaining
    ).toBe(1);
    const stunAttempt2 = applyStatusWithMeta(currentEnemy.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: currentEnemy,
    });
    expect(stunAttempt2.applied).toBe(false);
    expect(stunAttempt2.resisted).toBe(true);

    // After 2nd own turn: IMM_CONTROL expires -> CC02 can land again
    const t3 = resolveUnitAction(
      [ally, currentEnemy],
      currentEnemy.id,
      'defend',
      null,
      3,
      admin,
      () => 0.5
    );
    currentEnemy = t3.updatedUnits.find((u) => u.id === enemy.id)!;
    expect(
      currentEnemy.statuses.some((s) => s.registryId === IMM_CONTROL_ID)
    ).toBe(false);
    const stunAttempt3 = applyStatusWithMeta(currentEnemy.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: currentEnemy,
    });
    expect(stunAttempt3.applied).toBe(true);
  });

  it('3) boss starts with 10 resist stacks, resists 10 stuns, 11th lands, IMM_CONTROL spends 0 stacks, buff returns after cooldown', () => {
    const admin = makeAdmin({
      immunityTurnsAfter: 1,
      bossResist: { default: { maxStacks: 10, cooldownTurns: 3 }, byBossId: {} },
    });
    const ally = makeUnit('ally_1', 'ally', {}, admin);
    let boss = makeUnit(
      'boss_1',
      'enemy',
      { name: 'Boss Aegis', classId: 'siege', level: 30, isBoss: true },
      admin
    );

    // Starts battle with BOSS_STUN_RESIST x10
    const initialResist = boss.statuses.find(
      (s) => s.registryId === BOSS_STUN_RESIST_ID
    );
    expect(initialResist?.stacks).toBe(10);

    // If boss also has IMM_CONTROL, IMM_CONTROL resists FIRST without spending a stack
    const withImm = [
      ...boss.statuses,
      {
        type: 'registry_effect' as const,
        registryId: IMM_CONTROL_ID,
        turnsRemaining: 1,
        magnitude: 1,
      },
    ];
    const immCheck = applyStatusWithMeta(withImm, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: boss,
    });
    expect(immCheck.resisted).toBe(true);
    expect(immCheck.resistReason).toBe('immunity');
    expect(
      immCheck.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_ID)?.stacks
    ).toBe(10);

    // First 10 stuns are resisted, decrementing stacks 9..0
    for (let i = 1; i <= 10; i++) {
      const hit = applyStatusWithMeta(boss.statuses, cc02Entry, {
        turns: 1,
        adminConfig: admin,
        targetUnit: boss,
        logContext: {
          round: 1,
          targetName: boss.name,
          targetSide: 'enemy',
        },
      });
      expect(hit.applied).toBe(false);
      expect(hit.resisted).toBe(true);
      expect(hit.resistReason).toBe('boss_resist');
      expect(hit.remainingStacks).toBe(10 - i);
      expect(hit.logEntry).toBeDefined();
      const formattedVi = formatCombatLogMessage('vi', hit.logEntry!);
      expect(formattedVi).toContain(`(còn ${10 - i})`);
      boss = { ...boss, statuses: hit.statuses };
    }
    expect(
      boss.statuses.some((s) => s.registryId === BOSS_STUN_RESIST_ID)
    ).toBe(false);
    expect(
      boss.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_CD_ID)
        ?.turnsRemaining
    ).toBe(3);

    // 11th stun lands on the boss!
    const hit11 = applyStatusWithMeta(boss.statuses, cc02Entry, {
      turns: 1,
      adminConfig: admin,
      targetUnit: boss,
    });
    expect(hit11.applied).toBe(true);
    boss = { ...boss, statuses: hit11.statuses };

    // Boss turn 1 (stunned): skips turn; cooldown ticks 3 -> 2
    const bTurn1 = resolveUnitAction(
      [ally, boss],
      boss.id,
      'attack',
      ally.id,
      1,
      admin,
      () => 0.5
    );
    expect(
      bTurn1.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')
    ).toBe(true);
    boss = bTurn1.updatedUnits.find((u) => u.id === boss.id)!;
    expect(
      boss.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_CD_ID)
        ?.turnsRemaining
    ).toBe(2);

    // Boss turn 2: cooldown ticks 2 -> 1
    const bTurn2 = resolveUnitAction(
      [ally, boss],
      boss.id,
      'defend',
      null,
      2,
      admin,
      () => 0.5
    );
    boss = bTurn2.updatedUnits.find((u) => u.id === boss.id)!;
    expect(
      boss.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_CD_ID)
        ?.turnsRemaining
    ).toBe(1);
    expect(
      boss.statuses.some((s) => s.registryId === BOSS_STUN_RESIST_ID)
    ).toBe(false);

    // Boss turn 3: cooldown ticks 1 -> 0 and boss is not stunned -> re-buffs to x10 + logs restore
    const bTurn3 = resolveUnitAction(
      [ally, boss],
      boss.id,
      'defend',
      null,
      3,
      admin,
      () => 0.5
    );
    boss = bTurn3.updatedUnits.find((u) => u.id === boss.id)!;
    expect(
      boss.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_ID)?.stacks
    ).toBe(10);
    expect(
      boss.statuses.some((s) => s.registryId === BOSS_STUN_RESIST_CD_ID)
    ).toBe(false);
    const restoreLog = bTurn3.logEntries.find(
      (l) => l.templateKey === 'log.bossStunResistRestored'
    );
    expect(restoreLog).toBeDefined();
    expect(formatCombatLogMessage('vi', restoreLog!)).toContain(
      'hồi Kháng tê liệt x10'
    );
  });

  it('4) player stunned with AUTO off: store performAiTurn advances turn without player input (no soft-lock)', () => {
    const campaign = createFreshCampaignState('Vance', 'striker');
    const adminConfig = makeAdmin();
    const battle = createInitialBattleState(
      campaign.pilot,
      'border_outpost',
      () => 0.5,
      undefined,
      adminConfig
    );
    const player = battle.units.find((u) => u.isPlayer)!;
    const enemy = battle.units.find((u) => u.side === 'enemy')!;
    const stunnedPlayer: CombatUnit = {
      ...player,
      statuses: [
        ...player.statuses,
        {
          type: 'registry_effect',
          registryId: 'CC02',
          turnsRemaining: 1,
          magnitude: 1,
        },
      ],
    };

    const readyBattle = {
      ...battle,
      prestage: battle.prestage
        ? { ...battle.prestage, active: false }
        : undefined,
      units: [stunnedPlayer, enemy],
      turnOrder: [player.id, enemy.id],
      activeTurnIndex: 0,
      turnCounter: 0,
    };

    useGameStore.setState({
      screen: 'BATTLE',
      pilot: campaign.pilot,
      adminConfig,
      battle: readyBattle,
      skipAnimations: true,
      autoBattleEnabled: false,
    });

    useGameStore.getState().performAiTurn();

    const after = useGameStore.getState().battle!;
    expect(after.turnCounter).toBe(1);
    expect(after.turnOrder[after.activeTurnIndex]).toBe(enemy.id);
    expect(after.log.some((l) => l.templateKey === 'log.stunnedSkip')).toBe(
      true
    );
    const updatedPlayer = after.units.find((u) => u.id === player.id)!;
    expect(updatedPlayer.statuses.some((s) => s.registryId === 'CC02')).toBe(
      false
    );
    expect(
      updatedPlayer.statuses.some((s) => s.registryId === IMM_CONTROL_ID)
    ).toBe(true);
  });

  it('5) adminConfig.stun.enabled = false preserves legacy behavior (unit with CC02 acts normally, boss has no resist buff)', () => {
    const adminOff = makeAdmin({ enabled: false });
    const attacker = makeUnit('ally_1', 'ally', {}, adminOff);
    const enemyWithCc02 = makeUnit(
      'enemy_1',
      'enemy',
      {
        statuses: [
          {
            type: 'registry_effect',
            registryId: 'CC02',
            turnsRemaining: 1,
            magnitude: 1,
          },
        ],
      },
      adminOff
    );

    const res = resolveUnitAction(
      [attacker, enemyWithCc02],
      enemyWithCc02.id,
      'attack',
      attacker.id,
      1,
      adminOff,
      () => 0.5
    );
    const attackerAfter = res.updatedUnits.find((u) => u.id === attacker.id)!;
    expect(attackerAfter.hp + attackerAfter.shield).toBeLessThan(
      attacker.hp + attacker.shield
    );
    expect(
      res.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')
    ).toBe(false);

    const bossOff = makeUnit(
      'boss_off',
      'enemy',
      { name: 'Boss Off', classId: 'siege', level: 30, isBoss: true },
      adminOff
    );
    expect(
      bossOff.statuses.some((s) => s.registryId === BOSS_STUN_RESIST_ID)
    ).toBe(false);
  });
});
