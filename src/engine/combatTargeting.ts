import { COMBAT_FORMULAS } from '../data/balance';
import { DEFAULT_FORMATION_CONFIG, FORMATION_ROWS } from '../data/formationConfig';
import { getSkillById } from '../data/skills';
import type {
  ActionType,
  ActiveStatusEffect,
  AdminConfig,
  BattleEvent,
  CombatFxEvent,
  CombatLogEntry,
  CombatSide,
  CombatUnit,
  FloatingPopup,
  SkillDefinition,
  StatusEffectType,
  UnitAnimState,
} from '../types/game';
import {
  getGuardianFrenzyAtkPct,
  getGuardianOverlordBonuses,
  sanitizeCapitalGuardianConfig,
  syncGuardianOverlordModes,
} from './capitalGuardian';
import { getUnitAdmiralRoundMods } from './admirals';
import {
  getEffectiveUnitDefense,
  getEffectiveUnitDodge,
  getEffectiveUnitSpeed,
  getStatus,
  hasStatus,
  isUnitStealthed,
} from './combatStats';
import { nextId, randomVariance } from './combatUtil';
import { computeCritWithOverflow, getEnrageState } from './enrage';
import { getRowModifier } from './formation';
import { addOrRefreshStatus } from './prestage';
import {
  clampShieldDamageMult,
  getUnitHitsSinceOwnTurn,
  sanitizeShieldCrackedMult,
  sanitizeShieldCrackedTurns,
  sanitizeShieldRegenConfig,
} from './shieldRegen';
import {
  displayUnitName,
  getStatusKey,
  getStatusStatModifier,
} from './statusEngine';

export function removeStatus(
  statuses: ActiveStatusEffect[],
  typeOrKey: StatusEffectType | string
): ActiveStatusEffect[] {
  return statuses.filter(
    (s) => getStatusKey(s) !== typeOrKey && s.type !== typeOrKey
  );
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

export function getTargetableOpponents(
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

export function hydrateFxUnits(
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

export function applyDamageToUnit(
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

  const guardianCfg =
    curAttacker.isGuardian || curTarget.isGuardian
      ? sanitizeCapitalGuardianConfig(options.adminConfig?.capitalGuardian)
      : null;
  const targetOverlord =
    guardianCfg && curTarget.isGuardian
      ? getGuardianOverlordBonuses(curTarget, guardianCfg)
      : null;
  const attackerOverlord =
    guardianCfg && curAttacker.isGuardian
      ? getGuardianOverlordBonuses(curAttacker, guardianCfg)
      : null;
  const guardianFrenzyAtkPct =
    guardianCfg && curAttacker.isGuardian
      ? getGuardianFrenzyAtkPct(options.round, guardianCfg)
      : 0;

  const attackerAdmMods = getUnitAdmiralRoundMods(
    curAttacker,
    options.round,
    Boolean(curTarget.isPirate),
    { dynamicOnly: true }
  );

  // Check Barrel Roll (evade_all) or standard Dodge
  const forceDodge = !isOneHit && !hasSureHit && hasStatus(curTarget, 'evade_all');
  const effectiveDodge = Math.max(
    0,
    getEffectiveUnitDodge(curTarget, options.round) +
      (targetOverlord?.evaPct ?? 0) -
      ((curAttacker.accuracyPct ?? 0) +
        (curAttacker.baseAccDeltaPct ?? 0) +
        attackerAdmMods.accuracyAdd)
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
    (options.bonusCrit ?? 0) +
      statusCritPts +
      (attackerOverlord?.critPct ?? 0) +
      attackerAdmMods.critChanceAdd,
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
  const targetGuardianDefMult =
    targetOverlord && targetOverlord.defPct > 0
      ? 1 + targetOverlord.defPct / 100
      : 1;
  const effectiveDefenseAfterPierce = Math.max(
    0,
    getEffectiveUnitDefense(curTarget, formationConfig, options.round) *
      targetGuardianDefMult *
      (1 - totalPierce)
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

  // BR-16b: Capital Guardian Cuồng bạo + OVER LORD ATK bonus
  const guardianAtkMult =
    guardianFrenzyAtkPct > 0 || (attackerOverlord?.atkPct ?? 0) > 0
      ? 1 + (guardianFrenzyAtkPct + (attackerOverlord?.atkPct ?? 0)) / 100
      : 1;

  // Global Event & Base Buff damage modifier: applied ONCE here for attacker's side
  const isTargetStealthOrFast =
    isUnitStealthed(curTarget) ||
    curTarget.classId === 'interceptor' ||
    getEffectiveUnitSpeed(curTarget, options.round) >
      getEffectiveUnitSpeed(curAttacker, options.round);
  const totalEventDamagePct =
    (curAttacker.eventDamagePct ?? 0) +
    (curTarget.isPirate ? curAttacker.eventDamageVsPiratePct ?? 0 : 0) +
    (isTargetStealthOrFast ? curAttacker.baseDmgVsStealthFastPct ?? 0 : 0);
  const eventDamageMult =
    totalEventDamagePct !== 0
      ? Math.max(0.1, 1 + totalEventDamagePct / 100)
      : 1;

  // BR-20: Admiral ATK multiplier (own fleet / whole side in this battle / round-gated)
  const admiralAtkMult =
    attackerAdmMods.atkPct !== 0
      ? Math.max(0.1, 1 + attackerAdmMods.atkPct / 100)
      : 1;

  let finalDamage = isOneHit
    ? 99999
    : Math.round(
        rawPower *
          mitigation *
          rowDamageMult *
          vulnMult *
          enrageMult *
          guardianAtkMult *
          admiralAtkMult *
          (eventDamageMult !== 1 ? eventDamageMult : 1) *
          randomVariance(rng)
      );
  if (!isOneHit && isCrit) {
    const critMult =
      COMBAT_FORMULAS.critDamageMultiplier +
      (curAttacker.derived.critDamagePct ?? 0) / 100 +
      (enrageState.critDamageUpPct +
        critCalc.overflowCritDamagePct +
        (attackerOverlord?.critDmgPct ?? 0) +
        attackerAdmMods.critDmgPct) /
        100;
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
  // EVENT2-C: Mothership MK I passive — escorts take -10% damage while their Mothership is alive
  if (
    !isOneHit &&
    curTarget.isMothershipEscort &&
    unitsContext.some(
      (u) => u.side === curTarget.side && u.isMothership && u.alive && u.hp > 0
    )
  ) {
    finalDamage = Math.round(finalDamage * 0.9);
  }
  // RAID-1-ENGINE: Kemete Phase 1 Firewall (-30% non-Siege) and Shield Break (+50% dmg taken)
  if (!isOneHit && curTarget.raidRole === 'kemete') {
    if (curTarget.raidFirewallActive && curAttacker.classId !== 'siege') {
      finalDamage = Math.round(finalDamage * 0.7);
    }
    if (curTarget.raidBrokenActive) {
      finalDamage = Math.round(finalDamage * 1.5);
    }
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
  // RAID-1-ENGINE ITEM 7: Siege GEARs deal x3 damage to Kemete's shield
  if (curTarget.raidRole === 'kemete' && curAttacker.classId === 'siege') {
    effectiveShieldMult *= 3;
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

  let targetAfter: CombatUnit = {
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
  };

  if (targetAfter.isGuardian) {
    const overlordSync = syncGuardianOverlordModes(
      [targetAfter],
      options.round,
      options.adminConfig
    );
    targetAfter = overlordSync.units[0] ?? targetAfter;
    if (overlordSync.logs.length > 0) {
      logs.push(...overlordSync.logs);
    }
  }

  return {
    attackerAfter: curAttacker,
    targetAfter,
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
