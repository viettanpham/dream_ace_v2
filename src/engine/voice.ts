import {
  OLD_VOICE_DEFAULTS,
  VOICE_DEFAULTS,
  VOICE_MAX_PER_ROUND_CAP,
} from '../data/balance';
import { getActiveMap } from '../data/maps';
import { getSkillById } from '../data/skills';
import { pickVoiceLine } from '../data/voiceLines';
import type {
  AdminConfig,
  BattleEvent,
  BattleState,
  BattleVoiceState,
  CombatLogEntry,
  CombatSide,
  CombatUnit,
  VoiceConfig,
  VoiceSpeakerSide,
  VoiceTrigger,
} from '../types/game';
import { hashSeed, mulberry32 } from './mapGenerator';
import { displayUnitName } from './statusEngine';

export const VOICE_TRIGGERS: readonly VoiceTrigger[] = [
  'startTaunt',
  'skillAttack',
  'skillSupport',
  'supplyUse',
  'kill',
  'crit',
  'evade',
  'lowHp',
  'shieldBreak',
  'allyDown',
  'win',
  'lose',
] as const;

function clampInt(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function cloneVoiceConfig(cfg?: VoiceConfig): VoiceConfig {
  const src = cfg ?? VOICE_DEFAULTS;
  const chances = {} as Record<VoiceTrigger, number>;
  for (const trigger of VOICE_TRIGGERS) {
    chances[trigger] = src.chances[trigger];
  }
  return {
    enabled: src.enabled,
    actionCooldown: src.actionCooldown,
    maxPerRound: src.maxPerRound,
    chances,
  };
}

export function sanitizeVoiceConfig(
  raw?: Partial<VoiceConfig> | null
): VoiceConfig {
  const d = VOICE_DEFAULTS;
  if (!raw || typeof raw !== 'object') {
    return cloneVoiceConfig();
  }
  const rawChances =
    raw.chances && typeof raw.chances === 'object'
      ? (raw.chances as Partial<Record<VoiceTrigger, unknown>>)
      : {};
  const chances = {} as Record<VoiceTrigger, number>;
  for (const trigger of VOICE_TRIGGERS) {
    chances[trigger] = clampInt(
      rawChances[trigger],
      d.chances[trigger],
      0,
      100
    );
  }
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : d.enabled,
    actionCooldown: clampInt(raw.actionCooldown, d.actionCooldown, 0, 10),
    maxPerRound: clampInt(
      raw.maxPerRound,
      d.maxPerRound,
      0,
      VOICE_MAX_PER_ROUND_CAP
    ),
    chances,
  };
}

export function isVoiceConfigEqualToOldDefaults(
  raw?: Partial<VoiceConfig> | null
): boolean {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.enabled !== OLD_VOICE_DEFAULTS.enabled) return false;
  if (raw.actionCooldown !== OLD_VOICE_DEFAULTS.actionCooldown) return false;
  if (raw.maxPerRound !== OLD_VOICE_DEFAULTS.maxPerRound) return false;
  if (!raw.chances || typeof raw.chances !== 'object') return false;
  for (const trigger of VOICE_TRIGGERS) {
    if (raw.chances[trigger] !== OLD_VOICE_DEFAULTS.chances[trigger]) {
      return false;
    }
  }
  return true;
}

export function deriveBattleVoiceSeed(seedInput: string): number {
  return hashSeed(seedInput || 'dream_ace_voice');
}

export function formatVoiceLine(
  line: string,
  enemyNation?: string | null
): string {
  const resolved =
    typeof enemyNation === 'string' && enemyNation.trim().length > 0
      ? enemyNation.trim()
      : 'địch';
  return line.replace(/\{enemyNation\}/g, resolved);
}

export function resolveVoiceEnemyNation(
  voice?: Pick<BattleVoiceState, 'enemyNation'> | null
): string {
  if (voice && voice.enemyNation !== undefined) {
    return typeof voice.enemyNation === 'string' &&
      voice.enemyNation.trim().length > 0
      ? voice.enemyNation.trim()
      : 'địch';
  }
  const activeName = getActiveMap()?.enemyFactionName;
  return typeof activeName === 'string' && activeName.trim().length > 0
    ? activeName.trim()
    : 'địch';
}

export function createInitialBattleVoiceState(
  seed: number,
  configOrEnabled?: boolean | Partial<VoiceConfig> | null,
  enemyNation?: string | null
): BattleVoiceState {
  const config =
    typeof configOrEnabled === 'boolean'
      ? sanitizeVoiceConfig({ enabled: configOrEnabled })
      : sanitizeVoiceConfig(configOrEnabled);
  const normalizedNation =
    typeof enemyNation === 'string' && enemyNation.trim().length > 0
      ? enemyNation.trim()
      : undefined;
  return {
    enabled: config.enabled,
    config,
    ...(normalizedNation !== undefined ? { enemyNation: normalizedNation } : {}),
    seed: seed >>> 0,
    counter: 0,
    unitActionCounts: {},
    lastSpokeActionByUnit: {},
    spokenCountByRound: {},
    lowHpSpokenUnitIds: [],
    winSpoken: false,
    loseSpoken: false,
  };
}

function ensureVoiceState(state: BattleState): BattleVoiceState {
  if (state.voice) return state.voice;
  const fallbackSeed = deriveBattleVoiceSeed(
    `${state.sectorId}|${state.kind ?? 'assault'}|${state.units
      .map((u) => `${u.id}:${u.derived.maxHp}`)
      .join(',')}`
  );
  return createInitialBattleVoiceState(fallbackSeed);
}

function nextVoiceRand(voice: BattleVoiceState): {
  value: number;
  nextVoice: BattleVoiceState;
} {
  const nextCounter = voice.counter + 1;
  const mixedSeed = (voice.seed ^ Math.imul(nextCounter, 0x9e3779b9)) >>> 0;
  const value = mulberry32(mixedSeed)();
  return {
    value,
    nextVoice: {
      ...voice,
      counter: nextCounter,
    },
  };
}

function resolveVoiceSide(unit: CombatUnit): VoiceSpeakerSide {
  if (unit.side === 'enemy') return 'enemy';
  return unit.isPlayer ? 'player' : 'ally';
}

export function recordVoiceUnitAction(
  state: BattleState,
  unitId: string
): BattleState {
  const voice = ensureVoiceState(state);
  return {
    ...state,
    voice: {
      ...voice,
      unitActionCounts: {
        ...voice.unitActionCounts,
        [unitId]: (voice.unitActionCounts[unitId] ?? 0) + 1,
      },
    },
  };
}

export function emitVoice(
  state: BattleState,
  trigger: VoiceTrigger,
  unit: CombatUnit | undefined | null
): BattleState {
  if (!unit) return state;
  const voice = ensureVoiceState(state);
  const cfg = voice.config;
  const enabled = cfg?.enabled ?? voice.enabled ?? VOICE_DEFAULTS.enabled;
  if (!enabled) return state;

  const isOutcome = trigger === 'win' || trigger === 'lose';
  if (trigger === 'win' && voice.winSpoken) return state;
  if (trigger === 'lose' && voice.loseSpoken) return state;

  const round = Math.max(1, Math.floor(state.round || 1));
  const roundSpoken = voice.spokenCountByRound[round] ?? 0;
  const curUnitActions = voice.unitActionCounts[unit.id] ?? 0;
  const lastSpokeAction = voice.lastSpokeActionByUnit[unit.id];
  const maxPerRound = cfg?.maxPerRound ?? VOICE_DEFAULTS.maxPerRound;
  const actionCooldown = cfg?.actionCooldown ?? VOICE_DEFAULTS.actionCooldown;

  if (!isOutcome) {
    if (
      trigger === 'lowHp' &&
      voice.lowHpSpokenUnitIds.includes(unit.id)
    ) {
      return state;
    }
    if (roundSpoken >= maxPerRound) {
      return state;
    }
    if (
      lastSpokeAction !== undefined &&
      curUnitActions - lastSpokeAction < actionCooldown
    ) {
      return state;
    }
  }

  const chance = cfg?.chances?.[trigger] ?? VOICE_DEFAULTS.chances[trigger] ?? 0;
  if (chance <= 0) return state;

  const { value: chanceRoll, nextVoice: vAfterChance } = nextVoiceRand(voice);
  if (chance < 100 && chanceRoll * 100 >= chance) {
    return {
      ...state,
      voice: vAfterChance,
    };
  }

  const speakerSide = resolveVoiceSide(unit);
  const { value: lineRoll, nextVoice: vAfterLine } = nextVoiceRand(vAfterChance);
  const rawLine = pickVoiceLine(trigger, speakerSide, lineRoll);
  if (!rawLine) {
    return {
      ...state,
      voice: vAfterLine,
    };
  }
  const line = formatVoiceLine(rawLine, resolveVoiceEnemyNation(vAfterLine));

  const speakerLogName = displayUnitName(unit, 'ally');
  const logEntry: CombatLogEntry = {
    id: `log_voice_${vAfterLine.seed}_${vAfterLine.counter}`,
    round,
    actorName: speakerLogName,
    actorSide: unit.side,
    actorIsPlayer: unit.isPlayer,
    actorIsBoss: unit.isBoss,
    tag: 'VOICE',
    category: 'voice',
    templateKey: 'log.voice',
    params: {
      actor: speakerLogName,
      line,
      trigger,
      actorId: unit.id,
    },
  };

  const nextVoice: BattleVoiceState = {
    ...vAfterLine,
    ...(trigger === 'win' ? { winSpoken: true } : {}),
    ...(trigger === 'lose' ? { loseSpoken: true } : {}),
    ...(!isOutcome
      ? {
          lastSpokeActionByUnit: {
            ...vAfterLine.lastSpokeActionByUnit,
            [unit.id]: curUnitActions,
          },
          spokenCountByRound: {
            ...vAfterLine.spokenCountByRound,
            [round]: roundSpoken + 1,
          },
          ...(trigger === 'lowHp'
            ? {
                lowHpSpokenUnitIds: [...vAfterLine.lowHpSpokenUnitIds, unit.id],
              }
            : {}),
        }
      : {}),
  };

  return {
    ...state,
    voice: nextVoice,
    log: [...state.log, logEntry],
  };
}

function pickRandomUnitWithVoiceRng(
  state: BattleState,
  candidates: CombatUnit[]
): { state: BattleState; unit: CombatUnit | null } {
  if (candidates.length === 0) return { state, unit: null };
  if (candidates.length === 1) return { state, unit: candidates[0] };
  const voice = ensureVoiceState(state);
  const { value, nextVoice } = nextVoiceRand(voice);
  const idx = Math.min(candidates.length - 1, Math.floor(value * candidates.length));
  return {
    state: {
      ...state,
      voice: nextVoice,
    },
    unit: candidates[idx],
  };
}

export function emitStartTauntVoice(state: BattleState): BattleState {
  let next = state;
  const enemies = next.units.filter((u) => u.side === 'enemy' && u.alive);
  if (enemies.length > 0) {
    const boss = enemies.find((u) => u.isBoss);
    if (boss) {
      next = emitVoice(next, 'startTaunt', boss);
    } else {
      const picked = pickRandomUnitWithVoiceRng(next, enemies);
      next = emitVoice(picked.state, 'startTaunt', picked.unit);
    }
  }

  const allies = next.units.filter((u) => u.side === 'ally' && u.alive);
  if (allies.length > 0) {
    const player = allies.find((u) => u.isPlayer);
    if (player) {
      next = emitVoice(next, 'startTaunt', player);
    } else {
      const picked = pickRandomUnitWithVoiceRng(next, allies);
      next = emitVoice(picked.state, 'startTaunt', picked.unit);
    }
  }

  return next;
}

export function emitOutcomeVoice(state: BattleState, won: boolean): BattleState {
  const winSide: CombatSide = won ? 'ally' : 'enemy';
  const loseSide: CombatSide = won ? 'enemy' : 'ally';

  const pickSideUnit = (s: BattleState, side: CombatSide) => {
    const aliveSide = s.units.filter((u) => u.side === side && u.alive);
    const pool =
      aliveSide.length > 0 ? aliveSide : s.units.filter((u) => u.side === side);
    return pickRandomUnitWithVoiceRng(s, pool);
  };

  let next = state;
  const winPick = pickSideUnit(next, winSide);
  next = emitVoice(winPick.state, 'win', winPick.unit);

  const losePick = pickSideUnit(next, loseSide);
  next = emitVoice(losePick.state, 'lose', losePick.unit);

  return next;
}

export function applyActionVoiceHooks(params: {
  state: BattleState;
  beforeUnits: CombatUnit[];
  events: BattleEvent[];
  actorId: string;
  adminConfig?: Partial<AdminConfig>;
}): BattleState {
  const { beforeUnits, events, actorId, adminConfig } = params;
  let next = recordVoiceUnitAction(params.state, actorId);
  const unitMap = new Map(next.units.map((u) => [u.id, u]));
  const beforeMap = new Map(beforeUnits.map((u) => [u.id, u]));
  const shieldBrokenIds = new Set<string>();

  for (const ev of events) {
    if (ev.type === 'skill_cast' && ev.skillId) {
      const actor = unitMap.get(ev.actorId);
      const skill = getSkillById(ev.skillId, adminConfig);
      if (actor && skill) {
        const isSupport =
          skill.targetType === 'self' ||
          skill.targetType === 'single_ally' ||
          skill.targetType === 'all_allies';
        next = emitVoice(
          next,
          isSupport ? 'skillSupport' : 'skillAttack',
          actor
        );
      }
      continue;
    }

    if (ev.type === 'dodge' && ev.targetId) {
      const dodger = unitMap.get(ev.targetId);
      if (dodger && dodger.alive) {
        next = emitVoice(next, 'evade', dodger);
      }
      continue;
    }

    if (ev.type === 'damage' && ev.flags?.crit) {
      const actor = unitMap.get(ev.actorId);
      if (actor && actor.alive) {
        next = emitVoice(next, 'crit', actor);
      }
      continue;
    }

    if (
      ev.type === 'status_applied' &&
      ev.statusId === 'shield_break' &&
      ev.targetId
    ) {
      shieldBrokenIds.add(ev.targetId);
      const target = unitMap.get(ev.targetId);
      if (target && target.alive) {
        next = emitVoice(next, 'shieldBreak', target);
      }
      continue;
    }

    if (ev.type === 'kill' && ev.targetId) {
      const killer = unitMap.get(ev.actorId);
      const victim = unitMap.get(ev.targetId);
      if (killer && victim && killer.id !== victim.id && killer.alive) {
        next = emitVoice(next, 'kill', killer);
      }
      if (victim) {
        const aliveAllies = next.units.filter(
          (u) => u.side === victim.side && u.alive && u.id !== victim.id
        );
        if (aliveAllies.length > 0) {
          const picked = pickRandomUnitWithVoiceRng(next, aliveAllies);
          next = emitVoice(picked.state, 'allyDown', picked.unit);
        }
      }
    }
  }

  // Fallback shieldBreak check if shield dropped from >0 to 0 without shield_break status event
  for (const unit of next.units) {
    if (shieldBrokenIds.has(unit.id) || !unit.alive) continue;
    const prev = beforeMap.get(unit.id);
    if (prev && prev.shield > 0 && unit.shield <= 0) {
      next = emitVoice(next, 'shieldBreak', unit);
    }
  }

  // lowHp (hp < 25% of maxHp), once per unit per battle
  for (const unit of next.units) {
    if (!unit.alive || unit.derived.maxHp <= 0) continue;
    if (unit.hp / unit.derived.maxHp < 0.25) {
      next = emitVoice(next, 'lowHp', unit);
    }
  }

  return next;
}
