import { BALANCE_CONFIG, getMaxLevel } from '../data/balance';
import { MECH_CLASS_LIST } from '../data/classes';
import { SUPPLY_TEMPLATES } from '../data/consumables';
import { getActiveMap, getMapNodeById, getSectorById } from '../data/maps';
import { getEnemyNationName } from '../utils/battleDisplay';
import {
  ALLY_PILOT_POOL,
  ENEMY_ARCHETYPE_DEFS,
  ENEMY_PREFIXES,
} from '../data/pilots';
import type {
  ActiveBuffEntry,
  AdminConfig,
  AutoJoinBattleOverride,
  BattleCapitalDefenseState,
  BattleChiVienBanner,
  BattleChiVienEntry,
  BattleForceCommitRow,
  BattleKind,
  BattleLifeInfo,
  BattleSize,
  BattleState,
  BuffCardKind,
  CombatLogEntry,
  CombatRow,
  CombatUnit,
  EnemyArchetype,
  Fleet,
  ForceCommitRowId,
  FormationConfig,
  MechClassId,
  MusterOrder,
  PendingChiVienEntry,
  PilotAccount,
} from '../types/game';
import { getSecurityBand } from './baseLife';
import {
  computeFleetEventPirateBattleSize,
  DEFAULT_MOTHERSHIP_ROW,
  DEFAULT_PIRATE_SEASON_ROW,
  evaluateMothershipHostDefense,
  getActiveFleetEventById,
  getFleetEventRow,
  getMothershipAuraForSector,
  getMothershipMkSpec,
  getMothershipPassiveMods,
} from './fleetEvents';
import { BOSS_STUN_RESIST_ID, makeBossStunResistStatus } from './stunConfig';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import {
  formatBaseBuffBattleLogDetails,
  getBaseBuffMods,
  getTangVienStacks,
  rollTangVienExtraGear,
  type BattleBaseBuffMods,
} from './baseBuffs';
import {
  getEffectiveBattleCeiling,
  pickEnemyArchetypesForSize,
  pickNpcFillClasses,
  rollBattleSize,
  rollReinforcements,
  sanitizeReinforcementsConfig,
  scaleFormationConfigForSideSize,
} from './battleSize';
import { NPC_BUFF_CARD_KINDS, rollNpcBuffCards } from './buffCards';
import {
  computeCapitalGuardianLevel,
  evaluateCapitalGuardianPresence,
  getCapitalGuardianUnitName,
  GUARDIAN_DISPLAY_CLASS_LABEL,
  isSectorBossActive,
  syncGuardianOverlordModes,
} from './capitalGuardian';
import { rollChiVienForBattle } from './chiVien';
import { buildCombatUnit } from './combatStats';
import {
  getNationBuffsBattleSideBonus,
  type NationBuffsBattleSideBonus,
} from './nationBuffs';
import { getPolicyEffectSum } from './nationPolicies';
import { getValidEnemyTargets } from './combatTargeting';
import { createRoundHpSnapshot, sortTurnOrder } from './combatTurnOrder';
import { nextId, randomItem } from './combatUtil';
import {
  clampEnemyLevel,
  computePartyAnchorLevel,
  getBaseMkIndex,
  getMkLevelOffset,
  rollEnemyLevelOffset,
  sanitizeEnemyLevelConfig,
} from './enemyLevel';
import { buildEnrageActivationLogs } from './enrage';
import { getPilotHighestGearLevel } from './baseSiege';
import {
  findFleetById,
  getEscortFleetsForBattle,
  getFlagshipConfig,
  getFleetShortName,
  isCommanderFleet,
  sanitizeCommanderFleetsConfig,
} from './fleets';
import {
  applyBattleAdmiralEffectsToUnit,
  computeBattleAdmiralPlan,
  getScaledEffectValue,
  resolveAdmiralById,
  resolveFleetAdmiral,
  sanitizeAdmiralsConfig,
} from './admirals';
import {
  applySecretaryStatBonusToUnit,
  getFleetSeatedOfficerIds,
  getSecretaryAssignment,
  getSecretaryLevelDef,
  getWithCommanderSecretaries,
  sanitizeSecretariesConfig,
} from './secretaries';
import { sumGearEquipmentStats, sumGearSpecialTraits } from './equipment';
import {
  computeFixedSizeAllyCap,
  hasBaseForcePool,
  planBattleForceCommit,
  sanitizeForceCommitConfig,
  type PlannedForceUnitSpec,
} from './forceCommit';
import {
  sanitizeGearRecoveryConfig,
  scaleDerivedStatsForSpare,
} from './gearRecovery';
import {
  getActiveEvents,
  getActiveModifiers,
  getBattleUnitEventModifiers,
  isBattleRelevantModifier,
  serializeEventModifiersForLog,
  ZERO_BATTLE_UNIT_EVENT_MODIFIERS,
  type BattleUnitEventModifiers,
} from './events';
import {
  assignFormationColumns,
  autoPlaceFormation,
  enforceFormationCapacities,
  getRowCounts,
  pickRowForClass,
  sanitizeFormationConfig,
} from './formation';
import {
  getBattleOptions,
  getSectorFaction,
  pickDefaultBattle,
} from './frontline';
import { generateNpcSupplies } from './npcSupply';
import { isPirateIncidentId } from './pirates';
import {
  getWorldLevelView,
  isBattleKindInEnemyFloor,
  sanitizeWorldLevelConfig,
} from './worldLevel';
import { getWorldOpBattleMods } from './worldOps';
import { applyPrestageBuffs, sanitizePrestageConfig } from './prestage';
import { applyPilotBuffsToPassives, getGearPassiveBonuses } from './skills';
import { generateNpcAllocations } from './stats';
import { displayUnitName } from './statusEngine';
import { applyEnemyCountBonus, applyEnemyGearBonus } from './threat';
import {
  createInitialBattleVoiceState,
  deriveBattleVoiceSeed,
  emitStartTauntVoice,
  sanitizeVoiceConfig,
} from './voice';
import {
  buildCapitalDefenseStartLog,
  evaluateCapitalDefenseAtBattleStart,
  onCapitalDefenseRoundStart,
} from './capitalDefense';
import {
  buildBaseCombatSkillsStartLog,
  evaluateBaseCombatSkillsAtBattleStart,
} from './baseCombatSkills';
import type { BattleBaseCombatSkillsState } from '../types/game';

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

export interface BattleBaseDefenseBonus {
  holderSide: 'ally' | 'enemy';
  defPct: number;
  shieldPct: number;
}

/**
 * BR-3b PART B: Base defence modifiers (defPct and shieldPctBoth from traits, buildings,
 * manager, enemy doctrine) apply to the side that HOLDS the battle base in every commander battle.
 */
export function getBattleBaseDefenseBonus(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig>
): BattleBaseDefenseBonus | null {
  const sector = getSectorById(sectorId);
  const life = pilot.baseStates?.[sector.id]?.life;
  if (!life) return null;
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  if (!lifeCfg.switches.life) return null;
  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      ...(sector.baseTypeVariant ? { baseTypeVariant: sector.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings
        .filter((b) => b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      allBuildings: life.buildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    lifeCfg,
    adminConfig?.baseTypes
  );
  const defPct = Number.isFinite(mods.defPct) ? mods.defPct : 0;
  const shieldPct = Number.isFinite(mods.shieldPctBoth)
    ? mods.shieldPctBoth
    : 0;
  if (defPct === 0 && shieldPct === 0) return null;
  const holderFaction = getSectorFaction(pilot, sector.id);
  const holderSide: 'ally' | 'enemy' =
    holderFaction === 'allied' ? 'ally' : 'enemy';
  return { holderSide, defPct, shieldPct };
}

function mergeBaseDefenseIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  bonus: BattleBaseDefenseBonus | null,
  side: 'ally' | 'enemy'
): BattleUnitEventModifiers | undefined {
  if (!bonus || bonus.holderSide !== side) return baseMods;
  if (bonus.defPct === 0 && bonus.shieldPct === 0) return baseMods;
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    defPct: prev.defPct + bonus.defPct,
    shieldPct: prev.shieldPct + bonus.shieldPct,
  };
}

function mergeCapitalDefenseIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  capitalDefense: BattleCapitalDefenseState | null,
  side: 'ally' | 'enemy'
): BattleUnitEventModifiers | undefined {
  if (
    !capitalDefense ||
    !capitalDefense.active ||
    capitalDefense.holderSide !== side ||
    capitalDefense.defPct === 0
  ) {
    return baseMods;
  }
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    defPct: prev.defPct + capitalDefense.defPct,
  };
}

function mergeBaseCombatSkillsIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  baseSkills: BattleBaseCombatSkillsState | null,
  side: 'ally' | 'enemy'
): BattleUnitEventModifiers | undefined {
  if (!baseSkills || !baseSkills.active) return baseMods;
  const p = baseSkills.passiveMods;
  if (baseSkills.holderSide === side) {
    if (
      p.defPct === 0 &&
      p.atkPct === 0 &&
      p.critAddPct === 0 &&
      p.dmgVsStealthFastPct === 0
    ) {
      return baseMods;
    }
    const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
    return {
      ...prev,
      defPct: prev.defPct + p.defPct,
      damagePct: prev.damagePct + p.atkPct,
      critAddPct: (prev.critAddPct ?? 0) + p.critAddPct,
      dmgVsStealthFastPct:
        (prev.dmgVsStealthFastPct ?? 0) + p.dmgVsStealthFastPct,
    };
  }
  if (p.enemyEvaDeltaPct === 0 && p.enemyAccDeltaPct === 0) return baseMods;
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    evaPct: (prev.evaPct ?? 0) + p.enemyEvaDeltaPct,
    accDeltaPct: (prev.accDeltaPct ?? 0) + p.enemyAccDeltaPct,
  };
}

export interface BattlePolicySideBonus {
  atkPct: number;
  defPct: number;
}

/**
 * BR-14 ITEM 2: Computes active national policy battle bonuses for a side:
 * - atkPctAssault: applied to the assaulting side (ally in 'assault', enemy in 'defend')
 * - defPctOwnBases: applied to the holder side when fighting at its own base
 */
export function getBattlePolicySideBonus(
  pilot: PilotAccount,
  sectorId: string,
  battleKind: BattleKind,
  side: 'ally' | 'enemy',
  adminConfig?: Partial<AdminConfig>
): BattlePolicySideBonus {
  const nationCfg = adminConfig?.nation;
  const faction: 'allied' | 'hostile' = side === 'ally' ? 'allied' : 'hostile';
  const holderFaction = getSectorFaction(pilot, sectorId);

  let atkPct = 0;
  if (
    (side === 'ally' && battleKind === 'assault') ||
    (side === 'enemy' && battleKind === 'defend')
  ) {
    atkPct = getPolicyEffectSum(pilot, faction, 'atkPctAssault', nationCfg);
  }

  let defPct = 0;
  if (holderFaction === faction) {
    defPct = getPolicyEffectSum(pilot, faction, 'defPctOwnBases', nationCfg);
  }

  return { atkPct, defPct };
}

function mergePolicyIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  bonus: BattlePolicySideBonus
): BattleUnitEventModifiers | undefined {
  if (bonus.atkPct === 0 && bonus.defPct === 0) return baseMods;
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    damagePct: prev.damagePct + bonus.atkPct,
    defPct: prev.defPct + bonus.defPct,
  };
}

function mergeNationBuffsIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  bonus: NationBuffsBattleSideBonus
): BattleUnitEventModifiers | undefined {
  if (bonus.atkPct === 0 && bonus.defPct === 0 && bonus.hpPct === 0) {
    return baseMods;
  }
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    damagePct: prev.damagePct + bonus.atkPct,
    defPct: prev.defPct + bonus.defPct,
    hpPct: prev.hpPct + bonus.hpPct,
  };
}

function mergeWorldOpIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  bonus: BattleUnitEventModifiers
): BattleUnitEventModifiers | undefined {
  if (
    bonus.damagePct === 0 &&
    bonus.defPct === 0 &&
    bonus.hpPct === 0 &&
    bonus.shieldPct === 0 &&
    bonus.spRegenPct === 0 &&
    bonus.critRatePct === 0 &&
    (bonus.evaPct ?? 0) === 0 &&
    (bonus.shieldRegenPct ?? 0) === 0 &&
    (bonus.startHpPct ?? 0) === 0 &&
    (bonus.stealthEvaPct ?? 0) === 0
  ) {
    return baseMods;
  }
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    damagePct: prev.damagePct + bonus.damagePct,
    defPct: prev.defPct + bonus.defPct,
    hpPct: prev.hpPct + bonus.hpPct,
    shieldPct: prev.shieldPct + bonus.shieldPct,
    spRegenPct: prev.spRegenPct + bonus.spRegenPct,
    critRatePct: prev.critRatePct + bonus.critRatePct,
    ...((bonus.evaPct ?? 0) !== 0 || prev.evaPct
      ? { evaPct: (prev.evaPct ?? 0) + (bonus.evaPct ?? 0) }
      : {}),
    ...((bonus.shieldRegenPct ?? 0) !== 0 || prev.shieldRegenPct
      ? {
          shieldRegenPct:
            (prev.shieldRegenPct ?? 0) + (bonus.shieldRegenPct ?? 0),
        }
      : {}),
    ...((bonus.startHpPct ?? 0) !== 0 || prev.startHpPct
      ? { startHpPct: (prev.startHpPct ?? 0) + (bonus.startHpPct ?? 0) }
      : {}),
    ...((bonus.stealthEvaPct ?? 0) !== 0 || prev.stealthEvaPct
      ? {
          stealthEvaPct:
            (prev.stealthEvaPct ?? 0) + (bonus.stealthEvaPct ?? 0),
        }
      : {}),
  };
}

function mergeBaseBuffsIntoEventMods(
  baseMods: BattleUnitEventModifiers | undefined,
  buffMods: BattleBaseBuffMods | null,
  side: 'ally' | 'enemy'
): BattleUnitEventModifiers | undefined {
  if (!buffMods || buffMods.holderSide !== side) return baseMods;
  const hasAnyStat =
    buffMods.maxHpPct !== 0 ||
    buffMods.maxShieldPct !== 0 ||
    buffMods.defPct !== 0 ||
    buffMods.atkPct !== 0 ||
    buffMods.evaPct !== 0 ||
    buffMods.speedPct !== 0 ||
    buffMods.shieldRegenPct !== 0 ||
    buffMods.spStartPct !== 0 ||
    buffMods.healPct !== 0 ||
    buffMods.damageVsPiratePct !== 0;
  if (!hasAnyStat) return baseMods;
  const prev = baseMods ?? ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  return {
    ...prev,
    hpPct: prev.hpPct + buffMods.maxHpPct,
    shieldPct: prev.shieldPct + buffMods.maxShieldPct,
    defPct: prev.defPct + buffMods.defPct,
    damagePct: prev.damagePct + buffMods.atkPct,
    ...(buffMods.evaPct !== 0 || prev.evaPct
      ? { evaPct: (prev.evaPct ?? 0) + buffMods.evaPct }
      : {}),
    ...(buffMods.speedPct !== 0 || prev.speedPct
      ? { speedPct: (prev.speedPct ?? 0) + buffMods.speedPct }
      : {}),
    ...(buffMods.shieldRegenPct !== 0 || prev.shieldRegenPct
      ? { shieldRegenPct: (prev.shieldRegenPct ?? 0) + buffMods.shieldRegenPct }
      : {}),
    ...(buffMods.spStartPct !== 0 || prev.spStartPct
      ? { spStartPct: (prev.spStartPct ?? 0) + buffMods.spStartPct }
      : {}),
    ...(buffMods.healPct !== 0 || prev.healPct
      ? { healPct: (prev.healPct ?? 0) + buffMods.healPct }
      : {}),
    ...(buffMods.damageVsPiratePct !== 0 || prev.damageVsPiratePct
      ? {
          damageVsPiratePct:
            (prev.damageVsPiratePct ?? 0) + buffMods.damageVsPiratePct,
        }
      : {}),
  };
}

const ENEMY_CHIVIEN_ARCHETYPE_BY_CLASS: Partial<Record<MechClassId, EnemyArchetype>> = {
  striker: 'gunship',
  interceptor: 'drone',
  siege: 'sniper',
  support: 'repair_ship',
};

export interface BuildChiVienUnitsParams {
  side: 'ally' | 'enemy';
  sourceId: string;
  count: number;
  level: number;
  existingSideUnits: CombatUnit[];
  adminConfig?: Partial<AdminConfig>;
  eventMods?: BattleUnitEventModifiers;
  engineerShieldBoost?: boolean;
  startIdx?: number;
  slotOffset?: number;
  formationConfigOverride?: FormationConfig;
  rng?: () => number;
  onNpcBuffLog?: (
    unit: CombatUnit,
    buffs: Partial<Record<BuffCardKind, ActiveBuffEntry>>
  ) => void;
}

/**
 * CV-MID-a ITEM 2: Shared chi viện unit builder extracted from combatInit.
 * Builds `count` units for either 'ally' (`ally_chivien_<src>_<n>`) or
 * 'enemy' (`enemy_chivien_<src>_<n>`), placing each into a free formation slot
 * (row by class, next available formationCol) without altering existing rows.
 */
export function buildChiVienUnits(params: BuildChiVienUnitsParams): CombatUnit[] {
  const {
    side,
    sourceId,
    count,
    level,
    existingSideUnits,
    adminConfig,
    eventMods,
    engineerShieldBoost,
    startIdx = 0,
    slotOffset,
    formationConfigOverride,
    rng = Math.random,
    onNpcBuffLog,
  } = params;
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount <= 0) return [];

  const classIds: MechClassId[] = MECH_CLASS_LIST.map((c) => c.id);
  const baseFormationCfg = sanitizeFormationConfig(adminConfig?.formation);
  const expandedFormationCfg =
    formationConfigOverride ??
    scaleFormationConfigForSideSize(
      baseFormationCfg,
      existingSideUnits.length + safeCount
    );
  const usedIds = new Set(existingSideUnits.map((u) => u.id));
  const safeLevel = Math.max(1, Math.floor(level));
  const builtUnits: CombatUnit[] = [];

  for (let k = 0; k < safeCount; k++) {
    const offset =
      slotOffset !== undefined ? slotOffset + k : existingSideUnits.length + k;
    const unitClass = classIds[offset % classIds.length];
    const rowCounts = getRowCounts([...existingSideUnits, ...builtUnits]);
    const unitRow: CombatRow = pickRowForClass(
      unitClass,
      rowCounts,
      expandedFormationCfg
    );

    let maxCol = -1;
    for (const u of existingSideUnits) {
      if (u.row === unitRow) maxCol = Math.max(maxCol, u.formationCol ?? 0);
    }
    for (const u of builtUnits) {
      if (u.row === unitRow) maxCol = Math.max(maxCol, u.formationCol ?? 0);
    }
    const formationCol = maxCol + 1;

    const unitBuffs = rollNpcBuffCards(
      rng,
      side,
      safeLevel,
      false,
      false,
      adminConfig
    );

    let idSuffix = startIdx + k + 1;
    const idPrefix = side === 'enemy' ? 'enemy_chivien' : 'ally_chivien';
    while (usedIds.has(`${idPrefix}_${sourceId}_${idSuffix}`)) {
      idSuffix += 1;
    }
    const unitId = `${idPrefix}_${sourceId}_${idSuffix}`;
    usedIds.add(unitId);

    let unitName: string;
    let callsign: string;
    let archetype: EnemyArchetype | undefined;
    let resolvedClassId: MechClassId = unitClass;
    let hasLongRangeWeapon = false;

    if (side === 'enemy') {
      archetype = ENEMY_CHIVIEN_ARCHETYPE_BY_CLASS[unitClass] ?? 'drone';
      const archDef = ENEMY_ARCHETYPE_DEFS[archetype];
      resolvedClassId = archDef.classId;
      hasLongRangeWeapon = archetype === 'sniper';
      const prefix = randomItem(ENEMY_PREFIXES, rng);
      const baseName = randomItem(archDef.names, rng);
      unitName = `${prefix} ${baseName}`;
      callsign = `ECV-${idSuffix}`;
    } else {
      unitName =
        ALLY_PILOT_POOL.firstNames[offset % ALLY_PILOT_POOL.firstNames.length] ??
        `ChiVien-${idSuffix}`;
      callsign = `CV-${idSuffix}`;
    }

    const built = buildCombatUnit({
      id: unitId,
      name: unitName,
      callsign,
      side,
      row: unitRow,
      formationCol,
      ...(hasLongRangeWeapon ? { hasLongRangeWeapon: true } : {}),
      isPlayer: false,
      classId: resolvedClassId,
      ...(archetype ? { archetype } : {}),
      level: safeLevel,
      allocatedPoints: generateNpcAllocations(resolvedClassId, safeLevel, rng),
      npcBuffs: unitBuffs,
      adminConfig,
      eventMods,
    });

    const taggedBase: CombatUnit = {
      ...built,
      garrisonFrom: sourceId,
    };
    const finalUnit: CombatUnit =
      side === 'ally' && engineerShieldBoost
        ? {
            ...taggedBase,
            derived: {
              ...taggedBase.derived,
              maxShield: Math.round(taggedBase.derived.maxShield * 1.25),
            },
            shield: Math.round(taggedBase.derived.maxShield * 1.25),
          }
        : taggedBase;

    if (onNpcBuffLog) {
      onNpcBuffLog(finalUnit, unitBuffs);
    }
    builtUnits.push(finalUnit);
  }

  return builtUnits;
}

export interface ChiVienArrivalResult {
  units: CombatUnit[];
  pendingChiVien: PendingChiVienEntry[];
  lifeInfo?: BattleLifeInfo;
  chiVienBanner: BattleChiVienBanner | null;
  logs: CombatLogEntry[];
  addedCount: number;
  allySize: number;
  enemySize: number;
}

/**
 * CV-MID-a ITEM 3: Shared round-wrap arrival helper called at every round wrap
 * BEFORE `sortTurnOrder` so newly arrived chi viện units act in `nextRound`.
 * Trims arrivals to free slots under the battle ceiling per side, logs trim &
 * arrival lines, places units into free formation slots without moving existing
 * units, and sets `chiVienBanner` for UI (CV-MID-b).
 */
export function applyChiVienArrivals(
  battle: Pick<
    BattleState,
    'units' | 'pendingChiVien' | 'lifeInfo' | 'allySize' | 'enemySize'
  >,
  nextRound: number,
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random
): ChiVienArrivalResult {
  const pending = battle.pendingChiVien ?? [];
  const defaultAllySize =
    battle.allySize ?? battle.units.filter((u) => u.side === 'ally').length;
  const defaultEnemySize =
    battle.enemySize ?? battle.units.filter((u) => u.side === 'enemy').length;

  if (pending.length === 0) {
    return {
      units: battle.units,
      pendingChiVien: [],
      lifeInfo: battle.lifeInfo,
      chiVienBanner: null,
      logs: [],
      addedCount: 0,
      allySize: defaultAllySize,
      enemySize: defaultEnemySize,
    };
  }

  const arriving = pending.filter((p) => p.arriveRound === nextRound);
  const remaining = pending.filter((p) => p.arriveRound > nextRound);
  if (arriving.length === 0) {
    return {
      units: battle.units,
      pendingChiVien: remaining,
      lifeInfo: battle.lifeInfo,
      chiVienBanner: null,
      logs: [],
      addedCount: 0,
      allySize: defaultAllySize,
      enemySize: defaultEnemySize,
    };
  }

  const battleCeiling = getEffectiveBattleCeiling(adminConfig);
  const currentUnits: CombatUnit[] = [...battle.units];
  const logs: CombatLogEntry[] = [];
  let latestBanner: BattleChiVienBanner | null = null;
  let totalAdded = 0;
  const nextChiVienEntries = battle.lifeInfo
    ? battle.lifeInfo.chiVien.map((e) => ({ ...e }))
    : null;

  for (const entry of arriving) {
    const sideUnits = currentUnits.filter((u) => u.side === entry.side);
    const freeSlots = Math.max(0, battleCeiling - sideUnits.length);
    const want = Math.max(0, Math.floor(entry.count));
    const spawnCount = Math.min(want, freeSlots);
    const trimmed = Math.max(0, want - spawnCount);
    const baseName = getMapNodeById(entry.sourceId)?.name ?? entry.sourceId;

    if (trimmed > 0) {
      logs.push({
        id: nextId('log'),
        round: nextRound,
        actorName: baseName,
        tag: 'SYSTEM',
        templateKey: 'log.chiVienTrimmed',
        params: {
          sectorId: entry.sourceId,
          baseName,
          side: entry.side,
          trimmed,
          ceiling: battleCeiling,
        },
      });
    }

    if (spawnCount > 0) {
      const built = buildChiVienUnits({
        side: entry.side,
        sourceId: entry.sourceId,
        count: spawnCount,
        level: entry.level,
        existingSideUnits: sideUnits,
        adminConfig,
        rng,
      });
      currentUnits.push(...built);
      totalAdded += built.length;
      logs.push({
        id: nextId('log'),
        round: nextRound,
        actorName: baseName,
        tag: 'SYSTEM',
        templateKey: 'log.chiVienArrived',
        params: {
          sectorId: entry.sourceId,
          baseName,
          side: entry.side,
          count: built.length,
          round: nextRound,
        },
      });
      latestBanner = {
        side: entry.side,
        sourceId: entry.sourceId,
        count: built.length,
        round: nextRound,
      };
    }

    if (nextChiVienEntries) {
      const idx = nextChiVienEntries.findIndex(
        (e) =>
          e.id === entry.sourceId &&
          (e.side ?? 'ally') === entry.side &&
          e.arriveRound === nextRound
      );
      if (idx >= 0) {
        nextChiVienEntries[idx] = {
          ...nextChiVienEntries[idx],
          arrived: spawnCount > 0,
          n: spawnCount,
        };
      }
    }
  }

  return {
    units: currentUnits,
    pendingChiVien: remaining,
    lifeInfo:
      battle.lifeInfo && nextChiVienEntries
        ? { ...battle.lifeInfo, chiVien: nextChiVienEntries }
        : battle.lifeInfo,
    chiVienBanner: latestBanner,
    logs,
    addedCount: totalAdded,
    allySize: Math.min(
      battleCeiling,
      currentUnits.filter((u) => u.side === 'ally').length
    ),
    enemySize: Math.min(
      battleCeiling,
      currentUnits.filter((u) => u.side === 'enemy').length
    ),
  };
}

export interface FleetEventBattleOverride {
  eventId: string;
  isAllIn?: boolean;
  allySizeOverride?: BattleSize;
  enemySizeOverride?: BattleSize;
  includeLeader?: boolean;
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
  nowMs?: number,
  useAllySpares = true,
  autoJoinOverride?: AutoJoinBattleOverride | null,
  musterOrder?: MusterOrder | null,
  escortCount?: number,
  cmdrPick?: number,
  fleetEventOverride?: FleetEventBattleOverride | null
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
  const rawAllyEventMods =
    activeEvents.length > 0
      ? getBattleUnitEventModifiers('player', { ...eventCtx, events: activeEvents })
      : undefined;
  const rawEnemyEventMods =
    activeEvents.length > 0
      ? getBattleUnitEventModifiers('enemy', { ...eventCtx, events: activeEvents })
      : undefined;
  const isPirateBattle =
    resolvedKind === 'event' && isPirateIncidentId(sourceId);
  const baseDefenseBonus = getBattleBaseDefenseBonus(
    pilot,
    sector.id,
    adminConfig
  );
  const baseBuffMods =
    sectorId && getMapNodeById(sectorId)
      ? getBaseBuffMods(
          pilot,
          sector.id,
          isPirateBattle ? 'pirate' : resolvedKind,
          adminConfig?.baseBuffs,
          isPirateBattle,
          adminConfig?.baseCapture
        )
      : null;
  const allyPolicyBonus = getBattlePolicySideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'ally',
    adminConfig
  );
  const enemyPolicyBonus = getBattlePolicySideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'enemy',
    adminConfig
  );
  const capitalDefense = evaluateCapitalDefenseAtBattleStart({
    pilot,
    sector,
    kind: resolvedKind,
    sourceId,
    adminConfig,
  });
  const baseCombatSkills = evaluateBaseCombatSkillsAtBattleStart({
    pilot,
    sector,
    kind: resolvedKind,
    sourceId,
    adminConfig,
  });
  const allyBaseEventMods = mergeBaseCombatSkillsIntoEventMods(
    mergeCapitalDefenseIntoEventMods(
      mergePolicyIntoEventMods(
        mergeBaseBuffsIntoEventMods(
          mergeBaseDefenseIntoEventMods(rawAllyEventMods, baseDefenseBonus, 'ally'),
          baseBuffMods,
          'ally'
        ),
        allyPolicyBonus
      ),
      capitalDefense,
      'ally'
    ),
    baseCombatSkills,
    'ally'
  );
  const playerNationBuffBonus = getNationBuffsBattleSideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'ally',
    {
      forPlayerUnit: true,
      nationBuffsCfg: adminConfig?.nationBuffs,
    }
  );
  const allySideNationBuffBonus = getNationBuffsBattleSideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'ally',
    {
      forPlayerUnit: false,
      nationBuffsCfg: adminConfig?.nationBuffs,
    }
  );
  const enemyNationBuffBonus = getNationBuffsBattleSideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'enemy',
    {
      forPlayerUnit: false,
      isCapitalGuardian: false,
      nationBuffsCfg: adminConfig?.nationBuffs,
    }
  );
  const enemyGuardianNationBuffBonus = getNationBuffsBattleSideBonus(
    pilot,
    sector.id,
    resolvedKind,
    'enemy',
    {
      forPlayerUnit: false,
      isCapitalGuardian: true,
      nationBuffsCfg: adminConfig?.nationBuffs,
    }
  );
  const allyMothershipAura = getMothershipAuraForSector(
    pilot,
    sector.id,
    'ally',
    adminConfig
  );
  const enemyMothershipAura = getMothershipAuraForSector(
    pilot,
    sector.id,
    'enemy',
    adminConfig
  );
  const mergeAuraDmg = (
    mods: BattleUnitEventModifiers | undefined,
    dmgPct: number
  ): BattleUnitEventModifiers | undefined => {
    if (dmgPct <= 0) return mods;
    return {
      hpPct: mods?.hpPct ?? 0,
      defPct: mods?.defPct ?? 0,
      shieldPct: mods?.shieldPct ?? 0,
      spRegenPct: mods?.spRegenPct ?? 0,
      critRatePct: mods?.critRatePct ?? 0,
      damagePct: (mods?.damagePct ?? 0) + dmgPct,
      damageVsPiratePct: mods?.damageVsPiratePct ?? 0,
      ...(mods?.accDeltaPct !== undefined ? { accDeltaPct: mods.accDeltaPct } : {}),
      ...(mods?.dmgVsStealthFastPct !== undefined
        ? { dmgVsStealthFastPct: mods.dmgVsStealthFastPct }
        : {}),
    };
  };
  const worldOpMods = getWorldOpBattleMods(pilot, sector.id);
  const playerEventMods = mergeAuraDmg(
    mergeWorldOpIntoEventMods(
      mergeNationBuffsIntoEventMods(allyBaseEventMods, playerNationBuffBonus),
      worldOpMods.ally
    ),
    allyMothershipAura.dmgPct
  );
  const allyEventMods = mergeAuraDmg(
    mergeWorldOpIntoEventMods(
      mergeNationBuffsIntoEventMods(allyBaseEventMods, allySideNationBuffBonus),
      worldOpMods.ally
    ),
    allyMothershipAura.dmgPct
  );
  const enemyBaseEventMods = mergeBaseCombatSkillsIntoEventMods(
    mergeCapitalDefenseIntoEventMods(
      mergePolicyIntoEventMods(
        mergeBaseBuffsIntoEventMods(
          mergeBaseDefenseIntoEventMods(rawEnemyEventMods, baseDefenseBonus, 'enemy'),
          baseBuffMods,
          'enemy'
        ),
        enemyPolicyBonus
      ),
      capitalDefense,
      'enemy'
    ),
    baseCombatSkills,
    'enemy'
  );
  const enemyEventMods = mergeAuraDmg(
    mergeWorldOpIntoEventMods(
      mergeNationBuffsIntoEventMods(enemyBaseEventMods, enemyNationBuffBonus),
      worldOpMods.enemy
    ),
    enemyMothershipAura.dmgPct
  );
  const enemyGuardianEventMods = mergeAuraDmg(
    mergeWorldOpIntoEventMods(
      mergeNationBuffsIntoEventMods(enemyBaseEventMods, enemyGuardianNationBuffBonus),
      worldOpMods.enemy
    ),
    enemyMothershipAura.dmgPct
  );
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
  const forceCommitCfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const hasExplicitOverride = explicitOverride !== null;
  const isFixedSizeBattle =
    hasExplicitOverride &&
    resolvedKind !== 'defend' &&
    resolvedKind !== 'assault';
  const isDefendWithOverride =
    hasExplicitOverride && resolvedKind === 'defend';
  const forceCommitOn =
    forceCommitCfg.switchOn &&
    (!hasExplicitOverride || isFixedSizeBattle || isDefendWithOverride);
  let allySize: BattleSize = rolledSize.allies;
  let enemySize: BattleSize = rolledSize.enemies;
  let reinforcementCount = 0;
  let reinforcementSide: 'ally' | 'enemy' | null = null;
  // BR-10 ITEM 4: REINF-1 applies only when the reinforced base has NO pool (e.g. neutral base) or Force Commit is OFF
  const matchedHasForcePool =
    matchedSector !== undefined && hasBaseForcePool(pilot, matchedSector.id);
  if (
    explicitOverride === null &&
    matchedSector &&
    (resolvedKind === 'assault' || resolvedKind === 'defend') &&
    !(forceCommitOn && matchedHasForcePool)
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

  // LIFE-4 ITEM 1 / BR-2 ITEM 3: Security band battle modifiers apply ONLY to patrol & pirate events (zero rng calls)
  const baseLifeCfg = adminConfig?.baseLife
    ? sanitizeBaseLifeConfig(adminConfig.baseLife)
    : null;
  const sectorBaseRuntimeForLife = pilot.baseStates?.[sector.id];
  const sectorLifeForBattle = sectorBaseRuntimeForLife?.life;
  const isSecurityBandBattle =
    resolvedKind === 'patrol' ||
    (resolvedKind === 'event' && isPirateIncidentId(sourceId));
  let bandEnemyGearPlus = 0;
  let worldOpEnemyShipApplied = false;
  if (
    explicitOverride === null &&
    isSecurityBandBattle &&
    baseLifeCfg?.switches.life &&
    baseLifeCfg.switches.security &&
    sectorLifeForBattle
  ) {
    const bandRes = getSecurityBand(sectorLifeForBattle.score, baseLifeCfg);
    const sectorLifeMods = getBaseModifiers(
      {
        baseType: sector.baseType,
        ...(sector.baseTypeVariant ? { baseTypeVariant: sector.baseTypeVariant } : {}),
        tier: sectorLifeForBattle.tier,
        traits: sectorLifeForBattle.traits,
        buildings: sectorLifeForBattle.buildings
          .filter((b) => b.level > 0)
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
        pop: sectorLifeForBattle.pop,
        effects: sectorLifeForBattle.effectRows,
        mkFloor: sectorLifeForBattle.mkFloor,
        capitalScaled: sectorLifeForBattle.capitalScaled,
      },
      baseLifeCfg,
      adminConfig?.baseTypes
    );
    const safeBandAllyShips = Math.max(0, bandRes.band.allyShips);
    allySize = Math.max(
      1,
      Math.min(battleCeiling, allySize + safeBandAllyShips)
    ) as BattleSize;
    const bandEnemyShipPct =
      bandRes.band.enemyShipPct +
      sectorLifeMods.enemyShipPct +
      worldOpMods.enemyShipPct;
    worldOpEnemyShipApplied = true;
    if (bandEnemyShipPct !== 0) {
      enemySize = applyEnemyCountBonus(
        enemySize,
        bandEnemyShipPct,
        battleCeiling,
        true
      ) as BattleSize;
    }
    const isMostDangerousBand =
      baseLifeCfg.security.bands.length > 0 &&
      bandRes.index === baseLifeCfg.security.bands.length - 1;
    bandEnemyGearPlus = isMostDangerousBand ? 1 : 0;
  }

  // STORY-1a: World-op ship count bonuses (additive hook on enemyShipPct / allyShipPct)
  if (
    explicitOverride === null &&
    !worldOpEnemyShipApplied &&
    worldOpMods.enemyShipPct !== 0
  ) {
    enemySize = applyEnemyCountBonus(
      enemySize,
      worldOpMods.enemyShipPct,
      battleCeiling,
      true
    ) as BattleSize;
  }
  if (explicitOverride === null && worldOpMods.allyShipPct !== 0) {
    allySize = applyEnemyCountBonus(
      allySize,
      worldOpMods.allyShipPct,
      battleCeiling,
      true
    ) as BattleSize;
  }

  // BR-5 ITEM 4: Hậu thuẫn grants +floor(rank/3) ships to the holder side size (clamped to battleCeiling)
  if (explicitOverride === null && baseBuffMods && baseBuffMods.extraShips > 0) {
    if (baseBuffMods.holderSide === 'ally') {
      allySize = Math.max(
        1,
        Math.min(battleCeiling, allySize + baseBuffMods.extraShips)
      ) as BattleSize;
    } else {
      enemySize = Math.max(
        1,
        Math.min(battleCeiling, enemySize + baseBuffMods.extraShips)
      ) as BattleSize;
    }
  }

  // EVENT2-B: Resolve linked Fleet Event (pirate season, sao_huyet, allInAttack)
  const matchedSourceMission =
    resolvedKind === 'mission' && sourceId
      ? Object.values(pilot.baseStates ?? {})
          .flatMap((bs) => bs?.life?.missions ?? [])
          .find((m) => m.id === sourceId)
      : undefined;
  let linkedFleetEvent =
    fleetEventOverride?.eventId
      ? getActiveFleetEventById(pilot, fleetEventOverride.eventId)
      : matchedSourceMission?.fleetEventId
        ? getActiveFleetEventById(pilot, matchedSourceMission.fleetEventId)
        : null;
  let linkedFleetEventRow = linkedFleetEvent
    ? getFleetEventRow(adminConfig?.fleetEvents, linkedFleetEvent.rowId) ??
      DEFAULT_PIRATE_SEASON_ROW
    : null;
  if (
    !linkedFleetEvent &&
    resolvedKind === 'event' &&
    isPirateIncidentId(sourceId)
  ) {
    const pirateEventSize = computeFleetEventPirateBattleSize(
      pilot,
      sector.id,
      sector.squadSize ?? 4,
      adminConfig?.fleetEvents,
      rng
    );
    if (pirateEventSize) {
      linkedFleetEvent = pirateEventSize.event;
      linkedFleetEventRow = pirateEventSize.row;
      enemySize = Math.max(
        1,
        Math.min(battleCeiling, pirateEventSize.enemySize)
      ) as BattleSize;
    }
  }
  // EVENT2-C: Mothership aura (+2 GEAR within 2 hops for own side)
  if (explicitOverride === null) {
    if (allyMothershipAura.active && allyMothershipAura.extraGear > 0) {
      allySize = Math.max(
        1,
        Math.min(battleCeiling, allySize + allyMothershipAura.extraGear)
      ) as BattleSize;
    }
    if (enemyMothershipAura.active && enemyMothershipAura.extraGear > 0) {
      enemySize = Math.max(
        1,
        Math.min(battleCeiling, enemySize + enemyMothershipAura.extraGear)
      ) as BattleSize;
    }
  }

  // EVENT2-C: Mothership tau_me mission or host base defense join
  let hostDefenseMothership: ReturnType<typeof evaluateMothershipHostDefense> = null;
  if (
    !linkedFleetEvent &&
    (resolvedKind === 'assault' || resolvedKind === 'defend')
  ) {
    hostDefenseMothership = evaluateMothershipHostDefense(
      pilot,
      sector.id,
      adminConfig,
      rng
    );
    if (hostDefenseMothership) {
      const defSide =
        hostDefenseMothership.event.faction === 'allied' ? 'ally' : 'enemy';
      const extraTotal =
        hostDefenseMothership.escortsToJoin +
        (hostDefenseMothership.mothershipJoins ? 1 : 0);
      if (defSide === 'enemy' && resolvedKind === 'assault') {
        enemySize = Math.max(
          1,
          Math.min(battleCeiling, enemySize + extraTotal)
        ) as BattleSize;
        if (hostDefenseMothership.mothershipJoins) {
          linkedFleetEvent = hostDefenseMothership.event;
          linkedFleetEventRow = hostDefenseMothership.row;
        }
      } else if (defSide === 'ally' && resolvedKind === 'defend') {
        allySize = Math.max(
          1,
          Math.min(battleCeiling, allySize + extraTotal)
        ) as BattleSize;
      }
    }
  }

  if (fleetEventOverride?.allySizeOverride !== undefined) {
    allySize = Math.max(
      1,
      Math.min(battleCeiling, Math.floor(fleetEventOverride.allySizeOverride))
    ) as BattleSize;
  }
  if (fleetEventOverride?.enemySizeOverride !== undefined) {
    enemySize = Math.max(
      1,
      Math.min(battleCeiling, Math.floor(fleetEventOverride.enemySizeOverride))
    ) as BattleSize;
  } else if (
    matchedSourceMission?.kind === 'sao_huyet' &&
    linkedFleetEvent
  ) {
    enemySize = Math.max(
      1,
      Math.min(battleCeiling, Math.max(1, linkedFleetEvent.pool))
    ) as BattleSize;
  } else if (
    (matchedSourceMission?.kind === 'tau_me' ||
      (linkedFleetEvent?.leaderKind === 'mothership' && !hostDefenseMothership)) &&
    linkedFleetEvent &&
    linkedFleetEventRow
  ) {
    const minEsc = Math.max(0, Math.floor(linkedFleetEventRow.battleMin));
    const maxEsc = Math.max(minEsc, Math.floor(linkedFleetEventRow.battleMax));
    const spanEsc = maxEsc - minEsc + 1;
    const rolledEsc =
      linkedFleetEvent.pool <= 0
        ? 0
        : spanEsc <= 1
          ? minEsc
          : minEsc + Math.floor(Math.max(0, Math.min(0.9999999, rng())) * spanEsc);
    const escortsInBattle = Math.min(
      linkedFleetEvent.pool,
      rolledEsc,
      Math.max(0, battleCeiling - 1)
    );
    enemySize = Math.max(
      1,
      Math.min(battleCeiling, 1 + escortsInBattle)
    ) as BattleSize;
  }
  const includeFleetEventLeader = Boolean(
    linkedFleetEvent &&
      linkedFleetEventRow &&
      (fleetEventOverride?.includeLeader ||
        matchedSourceMission?.kind === 'sao_huyet' ||
        matchedSourceMission?.kind === 'tau_me' ||
        (hostDefenseMothership?.mothershipJoins ?? false) ||
        linkedFleetEventRow.leaderAppears === 'always')
  );

  const savedFormation = Array.isArray(pilot.squadFormation)
    ? pilot.squadFormation
    : [];
  const savedWingmen = savedFormation.filter((u) => !u.isPlayer);
  const allyBandBonusShips =
    explicitOverride === null &&
    isSecurityBandBattle &&
    baseLifeCfg?.switches.life &&
    baseLifeCfg.switches.security &&
    sectorLifeForBattle
      ? Math.max(0, getSecurityBand(sectorLifeForBattle.score, baseLifeCfg).band.allyShips)
      : 0;
  const allyHauThuanShips =
    explicitOverride === null &&
    baseBuffMods &&
    baseBuffMods.holderSide === 'ally' &&
    baseBuffMods.extraShips > 0
      ? baseBuffMods.extraShips
      : 0;
  const allyOwnNonBaseCount =
    1 +
    savedWingmen.length +
    (pilot.hiredWingman ? 1 : 0) +
    allyBandBonusShips +
    allyHauThuanShips;

  const gearRecoveryCfg = sanitizeGearRecoveryConfig(adminConfig?.gearRecovery);
  const hasAdminSizeOverride =
    adminConfig?.battleSizeOverride !== undefined &&
    adminConfig?.battleSizeOverride !== null;
  const autoJoinForcePlan = autoJoinOverride
    ? (() => {
        const wantAllies = Math.max(
          0,
          Math.min(battleCeiling, Math.floor(autoJoinOverride.remainingAllies))
        );
        const specs: PlannedForceUnitSpec[] = [];
        const rows: BattleForceCommitRow[] = [];
        let left = wantAllies;
        for (const cg of autoJoinOverride.committedGroups) {
          if (left <= 0) break;
          const take = Math.min(left, Math.max(0, Math.floor(cg.total)));
          if (take <= 0) continue;
          const takeRegular = Math.min(
            take,
            Math.max(0, Math.floor(cg.regularCount))
          );
          const takeSpare = Math.max(0, take - takeRegular);
          for (let idx = 0; idx < takeRegular; idx++) {
            specs.push({
              sectorId: sector.id,
              group: cg.group,
              layer: 'base',
              poolIndex: idx,
            });
          }
          for (let idx = 0; idx < takeSpare; idx++) {
            specs.push({
              sectorId: sector.id,
              group: cg.group,
              layer: 'base',
              poolIndex: takeRegular + idx,
              spare: true,
            });
          }
          rows.push({
            sectorId: sector.id,
            group: cg.group,
            count: take,
            layer: 'base',
            ...(takeSpare > 0 ? { spareCount: takeSpare } : {}),
          });
          left -= take;
        }
        // CMDR-1d ITEM 3: Lent helper fleet GEAR already in the auto run appear as that fleet's units
        for (const fg of autoJoinOverride.fleetGroups ?? []) {
          if (left <= 0) break;
          const take = Math.min(left, Math.max(0, Math.floor(fg.count)));
          if (take <= 0) continue;
          const fleetRec = findFleetById(pilot, fg.fleetId);
          const isCmdr =
            fg.kind === 'commander' || isCommanderFleet(fleetRec);
          const layer = isCmdr ? 'commander' : 'fleet';
          const fleetName = fleetRec?.name ?? fg.fleetId;
          rows.push({
            sectorId: sector.id,
            group: 'fleet',
            count: take,
            layer,
            fleetId: fg.fleetId,
            fleetName,
          });
          for (let idx = 0; idx < take; idx++) {
            specs.push({
              sectorId: sector.id,
              group: 'fleet',
              layer,
              poolIndex: idx,
              fleetId: fg.fleetId,
              fleetName,
            });
          }
          left -= take;
        }
        // CMDR-1c ITEM 4: Join-run adds commander escorts AFTER the units already fighting, up to battleCeiling.
        let joinEscortsAdded = 0;
        const allowJoinEscorts =
          !hasAdminSizeOverride &&
          (escortCount === undefined ||
            (Number.isFinite(escortCount) && Math.floor(escortCount) > 0));
        if (allowJoinEscorts) {
          const joinEscortFleets = getEscortFleetsForBattle(
            pilot,
            adminConfig?.fleets
          );
          let escortRemaining = Math.max(
            0,
            battleCeiling - allyOwnNonBaseCount - specs.length
          );
          if (typeof escortCount === 'number' && Number.isFinite(escortCount)) {
            escortRemaining = Math.min(
              escortRemaining,
              Math.max(0, Math.floor(escortCount))
            );
          }
          for (const ef of joinEscortFleets) {
            if (escortRemaining <= 0) break;
            const ready = Math.max(0, Math.floor(ef.pool.ready));
            const take = Math.min(ready, escortRemaining);
            if (take <= 0) continue;
            escortRemaining -= take;
            joinEscortsAdded += take;
            rows.push({
              sectorId: sector.id,
              group: 'fleet',
              count: take,
              layer: 'commander',
              fleetId: ef.id,
              fleetName: ef.name,
              escort: true,
            });
            for (let idx = 0; idx < take; idx++) {
              specs.push({
                sectorId: sector.id,
                group: 'fleet',
                layer: 'commander',
                poolIndex: idx,
                fleetId: ef.id,
                fleetName: ef.name,
                escort: true,
              });
            }
          }
        }
        return {
          active: true,
          battleCeiling,
          allyCeiling: battleCeiling,
          ally: {
            hasCommittingBase: true,
            hasEscorts: joinEscortsAdded > 0,
            committingSectorIds: [sector.id],
            rows,
            specs,
            totalRequested: wantAllies + joinEscortsAdded,
            totalCommitted: specs.length,
            stayedHome: 0,
            effectiveFillOrder: [...forceCommitCfg.fillOrder],
          },
          enemy: {
            hasCommittingBase: false,
            committingSectorIds: [],
            rows: [],
            specs: [],
            totalRequested: 0,
            totalCommitted: 0,
            stayedHome: 0,
            effectiveFillOrder: [...forceCommitCfg.fillOrder],
          },
        };
      })()
    : null;

  const fixedSizeAllyCap = isFixedSizeBattle
    ? computeFixedSizeAllyCap(
        enemySize,
        forceCommitCfg.fixedSizeAllyPct ?? 150,
        battleCeiling
      )
    : battleCeiling;

  const forcePlan = autoJoinForcePlan
    ? autoJoinForcePlan
    : forceCommitOn
      ? planBattleForceCommit({
          pilot,
          sectorId: sector.id,
          kind: resolvedKind,
          sourceId,
          allyNonBaseCount: allyOwnNonBaseCount,
          enemyNonBaseCount: 0,
          adminConfig,
          rng,
          useAllySpares,
          includeEscorts: !hasAdminSizeOverride,
          ...(escortCount !== undefined ? { escortCount } : {}),
          ...(cmdrPick !== undefined ? { cmdrPick } : {}),
          ...(isFixedSizeBattle ? { allyCeilingOverride: fixedSizeAllyCap } : {}),
          ...(hasExplicitOverride ? { skipEnemyCommit: true } : {}),
          ...(musterOrder ? { musterOrder } : {}),
          enemySizeForCap: enemySize,
          allyBaseSizeWithoutEscorts: Math.min(
            battleCeiling,
            allySize + (pilot.hiredWingman ? 1 : 0)
          ),
        })
      : null;

  const allyEscortOnlySpecsCount =
    forcePlan && !forcePlan.ally.hasCommittingBase && forcePlan.ally.hasEscorts
      ? forcePlan.ally.specs.length
      : 0;
  if (forcePlan?.ally.hasCommittingBase) {
    // Non-base ally units = player + saved wingmen + band/buff escorts (hired merc added separately below)
    const nonMercOwn =
      1 + savedWingmen.length + allyBandBonusShips + allyHauThuanShips;
    allySize = Math.max(1, Math.min(battleCeiling, nonMercOwn)) as BattleSize;
  } else if (allyEscortOnlySpecsCount > 0) {
    // CMDR-1c ITEM 3: No own base commits — escorts still join, and generic wingmen fill the rest
    // so the ally side is never smaller than it would be today without escorts.
    const nonMercOwn =
      1 + savedWingmen.length + allyBandBonusShips + allyHauThuanShips;
    allySize = Math.max(
      1,
      Math.min(
        battleCeiling,
        Math.max(nonMercOwn, allySize - allyEscortOnlySpecsCount)
      )
    ) as BattleSize;
  }
  if (autoJoinOverride) {
    enemySize = Math.max(
      1,
      Math.min(battleCeiling, Math.floor(autoJoinOverride.remainingEnemies))
    ) as BattleSize;
  } else if (forcePlan?.enemy.hasCommittingBase) {
    enemySize = Math.max(
      1,
      Math.min(battleCeiling, forcePlan.enemy.specs.length)
    ) as BattleSize;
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
    eventMods: playerEventMods,
  });

  // 2. AI Ally Wingmen (matching effectiveSquadCount - 1)
  const usedNames = new Set<string>([playerUnit.name]);
  const usedCallsigns = new Set<string>([playerUnit.callsign]);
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
      Math.max(1, activeGear.level + levelJitter + worldOpMods.allyLevelPlus)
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

  // TANGVIEN-1 ITEM 2: Roll Tăng viện extra GEAR per side at battle start (respecting battleCeiling)
  const enemyTvSide = isPirateBattle ? 'pirate' : 'hostile';
  const enemyTvStacks =
    explicitOverride === null && !autoJoinOverride
      ? getTangVienStacks(pilot, sector.id, enemyTvSide, adminConfig?.baseBuffs)
      : 0;
  const enemyTvRolled =
    enemyTvStacks > 0
      ? rollTangVienExtraGear(enemyTvStacks, adminConfig?.baseBuffs, rng)
      : 0;
  const allyTvStacks =
    explicitOverride === null && !autoJoinOverride
      ? getTangVienStacks(pilot, sector.id, 'allied', adminConfig?.baseBuffs)
      : 0;
  const allyTvRolled =
    allyTvStacks > 0
      ? rollTangVienExtraGear(allyTvStacks, adminConfig?.baseBuffs, rng)
      : 0;
  let allyTvAdded = 0;
  let allyTvTrimmed = 0;
  let enemyTvAdded = 0;
  let enemyTvTrimmed = 0;

  // LIFE-4 / BR-10 ITEM 4 / BR-16a ITEM 2 / TANGVIEN-1 ITEM 2: Force Commit + Royal Reinforcements + Tăng viện + legacy garrison / chi viện
  let garrisonJoined = 0;
  let chiVienEntries: BattleChiVienEntry[] = [];
  const pendingChiVien: PendingChiVienEntry[] = [];
  const hasAllyRoyal = Boolean(
    capitalDefense?.active &&
      capitalDefense.holderSide === 'ally' &&
      capitalDefense.royalExtraGear > 0
  );
  const hasAllyForceSpecs = Boolean(
    forcePlan &&
      (forcePlan.ally.hasCommittingBase || Boolean(forcePlan.ally.hasEscorts))
  );
  const shouldBuildExtraAllies =
    hasAllyRoyal ||
    allyTvRolled > 0 ||
    hasAllyForceSpecs ||
    Boolean(
      baseLifeCfg?.switches.life &&
        (baseLifeCfg.switches.garrison || baseLifeCfg.switches.chiVien)
    );
  if (shouldBuildExtraAllies) {
    const effectiveAllyCeiling = isFixedSizeBattle
      ? Math.min(
          battleCeiling,
          Math.max(fixedSizeAllyCap, forcePlan?.allyCeiling ?? fixedSizeAllyCap)
        )
      : battleCeiling;
    const maxExtraAllySlots = Math.max(0, effectiveAllyCeiling - allyUnits.length);
    let remainingAllySlots = maxExtraAllySlots;
    const extraSpawnSpecs: Array<{
      sourceId: string;
      level: number;
      isChiVien: boolean;
      isTangVien?: boolean;
      forceGroup?: ForceCommitRowId | 'royal';
      spare?: boolean;
      fleetId?: string;
      fleetName?: string;
      escort?: boolean;
      idx: number;
    }> = [];

    const resolveGarrisonUnitLevel = (srcSectorId: string): number => {
      const srcNode = getMapNodeById(srcSectorId);
      const srcLife = pilot.baseStates?.[srcSectorId]?.life;
      if (!srcNode || !srcLife) return Math.max(1, activeGear.level);
      if (baseLifeCfg) {
        const srcMods = getBaseModifiers(
          {
            baseType: srcNode.baseType,
            ...(srcNode.baseTypeVariant
              ? { baseTypeVariant: srcNode.baseTypeVariant }
              : {}),
            tier: srcLife.tier,
            traits: srcLife.traits,
            buildings: srcLife.buildings
              .filter((b) => b.level > 0)
              .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
            pop: srcLife.pop,
            garrison: srcLife.garrison,
            support: srcLife.support,
            effects: srcLife.effectRows,
            mkFloor: srcLife.mkFloor,
            capitalScaled: srcLife.capitalScaled,
          },
          baseLifeCfg,
          adminConfig?.baseTypes
        );
        return Math.max(1, activeGear.level - 2 + srcMods.effectiveTier);
      }
      return Math.max(1, activeGear.level - 2 + srcLife.tier);
    };

    if (hasAllyForceSpecs && forcePlan && remainingAllySlots > 0) {
      const toTake = Math.min(forcePlan.ally.specs.length, remainingAllySlots);
      garrisonJoined = toTake;
      remainingAllySlots -= toTake;
      const levelCache = new Map<string, number>();
      for (let idx = 0; idx < toTake; idx++) {
        const spec = forcePlan.ally.specs[idx];
        let lv = levelCache.get(spec.sectorId);
        if (lv === undefined) {
          lv = resolveGarrisonUnitLevel(spec.sectorId);
          levelCache.set(spec.sectorId, lv);
        }
        extraSpawnSpecs.push({
          sourceId: spec.sectorId,
          level: lv,
          isChiVien: false,
          forceGroup: spec.group,
          ...(spec.spare ? { spare: true } : {}),
          ...(spec.fleetId ? { fleetId: spec.fleetId } : {}),
          ...(spec.fleetName ? { fleetName: spec.fleetName } : {}),
          ...(spec.escort ? { escort: true } : {}),
          idx,
        });
      }
    } else if (
      !forceCommitOn &&
      baseLifeCfg?.switches.life &&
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
      const garrisonLv = resolveGarrisonUnitLevel(sector.id);
      for (let g = 0; g < garrisonJoined; g++) {
        extraSpawnSpecs.push({
          sourceId: sector.id,
          level: garrisonLv,
          isChiVien: false,
          idx: g,
        });
      }
    }

    // BR-16a ITEM 2 + CMDR-1c ITEM 1: Viện binh hoàng gia for allied capital holder
    // (inserted after escort rows and local specs, never before escort rows).
    if (hasAllyRoyal && capitalDefense && maxExtraAllySlots > 0) {
      const allyRoyalAnchor = computePartyAnchorLevel(allyUnits, activeGear.level);
      const allyRoyalLevel = Math.max(
        1,
        allyRoyalAnchor + capitalDefense.royalLevelPlus
      );
      let insertAt = 0;
      for (let sIdx = 0; sIdx < extraSpawnSpecs.length; sIdx++) {
        if (
          extraSpawnSpecs[sIdx].escort ||
          extraSpawnSpecs[sIdx].forceGroup === 'local'
        ) {
          insertAt = sIdx + 1;
        }
      }
      const royalSpecs = Array.from(
        { length: capitalDefense.royalExtraGear },
        (_, rIdx) => ({
          sourceId: sector.id,
          level: allyRoyalLevel,
          isChiVien: false,
          forceGroup: 'royal' as const,
          idx: rIdx,
        })
      );
      extraSpawnSpecs.splice(insertAt, 0, ...royalSpecs);
      if (extraSpawnSpecs.length > maxExtraAllySlots) {
        extraSpawnSpecs.length = maxExtraAllySlots;
      }
      remainingAllySlots = Math.max(0, maxExtraAllySlots - extraSpawnSpecs.length);
      capitalDefense.royalSpawnedCount = extraSpawnSpecs.filter(
        (s) => s.forceGroup === 'royal'
      ).length;
      garrisonJoined = extraSpawnSpecs.filter(
        (s) => !s.isChiVien && s.forceGroup !== 'royal'
      ).length;
    }

    const pendingChiVienAlly: PendingChiVienEntry[] = [];
    if (
      baseLifeCfg?.switches.life &&
      baseLifeCfg.switches.chiVien &&
      matchedSector &&
      (resolvedKind === 'defend' || resolvedKind === 'assault')
    ) {
      const alreadyCommittedSet = new Set(
        forcePlan?.ally.committingSectorIds ?? []
      );
      const chiVienRoll = rollChiVienForBattle(
        pilot,
        sector.id,
        baseLifeCfg,
        rng,
        { side: 'ally', forceCommitCfg: adminConfig?.forceCommit }
      );
      const arrivedCountById = new Map<string, number>();
      for (const sender of chiVienRoll.arrivedBySender) {
        if (alreadyCommittedSet.has(sender.id)) continue;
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
      for (const late of chiVienRoll.lateBySender) {
        if (alreadyCommittedSet.has(late.id)) continue;
        const senderLv = Math.max(1, activeGear.level - 2 + late.tier);
        pendingChiVienAlly.push({
          side: 'ally',
          sourceId: late.id,
          count: late.count,
          level: senderLv,
          tier: late.tier,
          arriveRound: late.arriveRound,
        });
      }
      chiVienEntries = chiVienRoll.entries
        .filter((e) => !alreadyCommittedSet.has(e.id))
        .map((e) => {
          if (!e.arrived) return e;
          const actual = arrivedCountById.get(e.id) ?? 0;
          return {
            ...e,
            id: e.id,
            n: actual,
            arrived: actual > 0,
            side: 'ally' as const,
            arriveRound: 1,
          };
        });
    }
    pendingChiVien.push(...pendingChiVienAlly);

    // TANGVIEN-1 ITEM 2: Append allied Tăng viện extra GEAR (same level rules as normal units, trimmed by ceiling)
    if (allyTvRolled > 0) {
      allyTvAdded = Math.min(allyTvRolled, remainingAllySlots);
      allyTvTrimmed = Math.max(0, allyTvRolled - allyTvAdded);
      remainingAllySlots -= allyTvAdded;
      const allyTvLevel = resolveGarrisonUnitLevel(sector.id);
      for (let t = 0; t < allyTvAdded; t++) {
        extraSpawnSpecs.push({
          sourceId: sector.id,
          level: allyTvLevel,
          isChiVien: false,
          isTangVien: true,
          idx: t,
        });
      }
    }

    const secCfgForBattle = sanitizeSecretariesConfig(adminConfig?.secretaries);
    const admCfgForBattle = sanitizeAdmiralsConfig(adminConfig?.admirals);
    const currentDayForBattle = pilot.worldClock?.worldDay;
    const fleetPresentOfficersCache = new Map<string, string[]>();
    const fleetOfficerCursor = new Map<string, number>();
    const getPresentOfficersForFleet = (fleetRec: Fleet): string[] => {
      const cached = fleetPresentOfficersCache.get(fleetRec.id);
      if (cached) return cached;
      const seated = getFleetSeatedOfficerIds(fleetRec);
      const present = seated.filter((admId) => {
        const transit = fleetRec.command?.transit;
        if (Array.isArray(transit) && currentDayForBattle !== undefined) {
          const entry = transit.find((t) => t.admiralId === admId);
          if (entry && Math.floor(currentDayForBattle) < entry.arriveDay) {
            return false;
          }
        }
        const secAssign = getSecretaryAssignment(pilot, admId);
        if (
          secAssign &&
          (secAssign.posting === 'at_hq' || secAssign.posting === 'with_commander')
        ) {
          return false;
        }
        return true;
      });
      fleetPresentOfficersCache.set(fleetRec.id, present);
      return present;
    };

    if (extraSpawnSpecs.length > 0) {
      const expandedAllyFormationCfg = scaleFormationConfigForSideSize(
        formationConfig,
        allyUnits.length + extraSpawnSpecs.length
      );
      const addedAllies: CombatUnit[] = [];
      const usedAllyFleetPilotNames = new Set<string>();
      for (let k = 0; k < extraSpawnSpecs.length; k++) {
        const spec = extraSpawnSpecs[k];
        if (spec.isChiVien) {
          const builtCv = buildChiVienUnits({
            side: 'ally',
            sourceId: spec.sourceId,
            count: 1,
            level: spec.level,
            existingSideUnits: [...allyUnits, ...addedAllies],
            adminConfig,
            eventMods: allyEventMods,
            engineerShieldBoost: pilot.engineerShieldBoost,
            startIdx: spec.idx,
            slotOffset: allyUnits.length + k,
            formationConfigOverride: expandedAllyFormationCfg,
            rng,
            onNpcBuffLog: pushNpcBuffLog,
          });
          addedAllies.push(...builtCv);
          continue;
        }
        const unitClass = classIds[(allyUnits.length + k) % classIds.length];
        const allyRowCounts = getRowCounts([...allyUnits, ...addedAllies]);
        const unitRow = pickRowForClass(
          unitClass,
          allyRowCounts,
          expandedAllyFormationCfg
        );
        const isFleetSpec = spec.forceGroup === 'fleet' && Boolean(spec.fleetId);
        const fleetRec = isFleetSpec && spec.fleetId
          ? findFleetById(pilot, spec.fleetId)
          : null;
        const isCmdrFleet = Boolean(isFleetSpec && isCommanderFleet(fleetRec));
        const baseAllyLevel = isCmdrFleet
          ? getPilotHighestGearLevel(pilot)
          : spec.level;
        const unitBuffs = rollNpcBuffCards(
          rng,
          'ally',
          baseAllyLevel,
          false,
          false,
          adminConfig
        );
        let pilotName: string;
        if (isFleetSpec) {
          const unusedNames = ALLY_PILOT_POOL.firstNames.filter(
            (n) => !usedAllyFleetPilotNames.has(n)
          );
          const namePool =
            unusedNames.length > 0 ? unusedNames : ALLY_PILOT_POOL.firstNames;
          const chosenPilot = randomItem(namePool, rng);
          usedAllyFleetPilotNames.add(chosenPilot);
          const shortFleet = getFleetShortName(
            fleetRec?.name ?? spec.fleetName ?? 'Fleet'
          );
          pilotName = `${shortFleet}_${chosenPilot}`;
        } else {
          pilotName =
            ALLY_PILOT_POOL.firstNames[
              (allyUnits.length + k) % ALLY_PILOT_POOL.firstNames.length
            ] ?? `Garrison-${k + 1}`;
        }
        const allyFleetExtraLevel = (() => {
          if (!isFleetSpec || !fleetRec) return 0;
          let bonus = Math.max(0, Math.floor(fleetRec.gearLevelBonus ?? 0));
          const adm = resolveFleetAdmiral(pilot, fleetRec, adminConfig?.admirals);
          if (adm) {
            for (const eff of adm.classDef.effects) {
              if (eff.key === 'fleetGearLevelBonus') {
                bonus += Math.round(getScaledEffectValue(eff, adm));
              }
            }
          }
          return bonus;
        })();
        const allyUnitLevel = Math.max(1, baseAllyLevel + allyFleetExtraLevel);
        const built = buildCombatUnit({
          id: spec.isChiVien
            ? `ally_chivien_${spec.sourceId}_${spec.idx + 1}`
            : spec.isTangVien
              ? `ally_tangvien_${spec.sourceId}_${spec.idx + 1}`
              : spec.forceGroup === 'royal'
                ? `ally_royal_${spec.sourceId}_${spec.idx + 1}`
                : isFleetSpec
                  ? `ally_fleet_${spec.fleetId}_${spec.idx + 1}`
                  : spec.forceGroup
                    ? `ally_force_${spec.sourceId}_${spec.forceGroup}_${spec.idx + 1}`
                    : `ally_garrison_${spec.idx + 1}`,
          name: pilotName,
          callsign: spec.isChiVien
            ? `CV-${spec.idx + 1}`
            : spec.isTangVien
              ? `TV-${spec.idx + 1}`
              : spec.forceGroup === 'royal'
                ? `ROYAL-${spec.idx + 1}`
                : isFleetSpec
                  ? `FLT-${spec.idx + 1}`
                  : spec.forceGroup
                    ? `FC-${spec.idx + 1}`
                    : `GAR-${spec.idx + 1}`,
          side: 'ally',
          row: unitRow,
          formationCol: 0,
          isPlayer: false,
          classId: unitClass,
          level: allyUnitLevel,
          allocatedPoints: generateNpcAllocations(unitClass, allyUnitLevel, rng),
          npcBuffs: unitBuffs,
          adminConfig,
          eventMods: allyEventMods,
        });
        const spareDerived = spec.spare
          ? scaleDerivedStatsForSpare(built.derived, gearRecoveryCfg.spareStatPct)
          : built.derived;
        const finalDerived = isFleetSpec
          ? (() => {
              const fsCfg = getFlagshipConfig(
                fleetRec?.flagship ?? 'cruiser',
                adminConfig?.fleets
              );
              const afterFlagship = {
                ...spareDerived,
                maxHp: Math.max(
                  1,
                  Math.round(
                    spareDerived.maxHp * Math.max(0.1, 1 + fsCfg.hpPct / 100)
                  )
                ),
                defenseRating: Math.max(
                  0,
                  Math.round(
                    spareDerived.defenseRating *
                      Math.max(0.1, 1 + fsCfg.defPct / 100)
                  )
                ),
              };
              if (!isCmdrFleet) {
                return afterFlagship;
              }
              const eliteCfg = sanitizeCommanderFleetsConfig(
                adminConfig?.fleets?.commander
              ).elite;
              return {
                ...afterFlagship,
                maxHp: Math.max(
                  1,
                  Math.round(
                    afterFlagship.maxHp *
                      Math.max(0.1, 1 + eliteCfg.hpPct / 100)
                  )
                ),
                attackPower: Math.max(
                  1,
                  Math.round(
                    afterFlagship.attackPower *
                      Math.max(0.1, 1 + eliteCfg.atkPct / 100)
                  )
                ),
                defenseRating: Math.max(
                  0,
                  Math.round(
                    afterFlagship.defenseRating *
                      Math.max(0.1, 1 + eliteCfg.defPct / 100)
                  )
                ),
              };
            })()
          : spareDerived;
        // SEC-ALL A4: Deterministic officer -> GEAR mapping for ally fleets
        // Unit index i of a participating fleet maps to the i-th present seated officer (captain -> vices -> officers).
        let mappedOfficerId: string | undefined;
        let mappedSecLevelId: import('../types/game').SecretaryLevelId | undefined;
        let mappedSecStatPct: number | undefined;
        if (isFleetSpec && fleetRec && fleetRec.faction === 'ally') {
          const presentOfficers = getPresentOfficersForFleet(fleetRec);
          const cursor = fleetOfficerCursor.get(fleetRec.id) ?? 0;
          fleetOfficerCursor.set(fleetRec.id, cursor + 1);
          if (cursor < presentOfficers.length) {
            mappedOfficerId = presentOfficers[cursor];
            if (secCfgForBattle.switchOn) {
              const secAssign = getSecretaryAssignment(pilot, mappedOfficerId);
              if (secAssign && secAssign.posting === 'with_fleet') {
                const secLevel = getSecretaryLevelDef(
                  secAssign.levelId,
                  secCfgForBattle
                );
                mappedSecLevelId = secLevel.id;
                mappedSecStatPct = secLevel.statPct;
              }
            }
          }
        }
        const baseTagged: CombatUnit = {
          ...built,
          derived: finalDerived,
          hp: finalDerived.maxHp,
          shield: finalDerived.maxShield,
          ...(spec.forceGroup !== 'royal' &&
          spec.forceGroup !== 'fleet' &&
          !spec.isTangVien
            ? { garrisonFrom: spec.sourceId }
            : {}),
          ...(spec.forceGroup ? { forceGroup: spec.forceGroup } : {}),
          ...(isFleetSpec && spec.fleetId ? { fleetId: spec.fleetId } : {}),
          ...(spec.spare ? { spare: true } : {}),
          ...(mappedOfficerId ? { officerAdmiralId: mappedOfficerId } : {}),
          ...(mappedSecLevelId ? { secretaryLevelId: mappedSecLevelId } : {}),
          ...(mappedSecStatPct !== undefined && mappedSecStatPct > 0
            ? { secretaryStatPct: mappedSecStatPct }
            : {}),
        };
        const taggedUnit: CombatUnit = pilot.engineerShieldBoost
          ? {
              ...baseTagged,
              derived: {
                ...baseTagged.derived,
                maxShield: Math.round(baseTagged.derived.maxShield * 1.25),
              },
              shield: Math.round(baseTagged.derived.maxShield * 1.25),
            }
          : baseTagged;
        pushNpcBuffLog(taggedUnit, unitBuffs);
        addedAllies.push(taggedUnit);
      }
      allyUnits = assignFormationColumns([...allyUnits, ...addedAllies]);
      allySize = Math.min(battleCeiling, allyUnits.length) as BattleSize;
    }
  }

  // SEC-ALL A2: Secretaries posted 'with_commander' fight beside the chỉ huy in their own GEAR with statPct.
  const secCfgForWithCmd = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (secCfgForWithCmd.switchOn && allyUnits.some((u) => u.isPlayer)) {
    const withCmdSecs = getWithCommanderSecretaries(pilot, adminConfig);
    if (withCmdSecs.length > 0) {
      const admCfgForWithCmd = sanitizeAdmiralsConfig(adminConfig?.admirals);
      const existingOfficerIds = new Set(
        allyUnits
          .map((u) => u.officerAdmiralId)
          .filter((id): id is string => Boolean(id))
      );
      const eliteCfg = sanitizeCommanderFleetsConfig(
        adminConfig?.fleets?.commander
      ).elite;
      const secGearLevel = Math.max(1, getPilotHighestGearLevel(pilot));
      let workingAllies = [...allyUnits];
      for (let sIdx = 0; sIdx < withCmdSecs.length; sIdx += 1) {
        const item = withCmdSecs[sIdx];
        if (existingOfficerIds.has(item.assignment.admiralId)) continue;
        if (workingAllies.length >= battleCeiling) {
          // Make room beside the chỉ huy by replacing the last generic non-player non-secretary ally
          let dropIdx = -1;
          for (let j = workingAllies.length - 1; j >= 0; j -= 1) {
            if (!workingAllies[j].isPlayer && !workingAllies[j].secretaryWithCommander) {
              dropIdx = j;
              break;
            }
          }
          if (dropIdx === -1) break;
          workingAllies.splice(dropIdx, 1);
        }
        existingOfficerIds.add(item.assignment.admiralId);
        const resolvedAdm = resolveAdmiralById(
          pilot,
          item.assignment.admiralId,
          admCfgForWithCmd
        );
        const unitClass =
          classIds[workingAllies.length % classIds.length];
        const expandedCfg = scaleFormationConfigForSideSize(
          formationConfig,
          workingAllies.length + 1
        );
        const rowCounts = getRowCounts(workingAllies);
        const unitRow = pickRowForClass(unitClass, rowCounts, expandedCfg);
        const builtSec = buildCombatUnit({
          id: `ally_secretary_${item.assignment.admiralId}`,
          name: resolvedAdm?.name ?? `Secretary-${sIdx + 1}`,
          callsign: `SEC-${sIdx + 1}`,
          side: 'ally',
          row: unitRow,
          formationCol: 0,
          isPlayer: false,
          classId: unitClass,
          level: secGearLevel,
          allocatedPoints: generateNpcAllocations(unitClass, secGearLevel, rng),
          adminConfig,
          eventMods: allyEventMods,
        });
        const fsCfg = getFlagshipConfig(
          item.fleet.flagship ?? 'cruiser',
          adminConfig?.fleets
        );
        const afterFs = {
          ...builtSec.derived,
          maxHp: Math.max(
            1,
            Math.round(
              builtSec.derived.maxHp * Math.max(0.1, 1 + fsCfg.hpPct / 100)
            )
          ),
          defenseRating: Math.max(
            0,
            Math.round(
              builtSec.derived.defenseRating *
                Math.max(0.1, 1 + fsCfg.defPct / 100)
            )
          ),
        };
        const afterElite = {
          ...afterFs,
          maxHp: Math.max(
            1,
            Math.round(
              afterFs.maxHp * Math.max(0.1, 1 + eliteCfg.hpPct / 100)
            )
          ),
          attackPower: Math.max(
            1,
            Math.round(
              afterFs.attackPower * Math.max(0.1, 1 + eliteCfg.atkPct / 100)
            )
          ),
          defenseRating: Math.max(
            0,
            Math.round(
              afterFs.defenseRating * Math.max(0.1, 1 + eliteCfg.defPct / 100)
            )
          ),
        };
        const secUnit: CombatUnit = {
          ...builtSec,
          derived: pilot.engineerShieldBoost
            ? {
                ...afterElite,
                maxShield: Math.round(afterElite.maxShield * 1.25),
              }
            : afterElite,
          hp: afterElite.maxHp,
          shield: pilot.engineerShieldBoost
            ? Math.round(afterElite.maxShield * 1.25)
            : afterElite.maxShield,
          officerAdmiralId: item.assignment.admiralId,
          secretaryLevelId: item.levelDef.id,
          ...(item.levelDef.statPct > 0
            ? { secretaryStatPct: item.levelDef.statPct }
            : {}),
          secretaryWithCommander: true,
        };
        workingAllies.push(secUnit);
      }
      allyUnits = assignFormationColumns(workingAllies);
      allySize = Math.min(battleCeiling, allyUnits.length) as BattleSize;
    }
  }

  // 3. Hostile Squadron (3-row auto-placement with small random variation)
  const hasEnemyRoyal = Boolean(
    !autoJoinOverride &&
      capitalDefense?.active &&
      capitalDefense.holderSide === 'enemy' &&
      capitalDefense.royalExtraGear > 0
  );
  type EnemySpawnSpec = {
    sectorId: string;
    group: ForceCommitRowId | 'royal';
    spare?: boolean;
    fleetId?: string;
    fleetName?: string;
  };
  let enemySpawnSpecs: Array<EnemySpawnSpec | undefined> | null = null;
  if (hasEnemyRoyal && capitalDefense) {
    const royalSpecs: EnemySpawnSpec[] = Array.from(
      { length: capitalDefense.royalExtraGear },
      () => ({
        sectorId: sector.id,
        group: 'royal' as const,
      })
    );
    if (forcePlan?.enemy.hasCommittingBase) {
      const combined: Array<EnemySpawnSpec | undefined> = forcePlan.enemy.specs.map(
        (s) => ({
          sectorId: s.sectorId,
          group: s.group,
          ...(s.spare ? { spare: true } : {}),
          ...(s.fleetId ? { fleetId: s.fleetId } : {}),
          ...(s.fleetName ? { fleetName: s.fleetName } : {}),
        })
      );
      let insertAt = 0;
      for (let sIdx = 0; sIdx < combined.length; sIdx++) {
        if (combined[sIdx]?.group === 'local') {
          insertAt = sIdx + 1;
        }
      }
      combined.splice(insertAt, 0, ...royalSpecs);
      if (combined.length > battleCeiling) {
        combined.length = battleCeiling;
      }
      enemySpawnSpecs = combined;
      enemySize = Math.max(1, Math.min(battleCeiling, combined.length)) as BattleSize;
    } else {
      const combined: Array<EnemySpawnSpec | undefined> = [
        ...Array.from({ length: enemySize }, () => undefined),
        ...royalSpecs,
      ];
      if (combined.length > battleCeiling) {
        combined.length = battleCeiling;
      }
      enemySpawnSpecs = combined;
      enemySize = Math.max(1, Math.min(battleCeiling, combined.length)) as BattleSize;
    }
    capitalDefense.royalSpawnedCount = enemySpawnSpecs.filter(
      (s) => s?.group === 'royal'
    ).length;
  }

  // TANGVIEN-1 ITEM 2: Append enemy/pirate Tăng viện extra GEAR (normal enemy level rules, trimmed by battleCeiling)
  if (enemyTvRolled > 0) {
    const baseSpecs: Array<EnemySpawnSpec | undefined> = enemySpawnSpecs
      ? [...enemySpawnSpecs]
      : forcePlan?.enemy.hasCommittingBase
        ? forcePlan.enemy.specs.map((s) => ({
            sectorId: s.sectorId,
            group: s.group,
            ...(s.spare ? { spare: true } : {}),
            ...(s.fleetId ? { fleetId: s.fleetId } : {}),
            ...(s.fleetName ? { fleetName: s.fleetName } : {}),
          }))
        : Array.from({ length: enemySize }, () => undefined);
    const maxAdd = Math.max(0, battleCeiling - baseSpecs.length);
    enemyTvAdded = Math.min(enemyTvRolled, maxAdd);
    enemyTvTrimmed = Math.max(0, enemyTvRolled - enemyTvAdded);
    if (enemyTvAdded > 0) {
      for (let t = 0; t < enemyTvAdded; t++) {
        baseSpecs.push(undefined);
      }
      enemySpawnSpecs = baseSpecs;
      enemySize = Math.max(
        1,
        Math.min(battleCeiling, baseSpecs.length)
      ) as BattleSize;
    }
  }

  const roster =
    ARCHETYPE_ROSTER_BY_SIZE[enemySize] ??
    pickEnemyArchetypesForSize(enemySize, sector.hostileGarrison);
  const rawEnemyUnits: CombatUnit[] = [];
  const safeEnemyLevelCfg = sanitizeEnemyLevelConfig(adminConfig?.enemyLevel);
  const partyAnchor = computePartyAnchorLevel(
    allyUnits.filter((u) => u.forceGroup !== 'royal'),
    activeGear.level
  );
  const hasLevelOverride =
    adminConfig?.battleLevelOffsetOverride !== undefined &&
    adminConfig?.battleLevelOffsetOverride !== null;
  const normalLevelKind = isPirateBattle ? 'pirate' : resolvedKind;
  const normalRolledOffset = hasLevelOverride
    ? adminConfig!.battleLevelOffsetOverride!
    : rollEnemyLevelOffset(normalLevelKind, safeEnemyLevelCfg, rng);
  let bossRolledOffset: number | null = null;
  const holderFaction = getSectorFaction(pilot, sector.id);
  const isEnemyHeldBase =
    !isPirateBattle &&
    resolvedKind !== 'defend' &&
    resolvedKind !== 'patrol' &&
    (holderFaction === 'hostile' || holderFaction === 'neutral');
  const holderMkOffset = isEnemyHeldBase
    ? getMkLevelOffset(getBaseMkIndex(pilot, sector.id), safeEnemyLevelCfg)
    : 0;
  const enemyGearPlus =
    getActiveModifiers('enemyGear', 'enemy', eventCtx).percent +
    bandEnemyGearPlus;
  const safeWorldLevelCfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  const worldLevelView = getWorldLevelView(pilot, adminConfig);
  const applyWorldEnemyFloor =
    !hasLevelOverride &&
    worldLevelView.active &&
    worldLevelView.enemyFloor > 0 &&
    isBattleKindInEnemyFloor(
      resolvedKind,
      isPirateBattle,
      safeWorldLevelCfg.enemyFloor.kinds
    );

  let enemyRoyalCounter = 0;
  let enemyFleetCounter = 0;
  const usedEnemyFleetPilotNames = new Set<string>();
  for (let i = 0; i < enemySize; i++) {
    const enemyForceSpec = enemySpawnSpecs
      ? enemySpawnSpecs[i]
      : forcePlan?.enemy.hasCommittingBase && i < forcePlan.enemy.specs.length
        ? forcePlan.enemy.specs[i]
        : undefined;
    const isEnemyRoyal = enemyForceSpec?.group === 'royal';
    const isEnemyFleet =
      enemyForceSpec?.group === 'fleet' && Boolean(enemyForceSpec.fleetId);
    if (isEnemyRoyal) {
      enemyRoyalCounter += 1;
    }
    if (isEnemyFleet) {
      enemyFleetCounter += 1;
    }
    const archetype = roster[i % roster.length];
    const archDef = ENEMY_ARCHETYPE_DEFS[archetype];
    const isBoss =
      autoJoinOverride || isEnemyRoyal || isEnemyFleet
        ? false
        : isSectorBossActive(sector, adminConfig) && i === 0;
    const isStructure = isEnemyRoyal || isEnemyFleet
      ? false
      : isBoss || (enemySize >= 6 && archetype === 'gunship' && i === 2);
    const enemyFleetRec =
      isEnemyFleet && enemyForceSpec?.fleetId
        ? findFleetById(pilot, enemyForceSpec.fleetId)
        : null;
    const prefix = randomItem(ENEMY_PREFIXES, rng);
    const baseName = isBoss
      ? randomItem(archDef.bossNames, rng)
      : isStructure
      ? 'Defense Turret'
      : randomItem(archDef.names, rng);
    const enemyUnitName = isEnemyFleet
      ? (() => {
          const unusedNames = ALLY_PILOT_POOL.firstNames.filter(
            (n) => !usedEnemyFleetPilotNames.has(n)
          );
          const namePool =
            unusedNames.length > 0 ? unusedNames : ALLY_PILOT_POOL.firstNames;
          const chosenPilot = randomItem(namePool, rng);
          usedEnemyFleetPilotNames.add(chosenPilot);
          const shortFleet = getFleetShortName(
            enemyFleetRec?.name ?? enemyForceSpec?.fleetName ?? 'Fleet'
          );
          return `${shortFleet}_${chosenPilot}`;
        })()
      : `${prefix} ${baseName}`;
    let effectiveLevelOffset: number;
    if (hasLevelOverride) {
      effectiveLevelOffset = adminConfig!.battleLevelOffsetOverride!;
    } else if (isBoss) {
      if (bossRolledOffset === null) {
        bossRolledOffset = rollEnemyLevelOffset(
          'boss',
          safeEnemyLevelCfg,
          rng
        );
      }
      effectiveLevelOffset =
        bossRolledOffset + holderMkOffset + worldOpMods.enemyLevelPlus;
    } else {
      effectiveLevelOffset =
        normalRolledOffset + holderMkOffset + worldOpMods.enemyLevelPlus;
    }
    const unitJitter = isBoss
      ? 0
      : i === 0
      ? 0
      : Math.floor(rng() * 2) - (effectiveLevelOffset === 0 ? 1 : 0);
    const rawEnemyLevel =
      partyAnchor + effectiveLevelOffset + unitJitter + enemyGearPlus;
    const clampedEnemyLevel = hasLevelOverride
      ? applyEnemyGearBonus(
          Math.max(1, partyAnchor + effectiveLevelOffset + unitJitter),
          enemyGearPlus
        )
      : clampEnemyLevel(
          isBoss
            ? rawEnemyLevel
            : Math.min(rawEnemyLevel, partyAnchor + safeEnemyLevelCfg.capOverAnchor),
          safeEnemyLevelCfg
        );
    const finalEnemyLevel = isEnemyRoyal
      ? Math.max(1, partyAnchor + (capitalDefense?.royalLevelPlus ?? 0))
      : autoJoinOverride
        ? Math.max(1, Math.floor(autoJoinOverride.enemyLevel))
        : applyWorldEnemyFloor && !isBoss
          ? Math.max(
              1,
              Math.min(
                Math.max(clampedEnemyLevel, worldLevelView.enemyFloor),
                partyAnchor + safeWorldLevelCfg.enemyFloor.gapMax
              )
            )
          : clampedEnemyLevel;
    const enemyNpcBuffs = rollNpcBuffCards(
      rng,
      'enemy',
      finalEnemyLevel,
      isBoss,
      isStructure,
      adminConfig
    );
    const enemyFleetExtraLevel = (() => {
      if (!isEnemyFleet || !enemyFleetRec) return 0;
      let bonus = Math.max(0, Math.floor(enemyFleetRec.gearLevelBonus ?? 0));
      const adm = resolveFleetAdmiral(pilot, enemyFleetRec, adminConfig?.admirals);
      if (adm) {
        for (const eff of adm.classDef.effects) {
          if (eff.key === 'fleetGearLevelBonus') {
            bonus += Math.round(getScaledEffectValue(eff, adm));
          }
        }
      }
      return bonus;
    })();
    const effectiveEnemyLevel = Math.max(1, finalEnemyLevel + enemyFleetExtraLevel);
    const builtEnemyUnit = buildCombatUnit({
      id: isEnemyRoyal
        ? `enemy_royal_${enemyRoyalCounter}`
        : isEnemyFleet
          ? `enemy_fleet_${enemyForceSpec?.fleetId}_${enemyFleetCounter}`
          : `enemy_${i + 1}`,
      name: enemyUnitName,
      callsign: isBoss
        ? 'BOSS'
        : isEnemyRoyal
          ? `ROYAL-${enemyRoyalCounter}`
          : isEnemyFleet
            ? `FLT-${enemyFleetCounter}`
            : isStructure
              ? `Turret-${i + 1}`
              : `Hostile-${i + 1}`,
      side: 'enemy',
      row: 'front',
      formationCol: 0,
      hasLongRangeWeapon: archetype === 'sniper',
      isPlayer: false,
      classId: archDef.classId,
      archetype,
      isBoss,
      isStructure,
      isPirate: isPirateBattle,
      level: effectiveEnemyLevel,
      allocatedPoints: generateNpcAllocations(
        archDef.classId,
        effectiveEnemyLevel,
        rng
      ),
      npcBuffs: enemyNpcBuffs,
      adminConfig,
      eventMods:
        sector.baseType === 'capital' && (isBoss || isStructure)
          ? enemyGuardianEventMods
          : enemyEventMods,
    });
    const enemySpareDerived = enemyForceSpec?.spare
      ? scaleDerivedStatsForSpare(
          builtEnemyUnit.derived,
          gearRecoveryCfg.spareStatPct
        )
      : builtEnemyUnit.derived;
    const enemyFinalDerived = isEnemyFleet
      ? (() => {
          const fsCfg = getFlagshipConfig(
            enemyFleetRec?.flagship ?? 'cruiser',
            adminConfig?.fleets
          );
          return {
            ...enemySpareDerived,
            maxHp: Math.max(
              1,
              Math.round(
                enemySpareDerived.maxHp * Math.max(0.1, 1 + fsCfg.hpPct / 100)
              )
            ),
            defenseRating: Math.max(
              0,
              Math.round(
                enemySpareDerived.defenseRating *
                  Math.max(0.1, 1 + fsCfg.defPct / 100)
              )
            ),
          };
        })()
      : enemySpareDerived;
    const enemyUnit: CombatUnit = enemyForceSpec
      ? {
          ...builtEnemyUnit,
          derived: enemyFinalDerived,
          hp: enemyFinalDerived.maxHp,
          shield: enemyFinalDerived.maxShield,
          ...(enemyForceSpec.group !== 'royal' && enemyForceSpec.group !== 'fleet'
            ? { garrisonFrom: enemyForceSpec.sectorId }
            : {}),
          forceGroup: enemyForceSpec.group,
          ...(isEnemyFleet && enemyForceSpec.fleetId
            ? { fleetId: enemyForceSpec.fleetId }
            : {}),
          ...(enemyForceSpec.spare ? { spare: true } : {}),
        }
      : builtEnemyUnit;
    pushNpcBuffLog(enemyUnit, enemyNpcBuffs);
    rawEnemyUnits.push(enemyUnit);
  }

  // BR-16b: Capital Guardian ("[Thủ hộ <tên quốc gia>]") spawn check
  const guardianPresence = evaluateCapitalGuardianPresence({
    pilot,
    sector,
    kind: resolvedKind,
    sourceId,
    adminConfig,
  });
  let guardianSpawned = false;
  if (guardianPresence.shouldSpawn) {
    const guardianCfg = guardianPresence.cfg;
    const guardianLevel = computeCapitalGuardianLevel(
      [...allyUnits, ...rawEnemyUnits],
      guardianCfg,
      rng
    );
    const guardianName = getCapitalGuardianUnitName(
      guardianPresence.holderSide,
      pilot,
      adminConfig
    );
    const guardianZeroPassives = getGearPassiveBonuses(
      {
        classId: 'siege',
        level: guardianLevel,
        skillLevels: {},
        equippedPassives: [],
      },
      adminConfig
    );
    const builtGuardian = buildCombatUnit({
      id: `capital_guardian_${sector.id}`,
      name: guardianName,
      callsign: 'MẪU HẠM',
      side: guardianPresence.holderSide,
      row: 'front',
      formationCol: 0,
      isPlayer: false,
      isBoss: false,
      classId: 'siege',
      level: guardianLevel,
      allocatedPoints: generateNpcAllocations('siege', guardianLevel, rng),
      equippedSkillIds: [],
      skillLevels: {},
      passives: guardianZeroPassives,
      npcBuffs: undefined,
      eventMods: undefined,
      adminConfig,
    });
    const scaledMaxHp = Math.max(
      1,
      Math.round(builtGuardian.derived.maxHp * guardianCfg.hpMult)
    );
    const scaledMaxShield = Math.max(
      0,
      Math.round(builtGuardian.derived.maxShield * guardianCfg.shieldMult)
    );
    const scaledAttackPower = Math.max(
      1,
      Math.round(builtGuardian.derived.attackPower * guardianCfg.atkMult)
    );
    const storedGuardian = guardianPresence.stored;
    const hasStoredHp = Boolean(storedGuardian && storedGuardian.hp > 0);
    const initialGuardianHp = hasStoredHp
      ? Math.max(1, Math.min(scaledMaxHp, Math.round(storedGuardian!.hp)))
      : scaledMaxHp;
    const initialGuardianShield = hasStoredHp
      ? Math.max(0, Math.min(scaledMaxShield, Math.round(storedGuardian!.shield)))
      : scaledMaxShield;

    const guardianUnit: CombatUnit = {
      ...builtGuardian,
      derived: {
        ...builtGuardian.derived,
        maxHp: scaledMaxHp,
        maxShield: scaledMaxShield,
        attackPower: scaledAttackPower,
      },
      hp: initialGuardianHp,
      shield: initialGuardianShield,
      isGuardian: true,
      displayClassLabel: GUARDIAN_DISPLAY_CLASS_LABEL,
      guardianAttackCount: 0,
      guardianOverlordMode: null,
    };

    if (guardianPresence.holderSide === 'enemy') {
      rawEnemyUnits.push(guardianUnit);
    } else {
      const nextFrontCol =
        allyUnits
          .filter((u) => u.row === 'front')
          .reduce((maxCol, u) => Math.max(maxCol, u.formationCol ?? 0), -1) + 1;
      allyUnits.push({
        ...guardianUnit,
        formationCol: nextFrontCol,
      });
    }
    guardianSpawned = true;
  }

  // CV-MID-a ITEM 1 & 2: Enemy chi viện mirror on hostile-base assaults
  if (
    !autoJoinOverride &&
    baseLifeCfg?.switches.life &&
    baseLifeCfg.switches.chiVien &&
    baseLifeCfg.chiVien.enemyChiVien &&
    matchedSector &&
    resolvedKind === 'assault' &&
    !isPirateBattle &&
    holderFaction === 'hostile'
  ) {
    const enemyCommittedSet = new Set(
      forcePlan?.enemy.committingSectorIds ?? []
    );
    const enemyCvRoll = rollChiVienForBattle(
      pilot,
      sector.id,
      baseLifeCfg,
      rng,
      { side: 'enemy', forceCommitCfg: adminConfig?.forceCommit }
    );
    const enemyArrivedCountById = new Map<string, number>();
    let remainingEnemySlots = Math.max(0, battleCeiling - rawEnemyUnits.length);
    for (const sender of enemyCvRoll.arrivedBySender) {
      if (enemyCommittedSet.has(sender.id)) continue;
      const toAdd = Math.min(sender.count, remainingEnemySlots);
      remainingEnemySlots -= toAdd;
      enemyArrivedCountById.set(sender.id, toAdd);
      if (toAdd > 0) {
        const senderLv = Math.max(1, partyAnchor - 2 + sender.tier);
        const builtEnemyCv = buildChiVienUnits({
          side: 'enemy',
          sourceId: sender.id,
          count: toAdd,
          level: senderLv,
          existingSideUnits: rawEnemyUnits,
          adminConfig,
          eventMods: enemyEventMods,
          rng,
          onNpcBuffLog: pushNpcBuffLog,
        });
        rawEnemyUnits.push(...builtEnemyCv);
      }
    }
    for (const late of enemyCvRoll.lateBySender) {
      if (enemyCommittedSet.has(late.id)) continue;
      const senderLv = Math.max(1, partyAnchor - 2 + late.tier);
      pendingChiVien.push({
        side: 'enemy',
        sourceId: late.id,
        count: late.count,
        level: senderLv,
        tier: late.tier,
        arriveRound: late.arriveRound,
      });
    }
    const enemyCvEntries = enemyCvRoll.entries
      .filter((e) => !enemyCommittedSet.has(e.id))
      .map((e) => {
        if (!e.arrived) return e;
        const actual = enemyArrivedCountById.get(e.id) ?? 0;
        return {
          ...e,
          id: e.id,
          n: actual,
          arrived: actual > 0,
          side: 'enemy' as const,
          arriveRound: 1,
        };
      });
    chiVienEntries = [...chiVienEntries, ...enemyCvEntries];
    if (rawEnemyUnits.length > enemySize) {
      enemySize = Math.min(battleCeiling, rawEnemyUnits.length) as BattleSize;
    }
  }

  // EVENT2-B: Apply fleet event leader overrides (level+, HP mult, HP carry-over, stun stacks, rear row)
  if (
    includeFleetEventLeader &&
    linkedFleetEvent &&
    linkedFleetEventRow &&
    rawEnemyUnits.length > 0 &&
    linkedFleetEvent.leaderKind === 'gear'
  ) {
    const baseLeader = rawEnemyUnits[0];
    const boostedLevel = Math.max(
      1,
      baseLeader.level + Math.max(0, Math.floor(linkedFleetEventRow.leaderLevelPlus))
    );
    const rebuiltLeader = buildCombatUnit({
      id: `fleet_leader_${linkedFleetEvent.id}`,
      name: linkedFleetEvent.leaderName,
      callsign: 'BOSS',
      side: 'enemy',
      row: linkedFleetEventRow.leaderRow === 'rear' ? 'back' : baseLeader.row,
      formationCol: 0,
      hasLongRangeWeapon: baseLeader.hasLongRangeWeapon,
      isPlayer: false,
      classId: baseLeader.classId,
      archetype: baseLeader.archetype,
      isBoss: true,
      isStructure: false,
      isPirate: linkedFleetEvent.faction === 'pirate',
      level: boostedLevel,
      allocatedPoints: generateNpcAllocations(baseLeader.classId, boostedLevel, rng),
      adminConfig,
      eventMods: enemyEventMods,
    });
    const hpMult = Math.max(0.1, linkedFleetEventRow.leaderHpMult || 1);
    const scaledMaxHp = Math.max(1, Math.round(rebuiltLeader.derived.maxHp * hpMult));
    const carryPct = Math.max(1, Math.min(100, linkedFleetEvent.leaderHpPct || 100));
    const startingHp = Math.max(1, Math.round((scaledMaxHp * carryPct) / 100));
    const filteredStatuses = rebuiltLeader.statuses.filter(
      (s) => s.registryId !== BOSS_STUN_RESIST_ID
    );
    if (linkedFleetEventRow.stunStacks > 0) {
      filteredStatuses.push(
        makeBossStunResistStatus(linkedFleetEventRow.stunStacks)
      );
    }
    rawEnemyUnits[0] = {
      ...rebuiltLeader,
      fleetEventId: linkedFleetEvent.id,
      pinnedRearRow: linkedFleetEventRow.leaderRow === 'rear',
      derived: {
        ...rebuiltLeader.derived,
        maxHp: scaledMaxHp,
      },
      hp: startingHp,
      statuses: filteredStatuses,
    };
  }

  // EVENT2-C: Apply Mothership unit + escorts (MK I-X table, skills, passives, rear row pinning)
  if (
    includeFleetEventLeader &&
    linkedFleetEvent &&
    linkedFleetEventRow &&
    rawEnemyUnits.length > 0 &&
    linkedFleetEvent.leaderKind === 'mothership'
  ) {
    const mk = Math.max(1, Math.min(10, Math.floor(linkedFleetEvent.mk ?? 1)));
    const spec = getMothershipMkSpec(
      mk,
      linkedFleetEventRow ?? DEFAULT_MOTHERSHIP_ROW
    );
    const passiveMods = getMothershipPassiveMods(mk);
    const baseLeader = rawEnemyUnits[0];
    const boostedLevel = Math.max(
      1,
      baseLeader.level + Math.max(0, Math.floor(linkedFleetEventRow.leaderLevelPlus))
    );
    const rebuiltMs = buildCombatUnit({
      id: `mothership_${linkedFleetEvent.id}`,
      name: linkedFleetEvent.leaderName,
      callsign: `TÀU MẸ MK ${spec.roman}`,
      side: 'enemy',
      row: 'back',
      formationCol: 0,
      hasLongRangeWeapon: true,
      isPlayer: false,
      classId: 'siege',
      archetype: baseLeader.archetype,
      isBoss: true,
      isStructure: false,
      isPirate: false,
      level: boostedLevel,
      allocatedPoints: generateNpcAllocations('siege', boostedLevel, rng),
      adminConfig,
      eventMods: enemyEventMods,
    });
    const scaledMaxHp = Math.max(1, Math.round(rebuiltMs.derived.maxHp * spec.hpMult));
    const scaledMaxShield = Math.max(
      1,
      Math.round(rebuiltMs.derived.maxShield * passiveMods.mothershipShieldMult)
    );
    const hpPct = Math.max(1, Math.min(100, linkedFleetEvent.leaderHpPct || 100));
    const shieldPct = Math.max(
      0,
      Math.min(100, linkedFleetEvent.leaderShieldPct ?? 100)
    );
    const filteredStatuses = rebuiltMs.statuses.filter(
      (s) => s.registryId !== BOSS_STUN_RESIST_ID
    );
    filteredStatuses.push(makeBossStunResistStatus(spec.stunStacks));

    rawEnemyUnits[0] = {
      ...rebuiltMs,
      fleetEventId: linkedFleetEvent.id,
      isMothership: true,
      mothershipMk: mk,
      mothershipSkillIds: spec.skillIds,
      mothershipTurnCount: 0,
      mothershipHealUsed: false,
      mothershipUltimateUsed: false,
      pinnedRearRow: true,
      row: 'back',
      derived: {
        ...rebuiltMs.derived,
        maxHp: scaledMaxHp,
        maxShield: scaledMaxShield,
      },
      hp: Math.max(1, Math.round((scaledMaxHp * hpPct) / 100)),
      shield: Math.max(0, Math.round((scaledMaxShield * shieldPct) / 100)),
      statuses: filteredStatuses,
    };

    // Tag & boost escorts (MK II +10% hit & crit, MK IX +2 level)
    for (let j = 1; j < rawEnemyUnits.length; j++) {
      const esc = rawEnemyUnits[j];
      const nextLv = esc.level + passiveMods.escortLevelBonus;
      rawEnemyUnits[j] = {
        ...esc,
        level: nextLv,
        isMothershipEscort: true,
        baseAccDeltaPct: (esc.baseAccDeltaPct ?? 0) + passiveMods.escortHitBonusPct,
        derived: {
          ...esc.derived,
          critChance: Math.min(
            0.95,
            esc.derived.critChance + passiveMods.escortCritBonus
          ),
        },
      };
    }

    // MK VII: opposing side (ally) hit -10%
    if (passiveMods.enemyHitDeltaPct !== 0) {
      allyUnits = allyUnits.map((u) => ({
        ...u,
        baseAccDeltaPct: (u.baseAccDeltaPct ?? 0) + passiveMods.enemyHitDeltaPct,
      }));
    }
  }

  let enemyUnits: CombatUnit[] = autoPlaceFormation(
    rawEnemyUnits,
    enemyFormationConfig,
    { rng, randomVariation: 0.25 }
  );
  if (enemyUnits.some((u) => u.isMothership)) {
    // Escorts fill Tiền tuyến -> Trung tuyến -> Hậu tuyến; Mothership stays pinned in Hậu tuyến
    const maxCols = 6;
    const msUnits = enemyUnits.filter((u) => u.isMothership);
    const escorts = enemyUnits.filter((u) => !u.isMothership);
    const placedEscorts = escorts.map((u, idx) => {
      const row: CombatRow =
        idx < maxCols ? 'front' : idx < maxCols * 2 ? 'middle' : 'back';
      return { ...u, row };
    });
    const placedMs = msUnits.map((u) => ({ ...u, row: 'back' as const }));
    enemyUnits = assignFormationColumns([...placedEscorts, ...placedMs]);
  } else if (enemyUnits.some((u) => u.pinnedRearRow)) {
    enemyUnits = assignFormationColumns(
      enemyUnits.map((u) =>
        u.pinnedRearRow ? { ...u, row: 'back' as const } : u
      )
    );
  }

  const forceRowsInfo =
    forcePlan && forcePlan.active
      ? {
          ally: forcePlan.ally.rows,
          enemy: forcePlan.enemy.rows,
        }
      : undefined;
  const forceBattleRef =
    (forceRowsInfo &&
      (forceRowsInfo.ally.length > 0 || forceRowsInfo.enemy.length > 0)) ||
    pendingChiVien.length > 0
      ? nextId('force_battle')
      : undefined;

  const baseLifeInfoActive = Boolean(
    baseLifeCfg?.switches.life &&
      sectorLifeForBattle &&
      (baseLifeCfg.switches.security ||
        baseLifeCfg.switches.garrison ||
        baseLifeCfg.switches.chiVien ||
        forceRowsInfo)
  );
  const resolvedBandInfo =
    sectorLifeForBattle && baseLifeCfg
      ? getSecurityBand(sectorLifeForBattle.score, baseLifeCfg).band
      : getSecurityBand(50, sanitizeBaseLifeConfig(adminConfig?.baseLife)).band;
  const battleLifeInfo: BattleLifeInfo | undefined =
    baseLifeInfoActive || forceRowsInfo
      ? {
          band: resolvedBandInfo,
          score: Math.round(sectorLifeForBattle?.score ?? 50),
          garrisonJoined,
          chiVien: chiVienEntries,
          ...(forceRowsInfo ? { forceRows: forceRowsInfo } : {}),
        }
      : undefined;

  // BR-20: Compute and apply Fleet Admiral buffs/debuffs (scoped to own fleet or whole side in THIS battle)
  const participatingAllyFleetIds = Array.from(
    new Set(
      allyUnits
        .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
        .filter((id): id is string => Boolean(id))
    )
  );
  const participatingEnemyFleetIds = Array.from(
    new Set(
      enemyUnits
        .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
        .filter((id): id is string => Boolean(id))
    )
  );
  const battleAdmiralPlan = computeBattleAdmiralPlan({
    pilot,
    sectorId: sector.id,
    battleKind: resolvedKind,
    isPirateBattle,
    allyFleetIds: participatingAllyFleetIds,
    enemyFleetIds: participatingEnemyFleetIds,
    adminConfig,
  });
  const rawUnits = [...allyUnits, ...enemyUnits].map((u) => {
    const afterAdmiral = applyBattleAdmiralEffectsToUnit(u, battleAdmiralPlan);
    const afterSec = applySecretaryStatBonusToUnit(afterAdmiral);
    if (
      afterSec.isGuardian &&
      guardianPresence.stored &&
      guardianPresence.stored.hp > 0
    ) {
      return {
        ...afterSec,
        hp: Math.max(
          1,
          Math.min(
            afterSec.derived.maxHp,
            Math.round(guardianPresence.stored.hp)
          )
        ),
        shield: Math.max(
          0,
          Math.min(
            afterSec.derived.maxShield,
            Math.round(guardianPresence.stored.shield)
          )
        ),
      };
    }
    return afterSec;
  });
  const prestageCfg = sanitizePrestageConfig(adminConfig?.prestage);
  const prestageResult = prestageCfg.enabled
    ? applyPrestageBuffs(rawUnits, adminConfig)
    : { units: rawUnits, appliedByUnit: {} };
  const initialOverlordSync = syncGuardianOverlordModes(
    prestageResult.units,
    1,
    adminConfig
  );
  const units = initialOverlordSync.units;
  const initialGuardianOverlordLogs = initialOverlordSync.logs;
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

  const baseDefenseLog: CombatLogEntry | null =
    baseDefenseBonus &&
    (baseDefenseBonus.defPct !== 0 || baseDefenseBonus.shieldPct !== 0)
      ? {
          id: nextId('log'),
          round: 1,
          actorName: sector.name,
          tag: 'SYSTEM',
          templateKey: 'log.baseDefenseBonus',
          params: {
            sectorId: sector.id,
            side: baseDefenseBonus.holderSide,
            defPct: baseDefenseBonus.defPct,
            shieldPct: baseDefenseBonus.shieldPct,
          },
        }
      : null;

  const baseBuffsLogDetailsVi = baseBuffMods
    ? formatBaseBuffBattleLogDetails(
        baseBuffMods,
        adminConfig?.baseBuffs,
        'vi',
        isPirateBattle
      )
    : '';
  const baseBuffsLogDetailsEn = baseBuffMods
    ? formatBaseBuffBattleLogDetails(
        baseBuffMods,
        adminConfig?.baseBuffs,
        'en',
        isPirateBattle
      )
    : '';
  const baseBuffsLog: CombatLogEntry | null =
    baseBuffMods && baseBuffsLogDetailsVi.length > 0
      ? {
          id: nextId('log'),
          round: 1,
          actorName: sector.name,
          tag: 'SYSTEM',
          templateKey: 'log.baseBuffs',
          params: {
            sectorId: sector.id,
            side: baseBuffMods.holderSide,
            detailsVi: baseBuffsLogDetailsVi,
            detailsEn: baseBuffsLogDetailsEn,
          },
        }
      : null;

  const capitalDefenseStartLog =
    capitalDefense && capitalDefense.active
      ? buildCapitalDefenseStartLog(
          capitalDefense,
          adminConfig?.capitalDefense,
          1
        )
      : null;

  const baseCombatSkillsStartLog =
    baseCombatSkills && baseCombatSkills.active
      ? buildBaseCombatSkillsStartLog(baseCombatSkills, 1)
      : null;

  const tangVienLogs: CombatLogEntry[] = [];
  if (enemyTvRolled > 0) {
    tangVienLogs.push({
      id: nextId('log'),
      round: 1,
      actorName: sector.name,
      tag: 'SYSTEM',
      templateKey: 'log.tangVien',
      params: {
        sectorId: sector.id,
        side: 'enemy',
        tangVienSide: enemyTvSide,
        stacks: enemyTvStacks,
        added: enemyTvAdded,
        rolled: enemyTvRolled,
        trimmed: enemyTvTrimmed,
      },
    });
  }
  if (allyTvRolled > 0) {
    tangVienLogs.push({
      id: nextId('log'),
      round: 1,
      actorName: sector.name,
      tag: 'SYSTEM',
      templateKey: 'log.tangVien',
      params: {
        sectorId: sector.id,
        side: 'ally',
        tangVienSide: 'allied',
        stacks: allyTvStacks,
        added: allyTvAdded,
        rolled: allyTvRolled,
        trimmed: allyTvTrimmed,
      },
    });
  }

  const baseInitialLog = [
    ...(sectorSupplyLog ? [sectorSupplyLog] : []),
    openingLog,
    ...(capitalDefenseStartLog ? [capitalDefenseStartLog] : []),
    ...(baseCombatSkillsStartLog ? [baseCombatSkillsStartLog] : []),
    ...(baseDefenseLog ? [baseDefenseLog] : []),
    ...(baseBuffsLog ? [baseBuffsLog] : []),
    ...tangVienLogs,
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
    ...(explicitOverride !== null ? { sizeOverride: explicitOverride } : {}),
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
    log: [...baseInitialLog, ...initialEnrageLogs, ...initialGuardianOverlordLogs],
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
    voice: createInitialBattleVoiceState(
      voiceSeed,
      voiceConfig,
      getEnemyNationName(pilot, adminConfig?.mapPack, getActiveMap())
    ),
    ...(battleLifeInfo ? { lifeInfo: battleLifeInfo } : {}),
    ...(forceBattleRef ? { forceRef: forceBattleRef } : {}),
    ...(activeEvents.length > 0
      ? { activeEventIds: activeEvents.map((ev) => ev.id) }
      : {}),
    ...(nowMs !== undefined ? { startedAtMs: nowMs } : {}),
    ...(battleWorldDay !== undefined
      ? { startedAtWorldDay: battleWorldDay }
      : {}),
    ...(capitalDefense ? { capitalDefense } : {}),
    ...(baseCombatSkills ? { baseCombatSkills } : {}),
    ...(capitalDefense?.guardianCall ? { capitalGuardianCall: true } : {}),
    ...(guardianSpawned ? { guardianPresent: true } : {}),
    ...(battleAdmiralPlan.context.allyFleetIds.length > 0 ||
    battleAdmiralPlan.context.enemyFleetIds.length > 0
      ? { admiralContext: battleAdmiralPlan.context }
      : {}),
    ...(worldOpMods.worldOps.length > 0 ? { worldOps: worldOpMods.worldOps } : {}),
    ...(pendingChiVien.length > 0 ? { pendingChiVien } : {}),
    ...(linkedFleetEvent ? { fleetEventId: linkedFleetEvent.id } : {}),
    ...(fleetEventOverride?.isAllIn ? { isAllIn: true } : {}),
    ...(linkedFleetEvent
      ? {
          fleetEventPoolRemaining: Math.max(
            0,
            linkedFleetEvent.pool -
              enemyUnits.filter((u) => !u.isMothership).length
          ),
        }
      : {}),
    isResolving: false,
    summary: null,
  };

  let readyBattle = initialBattle;
  if (
    readyBattle.capitalDefense?.skillsEnabled ||
    readyBattle.baseCombatSkills?.active
  ) {
    const r1 = onCapitalDefenseRoundStart(readyBattle, {
      round: 1,
      adminConfig,
      rng,
    });
    readyBattle = {
      ...readyBattle,
      units: r1.units,
      capitalDefense: r1.capitalDefense,
      ...(r1.baseCombatSkills !== undefined
        ? { baseCombatSkills: r1.baseCombatSkills }
        : {}),
      ...(r1.logs.length > 0 ? { log: [...readyBattle.log, ...r1.logs] } : {}),
      ...(r1.events.length > 0
        ? { events: [...readyBattle.events, ...r1.events] }
        : {}),
      ...(r1.popups.length > 0
        ? { popups: [...readyBattle.popups, ...r1.popups] }
        : {}),
      roundSnapshots: [createRoundHpSnapshot(1, r1.units)],
    };
    if (r1.killedUnitIds.length > 0) {
      const nextOrder = sortTurnOrder(readyBattle.units);
      const firstAlive = nextOrder.findIndex((id) =>
        readyBattle.units.some((u) => u.id === id && u.alive)
      );
      const firstAliveEnemy = readyBattle.units.find(
        (u) => u.side === 'enemy' && u.alive
      );
      readyBattle = {
        ...readyBattle,
        turnOrder: nextOrder,
        activeTurnIndex: Math.max(0, firstAlive),
        selectedTargetId: firstAliveEnemy?.id ?? null,
      };
    }
  }

  return emitStartTauntVoice(readyBattle);
}
