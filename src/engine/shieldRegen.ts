import { SKILLS_LIST } from '../data/skills';
import type { CombatUnit, ShieldRegenConfig, StatusEffectType } from '../types/game';
import { getUnitAdmiralRoundMods } from './admirals';
import { getStatusStatModifier } from './statusEngine';

export const DEFAULT_SHIELD_REGEN_CONFIG: ShieldRegenConfig = {
  enabled: true,
  basePct: 3,
  perPointPct: 0.08,
  capPct: 12,
  notHitMult: 100,
  hitPenaltyPct: 10,
  minHitMultPct: 10,
  restartTurns: 1,
  hitModel: 'multiplicative',
};

export const DEFAULT_SHIELD_CRACKED_MULT = 1.3;
export const DEFAULT_SHIELD_CRACKED_TURNS = 2;

const KNOWN_SKILL_ID_SET = new Set<string>(SKILLS_LIST.map((s) => s.id));

export type ShieldRegenReason =
  | 'not_hit'
  | 'hit'
  | 'restarting'
  | 'none';

export interface ShieldRegenResult {
  amount: number;
  multPct: number;
  hits: number;
  reason: ShieldRegenReason;
}

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function clampShieldDamageMult(value: unknown, fallback = 1): number {
  return clampFinite(value, 1, 4, fallback);
}

export function sanitizeShieldCrackedMult(raw: unknown): number {
  return Number(clampFinite(raw, 1, 2, DEFAULT_SHIELD_CRACKED_MULT).toFixed(4));
}

export function sanitizeShieldCrackedTurns(raw: unknown): number {
  return Math.round(clampFinite(raw, 1, 5, DEFAULT_SHIELD_CRACKED_TURNS));
}

export function sanitizeShieldDamageOverrides(
  raw: unknown
): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, number> = {};
  for (const [skillId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!KNOWN_SKILL_ID_SET.has(skillId)) continue;
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    out[skillId] = Number(clampShieldDamageMult(val, 1).toFixed(4));
  }
  return out;
}

export function sanitizeShieldRegenConfig(
  raw?: Partial<ShieldRegenConfig> | Record<string, unknown> | null
): ShieldRegenConfig {
  const def = DEFAULT_SHIELD_REGEN_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return { ...def };
  }
  const src = raw as Record<string, unknown>;
  const isMultiplicative = src.hitModel === 'multiplicative';
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    basePct: clampFinite(src.basePct, 0, 50, def.basePct),
    perPointPct: clampFinite(src.perPointPct, 0, 50, def.perPointPct),
    capPct: clampFinite(src.capPct, 0, 50, def.capPct),
    notHitMult: clampFinite(src.notHitMult, 0, 200, def.notHitMult),
    hitPenaltyPct: isMultiplicative
      ? clampFinite(src.hitPenaltyPct, 0, 100, def.hitPenaltyPct)
      : def.hitPenaltyPct,
    minHitMultPct: isMultiplicative
      ? clampFinite(src.minHitMultPct, 0, 100, def.minHitMultPct)
      : def.minHitMultPct,
    restartTurns: Math.round(clampFinite(src.restartTurns, 1, 3, def.restartTurns)),
    hitModel: 'multiplicative',
  };
}

export function getUnitHitsSinceOwnTurn(unit: CombatUnit): number {
  if (typeof unit.hitsSinceOwnTurn === 'number' && Number.isFinite(unit.hitsSinceOwnTurn)) {
    return Math.max(0, Math.floor(unit.hitsSinceOwnTurn));
  }
  const legacyHit = (unit as CombatUnit & { hitSinceOwnTurn?: unknown }).hitSinceOwnTurn;
  if (legacyHit === true) return 1;
  if (typeof legacyHit === 'number' && Number.isFinite(legacyHit)) {
    return Math.max(0, Math.floor(legacyHit));
  }
  return 0;
}

function unitHasActiveStatus(unit: CombatUnit, type: StatusEffectType): boolean {
  return unit.statuses.some((s) => s.type === type && s.turnsRemaining > 0);
}

export function computeShieldRegenPct(
  shieldStat: number,
  cfg: ShieldRegenConfig = DEFAULT_SHIELD_REGEN_CONFIG,
  extraRegenPct = 0
): number {
  const safeStat = Number.isFinite(shieldStat) ? Math.max(0, shieldStat) : 0;
  const addPct = Number.isFinite(extraRegenPct) ? Math.max(0, extraRegenPct) : 0;
  const rawPct = cfg.basePct + safeStat * cfg.perPointPct + addPct;
  const clamped = Math.max(0, Math.min(cfg.capPct + addPct, rawPct));
  return Number(clamped.toFixed(6));
}

export function computeShieldRegen(
  unit: CombatUnit,
  cfg?: ShieldRegenConfig | null,
  round = 1
): ShieldRegenResult {
  const resolved = cfg ?? DEFAULT_SHIELD_REGEN_CONFIG;
  const maxShield = unit.derived?.maxShield ?? 0;

  if (!resolved.enabled || !unit.alive || maxShield <= 0) {
    return { amount: 0, multPct: 0, hits: 0, reason: 'none' };
  }

  const hits = getUnitHitsSinceOwnTurn(unit);
  let multPct: number;
  let reason: ShieldRegenReason;

  if (unitHasActiveStatus(unit, 'shield_break')) {
    multPct = 0;
    reason = 'restarting';
  } else if (hits > 0) {
    const decay = Math.pow(1 - resolved.hitPenaltyPct / 100, hits);
    multPct = Number(
      Math.max(resolved.minHitMultPct, resolved.notHitMult * decay).toFixed(2)
    );
    reason = 'hit';
  } else {
    multPct = resolved.notHitMult;
    reason = 'not_hit';
  }

  const statusRegenAdd = getStatusStatModifier(unit, 'shieldRegenPctAdd').flat;
  const regenPct = computeShieldRegenPct(
    unit.stats?.shield ?? 0,
    resolved,
    (unit.derived?.shieldRegenPctAdd ?? 0) + statusRegenAdd
  );
  const admShieldRegenPct = getUnitAdmiralRoundMods(unit, round, true, {
    dynamicOnly: true,
  }).shieldRegenPct;
  const admMult = Math.max(0, 1 + admShieldRegenPct / 100);
  const base = Math.round((maxShield * regenPct) / 100);
  const room = Math.max(0, maxShield - Math.max(0, unit.shield));
  const amount = Math.min(
    room,
    Math.max(0, Math.round(((base * multPct) / 100) * admMult))
  );

  return { amount, multPct, hits, reason };
}

export function computeShieldRegenPreview(cfg: ShieldRegenConfig, shieldStat = 25): {
  pct: number;
  m1: number;
  m3: number;
  m5: number;
  m10: number;
  floor: number;
  hitsToFloor: number | null;
} {
  const pct = Number(computeShieldRegenPct(shieldStat, cfg).toFixed(2));
  const p = cfg.hitPenaltyPct / 100;
  const atHits = (n: number) => {
    const mult = Math.max(cfg.minHitMultPct, cfg.notHitMult * Math.pow(1 - p, n));
    return Number(((pct * mult) / 100).toFixed(2));
  };
  const floor = Number(((pct * cfg.minHitMultPct) / 100).toFixed(2));
  let hitsToFloor: number | null = null;
  if (p > 0 && cfg.minHitMultPct < cfg.notHitMult) {
    if (p >= 1) {
      hitsToFloor = 1;
    } else if (cfg.minHitMultPct > 0) {
      hitsToFloor = Math.max(
        1,
        Math.ceil(
          Math.log(cfg.minHitMultPct / cfg.notHitMult) / Math.log(1 - p) - 1e-12
        )
      );
    }
  }
  return {
    pct,
    m1: atHits(1),
    m3: atHits(3),
    m5: atHits(5),
    m10: atHits(10),
    floor,
    hitsToFloor,
  };
}
