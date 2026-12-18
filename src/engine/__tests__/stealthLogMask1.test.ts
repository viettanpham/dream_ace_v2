// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { formatCombatLogMessage } from '../../i18n';
import type { CombatUnit } from '../../types/game';
import { parseStructuredCombatLogRow } from '../../utils/combatLogFormat';
import { resolveUnitAction } from '../combat';
import { createDefaultAdminConfig } from '../migration';

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: 'front',
    formationCol: 0,
    isPlayer: false,
    classId: side === 'ally' ? 'striker' : 'interceptor',
    level: 5,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 400,
      maxShield: 100,
      maxSp: 200,
      speed: 50,
      attackPower: 40,
      defenseRating: 15,
      dodgeChance: 0,
      critChance: 0,
      skillPower: 30,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    hp: 400,
    shield: 100,
    sp: 100,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
    ...overrides,
  };
}

describe('TASK STEALTH-LOG-1 — Combat log masks stealthed unrevealed enemy names', () => {
  const admin = createDefaultAdminConfig();

  it('1) masks stealthed unrevealed enemy name as Tàu ẩn / Cloaked ship when damaged', () => {
    const ally = makeUnit('a1', 'Vanguard-Alpha', 'ally', {
      detectsStealth: true,
    });
    const enemy = makeUnit('e1', 'Shadow-Viper-X', 'enemy', {
      statuses: [{ type: 'stealth', turnsRemaining: 2 }],
    });

    const res = resolveUnitAction(
      [ally, enemy],
      'a1',
      'attack',
      'e1',
      1,
      admin,
      () => 0.5
    );
    const dmgLog = res.logEntries.find((l) => l.templateKey === 'log.damage');
    expect(dmgLog).toBeDefined();

    const viText = formatCombatLogMessage('vi', dmgLog!);
    const enText = formatCombatLogMessage('en', dmgLog!);
    expect(viText).toContain('Tàu ẩn');
    expect(viText).not.toContain('Shadow-Viper-X');
    expect(enText).toContain('Cloaked ship');
    expect(enText).not.toContain('Shadow-Viper-X');

    const rowVi = parseStructuredCombatLogRow('vi', dmgLog!, [ally, enemy]);
    expect(rowVi.sentence).toContain('Tàu ẩn');
    expect(rowVi.sentence).not.toContain('Shadow-Viper-X');
    const rowEn = parseStructuredCombatLogRow('en', dmgLog!, [ally, enemy]);
    expect(rowEn.sentence).toContain('Cloaked ship');
    expect(rowEn.sentence).not.toContain('Shadow-Viper-X');
  });

  it('2) shows real enemy name once revealedThisRound is true', () => {
    const ally = makeUnit('a1', 'Vanguard-Alpha', 'ally');
    const enemy = makeUnit('e1', 'Shadow-Viper-X', 'enemy', {
      statuses: [{ type: 'stealth', turnsRemaining: 2 }],
      revealedThisRound: true,
    });

    const res = resolveUnitAction(
      [ally, enemy],
      'a1',
      'attack',
      'e1',
      1,
      admin,
      () => 0.5
    );
    const dmgLog = res.logEntries.find((l) => l.templateKey === 'log.damage');
    expect(dmgLog).toBeDefined();

    const viText = formatCombatLogMessage('vi', dmgLog!);
    expect(viText).toContain('Shadow-Viper-X');
    expect(viText).not.toContain('Tàu ẩn');
  });

  it('3) reveals real enemy name on its own attack line when breakOnAttack removes stealth', () => {
    const ally = makeUnit('a1', 'Vanguard-Alpha', 'ally');
    const enemy = makeUnit('e1', 'Shadow-Viper-X', 'enemy', {
      statuses: [{ type: 'stealth', turnsRemaining: 99, breakOnAttack: true }],
      revealedThisRound: false,
    });

    const res = resolveUnitAction(
      [ally, enemy],
      'e1',
      'attack',
      'a1',
      1,
      admin,
      () => 0.5
    );
    const dmgLog = res.logEntries.find((l) => l.templateKey === 'log.damage');
    expect(dmgLog).toBeDefined();
    expect(
      res.updatedUnits
        .find((u) => u.id === 'e1')
        ?.statuses.some((s) => s.type === 'stealth')
    ).toBe(false);

    const viText = formatCombatLogMessage('vi', dmgLog!);
    expect(viText).toContain('Shadow-Viper-X');
    expect(viText).not.toContain('Tàu ẩn');
  });

  it('4) never masks an ally unit with stealth (neither when acting nor when taking damage)', () => {
    const ally = makeUnit('a1', 'Phantom-Ally', 'ally', {
      statuses: [{ type: 'stealth', turnsRemaining: 2, breakOnAttack: false }],
      revealedThisRound: false,
    });
    const enemy = makeUnit('e1', 'Raider-One', 'enemy', {
      detectsStealth: true,
    });

    const actRes = resolveUnitAction(
      [ally, enemy],
      'a1',
      'defend',
      null,
      1,
      admin,
      () => 0.5
    );
    const defendLog = actRes.logEntries.find(
      (l) => l.templateKey === 'log.defend'
    );
    expect(defendLog).toBeDefined();
    expect(formatCombatLogMessage('vi', defendLog!)).toContain('Phantom-Ally');
    expect(formatCombatLogMessage('vi', defendLog!)).not.toContain('Tàu ẩn');

    const hitRes = resolveUnitAction(
      [ally, enemy],
      'e1',
      'attack',
      'a1',
      1,
      admin,
      () => 0.5
    );
    const hitLog = hitRes.logEntries.find((l) => l.templateKey === 'log.damage');
    expect(hitLog).toBeDefined();
    expect(formatCombatLogMessage('en', hitLog!)).toContain('Phantom-Ally');
    expect(formatCombatLogMessage('en', hitLog!)).not.toContain('Cloaked ship');
  });
});
