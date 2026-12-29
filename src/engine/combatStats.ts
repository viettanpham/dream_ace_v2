import {
  BALANCE_CONFIG,
  getEffectiveSkillMaxLevel,
  getUnlockedActiveSlots,
  getUnlockedPassiveSlots,
} from '../data/balance';
import { EMPTY_STAT_BLOCK } from '../data/classes';
import { DEFAULT_FORMATION_CONFIG } from '../data/formationConfig';
import { ENEMY_ARCHETYPE_DEFS } from '../data/pilots';
import {
  CLASS_STARTER_SKILLS,
  getSkillById,
  SKILLS_LIST,
} from '../data/skills';
import type {
  ActiveBuffEntry,
  ActiveStatusEffect,
  AdminConfig,
  BuffCardKind,
  CombatRow,
  CombatSide,
  CombatUnit,
  EnemyArchetype,
  FormationConfig,
  ItemSpecialTraits,
  MechClassId,
  StatBlock,
  StatusEffectType,
} from '../types/game';
import type { BattleUnitEventModifiers } from './events';
import { getRowModifier } from './formation';
import { createInitialBossStunStatuses } from './stunConfig';
import {
  applyPilotBuffsToPassives,
  type GearPassiveBonuses,
  getGearPassiveBonuses,
  isSkillAllowedForClass,
  MAX_ACTIVE_SKILL_BAR,
} from './skills';
import { calculateDerivedStats, calculateEffectiveStats } from './stats';
import { getStatusKey, getStatusStatModifier } from './statusEngine';
import { getUnitAdmiralRoundMods } from './admirals';

export function hasStatus(
  unit: CombatUnit,
  typeOrKey: StatusEffectType | string
): boolean {
  return unit.statuses.some(
    (s) =>
      (getStatusKey(s) === typeOrKey || s.type === typeOrKey) &&
      s.turnsRemaining > 0
  );
}

export function getStatus(
  unit: CombatUnit,
  typeOrKey: StatusEffectType | string
): ActiveStatusEffect | undefined {
  return unit.statuses.find(
    (s) =>
      (getStatusKey(s) === typeOrKey || s.type === typeOrKey) &&
      s.turnsRemaining > 0
  );
}

export function isUnitStealthed(unit: CombatUnit): boolean {
  return hasStatus(unit, 'stealth');
}

export function getEffectiveUnitSpeed(unit: CombatUnit, round = 1): number {
  let speed = unit.derived.speed;
  const spdUp = getStatus(unit, 'spd_up');
  if (spdUp) {
    speed *= 1 + (spdUp.magnitude ?? 0.5);
  }
  const slowSt = getStatus(unit, 'slow');
  if (slowSt) {
    if (slowSt.sourceSkillId === '#13' && typeof slowSt.magnitude === 'number') {
      speed -= slowSt.magnitude;
    } else {
      speed *= 1 - BALANCE_CONFIG.slowSpeedPenalty;
    }
  }
  const regMod = getStatusStatModifier(unit, 'speed');
  if (regMod.pct !== 0 || regMod.flat !== 0) {
    speed = speed * Math.max(0.1, 1 + regMod.pct) + regMod.flat;
  }
  const admMods = getUnitAdmiralRoundMods(unit, round, true, { dynamicOnly: true });
  if (admMods.speedPct !== 0) {
    speed *= Math.max(0.1, 1 + admMods.speedPct / 100);
  }
  return Math.max(1, Math.round(speed));
}

export function getEffectiveUnitDefense(
  unit: CombatUnit,
  formationConfig: FormationConfig = DEFAULT_FORMATION_CONFIG,
  round = 1
): number {
  let def = unit.derived.defenseRating;
  const rowMod = getRowModifier(formationConfig, unit.row);
  def *= Math.max(0.1, 1 + rowMod.defensePct);
  const defUp = getStatus(unit, 'def_up');
  if (defUp) def *= 1 + (defUp.magnitude ?? 0.25);
  const siegeDef = getStatus(unit, 'siege_defense');
  if (siegeDef) def *= 1 + (siegeDef.magnitude ?? 0.8);
  const defDown = getStatus(unit, 'def_down');
  if (defDown) def *= Math.max(0.2, 1 - (defDown.magnitude ?? 0.3));
  const regMod = getStatusStatModifier(unit, 'defense');
  if (regMod.pct !== 0 || regMod.flat !== 0) {
    def = def * Math.max(0.1, 1 + regMod.pct) + regMod.flat;
  }
  const admMods = getUnitAdmiralRoundMods(unit, round, true, { dynamicOnly: true });
  if (admMods.defPct !== 0) {
    def *= Math.max(0.1, 1 + admMods.defPct / 100);
  }
  if (
    (unit.derived.lastStandDefPct ?? 0) > 0 &&
    unit.derived.maxHp > 0 &&
    unit.hp / unit.derived.maxHp < 0.3
  ) {
    def *= 1 + (unit.derived.lastStandDefPct ?? 0) / 100;
  }
  return Math.max(0, Math.round(def));
}

export function getEffectiveUnitDodge(unit: CombatUnit, round = 1): number {
  // Siege Mode locks EVA to 0!
  if (hasStatus(unit, 'siege_mode')) return 0;
  let baseRaw = unit.derived.dodgeChance;
  const admMods = getUnitAdmiralRoundMods(unit, round, true, { dynamicOnly: true });
  if (admMods.evaAdd !== 0) {
    baseRaw += admMods.evaAdd;
  }
  if (unit.eventStealthEvaPct && hasStatus(unit, 'stealth')) {
    baseRaw += unit.eventStealthEvaPct;
  }
  const evaUp = getStatus(unit, 'eva_up');
  if (evaUp) {
    baseRaw += Math.round((evaUp.magnitude ?? 0.25) * 40);
  }
  const flareStatuses = unit.statuses.filter(
    (s) =>
      s.type === 'registry_effect' &&
      s.registryId === 'ENG_flare_dodge' &&
      s.turnsRemaining > 0
  );
  const nonFlareUnit =
    flareStatuses.length > 0
      ? {
          ...unit,
          statuses: unit.statuses.filter(
            (s) => !(s.type === 'registry_effect' && s.registryId === 'ENG_flare_dodge')
          ),
        }
      : unit;
  const regMod = getStatusStatModifier(nonFlareUnit, 'dodge');
  if (regMod.pct !== 0 || regMod.flat !== 0) {
    baseRaw += Math.round(regMod.pct * 100) + regMod.flat;
  }
  const baseDodgeWithoutFlare = Math.min(75, Math.max(0, baseRaw));
  if (flareStatuses.length === 0) {
    return baseDodgeWithoutFlare;
  }
  const flareMod = getStatusStatModifier({ statuses: flareStatuses }, 'dodge');
  const flarePoints = Math.round(flareMod.pct * 100) + flareMod.flat;
  return Math.min(
    baseDodgeWithoutFlare + flarePoints,
    Math.max(45, baseDodgeWithoutFlare)
  );
}

export function getEffectiveAttackDamageMult(
  unit: CombatUnit,
  isSkill: boolean
): number {
  let mult = 1.0;
  const atkUp = getStatus(unit, 'atk_up');
  if (atkUp) mult += atkUp.magnitude ?? 0.2;

  const siegeMode = getStatus(unit, 'siege_mode');
  if (siegeMode) mult += siegeMode.magnitude ?? 0.6;

  const siegeDef = getStatus(unit, 'siege_defense');
  if (siegeDef) mult -= 0.3;

  if (!isSkill) {
    const primUp = getStatus(unit, 'primary_dmg_up');
    if (primUp) mult += primUp.magnitude ?? 0.3;
  } else {
    const skillUp = getStatus(unit, 'skill_dmg_up');
    if (skillUp) mult += skillUp.magnitude ?? 0.3;
    mult += unit.derived.passiveSkillDmgPct ?? 0;
  }

  const regMod = getStatusStatModifier(unit, 'attack');
  if (regMod.pct !== 0 || regMod.flat !== 0) {
    mult += regMod.pct;
    if (regMod.flat !== 0 && unit.derived.attackPower > 0) {
      mult += regMod.flat / unit.derived.attackPower;
    }
  }

  return Math.max(0.35, mult);
}

export const NPC_ROLE_SKILL_PRIORITY: Record<MechClassId, readonly string[]> = {
  striker: [
    'str_hotload_shells',
    'str_deadeye_link',
    'str_viper_sweep',
    'str_ordnance_amp',
  ],
  interceptor: [
    'int_sabot_burst',
    'int_snap_riposte',
    'int_mach_surge',
    'int_afterburn_slip',
  ],
  siege: [
    'sge_anchor_protocol',
    'sge_bastion_lock',
    'sge_grav_bolas',
    'sge_aegis_sunder',
  ],
  support: [
    'sup_nanite_mend',
    'sup_lidar_sweep',
    'sup_flux_transfer',
    'sup_war_hymn',
  ],
};

export function buildNpcSkillLoadout(
  classId: MechClassId,
  level: number,
  adminConfig?: Pick<
    AdminConfig,
    'skillMaxLevel' | 'passiveSlots' | 'activeSlots'
  > | null
): {
  equippedSkillIds: string[];
  equippedPassives: string[];
  skillLevels: Record<string, number>;
} {
  const activeCap = getUnlockedActiveSlots(level, adminConfig?.activeSlots);
  const unlocked = SKILLS_LIST.filter(
    (s) =>
      s.classScope === classId &&
      s.category === 'normal' &&
      s.unlockLevel <= level
  );
  let picked: string[] = [];
  if (unlocked.length > 0) {
    const unlockedIds = new Set(unlocked.map((s) => s.id));
    const seen = new Set<string>();
    const priorityIds = NPC_ROLE_SKILL_PRIORITY[classId] ?? [];
    for (const id of priorityIds) {
      if (picked.length >= activeCap) break;
      if (unlockedIds.has(id) && !seen.has(id)) {
        picked.push(id);
        seen.add(id);
      }
    }
    for (const skill of unlocked) {
      if (picked.length >= activeCap) break;
      if (!seen.has(skill.id)) {
        picked.push(skill.id);
        seen.add(skill.id);
      }
    }
  } else {
    picked = [...CLASS_STARTER_SKILLS[classId]].slice(0, activeCap);
  }
  const skillCap = getEffectiveSkillMaxLevel(adminConfig);
  const lv = Math.min(skillCap, Math.max(1, Math.ceil(level / 5)));
  const skillLevels: Record<string, number> = {};
  for (const id of picked) {
    skillLevels[id] = lv;
  }

  const passiveCap = getUnlockedPassiveSlots(level, adminConfig?.passiveSlots);
  const unlockedPassives = SKILLS_LIST.filter(
    (s) =>
      s.category === 'passive' &&
      isSkillAllowedForClass(s, classId) &&
      s.unlockLevel <= level
  );
  const equippedPassives: string[] = [];
  for (const passive of unlockedPassives) {
    if (equippedPassives.length >= passiveCap) break;
    equippedPassives.push(passive.id);
    skillLevels[passive.id] = lv;
  }

  return { equippedSkillIds: picked, equippedPassives, skillLevels };
}

function clampBattleSkillLevels(
  rawLevels: Record<string, number>,
  skillCap: number
): Record<string, number> {
  const clamped: Record<string, number> = {};
  for (const [id, lv] of Object.entries(rawLevels)) {
    if (typeof lv === 'number' && lv >= 1) {
      clamped[id] = Math.min(skillCap, Math.floor(lv));
    }
  }
  return clamped;
}

export function buildCombatUnit(params: {
  id: string;
  name: string;
  callsign: string;
  side: CombatSide;
  row: CombatRow;
  formationCol?: number;
  hasLongRangeWeapon?: boolean;
  accuracyPct?: number;
  detectsStealth?: boolean;
  isPlayer: boolean;
  classId: MechClassId;
  archetype?: EnemyArchetype;
  isBoss?: boolean;
  isStructure?: boolean;
  isPirate?: boolean;
  level: number;
  skillLevel?: number;
  skillLevels?: Record<string, number>;
  equippedSkillIds?: string[];
  allocatedPoints: StatBlock;
  equipmentBonuses?: StatBlock;
  specialTraits?: ItemSpecialTraits;
  passives?: GearPassiveBonuses;
  npcBuffs?: Partial<Record<BuffCardKind, ActiveBuffEntry>> | null;
  adminConfig?: Partial<AdminConfig>;
  eventMods?: BattleUnitEventModifiers;
}): CombatUnit {
  const skillCap = getEffectiveSkillMaxLevel(params.adminConfig);
  const npcFallback = buildNpcSkillLoadout(
    params.classId,
    params.level,
    params.adminConfig
  );
  const rawSkillLevels = params.skillLevels ?? npcFallback.skillLevels;
  const effectiveSkillLevels = clampBattleSkillLevels(rawSkillLevels, skillCap);
  const basePassives =
    params.passives ??
    getGearPassiveBonuses(
      {
        classId: params.classId,
        level: params.level,
        skillLevels: effectiveSkillLevels,
        equippedPassives: npcFallback.equippedPassives,
      },
      params.adminConfig
    );
  const effectivePassives =
    !params.isPlayer && params.npcBuffs
      ? applyPilotBuffsToPassives(basePassives, params.npcBuffs, params.adminConfig)
      : basePassives;

  const stats = calculateEffectiveStats(
    params.classId,
    params.level,
    params.allocatedPoints,
    EMPTY_STAT_BLOCK,
    params.equipmentBonuses ?? EMPTY_STAT_BLOCK,
    params.specialTraits,
    effectivePassives
  );
  const baseDerived = calculateDerivedStats(
    params.classId,
    params.level,
    stats,
    params.specialTraits,
    effectivePassives,
    params.adminConfig
  );

  const archDef = params.archetype
    ? ENEMY_ARCHETYPE_DEFS[params.archetype]
    : null;
  const bossHpMult = params.isBoss ? 1.85 : 1;
  const bossAtkMult = params.isBoss ? 1.25 : 1;

  const preEventDerived = archDef
    ? {
        ...baseDerived,
        maxHp: Math.round(baseDerived.maxHp * archDef.hpMult * bossHpMult),
        maxShield: Math.round(
          baseDerived.maxShield * archDef.shieldMult * (params.isBoss ? 1.5 : 1)
        ),
        attackPower: Math.round(
          baseDerived.attackPower * archDef.attackMult * bossAtkMult
        ),
        speed: Math.max(1, Math.round(baseDerived.speed * archDef.speedMult)),
      }
    : baseDerived;

  const evMods = params.eventMods;
  const evEvaPct = evMods?.evaPct ?? 0;
  const evSpeedPct = evMods?.speedPct ?? 0;
  const evShieldRegenPct = evMods?.shieldRegenPct ?? 0;
  const evSpStartPct = evMods?.spStartPct ?? 0;
  const evHealPct = evMods?.healPct ?? 0;
  const hasUnitEventMods = Boolean(
    evMods &&
      (evMods.hpPct !== 0 ||
        evMods.shieldPct !== 0 ||
        evMods.defPct !== 0 ||
        evMods.spRegenPct !== 0 ||
        evMods.critRatePct !== 0 ||
        (evMods.critAddPct ?? 0) !== 0 ||
        evEvaPct !== 0 ||
        evSpeedPct !== 0 ||
        evShieldRegenPct !== 0 ||
        evSpStartPct !== 0 ||
        evHealPct !== 0)
  );
  const derived = hasUnitEventMods && evMods
    ? {
        ...preEventDerived,
        maxHp:
          evMods.hpPct !== 0
            ? Math.max(1, Math.round(preEventDerived.maxHp * (1 + evMods.hpPct / 100)))
            : preEventDerived.maxHp,
        maxShield:
          evMods.shieldPct !== 0
            ? Math.max(
                0,
                Math.round(preEventDerived.maxShield * (1 + evMods.shieldPct / 100))
              )
            : preEventDerived.maxShield,
        maxSp:
          evSpStartPct !== 0
            ? Math.max(1, Math.round(preEventDerived.maxSp * (1 + evSpStartPct / 100)))
            : preEventDerived.maxSp,
        speed:
          evSpeedPct !== 0
            ? Math.max(1, Math.round(preEventDerived.speed * (1 + evSpeedPct / 100)))
            : preEventDerived.speed,
        defenseRating:
          evMods.defPct !== 0
            ? Math.max(
                0,
                Math.round(
                  preEventDerived.defenseRating * (1 + evMods.defPct / 100)
                )
              )
            : preEventDerived.defenseRating,
        dodgeChance:
          evEvaPct !== 0
            ? Math.max(0, Number((preEventDerived.dodgeChance + evEvaPct).toFixed(2)))
            : preEventDerived.dodgeChance,
        spRegenPerTurn:
          evMods.spRegenPct !== 0
            ? Math.max(
                0,
                Math.round(
                  preEventDerived.spRegenPerTurn * (1 + evMods.spRegenPct / 100)
                )
              )
            : preEventDerived.spRegenPerTurn,
        critChance:
          evMods.critRatePct !== 0 || (evMods.critAddPct ?? 0) !== 0
            ? Math.max(
                0,
                Math.round(
                  (preEventDerived.critChance * (1 + evMods.critRatePct / 100) +
                    (evMods.critAddPct ?? 0)) *
                    10
                ) / 10
              )
            : preEventDerived.critChance,
        shieldRegenPctAdd:
          evShieldRegenPct !== 0
            ? (preEventDerived.shieldRegenPctAdd ?? 0) + evShieldRegenPct
            : preEventDerived.shieldRegenPctAdd,
        healPowerPct:
          evHealPct !== 0
            ? (preEventDerived.healPowerPct ?? 0) + evHealPct
            : preEventDerived.healPowerPct,
      }
    : preEventDerived;

  const activeSkillCap = params.isPlayer
    ? MAX_ACTIVE_SKILL_BAR
    : getUnlockedActiveSlots(params.level, params.adminConfig?.activeSlots);
  const equippedSkillIds = (params.equippedSkillIds ?? npcFallback.equippedSkillIds)
    .filter((id) => {
      const sk = getSkillById(id, params.adminConfig);
      return sk && sk.category !== 'passive' && isSkillAllowedForClass(sk, params.classId);
    })
    .slice(0, activeSkillCap);

  return {
    id: params.id,
    name: params.name,
    callsign: params.callsign,
    side: params.side,
    row: params.row,
    formationCol: params.formationCol,
    hasLongRangeWeapon: Boolean(
      params.hasLongRangeWeapon ||
        params.specialTraits?.longRange ||
        params.archetype === 'sniper'
    ),
    accuracyPct: Math.min(
      BALANCE_CONFIG.maxAccuracyPct,
      Math.max(0, params.accuracyPct ?? 0)
    ),
    detectsStealth: Boolean(params.detectsStealth),
    isPlayer: params.isPlayer,
    classId: params.classId,
    archetype: params.archetype,
    isBoss: Boolean(params.isBoss),
    isStructure: Boolean(params.isStructure),
    level: params.level,
    skillLevel: Math.min(skillCap, Math.max(1, params.skillLevel ?? 1)),
    skillLevels: effectiveSkillLevels,
    equippedSkillIds,
    skillCooldowns: {},
    usedOnceSkills: [],
    stats,
    derived,
    hp:
      evMods && evMods.startHpPct && evMods.startHpPct !== 0
        ? Math.max(1, Math.round(derived.maxHp * (1 + evMods.startHpPct / 100)))
        : derived.maxHp,
    shield: derived.maxShield,
    ...(evMods && evMods.stealthEvaPct && evMods.stealthEvaPct !== 0
      ? { eventStealthEvaPct: evMods.stealthEvaPct }
      : {}),
    sp: derived.maxSp,
    isDefending: false,
    alive: true,
    statuses: createInitialBossStunStatuses(
      {
        isBoss: Boolean(params.isBoss),
        archetype: params.archetype,
        id: params.id,
      },
      params.adminConfig
    ),
    ...(evMods && evMods.damagePct !== 0 ? { eventDamagePct: evMods.damagePct } : {}),
    ...(evMods && evMods.damageVsPiratePct && evMods.damageVsPiratePct !== 0
      ? { eventDamageVsPiratePct: evMods.damageVsPiratePct }
      : {}),
    ...(evMods && evMods.accDeltaPct && evMods.accDeltaPct !== 0
      ? { baseAccDeltaPct: evMods.accDeltaPct }
      : {}),
    ...(evMods && evMods.dmgVsStealthFastPct && evMods.dmgVsStealthFastPct !== 0
      ? { baseDmgVsStealthFastPct: evMods.dmgVsStealthFastPct }
      : {}),
    ...(params.isPirate ? { isPirate: true } : {}),
    animState: 'idle',
  };
}
