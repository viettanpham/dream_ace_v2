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
  sanitizeFluxTransferConfig,
} from '../data/balance';
import { MECH_CLASSES } from '../data/classes';
import { DEFAULT_FORMATION_CONFIG } from '../data/formationConfig';
import { ENEMY_ARCHETYPE_DEFS } from '../data/pilots';
import {
  getEffectiveSkillCooldown,
  getScaledSkillStats,
  getSkillById,
} from '../data/skills';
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
import {
  BOSS_STUN_RESIST_CD_ID,
  BOSS_STUN_RESIST_ID,
  getBossStunResistRule,
  makeBossStunResistStatus,
  sanitizeStunConfig,
} from './stunConfig';

export { displayUnitName };
import {
  computeGuardianPerTargetPower,
  pickGuardianMultiTargets,
  sanitizeCapitalGuardianConfig,
} from './capitalGuardian';
import {
  hasSpecTeamBuffActive,
  isControlOrDebuffSpecSkill,
  isTeamBuffSpecSkill,
  resolveSkillSpecs,
} from './skillSpecs';
import type {
  ActionType,
  ActiveStatusEffect,
  AdminConfig,
  BattleEvent,
  BattleState,
  CombatFxEvent,
  CombatFxKind,
  CombatLogEntry,
  CombatRow,
  CombatSide,
  CombatUnit,
  FloatingPopup,
  FluxTransferConfig,
  FluxTransferLevelRule,
  MechClassId,
  SkillDefinition,
  SpEconomyConfig,
  StatBlock,
  StatusEffectType,
} from '../types/game';
import {
  canUnitUseSkill,
  getEffectiveSpCost,
  isSkillAllowedForClass,
} from './skills';
import {
  computeShieldRegen,
  getUnitHitsSinceOwnTurn,
  sanitizeShieldCrackedMult,
  sanitizeShieldCrackedTurns,
  sanitizeShieldRegenConfig,
} from './shieldRegen';
import { syncUnitRoundShieldCapForAdmiral } from './admirals';
import {
  evaluateTurnPhaseAfterAction,
  sanitizeTurnPhaseConfig,
} from './turnPhase';
import {
  addOrRefreshStatus,
  DEBUFF_TYPES,
} from './prestage';
import { LIDAR_SKILL_ID, pickLidarCast } from './lidarAuto';
import {
  getEffectiveAttackDamageMult,
  getEffectiveUnitSpeed,
  getStatus,
  hasStatus,
} from './combatStats';
import { nextId, randomItem } from './combatUtil';
import {
  applyDamageToUnit,
  applyShieldCracked,
  applyShieldThenHull,
  getAdjacentUnits,
  getTargetableOpponents,
  getValidEnemyTargets,
  hydrateFxUnits,
  isLongRangeAction,
  isRangedUnit,
  removeStatus,
} from './combatTargeting';

export { DEBUFF_TYPES, pickLidarCast };
export {
  buildTurnQueue,
  createRoundHpSnapshot,
  getTeamColorRole,
  reconcileRemainingTurnOrder,
  sortTurnOrder,
} from './combatTurnOrder';
export {
  buildCombatUnit,
  buildNpcSkillLoadout,
  getEffectiveUnitDefense,
  getEffectiveUnitDodge,
  getEffectiveUnitSpeed,
  getStatus,
  hasStatus,
  isUnitStealthed,
  NPC_ROLE_SKILL_PRIORITY,
} from './combatStats';
export {
  applyShieldCracked,
  applyShieldThenHull,
  getAdjacentUnits,
  getValidAllyTargets,
  getValidEnemyTargets,
  isLongRangeAction,
  isRangedUnit,
} from './combatTargeting';
export type {
  ApplyShieldCrackedSource,
  ApplyShieldThenHullOptions,
  ShieldThenHullResult,
} from './combatTargeting';
export {
  applyChiVienArrivals,
  ARCHETYPE_ROSTER_BY_SIZE,
  buildChiVienUnits,
  createInitialBattleState,
  getBattleBaseDefenseBonus,
  getEnemyArchetypeRoster,
} from './combatInit';
export type {
  BattleBaseDefenseBonus,
  BuildChiVienUnitsParams,
  ChiVienArrivalResult,
} from './combatInit';

function getSlotIndex(units: CombatUnit[], unitId: string): number {
  const target = units.find((u) => u.id === unitId);
  if (!target) return 0;
  const sameSide = units.filter((u) => u.side === target.side);
  const idx = sameSide.findIndex((u) => u.id === unitId);
  return Math.max(0, idx);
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
  /** RAID-1-ENGINE-B: run only the start-of-turn ticks (regen, DoT, status durations, stun check), then stop. */
  startTicksOnly?: boolean;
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

  // Capture whether shield_break or stun (CC02) is active on this own turn before status tick decrements it
  const shieldBreakAtTurnStart = hasStatus(actor, 'shield_break');
  const stunCfg = sanitizeStunConfig(adminConfig?.stun);
  const stunnedAtTurnStart =
    !skipTurnStartTicks &&
    stunCfg.enabled &&
    actor.statuses.some(
      (s) =>
        s.type === 'registry_effect' &&
        s.registryId === 'CC02' &&
        s.turnsRemaining > 0
    );
  const shieldRegenCfg = sanitizeShieldRegenConfig(adminConfig?.shieldRegen);

  if (!skipTurnStartTicks) {
    actor = syncUnitRoundShieldCapForAdmiral(actor, round);
    if (actor.derived.spRegenPerTurn > 0) {
      actor = {
        ...actor,
        sp: Math.min(actor.derived.maxSp, actor.sp + actor.derived.spRegenPerTurn),
      };
    }

    // Passive per-turn Shield Regeneration (next to SP regen, before status tick)
    if (shieldRegenCfg.enabled) {
      const shieldRegen = computeShieldRegen(actor, shieldRegenCfg, round);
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
              Math.round(
                actor.derived.maxHp *
                  BALANCE_CONFIG.burnDamageRatio *
                  (actor.raidDotMult ?? 1)
              )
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
      ? tickStatusDurations(actor.statuses, {
          immunityTurnsAfter: stunCfg.enabled
            ? stunCfg.immunityTurnsAfter
            : undefined,
        })
      : { statuses: [], expiredRegistryControls: [], expiredStatuses: [] };
    actor = {
      ...actor,
      statuses: tickRes.statuses,
    };
    if (actor.alive && tickRes.expiredStatuses.length > 0) {
      for (const exp of tickRes.expiredStatuses) {
        if (exp.type === 'charging') continue;
        if (exp.registryId === BOSS_STUN_RESIST_CD_ID) continue;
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
    // Boss re-buffs "Kháng tê liệt" once cooldown has passed AND boss is not stunned
    if (actor.alive && actor.isBoss && stunCfg.enabled) {
      const bossRule = getBossStunResistRule(stunCfg, actor);
      const hasBossResist = actor.statuses.some(
        (s) => s.registryId === BOSS_STUN_RESIST_ID
      );
      const hasBossCd = actor.statuses.some(
        (s) => s.registryId === BOSS_STUN_RESIST_CD_ID
      );
      const stillStunned = actor.statuses.some(
        (s) =>
          s.type === 'registry_effect' &&
          s.registryId === 'CC02' &&
          s.turnsRemaining > 0
      );
      if (
        bossRule.maxStacks > 0 &&
        !hasBossResist &&
        !hasBossCd &&
        !stunnedAtTurnStart &&
        !stillStunned
      ) {
        actor = {
          ...actor,
          statuses: [...actor.statuses, makeBossStunResistStatus(bossRule.maxStacks)],
        };
        logs.push({
          id: nextId('log'),
          round,
          actorName: displayUnitName(actor, 'ally'),
          actorSide: actor.side,
          tag: 'STATUS',
          templateKey: 'log.bossStunResistRestored',
          params: {
            actor: displayUnitName(actor, 'ally'),
            stacks: bossRule.maxStacks,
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

  // ---- STUN (CC02): unit loses its own turn ----
  if (stunnedAtTurnStart) {
    const actorDisplay = displayUnitName(actor, 'ally');
    logs.push({
      id: nextId('log'),
      round,
      actorName: actorDisplay,
      actorSide: actor.side,
      tag: 'STATUS',
      templateKey: 'log.stunnedSkip',
      params: {
        actor: actorDisplay,
      },
    });
    popups.push({
      id: nextId('pop'),
      unitId: actor.id,
      text: 'STUNNED',
      tone: 'status',
    });
    events.push({
      id: nextId('ev'),
      round,
      turn: 0,
      actorId: actor.id,
      type: 'stunned',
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

  // RAID-1-ENGINE-B: scripted raid bosses tick here, then run their own action
  if (options?.startTicksOnly) {
    return {
      updatedUnits: nextUnits,
      logEntries: logs,
      popups,
      fxEvent: null,
      destroyedUnitIds,
      soundCue: 'defend',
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

  // BR-16b: Capital Guardian Đa mục tiêu basic attack
  if (actor.isGuardian) {
    const guardianCfg = sanitizeCapitalGuardianConfig(adminConfig?.capitalGuardian);
    if (guardianCfg.switchOn) {
      const nextAttackCount = (actor.guardianAttackCount ?? 0) + 1;
      nextUnits[actorIdx] = {
        ...nextUnits[actorIdx],
        guardianAttackCount: nextAttackCount,
      };
      const livingEnemies = nextUnits.filter(
        (u) => u.alive && u.side !== actor.side
      );
      const multiTargets = pickGuardianMultiTargets(
        livingEnemies,
        nextAttackCount,
        guardianCfg,
        rng
      );
      if (multiTargets.length === 0) {
        return {
          updatedUnits: nextUnits,
          logEntries: logs,
          popups,
          fxEvent: null,
          destroyedUnitIds,
          soundCue: 'laser',
        };
      }
      const dmgMult = getEffectiveAttackDamageMult(nextUnits[actorIdx], false);
      const totalPower = actor.derived.attackPower * 2.15 * dmgMult;
      const perTargetPower = computeGuardianPerTargetPower(
        totalPower,
        multiTargets.length,
        guardianCfg
      );
      const firstTarget = multiTargets[0];
      const firstTargetSlotIdx = getSlotIndex(units, firstTarget.id);

      for (let hitIdx = 0; hitIdx < multiTargets.length; hitIdx++) {
        if (!nextUnits[actorIdx].alive) break;
        const t = multiTargets[hitIdx];
        const tIdx = nextUnits.findIndex((u) => u.id === t.id);
        if (tIdx === -1 || !nextUnits[tIdx].alive) continue;
        events.push({
          id: nextId('ev'),
          round,
          turn: 0,
          actorId: actor.id,
          targetId: t.id,
          type: 'attack',
        });
        const res = applyDamageToUnit(
          nextUnits,
          nextUnits[actorIdx],
          nextUnits[tIdx],
          perTargetPower,
          {
            round,
            actionMeta: {
              skillId: '',
              hitIndex: hitIdx + 1,
              totalHits: multiTargets.length,
            },
            tag: 'ATTACK',
            adminConfig,
            rng,
            events,
          }
        );
        nextUnits[actorIdx] = res.attackerAfter;
        nextUnits[tIdx] = res.targetAfter;
        logs.push(...res.logs);
        popups.push(...res.popups);
        if (res.destroyed) destroyedUnitIds.push(t.id);
        if (res.counteredAttackerKilled) destroyedUnitIds.push(actor.id);
      }

      return {
        updatedUnits: nextUnits,
        logEntries: logs,
        popups,
        fxEvent: {
          id: nextId('fx'),
          kind: 'laser',
          fromSide: actor.side,
          fromSlotIndex,
          toSide: firstTarget.side,
          toSlotIndices: multiTargets.map((t) => getSlotIndex(units, t.id)),
          accentHex: actor.side === 'ally' ? '#38BDF8' : '#F97316',
        },
        destroyedUnitIds,
        soundCue: destroyedUnitIds.length > 0 ? 'destroy' : 'laser',
      };
    }
  }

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
  /** RAID-1-ENGINE-B: start-of-turn ticks already ran for this actor in this round. */
  skipTurnStartTicks?: boolean;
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
        skipTurnStartTicks:
          Boolean(params.skipTurnStartTicks) || stepIdx > 0 || baseStep2Used > 0,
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

export {
  calculateSingleEnemyReward,
  calculateBattleRewards,
} from './combatRewards';
