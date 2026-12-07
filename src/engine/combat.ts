import {
  BALANCE_CONFIG,
  COMBAT_FORMULAS,
  computeLidarDetectCount,
  DEFAULT_FLUX_TRANSFER_CONFIG,
  DEFAULT_SKILL_MAX_LEVEL,
  getEffectiveSkillMaxLevel,
  getFluxMinPerAlly,
  getFluxPlannedAmountEach,
  getFluxTransferRule,
  getUnlockedActiveSlots,
  getUnlockedPassiveSlots,
  getMaxLevel,
  sanitizeBattleRewardsConfig,
  sanitizeFluxTransferConfig,
} from '../data/balance';
import {
  getEffectiveBattleCeiling,
  pickEnemyArchetypesForSize,
  pickNpcFillClasses,
  rollBattleSize,
  rollReinforcements,
  sanitizeReinforcementsConfig,
  sanitizeRewardSoftCapUnits,
  scaleFormationConfigForSideSize,
} from './battleSize';
import {
  getActiveEvents,
  getActiveModifiers,
  getBattleUnitEventModifiers,
  isBattleRelevantModifier,
  serializeEventModifiersForLog,
  type BattleUnitEventModifiers,
} from './events';
import { applyEnemyCountBonus, applyEnemyGearBonus } from './threat';
import { getSecurityBand } from './baseLife';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { rollChiVienForBattle } from './chiVien';
import { EMPTY_STAT_BLOCK, MECH_CLASSES, MECH_CLASS_LIST } from '../data/classes';
import { DEFAULT_FORMATION_CONFIG, FORMATION_ROWS } from '../data/formationConfig';
import { getMapNodeById, getSectorById } from '../data/maps';
import {
  ALLY_PILOT_POOL,
  ENEMY_ARCHETYPE_DEFS,
  ENEMY_PREFIXES,
} from '../data/pilots';
import {
  CLASS_STARTER_SKILLS,
  getEffectiveSkillCooldown,
  getScaledSkillStats,
  getSkillById,
  SKILLS_LIST,
} from '../data/skills';
import { SUPPLY_TEMPLATES } from '../data/consumables';
import {
  displayUnitName,
  getCasterHealPowerMult,
  getCasterShieldPowerMult,
  getStatusKey,
  getStatusStatModifier,
  getTargetHealReceivedMult,
  processRegistryTickEffects,
  tickStatusDurations,
} from './statusEngine';

export { displayUnitName };
import {
  buildEnrageActivationLogs,
  computeCritWithOverflow,
  getEnrageState,
} from './enrage';
import {
  hasSpecTeamBuffActive,
  isControlOrDebuffSpecSkill,
  isTeamBuffSpecSkill,
  resolveSkillSpecs,
} from './skillSpecs';
import type {
  ActionType,
  ActiveBuffEntry,
  ActiveStatusEffect,
  AdminConfig,
  BattleChiVienEntry,
  BattleEvent,
  BattleRewardsConfig,
  BattleKind,
  BattleLifeInfo,
  BattleRoundSnapshot,
  BattleSize,
  BattleState,
  BuffCardKind,
  CombatFxEvent,
  CombatFxKind,
  CombatLogEntry,
  CombatRow,
  CombatSide,
  CombatUnit,
  EnemyArchetype,
  FloatingPopup,
  FluxTransferConfig,
  FluxTransferLevelRule,
  FormationConfig,
  ItemSpecialTraits,
  MechClassId,
  PilotAccount,
  SkillDefinition,
  SpEconomyConfig,
  StatBlock,
  StatusEffectType,
  TeamColorRole,
  TurnQueueEntry,
  TurnQueueView,
  UnitAnimState,
} from '../types/game';
import { sumGearEquipmentStats, sumGearSpecialTraits } from './equipment';
import {
  assignFormationColumns,
  autoPlaceFormation,
  enforceFormationCapacities,
  getRowCounts,
  getRowModifier,
  pickRowForClass,
  sanitizeFormationConfig,
} from './formation';
import { getBattleOptions, pickDefaultBattle } from './frontline';
import {
  applyPilotBuffsToPassives,
  canUnitUseSkill,
  type GearPassiveBonuses,
  getEffectiveSpCost,
  getGearPassiveBonuses,
  isSkillAllowedForClass,
  MAX_ACTIVE_SKILL_BAR,
} from './skills';
import {
  calculateDerivedStats,
  calculateEffectiveStats,
  generateNpcAllocations,
} from './stats';
import {
  clampEnemyLevel,
  rollEnemyLevelOffset,
} from './enemyLevel';
import { isPirateIncidentId } from './pirates';
import {
  clampShieldDamageMult,
  computeShieldRegen,
  getUnitHitsSinceOwnTurn,
  sanitizeShieldCrackedMult,
  sanitizeShieldCrackedTurns,
  sanitizeShieldRegenConfig,
} from './shieldRegen';
import {
  evaluateTurnPhaseAfterAction,
  sanitizeTurnPhaseConfig,
} from './turnPhase';
import {
  NPC_BUFF_CARD_KINDS,
  rollNpcBuffCards,
} from './buffCards';
import {
  createInitialBattleVoiceState,
  deriveBattleVoiceSeed,
  emitStartTauntVoice,
  sanitizeVoiceConfig,
} from './voice';
import {
  addOrRefreshStatus,
  applyPrestageBuffs,
  DEBUFF_TYPES,
  sanitizePrestageConfig,
} from './prestage';
import { LIDAR_SKILL_ID, pickLidarCast } from './lidarAuto';
import { generateNpcSupplies } from './npcSupply';

export { DEBUFF_TYPES, pickLidarCast };

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

function randomItem<T>(arr: T[], rng: () => number = Math.random): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randomVariance(rng: () => number = Math.random): number {
  const { damageVarianceMin, damageVarianceMax } = COMBAT_FORMULAS;
  return damageVarianceMin + rng() * (damageVarianceMax - damageVarianceMin);
}

function getSlotIndex(units: CombatUnit[], unitId: string): number {
  const target = units.find((u) => u.id === unitId);
  if (!target) return 0;
  const sameSide = units.filter((u) => u.side === target.side);
  const idx = sameSide.findIndex((u) => u.id === unitId);
  return Math.max(0, idx);
}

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

export function getEffectiveUnitSpeed(unit: CombatUnit): number {
  let speed = unit.derived.speed;
  const spdUp = getStatus(unit, 'spd_up');
  if (spdUp) {
    speed *= 1 + (spdUp.magnitude ?? 0.5);
  }
  if (hasStatus(unit, 'slow')) {
    speed *= 1 - BALANCE_CONFIG.slowSpeedPenalty;
  }
  const regMod = getStatusStatModifier(unit, 'speed');
  if (regMod.pct !== 0 || regMod.flat !== 0) {
    speed = speed * Math.max(0.1, 1 + regMod.pct) + regMod.flat;
  }
  return Math.max(1, Math.round(speed));
}

export function getEffectiveUnitDefense(
  unit: CombatUnit,
  formationConfig: FormationConfig = DEFAULT_FORMATION_CONFIG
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
  if (
    (unit.derived.lastStandDefPct ?? 0) > 0 &&
    unit.derived.maxHp > 0 &&
    unit.hp / unit.derived.maxHp < 0.3
  ) {
    def *= 1 + (unit.derived.lastStandDefPct ?? 0) / 100;
  }
  return Math.max(0, Math.round(def));
}

export function getEffectiveUnitDodge(unit: CombatUnit): number {
  // Siege Mode locks EVA to 0!
  if (hasStatus(unit, 'siege_mode')) return 0;
  let baseRaw = unit.derived.dodgeChance;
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

function getEffectiveAttackDamageMult(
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

function removeStatus(
  statuses: ActiveStatusEffect[],
  typeOrKey: StatusEffectType | string
): ActiveStatusEffect[] {
  return statuses.filter(
    (s) => getStatusKey(s) !== typeOrKey && s.type !== typeOrKey
  );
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
  const hasUnitEventMods = Boolean(
    evMods &&
      (evMods.hpPct !== 0 ||
        evMods.shieldPct !== 0 ||
        evMods.defPct !== 0 ||
        evMods.spRegenPct !== 0 ||
        evMods.critRatePct !== 0)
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
        defenseRating:
          evMods.defPct !== 0
            ? Math.max(
                0,
                Math.round(
                  preEventDerived.defenseRating * (1 + evMods.defPct / 100)
                )
              )
            : preEventDerived.defenseRating,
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
          evMods.critRatePct !== 0
            ? Math.max(
                0,
                Math.round(
                  preEventDerived.critChance * (1 + evMods.critRatePct / 100) * 10
                ) / 10
              )
            : preEventDerived.critChance,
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
    hp: derived.maxHp,
    shield: derived.maxShield,
    sp: derived.maxSp,
    isDefending: false,
    alive: true,
    statuses: [],
    ...(evMods && evMods.damagePct !== 0 ? { eventDamagePct: evMods.damagePct } : {}),
    animState: 'idle',
  };
}

export function getTeamColorRole(unit: CombatUnit): TeamColorRole {
  if (unit.isPlayer) return 'me';
  if (unit.side === 'ally') return 'ally';
  if (unit.isBoss) return 'boss';
  return 'enemy';
}

function compareUnitTurnPriority(a: CombatUnit, b: CombatUnit): number {
  const spdDiff = getEffectiveUnitSpeed(b) - getEffectiveUnitSpeed(a);
  if (spdDiff !== 0) return spdDiff;
  if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
  if (a.side !== b.side) return a.side === 'ally' ? -1 : 1;
  const baseSpdDiff = b.derived.speed - a.derived.speed;
  if (baseSpdDiff !== 0) return baseSpdDiff;
  return a.id.localeCompare(b.id);
}

export function sortTurnOrder(units: CombatUnit[]): string[] {
  return units
    .filter((u) => u.alive)
    .sort(compareUnitTurnPriority)
    .map((u) => u.id);
}

export function createRoundHpSnapshot(
  round: number,
  units: CombatUnit[]
): BattleRoundSnapshot {
  let allyHp = 0;
  let allyMaxHp = 0;
  let enemyHp = 0;
  let enemyMaxHp = 0;
  for (const u of units) {
    if (u.side === 'ally') {
      allyMaxHp += u.derived.maxHp;
      if (u.alive) allyHp += u.hp;
    } else {
      enemyMaxHp += u.derived.maxHp;
      if (u.alive) enemyHp += u.hp;
    }
  }
  return {
    round,
    allyHp,
    allyMaxHp,
    allyHpPct: allyMaxHp > 0 ? Math.round((allyHp / allyMaxHp) * 1000) / 10 : 0,
    enemyHp,
    enemyMaxHp,
    enemyHpPct:
      enemyMaxHp > 0 ? Math.round((enemyHp / enemyMaxHp) * 1000) / 10 : 0,
  };
}

/**
 * Re-sorts ONLY the units that have NOT YET ACTED in the current round
 * (indices > activeTurnIndex) by current effective Speed descending,
 * and cleanly inserts any newly summoned/revived alive units into the upcoming queue.
 */
export function reconcileRemainingTurnOrder(
  turnOrder: string[],
  activeTurnIndex: number,
  units: CombatUnit[]
): string[] {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const actedAndCurrent = turnOrder.slice(0, activeTurnIndex + 1);
  const existingIds = new Set(turnOrder);
  const remaining = turnOrder
    .slice(activeTurnIndex + 1)
    .filter((id) => Boolean(unitMap.get(id)?.alive));

  // Include newly summoned alive units that are not yet in turnOrder
  for (const u of units) {
    if (u.alive && !existingIds.has(u.id)) {
      remaining.push(u.id);
    }
  }

  const sortedRemaining = [...remaining].sort((idA, idB) => {
    const a = unitMap.get(idA);
    const b = unitMap.get(idB);
    if (!a && !b) return idA.localeCompare(idB);
    if (!a) return 1;
    if (!b) return -1;
    return compareUnitTurnPriority(a, b);
  });

  return [...actedAndCurrent, ...sortedRemaining];
}

function toTurnQueueEntry(
  unit: CombatUnit,
  phase: TurnQueueEntry['phase']
): TurnQueueEntry {
  return {
    unitId: unit.id,
    name: unit.name,
    level: unit.level,
    classId: unit.classId,
    side: unit.side,
    isPlayer: unit.isPlayer,
    isBoss: Boolean(unit.isBoss),
    teamRole: getTeamColorRole(unit),
    effectiveSpeed: getEffectiveUnitSpeed(unit),
    baseSpeed: unit.derived.speed,
    isSlowed: hasStatus(unit, 'slow'),
    isSpeedBoosted: hasStatus(unit, 'spd_up'),
    phase,
  };
}

/**
 * Pure conveyor turn-queue builder: returns { round, current, next }.
 * - current: living units that have NOT yet acted this round, sorted by live effective
 *   Speed DESC (deterministic tie-breakers), with the ACTING unit strictly FIRST (index 0).
 *   Units that already acted this round are excluded from current.
 * - next: ALL living units sorted by live effective Speed DESC (Round N+1 preview),
 *   including units that already acted this round in their sorted Speed slot.
 * - Dead units are excluded from both lists; newly summoned/revived alive units not yet
 *   in turnOrder are inserted into current (after acting unit) and next in Speed DESC order.
 */
export function buildTurnQueue(battle: BattleState): TurnQueueView {
  const unitMap = new Map(battle.units.map((u) => [u.id, u]));
  let actingUnit: CombatUnit | null = null;
  const upcomingUnits: CombatUnit[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < battle.turnOrder.length; i++) {
    const id = battle.turnOrder[i];
    seenIds.add(id);
    const u = unitMap.get(id);
    if (!u || !u.alive) continue;
    // Units with index < activeTurnIndex have already acted -> NOT in current
    if (i < battle.activeTurnIndex) continue;
    if (i === battle.activeTurnIndex) {
      actingUnit = u;
    } else {
      upcomingUnits.push(u);
    }
  }

  // Insert newly summoned/revived alive units not yet present in turnOrder
  for (const u of battle.units) {
    if (u.alive && !seenIds.has(u.id)) {
      upcomingUnits.push(u);
    }
  }

  // Remaining un-acted units sorted strictly by live effective Speed DESC
  const sortedUpcomingUnits = [...upcomingUnits].sort(compareUnitTurnPriority);

  // If the unit at activeTurnIndex died mid-turn, promote the next fastest un-acted living unit
  if (!actingUnit && sortedUpcomingUnits.length > 0) {
    actingUnit = sortedUpcomingUnits.shift()!;
  }

  const current: TurnQueueEntry[] = [];
  if (actingUnit) {
    current.push(toTurnQueueEntry(actingUnit, 'current'));
  }
  for (const u of sortedUpcomingUnits) {
    current.push(toTurnQueueEntry(u, 'upcoming'));
  }

  // Next round: ALL living units sorted strictly by live effective Speed DESC
  const next: TurnQueueEntry[] = battle.units
    .filter((u) => u.alive)
    .sort(compareUnitTurnPriority)
    .map((u) => toTurnQueueEntry(u, 'next_round'));

  return {
    round: battle.round,
    current,
    next,
  };
}

export const ARCHETYPE_ROSTER_BY_SIZE: Record<number, EnemyArchetype[]> = {
  4: ['gunship', 'drone', 'sniper', 'repair_ship'],
  6: ['gunship', 'drone', 'gunship', 'sniper', 'repair_ship', 'sniper'],
  8: [
    'gunship',
    'drone',
    'gunship',
    'drone',
    'sniper',
    'repair_ship',
    'sniper',
    'repair_ship',
  ],
};

export function getEnemyArchetypeRoster(
  size: number,
  sectorId?: string
): EnemyArchetype[] {
  const safeSize = Math.max(1, Math.floor(size));
  if (ARCHETYPE_ROSTER_BY_SIZE[safeSize]) {
    return ARCHETYPE_ROSTER_BY_SIZE[safeSize];
  }
  const sector = sectorId ? getSectorById(sectorId) : undefined;
  return pickEnemyArchetypesForSize(safeSize, sector?.hostileGarrison);
}

export function createInitialBattleState(
  pilot: PilotAccount,
  sectorId: string,
  rng: () => number = Math.random,
  squadSizeOverride?: BattleSize | null,
  adminConfig?: Partial<AdminConfig>,
  battleKind?: BattleKind,
  sourceId: string | null = null,
  rewardMult?: number,
  nowMs?: number
): BattleState {
  const battleNowMs = nowMs ?? Date.now();
  const resolvedKind: BattleKind =
    battleKind ??
    pickDefaultBattle(getBattleOptions(pilot, sectorId, adminConfig)) ??
    'assault';
  const sector = getSectorById(sectorId);
  const battleWorldDay =
    typeof pilot.worldClock?.worldDay === 'number' &&
    Number.isFinite(pilot.worldClock.worldDay)
      ? pilot.worldClock.worldDay
      : undefined;
  const eventCtx = {
    pilot,
    adminConfig,
    battleKind: resolvedKind,
    sectorId: sector.id,
    nowMs: battleNowMs,
    ...(battleWorldDay !== undefined ? { worldDay: battleWorldDay } : {}),
  };
  const activeEvents = getActiveEvents(eventCtx, battleNowMs);
  const allyEventMods =
    activeEvents.length > 0
      ? getBattleUnitEventModifiers('player', { ...eventCtx, events: activeEvents })
      : undefined;
  const enemyEventMods =
    activeEvents.length > 0
      ? getBattleUnitEventModifiers('enemy', { ...eventCtx, events: activeEvents })
      : undefined;
  const formationConfig = sanitizeFormationConfig(
    (adminConfig?.formation ?? adminConfig) as Record<string, unknown> | undefined
  );
  const battleCeiling = getEffectiveBattleCeiling(adminConfig);
  const explicitOverride =
    squadSizeOverride !== undefined && squadSizeOverride !== null
      ? squadSizeOverride
      : adminConfig?.battleSizeOverride ?? null;
  const rolledSize =
    explicitOverride !== null
      ? (() => {
          const clamped = Math.max(
            1,
            Math.min(battleCeiling, Math.floor(explicitOverride))
          );
          return { allies: clamped, enemies: clamped };
        })()
      : rollBattleSize(
          {
            squadSize: sector.squadSize ?? 4,
            sizeRange:
              adminConfig?.sectorSizeRanges?.[sector.id] ?? sector.sizeRange,
          },
          battleCeiling,
          rng
        );
  const matchedSector = sectorId ? getMapNodeById(sectorId) : undefined;
  let allySize: BattleSize = rolledSize.allies;
  let enemySize: BattleSize = rolledSize.enemies;
  let reinforcementCount = 0;
  let reinforcementSide: 'ally' | 'enemy' | null = null;
  if (
    explicitOverride === null &&
    matchedSector &&
    (resolvedKind === 'assault' || resolvedKind === 'defend')
  ) {
    const reinforcementsCfg = sanitizeReinforcementsConfig(
      adminConfig?.reinforcements
    );
    const rawReinf = rollReinforcements(
      rng,
      matchedSector.baseType,
      reinforcementsCfg
    );
    if (rawReinf > 0) {
      if (resolvedKind === 'assault') {
        const boosted = Math.min(battleCeiling, enemySize + rawReinf);
        reinforcementCount = Math.max(0, boosted - enemySize);
        if (reinforcementCount > 0) {
          enemySize = boosted;
          reinforcementSide = 'enemy';
        }
      } else {
        const boosted = Math.min(battleCeiling, allySize + rawReinf);
        reinforcementCount = Math.max(0, boosted - allySize);
        if (reinforcementCount > 0) {
          allySize = boosted;
          reinforcementSide = 'ally';
        }
      }
    }
  }
  const enemySizeBeforeThreat = enemySize;
  if (explicitOverride === null) {
    const enemyCountPct = getActiveModifiers(
      'enemyCount',
      'enemy',
      eventCtx
    ).percent;
    const minPlusOne = adminConfig?.threat?.alert?.minPlusOneShip ?? true;
    enemySize = applyEnemyCountBonus(
      enemySize,
      enemyCountPct,
      battleCeiling,
      minPlusOne
    );
  }

  // LIFE-4 ITEM 1: Security band battle modifiers (after REINF & THREAT, skipped on Admin override, zero rng calls)
  const baseLifeCfg = adminConfig?.baseLife
    ? sanitizeBaseLifeConfig(adminConfig.baseLife)
    : null;
  const sectorBaseRuntimeForLife = pilot.baseStates?.[sector.id];
  const sectorLifeForBattle = sectorBaseRuntimeForLife?.life;
  let bandEnemyGearPlus = 0;
  if (
    explicitOverride === null &&
    baseLifeCfg?.switches.life &&
    baseLifeCfg.switches.security &&
    sectorLifeForBattle
  ) {
    const bandRes = getSecurityBand(sectorLifeForBattle.score, baseLifeCfg);
    const sectorLifeMods = getBaseModifiers(
      {
        baseType: sector.baseType,
        tier: sectorLifeForBattle.tier,
        traits: sectorLifeForBattle.traits,
        buildings: sectorLifeForBattle.buildings
          .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
        pop: sectorLifeForBattle.pop,
        effects: sectorLifeForBattle.effectRows,
      },
      baseLifeCfg
    );
    allySize = Math.max(
      1,
      Math.min(battleCeiling, allySize + bandRes.band.allyShips)
    ) as BattleSize;
    const bandEnemyShipPct =
      bandRes.band.enemyShipPct + sectorLifeMods.enemyShipPct;
    if (bandEnemyShipPct !== 0) {
      enemySize = applyEnemyCountBonus(
        enemySize,
        bandEnemyShipPct,
        battleCeiling,
        true
      ) as BattleSize;
    }
    bandEnemyGearPlus = bandRes.band.enemyGear;
  }

  const squadSize: BattleSize = allySize;
  const allyFormationConfig = scaleFormationConfigForSideSize(
    formationConfig,
    allySize
  );
  const enemyFormationConfig = scaleFormationConfigForSideSize(
    formationConfig,
    enemySize
  );
  const activeGear = pilot.gears[pilot.activeGearId];
  const classIds = MECH_CLASS_LIST.map((c) => c.id);

  // 1. Player's Deployed Gear (per-Gear level, stats, equipment, passives, and 6-slot skill bar)
  const playerEquipBonuses = sumGearEquipmentStats(
    activeGear,
    pilot.inventory,
    adminConfig,
    pilot.warehouse
  );
  const playerTraits = sumGearSpecialTraits(
    activeGear,
    pilot.inventory,
    adminConfig,
    pilot.warehouse
  );
  const playerPassives = applyPilotBuffsToPassives(
    getGearPassiveBonuses(activeGear, adminConfig),
    pilot.activeBuffs,
    adminConfig
  );

  const savedFormation = Array.isArray(pilot.squadFormation)
    ? pilot.squadFormation
    : [];
  const savedPlayerSlot = savedFormation.find((u) => u.isPlayer);

  const playerUnit = buildCombatUnit({
    id: 'ally_player',
    name: pilot.name.trim() || 'Vance',
    callsign: savedPlayerSlot?.callsign ?? 'Lead-1',
    side: 'ally',
    row: savedPlayerSlot?.row ?? 'front',
    formationCol: 0,
    hasLongRangeWeapon: Boolean(playerTraits.longRange),
    accuracyPct: Math.min(
      BALANCE_CONFIG.maxAccuracyPct,
      Math.max(0, playerTraits.accuracyPct ?? 0)
    ),
    detectsStealth: Boolean(playerTraits.detectStealth),
    isPlayer: true,
    classId: activeGear.classId,
    level: activeGear.level,
    skillLevel: 1,
    skillLevels: { ...activeGear.skillLevels },
    equippedSkillIds: [...activeGear.equippedSkillBar],
    allocatedPoints: activeGear.allocatedPoints,
    equipmentBonuses: playerEquipBonuses,
    specialTraits: playerTraits,
    passives: playerPassives,
    adminConfig,
    eventMods: allyEventMods,
  });

  // 2. AI Ally Wingmen (matching effectiveSquadCount - 1)
  const usedNames = new Set<string>([playerUnit.name]);
  const usedCallsigns = new Set<string>([playerUnit.callsign]);
  const savedWingmen = savedFormation.filter((u) => !u.isPlayer);
  const rawAllyUnits: CombatUnit[] = [playerUnit];
  const npcBuffLogs: CombatLogEntry[] = [];
  const pushNpcBuffLog = (
    unit: CombatUnit,
    buffs: Partial<Record<BuffCardKind, ActiveBuffEntry>>
  ) => {
    const parts: string[] = [];
    for (const kind of NPC_BUFF_CARD_KINDS) {
      const entry = buffs[kind];
      if (entry && entry.battles > 0 && entry.tier > 0) {
        parts.push(`${kind}:${entry.tier}`);
      }
    }
    if (parts.length === 0) return;
    const actorLogName = displayUnitName(unit, 'ally');
    npcBuffLogs.push({
      id: nextId('log'),
      round: 1,
      actorName: actorLogName,
      actorSide: unit.side,
      actorIsPlayer: false,
      actorIsBoss: unit.isBoss,
      tag: 'SYSTEM',
      templateKey: 'log.npcBuffCards',
      params: {
        actor: actorLogName,
        cards: parts.join(','),
      },
    });
  };

  const savedTakeCount = Math.min(savedWingmen.length, Math.max(0, allySize - 1));
  const extraNpcCount = Math.max(0, allySize - 1 - savedTakeCount);
  const extraNpcClasses =
    extraNpcCount > 0
      ? pickNpcFillClasses(
          extraNpcCount,
          savedWingmen.slice(0, savedTakeCount).map((u) => u.classId),
          allySize,
          activeGear.classId
        )
      : [];
  const maxLvCap = getMaxLevel();

  for (let i = 0; i < allySize - 1; i++) {
    const savedSlot = i < savedTakeCount ? savedWingmen[i] : undefined;
    const remainingNames = ALLY_PILOT_POOL.firstNames.filter(
      (n) => !usedNames.has(n)
    );
    const pilotName =
      savedSlot?.name && !usedNames.has(savedSlot.name)
        ? savedSlot.name
        : remainingNames.length > 0
        ? randomItem(remainingNames, rng)
        : `Wingman-${i + 1}`;
    usedNames.add(pilotName);

    const remainingCallsigns = ALLY_PILOT_POOL.callsigns.filter(
      (c) => !usedCallsigns.has(c)
    );
    const callsign =
      savedSlot?.callsign && !usedCallsigns.has(savedSlot.callsign)
        ? savedSlot.callsign
        : remainingCallsigns.length > 0
        ? randomItem(remainingCallsigns, rng)
        : `Wing-${i + 1}`;
    usedCallsigns.add(callsign);

    const allyClass: MechClassId = savedSlot
      ? savedSlot.classId
      : extraNpcClasses[i - savedTakeCount] ?? randomItem(classIds, rng);
    const levelJitter = savedSlot
      ? Math.floor(rng() * 3) - 1
      : Math.floor(rng() * 5) - 2;
    const allyLevel = Math.min(
      maxLvCap,
      Math.max(1, activeGear.level + levelJitter)
    );
    const allyNpcBuffs = rollNpcBuffCards(
      rng,
      'ally',
      allyLevel,
      false,
      false,
      adminConfig
    );
    const defaultRowForClass: CombatRow =
      allyClass === 'siege'
        ? 'front'
        : allyClass === 'support'
        ? 'back'
        : 'middle';
    const allyUnit = buildCombatUnit({
      id: savedSlot?.id ?? `ally_npc_${i + 1}`,
      name: pilotName,
      callsign,
      side: 'ally',
      row: savedSlot?.row ?? defaultRowForClass,
      formationCol: 0,
      isPlayer: false,
      classId: allyClass,
      level: allyLevel,
      allocatedPoints: generateNpcAllocations(allyClass, allyLevel, rng),
      npcBuffs: allyNpcBuffs,
      adminConfig,
      eventMods: allyEventMods,
    });
    pushNpcBuffLog(allyUnit, allyNpcBuffs);
    rawAllyUnits.push(allyUnit);
  }

  // Place player squadron into the 3 rows:
  // - If user customized their formation in Garage, keep their row choices while enforcing capacities.
  // - Otherwise, run class-based auto-placement (Siege->front, Striker/Interceptor->middle, Support->back).
  let allyUnits: CombatUnit[] =
    pilot.formationCustomized && savedFormation.length > 0
      ? enforceFormationCapacities(rawAllyUnits, allyFormationConfig)
      : autoPlaceFormation(rawAllyUnits, allyFormationConfig);

  // Optional Pilot-for-Hire: joins as an EXTRA veteran wingman placed into an open row by class preference!
  if (pilot.hiredWingman) {
    const hiredLv = Math.max(1, activeGear.level + pilot.hiredWingman.bonusLevel);
    const allyRowCounts = getRowCounts(allyUnits);
    const mercRow = pickRowForClass(
      pilot.hiredWingman.classId,
      allyRowCounts,
      allyFormationConfig
    );
    const mercBuffs = rollNpcBuffCards(
      rng,
      'ally',
      hiredLv,
      false,
      false,
      adminConfig
    );
    const mercUnit = buildCombatUnit({
      id: 'ally_hired_merc',
      name: pilot.hiredWingman.callsign,
      callsign: 'MERC',
      side: 'ally',
      row: mercRow,
      formationCol: 0,
      isPlayer: false,
      classId: pilot.hiredWingman.classId,
      level: hiredLv,
      allocatedPoints: generateNpcAllocations(
        pilot.hiredWingman.classId,
        hiredLv,
        rng
      ),
      npcBuffs: mercBuffs,
      adminConfig,
      eventMods: allyEventMods,
    });
    pushNpcBuffLog(mercUnit, mercBuffs);
    allyUnits = assignFormationColumns([
      ...allyUnits,
      mercUnit,
    ]);
  }

  // Optional Engineer Field Overcharge: +25% starting Shield on Allied wing for this battle
  if (pilot.engineerShieldBoost) {
    for (let i = 0; i < allyUnits.length; i++) {
      const u = allyUnits[i];
      const boostedMax = Math.round(u.derived.maxShield * 1.25);
      allyUnits[i] = {
        ...u,
        derived: { ...u.derived, maxShield: boostedMax },
        shield: boostedMax,
      };
    }
  }

  // 3. Hostile Squadron (3-row auto-placement with small random variation)
  const roster =
    ARCHETYPE_ROSTER_BY_SIZE[enemySize] ??
    pickEnemyArchetypesForSize(enemySize, sector.hostileGarrison);
  const rawEnemyUnits: CombatUnit[] = [];
  const hasLevelOverride =
    adminConfig?.battleLevelOffsetOverride !== undefined &&
    adminConfig?.battleLevelOffsetOverride !== null;
  const normalLevelKind =
    resolvedKind === 'event' && isPirateIncidentId(sourceId)
      ? 'pirate'
      : resolvedKind;
  const normalRolledOffset = hasLevelOverride
    ? adminConfig!.battleLevelOffsetOverride!
    : rollEnemyLevelOffset(normalLevelKind, adminConfig?.enemyLevel, rng);
  let bossRolledOffset: number | null = null;
  const enemyGearPlus =
    getActiveModifiers('enemyGear', 'enemy', eventCtx).percent +
    bandEnemyGearPlus;

  for (let i = 0; i < enemySize; i++) {
    const archetype = roster[i % roster.length];
    const archDef = ENEMY_ARCHETYPE_DEFS[archetype];
    const isBoss = (sector.hasBoss || Boolean(adminConfig?.forceBoss)) && i === 0;
    const isStructure =
      isBoss || (enemySize >= 6 && archetype === 'gunship' && i === 2);
    const prefix = randomItem(ENEMY_PREFIXES, rng);
    const baseName = isBoss
      ? randomItem(archDef.bossNames, rng)
      : isStructure
      ? 'Defense Turret'
      : randomItem(archDef.names, rng);
    let effectiveLevelOffset: number;
    if (hasLevelOverride) {
      effectiveLevelOffset = adminConfig!.battleLevelOffsetOverride!;
    } else if (isBoss) {
      if (bossRolledOffset === null) {
        bossRolledOffset = rollEnemyLevelOffset(
          'boss',
          adminConfig?.enemyLevel,
          rng
        );
      }
      effectiveLevelOffset = bossRolledOffset + sector.levelOffset;
    } else {
      effectiveLevelOffset = normalRolledOffset + sector.levelOffset;
    }
    const unitJitter = isBoss
      ? 0
      : i === 0
      ? 0
      : Math.floor(rng() * 2) - (effectiveLevelOffset === 0 ? 1 : 0);
    const rawEnemyLevel = activeGear.level + effectiveLevelOffset + unitJitter;
    const enemyLevel = hasLevelOverride
      ? Math.max(1, rawEnemyLevel)
      : clampEnemyLevel(rawEnemyLevel, adminConfig?.enemyLevel);

    const clampedEnemyLevel = applyEnemyGearBonus(
      Math.max(1, enemyLevel),
      enemyGearPlus
    );
    const enemyNpcBuffs = rollNpcBuffCards(
      rng,
      'enemy',
      clampedEnemyLevel,
      isBoss,
      isStructure,
      adminConfig
    );
    const enemyUnit = buildCombatUnit({
      id: `enemy_${i + 1}`,
      name: `${prefix} ${baseName}`,
      callsign: isBoss ? 'BOSS' : isStructure ? `Turret-${i + 1}` : `Hostile-${i + 1}`,
      side: 'enemy',
      row: 'front',
      formationCol: 0,
      hasLongRangeWeapon: archetype === 'sniper',
      isPlayer: false,
      classId: archDef.classId,
      archetype,
      isBoss,
      isStructure,
      level: clampedEnemyLevel,
      allocatedPoints: generateNpcAllocations(
        archDef.classId,
        clampedEnemyLevel,
        rng
      ),
      npcBuffs: enemyNpcBuffs,
      adminConfig,
      eventMods: enemyEventMods,
    });
    pushNpcBuffLog(enemyUnit, enemyNpcBuffs);
    rawEnemyUnits.push(enemyUnit);
  }

  const enemyUnits: CombatUnit[] = autoPlaceFormation(
    rawEnemyUnits,
    enemyFormationConfig,
    { rng, randomVariation: 0.25 }
  );

  // LIFE-4 ITEM 2: Garrison & chi viện extra tagged allies (appended AFTER all existing unit init rolls)
  let garrisonJoined = 0;
  let chiVienEntries: BattleChiVienEntry[] = [];
  if (
    baseLifeCfg?.switches.life &&
    (baseLifeCfg.switches.garrison || baseLifeCfg.switches.chiVien)
  ) {
    let remainingAllySlots = Math.max(0, battleCeiling - allyUnits.length);
    const extraSpawnSpecs: Array<{
      sourceId: string;
      level: number;
      isChiVien: boolean;
      idx: number;
    }> = [];

    if (
      baseLifeCfg.switches.garrison &&
      resolvedKind === 'defend' &&
      sectorBaseRuntimeForLife?.faction === 'allied' &&
      sectorLifeForBattle &&
      remainingAllySlots > 0
    ) {
      const readyTotal =
        Math.max(0, sectorLifeForBattle.garrison.ready) +
        Math.max(0, sectorLifeForBattle.support.ready);
      const joinCap = Math.max(
        0,
        Math.floor(baseLifeCfg.garrison.joinDefendMax)
      );
      garrisonJoined = Math.min(readyTotal, joinCap, remainingAllySlots);
      remainingAllySlots -= garrisonJoined;
      const defendMods = getBaseModifiers(
        {
          baseType: sector.baseType,
          tier: sectorLifeForBattle.tier,
          traits: sectorLifeForBattle.traits,
          buildings: sectorLifeForBattle.buildings
            .filter(
              (b) =>
                (b.doneDay === null || b.doneDay === undefined) && b.level > 0
            )
            .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
          pop: sectorLifeForBattle.pop,
          garrison: sectorLifeForBattle.garrison,
          support: sectorLifeForBattle.support,
          effects: sectorLifeForBattle.effectRows,
        },
        baseLifeCfg
      );
      const garrisonLv = Math.max(
        1,
        activeGear.level - 2 + defendMods.effectiveTier
      );
      for (let g = 0; g < garrisonJoined; g++) {
        extraSpawnSpecs.push({
          sourceId: sector.id,
          level: garrisonLv,
          isChiVien: false,
          idx: g,
        });
      }
    }

    if (
      baseLifeCfg.switches.chiVien &&
      matchedSector &&
      (resolvedKind === 'defend' || resolvedKind === 'assault')
    ) {
      const chiVienRoll = rollChiVienForBattle(
        pilot,
        sector.id,
        baseLifeCfg,
        rng
      );
      const arrivedCountById = new Map<string, number>();
      for (const sender of chiVienRoll.arrivedBySender) {
        const toAdd = Math.min(sender.count, remainingAllySlots);
        remainingAllySlots -= toAdd;
        arrivedCountById.set(sender.id, toAdd);
        const senderLv = Math.max(1, activeGear.level - 2 + sender.tier);
        for (let c = 0; c < toAdd; c++) {
          extraSpawnSpecs.push({
            sourceId: sender.id,
            level: senderLv,
            isChiVien: true,
            idx: c,
          });
        }
      }
      chiVienEntries = chiVienRoll.entries.map((e) => {
        if (!e.arrived) return e;
        const actual = arrivedCountById.get(e.id) ?? 0;
        return { id: e.id, n: actual, arrived: actual > 0 };
      });
    }

    if (extraSpawnSpecs.length > 0) {
      const expandedAllyFormationCfg = scaleFormationConfigForSideSize(
        formationConfig,
        allyUnits.length + extraSpawnSpecs.length
      );
      const addedAllies: CombatUnit[] = [];
      for (let k = 0; k < extraSpawnSpecs.length; k++) {
        const spec = extraSpawnSpecs[k];
        const unitClass = classIds[(allyUnits.length + k) % classIds.length];
        const allyRowCounts = getRowCounts([...allyUnits, ...addedAllies]);
        const unitRow = pickRowForClass(
          unitClass,
          allyRowCounts,
          expandedAllyFormationCfg
        );
        const unitBuffs = rollNpcBuffCards(
          rng,
          'ally',
          spec.level,
          false,
          false,
          adminConfig
        );
        const pilotName =
          ALLY_PILOT_POOL.firstNames[
            (allyUnits.length + k) % ALLY_PILOT_POOL.firstNames.length
          ] ?? `Garrison-${k + 1}`;
        const built = buildCombatUnit({
          id: spec.isChiVien
            ? `ally_chivien_${spec.sourceId}_${spec.idx + 1}`
            : `ally_garrison_${spec.idx + 1}`,
          name: pilotName,
          callsign: spec.isChiVien ? `CV-${spec.idx + 1}` : `GAR-${spec.idx + 1}`,
          side: 'ally',
          row: unitRow,
          formationCol: 0,
          isPlayer: false,
          classId: unitClass,
          level: spec.level,
          allocatedPoints: generateNpcAllocations(unitClass, spec.level, rng),
          npcBuffs: unitBuffs,
          adminConfig,
          eventMods: allyEventMods,
        });
        const taggedUnit: CombatUnit = pilot.engineerShieldBoost
          ? {
              ...built,
              garrisonFrom: spec.sourceId,
              derived: {
                ...built.derived,
                maxShield: Math.round(built.derived.maxShield * 1.25),
              },
              shield: Math.round(built.derived.maxShield * 1.25),
            }
          : {
              ...built,
              garrisonFrom: spec.sourceId,
            };
        pushNpcBuffLog(taggedUnit, unitBuffs);
        addedAllies.push(taggedUnit);
      }
      allyUnits = assignFormationColumns([...allyUnits, ...addedAllies]);
      allySize = Math.min(battleCeiling, allyUnits.length) as BattleSize;
    }
  }

  const battleLifeInfo: BattleLifeInfo | undefined =
    baseLifeCfg?.switches.life &&
    sectorLifeForBattle &&
    (baseLifeCfg.switches.security ||
      baseLifeCfg.switches.garrison ||
      baseLifeCfg.switches.chiVien)
      ? {
          band: getSecurityBand(sectorLifeForBattle.score, baseLifeCfg).band,
          score: Math.round(sectorLifeForBattle.score),
          garrisonJoined,
          chiVien: chiVienEntries,
        }
      : undefined;

  const rawUnits = [...allyUnits, ...enemyUnits];
  const prestageCfg = sanitizePrestageConfig(adminConfig?.prestage);
  const prestageResult = prestageCfg.enabled
    ? applyPrestageBuffs(rawUnits, adminConfig)
    : { units: rawUnits, appliedByUnit: {} };
  const units = prestageResult.units;
  const turnOrder = sortTurnOrder(units);
  const placedPlayer =
    units.find((u) => u.side === 'ally' && u.isPlayer) ??
    units.find((u) => u.side === 'ally') ??
    allyUnits[0];
  const initialValidEnemies = placedPlayer
    ? getValidEnemyTargets(units, placedPlayer, 'attack')
    : enemyUnits;
  const firstEnemyId = initialValidEnemies[0]?.id ?? enemyUnits[0]?.id ?? null;

  const openingLog: CombatLogEntry = {
    id: nextId('log'),
    round: 1,
    actorName: sector.name,
    tag: 'SYSTEM',
    templateKey: 'log.battleStart',
    params: {
      sectorId: sector.id,
      difficulty: sector.difficulty,
    },
  };

  const baseRuntime = pilot.baseStates?.[sector.id];
  const sectorSupply = pilot.sectorSupply?.[sector.id] ?? 100;
  const npcSupply = generateNpcSupplies(units, {
    kind: resolvedKind,
    difficulty: sector.difficulty,
    cfg: adminConfig?.npcSupply,
    supplyMaxPerTypePerBattle: adminConfig?.supplyMaxPerTypePerBattle,
    templates: SUPPLY_TEMPLATES,
    rng,
    sectorSupply,
    ownerFaction: baseRuntime?.faction,
    baseStatus: baseRuntime?.status,
    eventSupplyMult: 1,
  });

  const sectorSupplyLog: CombatLogEntry | null =
    npcSupply !== undefined
      ? {
          id: nextId('log'),
          round: 1,
          actorName: sector.name,
          tag: 'SYSTEM',
          templateKey: 'log.sectorSupply',
          params: {
            n: Math.max(0, Math.min(100, Math.round(sectorSupply))),
          },
        }
      : null;

  const activeEventLogs: CombatLogEntry[] = activeEvents.map((ev) => ({
    id: nextId('log'),
    round: 1,
    actorName: 'SYSTEM',
    tag: 'SYSTEM',
    templateKey: 'log.activeEvent',
    params: {
      eventId: ev.id,
      nameVi: ev.nameVi,
      nameEn: ev.nameEn,
      mods: serializeEventModifiersForLog(ev.modifiers),
    },
  }));

  const reinforcementLog: CombatLogEntry | null =
    reinforcementCount > 0 && reinforcementSide
      ? {
          id: nextId('log'),
          round: 1,
          actorName: sector.name,
          tag: 'SYSTEM',
          templateKey: 'log.defenderReinforcements',
          params: {
            n: reinforcementCount,
            side: reinforcementSide,
          },
        }
      : null;

  const enemyThreatLog: CombatLogEntry | null =
    enemySize !== enemySizeBeforeThreat || enemyGearPlus !== 0
      ? {
          id: nextId('log'),
          round: 1,
          actorName: 'SYSTEM',
          tag: 'SYSTEM',
          templateKey: 'log.enemyThreat',
          params: {
            ...(enemySize !== enemySizeBeforeThreat
              ? { from: enemySizeBeforeThreat, to: enemySize }
              : {}),
            ...(enemyGearPlus !== 0 ? { gear: enemyGearPlus } : {}),
          },
        }
      : null;

  const battleEventItems = activeEvents
    .map((ev) => {
      const battleMods = ev.modifiers.filter(isBattleRelevantModifier);
      if (battleMods.length === 0) return null;
      return {
        nameVi: ev.nameVi,
        nameEn: ev.nameEn,
        mods: serializeEventModifiersForLog(battleMods),
      };
    })
    .filter(
      (item): item is { nameVi: string; nameEn: string; mods: string } =>
        item !== null
    );

  const battleEventsAppliedLog: CombatLogEntry | null =
    battleEventItems.length > 0
      ? {
          id: nextId('log'),
          round: 1,
          actorName: 'SYSTEM',
          tag: 'SYSTEM',
          templateKey: 'log.battleEventsApplied',
          params: {
            eventsJson: JSON.stringify(battleEventItems),
          },
        }
      : null;

  const baseInitialLog = [
    ...(sectorSupplyLog ? [sectorSupplyLog] : []),
    openingLog,
    ...(reinforcementLog ? [reinforcementLog] : []),
    ...(enemyThreatLog ? [enemyThreatLog] : []),
    ...activeEventLogs,
    ...(battleEventsAppliedLog ? [battleEventsAppliedLog] : []),
    ...npcBuffLogs,
  ];
  const initialEnrageLogs = buildEnrageActivationLogs(
    1,
    adminConfig,
    baseInitialLog
  );

  const voiceSeed = deriveBattleVoiceSeed(
    `${pilot.name}|${sector.id}|${resolvedKind}|${units
      .map((u) => `${u.id}:${u.name}:${u.derived.maxHp}:${u.derived.attackPower}`)
      .join(',')}`
  );
  const voiceConfig = sanitizeVoiceConfig(adminConfig?.voice);

  const initialBattle: BattleState = {
    sectorId: sector.id,
    kind: resolvedKind,
    sourceId: sourceId ?? null,
    ...(rewardMult !== undefined ? { rewardMult } : {}),
    deployedGearId: activeGear.classId,
    squadSize,
    allySize,
    enemySize,
    units,
    turnOrder,
    activeTurnIndex: 0,
    round: 1,
    turnCounter: 0,
    selectedTargetId: firstEnemyId,
    selectedAllyTargetId: placedPlayer.id,
    lastPlayerTargetId: null,
    autoStopNotice: null,
    wingmanChat: null,
    log: [...baseInitialLog, ...initialEnrageLogs],
    events: [],
    roundSnapshots: [createRoundHpSnapshot(1, units)],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    supplyByUnit: {},
    ...(npcSupply !== undefined ? { npcSupply } : {}),
    turnStep2Used: 0,
    turnLockedSkillIds: [],
    prestage: {
      active: prestageCfg.enabled,
      appliedByUnit: prestageResult.appliedByUnit,
    },
    voice: createInitialBattleVoiceState(voiceSeed, voiceConfig),
    ...(battleLifeInfo ? { lifeInfo: battleLifeInfo } : {}),
    ...(activeEvents.length > 0
      ? { activeEventIds: activeEvents.map((ev) => ev.id) }
      : {}),
    ...(nowMs !== undefined ? { startedAtMs: nowMs } : {}),
    ...(battleWorldDay !== undefined
      ? { startedAtWorldDay: battleWorldDay }
      : {}),
    isResolving: false,
    summary: null,
  };

  return emitStartTauntVoice(initialBattle);
}

export interface ActionResolution {
  updatedUnits: CombatUnit[];
  logEntries: CombatLogEntry[];
  events: BattleEvent[];
  popups: FloatingPopup[];
  fxEvent: CombatFxEvent | null;
  destroyedUnitIds: string[];
  soundCue:
    | 'laser'
    | 'heavy'
    | 'shield'
    | 'evade'
    | 'defend'
    | 'heal'
    | 'destroy';
}

const LONG_RANGE_SKILL_EFFECTS = new Set<SkillDefinition['effectKind']>([
  'splash_attack',
  'multi_attack',
  'charge_attack',
  'aoe_elite_attack',
  'pierce_all_elite',
  'attack_slow',
  'attack_shield_break',
  'attack_pierce',
  'silence_target',
  'scan_reveal',
]);

function getTargetableOpponents(
  units: CombatUnit[],
  actorSide: CombatSide,
  detectsStealth?: boolean
): CombatUnit[] {
  const aliveOpp = units.filter((u) => u.side !== actorSide && u.alive);
  if (detectsStealth) return aliveOpp;
  const nonStealth = aliveOpp.filter((u) => !isUnitStealthed(u));
  return nonStealth.length > 0 ? nonStealth : aliveOpp;
}

/**
 * Returns true if the unit carries a long-range weapon, is Siege class,
 * is in Siege Mode, or is a Sniper archetype.
 */
export function isRangedUnit(unit: CombatUnit): boolean {
  return Boolean(
    unit.hasLongRangeWeapon ||
      unit.classId === 'siege' ||
      unit.archetype === 'sniper' ||
      hasStatus(unit, 'siege_mode')
  );
}

/**
 * Returns true if the actor/action can ignore row targeting order and hit any enemy row:
 * - Long-range weapon equipped (`hasLongRangeWeapon`)
 * - Siege class or Siege Mode active
 * - Sniper archetype
 * - Long-range skills (missile/bombing/railgun/multi-enemy/AoE/snipe/scan skills)
 */
export function isLongRangeAction(
  actor: CombatUnit,
  action: ActionType,
  skillId?: string,
  adminConfig?: Pick<AdminConfig, 'skillMods'> | null
): boolean {
  if (isRangedUnit(actor)) return true;
  if (action === 'skill' && skillId) {
    const sk = getSkillById(skillId, adminConfig);
    if (!sk) return false;
    if (sk.targetType === 'multi_enemy' || sk.targetType === 'all_enemies') {
      return true;
    }
    if (LONG_RANGE_SKILL_EFFECTS.has(sk.effectKind)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns valid enemy targets respecting Stealth + 3-row Front -> Middle -> Back targeting:
 * Standard attacks must target the nearest non-empty enemy row (front, then middle, then back).
 * If a row is wiped out, the next row becomes exposed automatically.
 * Long-range weapons, Siege class, Siege Mode, Snipers, and long-range skills may target any row.
 */
export function getValidEnemyTargets(
  units: CombatUnit[],
  actor: CombatUnit,
  action: ActionType = 'attack',
  skillId?: string,
  adminConfig?: Pick<AdminConfig, 'skillMods'> | null
): CombatUnit[] {
  const basePool = getTargetableOpponents(units, actor.side, actor.detectsStealth);
  if (isLongRangeAction(actor, action, skillId, adminConfig)) {
    return basePool;
  }
  for (const row of FORMATION_ROWS) {
    const rowTargets = basePool.filter((u) => u.row === row);
    if (rowTargets.length > 0) {
      return rowTargets;
    }
  }
  return basePool;
}

/**
 * Support abilities (heal, buff) can target any alive ally in any row (front, middle, back).
 */
export function getValidAllyTargets(
  units: CombatUnit[],
  actor: CombatUnit
): CombatUnit[] {
  return units.filter((u) => u.side === actor.side && u.alive);
}

/**
 * Finds alive units adjacent to `targetUnit` within its formation row (col - 1, col + 1).
 * Works across 4v4 (2x2), 6v6 (2x3), and 8v8 (2x4) formations.
 */
export function getAdjacentUnits(
  units: CombatUnit[],
  targetUnit: CombatUnit
): CombatUnit[] {
  const sameRow = units.filter(
    (u) => u.side === targetUnit.side && u.row === targetUnit.row
  );
  const colOf = (u: CombatUnit, fallbackIdx: number) =>
    typeof u.formationCol === 'number' ? u.formationCol : fallbackIdx;

  const targetIdx = sameRow.findIndex((u) => u.id === targetUnit.id);
  if (targetIdx === -1) return [];
  const targetCol = colOf(targetUnit, targetIdx);

  return sameRow.filter((u, idx) => {
    if (!u.alive || u.id === targetUnit.id) return false;
    const c = colOf(u, idx);
    return Math.abs(c - targetCol) === 1;
  });
}

function hydrateFxUnits(
  fx: CombatFxEvent | null,
  units: CombatUnit[],
  actorId: string
): CombatFxEvent | null {
  if (!fx) return null;
  const toSideUnits = units.filter((u) => u.side === fx.toSide);
  const toUnitIds =
    fx.toUnitIds ??
    fx.toSlotIndices
      .map((slotIdx) => toSideUnits[slotIdx]?.id)
      .filter((id): id is string => Boolean(id));
  return {
    ...fx,
    fromUnitId: fx.fromUnitId ?? actorId,
    toUnitIds,
  };
}

export interface ApplyShieldThenHullOptions {
  ignoreShield?: boolean;
  shieldMult?: number;
}

export interface ShieldThenHullResult {
  shieldLost: number;
  hullDamage: number;
  nextShield: number;
  nextHp: number;
  brokeNow: boolean;
}

export function applyShieldThenHull(
  target: Pick<CombatUnit, 'hp' | 'shield'>,
  damage: number,
  opts: ApplyShieldThenHullOptions = {}
): ShieldThenHullResult {
  const safeDamage = Math.max(0, Number.isFinite(damage) ? damage : 0);
  const startShield = Math.max(0, Number.isFinite(target.shield) ? target.shield : 0);
  const startHp = Math.max(0, Number.isFinite(target.hp) ? target.hp : 0);
  const m = clampShieldDamageMult(opts.shieldMult, 1);

  let shieldLost = 0;
  let nextShield = startShield;
  let hullDamage = safeDamage;

  if (!opts.ignoreShield && startShield > 0 && safeDamage > 0) {
    if (startShield >= safeDamage * m) {
      shieldLost = Math.min(startShield, Math.round(safeDamage * m));
      nextShield = startShield - shieldLost;
      hullDamage = 0;
    } else {
      shieldLost = startShield;
      nextShield = 0;
      hullDamage = Math.max(0, Math.round(safeDamage - startShield / m));
    }
  }

  const nextHp = Math.max(0, startHp - hullDamage);
  const brokeNow = startShield > 0 && nextShield === 0 && !opts.ignoreShield;

  return {
    shieldLost,
    hullDamage,
    nextShield,
    nextHp,
    brokeNow,
  };
}

function applyDamageToUnit(
  unitsContext: CombatUnit[],
  attacker: CombatUnit,
  target: CombatUnit,
  rawPower: number,
  options: {
    defensePierce?: number;
    ignoreDef?: boolean;
    bonusCrit?: number;
    round: number;
    actionMeta: { skillId: string; hitIndex: number; totalHits: number };
    tag: 'ATTACK' | 'SKILL';
    isCounter?: boolean;
    isSplash?: boolean;
    adminConfig?: Partial<AdminConfig>;
    rng?: () => number;
    events?: BattleEvent[];
  }
): {
  attackerAfter: CombatUnit;
  targetAfter: CombatUnit;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
  destroyed: boolean;
  evaded: boolean;
  hitShieldOnly: boolean;
  damageDealt: number;
  counteredAttackerKilled: boolean;
} {
  const rng = options.rng ?? Math.random;
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  let curAttacker = attacker;
  let curTarget = target;

  // Admin God Mode: Player takes 0 damage
  if (options.adminConfig?.godMode && curTarget.isPlayer) {
    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: 'GOD 0',
      tone: 'shield',
    });
    return {
      attackerAfter: curAttacker,
      targetAfter: { ...curTarget, animState: 'shielded' },
      logs,
      popups,
      destroyed: false,
      evaded: false,
      hitShieldOnly: true,
      damageDealt: 0,
      counteredAttackerKilled: false,
    };
  }

  // Invincible status: takes 0 damage this round
  if (hasStatus(curTarget, 'invincible')) {
    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: 'INVINCIBLE',
      tone: 'shield',
    });
    const targetLogName = displayUnitName(curTarget, 'ally');
    const attackerLogName = displayUnitName(curAttacker, 'ally');
    logs.push({
      id: nextId('log'),
      round: options.round,
      actorName: targetLogName,
      actorSide: curTarget.side,
      tag: 'SHIELD',
      templateKey: 'log.invincibleBlock',
      params: { target: targetLogName, actor: attackerLogName },
    });
    options.events?.push({
      id: nextId('ev'),
      round: options.round,
      turn: 0,
      actorId: curAttacker.id,
      targetId: curTarget.id,
      type: 'damage',
      amount: 0,
      shieldAbsorbed: 0,
      hpDamage: 0,
      skillId: options.actionMeta.skillId || undefined,
      flags: { invincible: true },
    });
    return {
      attackerAfter: curAttacker,
      targetAfter: { ...curTarget, animState: 'shielded' },
      logs,
      popups,
      destroyed: false,
      evaded: false,
      hitShieldOnly: true,
      damageDealt: 0,
      counteredAttackerKilled: false,
    };
  }

  // Counter Turn (Snap Riposte): dodge incoming hit & answer with 100% dmg!
  const counterSt = !options.isCounter ? getStatus(curTarget, 'counter') : undefined;
  if (counterSt && (counterSt.charges ?? 1) > 0) {
    const remainingCharges = (counterSt.charges ?? 1) - 1;
    curTarget = {
      ...curTarget,
      statuses:
        remainingCharges > 0
          ? curTarget.statuses.map((s) =>
              s.type === 'counter' ? { ...s, charges: remainingCharges } : s
            )
          : removeStatus(curTarget.statuses, 'counter'),
      animState: 'evaded',
    };

    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: 'COUNTER!',
      tone: 'evade',
    });

    options.events?.push({
      id: nextId('ev'),
      round: options.round,
      turn: 0,
      actorId: curAttacker.id,
      targetId: curTarget.id,
      type: 'dodge',
      skillId: options.actionMeta.skillId || undefined,
      flags: { dodge: true, counter: true },
    });

    const counterMult = counterSt.magnitude ?? 1.0;
    const counterRaw = curTarget.derived.attackPower * 2.15 * counterMult;
    const counterRes = applyDamageToUnit(
      unitsContext,
      curTarget,
      curAttacker,
      counterRaw,
      {
        round: options.round,
        actionMeta: {
          skillId: counterSt.sourceSkillId ?? 'int_snap_riposte',
          hitIndex: 1,
          totalHits: 1,
        },
        tag: 'SKILL',
        isCounter: true,
        adminConfig: options.adminConfig,
        rng,
        events: options.events,
      }
    );

    const counterActorName = displayUnitName(curTarget, 'ally');
    const counterTargetName = displayUnitName(curAttacker, 'ally');
    logs.push({
      id: nextId('log'),
      round: options.round,
      actorName: counterActorName,
      actorSide: curTarget.side,
      tag: 'EVADE',
      templateKey: 'log.counterAttack',
      params: {
        target: counterActorName,
        actor: counterTargetName,
        damage: counterRes.damageDealt,
      },
    });
    logs.push(...counterRes.logs);
    popups.push(...counterRes.popups);

    return {
      attackerAfter: counterRes.targetAfter,
      targetAfter: curTarget,
      logs,
      popups,
      destroyed: false,
      evaded: true,
      hitShieldOnly: false,
      damageDealt: 0,
      counteredAttackerKilled: counterRes.destroyed,
    };
  }

  // Check Target Lock (sure_hit): cannot be dodged, consumes 1 charge
  const sureHitSt = getStatus(curAttacker, 'sure_hit');
  const hasSureHit = Boolean(sureHitSt && (sureHitSt.charges ?? 1) > 0);
  if (hasSureHit && sureHitSt) {
    const nextCharges = (sureHitSt.charges ?? 1) - 1;
    curAttacker = {
      ...curAttacker,
      statuses:
        nextCharges > 0
          ? curAttacker.statuses.map((s) =>
              s.type === 'sure_hit' ? { ...s, charges: nextCharges } : s
            )
          : removeStatus(curAttacker.statuses, 'sure_hit'),
    };
  }

  // Check Camouflage break-on-attack for attacker
  const attackerStealth = getStatus(curAttacker, 'stealth');
  if (attackerStealth?.breakOnAttack) {
    curAttacker = {
      ...curAttacker,
      statuses: removeStatus(curAttacker.statuses, 'stealth'),
    };
  }

  const isOneHit = Boolean(options.adminConfig?.oneHitKills && curAttacker.isPlayer);

  // Check Barrel Roll (evade_all) or standard Dodge
  const forceDodge = !isOneHit && !hasSureHit && hasStatus(curTarget, 'evade_all');
  const effectiveDodge = Math.max(
    0,
    getEffectiveUnitDodge(curTarget) - (curAttacker.accuracyPct ?? 0)
  );
  if (forceDodge || (!isOneHit && !hasSureHit && rng() * 100 < effectiveDodge)) {
    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: forceDodge ? 'BARREL ROLL' : 'EVADED',
      tone: 'evade',
    });
    const evadeTargetName = displayUnitName(curTarget, 'ally');
    const evadeActorName = displayUnitName(curAttacker, 'ally');
    logs.push({
      id: nextId('log'),
      round: options.round,
      actorName: evadeTargetName,
      actorSide: curTarget.side,
      tag: 'EVADE',
      templateKey: 'log.evade',
      params: {
        target: evadeTargetName,
        actor: evadeActorName,
        skillId: options.actionMeta.skillId,
        hitIndex: options.actionMeta.hitIndex,
        totalHits: options.actionMeta.totalHits,
      },
    });
    options.events?.push({
      id: nextId('ev'),
      round: options.round,
      turn: 0,
      actorId: curAttacker.id,
      targetId: curTarget.id,
      type: 'dodge',
      skillId: options.actionMeta.skillId || undefined,
      flags: { dodge: true },
    });
    return {
      attackerAfter: curAttacker,
      targetAfter: { ...curTarget, animState: 'evaded' },
      logs,
      popups,
      destroyed: false,
      evaded: true,
      hitShieldOnly: false,
      damageDealt: 0,
      counteredAttackerKilled: false,
    };
  }

  const enrageState = getEnrageState(options.round, options.adminConfig);
  const statusCritMod = getStatusStatModifier(curAttacker, 'critChance');
  const statusCritPts = statusCritMod.pct * 100 + statusCritMod.flat;

  const critCalc = computeCritWithOverflow(
    curAttacker.derived.critChance,
    (options.bonusCrit ?? 0) + statusCritPts,
    enrageState.critRateUpPct,
    enrageState.critOverflowRatio
  );
  const totalCritChance = critCalc.totalCritChance;
  const isCrit = isOneHit || rng() * 100 < totalCritChance;

  const formationConfig =
    options.adminConfig?.formation ?? DEFAULT_FORMATION_CONFIG;
  const ignoreDef = Boolean(options.ignoreDef);
  const totalPierce = ignoreDef
    ? 1.0
    : Math.min(
        0.85,
        (options.defensePierce ?? 0) + curAttacker.derived.armorPiercePct / 100
      );
  const effectiveDefenseAfterPierce = Math.max(
    0,
    getEffectiveUnitDefense(curTarget, formationConfig) * (1 - totalPierce)
  );
  const effectiveDefense = Math.max(
    0,
    effectiveDefenseAfterPierce * (1 - enrageState.defDownPct / 100)
  );
  const mitigation = ignoreDef
    ? 1.0
    : COMBAT_FORMULAS.defenseMitigationDivisor /
      (COMBAT_FORMULAS.defenseMitigationDivisor + effectiveDefense);

  // Configurable 3-row attacker damage modifiers (e.g. Front 0%, Middle 0%, Back +10% for ranged weapons)
  const attackerRowMod = getRowModifier(formationConfig, curAttacker.row);
  const isRangedAttacker =
    isRangedUnit(curAttacker) ||
    (options.tag === 'SKILL' &&
      Boolean(options.actionMeta.skillId) &&
      isLongRangeAction(curAttacker, 'skill', options.actionMeta.skillId));
  const rowDamageMult = Math.max(
    0.1,
    1 +
      attackerRowMod.damagePct +
      (isRangedAttacker ? attackerRowMod.rangedDamagePct : 0)
  );

  // Vulnerable debuff (+15% dmg taken from Scanning)
  const vulnSt = getStatus(curTarget, 'vulnerable');
  const vulnMult = vulnSt ? 1 + (vulnSt.magnitude ?? 0.15) : 1.0;

  // Anti-Stalemate (3-phase Enrage): applies to ALL attackers and defenders
  const enrageMult = 1 + enrageState.damageUpPct / 100;

  // Global Event damage modifier: applied ONCE here for attacker's side
  const eventDamageMult =
    curAttacker.eventDamagePct && curAttacker.eventDamagePct !== 0
      ? Math.max(0.1, 1 + curAttacker.eventDamagePct / 100)
      : 1;

  let finalDamage = isOneHit
    ? 99999
    : Math.round(
        rawPower *
          mitigation *
          rowDamageMult *
          vulnMult *
          enrageMult *
          (eventDamageMult !== 1 ? eventDamageMult : 1) *
          randomVariance(rng)
      );
  if (!isOneHit && isCrit) {
    const critMult =
      COMBAT_FORMULAS.critDamageMultiplier +
      (curAttacker.derived.critDamagePct ?? 0) / 100 +
      (enrageState.critDamageUpPct + critCalc.overflowCritDamagePct) / 100;
    finalDamage = Math.round(finalDamage * critMult);
  }
  if (
    !isOneHit &&
    (curAttacker.derived.executeDmgPct ?? 0) > 0 &&
    curTarget.derived.maxHp > 0 &&
    curTarget.hp / curTarget.derived.maxHp < 0.3
  ) {
    finalDamage = Math.round(
      finalDamage * (1 + (curAttacker.derived.executeDmgPct ?? 0) / 100)
    );
  }
  if (!isOneHit && curTarget.isDefending) {
    finalDamage = Math.round(finalDamage * COMBAT_FORMULAS.defendDamageMultiplier);
  }
  finalDamage = Math.max(6, finalDamage);

  // Shield ALWAYS absorbs first (Starbreaker ignores DEF only; SH2b applies shield mult on skill hits)
  const isSkillHit = options.tag === 'SKILL' && !options.isCounter;
  let effectiveShieldMult = 1;
  if (isSkillHit) {
    const skillId = options.actionMeta.skillId;
    const skillDef = skillId ? getSkillById(skillId, options.adminConfig) : undefined;
    const overrideRaw = skillId
      ? options.adminConfig?.shieldDamageOverrides?.[skillId]
      : undefined;
    const attackerMult =
      typeof overrideRaw === 'number' && Number.isFinite(overrideRaw)
        ? overrideRaw
        : skillDef?.shieldDamageMult ?? 1;
    const crackedMult = hasStatus(curTarget, 'shield_cracked')
      ? sanitizeShieldCrackedMult(options.adminConfig?.shieldCrackedMult)
      : 1;
    effectiveShieldMult = clampShieldDamageMult(
      Math.max(attackerMult, crackedMult),
      1
    );
  }

  const dmgRes = applyShieldThenHull(curTarget, finalDamage, {
    shieldMult: effectiveShieldMult,
  });
  const nextShield = dmgRes.nextShield;
  const nextHp = dmgRes.nextHp;
  const shieldAbsorbed = dmgRes.shieldLost;
  const hullDamage = dmgRes.hullDamage;
  const totalDamageDealt = shieldAbsorbed + hullDamage;
  const destroyed = nextHp <= 0;
  const hitShieldOnly = shieldAbsorbed > 0 && hullDamage === 0;
  const loggedShieldMult =
    shieldAbsorbed > 0 && effectiveShieldMult > 1
      ? Number(effectiveShieldMult.toFixed(2))
      : 1;

  if (hitShieldOnly) {
    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: isCrit ? `CRIT SHD -${shieldAbsorbed}` : `SHD -${shieldAbsorbed}`,
      tone: 'shield',
    });
  } else {
    popups.push({
      id: nextId('pop'),
      unitId: curTarget.id,
      text: isCrit ? `CRIT -${totalDamageDealt}` : `-${totalDamageDealt}`,
      tone: isCrit ? 'crit' : 'damage',
    });
  }

  const attackerLogName = displayUnitName(curAttacker, 'ally');
  const targetLogName = displayUnitName(curTarget, 'ally');
  logs.push({
    id: nextId('log'),
    round: options.round,
    actorName: attackerLogName,
    actorSide: curAttacker.side,
    tag: isCrit ? 'CRIT' : hitShieldOnly ? 'SHIELD' : options.tag,
    templateKey: 'log.damage',
    params: {
      actor: attackerLogName,
      target: targetLogName,
      skillId: options.actionMeta.skillId,
      hitIndex: options.actionMeta.hitIndex,
      totalHits: options.actionMeta.totalHits,
      shieldAbsorbed,
      hullDamage,
      shieldMult: loggedShieldMult,
      isCrit: isCrit ? 1 : 0,
      isDefending: curTarget.isDefending ? 1 : 0,
    },
  });

  options.events?.push({
    id: nextId('ev'),
    round: options.round,
    turn: 0,
    actorId: curAttacker.id,
    targetId: curTarget.id,
    type: 'damage',
    amount: totalDamageDealt,
    shieldAbsorbed,
    hpDamage: hullDamage,
    skillId: options.actionMeta.skillId || undefined,
    flags: {
      crit: isCrit,
      shieldAbsorbed: shieldAbsorbed > 0,
      kill: destroyed,
      splash: Boolean(options.isSplash),
      counter: Boolean(options.isCounter),
    },
  });

  if (destroyed) {
    options.events?.push({
      id: nextId('ev'),
      round: options.round,
      turn: 0,
      actorId: curAttacker.id,
      targetId: curTarget.id,
      type: 'kill',
      skillId: options.actionMeta.skillId || undefined,
      flags: { kill: true },
    });
    logs.push({
      id: nextId('log'),
      round: options.round,
      actorName: targetLogName,
      actorSide: curTarget.side,
      tag: 'KO',
      templateKey: 'log.destroyed',
      params: {
        target: targetLogName,
        classId: curTarget.classId,
      },
    });
  }

  const anim: UnitAnimState = destroyed
    ? 'destroyed'
    : hitShieldOnly
    ? 'shielded'
    : 'hit';

  const shieldRegenCfg = sanitizeShieldRegenConfig(options.adminConfig?.shieldRegen);
  let nextStatuses = destroyed ? [] : curTarget.statuses;
  let nextHitsSinceOwnTurn = curTarget.hitsSinceOwnTurn;

  if (!destroyed && dmgRes.brokeNow) {
    nextStatuses = removeStatus(nextStatuses, 'shield_cracked');
  }

  if (shieldRegenCfg.enabled) {
    if (curAttacker.side !== curTarget.side && (shieldAbsorbed > 0 || hullDamage > 0)) {
      nextHitsSinceOwnTurn = getUnitHitsSinceOwnTurn(curTarget) + 1;
    }
    if (!destroyed && dmgRes.brokeNow) {
      nextStatuses = addOrRefreshStatus(nextStatuses, {
        type: 'shield_break',
        turnsRemaining: shieldRegenCfg.restartTurns,
        isDebuff: true,
        sourceName: curAttacker.name,
      });
      options.events?.push({
        id: nextId('ev'),
        round: options.round,
        turn: 0,
        actorId: curAttacker.id,
        targetId: curTarget.id,
        type: 'status_applied',
        statusId: 'shield_break',
        skillId: options.actionMeta.skillId || undefined,
        flags: { isDebuff: true },
      });
    }
  }

  return {
    attackerAfter: curAttacker,
    targetAfter: {
      ...curTarget,
      shield: nextShield,
      hp: nextHp,
      alive: !destroyed,
      isDefending: destroyed ? false : curTarget.isDefending,
      statuses: nextStatuses,
      ...(nextHitsSinceOwnTurn !== undefined
        ? { hitsSinceOwnTurn: nextHitsSinceOwnTurn }
        : {}),
      animState: anim,
    },
    logs,
    popups,
    destroyed,
    evaded: false,
    hitShieldOnly,
    damageDealt: totalDamageDealt,
    counteredAttackerKilled: false,
  };
}

export interface ApplyShieldCrackedSource {
  actorId?: string;
  actorName?: string;
  actorLogName?: string;
  skillId?: string;
  round?: number;
  magnitude?: number;
  events?: BattleEvent[];
}

export function applyShieldCracked(
  target: CombatUnit,
  turns: number,
  source: string | ApplyShieldCrackedSource
): {
  targetAfter: CombatUnit;
  applied: boolean;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
} {
  if (!target.alive) {
    return { targetAfter: target, applied: false, logs: [], popups: [] };
  }

  const src: ApplyShieldCrackedSource =
    typeof source === 'string' ? { actorName: source } : source;
  const actorName = src.actorName ?? 'System';
  const actorLogName = src.actorLogName ?? actorName;
  const targetLogName = displayUnitName(target, 'ally');
  const round = src.round ?? 1;

  if (target.shield <= 0 || hasStatus(target, 'shield_break')) {
    return {
      targetAfter: target,
      applied: false,
      logs: [
        {
          id: nextId('log'),
          round,
          actorName: actorLogName,
          tag: 'STATUS',
          templateKey: 'log.shieldCrackNoShield',
          params: {
            target: targetLogName,
          },
        },
      ],
      popups: [],
    };
  }

  const safeTurns = sanitizeShieldCrackedTurns(turns);
  const safeMult = sanitizeShieldCrackedMult(src.magnitude);
  const entry: ActiveStatusEffect = {
    type: 'shield_cracked',
    turnsRemaining: safeTurns,
    magnitude: safeMult,
    isDebuff: true,
    sourceSkillId: src.skillId,
    sourceName: actorName,
  };

  src.events?.push({
    id: nextId('ev'),
    round,
    turn: 0,
    actorId: src.actorId ?? '',
    targetId: target.id,
    type: 'status_applied',
    statusId: 'shield_cracked',
    skillId: src.skillId,
    flags: { isDebuff: true },
  });

  return {
    targetAfter: {
      ...target,
      statuses: addOrRefreshStatus(target.statuses, entry),
    },
    applied: true,
    logs: [
      {
        id: nextId('log'),
        round,
        actorName: actorLogName,
        tag: 'STATUS',
        templateKey: 'log.statusApplied',
        params: {
          target: targetLogName,
          status: 'shield_cracked',
          turns: safeTurns,
        },
      },
    ],
    popups: [
      {
        id: nextId('pop'),
        unitId: target.id,
        text: 'SHD CRACK',
        tone: 'status',
      },
    ],
  };
}

function tryInflictStatus(
  target: CombatUnit,
  entry: ActiveStatusEffect,
  chance: number,
  actorName: string,
  round: number,
  rng: () => number,
  events?: BattleEvent[],
  actorId?: string
): {
  targetAfter: CombatUnit;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
} {
  if (!target.alive || rng() > chance) {
    return { targetAfter: target, logs: [], popups: [] };
  }

  events?.push({
    id: nextId('ev'),
    round,
    turn: 0,
    actorId: actorId ?? '',
    targetId: target.id,
    type: 'status_applied',
    statusId: entry.type,
    skillId: entry.sourceSkillId,
    flags: { isDebuff: DEBUFF_TYPES.has(entry.type) },
  });

  const popupMap: Partial<Record<StatusEffectType, string>> = {
    burn: 'BURN',
    shield_break: 'SHD BREAK',
    shield_cracked: 'SHD CRACK',
    slow: 'SLOW',
    silence: 'SILENCED',
    vulnerable: 'VULN +15%',
  };

  const storedEntry =
    actorId && !entry.sourceId ? { ...entry, sourceId: actorId } : entry;

  return {
    targetAfter: {
      ...target,
      statuses: addOrRefreshStatus(target.statuses, storedEntry),
    },
    logs: [
      {
        id: nextId('log'),
        round,
        actorName,
        tag: 'STATUS',
        templateKey: 'log.statusApplied',
        params: {
          target: displayUnitName(target, 'ally'),
          status: entry.type,
          turns: entry.turnsRemaining,
        },
      },
    ],
    popups: [
      {
        id: nextId('pop'),
        unitId: target.id,
        text: popupMap[entry.type] ?? entry.type.toUpperCase(),
        tone: 'status',
      },
    ],
  };
}

function decrementCooldowns(
  cooldowns: Record<string, number>
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(cooldowns)) {
    if (v > 1) {
      next[k] = v - 1;
    }
  }
  return next;
}

export interface SpTransferResolution {
  updatedUnits: CombatUnit[];
  popups: FloatingPopup[];
  logEntry: CombatLogEntry;
  recipientIds: string[];
  totalMoved: number;
  cost: number;
  feePaid: number;
  amountPerAlly: number;
}

export function getMaxAffordableFluxCount(
  units: CombatUnit[],
  actorId: string,
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number {
  const actor = units.find((u) => u.id === actorId);
  if (!actor || !actor.alive) return 0;
  const effCap = getEffectiveSkillMaxLevel(skillMaxLevel);
  const rule = getFluxTransferRule(skillLevel, cfg, effCap);
  const maxTargets = Math.max(0, Math.floor(rule.targets));
  if (maxTargets <= 0) return 0;
  const actorSp = Math.max(0, actor.sp);
  const amountEach = getFluxPlannedAmountEach(
    actorSp,
    skillLevel,
    cfg,
    effCap
  );
  if (amountEach <= 0) return maxTargets;
  for (let k = maxTargets; k >= 1; k--) {
    const worstCaseCost = Math.ceil(k * amountEach * (1 + rule.fee / 100));
    if (worstCaseCost <= actorSp) {
      return k;
    }
  }
  return 0;
}

export function resolveSpTransfer(
  units: CombatUnit[],
  actorId: string,
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  count?: number,
  round = 1,
  nextIdFn: (prefix: string) => string = nextId,
  skillId = 'sup_flux_transfer',
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): SpTransferResolution {
  const nextUnits = units.map((u) => ({ ...u }));
  const actorIdx = nextUnits.findIndex((u) => u.id === actorId);
  const popups: FloatingPopup[] = [];
  const recipientIds: string[] = [];

  if (actorIdx < 0 || !nextUnits[actorIdx].alive) {
    return {
      updatedUnits: nextUnits,
      popups,
      logEntry: {
        id: nextIdFn('log'),
        round,
        actorName: '',
        actorSide: 'ally',
        tag: 'HEAL',
        templateKey: 'log.spTransfer',
        params: { actor: '', skillId, amount: 0, count: 0, fee: 0 },
      },
      recipientIds,
      totalMoved: 0,
      cost: 0,
      feePaid: 0,
      amountPerAlly: 0,
    };
  }

  const actor = nextUnits[actorIdx];
  const effCap = getEffectiveSkillMaxLevel(skillMaxLevel);
  const rule = getFluxTransferRule(skillLevel, cfg, effCap);
  const maxTargets = Math.max(0, Math.floor(rule.targets));
  const maxAffordable = getMaxAffordableFluxCount(
    nextUnits,
    actorId,
    skillLevel,
    cfg,
    effCap
  );
  const requested =
    count === undefined ? maxTargets : Math.max(0, Math.floor(count));
  const effectiveCount = Math.min(requested, maxTargets, maxAffordable);
  const amountEach = getFluxPlannedAmountEach(
    actor.sp,
    skillLevel,
    cfg,
    effCap
  );

  const candidateIndices = nextUnits
    .map((u, idx) => ({ u, idx }))
    .filter(
      ({ u }) =>
        u.side === actor.side &&
        u.alive &&
        u.id !== actor.id &&
        u.derived.maxSp > 0 &&
        u.sp < u.derived.maxSp
    )
    .sort(
      (a, b) =>
        a.u.sp / a.u.derived.maxSp - b.u.sp / b.u.derived.maxSp
    )
    .slice(0, effectiveCount);

  let totalMoved = 0;
  if (amountEach > 0) {
    for (const { idx } of candidateIndices) {
      const ally = nextUnits[idx];
      const received = Math.min(amountEach, Math.max(0, ally.derived.maxSp - ally.sp));
      if (received <= 0) continue;
      nextUnits[idx] = {
        ...ally,
        sp: ally.sp + received,
        animState: 'shielded',
      };
      popups.push({
        id: nextIdFn('pop'),
        unitId: ally.id,
        text: `+${received} SP`,
        tone: 'buff',
      });
      recipientIds.push(ally.id);
      totalMoved += received;
    }
  }

  const rawCost =
    totalMoved > 0 ? Math.ceil(totalMoved * (1 + rule.fee / 100)) : 0;
  const nextActorSp = Math.max(0, actor.sp - rawCost);
  const actualCost = Math.max(0, actor.sp - nextActorSp);
  const feePaid = Math.max(0, rawCost - totalMoved);

  nextUnits[actorIdx] = {
    ...actor,
    sp: nextActorSp,
  };

  const actorLogName = displayUnitName(actor, 'ally');
  const logEntry: CombatLogEntry = {
    id: nextIdFn('log'),
    round,
    actorName: actorLogName,
    actorSide: actor.side,
    tag: 'HEAL',
    templateKey: 'log.spTransfer',
    params: {
      actor: actorLogName,
      skillId,
      amount: totalMoved,
      count: recipientIds.length,
      fee: feePaid,
    },
  };

  return {
    updatedUnits: nextUnits,
    popups,
    logEntry,
    recipientIds,
    totalMoved,
    cost: actualCost,
    feePaid,
    amountPerAlly: amountEach,
  };
}

export interface ResolveUnitActionOptions {
  skipTurnStartTicks?: boolean;
  turnLockedSkillIds?: readonly string[];
}

export function resolveUnitAction(
  units: CombatUnit[],
  actorId: string,
  action: ActionType,
  targetId: string | null,
  round: number,
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random,
  skillId?: string,
  transferCount?: number,
  options?: ResolveUnitActionOptions
): ActionResolution {
  const events: BattleEvent[] = [];
  const result = resolveUnitActionCore(
    units,
    actorId,
    action,
    targetId,
    round,
    events,
    adminConfig,
    rng,
    skillId,
    transferCount,
    options
  );

  // Automatically record any buffs applied/refreshed during this turn
  const beforeMap = new Map(units.map((u) => [u.id, u]));
  const alreadyRecordedStatusKeys = new Set(
    events
      .filter((e) => e.type === 'status_applied')
      .map((e) => `${e.targetId}:${e.statusId}`)
  );
  for (const afterUnit of result.updatedUnits) {
    const beforeUnit = beforeMap.get(afterUnit.id);
    if (!beforeUnit) continue;
    for (const st of afterUnit.statuses) {
      if (DEBUFF_TYPES.has(st.type)) continue;
      const prevSt = beforeUnit.statuses.find((s) => s.type === st.type);
      const isAddedOrRefreshed =
        !prevSt || st.turnsRemaining > prevSt.turnsRemaining;
      const key = `${afterUnit.id}:${st.type}`;
      if (isAddedOrRefreshed && !alreadyRecordedStatusKeys.has(key)) {
        alreadyRecordedStatusKeys.add(key);
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId,
          targetId: afterUnit.id,
          type: 'status_applied',
          statusId: st.type,
          skillId: st.sourceSkillId ?? skillId,
          flags: { isDebuff: false },
        });
      }
    }
  }

  const usedSkill =
    action === 'skill' && skillId ? getSkillById(skillId, adminConfig) : undefined;
  const didCastSkill =
    action === 'skill' &&
    Boolean(skillId) &&
    events.some(
      (ev) =>
        ev.type === 'skill_cast' &&
        ev.actorId === actorId &&
        ev.skillId === skillId
    );
  const castWasBuff = Boolean(
    didCastSkill && usedSkill && isBuffSkillForHistory(usedSkill)
  );
  const finalUnits = result.updatedUnits.map((u) => {
    if (u.id !== actorId) return u;
    if (castWasBuff) {
      return u.lastActionWasBuff ? u : { ...u, lastActionWasBuff: true };
    }
    if (u.lastActionWasBuff) {
      const { lastActionWasBuff: _drop, ...rest } = u;
      return rest;
    }
    return u;
  });

  return {
    ...result,
    updatedUnits: finalUnits,
    events,
    fxEvent: hydrateFxUnits(result.fxEvent, units, actorId),
  };
}

function resolveUnitActionCore(
  units: CombatUnit[],
  actorId: string,
  action: ActionType,
  targetId: string | null,
  round: number,
  events: BattleEvent[],
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random,
  skillId?: string,
  transferCount?: number,
  options?: ResolveUnitActionOptions
): Omit<ActionResolution, 'events'> {
  const originalActor = units.find((u) => u.id === actorId);
  if (!originalActor || !originalActor.alive) {
    return {
      updatedUnits: units,
      logEntries: [],
      popups: [],
      fxEvent: null,
      destroyedUnitIds: [],
      soundCue: 'laser',
    };
  }

  const skipTurnStartTicks = Boolean(options?.skipTurnStartTicks);
  if (!skipTurnStartTicks) {
    events.push({
      id: nextId('ev'),
      round,
      turn: 0,
      actorId,
      type: 'turn_start',
    });
  }

  const cls = MECH_CLASSES[originalActor.classId];
  const fromSlotIndex = getSlotIndex(units, originalActor.id);

  // Clone units and reset transient animations
  const nextUnits: CombatUnit[] = units.map((u) => ({
    ...u,
    isDefending: u.id === actorId ? false : u.isDefending,
    animState: u.alive ? 'idle' : 'destroyed',
  }));

  const actorIdx = nextUnits.findIndex((u) => u.id === actorId);
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  const destroyedUnitIds: string[] = [];

  // ---- Start-of-turn: Cooldown tick, Passive SP regen, Regen HoT, Burn DoT, Status tick ----
  let actor: CombatUnit = skipTurnStartTicks
    ? { ...nextUnits[actorIdx] }
    : {
        ...nextUnits[actorIdx],
        skillCooldowns: decrementCooldowns(nextUnits[actorIdx].skillCooldowns),
      };

  // Capture whether shield_break is active on this own turn before status tick decrements it
  const shieldBreakAtTurnStart = hasStatus(actor, 'shield_break');
  const shieldRegenCfg = sanitizeShieldRegenConfig(adminConfig?.shieldRegen);

  if (!skipTurnStartTicks) {
    if (actor.derived.spRegenPerTurn > 0) {
      actor = {
        ...actor,
        sp: Math.min(actor.derived.maxSp, actor.sp + actor.derived.spRegenPerTurn),
      };
    }

    // Passive per-turn Shield Regeneration (next to SP regen, before status tick)
    if (shieldRegenCfg.enabled) {
      const shieldRegen = computeShieldRegen(actor, shieldRegenCfg);
      if (shieldRegen.amount > 0) {
        actor = {
          ...actor,
          shield: Math.min(
            actor.derived.maxShield,
            actor.shield + shieldRegen.amount
          ),
        };
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: actor.id,
          type: 'shield_grant',
          amount: shieldRegen.amount,
          flags: { isRegen: true },
        });
        if (
          actor.derived.maxShield > 0 &&
          shieldRegen.amount >= actor.derived.maxShield * 0.01
        ) {
          popups.push({
            id: nextId('pop'),
            unitId: actor.id,
            text: `SHD +${shieldRegen.amount}`,
            tone: 'shield',
          });
        }
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'SHIELD',
          templateKey: 'log.shieldRegen',
          params: {
            target: displayUnitName(actor, 'ally'),
            amount: shieldRegen.amount,
            reason: shieldRegen.reason,
            multPct: shieldRegen.multPct,
            hits: shieldRegen.hits,
            classId: actor.classId,
          },
        });
      }
      if (getUnitHitsSinceOwnTurn(actor) > 0) {
        actor = { ...actor, hitsSinceOwnTurn: 0 };
      }
    }

    // Passive self-only per-turn HP regeneration at unit's OWN turn start
    const passiveHpRegenPct = actor.derived.hpRegenPctAdd ?? 0;
    if (actor.alive && passiveHpRegenPct > 0 && actor.hp < actor.derived.maxHp) {
      const passiveHpGain = Math.min(
        actor.derived.maxHp - actor.hp,
        Math.max(1, Math.round((actor.derived.maxHp * passiveHpRegenPct) / 100))
      );
      if (passiveHpGain > 0) {
        actor = { ...actor, hp: actor.hp + passiveHpGain };
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: actor.id,
          type: 'heal',
          amount: passiveHpGain,
          flags: { isRegen: true },
        });
        popups.push({
          id: nextId('pop'),
          unitId: actor.id,
          text: `+${passiveHpGain} HP`,
          tone: 'heal',
        });
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'HEAL',
          templateKey: 'log.hpRegen',
          params: {
            target: displayUnitName(actor, 'ally'),
            amount: passiveHpGain,
            pct: Number(passiveHpRegenPct.toFixed(2)),
            classId: actor.classId,
          },
        });
      }
    }

    // Healing Field HoT tick
    const regenSt = getStatus(actor, 'regen_hp');
    if (regenSt) {
      const healRecvMult = getTargetHealReceivedMult(actor);
      const healAmt = Math.min(
        Math.max(0, actor.derived.maxHp - actor.hp),
        Math.max(
          4,
          Math.round(
            actor.derived.maxHp * (regenSt.magnitude ?? 0.1) * healRecvMult
          )
        )
      );
      if (healAmt > 0) {
        actor = { ...actor, hp: actor.hp + healAmt };
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: actor.id,
          type: 'heal',
          amount: healAmt,
          skillId: regenSt.sourceSkillId,
          flags: { isRegen: true },
        });
        popups.push({
          id: nextId('pop'),
          unitId: actor.id,
          text: `+${healAmt} HP`,
          tone: 'heal',
        });
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'HEAL',
          templateKey: 'log.regenTick',
          params: { target: displayUnitName(actor, 'ally'), amount: healAmt },
        });
      }
    }

    // Burn DoT tick
    const burnSt = getStatus(actor, 'burn');
    if (burnSt) {
      const burnDmg =
        adminConfig?.godMode && actor.isPlayer
          ? 0
          : Math.max(
              5,
              Math.round(actor.derived.maxHp * BALANCE_CONFIG.burnDamageRatio)
            );
      const nextHp = Math.max(0, actor.hp - burnDmg);
      const burnedOut = nextHp <= 0;
      actor = {
        ...actor,
        hp: nextHp,
        alive: !burnedOut,
        animState: burnedOut ? 'destroyed' : 'hit',
      };
      if (burnDmg > 0) {
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: actor.id,
          type: 'damage',
          amount: burnDmg,
          shieldAbsorbed: 0,
          hpDamage: burnDmg,
          ...(burnSt.sourceId ? { dotSourceId: burnSt.sourceId } : {}),
          ...(burnSt.sourceSkillId ? { skillId: burnSt.sourceSkillId } : {}),
          flags: { isBurn: true, kill: burnedOut },
        });
        popups.push({
          id: nextId('pop'),
          unitId: actor.id,
          text: `BURN -${burnDmg}`,
          tone: 'status',
        });
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'STATUS',
          templateKey: 'log.burnTick',
          params: { target: displayUnitName(actor, 'ally'), damage: burnDmg },
        });
      }
      if (burnedOut) {
        destroyedUnitIds.push(actor.id);
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: actor.id,
          type: 'kill',
          flags: { isBurn: true, kill: true },
        });
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'KO',
          templateKey: 'log.destroyed',
          params: { target: displayUnitName(actor, 'ally'), classId: actor.classId },
        });
      }
    }

    // Generic DoT/HoT tick for registry-only effects with tickTiming (once per own turn)
    if (actor.alive) {
      actor = processRegistryTickEffects({
        actor,
        round,
        adminConfig,
        applyShieldThenHull,
        nextId,
        events,
        popups,
        logs,
        destroyedUnitIds,
      });
    }
  }

  // Check if releasing a charged shot (str_solar_capacitor) BEFORE ticking statuses
  const chargingSt = getStatus(actor, 'charging');

  if (!skipTurnStartTicks) {
    // Tick down active non-permanent status durations (99 = toggle/until-attack)
    // and grant IMM_CONTROL when a registry-only control effect expires by duration.
    const tickRes = actor.alive
      ? tickStatusDurations(actor.statuses)
      : { statuses: [], expiredRegistryControls: [], expiredStatuses: [] };
    actor = {
      ...actor,
      statuses: tickRes.statuses,
    };
    if (actor.alive && tickRes.expiredStatuses.length > 0) {
      for (const exp of tickRes.expiredStatuses) {
        if (exp.type === 'charging') continue;
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'STATUS',
          templateKey: 'log.statusExpired',
          params: {
            target: displayUnitName(actor, 'ally'),
            status: exp.type,
            ...(exp.registryId ? { registryId: exp.registryId } : {}),
          },
        });
      }
    }
  }
  nextUnits[actorIdx] = actor;

  if (!actor.alive) {
    return {
      updatedUnits: nextUnits,
      logEntries: logs,
      popups,
      fxEvent: null,
      destroyedUnitIds,
      soundCue: 'destroy',
    };
  }

  // ---- AUTO-RELEASE CHARGED SHOT ON NEXT TURN ----
  if (chargingSt) {
    const chargedSkill = getSkillById(
      chargingSt.sourceSkillId ?? 'str_solar_capacitor',
      adminConfig
    );
    const skillLv =
      actor.skillLevels[chargedSkill?.id ?? 'str_solar_capacitor'] ?? 1;
    const scaled = chargedSkill
      ? getScaledSkillStats(chargedSkill, skillLv, adminConfig)
      : { powerMultiplier: 3.2 };

    const opponents = getTargetableOpponents(nextUnits, actor.side, actor.detectsStealth);
    const chosenTarget =
      opponents.find((u) => u.id === chargingSt.targetId) ?? opponents[0];

    nextUnits[actorIdx] = {
      ...actor,
      statuses: removeStatus(actor.statuses, 'charging'),
      animState: 'attacking',
    };

    if (chosenTarget) {
      const targetIdx = nextUnits.findIndex((u) => u.id === chosenTarget.id);
      const dmgMult = getEffectiveAttackDamageMult(nextUnits[actorIdx], true);
      const rawPower =
        nextUnits[actorIdx].derived.attackPower *
        2.15 *
        (scaled.powerMultiplier || 3.2) *
        dmgMult;

      const res = applyDamageToUnit(
        nextUnits,
        nextUnits[actorIdx],
        chosenTarget,
        rawPower,
        {
          round,
          actionMeta: {
            skillId: chargedSkill?.id ?? 'str_solar_capacitor',
            hitIndex: 1,
            totalHits: 1,
          },
          tag: 'SKILL',
          adminConfig,
          rng,
          events,
        }
      );
      nextUnits[actorIdx] = res.attackerAfter;
      nextUnits[targetIdx] = res.targetAfter;
      logs.push(...res.logs);
      popups.push(...res.popups);
      if (res.destroyed) destroyedUnitIds.push(chosenTarget.id);
      if (res.counteredAttackerKilled) destroyedUnitIds.push(actor.id);

      return {
        updatedUnits: nextUnits,
        logEntries: logs,
        popups,
        fxEvent: {
          id: nextId('fx'),
          kind: 'railgun',
          fromSide: actor.side,
          fromSlotIndex,
          toSide: chosenTarget.side,
          toSlotIndices: [getSlotIndex(units, chosenTarget.id)],
          accentHex: '#F59E0B',
        },
        destroyedUnitIds,
        soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'heavy',
      };
    }
  }

  // ---- 1. DEFEND ACTION ----
  if (action === 'defend') {
    const spRecovered = Math.min(
      actor.derived.maxSp - actor.sp,
      COMBAT_FORMULAS.defendSpGain
    );
    const shieldBlocked = shieldBreakAtTurnStart || hasStatus(actor, 'shield_break');
    const shieldRecovered = shieldBlocked
      ? 0
      : Math.min(
          actor.derived.maxShield - actor.shield,
          Math.round(
            actor.derived.maxShield * COMBAT_FORMULAS.defendShieldRestoreRatio
          )
        );

    nextUnits[actorIdx] = {
      ...actor,
      isDefending: true,
      sp: actor.sp + spRecovered,
      shield: actor.shield + shieldRecovered,
      animState: 'shielded',
    };

    popups.push({
      id: nextId('pop'),
      unitId: actor.id,
      text:
        shieldRecovered > 0
          ? `SHIELD +${shieldRecovered}`
          : `DEFEND +${spRecovered} SP`,
      tone: 'buff',
    });

    events.push({
      id: nextId('ev'),
      round,
      turn: 0,
      actorId: actor.id,
      targetId: actor.id,
      type: 'defend',
    });
    if (shieldRecovered > 0) {
      events.push({
        id: nextId('ev'),
        round,
        turn: 0,
        actorId: actor.id,
        targetId: actor.id,
        type: 'shield_grant',
        amount: shieldRecovered,
      });
    }

    logs.push({
      id: nextId('log'),
      round,
      actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
      actorSide: actor.side,
      tag: 'DEFEND',
      templateKey: 'log.defend',
      params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), shieldRecovered, spRecovered },
    });

    return {
      updatedUnits: nextUnits,
      logEntries: logs,
      popups,
      fxEvent: null,
      destroyedUnitIds,
      soundCue: 'defend',
    };
  }

  // ---- 2. SKILL ACTION (Full 38-skill engine with strict validation) ----
  if (action === 'skill') {
    const requestedSkillId = skillId ?? actor.equippedSkillIds[0];
    const usability = requestedSkillId
      ? canUnitUseSkill(
          actor,
          requestedSkillId,
          adminConfig,
          options?.turnLockedSkillIds
        )
      : null;
    const skill: SkillDefinition | undefined = requestedSkillId
      ? getSkillById(requestedSkillId, adminConfig)
      : undefined;

    if (skill && usability && usability.canUse) {
      const skillLv = actor.skillLevels[skill.id] ?? actor.skillLevel ?? 1;
      const scaled = getScaledSkillStats(skill, skillLv, adminConfig);

      // Deduct SP, set Cooldown, record Once-Per-Battle
      const effectiveCooldown = getEffectiveSkillCooldown(
        skill,
        actor.derived?.healCooldownTurns ?? 0
      );
      const nextCooldowns =
        effectiveCooldown > 0
          ? { ...actor.skillCooldowns, [skill.id]: effectiveCooldown }
          : { ...actor.skillCooldowns };
      const nextUsedOnce = skill.oncePerBattle
        ? [...actor.usedOnceSkills, skill.id]
        : actor.usedOnceSkills;

      nextUnits[actorIdx] = {
        ...actor,
        sp: Math.max(0, actor.sp - usability.spCost),
        skillCooldowns: nextCooldowns,
        usedOnceSkills: nextUsedOnce,
        animState:
          skill.targetType === 'self' ||
          skill.targetType === 'single_ally' ||
          skill.targetType === 'all_allies'
            ? 'casting'
            : 'attacking',
      };

      const act = nextUnits[actorIdx];

      events.push({
        id: nextId('ev'),
        round,
        turn: 0,
        actorId: act.id,
        type: 'skill_cast',
        skillId: skill.id,
        spSpent: usability.spCost,
      });

      // Handle each skill effect kind
      switch (skill.effectKind) {
        // ---- SELF BUFFS & STANCES ----
        case 'buff_def': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'def_up',
              turnsRemaining: skill.duration ?? 3,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `DEF +${Math.round(scaled.buffMagnitude * 100)}%`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'buff_eva': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'eva_up',
              turnsRemaining: skill.duration ?? 3,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `EVA +${Math.round(scaled.buffMagnitude * 100)}%`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'buff_primary_dmg': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'primary_dmg_up',
              turnsRemaining: skill.duration ?? 3,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `WPN +${Math.round(scaled.buffMagnitude * 100)}%`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'buff_skill_dmg': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'skill_dmg_up',
              turnsRemaining: skill.duration ?? 3,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `SKL +${Math.round(scaled.buffMagnitude * 100)}%`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'buff_sure_hit': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'sure_hit',
              turnsRemaining: skill.duration ?? 4,
              charges: skill.charges ?? 2,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `LOCK x${skill.charges ?? 2}`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'stealth_turns': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'stealth',
              turnsRemaining: skill.duration ?? 2,
              breakOnAttack: false,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'STEALTH',
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'stealth_until_attack': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'stealth',
              turnsRemaining: 99,
              breakOnAttack: true,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'CAMO',
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'toggle_siege_mode': {
          const turningOff = hasStatus(act, 'siege_mode');
          let nextStatuses = removeStatus(act.statuses, 'siege_mode');
          if (!turningOff) {
            // Mutually exclusive with siege_defense and camo stealth
            nextStatuses = removeStatus(nextStatuses, 'siege_defense');
            nextStatuses = addOrRefreshStatus(nextStatuses, {
              type: 'siege_mode',
              turnsRemaining: 99,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            });
          }
          nextUnits[actorIdx] = { ...act, statuses: nextStatuses };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: turningOff ? 'SIEGE OFF' : 'SIEGE ON',
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.stanceToggle',
            params: {
              actor: displayUnitName(nextUnits[actorIdx], 'ally'),
              skillId: skill.id,
              state: turningOff ? 'OFF' : 'ON',
            },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'toggle_siege_defense': {
          const turningOff = hasStatus(act, 'siege_defense');
          let nextStatuses = removeStatus(act.statuses, 'siege_defense');
          let nextShield = act.shield;
          if (!turningOff) {
            nextStatuses = removeStatus(nextStatuses, 'siege_mode');
            nextStatuses = addOrRefreshStatus(nextStatuses, {
              type: 'siege_defense',
              turnsRemaining: 99,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            });
            const shieldBlocked =
              shieldBreakAtTurnStart || hasStatus(act, 'shield_break');
            const shieldPowerMult = getCasterShieldPowerMult(act);
            const shieldBoost = shieldBlocked
              ? 0
              : Math.round(
                  act.derived.maxShield *
                    (scaled.secondaryMagnitude || 0.3) *
                    shieldPowerMult
                );
            nextShield = Math.min(act.derived.maxShield, act.shield + shieldBoost);
          }
          nextUnits[actorIdx] = {
            ...act,
            shield: nextShield,
            statuses: nextStatuses,
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: turningOff ? 'FORTRESS OFF' : 'FORTRESS ON',
            tone: 'shield',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.stanceToggle',
            params: {
              actor: displayUnitName(nextUnits[actorIdx], 'ally'),
              skillId: skill.id,
              state: turningOff ? 'OFF' : 'ON',
            },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'shield',
          };
        }

        case 'counter_stance': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'counter',
              turnsRemaining: skill.duration ?? 2,
              charges: skill.charges ?? 1,
              magnitude: scaled.powerMultiplier || 1.0,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'COUNTER READY',
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'retreat_back_eva': {
          const formationCfg = adminConfig?.formation ?? DEFAULT_FORMATION_CONFIG;
          const sameSideAlive = nextUnits.filter(
            (u) => u.side === act.side && u.alive && u.id !== act.id
          );
          const backOccupied = sameSideAlive.filter((u) => u.row === 'back').length;
          const middleOccupied = sameSideAlive.filter((u) => u.row === 'middle').length;
          let targetRetreatRow: CombatRow = act.row;
          if (!hasStatus(act, 'siege_mode')) {
            if (act.row !== 'back' && backOccupied < formationCfg.rowCapacities.back) {
              targetRetreatRow = 'back';
            } else if (
              act.row === 'front' &&
              middleOccupied < formationCfg.rowCapacities.middle
            ) {
              targetRetreatRow = 'middle';
            }
          }
          nextUnits[actorIdx] = {
            ...act,
            row: targetRetreatRow,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'eva_up',
              turnsRemaining: skill.duration ?? 2,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `BACK ROW +${Math.round(scaled.buffMagnitude * 100)}% EVA`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          if (targetRetreatRow !== act.row) {
            logs.push({
              id: nextId('log'),
              round,
              actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
              actorSide: act.side,
              tag: 'SKILL',
              templateKey: 'log.unitMovesRow',
              params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), row: targetRetreatRow },
            });
          }
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'buff_speed': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'spd_up',
              turnsRemaining: skill.duration ?? 3,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: `SPD +${Math.round(scaled.buffMagnitude * 100)}%`,
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'evade_all_round': {
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'evade_all',
              turnsRemaining: skill.duration ?? 1,
              sourceSkillId: skill.id,
            }),
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'EVADE ALL',
            tone: 'evade',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'evade',
          };
        }

        case 'berserker_buff': {
          let nextSt = addOrRefreshStatus(act.statuses, {
            type: 'atk_up',
            turnsRemaining: skill.duration ?? 3,
            magnitude: scaled.buffMagnitude, // +60% ATK
            sourceSkillId: skill.id,
          });
          nextSt = addOrRefreshStatus(nextSt, {
            type: 'spd_up',
            turnsRemaining: skill.duration ?? 3,
            magnitude: scaled.secondaryMagnitude || 0.4, // +40% SPD
            sourceSkillId: skill.id,
          });
          nextSt = addOrRefreshStatus(nextSt, {
            type: 'def_down',
            turnsRemaining: skill.duration ?? 3,
            magnitude: skill.secondaryRatio ?? 0.3, // -30% DEF
            sourceSkillId: skill.id,
          });
          nextUnits[actorIdx] = { ...act, statuses: nextSt };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'REDLINE FURY!',
            tone: 'crit',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'heavy',
          };
        }

        // ---- CHARGE SHOT (2-turn striker skill) ----
        case 'charge_attack': {
          const opp = getTargetableOpponents(nextUnits, act.side, act.detectsStealth);
          const lockedTarget = opp.find((u) => u.id === targetId) ?? opp[0];
          nextUnits[actorIdx] = {
            ...act,
            statuses: addOrRefreshStatus(act.statuses, {
              type: 'charging',
              turnsRemaining: 2,
              sourceSkillId: skill.id,
              targetId: lockedTarget?.id,
            }),
            animState: 'casting',
          };
          popups.push({
            id: nextId('pop'),
            unitId: act.id,
            text: 'CHARGING...',
            tone: 'buff',
          });
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(nextUnits[actorIdx], 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.charging',
            params: { actor: displayUnitName(nextUnits[actorIdx], 'ally'), skillId: skill.id },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: null,
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        // ---- OFFENSIVE MULTI / SPLASH / AOE / SINGLE SKILLS ----
        case 'multi_attack': {
          const opp = getTargetableOpponents(nextUnits, act.side, act.detectsStealth);
          const targets = opp.slice(0, skill.maxTargets ?? 3);
          const dmgMult = getEffectiveAttackDamageMult(act, true);
          const rawPower = act.derived.attackPower * 2.15 * scaled.powerMultiplier * dmgMult;
          const targetSlotIndices: number[] = [];

          for (const enemy of targets) {
            const eIdx = nextUnits.findIndex((u) => u.id === enemy.id);
            if (!nextUnits[eIdx]?.alive) continue;
            targetSlotIndices.push(getSlotIndex(units, enemy.id));
            const res = applyDamageToUnit(
              nextUnits,
              nextUnits[actorIdx],
              nextUnits[eIdx],
              rawPower,
              {
                round,
                actionMeta: { skillId: skill.id, hitIndex: 1, totalHits: 1 },
                tag: 'SKILL',
                adminConfig,
                rng,
                events,
              }
            );
            nextUnits[actorIdx] = res.attackerAfter;
            nextUnits[eIdx] = res.targetAfter;
            logs.push(...res.logs);
            popups.push(...res.popups);
            if (res.destroyed) destroyedUnitIds.push(enemy.id);
            if (res.counteredAttackerKilled) destroyedUnitIds.push(act.id);
          }

          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'laser',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side === 'ally' ? 'enemy' : 'ally',
              toSlotIndices: targetSlotIndices,
              accentHex: cls.accentHex,
            },
            destroyedUnitIds,
            soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'heavy',
          };
        }

        case 'splash_attack': {
          const opp = getTargetableOpponents(nextUnits, act.side, act.detectsStealth);
          const chosen = opp.find((u) => u.id === targetId) ?? opp[0];
          const targetSlotIndices: number[] = [];
          if (chosen) {
            const cIdx = nextUnits.findIndex((u) => u.id === chosen.id);
            const cSlot = getSlotIndex(units, chosen.id);
            targetSlotIndices.push(cSlot);
            const dmgMult = getEffectiveAttackDamageMult(act, true);
            const mainRaw = act.derived.attackPower * 2.15 * scaled.powerMultiplier * dmgMult;
            const res = applyDamageToUnit(
              nextUnits,
              nextUnits[actorIdx],
              nextUnits[cIdx],
              mainRaw,
              {
                round,
                actionMeta: { skillId: skill.id, hitIndex: 1, totalHits: 1 },
                tag: 'SKILL',
                adminConfig,
                rng,
                events,
              }
            );
            nextUnits[actorIdx] = res.attackerAfter;
            nextUnits[cIdx] = res.targetAfter;
            logs.push(...res.logs);
            popups.push(...res.popups);
            if (res.destroyed) destroyedUnitIds.push(chosen.id);
            if (res.counteredAttackerKilled) destroyedUnitIds.push(act.id);

            // 50% splash to adjacent enemy units in the same formation row (col - 1, col + 1)
            const splashRaw = mainRaw * (skill.secondaryRatio ?? 0.5);
            const adjacentTargets = getAdjacentUnits(nextUnits, chosen);
            for (const adj of adjacentTargets) {
              if (!adj.alive) continue;
              const aIdx = nextUnits.findIndex((u) => u.id === adj.id);
              const adjSlot = getSlotIndex(units, adj.id);
              targetSlotIndices.push(adjSlot);
              const sRes = applyDamageToUnit(
                nextUnits,
                nextUnits[actorIdx],
                nextUnits[aIdx],
                splashRaw,
                {
                  round,
                  actionMeta: { skillId: skill.id, hitIndex: 1, totalHits: 1 },
                  tag: 'SKILL',
                  isSplash: true,
                  adminConfig,
                  rng,
                  events,
                }
              );
              nextUnits[actorIdx] = sRes.attackerAfter;
              nextUnits[aIdx] = sRes.targetAfter;
              logs.push(...sRes.logs);
              popups.push(...sRes.popups);
              if (sRes.destroyed) destroyedUnitIds.push(adj.id);
            }
          }

          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'missile',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side === 'ally' ? 'enemy' : 'ally',
              toSlotIndices: targetSlotIndices,
              accentHex: '#F59E0B',
            },
            destroyedUnitIds,
            soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'heavy',
          };
        }

        case 'aoe_elite_attack': {
          const allEnemies = nextUnits.filter(
            (u) => u.side !== act.side && u.alive
          );
          const dmgMult = getEffectiveAttackDamageMult(act, true);
          const rawPower =
            act.derived.attackPower * 2.15 * scaled.powerMultiplier * dmgMult;
          const targetSlotIndices: number[] = [];

          for (const enemy of allEnemies) {
            const eIdx = nextUnits.findIndex((u) => u.id === enemy.id);
            targetSlotIndices.push(getSlotIndex(units, enemy.id));
            const res = applyDamageToUnit(
              nextUnits,
              nextUnits[actorIdx],
              nextUnits[eIdx],
              rawPower,
              {
                round,
                actionMeta: { skillId: skill.id, hitIndex: 1, totalHits: 1 },
                tag: 'SKILL',
                adminConfig,
                rng,
                events,
              }
            );
            nextUnits[actorIdx] = res.attackerAfter;
            nextUnits[eIdx] = res.targetAfter;
            logs.push(...res.logs);
            popups.push(...res.popups);
            if (res.destroyed) destroyedUnitIds.push(enemy.id);
          }

          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'missile',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side === 'ally' ? 'enemy' : 'ally',
              toSlotIndices: targetSlotIndices,
              accentHex: '#F59E0B',
            },
            destroyedUnitIds,
            soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'heavy',
          };
        }

        case 'attack_slow':
        case 'attack_shield_break':
        case 'attack_pierce':
        case 'pierce_all_elite': {
          const opp = getTargetableOpponents(nextUnits, act.side, act.detectsStealth);
          const chosen = opp.find((u) => u.id === targetId) ?? opp[0];
          if (chosen) {
            const cIdx = nextUnits.findIndex((u) => u.id === chosen.id);
            const dmgMult = getEffectiveAttackDamageMult(act, true);
            const rawPower =
              act.derived.attackPower * 2.15 * scaled.powerMultiplier * dmgMult;

            const res = applyDamageToUnit(
              nextUnits,
              nextUnits[actorIdx],
              nextUnits[cIdx],
              rawPower,
              {
                defensePierce:
                  skill.effectKind === 'attack_pierce'
                    ? skill.secondaryRatio ?? 0.3
                    : 0,
                ignoreDef: skill.effectKind === 'pierce_all_elite',
                round,
                actionMeta: { skillId: skill.id, hitIndex: 1, totalHits: 1 },
                tag: 'SKILL',
                adminConfig,
                rng,
                events,
              }
            );
            nextUnits[actorIdx] = res.attackerAfter;
            let targetAfter = res.targetAfter;
            logs.push(...res.logs);
            popups.push(...res.popups);
            if (res.destroyed) {
              destroyedUnitIds.push(chosen.id);
            } else if (!res.evaded) {
              if (skill.effectKind === 'attack_slow') {
                const st = tryInflictStatus(
                  targetAfter,
                  {
                    type: 'slow',
                    turnsRemaining: skill.duration ?? 2,
                    sourceSkillId: skill.id,
                  },
                  1.0,
                  displayUnitName(nextUnits[actorIdx], 'ally'),
                  round,
                  rng,
                  events,
                  act.id
                );
                targetAfter = st.targetAfter;
                logs.push(...st.logs);
                popups.push(...st.popups);
              } else if (skill.effectKind === 'attack_shield_break') {
                // shield sunder: applies Khiên nứt via shared helper after damage
                const crackRes = applyShieldCracked(
                  targetAfter,
                  sanitizeShieldCrackedTurns(adminConfig?.shieldCrackedTurns),
                  {
                    actorId: act.id,
                    actorName: act.name,
                    actorLogName: displayUnitName(nextUnits[actorIdx], 'ally'),
                    skillId: skill.id,
                    round,
                    magnitude: sanitizeShieldCrackedMult(
                      adminConfig?.shieldCrackedMult
                    ),
                    events,
                  }
                );
                targetAfter = crackRes.targetAfter;
                logs.push(...crackRes.logs);
                popups.push(...crackRes.popups);
              }
            }
            nextUnits[cIdx] = targetAfter;
            if (res.counteredAttackerKilled) destroyedUnitIds.push(act.id);

            return {
              updatedUnits: nextUnits,
              logEntries: logs,
              popups,
              fxEvent: {
                id: nextId('fx'),
                kind:
                  skill.effectKind === 'pierce_all_elite' ? 'railgun' : 'laser',
                fromSide: act.side,
                fromSlotIndex,
                toSide: chosen.side,
                toSlotIndices: [getSlotIndex(units, chosen.id)],
                accentHex: cls.accentHex,
              },
              destroyedUnitIds,
              soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'heavy',
            };
          }
          break;
        }

        case 'silence_target': {
          const opp = getTargetableOpponents(nextUnits, act.side, act.detectsStealth);
          const chosen = opp.find((u) => u.id === targetId) ?? opp[0];
          if (chosen) {
            const cIdx = nextUnits.findIndex((u) => u.id === chosen.id);
            const st = tryInflictStatus(
              nextUnits[cIdx],
              {
                type: 'silence',
                turnsRemaining: skill.duration ?? 2,
                sourceSkillId: skill.id,
              },
              1.0,
              displayUnitName(act, 'ally'),
              round,
              rng,
              events,
              act.id
            );
            nextUnits[cIdx] = st.targetAfter;
            logs.push(...st.logs);
            popups.push(...st.popups);
            return {
              updatedUnits: nextUnits,
              logEntries: logs,
              popups,
              fxEvent: {
                id: nextId('fx'),
                kind: 'laser',
                fromSide: act.side,
                fromSlotIndex,
                toSide: chosen.side,
                toSlotIndices: [getSlotIndex(units, chosen.id)],
                accentHex: '#A855F7',
              },
              destroyedUnitIds,
              soundCue: 'shield',
            };
          }
          break;
        }

        // ---- SUPPORT SKILLS ----
        case 'scan_reveal': {
          const enemies = nextUnits.filter(
            (u) => u.side !== act.side && u.alive
          );
          const stealthedIndices: number[] = [];
          for (let i = 0; i < enemies.length; i++) {
            const eIdx = nextUnits.findIndex((u) => u.id === enemies[i].id);
            if (eIdx !== -1 && hasStatus(nextUnits[eIdx], 'stealth')) {
              stealthedIndices.push(eIdx);
            }
          }
          for (let i = stealthedIndices.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = stealthedIndices[i];
            stealthedIndices[i] = stealthedIndices[j];
            stealthedIndices[j] = tmp;
          }
          const detectLimit = computeLidarDetectCount(
            skillLv,
            adminConfig?.stealth,
            getEffectiveSkillMaxLevel(adminConfig)
          );
          const revealedUnitIds = new Set<string>(
            stealthedIndices
              .slice(0, detectLimit)
              .map((idx) => nextUnits[idx].id)
          );

          let revealedCount = 0;
          const revealedNames: string[] = [];
          const slotIndices: number[] = [];
          for (const enemy of enemies) {
            const eIdx = nextUnits.findIndex((u) => u.id === enemy.id);
            slotIndices.push(getSlotIndex(units, enemy.id));
            let stList = nextUnits[eIdx].statuses;
            const shouldReveal = revealedUnitIds.has(enemy.id);
            if (shouldReveal) {
              stList = removeStatus(stList, 'stealth');
              revealedCount += 1;
              revealedNames.push(enemy.name);
              popups.push({
                id: nextId('pop'),
                unitId: enemy.id,
                text: 'REVEALED!',
                tone: 'status',
              });
            }
            stList = addOrRefreshStatus(stList, {
              type: 'vulnerable',
              turnsRemaining: skill.duration ?? 2,
              magnitude: scaled.buffMagnitude,
              sourceSkillId: skill.id,
            });
            nextUnits[eIdx] = {
              ...nextUnits[eIdx],
              statuses: stList,
              ...(shouldReveal ? { revealedThisRound: true } : {}),
            };
            popups.push({
              id: nextId('pop'),
              unitId: enemy.id,
              text: `VULN +${Math.round(scaled.buffMagnitude * 100)}%`,
              tone: 'status',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'STATUS',
            templateKey:
              revealedNames.length > 0 ? 'log.scanReveal' : 'log.scanRevealNone',
            params: {
              actor: displayUnitName(act, 'ally'),
              skillId: skill.id,
              revealed: revealedCount,
              ...(revealedNames.length > 0
                ? { revealedNames: revealedNames.join(', ') }
                : {}),
            },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'railgun',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side === 'ally' ? 'enemy' : 'ally',
              toSlotIndices: slotIndices,
              accentHex: '#10B981',
            },
            destroyedUnitIds,
            soundCue: 'shield',
          };
        }

        case 'heal_single': {
          const allies = nextUnits.filter((u) => u.side === act.side && u.alive);
          const chosenAlly =
            allies.find((a) => a.id === targetId) ??
            [...allies].sort(
              (a, b) => a.hp / a.derived.maxHp - b.hp / b.derived.maxHp
            )[0];
          if (chosenAlly) {
            const aIdx = nextUnits.findIndex((u) => u.id === chosenAlly.id);
            const healPowerMult = getCasterHealPowerMult(act);
            const healRecvMult = getTargetHealReceivedMult(chosenAlly);
            const rawHeal = Math.round(
              chosenAlly.derived.maxHp *
                scaled.buffMagnitude *
                healPowerMult *
                healRecvMult
            );
            const missingHp = Math.max(0, chosenAlly.derived.maxHp - chosenAlly.hp);
            const healAmt = Math.min(missingHp, rawHeal);
            const overheal = Math.max(0, rawHeal - missingHp);
            const overhealPct = act.derived?.overhealToShieldPct ?? 0;
            const shieldBlocked =
              (chosenAlly.id === act.id && shieldBreakAtTurnStart) ||
              chosenAlly.statuses.some(
                (s) => s.type === 'shield_break' && s.turnsRemaining > 0
              );
            const shieldRoom = Math.max(
              0,
              chosenAlly.derived.maxShield - chosenAlly.shield
            );
            const perHealCap = Math.round(chosenAlly.derived.maxShield * 0.2);
            const overflowShield =
              !shieldBlocked && overheal > 0 && overhealPct > 0
                ? Math.min(
                    shieldRoom,
                    perHealCap,
                    Math.round((overheal * overhealPct) / 100)
                  )
                : 0;
            nextUnits[aIdx] = {
              ...chosenAlly,
              hp: chosenAlly.hp + healAmt,
              shield: chosenAlly.shield + overflowShield,
              animState: 'shielded',
            };
            if (healAmt > 0) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: chosenAlly.id,
                type: 'heal',
                amount: healAmt,
                skillId: skill.id,
              });
            }
            if (overflowShield > 0) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: chosenAlly.id,
                type: 'shield_grant',
                amount: overflowShield,
                skillId: skill.id,
              });
            }
            popups.push({
              id: nextId('pop'),
              unitId: chosenAlly.id,
              text: `+${healAmt} HP`,
              tone: 'heal',
            });
            if (overflowShield > 0) {
              popups.push({
                id: nextId('pop'),
                unitId: chosenAlly.id,
                text: `+${overflowShield} SHD`,
                tone: 'shield',
              });
            }
            logs.push({
              id: nextId('log'),
              round,
              actorName: displayUnitName(act, 'ally'),
              actorSide: act.side,
              tag: 'HEAL',
              templateKey: 'log.healSingle',
              params: {
                actor: displayUnitName(act, 'ally'),
                target: displayUnitName(chosenAlly, 'ally'),
                skillId: skill.id,
                amount: healAmt,
                ...(overflowShield > 0 ? { overflowShield } : {}),
              },
            });
            return {
              updatedUnits: nextUnits,
              logEntries: logs,
              popups,
              fxEvent: {
                id: nextId('fx'),
                kind: 'heal',
                tone: 'heal',
                fromSide: act.side,
                fromSlotIndex,
                toSide: act.side,
                toSlotIndices: [getSlotIndex(units, chosenAlly.id)],
                accentHex: '#10B981',
              },
              destroyedUnitIds,
              soundCue: 'heal',
            };
          }
          break;
        }

        case 'energize_single': {
          const allies = nextUnits.filter((u) => u.side === act.side && u.alive);
          const chosenAlly =
            allies.find((a) => a.id === targetId) ??
            [...allies].sort((a, b) => a.sp - b.sp)[0];
          if (chosenAlly) {
            const aIdx = nextUnits.findIndex((u) => u.id === chosenAlly.id);
            const spGain = Math.min(
              chosenAlly.derived.maxSp - chosenAlly.sp,
              scaled.spAmount || 20
            );
            nextUnits[aIdx] = {
              ...chosenAlly,
              sp: chosenAlly.sp + spGain,
              animState: 'shielded',
            };
            popups.push({
              id: nextId('pop'),
              unitId: chosenAlly.id,
              text: `+${spGain} SP`,
              tone: 'buff',
            });
            logs.push({
              id: nextId('log'),
              round,
              actorName: displayUnitName(act, 'ally'),
              actorSide: act.side,
              tag: 'HEAL',
              templateKey: 'log.energize',
              params: {
                actor: displayUnitName(act, 'ally'),
                target: displayUnitName(chosenAlly, 'ally'),
                skillId: skill.id,
                amount: spGain,
              },
            });
            return {
              updatedUnits: nextUnits,
              logEntries: logs,
              popups,
              fxEvent: {
                id: nextId('fx'),
                kind: 'heal',
                tone: 'sp',
                fromSide: act.side,
                fromSlotIndex,
                toSide: act.side,
                toSlotIndices: [getSlotIndex(units, chosenAlly.id)],
                accentHex: '#38BDF8',
              },
              destroyedUnitIds,
              soundCue: 'heal',
            };
          }
          break;
        }

        case 'sp_transfer': {
          const transfer = resolveSpTransfer(
            nextUnits,
            act.id,
            skillLv,
            adminConfig?.fluxTransfer,
            transferCount,
            round,
            nextId,
            skill.id,
            getEffectiveSkillMaxLevel(adminConfig)
          );
          popups.push(...transfer.popups);
          logs.push(transfer.logEntry);
          const toSlotIndices = transfer.recipientIds.map((id) =>
            getSlotIndex(units, id)
          );
          return {
            updatedUnits: transfer.updatedUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'sp',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices,
              accentHex: '#38BDF8',
            },
            destroyedUnitIds,
            soundCue: 'heal',
          };
        }

        case 'heal_field_hot': {
          const slotIndices: number[] = [];
          const healPowerMult = getCasterHealPowerMult(act);
          const effectiveHotMagnitude = Number(
            (scaled.buffMagnitude * healPowerMult).toFixed(4)
          );
          for (let i = 0; i < nextUnits.length; i++) {
            const ally = nextUnits[i];
            if (ally.side !== act.side || !ally.alive) continue;
            slotIndices.push(getSlotIndex(units, ally.id));
            nextUnits[i] = {
              ...ally,
              statuses: addOrRefreshStatus(ally.statuses, {
                type: 'regen_hp',
                turnsRemaining: skill.duration ?? 3,
                magnitude: effectiveHotMagnitude,
                sourceSkillId: skill.id,
              }),
              animState: ally.id === act.id ? 'casting' : 'shielded',
            };
            popups.push({
              id: nextId('pop'),
              unitId: ally.id,
              text: `REGEN ${Math.round(effectiveHotMagnitude * 100)}%`,
              tone: 'heal',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'HEAL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(act, 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'heal',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices: slotIndices,
              accentHex: '#10B981',
            },
            destroyedUnitIds,
            soundCue: 'heal',
          };
        }

        case 'energize_shield_field': {
          let totalRestored = 0;
          const slotIndices: number[] = [];
          for (let i = 0; i < nextUnits.length; i++) {
            const ally = nextUnits[i];
            if (ally.side !== act.side || !ally.alive) continue;
            slotIndices.push(getSlotIndex(units, ally.id));
            const spGain = Math.min(
              ally.derived.maxSp - ally.sp,
              scaled.spAmount || 10
            );
            const shieldBlocked =
              (ally.id === act.id && shieldBreakAtTurnStart) ||
              hasStatus(ally, 'shield_break');
            const shieldPowerMult = getCasterShieldPowerMult(act);
            const shdGain = shieldBlocked
              ? 0
              : Math.min(
                  ally.derived.maxShield - ally.shield,
                  Math.round(
                    ally.derived.maxShield *
                      (scaled.buffMagnitude || 0.25) *
                      shieldPowerMult
                  )
                );
            totalRestored += spGain + shdGain;
            nextUnits[i] = {
              ...ally,
              sp: ally.sp + spGain,
              shield: ally.shield + shdGain,
              animState: ally.id === act.id ? 'casting' : 'shielded',
            };
            if (shdGain > 0) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: ally.id,
                type: 'shield_grant',
                amount: shdGain,
                skillId: skill.id,
              });
            }
            popups.push({
              id: nextId('pop'),
              unitId: ally.id,
              text: `+${spGain} SP +${shdGain} SHD`,
              tone: 'heal',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'HEAL',
            templateKey: 'log.healSquad',
            params: {
              actor: displayUnitName(act, 'ally'),
              skillId: skill.id,
              spCost: usability.spCost,
              total: totalRestored,
            },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'shield',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices: slotIndices,
              accentHex: '#38BDF8',
            },
            destroyedUnitIds,
            soundCue: 'heal',
          };
        }

        case 'team_atk_up':
        case 'team_def_up':
        case 'team_eva_up': {
          const stType: StatusEffectType =
            skill.effectKind === 'team_atk_up'
              ? 'atk_up'
              : skill.effectKind === 'team_def_up'
              ? 'def_up'
              : 'eva_up';
          const shortTag =
            stType === 'atk_up' ? 'ATK' : stType === 'def_up' ? 'DEF' : 'EVA';
          const slotIndices: number[] = [];
          for (let i = 0; i < nextUnits.length; i++) {
            const ally = nextUnits[i];
            if (ally.side !== act.side || !ally.alive) continue;
            slotIndices.push(getSlotIndex(units, ally.id));
            nextUnits[i] = {
              ...ally,
              statuses: addOrRefreshStatus(ally.statuses, {
                type: stType,
                turnsRemaining: skill.duration ?? 3,
                magnitude: scaled.buffMagnitude,
                sourceSkillId: skill.id,
              }),
              animState: ally.id === act.id ? 'casting' : 'shielded',
            };
            popups.push({
              id: nextId('pop'),
              unitId: ally.id,
              text: `${shortTag} +${Math.round(scaled.buffMagnitude * 100)}%`,
              tone: 'buff',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'SKILL',
            templateKey: 'log.buffApplied',
            params: { actor: displayUnitName(act, 'ally'), skillId: skill.id, spCost: usability.spCost },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'buff',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices: slotIndices,
              accentHex: '#F59E0B',
            },
            destroyedUnitIds,
            soundCue: 'defend',
          };
        }

        case 'invincible_ally': {
          const allies = nextUnits.filter((u) => u.side === act.side && u.alive);
          const chosenAlly =
            allies.find((a) => a.id === targetId) ??
            [...allies].sort(
              (a, b) => a.hp / a.derived.maxHp - b.hp / b.derived.maxHp
            )[0];
          if (chosenAlly) {
            const aIdx = nextUnits.findIndex((u) => u.id === chosenAlly.id);
            nextUnits[aIdx] = {
              ...chosenAlly,
              statuses: addOrRefreshStatus(chosenAlly.statuses, {
                type: 'invincible',
                turnsRemaining: skill.duration ?? 1,
                sourceSkillId: skill.id,
              }),
              animState: 'shielded',
            };
            popups.push({
              id: nextId('pop'),
              unitId: chosenAlly.id,
              text: 'INVINCIBLE',
              tone: 'shield',
            });
            logs.push({
              id: nextId('log'),
              round,
              actorName: displayUnitName(act, 'ally'),
              actorSide: act.side,
              tag: 'SKILL',
              templateKey: 'log.buffApplied',
              params: { actor: displayUnitName(act, 'ally'), skillId: skill.id, spCost: usability.spCost },
            });
            return {
              updatedUnits: nextUnits,
              logEntries: logs,
              popups,
              fxEvent: {
                id: nextId('fx'),
                kind: 'heal',
                tone: 'buff',
                fromSide: act.side,
                fromSlotIndex,
                toSide: act.side,
                toSlotIndices: [getSlotIndex(units, chosenAlly.id)],
                accentHex: '#FBBF24',
              },
              destroyedUnitIds,
              soundCue: 'shield',
            };
          }
          break;
        }

        case 'purify_team': {
          const slotIndices: number[] = [];
          for (let i = 0; i < nextUnits.length; i++) {
            const ally = nextUnits[i];
            if (ally.side !== act.side || !ally.alive) continue;
            slotIndices.push(getSlotIndex(units, ally.id));
            const hadDebuff = ally.statuses.some((s) => DEBUFF_TYPES.has(s.type));
            nextUnits[i] = {
              ...ally,
              statuses: ally.statuses.filter((s) => !DEBUFF_TYPES.has(s.type)),
              animState: ally.id === act.id ? 'casting' : 'shielded',
            };
            if (hadDebuff) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: ally.id,
                type: 'cleanse',
                skillId: skill.id,
              });
            }
            popups.push({
              id: nextId('pop'),
              unitId: ally.id,
              text: 'PURIFIED',
              tone: 'heal',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'STATUS',
            templateKey: 'log.statusCleansed',
            params: { actor: displayUnitName(act, 'ally') },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'buff',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices: slotIndices,
              accentHex: '#10B981',
            },
            destroyedUnitIds,
            soundCue: 'heal',
          };
        }

        case 'full_recovery_elite': {
          let totalRestored = 0;
          const slotIndices: number[] = [];
          for (let i = 0; i < nextUnits.length; i++) {
            const ally = nextUnits[i];
            if (ally.side !== act.side || !ally.alive) continue;
            slotIndices.push(getSlotIndex(units, ally.id));
            const shieldBlocked =
              (ally.id === act.id && shieldBreakAtTurnStart) ||
              hasStatus(ally, 'shield_break');
            const hpGain = ally.derived.maxHp - ally.hp;
            const shdGain = shieldBlocked ? 0 : ally.derived.maxShield - ally.shield;
            const hadDebuff = ally.statuses.some((s) => DEBUFF_TYPES.has(s.type));
            totalRestored += hpGain + shdGain;
            nextUnits[i] = {
              ...ally,
              hp: ally.derived.maxHp,
              shield: ally.shield + shdGain,
              statuses: ally.statuses.filter((s) => !DEBUFF_TYPES.has(s.type)),
              animState: ally.id === act.id ? 'casting' : 'shielded',
            };
            if (hpGain > 0) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: ally.id,
                type: 'heal',
                amount: hpGain,
                skillId: skill.id,
              });
            }
            if (shdGain > 0) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: ally.id,
                type: 'shield_grant',
                amount: shdGain,
                skillId: skill.id,
              });
            }
            if (hadDebuff) {
              events.push({
                id: nextId('ev'),
                round,
                turn: 0,
                actorId: act.id,
                targetId: ally.id,
                type: 'cleanse',
                skillId: skill.id,
              });
            }
            popups.push({
              id: nextId('pop'),
              unitId: ally.id,
              text: 'FULL RECOVERY',
              tone: 'heal',
            });
          }
          logs.push({
            id: nextId('log'),
            round,
            actorName: displayUnitName(act, 'ally'),
            actorSide: act.side,
            tag: 'HEAL',
            templateKey: 'log.healSquad',
            params: {
              actor: displayUnitName(act, 'ally'),
              skillId: skill.id,
              spCost: usability.spCost,
              total: totalRestored,
            },
          });
          return {
            updatedUnits: nextUnits,
            logEntries: logs,
            popups,
            fxEvent: {
              id: nextId('fx'),
              kind: 'heal',
              tone: 'heal',
              fromSide: act.side,
              fromSlotIndex,
              toSide: act.side,
              toSlotIndices: slotIndices,
              accentHex: '#10B981',
            },
            destroyedUnitIds,
            soundCue: 'heal',
          };
        }

        case 'spec': {
          const livingAllies = nextUnits.filter(
            (u) => u.side === act.side && u.alive
          );
          const hasSpecKind = (k: string) =>
            Boolean(skill.effects?.some((e) => e.kind === k));
          let targets: CombatUnit[] = [];
          if (skill.targetType === 'self') {
            targets = [act];
          } else if (skill.targetType === 'all_allies') {
            targets = livingAllies;
          } else if (skill.targetType === 'single_ally') {
            const explicit = targetId
              ? livingAllies.find((a) => a.id === targetId)
              : undefined;
            if (explicit) {
              targets = [explicit];
            } else if (
              hasSpecKind('restore_shield_pct') &&
              !hasSpecKind('heal_hp_pct')
            ) {
              const eligible = livingAllies
                .filter(
                  (a) =>
                    a.derived.maxShield > 0 && !hasStatus(a, 'shield_break')
                )
                .sort(
                  (a, b) =>
                    a.shield / Math.max(1, a.derived.maxShield) -
                      b.shield / Math.max(1, b.derived.maxShield) ||
                    a.id.localeCompare(b.id)
                );
              const fallback =
                eligible[0] ??
                [...livingAllies].sort(
                  (a, b) =>
                    a.shield / Math.max(1, a.derived.maxShield) -
                      b.shield / Math.max(1, b.derived.maxShield) ||
                    a.id.localeCompare(b.id)
                )[0];
              if (fallback) targets = [fallback];
            } else {
              const lowest = [...livingAllies].sort(
                (a, b) =>
                  a.hp / Math.max(1, a.derived.maxHp) -
                    b.hp / Math.max(1, b.derived.maxHp) ||
                  a.id.localeCompare(b.id)
              )[0];
              if (lowest) targets = [lowest];
            }
          } else {
            const enemies = getValidEnemyTargets(
              nextUnits,
              act,
              'skill',
              skill.id,
              adminConfig
            );
            if (skill.targetType === 'single_enemy') {
              const chosen =
                (targetId
                  ? enemies.find((e) => e.id === targetId)
                  : undefined) ?? enemies[0];
              if (chosen) targets = [chosen];
            } else if (skill.targetType === 'multi_enemy') {
              const primary = targetId
                ? enemies.find((e) => e.id === targetId)
                : undefined;
              const ordered = primary
                ? [primary, ...enemies.filter((e) => e.id !== primary.id)]
                : enemies;
              targets = ordered.slice(0, skill.maxTargets ?? 3);
            } else {
              targets = enemies;
            }
          }

          const specRes = resolveSkillSpecs(act, skill, targets, scaled, {
            units: nextUnits,
            round,
            spCost: usability.spCost,
            adminConfig,
            rng,
            shieldBreakAtTurnStart,
            fromSlotIndex,
            getSlotIndex,
            nextId,
            events,
            popups,
            logs,
            destroyedUnitIds,
            applyDamageToUnit,
          });
          return {
            updatedUnits: specRes.updatedUnits,
            logEntries: specRes.logEntries,
            popups: specRes.popups,
            fxEvent: specRes.fxEvent,
            destroyedUnitIds: specRes.destroyedUnitIds,
            soundCue: specRes.soundCue,
          };
        }
      }
    } else if (usability?.reason === 'silenced') {
      logs.push({
        id: nextId('log'),
        round,
        actorName: displayUnitName(actor, 'ally'),
        actorSide: actor.side,
        tag: 'STATUS',
        templateKey: 'log.silencedBlocked',
        params: { actor: displayUnitName(actor, 'ally') },
      });
    }
  }

  // ---- 3. BASIC ATTACK ACTION ----
  const spGain = Math.min(
    actor.derived.maxSp - actor.sp,
    COMBAT_FORMULAS.attackSpGain
  );
  nextUnits[actorIdx] = {
    ...actor,
    sp: actor.sp + spGain,
    animState: 'attacking',
  };

  const opponents = getValidEnemyTargets(nextUnits, nextUnits[actorIdx], 'attack');
  const chosenTarget = opponents.find((u) => u.id === targetId) ?? opponents[0];

  if (!chosenTarget) {
    return {
      updatedUnits: nextUnits,
      logEntries: logs,
      popups,
      fxEvent: null,
      destroyedUnitIds,
      soundCue: 'laser',
    };
  }

  const targetIdx = nextUnits.findIndex((u) => u.id === chosenTarget.id);
  const targetSlotIdx = getSlotIndex(units, chosenTarget.id);
  const dmgMult = getEffectiveAttackDamageMult(nextUnits[actorIdx], false);
  const rawAttackPower = actor.derived.attackPower * 2.15 * dmgMult;

  events.push({
    id: nextId('ev'),
    round,
    turn: 0,
    actorId: actor.id,
    targetId: chosenTarget.id,
    type: 'attack',
  });

  const res = applyDamageToUnit(
    nextUnits,
    nextUnits[actorIdx],
    chosenTarget,
    rawAttackPower,
    {
      round,
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      adminConfig,
      rng,
      events,
    }
  );
  nextUnits[actorIdx] = res.attackerAfter;
  nextUnits[targetIdx] = res.targetAfter;
  logs.push(...res.logs);
  popups.push(...res.popups);
  if (res.destroyed) destroyedUnitIds.push(chosenTarget.id);
  if (res.counteredAttackerKilled) destroyedUnitIds.push(actor.id);

  // Enemy Archetype basic attack status chance
  if (!res.evaded && nextUnits[targetIdx].alive && actor.archetype) {
    const archDef = ENEMY_ARCHETYPE_DEFS[actor.archetype];
    if (archDef.inflictsStatus && archDef.statusChance) {
      if (archDef.inflictsStatus === 'shield_cracked') {
        if (rng() <= archDef.statusChance * 0.55) {
          const crackRes = applyShieldCracked(
            nextUnits[targetIdx],
            sanitizeShieldCrackedTurns(adminConfig?.shieldCrackedTurns),
            {
              actorId: actor.id,
              actorName: actor.name,
              actorLogName: displayUnitName(nextUnits[actorIdx], 'ally'),
              round,
              magnitude: sanitizeShieldCrackedMult(
                adminConfig?.shieldCrackedMult
              ),
              events,
            }
          );
          nextUnits[targetIdx] = crackRes.targetAfter;
          logs.push(...crackRes.logs);
          popups.push(...crackRes.popups);
        }
      } else {
        const st = tryInflictStatus(
          nextUnits[targetIdx],
          {
            type: archDef.inflictsStatus,
            turnsRemaining: 2,
            sourceId: actor.id,
            sourceName: actor.name,
          },
          archDef.statusChance * 0.55,
          displayUnitName(nextUnits[actorIdx], 'ally'),
          round,
          rng,
          events,
          actor.id
        );
        nextUnits[targetIdx] = st.targetAfter;
        logs.push(...st.logs);
        popups.push(...st.popups);
      }
    }
  }

  // Splash damage trait (from equipped weapon/reactor) hits adjacent formation units
  const fxTargetSlots = [targetSlotIdx];
  if (!res.evaded && actor.derived.splashPct > 0 && res.damageDealt > 0) {
    const splashDmg = Math.max(
      4,
      Math.round((res.damageDealt * actor.derived.splashPct) / 100)
    );
    const adjacentTargets = getAdjacentUnits(nextUnits, chosenTarget);
    for (const otherOpponent of adjacentTargets) {
      if (!otherOpponent.alive) continue;
      const oIdx = nextUnits.findIndex((u) => u.id === otherOpponent.id);
      fxTargetSlots.push(getSlotIndex(units, otherOpponent.id));
      const actualSplash =
        (adminConfig?.godMode && otherOpponent.isPlayer) ||
        hasStatus(otherOpponent, 'invincible')
          ? 0
          : splashDmg;
      const splashDmgRes = applyShieldThenHull(otherOpponent, actualSplash);
      const nextShd = splashDmgRes.nextShield;
      const nextHp = splashDmgRes.nextHp;
      const splashAbsorbed = splashDmgRes.shieldLost;
      const splashHpDmg = splashDmgRes.hullDamage;
      const splashKo = nextHp <= 0;

      let nextSplashStatuses = splashKo ? [] : otherOpponent.statuses;
      let nextSplashHits = otherOpponent.hitsSinceOwnTurn;
      if (!splashKo && splashDmgRes.brokeNow) {
        nextSplashStatuses = removeStatus(nextSplashStatuses, 'shield_cracked');
      }
      if (shieldRegenCfg.enabled) {
        if (actor.side !== otherOpponent.side && (splashAbsorbed > 0 || splashHpDmg > 0)) {
          nextSplashHits = getUnitHitsSinceOwnTurn(otherOpponent) + 1;
        }
        if (!splashKo && splashDmgRes.brokeNow) {
          nextSplashStatuses = addOrRefreshStatus(nextSplashStatuses, {
            type: 'shield_break',
            turnsRemaining: shieldRegenCfg.restartTurns,
            isDebuff: true,
            sourceName: actor.name,
          });
          events.push({
            id: nextId('ev'),
            round,
            turn: 0,
            actorId: actor.id,
            targetId: otherOpponent.id,
            type: 'status_applied',
            statusId: 'shield_break',
            flags: { isDebuff: true },
          });
        }
      }

      nextUnits[oIdx] = {
        ...otherOpponent,
        shield: nextShd,
        hp: nextHp,
        alive: !splashKo,
        statuses: nextSplashStatuses,
        ...(nextSplashHits !== undefined
          ? { hitsSinceOwnTurn: nextSplashHits }
          : {}),
        animState: splashKo ? 'destroyed' : 'hit',
      };
      if (actualSplash > 0) {
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: otherOpponent.id,
          type: 'damage',
          amount: actualSplash,
          shieldAbsorbed: splashAbsorbed,
          hpDamage: splashHpDmg,
          flags: {
            splash: true,
            shieldAbsorbed: splashAbsorbed > 0,
            kill: splashKo,
          },
        });
        popups.push({
          id: nextId('pop'),
          unitId: otherOpponent.id,
          text: `SPLASH -${actualSplash}`,
          tone: 'damage',
        });
        const attackerLogName = displayUnitName(nextUnits[actorIdx], 'ally');
        const splashTargetLogName = displayUnitName(nextUnits[oIdx], 'ally');
        logs.push({
          id: nextId('log'),
          round,
          actorName: attackerLogName,
          actorSide: actor.side,
          tag: 'ATTACK',
          templateKey: 'log.splashDamage',
          params: {
            actor: attackerLogName,
            target: splashTargetLogName,
            damage: actualSplash,
          },
        });
      }
      if (splashKo) {
        destroyedUnitIds.push(otherOpponent.id);
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: otherOpponent.id,
          type: 'kill',
          flags: { splash: true, kill: true },
        });
        const splashKoLogName = displayUnitName(nextUnits[oIdx], 'ally');
        logs.push({
          id: nextId('log'),
          round,
          actorName: splashKoLogName,
          actorSide: otherOpponent.side,
          tag: 'KO',
          templateKey: 'log.destroyed',
          params: { target: splashKoLogName, classId: otherOpponent.classId },
        });
      }
    }
  }

  return {
    updatedUnits: nextUnits,
    logEntries: logs,
    popups,
    fxEvent: {
      id: nextId('fx'),
      kind:
        actor.classId === 'striker' || actor.derived.splashPct > 0
          ? 'missile'
          : 'laser',
      fromSide: actor.side,
      fromSlotIndex,
      toSide: chosenTarget.side,
      toSlotIndices: fxTargetSlots,
      accentHex: actor.side === 'ally' ? '#38BDF8' : '#F97316',
    },
    destroyedUnitIds,
    soundCue:
      destroyedUnitIds.length > 0
        ? 'destroy'
        : res.evaded
        ? 'evade'
        : res.hitShieldOnly
        ? 'shield'
        : 'laser',
  };
}

const SUPPORT_RESERVE_EFFECT_KINDS = new Set<SkillDefinition['effectKind']>([
  'heal_single',
  'heal_field_hot',
  'energize_shield_field',
  'full_recovery_elite',
]);

export const SUPPORT_BUFF_SKILL_IDS = new Set<string>([
  'sup_overclock_medic',
  'sup_overclock_shield',
  'sup_vital_link',
  'sup_shield_harmonics',
]);

const BUFF_HISTORY_EFFECT_KINDS = new Set<SkillDefinition['effectKind']>([
  'buff_def',
  'buff_eva',
  'buff_primary_dmg',
  'buff_skill_dmg',
  'buff_sure_hit',
  'buff_speed',
  'team_atk_up',
  'team_def_up',
  'team_eva_up',
  'invincible_ally',
  'counter_stance',
  'evade_all_round',
  'stealth_turns',
  'stealth_until_attack',
]);

function isBuffSkillForHistory(s: SkillDefinition): boolean {
  if (SUPPORT_BUFF_SKILL_IDS.has(s.id)) return true;
  if (BUFF_HISTORY_EFFECT_KINDS.has(s.effectKind)) return true;
  if (s.effectKind === 'spec' && Array.isArray(s.effects) && s.effects.length > 0) {
    return (
      s.effects.every((e) => e.kind === 'apply_status') &&
      !isSpecHpHealSkill(s) &&
      !isSpecShieldRestoreSkill(s)
    );
  }
  return false;
}

function hasRegistryStatus(unit: CombatUnit, registryId: string): boolean {
  return unit.statuses.some(
    (s) => getStatusKey(s) === registryId && s.turnsRemaining > 0
  );
}

export function canSupportCastBuffSkill(
  skillId: string,
  actor: CombatUnit,
  livingAllies: CombatUnit[]
): boolean {
  if (actor.lastActionWasBuff) return false;
  switch (skillId) {
    case 'sup_overclock_medic':
      if (hasRegistryStatus(actor, 'BF21')) return false;
      return livingAllies.some(
        (a) => a.derived.maxHp > 0 && a.hp < a.derived.maxHp * 0.7
      );
    case 'sup_overclock_shield':
      if (hasRegistryStatus(actor, 'BF22')) return false;
      return livingAllies.some(
        (a) => a.derived.maxShield > 0 && a.shield < a.derived.maxShield * 0.7
      );
    case 'sup_vital_link':
      return (
        livingAllies.filter(
          (a) => a.derived.maxHp > 0 && a.hp < a.derived.maxHp * 0.6
        ).length >= 2
      );
    case 'sup_shield_harmonics': {
      const lowShieldCount = livingAllies.filter(
        (a) => a.derived.maxShield > 0 && a.shield < a.derived.maxShield * 0.5
      ).length;
      const brokenCount = livingAllies.filter((a) =>
        hasStatus(a, 'shield_break')
      ).length;
      return lowShieldCount >= 2 && brokenCount < livingAllies.length / 2;
    }
    default:
      return true;
  }
}

const isSpecHpHealSkill = (s: SkillDefinition): boolean =>
  s.effectKind === 'spec' &&
  Boolean(s.effects?.some((e) => e.kind === 'heal_hp_pct'));

const isSpecShieldRestoreSkill = (s: SkillDefinition): boolean =>
  s.effectKind === 'spec' &&
  Boolean(s.effects?.some((e) => e.kind === 'restore_shield_pct'));

const isSupportReserveSkill = (s: SkillDefinition): boolean =>
  SUPPORT_RESERVE_EFFECT_KINDS.has(s.effectKind) ||
  isSpecHpHealSkill(s) ||
  isSpecShieldRestoreSkill(s);

export type FluxTransferRulesInput =
  | (FluxTransferLevelRule & {
      spEconomy?: SpEconomyConfig | null;
      skillMaxLevel?: number;
      minPerLevel?: number;
      allySpBelowPct?: number;
      keepSelfPct?: number;
    })
  | (FluxTransferConfig & {
      spEconomy?: SpEconomyConfig | null;
      skillMaxLevel?: number;
    });

export function computeFluxBattlePressure(
  units: CombatUnit[],
  side: CombatSide
): number {
  let ownCur = 0;
  let ownMax = 0;
  let foeCur = 0;
  let foeMax = 0;
  for (const u of units) {
    const cur = u.alive ? Math.max(0, u.hp) + Math.max(0, u.shield) : 0;
    const max = Math.max(0, u.derived.maxHp) + Math.max(0, u.derived.maxShield);
    if (u.side === side) {
      ownCur += cur;
      ownMax += max;
    } else {
      foeCur += cur;
      foeMax += max;
    }
  }
  const ownRatio = ownMax > 0 ? ownCur / ownMax : 0;
  const foeRatio = foeMax > 0 ? foeCur / foeMax : 0;
  return ownRatio - foeRatio;
}

export function pickFluxCount(
  units: CombatUnit[],
  actorId: string,
  rules: FluxTransferRulesInput,
  pressure?: number,
  rng: () => number = Math.random
): number {
  const actor = units.find((u) => u.id === actorId);
  if (!actor || !actor.alive || actor.derived.maxSp <= 0 || actor.sp <= 0) {
    return 0;
  }

  const fluxLv = actor.skillLevels['sup_flux_transfer'] ?? actor.skillLevel ?? 1;
  const sanitizedCfg = sanitizeFluxTransferConfig(
    'levels' in rules
      ? rules
      : {
          ...DEFAULT_FLUX_TRANSFER_CONFIG,
          levels: DEFAULT_FLUX_TRANSFER_CONFIG.levels.map(() => ({
            targets: rules.targets,
            pct: rules.pct,
            fee: rules.fee,
          })),
          minPerLevel: rules.minPerLevel,
          allySpBelowPct: rules.allySpBelowPct,
          keepSelfPct: rules.keepSelfPct,
        }
  );
  const effSkillMax = getEffectiveSkillMaxLevel(
    'skillMaxLevel' in rules ? rules.skillMaxLevel : undefined
  );
  const rule: FluxTransferLevelRule =
    'levels' in rules
      ? getFluxTransferRule(fluxLv, sanitizedCfg, effSkillMax)
      : rules;
  const spEconomy =
    'spEconomy' in rules && rules.spEconomy ? { spEconomy: rules.spEconomy } : undefined;

  const maxTargets = Math.max(0, Math.floor(rule.targets));
  if (maxTargets <= 0) return 0;

  const diff =
    typeof pressure === 'number' && Number.isFinite(pressure)
      ? pressure
      : computeFluxBattlePressure(units, actor.side);

  if (diff >= 0.2 && rng() >= 0.5) {
    return 0;
  }
  const baseKeepRatio = sanitizedCfg.keepSelfPct / 100;
  const keepSelfRatio = diff <= -0.2 ? Math.min(baseKeepRatio, 0.15) : baseKeepRatio;
  const allyBelowRatio = sanitizedCfg.allySpBelowPct / 100;

  // Never cast if support has a ready heal/shield/revive skill it can afford; keep reserve SP logic
  let reserveSp = 0;
  for (const sid of actor.equippedSkillIds) {
    const sk = getSkillById(sid);
    if (!sk || !isSupportReserveSkill(sk)) continue;
    if (!isSkillAllowedForClass(sk, actor.classId)) continue;
    if ((actor.skillCooldowns[sid] ?? 0) > 0) continue;
    if (sk.oncePerBattle && actor.usedOnceSkills.includes(sid)) continue;
    reserveSp += getEffectiveSpCost(sk, actor, spEconomy);
    if (canUnitUseSkill(actor, sid, spEconomy).canUse) {
      return 0;
    }
  }

  // Emergency rule: cast only if at least 1 ally (self excluded) is below threshold (default 25% SP)
  const underThresholdAllies = units.filter(
    (u) =>
      u.side === actor.side &&
      u.alive &&
      u.id !== actor.id &&
      u.derived.maxSp > 0 &&
      u.sp < u.derived.maxSp * allyBelowRatio
  );
  if (underThresholdAllies.length === 0) return 0;

  const maxAffordable = getMaxAffordableFluxCount(
    units,
    actorId,
    fluxLv,
    sanitizedCfg,
    effSkillMax
  );
  if (maxAffordable <= 0) return 0;

  const amountEach = getFluxPlannedAmountEach(
    actor.sp,
    fluxLv,
    sanitizedCfg,
    effSkillMax
  );
  if (amountEach <= 0) return 0;

  const hasReadySkillAboveSp = (ally: CombatUnit): boolean =>
    ally.equippedSkillIds.some((sid) => {
      const sk = getSkillById(sid);
      if (!sk || sk.category === 'passive') return false;
      if (!isSkillAllowedForClass(sk, ally.classId)) return false;
      if ((ally.skillCooldowns[sid] ?? 0) > 0) return false;
      if (sk.oncePerBattle && ally.usedOnceSkills.includes(sid)) return false;
      return getEffectiveSpCost(sk, ally, spEconomy) > ally.sp;
    });

  const orderedUnderThreshold = [...underThresholdAllies].sort((a, b) => {
    const aNeed = hasReadySkillAboveSp(a) ? 0 : 1;
    const bNeed = hasReadySkillAboveSp(b) ? 0 : 1;
    if (aNeed !== bNeed) return aNeed - bNeed;
    return a.sp / a.derived.maxSp - b.sp / b.derived.maxSp;
  });

  const desiredK = Math.min(
    maxTargets,
    orderedUnderThreshold.length,
    maxAffordable
  );

  // Match resolveSpTransfer recipient pool (lowest SP% non-full allies) for exact SP cost check
  const transferPool = units
    .filter(
      (u) =>
        u.side === actor.side &&
        u.alive &&
        u.id !== actor.id &&
        u.derived.maxSp > 0 &&
        u.sp < u.derived.maxSp
    )
    .sort((a, b) => a.sp / a.derived.maxSp - b.sp / b.derived.maxSp);

  const minRemainingSp = Math.max(reserveSp, keepSelfRatio * actor.derived.maxSp);

  for (let k = desiredK; k >= 1; k--) {
    let totalMoved = 0;
    const slice = transferPool.slice(0, k);
    for (const ally of slice) {
      totalMoved += Math.min(amountEach, Math.max(0, ally.derived.maxSp - ally.sp));
    }
    if (totalMoved <= 0) continue;
    const cost = Math.ceil(totalMoved * (1 + rule.fee / 100));
    if (actor.sp - cost >= minRemainingSp) {
      return k;
    }
  }

  return 0;
}

export function chooseAiDecision(
  actor: CombatUnit,
  units: CombatUnit[],
  rng: () => number = Math.random,
  adminConfig?: Partial<AdminConfig>,
  turnLockedSkillIds?: readonly string[],
  step2UsedSoFar: number = 0
): { action: ActionType; targetId: string | null; skillId?: string; transferCount?: number } {
  const allies = units.filter((u) => u.side === actor.side && u.alive);
  const enemies = getValidEnemyTargets(units, actor, 'attack');

  if (enemies.length === 0) {
    return { action: 'defend', targetId: null };
  }

  // Sniper archetype ALWAYS targets lowest HP opponent!
  let target: CombatUnit;
  if (actor.archetype === 'sniper') {
    target = [...enemies].sort((a, b) => a.hp - b.hp)[0];
  } else {
    const sortedEnemies = [...enemies].sort(
      (a, b) => a.hp + a.shield - (b.hp + b.shield)
    );
    target = rng() < 0.6 ? sortedEnemies[0] : randomItem(enemies, rng);
  }

  // Evaluate usable skills strictly on actor's equipped skill bar
  const usableSkills = actor.equippedSkillIds
    .map((id) => getSkillById(id, adminConfig))
    .filter(
      (s): s is SkillDefinition =>
        Boolean(s) &&
        canUnitUseSkill(actor, s!.id, adminConfig, turnLockedSkillIds).canUse
    );

  // Support buff skills (Overclocks, Vital Link, Shield Harmonics) — never 2 buffs in a row
  const supportBuffPriorityOrder = [
    'sup_overclock_medic',
    'sup_vital_link',
    'sup_overclock_shield',
    'sup_shield_harmonics',
  ];
  for (const buffId of supportBuffPriorityOrder) {
    const buffSkill = usableSkills.find((s) => s.id === buffId);
    if (buffSkill && canSupportCastBuffSkill(buffSkill.id, actor, allies)) {
      return {
        action: 'skill',
        targetId: null,
        skillId: buffSkill.id,
      };
    }
  }

  // Repair Ship / Support heals injured allies first
  const aoeSpecHealSkill = usableSkills.find(
    (s) => s.targetType === 'all_allies' && isSpecHpHealSkill(s)
  );
  if (aoeSpecHealSkill) {
    const injuredMulti = allies.filter(
      (a) => a.derived.maxHp > 0 && a.hp < a.derived.maxHp * 0.7
    );
    if (injuredMulti.length >= 2) {
      return {
        action: 'skill',
        targetId: null,
        skillId: aoeSpecHealSkill.id,
      };
    }
  }

  const healSkill = usableSkills.find(
    (s) =>
      s.effectKind === 'heal_single' ||
      s.effectKind === 'heal_field_hot' ||
      s.effectKind === 'full_recovery_elite' ||
      (s.targetType !== 'all_allies' && isSpecHpHealSkill(s))
  );
  if (healSkill) {
    const injured = [...allies]
      .filter((a) => a.hp < a.derived.maxHp * 0.8)
      .sort((a, b) => a.hp / a.derived.maxHp - b.hp / b.derived.maxHp);
    if (injured.length > 0) {
      return {
        action: 'skill',
        targetId: healSkill.targetType === 'all_allies' ? null : injured[0].id,
        skillId: healSkill.id,
      };
    }
  }

  // Support shield restoration (spec skills like sup_energize_target)
  const shieldSpecSkill = usableSkills.find((s) => isSpecShieldRestoreSkill(s));
  if (shieldSpecSkill) {
    const lowShieldAllies = [...allies]
      .filter(
        (a) =>
          a.derived.maxShield > 0 &&
          !hasStatus(a, 'shield_break') &&
          (a.shield < a.derived.maxShield || hasStatus(a, 'shield_cracked'))
      )
      .sort(
        (a, b) =>
          a.shield / a.derived.maxShield - b.shield / b.derived.maxShield ||
          a.id.localeCompare(b.id)
      );
    if (lowShieldAllies.length > 0) {
      return {
        action: 'skill',
        targetId:
          shieldSpecSkill.targetType === 'all_allies' ||
          shieldSpecSkill.targetType === 'self'
            ? null
            : lowShieldAllies[0].id,
        skillId: shieldSpecSkill.id,
      };
    }
  }

  // NPC Support Lidar sweep (step-2 skill governed by pickLidarCast)
  if (
    pickLidarCast(
      units,
      actor,
      {
        role: 'npc',
        adminConfig,
        step2UsedSoFar,
        turnLockedSkillIds,
      },
      rng
    )
  ) {
    return { action: 'skill', targetId: null, skillId: LIDAR_SKILL_ID };
  }

  // Support Flux Transfer (sp_transfer): dedicated emergency threshold & keep-self rule
  const fluxSkill = usableSkills.find((s) => s.effectKind === 'sp_transfer');
  if (fluxSkill) {
    const fluxCfg = sanitizeFluxTransferConfig(adminConfig?.fluxTransfer);
    const pressure = computeFluxBattlePressure(units, actor.side);
    const fluxCount = pickFluxCount(
      units,
      actor.id,
      {
        ...fluxCfg,
        spEconomy: adminConfig?.spEconomy,
        skillMaxLevel: getEffectiveSkillMaxLevel(adminConfig),
      },
      pressure,
      rng
    );
    if (fluxCount > 0) {
      return {
        action: 'skill',
        targetId: null,
        skillId: fluxSkill.id,
        transferCount: fluxCount,
      };
    }
  }

  // Offensive or tactical skill roll (sp_transfer & scan_reveal & support buffs excluded; handled above)
  const tacticalSkills = usableSkills.filter(
    (s) =>
      !s.isToggle &&
      s.effectKind !== 'heal_single' &&
      s.effectKind !== 'heal_field_hot' &&
      s.effectKind !== 'sp_transfer' &&
      s.effectKind !== 'scan_reveal' &&
      !SUPPORT_BUFF_SKILL_IDS.has(s.id) &&
      !isSpecHpHealSkill(s) &&
      !isSpecShieldRestoreSkill(s) &&
      (!isTeamBuffSpecSkill(s) ||
        (enemies.length >= 2 && !hasSpecTeamBuffActive(s, actor)))
  );
  if (tacticalSkills.length > 0 && rng() < 0.55) {
    const pick = randomItem(tacticalSkills, rng);
    const skillEnemies = getValidEnemyTargets(units, actor, 'skill', pick.id, adminConfig);
    const skillEnemyTarget = isControlOrDebuffSpecSkill(pick)
      ? [...skillEnemies].sort(
          (a, b) =>
            (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) ||
            b.derived.attackPower - a.derived.attackPower ||
            b.hp - a.hp ||
            a.id.localeCompare(b.id)
        )[0] ?? target
      : actor.archetype === 'sniper'
      ? [...skillEnemies].sort((a, b) => a.hp - b.hp)[0]
      : skillEnemies.find((e) => e.id === target.id) ?? skillEnemies[0] ?? target;
    const resolvedTargetId =
      pick.targetType === 'single_ally'
        ? [...allies].sort((a, b) => a.hp - b.hp)[0]?.id ?? actor.id
        : skillEnemyTarget.id;
    return {
      action: 'skill',
      targetId:
        pick.targetType === 'self' || pick.targetType === 'all_allies'
          ? null
          : resolvedTargetId,
      skillId: pick.id,
    };
  }

  if (
    actor.archetype === 'gunship' &&
    actor.hp < actor.derived.maxHp * 0.35 &&
    rng() < 0.4
  ) {
    return { action: 'defend', targetId: null };
  }

  return { action: 'attack', targetId: target.id };
}

export interface TurnDecision {
  action: ActionType;
  targetId: string | null;
  skillId?: string;
  transferCount?: number;
  matchedRuleIndex?: number | null;
}

export interface MultiStepTurnResolution extends ActionResolution {
  decisionsCount: number;
  step2SkillIds: string[];
  fxEvents: CombatFxEvent[];
  lastDecision: TurnDecision | null;
  lastMatchedRuleIndex: number | null;
}

export function resolveMultiStepTurn(params: {
  units: CombatUnit[];
  actorId: string;
  round: number;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
  initialTurnStep2Used?: number;
  initialTurnLockedSkillIds?: readonly string[];
  chooseNextDecision: (
    currentUnits: CombatUnit[],
    currentActor: CombatUnit,
    turnLockedSkillIds: string[],
    stepIndex: number,
    step2UsedSoFar: number
  ) => TurnDecision | null | undefined;
}): MultiStepTurnResolution {
  const {
    units,
    actorId,
    round,
    adminConfig,
    rng = Math.random,
    initialTurnStep2Used = 0,
    initialTurnLockedSkillIds = [],
    chooseNextDecision,
  } = params;

  const turnPhaseCfg = sanitizeTurnPhaseConfig(adminConfig?.turnPhase);
  const baseStep2Used = Math.max(0, Math.floor(initialTurnStep2Used || 0));
  const maxSteps = Math.max(1, turnPhaseCfg.maxStep2PerTurn - baseStep2Used + 1);

  let currentUnits = units;
  let step2Used = baseStep2Used;
  let lockedSkillIds: string[] = [...initialTurnLockedSkillIds];
  const step2SkillIds: string[] = [];
  const logEntries: CombatLogEntry[] = [];
  const events: BattleEvent[] = [];
  const popups: FloatingPopup[] = [];
  const fxEvents: CombatFxEvent[] = [];
  const destroyedUnitIds: string[] = [];
  let lastFxEvent: CombatFxEvent | null = null;
  let lastSoundCue: ActionResolution['soundCue'] = 'defend';
  let lastDecision: TurnDecision | null = null;
  let lastMatchedRuleIndex: number | null = null;
  let decisionsCount = 0;

  for (let stepIdx = 0; stepIdx < maxSteps; stepIdx++) {
    const currentActor = currentUnits.find((u) => u.id === actorId);
    const hasAliveEnemies = currentUnits.some(
      (u) => currentActor && u.side !== currentActor.side && u.alive
    );
    const hasAliveAllies = currentUnits.some(
      (u) => currentActor && u.side === currentActor.side && u.alive
    );
    if (!currentActor || !currentActor.alive || !hasAliveEnemies || !hasAliveAllies) {
      break;
    }

    const picked = chooseNextDecision(
      currentUnits,
      currentActor,
      lockedSkillIds,
      stepIdx,
      step2Used
    );
    const decision: TurnDecision = picked ?? {
      action: 'defend',
      targetId: null,
    };
    decisionsCount += 1;
    lastDecision = decision;
    lastMatchedRuleIndex = decision.matchedRuleIndex ?? null;

    const skillDef =
      decision.action === 'skill' && decision.skillId
        ? getSkillById(decision.skillId, adminConfig)
        : undefined;

    const res = resolveUnitAction(
      currentUnits,
      actorId,
      decision.action,
      decision.targetId,
      round,
      adminConfig,
      rng,
      decision.skillId,
      decision.transferCount,
      {
        skipTurnStartTicks: stepIdx > 0 || baseStep2Used > 0,
        turnLockedSkillIds: lockedSkillIds,
      }
    );

    currentUnits = res.updatedUnits;
    logEntries.push(...res.logEntries);
    events.push(...res.events);
    popups.push(...res.popups);
    destroyedUnitIds.push(...res.destroyedUnitIds);
    if (res.fxEvent) {
      fxEvents.push(res.fxEvent);
      lastFxEvent = res.fxEvent;
    }
    lastSoundCue = res.soundCue;

    const actorAfter = currentUnits.find((u) => u.id === actorId);
    const aliveEnemiesCount = currentUnits.filter(
      (u) => u.side === 'enemy' && u.alive
    ).length;
    const aliveAlliesCount = currentUnits.filter(
      (u) => u.side === 'ally' && u.alive
    ).length;
    const didCastSkill =
      decision.action === 'skill' &&
      Boolean(decision.skillId) &&
      res.events.some(
        (ev) =>
          ev.type === 'skill_cast' &&
          ev.actorId === actorId &&
          ev.skillId === decision.skillId
      );

    const phaseOutcome = evaluateTurnPhaseAfterAction({
      skill: skillDef,
      didCastSkill,
      actorAlive: Boolean(actorAfter?.alive),
      aliveEnemiesCount,
      aliveAlliesCount,
      turnStep2Used: step2Used,
      turnLockedSkillIds: lockedSkillIds,
      cfg: turnPhaseCfg,
    });

    if (!phaseOutcome.keepTurn) {
      break;
    }

    if (decision.skillId) {
      step2SkillIds.push(decision.skillId);
    }
    step2Used = phaseOutcome.nextTurnStep2Used;
    lockedSkillIds = phaseOutcome.nextTurnLockedSkillIds;
  }

  return {
    updatedUnits: currentUnits,
    logEntries,
    events,
    popups,
    fxEvent: lastFxEvent,
    fxEvents,
    destroyedUnitIds,
    soundCue: lastSoundCue,
    decisionsCount,
    step2SkillIds,
    lastDecision,
    lastMatchedRuleIndex,
  };
}

export function clearRevealedFlags(units: CombatUnit[]): CombatUnit[] {
  return units.map((u) =>
    u.revealedThisRound ? { ...u, revealedThisRound: false } : u
  );
}

/**
 * Pure per-enemy base reward formula (before global REWARD_MULT).
 * EXP per enemy = 25 + 8 * enemyLevel (x5 for bosses)
 * Credits per enemy = 60 + 20 * enemyLevel (x5 for bosses)
 * War Points per enemy = 4 + 1 * enemyLevel (x5 for bosses)
 */
export function calculateSingleEnemyReward(
  enemyLevel: number,
  isBoss = false
): { exp: number; credits: number; warPoints: number } {
  const lv = Math.max(1, enemyLevel);
  const bossMult = isBoss ? BALANCE_CONFIG.bossRewardMultiplier : 1;
  return {
    exp:
      (BALANCE_CONFIG.enemyExpBase + BALANCE_CONFIG.enemyExpPerLevel * lv) *
      bossMult,
    credits:
      (BALANCE_CONFIG.enemyCreditsBase +
        BALANCE_CONFIG.enemyCreditsPerLevel * lv) *
      bossMult,
    warPoints:
      (BALANCE_CONFIG.warPointsPerEnemyBase +
        BALANCE_CONFIG.warPointsPerEnemyLevel * lv) *
      bossMult,
  };
}

function resolveBattleRewardsInput(
  configOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null
): BattleRewardsConfig {
  if (
    configOrAdmin &&
    typeof configOrAdmin === 'object' &&
    ('battleRewards' in configOrAdmin ||
      'rewardMultiplier' in configOrAdmin ||
      'rewardSoftCapUnits' in configOrAdmin)
  ) {
    return sanitizeBattleRewardsConfig(
      (configOrAdmin as Partial<AdminConfig>).battleRewards
    );
  }
  return sanitizeBattleRewardsConfig(configOrAdmin as BattleRewardsConfig | null | undefined);
}

function resolveRewardSoftCapInput(
  configOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null
): number {
  if (
    configOrAdmin &&
    typeof configOrAdmin === 'object' &&
    'rewardSoftCapUnits' in configOrAdmin
  ) {
    return sanitizeRewardSoftCapUnits(
      (configOrAdmin as Partial<AdminConfig>).rewardSoftCapUnits
    );
  }
  return sanitizeRewardSoftCapUnits(undefined);
}

/**
 * Rebalanced Battle Rewards + War Points:
 * - Victory: 100% + national support bonus for low-level Gears (enemy WP scaled, baseCaptureBonusWp unscaled)
 * - Soft cap: enemies beyond `rewardSoftCapUnits` (default 50) count at 50%
 * - Defeat: destroyed-enemy shares (EXP/Credit/WP %), capped at defeatMaxPctOfVictory% of full victory
 * - Retreat: defeat result x retreatRewardPct%
 */
export function calculateBattleRewards(
  units: CombatUnit[],
  won: boolean,
  rewardMult: number = BALANCE_CONFIG.rewardMultDefault,
  sectorId?: string,
  alreadyCaptured = true,
  battleRewardsOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null,
  gearLevel?: number,
  retreated = false
): {
  expGained: number;
  creditsGained: number;
  warPointsGained: number;
  baseCaptureBonusWp: number;
  fullVictoryExp: number;
  fullVictoryCredits: number;
  fullVictoryWp: number;
  supportExpPct: number;
  supportCreditPct: number;
} {
  const cfg = resolveBattleRewardsInput(battleRewardsOrAdmin);
  const softCapUnits = resolveRewardSoftCapInput(battleRewardsOrAdmin);
  const enemies = units.filter((u) => u.side === 'enemy');

  let fullExpRaw = 0;
  let fullCreditsRaw = 0;
  let fullWpRaw = 0;
  let destroyedExpRaw = 0;
  let destroyedCreditsRaw = 0;
  let destroyedWpRaw = 0;
  let destroyedIndex = 0;

  for (let idx = 0; idx < enemies.length; idx++) {
    const enemy = enemies[idx];
    const r = calculateSingleEnemyReward(enemy.level, Boolean(enemy.isBoss));
    const fullWeight = idx < softCapUnits ? 1 : 0.5;
    fullExpRaw += r.exp * fullWeight;
    fullCreditsRaw += r.credits * fullWeight;
    fullWpRaw += r.warPoints * fullWeight;
    if (!enemy.alive) {
      const destroyedWeight = destroyedIndex < softCapUnits ? 1 : 0.5;
      destroyedIndex += 1;
      destroyedExpRaw += r.exp * destroyedWeight;
      destroyedCreditsRaw += r.credits * destroyedWeight;
      destroyedWpRaw += r.warPoints * destroyedWeight;
    }
  }

  const fullVictoryExp = Math.round(fullExpRaw * rewardMult);
  const fullVictoryCredits = Math.round(fullCreditsRaw * rewardMult);
  const fullVictoryWp = Math.round(fullWpRaw);

  let baseCaptureBonusWp = 0;
  if (won && sectorId && !alreadyCaptured) {
    const sector = getSectorById(sectorId);
    baseCaptureBonusWp = BALANCE_CONFIG.warPointsBaseCaptureBonus[sector.difficulty];
  }

  if (won) {
    const effectiveLevel =
      typeof gearLevel === 'number' && Number.isFinite(gearLevel)
        ? Math.max(1, Math.floor(gearLevel))
        : cfg.supportMaxLevel + 1;
    const bonusLevelSteps = Math.max(
      0,
      cfg.supportMaxLevel + 1 - effectiveLevel
    );
    const supportExpPct = bonusLevelSteps * cfg.supportExpPerLevelPct;
    const supportCreditPct = bonusLevelSteps * cfg.supportCreditWpPerLevelPct;
    const expMult = 1 + supportExpPct / 100;
    const creditWpMult = 1 + supportCreditPct / 100;

    return {
      expGained: Math.round(
        fullVictoryExp * BALANCE_CONFIG.victoryRewardRatio * expMult
      ),
      creditsGained: Math.round(
        fullVictoryCredits * BALANCE_CONFIG.victoryRewardRatio * creditWpMult
      ),
      warPointsGained: Math.round(fullWpRaw * creditWpMult) + baseCaptureBonusWp,
      baseCaptureBonusWp,
      fullVictoryExp,
      fullVictoryCredits,
      fullVictoryWp,
      supportExpPct,
      supportCreditPct,
    };
  }

  const rawDefeatExp =
    destroyedExpRaw * rewardMult * (cfg.defeatExpPct / 100);
  const rawDefeatCredits =
    destroyedCreditsRaw * rewardMult * (cfg.defeatCreditPct / 100);
  const rawDefeatWp = destroyedWpRaw * (cfg.defeatWpPct / 100);

  const capExp = fullVictoryExp * (cfg.defeatMaxPctOfVictory / 100);
  const capCredits = fullVictoryCredits * (cfg.defeatMaxPctOfVictory / 100);
  const capWp = fullWpRaw * (cfg.defeatMaxPctOfVictory / 100);

  const defeatExp = Math.round(Math.min(rawDefeatExp, capExp));
  const defeatCredits = Math.round(Math.min(rawDefeatCredits, capCredits));
  const defeatWp = Math.round(Math.min(rawDefeatWp, capWp));

  const retreatMult = retreated ? cfg.retreatRewardPct / 100 : 1;

  return {
    expGained: Math.round(defeatExp * retreatMult),
    creditsGained: Math.round(defeatCredits * retreatMult),
    warPointsGained: Math.round(defeatWp * retreatMult),
    baseCaptureBonusWp: 0,
    fullVictoryExp,
    fullVictoryCredits,
    fullVictoryWp,
    supportExpPct: 0,
    supportCreditPct: 0,
  };
}
