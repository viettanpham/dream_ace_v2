import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCatalog } from '../../data/iconCatalog';
import rawSkillsJson from '../../data/skills.json';
import { SKILLS_CATALOG, SKILLS_LIST, validateSkillDefinitions } from '../../data/skills';
import { getStatusEntry } from '../../data/statusEffects';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import type { BattleState, CombatSide, CombatUnit, DerivedStats } from '../../types/game';
import { formatSkillRealSummary } from '../../utils/skillDisplay';
import { chooseAiDecision, createInitialBattleState, resolveUnitAction } from '../combat';
import { computeShieldRegen, DEFAULT_SHIELD_REGEN_CONFIG } from '../shieldRegen';
import { applyStatus, getStatusKey } from '../statusEngine';
import { createDefaultPilotAccount } from '../stats';
import { applySupplyEffects } from '../supplyEffects';
import { chooseAction, createDefaultSimpleTactics, generateTacticsFromSimple } from '../tactics';

function makeUnit(
  id: string,
  side: CombatSide,
  overrides: Omit<Partial<CombatUnit>, 'derived'> & {
    derived?: Partial<DerivedStats>;
  } = {}
): CombatUnit {
  const { derived: dOverrides, ...rest } = overrides;
  const maxHp = dOverrides?.maxHp ?? 1000;
  const maxShield = dOverrides?.maxShield ?? 500;
  const maxSp = dOverrides?.maxSp ?? 100;
  const derived: DerivedStats = {
    maxHp,
    maxShield,
    maxSp,
    speed: 20,
    attackPower: 100,
    defenseRating: 25,
    dodgeChance: 5,
    critChance: 10,
    skillPower: 100,
    armorPiercePct: 0,
    splashPct: 0,
    spRegenPerTurn: 0,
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
    classId: side === 'ally' ? 'support' : 'striker',
    level: 30,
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
      attack: 30,
      defense: 20,
      fuel: 20,
      spirit: 20,
      shield: 20,
      evasion: 10,
    },
    ...rest,
    derived,
  };
}

function makeBattleState(units: CombatUnit[], round = 1): BattleState {
  const base = createInitialBattleState(
    createDefaultPilotAccount('Sup', 'support'),
    'sector_1',
    () => 0.5,
    4
  );
  return {
    ...base,
    units,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    round,
  };
}

describe('TASK MG1a — Support pack 1 (cooldowns, BF21-BF24, 4 buffs, hooks, AI)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) catalog=56 with 0 dropped, iconCatalog=103, cooldowns 1 & 4, S1b tooltips & vi/en parity', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const validated = validateSkillDefinitions(rawSkillsJson);
    expect(validated).toHaveLength(56);
    expect(SKILLS_LIST).toHaveLength(56);
    expect(warnSpy).not.toHaveBeenCalled();

    const catalog = getCatalog();
    expect(catalog).toHaveLength(103);

    expect(SKILLS_CATALOG.sup_nanite_mend.cooldown).toBe(1);
    expect(SKILLS_CATALOG.sup_regen_grid.cooldown).toBe(4);

    const newIds = [
      'sup_overclock_medic',
      'sup_overclock_shield',
      'sup_vital_link',
      'sup_shield_harmonics',
    ] as const;
    for (const id of newIds) {
      expect(SKILLS_CATALOG[id]).toBeDefined();
      expect(SKILLS_CATALOG[id].registryTag).toBe('sys');
      expect(VI_TRANSLATIONS[`skill.${id}.name`]).toBeTruthy();
      expect(VI_TRANSLATIONS[`skill.${id}.desc`]).toBeTruthy();
      expect(EN_TRANSLATIONS[`skill.${id}.name`]).toBeTruthy();
      expect(EN_TRANSLATIONS[`skill.${id}.desc`]).toBeTruthy();
      expect(catalog.some((r) => r.symbol === SKILLS_CATALOG[id].icon)).toBe(true);
    }

    const medicSummaryVi = formatSkillRealSummary(SKILLS_CATALOG.sup_overclock_medic, 1, 'vi');
    expect(medicSummaryVi.primaryText).toBe('Lực hồi HP +25% trong 10 lượt');
    expect(medicSummaryVi.nextLine).toContain('Lv.2');

    const harmSummaryVi = formatSkillRealSummary(SKILLS_CATALOG.sup_shield_harmonics, 1, 'vi');
    expect(harmSummaryVi.primaryText).toContain('Không có tác dụng khi Khiên vỡ');
    const harmSummaryEn = formatSkillRealSummary(SKILLS_CATALOG.sup_shield_harmonics, 1, 'en');
    expect(harmSummaryEn.primaryText).toContain('No effect during Shield Break');
  });

  it('2) each of the 4 buff skills applies correct scaled value (Lv1 & Lv5), constant duration, and target set', () => {
    const enemy = makeUnit('en1', 'enemy');
    const makeSquad = (lvMap: Record<string, number>) => [
      makeUnit('sup1', 'ally', {
        equippedSkillIds: [
          'sup_overclock_medic',
          'sup_overclock_shield',
          'sup_vital_link',
          'sup_shield_harmonics',
        ],
        skillLevels: lvMap,
      }),
      makeUnit('ally2', 'ally'),
      enemy,
    ];

    const lv1 = resolveUnitAction(makeSquad({}), 'sup1', 'skill', null, 1, undefined, () => 0.5, 'sup_overclock_medic');
    const bf21Lv1 = lv1.updatedUnits.find((u) => u.id === 'sup1')!.statuses.find((s) => getStatusKey(s) === 'BF21');
    expect(bf21Lv1?.magnitude).toBeCloseTo(0.25, 4);
    expect(bf21Lv1?.turnsRemaining).toBe(10);
    expect(lv1.updatedUnits.find((u) => u.id === 'ally2')!.statuses).toHaveLength(0);

    const lv5Medic = resolveUnitAction(makeSquad({ sup_overclock_medic: 5 }), 'sup1', 'skill', null, 1, undefined, () => 0.5, 'sup_overclock_medic');
    const bf21Lv5 = lv5Medic.updatedUnits.find((u) => u.id === 'sup1')!.statuses.find((s) => getStatusKey(s) === 'BF21');
    expect(bf21Lv5?.magnitude).toBeCloseTo(0.35, 4);
    expect(bf21Lv5?.turnsRemaining).toBe(10);

    const lv5Shd = resolveUnitAction(makeSquad({ sup_overclock_shield: 5 }), 'sup1', 'skill', null, 1, undefined, () => 0.5, 'sup_overclock_shield');
    const bf22Lv5 = lv5Shd.updatedUnits.find((u) => u.id === 'sup1')!.statuses.find((s) => getStatusKey(s) === 'BF22');
    expect(bf22Lv5?.magnitude).toBeCloseTo(0.35, 4);
    expect(bf22Lv5?.turnsRemaining).toBe(10);
    expect(lv5Shd.updatedUnits.find((u) => u.id === 'ally2')!.statuses).toHaveLength(0);

    const vitalRes = resolveUnitAction(makeSquad({ sup_vital_link: 5 }), 'sup1', 'skill', null, 1, undefined, () => 0.5, 'sup_vital_link');
    for (const id of ['sup1', 'ally2']) {
      const bf23 = vitalRes.updatedUnits.find((u) => u.id === id)!.statuses.find((s) => getStatusKey(s) === 'BF23');
      expect(bf23?.magnitude).toBeCloseTo(0.42, 4);
      expect(bf23?.turnsRemaining).toBe(3);
    }

    const harmRes = resolveUnitAction(makeSquad({ sup_shield_harmonics: 5 }), 'sup1', 'skill', null, 1, undefined, () => 0.5, 'sup_shield_harmonics');
    for (const id of ['sup1', 'ally2']) {
      const bf24 = harmRes.updatedUnits.find((u) => u.id === id)!.statuses.find((s) => getStatusKey(s) === 'BF24');
      expect(bf24?.magnitude).toBeCloseTo(5.6, 4);
      expect(bf24?.turnsRemaining).toBe(3);
      expect(getStatusEntry('BF24')?.dispellable).toBe(false);
    }
  });

  it('3) heal formula combines passive + BF21 + BF23, and shield restore multiplies by passive + BF22', () => {
    const bf21 = getStatusEntry('BF21')!;
    const bf22 = getStatusEntry('BF22')!;
    const bf23 = getStatusEntry('BF23')!;

    const caster = makeUnit('sup1', 'ally', {
      equippedSkillIds: ['sup_nanite_mend', 'sup_aegis_field'],
      derived: { healPowerPct: 10, shieldPowerPct: 15, maxHp: 1000, maxShield: 500 },
      statuses: applyStatus(
        applyStatus([], bf21, { value: 0.25, turns: 10, sourceId: 'sup1' }),
        bf22,
        { value: 0.25, turns: 10, sourceId: 'sup1' }
      ),
    });
    const ally = makeUnit('ally2', 'ally', {
      hp: 100,
      shield: 100,
      derived: { maxHp: 1000, maxShield: 500 },
      statuses: applyStatus([], bf23, { value: 0.3, turns: 3, sourceId: 'sup1' }),
    });
    const enemy = makeUnit('en1', 'enemy');

    // base 0.30 * (1 + 0.10 + 0.25) * (1 + 0.30) = 0.30 * 1.35 * 1.30 = 0.5265 -> 527 HP
    const healRes = resolveUnitAction(
      [caster, ally, enemy],
      'sup1',
      'skill',
      'ally2',
      1,
      undefined,
      () => 0.5,
      'sup_nanite_mend'
    );
    expect(healRes.updatedUnits.find((u) => u.id === 'ally2')!.hp).toBe(627);

    // shield base 0.25 * (1 + 0.15 + 0.25) = 0.25 * 1.40 = 0.35 -> 175 SHD
    const shdRes = resolveUnitAction(
      [caster, ally, enemy],
      'sup1',
      'skill',
      null,
      1,
      undefined,
      () => 0.5,
      'sup_aegis_field'
    );
    expect(shdRes.updatedUnits.find((u) => u.id === 'ally2')!.shield).toBe(275);
  });

  it('4) applySupplyEffects multiplies HP only by BF23, and HoT tick uses cast-time power + tick-time BF23', () => {
    const bf21 = getStatusEntry('BF21')!;
    const bf23 = getStatusEntry('BF23')!;

    const supTarget = makeUnit('ally2', 'ally', {
      hp: 200,
      shield: 100,
      sp: 20,
      derived: { maxHp: 1000, maxShield: 500, maxSp: 100 },
      statuses: applyStatus([], bf23, { value: 0.3, turns: 3, sourceId: 'sup1' }),
    });
    const supplyRes = applySupplyEffects(supTarget, [
      { kind: 'heal_hp_pct', value: 20 },
      { kind: 'restore_shield_pct', value: 20 },
      { kind: 'restore_sp', value: 20 },
    ]);
    expect(supplyRes.gains).toEqual({ hp: 260, shield: 100, sp: 20 });

    // Cast Regen Grid while caster has BF21 (+25%)
    const caster = makeUnit('sup1', 'ally', {
      equippedSkillIds: ['sup_regen_grid'],
      statuses: applyStatus([], bf21, { value: 0.25, turns: 10, sourceId: 'sup1' }),
    });
    const enemy = makeUnit('en1', 'enemy');
    const castHot = resolveUnitAction(
      [caster, supTarget, enemy],
      'sup1',
      'skill',
      null,
      1,
      undefined,
      () => 0.5,
      'sup_regen_grid'
    );
    const hotTarget = castHot.updatedUnits.find((u) => u.id === 'ally2')!;
    expect(hotTarget.statuses.find((s) => s.type === 'regen_hp')?.magnitude).toBeCloseTo(0.125, 4);

    // Tick HoT on ally2 (0.125 * 1000 * 1.30 = 162.5 -> 163 HP)
    const tickRes = resolveUnitAction(
      castHot.updatedUnits,
      'ally2',
      'defend',
      null,
      2,
      undefined,
      () => 0.5
    );
    expect(tickRes.updatedUnits.find((u) => u.id === 'ally2')!.hp).toBe(363);
  });

  it('5) BF24 raises shield regen above cap, Khiên vỡ yields 0 restore/regen while buffs keep ticking, and two Supports take highest BF23', () => {
    const bf22 = getStatusEntry('BF22')!;
    const bf23 = getStatusEntry('BF23')!;
    const bf24 = getStatusEntry('BF24')!;

    // Unit already at shield cap (12%); BF24 +4 raises pct & cap to 16% -> 160 SHD
    const cappedUnit = makeUnit('u1', 'ally', {
      shield: 100,
      derived: { maxShield: 1000 },
      stats: { attack: 30, defense: 20, fuel: 20, spirit: 20, shield: 200, evasion: 10 },
      statuses: applyStatus([], bf24, { value: 4, turns: 3, sourceId: 'sup1' }),
    });
    expect(computeShieldRegen(cappedUnit, DEFAULT_SHIELD_REGEN_CONFIG).amount).toBe(160);

    // With hit penalty (1 hit -> 80% mult), BF24 still applies before penalty: 160 * 0.8 = 128
    expect(
      computeShieldRegen({ ...cappedUnit, hitsSinceOwnTurn: 1 }, DEFAULT_SHIELD_REGEN_CONFIG).amount
    ).toBe(128);

    // With Khiên vỡ: shield regen = 0, energize_shield_field = 0, and BF22/BF24 stay & tick down
    const brokenCaster = makeUnit('sup1', 'ally', {
      shield: 0,
      equippedSkillIds: ['sup_aegis_field'],
      derived: { maxShield: 1000 },
      statuses: [
        ...applyStatus(
          applyStatus([], bf22, { value: 0.25, turns: 10, sourceId: 'sup1' }),
          bf24,
          { value: 4, turns: 3, sourceId: 'sup1' }
        ),
        { type: 'shield_break', turnsRemaining: 2, isDebuff: true },
      ],
    });
    const brokenRes = resolveUnitAction(
      [brokenCaster, makeUnit('en1', 'enemy')],
      'sup1',
      'skill',
      null,
      1,
      undefined,
      () => 0.5,
      'sup_aegis_field'
    );
    const brokenAfter = brokenRes.updatedUnits.find((u) => u.id === 'sup1')!;
    expect(brokenAfter.shield).toBe(0);
    expect(brokenAfter.statuses.find((s) => getStatusKey(s) === 'BF22')?.turnsRemaining).toBe(9);
    expect(brokenAfter.statuses.find((s) => getStatusKey(s) === 'BF24')?.turnsRemaining).toBe(2);

    // Two Support units casting sup_vital_link (Lv1 0.30 then Lv5 0.42): BF23 uses highest (0.42), not added
    const supA = makeUnit('supA', 'ally', { equippedSkillIds: ['sup_vital_link'], skillLevels: { sup_vital_link: 1 } });
    const supB = makeUnit('supB', 'ally', { equippedSkillIds: ['sup_vital_link'], skillLevels: { sup_vital_link: 5 } });
    const enemy = makeUnit('en1', 'enemy');
    const stepA = resolveUnitAction([supA, supB, enemy], 'supA', 'skill', null, 1, undefined, () => 0.5, 'sup_vital_link');
    const stepB = resolveUnitAction(stepA.updatedUnits, 'supB', 'skill', null, 1, undefined, () => 0.5, 'sup_vital_link');
    const bf23A = stepB.updatedUnits.find((u) => u.id === 'supA')!.statuses.find((s) => getStatusKey(s) === 'BF23');
    expect(bf23A?.magnitude).toBeCloseTo(0.42, 4);
  });

  it('6) AI (chooseAiDecision & tactics simple auto) casts each buff appropriately, never two buffs in a row, and skips Shield Harmonics at >= half Khiên vỡ', () => {
    const enemy = makeUnit('en1', 'enemy');
    const all4 = [
      'sup_overclock_medic',
      'sup_vital_link',
      'sup_overclock_shield',
      'sup_shield_harmonics',
      'sup_nanite_mend',
    ];

    // 2 allies remain < 60% HP even after one single-target heal -> chooseAiDecision casts overclock_medic first, then nanite_mend, then vital_link
    const wounded1 = makeUnit('sup1', 'ally', { hp: 200, shield: 150, sp: 300, derived: { maxSp: 300 }, equippedSkillIds: all4 });
    const wounded2 = makeUnit('ally2', 'ally', { hp: 100, shield: 150 });
    const d1 = chooseAiDecision(wounded1, [wounded1, wounded2, enemy], () => 0.1);
    expect(d1.skillId).toBe('sup_overclock_medic');

    const afterMedic = resolveUnitAction([wounded1, wounded2, enemy], 'sup1', 'skill', d1.targetId, 1, undefined, () => 0.1, d1.skillId);
    const supAfter1 = afterMedic.updatedUnits.find((u) => u.id === 'sup1')!;
    expect(supAfter1.lastActionWasBuff).toBe(true);
    const d2 = chooseAiDecision(supAfter1, afterMedic.updatedUnits, () => 0.1);
    expect(d2.skillId).toBe('sup_nanite_mend');

    // Clear lastActionWasBuff after healing -> next decision can cast Vital Link, then Shield Overclock, then Shield Harmonics
    const afterHeal = resolveUnitAction(afterMedic.updatedUnits, 'sup1', 'skill', d2.targetId, 2, undefined, () => 0.1, d2.skillId);
    const supAfterHeal = afterHeal.updatedUnits.find((u) => u.id === 'sup1')!;
    expect(supAfterHeal.lastActionWasBuff).toBeUndefined();
    const d3 = chooseAiDecision(supAfterHeal, afterHeal.updatedUnits, () => 0.1);
    expect(d3.skillId).toBe('sup_vital_link');

    // Shield Harmonics skips when 2 of 4 living allies have Khiên vỡ (half the team)
    const harmActor = makeUnit('sup1', 'ally', { hp: 1000, shield: 100, sp: 300, derived: { maxSp: 300 }, equippedSkillIds: ['sup_shield_harmonics'] });
    const teamHalfBroken = [
      harmActor,
      makeUnit('ally2', 'ally', { hp: 1000, shield: 100 }),
      makeUnit('ally3', 'ally', { hp: 1000, shield: 0, statuses: [{ type: 'shield_break', turnsRemaining: 2, isDebuff: true }] }),
      makeUnit('ally4', 'ally', { hp: 1000, shield: 0, statuses: [{ type: 'shield_break', turnsRemaining: 2, isDebuff: true }] }),
      enemy,
    ];
    expect(chooseAiDecision(harmActor, teamHalfBroken, () => 0.1).skillId).not.toBe('sup_shield_harmonics');

    // Less than half (1 of 4 broken, >=2 low shield) -> Shield Harmonics casts
    const teamOneBroken = [
      harmActor,
      makeUnit('ally2', 'ally', { hp: 1000, shield: 100 }),
      makeUnit('ally3', 'ally', { hp: 1000, shield: 500 }),
      makeUnit('ally4', 'ally', { hp: 1000, shield: 0, statuses: [{ type: 'shield_break', turnsRemaining: 2, isDebuff: true }] }),
      enemy,
    ];
    expect(chooseAiDecision(harmActor, teamOneBroken, () => 0.1).skillId).toBe('sup_shield_harmonics');

    // Simple generator & chooseAction agree with the same guards
    const simpleSup = { ...wounded1, hp: 550 };
    const simpleCfg = createDefaultSimpleTactics('support', all4);
    const profile = generateTacticsFromSimple('support', simpleCfg, all4);
    const simplePick = chooseAction(makeBattleState([simpleSup, wounded2, enemy]), simpleSup, profile, () => 0.1);
    expect(simplePick.skillId).toBe('sup_overclock_medic');
    const simpleHarm = generateTacticsFromSimple('support', createDefaultSimpleTactics('support', ['sup_shield_harmonics']), ['sup_shield_harmonics']);
    expect(chooseAction(makeBattleState(teamHalfBroken), harmActor, simpleHarm, () => 0.1).skillId).toBeUndefined();
    expect(chooseAction(makeBattleState(teamOneBroken), harmActor, simpleHarm, () => 0.1).skillId).toBe('sup_shield_harmonics');
  });
});
