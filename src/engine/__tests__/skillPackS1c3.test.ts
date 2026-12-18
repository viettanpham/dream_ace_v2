import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCatalog } from '../../data/iconCatalog';
import rawSkillsJson from '../../data/skills.json';
import {
  SKILLS_CATALOG,
  SKILLS_LIST,
  validateSkillDefinitions,
} from '../../data/skills';
import { getStatusEntry, IMM_CONTROL_ID } from '../../data/statusEffects';
import { formatCombatLogMessage } from '../../i18n';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import type {
  BattleState,
  CombatSide,
  CombatUnit,
  DerivedStats,
  SkillDefinition,
} from '../../types/game';
import {
  parseStructuredCombatLogRow,
  splitLogSentenceWithIcons,
} from '../../utils/combatLogFormat';
import {
  chooseAiDecision,
  createInitialBattleState,
  getEffectiveUnitDefense,
  getEffectiveUnitSpeed,
  resolveUnitAction,
} from '../combat';
import { canUnitUseSkill } from '../skills';
import {
  resolveSkillSpecs,
  validateSkillSpec,
} from '../skillSpecs';
import { applyStatus } from '../statusEngine';
import { createDefaultPilotAccount } from '../stats';
import {
  chooseAction,
  createPresetTactics,
  createSimplePresetConfig,
  generateTacticsFromSimple,
} from '../tactics';

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeUnit(
  id: string,
  side: CombatSide,
  overrides: Omit<Partial<CombatUnit>, 'derived'> & {
    derived?: Partial<DerivedStats>;
  } = {}
): CombatUnit {
  const { derived: dOverrides, ...rest } = overrides;
  const maxHp = dOverrides?.maxHp ?? 1000;
  const maxShield = dOverrides?.maxShield ?? 400;
  const maxSp = dOverrides?.maxSp ?? 120;
  const derived: DerivedStats = {
    maxHp,
    maxShield,
    maxSp,
    speed: 24,
    attackPower: 140,
    defenseRating: 60,
    dodgeChance: 0,
    critChance: 0,
    skillPower: 100,
    armorPiercePct: 0,
    splashPct: 0,
    spRegenPerTurn: 5,
    passiveSkillDmgPct: 0,
    critDamagePct: 0,
    healPowerPct: 0,
    shieldPowerPct: 0,
    ...dOverrides,
  };
  return {
    id,
    name: id,
    callsign: id.toUpperCase(),
    side,
    isPlayer: side === 'ally',
    classId: 'striker',
    level: 36,
    hp: maxHp,
    shield: maxShield,
    sp: maxSp,
    isDefending: false,
    alive: true,
    animState: 'idle',
    statuses: [],
    equippedSkillIds: [],
    skillCooldowns: {},
    skillLevels: {},
    skillLevel: 1,
    usedOnceSkills: [],
    row: 'front',
    stats: {
      attack: 40,
      defense: 30,
      fuel: 25,
      spirit: 30,
      shield: 25,
      evasion: 10,
    },
    ...rest,
    derived,
  };
}

const NEW_SKILL_SPECS = [
  { id: 'str_corrosive_rounds', classScope: 'striker', unlockLevel: 14, spCost: 16, cooldown: 3 },
  { id: 'str_fire_command', classScope: 'striker', unlockLevel: 30, spCost: 30, cooldown: 6 },
  { id: 'int_ion_net', classScope: 'interceptor', unlockLevel: 28, spCost: 24, cooldown: 6 },
  { id: 'int_slow_pulse', classScope: 'interceptor', unlockLevel: 34, spCost: 26, cooldown: 6 },
  { id: 'sge_breach_charge', classScope: 'siege', unlockLevel: 15, spCost: 20, cooldown: 4 },
  { id: 'sge_fortress_aura', classScope: 'siege', unlockLevel: 32, spCost: 28, cooldown: 6 },
] as const;

describe('TASK S1c-3: 6 class spec actives + generic AI pick + status logs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) catalog loads 64 skills with 0 dropped rows and all 6 new rows are class-locked with exact unlock levels', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const validated = validateSkillDefinitions(rawSkillsJson);

    expect(validated).toHaveLength(64);
    expect(SKILLS_LIST).toHaveLength(64);
    expect(warnSpy).not.toHaveBeenCalled();

    const catalogSymbols = new Set(getCatalog().map((r) => r.symbol).filter(Boolean));

    for (const expected of NEW_SKILL_SPECS) {
      const sk = SKILLS_CATALOG[expected.id];
      expect(sk).toBeDefined();
      expect(sk.classScope).toBe(expected.classScope);
      expect(sk.category).toBe('normal');
      expect(sk.effectKind).toBe('spec');
      expect(sk.registryTag).toBe('sys');
      expect(sk.unlockLevel).toBe(expected.unlockLevel);
      expect(sk.spCost).toBe(expected.spCost);
      expect(sk.cooldown).toBe(expected.cooldown);
      expect(catalogSymbols.has(sk.icon)).toBe(true);
      expect(sk.effects?.length).toBeGreaterThanOrEqual(1);
      for (const eff of sk.effects ?? []) {
        expect(validateSkillSpec(eff)).toEqual([]);
      }
    }
  });

  it('2) each of the 6 skills applies its damage/status in seeded battle (DT03 ticks, CC04 blocks skills, DB05 slows, DB02 lowers DEF, BF02/BF03 change stats)', () => {
    const rng = createMulberry32(103);

    // 2a. str_corrosive_rounds: damage + DT03 Corrosion ticks at target's turn start
    const striker = makeUnit('p_str', 'ally', {
      classId: 'striker',
      equippedSkillIds: ['str_corrosive_rounds', 'str_fire_command'],
      skillLevels: { str_corrosive_rounds: 1, str_fire_command: 1 },
    });
    const ally2 = makeUnit('p_ally2', 'ally', { classId: 'siege' });
    const enemy1 = makeUnit('e_1', 'enemy', {
      classId: 'striker',
      equippedSkillIds: ['str_hotload_shells'],
      skillLevels: { str_hotload_shells: 1 },
      derived: { maxHp: 1000, maxShield: 0, speed: 30, defenseRating: 100, dodgeChance: 0 },
      hp: 1000,
      shield: 0,
    });
    const enemy2 = makeUnit('e_2', 'enemy', {
      classId: 'siege',
      derived: { maxHp: 1000, maxShield: 0, speed: 30, defenseRating: 100, dodgeChance: 0 },
      hp: 1000,
      shield: 0,
    });

    const corrRes = resolveUnitAction(
      [striker, ally2, enemy1, enemy2],
      striker.id,
      'skill',
      enemy1.id,
      1,
      undefined,
      rng,
      'str_corrosive_rounds'
    );
    const e1AfterCorr = corrRes.updatedUnits.find((u) => u.id === enemy1.id)!;
    expect(e1AfterCorr.hp).toBeLessThan(1000);
    expect(e1AfterCorr.statuses.some((s) => s.registryId === 'DT03')).toBe(true);

    // Next turn of enemy1: DT03 Corrosion ticks 6% Max HP (60 dmg)
    const hpBeforeTick = e1AfterCorr.hp;
    const tickRes = resolveUnitAction(
      corrRes.updatedUnits,
      enemy1.id,
      'defend',
      null,
      2,
      undefined,
      rng
    );
    const e1AfterTick = tickRes.updatedUnits.find((u) => u.id === enemy1.id)!;
    expect(hpBeforeTick - e1AfterTick.hp).toBe(60);
    expect(tickRes.logEntries.some((l) => l.templateKey === 'log.registryDotTick')).toBe(true);

    // 2b. str_fire_command: BF02 (+15% ATK) on all allies changes damage dealt
    const fcRes = resolveUnitAction(
      [striker, ally2, enemy1, enemy2],
      striker.id,
      'skill',
      null,
      1,
      undefined,
      rng,
      'str_fire_command'
    );
    const strBuffed = fcRes.updatedUnits.find((u) => u.id === striker.id)!;
    const allyBuffed = fcRes.updatedUnits.find((u) => u.id === ally2.id)!;
    expect(strBuffed.statuses.some((s) => s.type === 'atk_up' && s.magnitude === 0.15)).toBe(true);
    expect(allyBuffed.statuses.some((s) => s.type === 'atk_up' && s.magnitude === 0.15)).toBe(true);
    const baseAtkHit = resolveUnitAction([striker, enemy1], striker.id, 'attack', enemy1.id, 1, undefined, createMulberry32(77));
    const buffedAtkHit = resolveUnitAction([strBuffed, enemy1], strBuffed.id, 'attack', enemy1.id, 1, undefined, createMulberry32(77));
    expect(buffedAtkHit.updatedUnits[1].hp).toBeLessThan(baseAtkHit.updatedUnits[1].hp);

    // 2c. int_ion_net: damage + CC02 Stun skips target's next own turn
    const inter = makeUnit('p_int', 'ally', {
      classId: 'interceptor',
      equippedSkillIds: ['int_ion_net', 'int_slow_pulse'],
      skillLevels: { int_ion_net: 1, int_slow_pulse: 1 },
    });
    const ionRes = resolveUnitAction(
      [inter, enemy1, enemy2],
      inter.id,
      'skill',
      enemy1.id,
      1,
      undefined,
      rng,
      'int_ion_net'
    );
    const e1Stunned = ionRes.updatedUnits.find((u) => u.id === enemy1.id)!;
    expect(e1Stunned.hp).toBeLessThan(1000);
    expect(e1Stunned.statuses.some((s) => s.registryId === 'CC02')).toBe(true);
    const stunnedTurn = resolveUnitAction(
      [inter, e1Stunned, enemy2],
      e1Stunned.id,
      'attack',
      inter.id,
      2,
      undefined,
      rng
    );
    expect(
      stunnedTurn.logEntries.some((l) => l.templateKey === 'log.stunnedSkip')
    ).toBe(true);
    expect(stunnedTurn.updatedUnits.find((u) => u.id === inter.id)!.hp).toBe(inter.hp);

    // 2d. int_slow_pulse: DB05 Slow lowers speed on all enemies
    const spdBefore = getEffectiveUnitSpeed(enemy1);
    const slowRes = resolveUnitAction(
      [inter, enemy1, enemy2],
      inter.id,
      'skill',
      null,
      1,
      undefined,
      rng,
      'int_slow_pulse'
    );
    const e1Slowed = slowRes.updatedUnits.find((u) => u.id === enemy1.id)!;
    const e2Slowed = slowRes.updatedUnits.find((u) => u.id === enemy2.id)!;
    expect(getEffectiveUnitSpeed(e1Slowed)).toBeLessThan(spdBefore);
    expect(getEffectiveUnitSpeed(e2Slowed)).toBeLessThan(spdBefore);

    // 2e. sge_breach_charge: damage + DB02 Defense Down lowers enemy DEF
    const siege = makeUnit('p_sge', 'ally', {
      classId: 'siege',
      equippedSkillIds: ['sge_breach_charge', 'sge_fortress_aura'],
      skillLevels: { sge_breach_charge: 1, sge_fortress_aura: 1 },
    });
    const defBefore = getEffectiveUnitDefense(enemy1);
    const breachRes = resolveUnitAction(
      [siege, ally2, enemy1, enemy2],
      siege.id,
      'skill',
      enemy1.id,
      1,
      undefined,
      rng,
      'sge_breach_charge'
    );
    const e1Breached = breachRes.updatedUnits.find((u) => u.id === enemy1.id)!;
    expect(e1Breached.hp).toBeLessThan(1000);
    expect(getEffectiveUnitDefense(e1Breached)).toBeLessThan(defBefore);

    // 2f. sge_fortress_aura: BF03 Defense Up increases all allies' DEF
    const allyDefBefore = getEffectiveUnitDefense(ally2);
    const fortRes = resolveUnitAction(
      [siege, ally2, enemy1, enemy2],
      siege.id,
      'skill',
      null,
      1,
      undefined,
      rng,
      'sge_fortress_aura'
    );
    const allyFort = fortRes.updatedUnits.find((u) => u.id === ally2.id)!;
    expect(getEffectiveUnitDefense(allyFort)).toBeGreaterThan(allyDefBefore);
  });

  it('3) generic spec AI (simple auto, rule generator, and NPC) casts the new skills across 20 seeded battles with threat & buff guards', () => {
    const newIdSet = new Set<string>(NEW_SKILL_SPECS.map((s) => s.id));

    // Simple auto + rule generator: team-buff needs >= 2 enemies & not active; control/debuff targets highest threat
    const simpleStriker = createSimplePresetConfig('aggressive', 'striker', [
      'str_fire_command',
      'str_corrosive_rounds',
    ]);
    const generated = generateTacticsFromSimple('striker', simpleStriker, [
      'str_fire_command',
      'str_corrosive_rounds',
    ]);
    const presetBal = createPresetTactics('siege', 'balanced', [
      'sge_fortress_aura',
      'sge_breach_charge',
    ]);
    expect(presetBal.rules.some((r) => r.action.type === 'skill' && r.action.skillId === 'sge_fortress_aura')).toBe(true);
    expect(presetBal.rules.some((r) => r.action.type === 'skill' && r.action.skillId === 'sge_breach_charge' && r.targetSelector === 'highest_atk_enemy')).toBe(true);

    const pStr = makeUnit('p_str', 'ally', {
      classId: 'striker',
      equippedSkillIds: ['str_fire_command', 'str_corrosive_rounds'],
      skillLevels: { str_fire_command: 1, str_corrosive_rounds: 1 },
    });
    const weakEnemy = makeUnit('e_low', 'enemy', { derived: { attackPower: 80, maxHp: 600 } });
    const threatEnemy = makeUnit('e_high', 'enemy', { derived: { attackPower: 260, maxHp: 900 } });

    const state2Enemies = {
      round: 1,
      units: [pStr, weakEnemy, threatEnemy],
      turnLockedSkillIds: [],
    } as unknown as BattleState;
    const pick1 = chooseAction(state2Enemies, pStr, generated, createMulberry32(1));
    expect(pick1.skillId).toBe('str_fire_command');

    // Once BF02 (atk_up) is already active, team-buff is skipped and corrosive rounds targets highest threat enemy
    const pStrBuffed: CombatUnit = {
      ...pStr,
      statuses: [{ type: 'atk_up', turnsRemaining: 2, magnitude: 0.15 }],
    };
    const pick2 = chooseAction(
      { ...state2Enemies, units: [pStrBuffed, weakEnemy, threatEnemy] },
      pStrBuffed,
      generated,
      createMulberry32(2)
    );
    expect(pick2.skillId).toBe('str_corrosive_rounds');
    expect(pick2.targetId).toBe(threatEnemy.id);

    // NPC AI across 20 seeded battles casts at least 1 of the 6 new skills
    let npcCastCount = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const npc = makeUnit(`npc_${seed}`, 'enemy', {
        isPlayer: false,
        classId: seed % 3 === 0 ? 'siege' : seed % 2 === 0 ? 'interceptor' : 'striker',
        equippedSkillIds:
          seed % 3 === 0
            ? ['sge_breach_charge', 'sge_fortress_aura']
            : seed % 2 === 0
            ? ['int_ion_net', 'int_slow_pulse']
            : ['str_corrosive_rounds', 'str_fire_command'],
        skillLevels: {
          sge_breach_charge: 1,
          sge_fortress_aura: 1,
          int_ion_net: 1,
          int_slow_pulse: 1,
          str_corrosive_rounds: 1,
          str_fire_command: 1,
        },
      });
      const allyA = makeUnit('a1', 'ally', { derived: { attackPower: 110 } });
      const allyB = makeUnit('a2', 'ally', { derived: { attackPower: 220 } });
      const dec = chooseAiDecision(npc, [npc, allyA, allyB], createMulberry32(seed * 31));
      if (dec.action === 'skill' && dec.skillId && newIdSet.has(dec.skillId)) {
        npcCastCount += 1;
      }
    }
    expect(npcCastCount).toBeGreaterThanOrEqual(1);
  });

  it('4) emits spec status apply line with icon, expiry line once on turn end, and resist line once under IMM_CONTROL', () => {
    const caster = makeUnit('p_str', 'ally', {
      classId: 'striker',
      equippedSkillIds: ['str_fire_command'],
      skillLevels: { str_fire_command: 1 },
    });
    const target = makeUnit('e_1', 'enemy', {
      statuses: [{ type: 'atk_up', turnsRemaining: 1, magnitude: 0.15 }],
    });

    // Status apply line "↑ [icon] ATK: +15% (3 lượt)"
    const applyRes = resolveUnitAction(
      [caster, target],
      caster.id,
      'skill',
      null,
      1,
      undefined,
      createMulberry32(42),
      'str_fire_command'
    );
    const applyEntry = applyRes.logEntries.find((l) => l.templateKey === 'log.statusApplied')!;
    expect(applyEntry).toBeDefined();
    const applyRow = parseStructuredCombatLogRow('vi', applyEntry, applyRes.updatedUnits);
    expect(applyRow.sentence).toContain('↑ ATK: +15% (3 lượt)');
    const iconParts = splitLogSentenceWithIcons(applyEntry, applyRow);
    expect(iconParts.some((pt) => pt.symbol === 'swords')).toBe(true);

    // Expiry line "<tên hiệu ứng> hết hiệu lực" occurs once when 1-turn status expires
    const expRes = resolveUnitAction(
      [caster, target],
      target.id,
      'defend',
      null,
      2,
      undefined,
      createMulberry32(43)
    );
    const expiredLogs = expRes.logEntries.filter((l) => l.templateKey === 'log.statusExpired');
    expect(expiredLogs).toHaveLength(1);
    expect(formatCombatLogMessage('vi', expiredLogs[0])).toContain('hết hiệu lực');
    expect(parseStructuredCombatLogRow('en', expiredLogs[0], expRes.updatedUnits).sentence).toContain('expired');

    // Resist line "Kháng: <control>" occurs once when target has IMM_CONTROL
    const immEntry = getStatusEntry(IMM_CONTROL_ID)!;
    const immuneTarget: CombatUnit = {
      ...target,
      statuses: applyStatus([], immEntry, { turns: 1 }),
    };
    const stunSpecSkill: SkillDefinition = {
      id: 'mod_test_stun_log',
      classScope: 'interceptor',
      category: 'normal',
      icon: 'block',
      unlockLevel: 1,
      spCost: 0,
      cooldown: 0,
      targetType: 'single_enemy',
      effectKind: 'spec',
      effects: [{ kind: 'apply_status', statusId: 'CC02', duration: 1 }],
    };
    const resistRes = resolveSkillSpecs(caster, stunSpecSkill, [immuneTarget], null, {
      units: [caster, immuneTarget],
      round: 2,
    });
    const resistLogs = resistRes.logEntries.filter((l) => l.templateKey === 'log.controlResisted');
    expect(resistLogs).toHaveLength(1);
    expect(formatCombatLogMessage('vi', resistLogs[0])).toContain('Kháng:');
    expect(resistRes.logEntries.some((l) => l.templateKey === 'log.statusApplied')).toBe(false);
  });

  it('5) 20-turn 8v8 with new skills finishes without NaN, keeps VI/EN parity, and preserves Lv1 unlearned-save determinism', () => {
    const rng = createMulberry32(808);
    const classCycle = ['striker', 'interceptor', 'siege', 'support'] as const;
    const skillByClass: Record<(typeof classCycle)[number], string[]> = {
      striker: ['str_corrosive_rounds', 'str_fire_command', 'str_hotload_shells'],
      interceptor: ['int_ion_net', 'int_slow_pulse', 'int_sabot_burst'],
      siege: ['sge_breach_charge', 'sge_fortress_aura', 'sge_aegis_sunder'],
      support: ['sup_healing_field', 'sup_energize_target', 'sup_nanite_mend'],
    };

    let units: CombatUnit[] = [];
    for (let i = 0; i < 8; i += 1) {
      const cls = classCycle[i % 4];
      const sks = skillByClass[cls];
      const levels = Object.fromEntries(sks.map((id) => [id, 2]));
      units.push(
        makeUnit(`ally_${i}`, 'ally', {
          classId: cls,
          equippedSkillIds: sks,
          skillLevels: levels,
          row: i < 3 ? 'front' : i < 6 ? 'middle' : 'back',
        }),
        makeUnit(`enemy_${i}`, 'enemy', {
          isPlayer: false,
          classId: cls,
          equippedSkillIds: sks,
          skillLevels: levels,
          row: i < 3 ? 'front' : i < 6 ? 'middle' : 'back',
        })
      );
    }

    for (let turn = 1; turn <= 20; turn += 1) {
      const alive = units.filter((u) => u.alive);
      if (!alive.some((u) => u.side === 'ally') || !alive.some((u) => u.side === 'enemy')) {
        break;
      }
      const actor = alive[(turn - 1) % alive.length];
      const decision = chooseAiDecision(actor, units, rng);
      const res = resolveUnitAction(
        units,
        actor.id,
        decision.action,
        decision.targetId,
        Math.ceil(turn / 4),
        undefined,
        rng,
        decision.skillId
      );
      units = res.updatedUnits;
      for (const u of units) {
        expect(Number.isFinite(u.hp)).toBe(true);
        expect(Number.isFinite(u.shield)).toBe(true);
        expect(Number.isFinite(u.sp)).toBe(true);
      }
    }

    // VI / EN i18n key parity
    expect(Object.keys(VI_TRANSLATIONS).sort()).toEqual(Object.keys(EN_TRANSLATIONS).sort());

    // Lv1 save with none of the new skills learned -> deterministic identical battle setup
    const pilot = createDefaultPilotAccount('Ace', 'striker');
    const b1 = createInitialBattleState(pilot, 'border_outpost', createMulberry32(999), 4);
    const b2 = createInitialBattleState(pilot, 'border_outpost', createMulberry32(999), 4);
    expect(b1.turnOrder).toEqual(b2.turnOrder);
    expect(b1.units.map((u) => [u.id, u.hp, u.shield, u.equippedSkillIds])).toEqual(
      b2.units.map((u) => [u.id, u.hp, u.shield, u.equippedSkillIds])
    );
  });
});
