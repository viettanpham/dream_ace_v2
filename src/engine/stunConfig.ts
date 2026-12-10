import type {
  ActiveStatusEffect,
  AdminConfig,
  CombatUnit,
  StunBossResistRule,
  StunConfig,
} from '../types/game';

export const BOSS_STUN_RESIST_ID = 'BOSS_STUN_RESIST' as const;
export const BOSS_STUN_RESIST_CD_ID = 'BOSS_STUN_RESIST_CD' as const;
export const STUN_MAX_ADMIN_NUMBER = 999_999_999;

export const DEFAULT_STUN_CONFIG: StunConfig = {
  enabled: true,
  immunityTurnsAfter: 1,
  bossResist: {
    default: {
      maxStacks: 10,
      cooldownTurns: 3,
    },
    byBossId: {},
  },
};

function clampInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = STUN_MAX_ADMIN_NUMBER
): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeBossResistRule(
  raw: unknown,
  fallback: StunBossResistRule
): StunBossResistRule {
  const obj =
    raw && typeof raw === 'object' ? (raw as Partial<StunBossResistRule>) : {};
  return {
    maxStacks: clampInt(obj.maxStacks, fallback.maxStacks, 0),
    cooldownTurns: clampInt(obj.cooldownTurns, fallback.cooldownTurns, 0),
  };
}

export function cloneStunConfig(cfg: StunConfig = DEFAULT_STUN_CONFIG): StunConfig {
  const byBossId: Record<string, StunBossResistRule> = {};
  for (const [k, v] of Object.entries(cfg.bossResist?.byBossId ?? {})) {
    byBossId[k] = {
      maxStacks: v.maxStacks,
      cooldownTurns: v.cooldownTurns,
    };
  }
  return {
    enabled: cfg.enabled,
    immunityTurnsAfter: cfg.immunityTurnsAfter,
    bossResist: {
      default: {
        maxStacks: cfg.bossResist.default.maxStacks,
        cooldownTurns: cfg.bossResist.default.cooldownTurns,
      },
      byBossId,
    },
  };
}

export function sanitizeStunConfig(raw?: Partial<StunConfig> | null): StunConfig {
  const r = raw && typeof raw === 'object' ? raw : {};
  const rawBoss =
    r.bossResist && typeof r.bossResist === 'object'
      ? r.bossResist
      : DEFAULT_STUN_CONFIG.bossResist;
  const defRule = sanitizeBossResistRule(
    rawBoss.default,
    DEFAULT_STUN_CONFIG.bossResist.default
  );
  const byBossId: Record<string, StunBossResistRule> = {};
  if (rawBoss.byBossId && typeof rawBoss.byBossId === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawBoss.byBossId)) {
      const key = rawKey.trim();
      if (!key) continue;
      byBossId[key] = sanitizeBossResistRule(rawVal, defRule);
    }
  }
  return {
    enabled:
      typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_STUN_CONFIG.enabled,
    immunityTurnsAfter: clampInt(
      r.immunityTurnsAfter,
      DEFAULT_STUN_CONFIG.immunityTurnsAfter,
      0
    ),
    bossResist: {
      default: defRule,
      byBossId,
    },
  };
}

export function getBossStunResistRule(
  stunCfg: StunConfig,
  unit?: Pick<CombatUnit, 'bossId' | 'archetype' | 'id'> | string | null
): StunBossResistRule {
  if (typeof unit === 'string') {
    const key = unit.trim();
    if (key && stunCfg.bossResist.byBossId[key]) {
      return stunCfg.bossResist.byBossId[key];
    }
    return stunCfg.bossResist.default;
  }
  if (unit) {
    const candidates = [unit.bossId, unit.archetype, unit.id];
    for (const c of candidates) {
      if (c && stunCfg.bossResist.byBossId[c]) {
        return stunCfg.bossResist.byBossId[c];
      }
    }
  }
  return stunCfg.bossResist.default;
}

export function isUnitStunned(
  unit: Pick<CombatUnit, 'statuses'> | null | undefined,
  adminConfig?: Partial<AdminConfig>
): boolean {
  if (!unit) return false;
  const stunCfg = sanitizeStunConfig(adminConfig?.stun);
  if (!stunCfg.enabled) return false;
  return unit.statuses.some(
    (s) =>
      s.type === 'registry_effect' &&
      s.registryId === 'CC02' &&
      s.turnsRemaining > 0
  );
}

export function makeBossStunResistStatus(maxStacks: number): ActiveStatusEffect {
  return {
    type: 'registry_effect',
    registryId: BOSS_STUN_RESIST_ID,
    turnsRemaining: 99,
    stacks: Math.max(1, Math.floor(maxStacks)),
    isDebuff: false,
  };
}

export function makeBossStunResistCdStatus(
  cooldownTurns: number
): ActiveStatusEffect {
  return {
    type: 'registry_effect',
    registryId: BOSS_STUN_RESIST_CD_ID,
    turnsRemaining: Math.max(1, Math.floor(cooldownTurns)),
    isDebuff: false,
  };
}

export function createInitialBossStunStatuses(
  unit: Pick<CombatUnit, 'isBoss' | 'bossId' | 'archetype' | 'id'>,
  adminConfig?: Partial<AdminConfig>
): ActiveStatusEffect[] {
  if (!unit.isBoss) return [];
  const stunCfg = sanitizeStunConfig(adminConfig?.stun);
  if (!stunCfg.enabled) return [];
  const rule = getBossStunResistRule(stunCfg, unit);
  if (rule.maxStacks <= 0) return [];
  return [makeBossStunResistStatus(rule.maxStacks)];
}
