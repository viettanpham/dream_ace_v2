import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import rawSkillsJson from '../../data/skills.json';
import {
  PASSIVE_STAT_KEYS,
  SKILLS_CATALOG,
  SKILLS_LIST,
  getEffectiveSkillCooldown,
  getScaledSkillStats,
  validatePassiveStatEntries,
  validateSkillDefinitions,
} from '../../data/skills';
import { formatCombatLogMessage } from '../../i18n';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import type { CombatUnit } from '../../types/game';
import { parseStructuredCombatLogRow } from '../../utils/combatLogFormat';
import { formatSkillRealSummary } from '../../utils/skillDisplay';
import { resolveUnitAction } from '../combat';
import { createDefaultAdminConfig } from '../migration';
import {
  createEmptyGearPassiveBonuses,
  getGearPassiveBonuses,
} from '../skills';
import {
  calculateDerivedStats,
  calculateEffectiveStats,
  createDefaultGearUnit,
} from '../stats';
import { applySupplyEffects } from '../supplyEffects';

function makeUnit(overrides: Partial<CombatUnit> = {}): CombatUnit {
  return {
    id: 'sup1',
    name: 'Medic',
    callsign: 'MD1',
    side: 'ally',
    row: 'back',
    formationCol: 0,
    isPlayer: true,
    classId: 'support',
    isBoss: false,
    level: 50,
    skillLevel: 1,
    skillLevels: {
      sup_nanite_mend: 1,
      sup_regen_grid: 1,
      sup_aegis_field: 1,
      sup_healing_field: 1,
      sup_energize_target: 1,
      sup_overclock_medic: 1,
      sup_vital_link: 1,
      sup_genesis_wave: 1,
    },
    equippedSkillIds: [
      'sup_nanite_mend',
      'sup_regen_grid',
      'sup_aegis_field',
      'sup_healing_field',
      'sup_energize_target',
      'sup_overclock_medic',
      'sup_vital_link',
      'sup_genesis_wave',
    ],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK, shield: 100, spirit: 100 },
    derived: {
      maxHp: 1000,
      maxShield: 1000,
      maxSp: 400,
      speed: 100,
      attackPower: 50,
      defenseRating: 50,
      dodgeChance: 0,
      critChance: 10,
      skillPower: 100,
      armorPiercePct: 0,
      accuracyPct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
      healCooldownTurns: 0,
      overhealToShieldPct: 0,
    },
    alive: true,
    hp: 1000,
    shield: 0,
    sp: 400,
    isDefending: false,
    statuses: [],
    animState: 'idle',
    ...overrides,
  };
}

describe('TASK MG1b: Support Pack 2 — Rapid Triage & Overflow passives', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) catalog = 58 with 0 dropped, Rapid Triage & Overflow scaling, validator reject & vi/en/tooltip parity', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const validated = validateSkillDefinitions(rawSkillsJson);
    expect(validated).toHaveLength(58);
    expect(SKILLS_LIST).toHaveLength(58);
    expect(warnSpy).not.toHaveBeenCalled();

    expect(PASSIVE_STAT_KEYS).toContain('healCooldownTurns');
    expect(PASSIVE_STAT_KEYS).toContain('overhealToShieldPct');

    const rapid = SKILLS_CATALOG.sup_passive_rapid_triage;
    const overflow = SKILLS_CATALOG.sup_passive_overflow;
    expect(rapid).toMatchObject({
      classScope: 'support',
      category: 'passive',
      effectKind: 'passive_stat',
      targetType: 'self',
      spCost: 0,
      cooldown: 0,
      unlockLevel: 35,
      registryTag: 'sys',
    });
    expect(overflow).toMatchObject({
      classScope: 'support',
      category: 'passive',
      effectKind: 'passive_stat',
      targetType: 'self',
      spCost: 0,
      cooldown: 0,
      unlockLevel: 50,
      registryTag: 'sys',
    });

    const opts10 = { skillMaxLevel: 10, passiveScaleAfter5: 0.5 };
    // Rapid Triage custom scaling: 1 at Lv1-4, 2 from Lv5
    expect(getScaledSkillStats(rapid, 1, opts10).passiveStats?.[0]?.value).toBe(1);
    expect(getScaledSkillStats(rapid, 4, opts10).passiveStats?.[0]?.value).toBe(1);
    expect(getScaledSkillStats(rapid, 5, opts10).passiveStats?.[0]?.value).toBe(2);
    expect(getScaledSkillStats(rapid, 10, opts10).passiveStats?.[0]?.value).toBe(2);

    // Overflow custom scaling: 40% at Lv1 + 10%/lv, max 100%
    expect(getScaledSkillStats(overflow, 1, opts10).passiveStats?.[0]?.value).toBe(40);
    expect(getScaledSkillStats(overflow, 5, opts10).passiveStats?.[0]?.value).toBe(80);
    expect(getScaledSkillStats(overflow, 7, opts10).passiveStats?.[0]?.value).toBe(100);
    expect(getScaledSkillStats(overflow, 10, opts10).passiveStats?.[0]?.value).toBe(100);

    // Validator rejects both keys on non-passive skills
    expect(
      validatePassiveStatEntries({
        category: 'normal',
        passiveStats: [{ key: 'healCooldownTurns', perLevel: 1 }],
      })
    ).toContain('passive_stat_requires_passive_category');
    expect(
      validatePassiveStatEntries({
        category: 'special',
        passiveStats: [{ key: 'overhealToShieldPct', perLevel: 10 }],
      })
    ).toContain('passive_stat_requires_passive_category');

    // vi/en parity + tooltip real cooldown
    const viMap = VI_TRANSLATIONS as Record<string, string>;
    const enMap = EN_TRANSLATIONS as Record<string, string>;
    for (const id of ['sup_passive_rapid_triage', 'sup_passive_overflow']) {
      expect(viMap[`skill.${id}.name`]).toBeTruthy();
      expect(viMap[`skill.${id}.desc`]).toBeTruthy();
      expect(enMap[`skill.${id}.name`]).toBeTruthy();
      expect(enMap[`skill.${id}.desc`]).toBeTruthy();
    }
    const regenEffCd = getEffectiveSkillCooldown(SKILLS_CATALOG.sup_regen_grid, 1);
    expect(regenEffCd).toBe(3);
    const summaryVi = formatSkillRealSummary(
      SKILLS_CATALOG.sup_regen_grid,
      1,
      'vi',
      undefined,
      undefined,
      regenEffCd
    );
    expect(summaryVi.cooldownText).toBe('Hồi 3 lượt');
    expect(summaryVi.tooltipText).toContain('Hồi 3 lượt');
  });

  it('2) healCooldownTurns reduces heal CDs (Regen Grid 4->3, Aegis 5->4, Energize Target 2->1, Nanite Mend 1->1), Lv5 -2 min 1, MG1a buffs & Genesis unchanged', () => {
    const admin = createDefaultAdminConfig();
    const castAndReadCd = (
      skillId: string,
      healCooldownTurns: number,
      targetId: string | null = 'ally2'
    ) => {
      const actor = makeUnit({
        derived: { ...makeUnit().derived, healCooldownTurns },
      });
      const ally = makeUnit({ id: 'ally2', name: 'Ally 2', hp: 500 });
      const enemy = makeUnit({
        id: 'e1',
        name: 'Enemy',
        side: 'enemy',
        isPlayer: false,
      });
      const res = resolveUnitAction(
        [actor, ally, enemy],
        actor.id,
        'skill',
        targetId,
        1,
        admin,
        () => 0.5,
        skillId
      );
      const updatedActor = res.updatedUnits.find((u) => u.id === actor.id)!;
      return updatedActor.skillCooldowns[skillId];
    };

    // Lv1 (healCooldownTurns = 1)
    expect(castAndReadCd('sup_regen_grid', 1)).toBe(3);
    expect(castAndReadCd('sup_aegis_field', 1)).toBe(4);
    expect(castAndReadCd('sup_energize_target', 1)).toBe(1);
    expect(castAndReadCd('sup_nanite_mend', 1)).toBe(1);
    expect(castAndReadCd('sup_healing_field', 1)).toBe(3);
    // MG1a buff-only spec rows & Genesis Wave unchanged
    expect(castAndReadCd('sup_overclock_medic', 1, 'sup1')).toBe(12);
    expect(castAndReadCd('sup_vital_link', 1)).toBe(12);
    expect(castAndReadCd('sup_genesis_wave', 1)).toBeUndefined();

    // Lv5 (healCooldownTurns = 2, min 1)
    expect(castAndReadCd('sup_regen_grid', 2)).toBe(2);
    expect(castAndReadCd('sup_aegis_field', 2)).toBe(3);
    expect(castAndReadCd('sup_energize_target', 2)).toBe(1);
    expect(castAndReadCd('sup_nanite_mend', 2)).toBe(1);
  });

  it('3) overhealToShieldPct Lv1 (40%) & Lv5 (80%) on instant heals, 20% maxShield cap, 0 under Khiên vỡ, log " (+N SHD tràn)", not on HoT/supplies', () => {
    const admin = createDefaultAdminConfig();
    const enemy = makeUnit({
      id: 'e1',
      name: 'Enemy',
      side: 'enemy',
      isPlayer: false,
    });

    // sup_nanite_mend Lv1 buffMagnitude = 0.30 => rawHeal = 300 on maxHp 1000.
    // Ally has 900/1000 HP (missingHp=100) => overheal = 200.
    // Lv1 (40%): 200 * 0.4 = 80 SHD (below 20% of 1000 maxShield = 200 cap).
    const actorLv1 = makeUnit({
      derived: { ...makeUnit().derived, overhealToShieldPct: 40 },
    });
    const ally1 = makeUnit({
      id: 'ally2',
      name: 'Ally 2',
      hp: 900,
      shield: 0,
    });
    const res1 = resolveUnitAction(
      [actorLv1, ally1, enemy],
      actorLv1.id,
      'skill',
      ally1.id,
      1,
      admin,
      () => 0.5,
      'sup_nanite_mend'
    );
    const allyAfter1 = res1.updatedUnits.find((u) => u.id === ally1.id)!;
    expect(allyAfter1.hp).toBe(1000);
    expect(allyAfter1.shield).toBe(80);
    const healLog1 = res1.logEntries.find(
      (l) => l.templateKey === 'log.healSingle'
    )!;
    expect(healLog1).toBeDefined();
    expect(formatCombatLogMessage('vi', healLog1)).toContain(
      ' (+80 SHD tràn)'
    );
    expect(parseStructuredCombatLogRow('vi', healLog1).sentence).toContain(
      ' (+80 SHD tràn)'
    );

    // Lv5 (80%) with huge overheal (sup_nanite_mend Lv5 = 0.392 -> 392 on full HP 1000, cap 20% of 1000 = 200)
    const actorLv5 = makeUnit({
      skillLevels: { ...makeUnit().skillLevels, sup_nanite_mend: 5 },
      derived: { ...makeUnit().derived, overhealToShieldPct: 80 },
    });
    const allyFull = makeUnit({
      id: 'ally2',
      name: 'Ally 2',
      hp: 1000,
      shield: 0,
    });
    const res5 = resolveUnitAction(
      [actorLv5, allyFull, enemy],
      actorLv5.id,
      'skill',
      allyFull.id,
      1,
      admin,
      () => 0.5,
      'sup_nanite_mend'
    );
    expect(res5.updatedUnits.find((u) => u.id === allyFull.id)!.shield).toBe(200);

    // spec instant HP heal (sup_healing_field, 15% of 1000 = 150 on 950 HP => overheal 100, Lv5 80% => 80 SHD)
    const resSpec = resolveUnitAction(
      [
        actorLv5,
        makeUnit({ id: 'ally2', name: 'Ally 2', hp: 950, shield: 0 }),
        enemy,
      ],
      actorLv5.id,
      'skill',
      null,
      1,
      admin,
      () => 0.5,
      'sup_healing_field'
    );
    expect(resSpec.updatedUnits.find((u) => u.id === 'ally2')!.shield).toBe(80);
    const specLog = resSpec.logEntries.find(
      (l) => l.templateKey === 'log.healSquad'
    )!;
    expect(specLog).toBeDefined();
    expect(formatCombatLogMessage('vi', specLog)).toContain('SHD tràn)');

    // 0 while Khiên vỡ (shield_break)
    const allyBroken = makeUnit({
      id: 'ally2',
      name: 'Ally 2',
      hp: 900,
      shield: 0,
      statuses: [{ type: 'shield_break', turnsRemaining: 2, isDebuff: true }],
    });
    const resBroken = resolveUnitAction(
      [actorLv5, allyBroken, enemy],
      actorLv5.id,
      'skill',
      allyBroken.id,
      1,
      admin,
      () => 0.5,
      'sup_nanite_mend'
    );
    expect(resBroken.updatedUnits.find((u) => u.id === allyBroken.id)!.shield).toBe(
      0
    );

    // HoT tick (regen_hp at turn start) and Battle Supplies do NOT trigger overheal-to-shield
    const hotBase = makeUnit({
      hp: 950,
      shield: 0,
      derived: { ...makeUnit().derived, overhealToShieldPct: 0 },
      statuses: [{ type: 'regen_hp', turnsRemaining: 2, magnitude: 0.2 }],
    });
    const hotOverflow = makeUnit({
      hp: 950,
      shield: 0,
      derived: { ...makeUnit().derived, overhealToShieldPct: 80 },
      statuses: [{ type: 'regen_hp', turnsRemaining: 2, magnitude: 0.2 }],
    });
    const afterHotBase = resolveUnitAction(
      [hotBase, enemy],
      hotBase.id,
      'attack',
      enemy.id,
      2,
      admin,
      () => 0.5
    );
    const afterHotOverflow = resolveUnitAction(
      [hotOverflow, enemy],
      hotOverflow.id,
      'attack',
      enemy.id,
      2,
      admin,
      () => 0.5
    );
    const baseUpdated = afterHotBase.updatedUnits.find((u) => u.id === hotBase.id)!;
    const overflowUpdated = afterHotOverflow.updatedUnits.find(
      (u) => u.id === hotOverflow.id
    )!;
    expect(overflowUpdated.hp).toBe(1000);
    expect(overflowUpdated.shield).toBe(baseUpdated.shield);

    const supplyRes = applySupplyEffects(
      makeUnit({
        hp: 950,
        shield: 0,
        derived: { ...makeUnit().derived, overhealToShieldPct: 80 },
      }),
      [{ kind: 'heal_hp_pct', value: 30 }]
    );
    expect(supplyRes.unit.hp).toBe(1000);
    expect(supplyRes.unit.shield).toBe(0);
  });

  it('4) unequipped passive = no effect & fixed-seed determinism (S1b equipped-only rule)', () => {
    const admin = createDefaultAdminConfig();
    const gear = createDefaultGearUnit('support', true);
    gear.level = 55;
    gear.skillLevels = {
      ...gear.skillLevels,
      sup_passive_rapid_triage: 5,
      sup_passive_overflow: 5,
    };
    gear.equippedPassives = [];

    expect(getGearPassiveBonuses(gear, admin)).toEqual(
      createEmptyGearPassiveBonuses()
    );

    const effStats = calculateEffectiveStats(
      'support',
      gear.level,
      gear.allocatedPoints
    );
    const derivedUnequipped = calculateDerivedStats(
      'support',
      gear.level,
      effStats,
      undefined,
      getGearPassiveBonuses(gear, admin),
      admin
    );
    expect(derivedUnequipped.healCooldownTurns).toBe(0);
    expect(derivedUnequipped.overhealToShieldPct).toBe(0);

    // Fixed-seed battle identical to baseline without those passives
    const baseUnit = makeUnit({ hp: 900, shield: 0 });
    const ally = makeUnit({ id: 'ally2', name: 'Ally 2', hp: 900, shield: 0 });
    const enemy = makeUnit({
      id: 'e1',
      name: 'Enemy',
      side: 'enemy',
      isPlayer: false,
    });
    const rA = resolveUnitAction(
      [baseUnit, ally, enemy],
      baseUnit.id,
      'skill',
      null,
      1,
      admin,
      () => 0.42,
      'sup_regen_grid'
    );
    const rB = resolveUnitAction(
      [baseUnit, ally, enemy],
      baseUnit.id,
      'skill',
      null,
      1,
      admin,
      () => 0.42,
      'sup_regen_grid'
    );
    expect(rA.updatedUnits).toEqual(rB.updatedUnits);

    // Equipping them activates bonuses
    gear.equippedPassives = [
      'sup_passive_rapid_triage',
      'sup_passive_overflow',
    ];
    const bonuses = getGearPassiveBonuses(gear, admin);
    expect(bonuses.healCooldownTurns).toBe(2);
    expect(bonuses.overhealToShieldPct).toBe(80);
  });

  it('5) all 6 Support passives match Lv1 / Lv5 / Lv10 (passiveScaleAfter5=0.5) table', () => {
    const opts = { skillMaxLevel: 10, passiveScaleAfter5: 0.5 };
    const getVals = (id: string, lv: number) =>
      getScaledSkillStats(SKILLS_CATALOG[id], lv, opts).passiveStats!.map(
        (p) => p.value
      );

    expect(getVals('sup_passive_capacitor', 1)).toEqual([3]);
    expect(getVals('sup_passive_capacitor', 5)).toEqual([15]);
    expect(getVals('sup_passive_capacitor', 10)).toEqual([22.5]);

    expect(getVals('sup_passive_field_medic', 1)).toEqual([10]);
    expect(getVals('sup_passive_field_medic', 5)).toEqual([50]);
    expect(getVals('sup_passive_field_medic', 10)).toEqual([75]);

    expect(getVals('sup_passive_shield_tech', 1)).toEqual([10]);
    expect(getVals('sup_passive_shield_tech', 5)).toEqual([50]);
    expect(getVals('sup_passive_shield_tech', 10)).toEqual([75]);

    expect(getVals('sup_passive_reactor', 1)).toEqual([0.5, 0.3]);
    expect(getVals('sup_passive_reactor', 5)).toEqual([2.5, 1.5]);
    expect(getVals('sup_passive_reactor', 10)).toEqual([3.75, 2.25]);

    expect(getVals('sup_passive_rapid_triage', 1)).toEqual([1]);
    expect(getVals('sup_passive_rapid_triage', 5)).toEqual([2]);
    expect(getVals('sup_passive_rapid_triage', 10)).toEqual([2]);

    expect(getVals('sup_passive_overflow', 1)).toEqual([40]);
    expect(getVals('sup_passive_overflow', 5)).toEqual([80]);
    expect(getVals('sup_passive_overflow', 10)).toEqual([100]);
  });
});
