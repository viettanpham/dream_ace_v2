import { FORMATION_ROWS } from '../data/formationConfig';
import { getSupplyTemplateById } from '../data/consumables';
import type {
  AdminConfig,
  BattleKind,
  BattleState,
  BattleSupplyUnitState,
  CombatFxEvent,
  CombatFxTone,
  CombatLogEntry,
  CombatUnit,
  ConsumableItem,
  FloatingPopup,
  GearUnit,
  PilotAccount,
  SupplyEconomyConfig,
  SupplyEffect,
  SupplyLimitMultConfig,
  SupplyStackConfig,
  SupplyTemplate,
} from '../types/game';
import {
  applySupplyEffects,
  cloneSupplyBuffMultPct,
  DEFAULT_SUPPLY_BUFF_MULT_PCT,
  isSupplyCleanseDebuff,
  MAX_SUPPLY_BUFF_MULT_PCT,
  sanitizeSupplyBuffMultPct,
  type SupplyEffectGains,
} from './supplyEffects';
import { displayUnitName } from './statusEngine';

export {
  cloneSupplyBuffMultPct,
  DEFAULT_SUPPLY_BUFF_MULT_PCT,
  MAX_SUPPLY_BUFF_MULT_PCT,
  sanitizeSupplyBuffMultPct,
};

export const SUPPLY_STACK_CAP = 9999;
export const MIN_SUPPLY_STACK_CAP = 1;
export const MAX_SUPPLY_STACK_CAP = 999999999;

export const DEFAULT_SUPPLY_STACK_CONFIG: SupplyStackConfig = {
  cap: SUPPLY_STACK_CAP,
};

export const DEFAULT_SUPPLY_LOADOUT_SLOTS = 4;
export const MIN_SUPPLY_LOADOUT_SLOTS = 2;
export const MAX_SUPPLY_LOADOUT_SLOTS = 8;

export const DEFAULT_SUPPLY_USES_PER_TURN = 1;
export const MIN_SUPPLY_USES_PER_TURN = 1;
export const MAX_SUPPLY_USES_PER_TURN = 3;

export const DEFAULT_SUPPLY_MAX_USES_PER_BATTLE = 5;
export const MIN_SUPPLY_MAX_USES_PER_BATTLE = 1;
export const MAX_SUPPLY_MAX_USES_PER_BATTLE = 20;

export const DEFAULT_SUPPLY_SP_PRICE_MULT = 2;
export const MIN_SUPPLY_SP_PRICE_MULT = 1;
export const MAX_SUPPLY_SP_PRICE_MULT = 5;

export const MIN_SUPPLY_LIMIT_MULT = 1;
export const MAX_SUPPLY_LIMIT_MULT = 10;

export const DEFAULT_SUPPLY_SCAN_COUNT = 1;
export const MIN_SUPPLY_SCAN_COUNT = 1;
export const MAX_SUPPLY_SCAN_COUNT = 5;

export const DEFAULT_SUPPLY_LIMIT_MULT: SupplyLimitMultConfig = {
  assaultAttacker: 2,
  assaultDefender: 3,
  defendDefender: 2,
  defendAttacker: 1,
  bossEscort: 2,
  bossPlayers: 3,
};

export const DEFAULT_SUPPLY_ECONOMY_CONFIG: SupplyEconomyConfig = {
  maxUsesPerBattle: DEFAULT_SUPPLY_MAX_USES_PER_BATTLE,
  spPriceMult: DEFAULT_SUPPLY_SP_PRICE_MULT,
  limitMult: { ...DEFAULT_SUPPLY_LIMIT_MULT },
};

export type SupplyRejectReason =
  | 'unknown'
  | 'duplicate'
  | 'family_duplicate'
  | 'over_slots';

export interface SupplyLoadoutReject {
  id: string;
  reason: SupplyRejectReason;
}

export type SupplyUseFailureReason =
  | 'no_stock'
  | 'cooldown'
  | 'battle_limit'
  | 'turn_limit'
  | 'hp_full'
  | 'shield_full'
  | 'sp_full'
  | 'shield_broken'
  | 'no_cooldowns'
  | 'no_debuffs'
  | 'not_your_turn';

export interface CanUseSupplyInput {
  template: SupplyTemplate;
  stock: number;
  unit: CombatUnit;
  supplyState?: Partial<BattleSupplyUnitState> | null;
  isOwnTurn: boolean;
  cfg?: Pick<AdminConfig, 'supplyUsesPerTurn' | 'supplyEconomy'> | null;
  kind?: BattleKind | null;
  units?: readonly CombatUnit[] | null;
  battleLimitOverride?: number | null;
}

export interface CanUseSupplyResult {
  ok: boolean;
  reason: SupplyUseFailureReason | null;
  reasonKey: string | null;
  params?: Record<string, number>;
}

function clampFiniteInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

export function cloneSupplyStackConfig(
  cfg: SupplyStackConfig = DEFAULT_SUPPLY_STACK_CONFIG
): SupplyStackConfig {
  return { cap: cfg.cap };
}

export function sanitizeSupplyStackConfig(raw?: unknown): SupplyStackConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<SupplyStackConfig>)
      : null;
  return {
    cap: clampFiniteInt(
      obj?.cap,
      MIN_SUPPLY_STACK_CAP,
      MAX_SUPPLY_STACK_CAP,
      SUPPLY_STACK_CAP
    ),
  };
}

export function getSupplyStackCap(
  adminConfig?: Pick<AdminConfig, 'supplyStack'> | Partial<SupplyStackConfig> | null
): number {
  if (!adminConfig || typeof adminConfig !== 'object') return SUPPLY_STACK_CAP;
  const raw =
    'supplyStack' in adminConfig ? adminConfig.supplyStack : adminConfig;
  return sanitizeSupplyStackConfig(raw).cap;
}

export function sanitizeSupplyLoadoutSlots(raw: unknown): number {
  return clampFiniteInt(
    raw,
    MIN_SUPPLY_LOADOUT_SLOTS,
    MAX_SUPPLY_LOADOUT_SLOTS,
    DEFAULT_SUPPLY_LOADOUT_SLOTS
  );
}

export function sanitizeSupplyUsesPerTurn(raw: unknown): number {
  return clampFiniteInt(
    raw,
    MIN_SUPPLY_USES_PER_TURN,
    MAX_SUPPLY_USES_PER_TURN,
    DEFAULT_SUPPLY_USES_PER_TURN
  );
}

export function sanitizeSupplyScanCount(raw: unknown): number {
  return clampFiniteInt(
    raw,
    MIN_SUPPLY_SCAN_COUNT,
    MAX_SUPPLY_SCAN_COUNT,
    DEFAULT_SUPPLY_SCAN_COUNT
  );
}

export function isAutoSupplyAllowed(
  template: Pick<SupplyTemplate, 'family'> | null | undefined
): boolean {
  return Boolean(
    template && template.family !== 'utility' && template.family !== 'buff'
  );
}

export function filterAutoOrNpcSupplies(
  templates: readonly SupplyTemplate[]
): SupplyTemplate[] {
  return templates.filter((tpl) => isAutoSupplyAllowed(tpl));
}

export function sanitizeSupplyLimitMult(raw?: unknown): SupplyLimitMultConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<SupplyLimitMultConfig>)
      : null;
  return {
    assaultAttacker: clampFiniteInt(
      obj?.assaultAttacker,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.assaultAttacker
    ),
    assaultDefender: clampFiniteInt(
      obj?.assaultDefender,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.assaultDefender
    ),
    defendDefender: clampFiniteInt(
      obj?.defendDefender,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.defendDefender
    ),
    defendAttacker: clampFiniteInt(
      obj?.defendAttacker,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.defendAttacker
    ),
    bossEscort: clampFiniteInt(
      obj?.bossEscort,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.bossEscort
    ),
    bossPlayers: clampFiniteInt(
      obj?.bossPlayers,
      MIN_SUPPLY_LIMIT_MULT,
      MAX_SUPPLY_LIMIT_MULT,
      DEFAULT_SUPPLY_LIMIT_MULT.bossPlayers
    ),
  };
}

export function cloneSupplyEconomyConfig(
  cfg: SupplyEconomyConfig
): SupplyEconomyConfig {
  return {
    maxUsesPerBattle: cfg.maxUsesPerBattle,
    spPriceMult: cfg.spPriceMult,
    limitMult: sanitizeSupplyLimitMult(cfg.limitMult),
  };
}

export function sanitizeSupplyEconomyConfig(
  raw?: unknown
): SupplyEconomyConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<SupplyEconomyConfig>)
      : null;
  return {
    maxUsesPerBattle: clampFiniteInt(
      obj?.maxUsesPerBattle,
      MIN_SUPPLY_MAX_USES_PER_BATTLE,
      MAX_SUPPLY_MAX_USES_PER_BATTLE,
      DEFAULT_SUPPLY_MAX_USES_PER_BATTLE
    ),
    spPriceMult: clampFiniteInt(
      obj?.spPriceMult,
      MIN_SUPPLY_SP_PRICE_MULT,
      MAX_SUPPLY_SP_PRICE_MULT,
      DEFAULT_SUPPLY_SP_PRICE_MULT
    ),
    limitMult: sanitizeSupplyLimitMult(obj?.limitMult),
  };
}

function extractSupplyEconomyRaw(
  cfg?: Pick<AdminConfig, 'supplyEconomy'> | Partial<SupplyEconomyConfig> | null
): unknown {
  if (!cfg || typeof cfg !== 'object') return undefined;
  return 'supplyEconomy' in cfg ? cfg.supplyEconomy : cfg;
}

export function getSupplyLimitMult(
  kind: BattleKind | null | undefined,
  unit: Pick<CombatUnit, 'side' | 'isBoss'> | null | undefined,
  units?: readonly Pick<CombatUnit, 'isBoss'>[] | null,
  cfg?: Pick<AdminConfig, 'supplyEconomy'> | Partial<SupplyEconomyConfig> | null
): number {
  if (!unit) return 1;
  const limitMult = sanitizeSupplyEconomyConfig(
    extractSupplyEconomyRaw(cfg)
  ).limitMult!;
  const isBossBattle = Boolean(
    unit.isBoss || units?.some((u) => Boolean(u.isBoss))
  );

  if (isBossBattle) {
    if (unit.isBoss) return Infinity;
    return unit.side === 'enemy' ? limitMult.bossEscort : limitMult.bossPlayers;
  }

  if (kind === 'assault') {
    return unit.side === 'ally'
      ? limitMult.assaultAttacker
      : limitMult.assaultDefender;
  }

  if (kind === 'defend') {
    return unit.side === 'ally'
      ? limitMult.defendDefender
      : limitMult.defendAttacker;
  }

  return 1;
}

export function getEffectiveSupplyBattleLimit(
  kind: BattleKind | null | undefined,
  unit: Pick<CombatUnit, 'side' | 'isBoss'> | null | undefined,
  units?: readonly Pick<CombatUnit, 'isBoss'>[] | null,
  cfg?: Pick<AdminConfig, 'supplyEconomy'> | Partial<SupplyEconomyConfig> | null
): number {
  const baseMax = sanitizeSupplyEconomyConfig(
    extractSupplyEconomyRaw(cfg)
  ).maxUsesPerBattle;
  const mult = getSupplyLimitMult(kind, unit, units, cfg);
  if (!Number.isFinite(mult)) return Infinity;
  return Math.floor(baseMax * mult);
}

/**
 * Sanitizes PilotAccount.consumables:
 * - Preserves existing legacy consumable kinds unchanged (quantity > 0)
 * - Validates battle_supply templateIds and merges duplicate templateId stacks up to cap
 */
export function sanitizeConsumables(
  rawConsumables: unknown,
  cap: number = SUPPLY_STACK_CAP
): ConsumableItem[] {
  if (!Array.isArray(rawConsumables)) return [];
  const stackCap = clampFiniteInt(
    cap,
    MIN_SUPPLY_STACK_CAP,
    MAX_SUPPLY_STACK_CAP,
    SUPPLY_STACK_CAP
  );

  const result: ConsumableItem[] = [];
  const supplyIdxByTemplate = new Map<string, number>();
  const mysteryBoxIdxByTemplate = new Map<string, number>();
  let supplyCrateIdx: number | null = null;
  let skillChestActiveIdx: number | null = null;
  let skillChestPassiveIdx: number | null = null;

  for (const entry of rawConsumables) {
    if (!entry || typeof entry !== 'object') continue;
    const c = entry as ConsumableItem;
    if (typeof c.id !== 'string') continue;
    if (typeof c.quantity !== 'number' || !Number.isFinite(c.quantity) || c.quantity <= 0) {
      continue;
    }

    if (c.kind === 'battle_supply') {
      const tplId = typeof c.templateId === 'string' ? c.templateId.trim() : '';
      if (!tplId || !getSupplyTemplateById(tplId)) {
        continue;
      }
      const qtyToAdd = Math.max(1, Math.floor(c.quantity));
      const existingIdx = supplyIdxByTemplate.get(tplId);
      if (existingIdx !== undefined) {
        const existing = result[existingIdx];
        result[existingIdx] = {
          ...existing,
          quantity: Math.min(stackCap, existing.quantity + qtyToAdd),
        };
      } else {
        supplyIdxByTemplate.set(tplId, result.length);
        result.push({
          id: c.id,
          kind: 'battle_supply',
          templateId: tplId,
          quantity: Math.min(stackCap, qtyToAdd),
        });
      }
      continue;
    }

    if (c.kind === 'supply_crate') {
      const qtyToAdd = Math.max(1, Math.floor(c.quantity));
      if (supplyCrateIdx !== null) {
        const existing = result[supplyCrateIdx];
        result[supplyCrateIdx] = {
          ...existing,
          quantity: Math.min(stackCap, existing.quantity + qtyToAdd),
        };
      } else {
        supplyCrateIdx = result.length;
        result.push({
          id: 'supply_crate_stack',
          kind: 'supply_crate',
          quantity: Math.min(stackCap, qtyToAdd),
        });
      }
      continue;
    }

    if (c.kind === 'skill_chest_active') {
      const qtyToAdd = Math.max(1, Math.floor(c.quantity));
      if (skillChestActiveIdx !== null) {
        const existing = result[skillChestActiveIdx];
        result[skillChestActiveIdx] = {
          ...existing,
          quantity: Math.min(stackCap, existing.quantity + qtyToAdd),
        };
      } else {
        skillChestActiveIdx = result.length;
        result.push({
          id: 'skill_chest_active_stack',
          kind: 'skill_chest_active',
          quantity: Math.min(stackCap, qtyToAdd),
        });
      }
      continue;
    }

    if (c.kind === 'skill_chest_passive') {
      const qtyToAdd = Math.max(1, Math.floor(c.quantity));
      if (skillChestPassiveIdx !== null) {
        const existing = result[skillChestPassiveIdx];
        result[skillChestPassiveIdx] = {
          ...existing,
          quantity: Math.min(stackCap, existing.quantity + qtyToAdd),
        };
      } else {
        skillChestPassiveIdx = result.length;
        result.push({
          id: 'skill_chest_passive_stack',
          kind: 'skill_chest_passive',
          quantity: Math.min(stackCap, qtyToAdd),
        });
      }
      continue;
    }

    if (c.kind === 'mystery_box') {
      const tplId = typeof c.templateId === 'string' ? c.templateId.trim() : '';
      if (!tplId) continue;
      const qtyToAdd = Math.max(1, Math.floor(c.quantity));
      const boxCap = 99999;
      const existingIdx = mysteryBoxIdxByTemplate.get(tplId);
      if (existingIdx !== undefined) {
        const existing = result[existingIdx];
        result[existingIdx] = {
          ...existing,
          quantity: Math.min(boxCap, existing.quantity + qtyToAdd),
        };
      } else {
        mysteryBoxIdxByTemplate.set(tplId, result.length);
        result.push({
          id: `mystery_box_${tplId}`,
          kind: 'mystery_box',
          templateId: tplId,
          quantity: Math.min(boxCap, qtyToAdd),
        });
      }
      continue;
    }

    result.push(c);
  }

  return result;
}

/**
 * Pure helper to add quantity to a battle_supply stack (merging by templateId, capped at stackCap).
 */
export function addSupplyToConsumables(
  consumables: readonly ConsumableItem[],
  templateId: string,
  addQty: number,
  cap: number = SUPPLY_STACK_CAP
): ConsumableItem[] {
  if (!getSupplyTemplateById(templateId) || !Number.isFinite(addQty) || addQty <= 0) {
    return [...consumables];
  }
  const stackCap = clampFiniteInt(
    cap,
    MIN_SUPPLY_STACK_CAP,
    MAX_SUPPLY_STACK_CAP,
    SUPPLY_STACK_CAP
  );
  const safeAdd = Math.floor(addQty);
  const existingIdx = consumables.findIndex(
    (c) => c.kind === 'battle_supply' && c.templateId === templateId
  );
  if (existingIdx >= 0) {
    return consumables.map((c, idx) =>
      idx === existingIdx
        ? { ...c, quantity: Math.min(stackCap, c.quantity + safeAdd) }
        : c
    );
  }
  return [
    ...consumables,
    {
      id: `supply_${templateId}`,
      kind: 'battle_supply',
      templateId,
      quantity: Math.min(stackCap, safeAdd),
    },
  ];
}

export function sanitizeSupplyLoadout(
  rawIds: unknown,
  maxSlots: number = DEFAULT_SUPPLY_LOADOUT_SLOTS
): string[] {
  if (!Array.isArray(rawIds)) return [];
  const cap = sanitizeSupplyLoadoutSlots(maxSlots);
  const seen = new Set<string>();
  const clean: string[] = [];

  for (const rawId of rawIds) {
    if (typeof rawId !== 'string') continue;
    const id = rawId.trim();
    if (!id || !getSupplyTemplateById(id)) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    clean.push(id);
    if (clean.length >= cap) break;
  }

  return clean;
}

export function setSupplyLoadout(
  gear: GearUnit,
  ids: readonly string[],
  cfg?: Pick<AdminConfig, 'supplyLoadoutSlots'> | null
): { gear: GearUnit; rejected: SupplyLoadoutReject[] } {
  const maxSlots = sanitizeSupplyLoadoutSlots(cfg?.supplyLoadoutSlots);
  const prevIds = Array.isArray(gear.supplyLoadout) ? gear.supplyLoadout : [];
  const prevIdSet = new Set(prevIds);
  const prevCountByFamily = new Map<string, number>();
  for (const prevId of prevIds) {
    const prevTpl = getSupplyTemplateById(prevId);
    if (prevTpl) {
      prevCountByFamily.set(
        prevTpl.family,
        (prevCountByFamily.get(prevTpl.family) ?? 0) + 1
      );
    }
  }

  const seen = new Set<string>();
  const accepted: string[] = [];
  const rejected: SupplyLoadoutReject[] = [];
  const nextFamilyItems = new Map<string, { id: string; isNew: boolean }[]>();

  for (const rawId of ids) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    const tpl = id ? getSupplyTemplateById(id) : undefined;
    if (!id || !tpl) {
      rejected.push({ id: String(rawId ?? ''), reason: 'unknown' });
      continue;
    }
    if (seen.has(id)) {
      rejected.push({ id, reason: 'duplicate' });
      continue;
    }
    if (accepted.length >= maxSlots) {
      rejected.push({ id, reason: 'over_slots' });
      continue;
    }

    const famList = nextFamilyItems.get(tpl.family) ?? [];
    const isNew = !prevIdSet.has(id);
    const prevFamCount = prevCountByFamily.get(tpl.family) ?? 0;
    const hasAnyNewInFamily = isNew || famList.some((item) => item.isNew);
    const exceedsLegacyPreservation =
      famList.length >= 1 &&
      (hasAnyNewInFamily || famList.length + 1 > prevFamCount);

    if (exceedsLegacyPreservation) {
      const rejectId = isNew
        ? id
        : famList.find((item) => item.isNew)?.id ?? id;
      rejected.push({ id: rejectId, reason: 'family_duplicate' });
      continue;
    }

    seen.add(id);
    famList.push({ id, isNew });
    nextFamilyItems.set(tpl.family, famList);
    accepted.push(id);
  }

  if (rejected.some((r) => r.reason === 'family_duplicate')) {
    return {
      gear,
      rejected,
    };
  }

  return {
    gear: {
      ...gear,
      supplyLoadout: accepted,
    },
    rejected,
  };
}

function checkEffectBlockedReason(
  eff: SupplyEffect,
  unit: CombatUnit
): SupplyUseFailureReason | null {
  if (eff.kind === 'heal_hp_pct' || eff.kind === 'heal_hp') {
    return unit.hp >= unit.derived.maxHp ? 'hp_full' : null;
  }
  if (eff.kind === 'restore_shield_pct' || eff.kind === 'restore_shield') {
    const shieldBroken = unit.statuses.some(
      (s) => s.type === 'shield_break' && s.turnsRemaining > 0
    );
    if (shieldBroken) return 'shield_broken';
    return unit.shield >= unit.derived.maxShield ? 'shield_full' : null;
  }
  if (eff.kind === 'restore_sp_pct' || eff.kind === 'restore_sp') {
    return unit.sp >= unit.derived.maxSp ? 'sp_full' : null;
  }
  if (eff.kind === 'reset_cooldowns') {
    const hasCd = Object.values(unit.skillCooldowns ?? {}).some(
      (cd) => typeof cd === 'number' && Number.isFinite(cd) && cd > 0
    );
    return hasCd ? null : 'no_cooldowns';
  }
  if (eff.kind === 'cleanse_debuffs') {
    const hasDebuff = unit.statuses.some((s) => isSupplyCleanseDebuff(s));
    return hasDebuff ? null : 'no_debuffs';
  }
  return null;
}

function resolveTemplateBattleLimit(
  template: Pick<SupplyTemplate, 'id' | 'family' | 'perBattleLimit'>,
  rawEffectiveLimit: number
): number {
  const usesPerTemplateCap =
    template.family === 'buff' ||
    (template.family === 'utility' && template.id !== 'sup_scan_t1');
  if (!usesPerTemplateCap) return rawEffectiveLimit;
  return Math.min(rawEffectiveLimit, Math.max(1, template.perBattleLimit));
}

function failUse(
  reason: SupplyUseFailureReason,
  params?: Record<string, number>
): CanUseSupplyResult {
  return {
    ok: false,
    reason,
    reasonKey: `supply.reason.${reason}`,
    ...(params ? { params } : {}),
  };
}

export function canUseSupply({
  template,
  stock,
  unit,
  supplyState,
  isOwnTurn,
  cfg,
  kind,
  units,
  battleLimitOverride,
}: CanUseSupplyInput): CanUseSupplyResult {
  if (!isOwnTurn) {
    return failUse('not_your_turn');
  }
  if (!Number.isFinite(stock) || stock <= 0) {
    return failUse('no_stock');
  }

  const usesPerTurn = sanitizeSupplyUsesPerTurn(cfg?.supplyUsesPerTurn);
  const usedThisTurn = Math.max(0, supplyState?.usedThisTurn ?? 0);
  if (usedThisTurn >= usesPerTurn) {
    return failUse('turn_limit', { n: usedThisTurn, max: usesPerTurn });
  }

  const hasBattleLimitOverride =
    typeof battleLimitOverride === 'number' &&
    !Number.isNaN(battleLimitOverride) &&
    battleLimitOverride >= 0;
  const rawEffectiveLimit = hasBattleLimitOverride
    ? Math.floor(battleLimitOverride)
    : getEffectiveSupplyBattleLimit(kind, unit, units, cfg);
  const effectiveBattleLimit = hasBattleLimitOverride
    ? rawEffectiveLimit
    : resolveTemplateBattleLimit(template, rawEffectiveLimit);
  const usedInBattle = Math.max(
    0,
    supplyState?.usedCountsByTemplate?.[template.id] ?? 0
  );
  if (
    Number.isFinite(effectiveBattleLimit) &&
    usedInBattle >= effectiveBattleLimit
  ) {
    return failUse('battle_limit', {
      n: usedInBattle,
      max: effectiveBattleLimit,
    });
  }

  const cooldownLeft = Math.max(
    0,
    supplyState?.cooldownsByTemplate?.[template.id] ?? 0
  );
  if (cooldownLeft > 0) {
    return failUse('cooldown', { n: cooldownLeft });
  }

  const effectBlocks = template.effects.map((eff) =>
    checkEffectBlockedReason(eff, unit)
  );
  if (effectBlocks.length > 0 && effectBlocks.every((r) => r !== null)) {
    return failUse(effectBlocks[0]!);
  }

  return {
    ok: true,
    reason: null,
    reasonKey: null,
  };
}

export interface ApplyBattleSupplyUseInput {
  units: readonly CombatUnit[];
  supplyByUnit?: Record<string, BattleSupplyUnitState>;
  unitId: string;
  template: SupplyTemplate;
  stock: number;
  isOwnTurn: boolean;
  cfg?: Pick<
    AdminConfig,
    'supplyUsesPerTurn' | 'supplyEconomy' | 'supplyScanCount' | 'supplyBuffMultPct'
  > | null;
  kind?: BattleKind | null;
  rng?: () => number;
  battleLimitOverride?: number | null;
}

export type ApplyBattleSupplyUseResult =
  | {
      ok: false;
      reason: SupplyUseFailureReason;
      reasonKey: string;
      params?: Record<string, number>;
    }
  | {
      ok: true;
      units: CombatUnit[];
      supplyByUnit: Record<string, BattleSupplyUnitState>;
      gains: SupplyEffectGains;
      revealedUnitIds?: string[];
      revealedNames?: string[];
      resetSkillIds?: string[];
      cleansedCount?: number;
      dodgePts?: number;
      dodgeRounds?: number;
      speedPct?: number;
      speedRounds?: number;
      attackPct?: number;
      attackRounds?: number;
      defensePct?: number;
      defenseRounds?: number;
      critPts?: number;
      critRounds?: number;
    };

export function tickSupplyState(
  state?: Partial<BattleSupplyUnitState> | null
): BattleSupplyUnitState {
  const nextCooldowns: Record<string, number> = {};
  for (const [tplId, rawLeft] of Object.entries(
    state?.cooldownsByTemplate ?? {}
  )) {
    const left =
      typeof rawLeft === 'number' && Number.isFinite(rawLeft)
        ? Math.max(0, Math.floor(rawLeft) - 1)
        : 0;
    if (left > 0) {
      nextCooldowns[tplId] = left;
    }
  }
  return {
    usedCountsByTemplate: { ...(state?.usedCountsByTemplate ?? {}) },
    cooldownsByTemplate: nextCooldowns,
    usedThisTurn: 0,
  };
}

export function tickBattleSupplyForUnit(
  supplyByUnit: Record<string, BattleSupplyUnitState> | undefined,
  unitId: string
): Record<string, BattleSupplyUnitState> | undefined {
  if (!supplyByUnit || !supplyByUnit[unitId]) {
    return supplyByUnit;
  }
  return {
    ...supplyByUnit,
    [unitId]: tickSupplyState(supplyByUnit[unitId]),
  };
}

export function applyBattleSupplyUse({
  units,
  supplyByUnit,
  unitId,
  template,
  stock,
  isOwnTurn,
  cfg,
  kind,
  rng,
  battleLimitOverride,
}: ApplyBattleSupplyUseInput): ApplyBattleSupplyUseResult {
  const unitIdx = units.findIndex((u) => u.id === unitId);
  const unit = unitIdx >= 0 ? units[unitIdx] : undefined;
  if (!unit || !unit.alive) {
    return {
      ok: false,
      reason: 'not_your_turn',
      reasonKey: 'supply.reason.not_your_turn',
    };
  }

  const prevState = supplyByUnit?.[unitId];
  const check = canUseSupply({
    template,
    stock,
    unit,
    supplyState: prevState,
    isOwnTurn,
    cfg,
    kind,
    units,
    battleLimitOverride,
  });

  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason ?? 'not_your_turn',
      reasonKey: check.reasonKey ?? 'supply.reason.not_your_turn',
      ...(check.params ? { params: check.params } : {}),
    };
  }

  const {
    unit: nextUnit,
    gains,
    resetSkillIds,
    cleansedCount,
    dodgePts,
    dodgeRounds,
    speedPct,
    speedRounds,
    attackPct,
    attackRounds,
    defensePct,
    defenseRounds,
    critPts,
    critRounds,
  } = applySupplyEffects(unit, template.effects, {
    rng,
    buffMultPct: cfg?.supplyBuffMultPct,
  });
  let nextUnits = units.map((u, idx) => (idx === unitIdx ? nextUnit : u));

  const scanEff = template.effects.find(
    (e) => e.kind === 'reveal_stealth_front'
  );
  let revealedUnitIds: string[] | undefined;
  let revealedNames: string[] | undefined;

  if (scanEff) {
    const scanCount =
      cfg?.supplyScanCount !== undefined
        ? sanitizeSupplyScanCount(cfg.supplyScanCount)
        : sanitizeSupplyScanCount(scanEff.value);
    const frontRows = new Set(FORMATION_ROWS.slice(0, 2));
    const candidates = nextUnits.filter(
      (u) =>
        u.side !== unit.side &&
        u.alive &&
        frontRows.has(u.row) &&
        u.statuses.some((s) => s.type === 'stealth' && s.turnsRemaining > 0)
    );
    const rand = rng ?? Math.random;
    const pool = [...candidates];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rand() * (i + 1)));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const picked = pool.slice(0, Math.min(scanCount, pool.length));
    const pickedIds = new Set(picked.map((u) => u.id));
    revealedUnitIds = picked.map((u) => u.id);
    revealedNames = picked.map((u) => u.name);

    if (pickedIds.size > 0) {
      nextUnits = nextUnits.map((u) => {
        if (!pickedIds.has(u.id)) return u;
        return {
          ...u,
          statuses: u.statuses.filter((s) => s.type !== 'stealth'),
          revealedThisRound: true,
        };
      });
    }
  }

  const prevCounts = prevState?.usedCountsByTemplate ?? {};
  const prevCooldowns = prevState?.cooldownsByTemplate ?? {};
  const nextUnitState: BattleSupplyUnitState = {
    usedCountsByTemplate: {
      ...prevCounts,
      [template.id]: Math.max(0, prevCounts[template.id] ?? 0) + 1,
    },
    cooldownsByTemplate: {
      ...prevCooldowns,
      [template.id]: Math.max(0, Math.floor(template.cooldownTurns)) + 1,
    },
    usedThisTurn: Math.max(0, prevState?.usedThisTurn ?? 0) + 1,
  };

  return {
    ok: true,
    units: nextUnits,
    supplyByUnit: {
      ...(supplyByUnit ?? {}),
      [unitId]: nextUnitState,
    },
    gains,
    ...(scanEff ? { revealedUnitIds, revealedNames } : {}),
    ...(resetSkillIds.length > 0 ? { resetSkillIds } : {}),
    ...(cleansedCount > 0 ? { cleansedCount } : {}),
    ...(dodgePts > 0 ? { dodgePts, dodgeRounds } : {}),
    ...(speedPct > 0 ? { speedPct, speedRounds } : {}),
    ...(attackPct > 0 ? { attackPct, attackRounds } : {}),
    ...(defensePct > 0 ? { defensePct, defenseRounds } : {}),
    ...(critPts > 0 ? { critPts, critRounds } : {}),
  };
}

export interface BuildSupplyUseFeedbackInput {
  units: readonly CombatUnit[];
  round: number;
  actor: CombatUnit;
  template: SupplyTemplate;
  result: Extract<ApplyBattleSupplyUseResult, { ok: true }>;
  uidSuffix: string;
}

export interface BuildSupplyUseFeedbackResult {
  cue: 'heal' | 'shield';
  popups: FloatingPopup[];
  fxEvent: CombatFxEvent;
  logEntry: CombatLogEntry;
}

export function buildSupplyUseFeedback({
  units,
  round,
  actor,
  template,
  result,
  uidSuffix,
}: BuildSupplyUseFeedbackInput): BuildSupplyUseFeedbackResult {
  const isScan = result.revealedNames !== undefined;
  const revealedIds = result.revealedUnitIds ?? [];
  const revealedNames = result.revealedNames ?? [];
  const resetSkillIds = result.resetSkillIds ?? [];
  const cleansedCount = result.cleansedCount ?? 0;
  const dodgePts = result.dodgePts ?? 0;
  const dodgeRounds = result.dodgeRounds ?? 0;
  const speedPct = result.speedPct ?? 0;
  const speedRounds = result.speedRounds ?? 0;
  const attackPct = result.attackPct ?? 0;
  const attackRounds = result.attackRounds ?? 0;
  const defensePct = result.defensePct ?? 0;
  const defenseRounds = result.defenseRounds ?? 0;
  const critPts = result.critPts ?? 0;
  const critRounds = result.critRounds ?? 0;
  const isTacticalNonPool =
    resetSkillIds.length > 0 ||
    cleansedCount > 0 ||
    dodgePts > 0 ||
    speedPct > 0 ||
    attackPct > 0 ||
    defensePct > 0 ||
    critPts > 0;
  const cue: 'heal' | 'shield' =
    result.gains.shield > 0 && result.gains.hp === 0 ? 'shield' : 'heal';

  const popups: FloatingPopup[] = [];
  if (result.gains.hp > 0) {
    popups.push({
      id: `pop_sup_hp_${uidSuffix}`,
      unitId: actor.id,
      text: `+${result.gains.hp} HP`,
      tone: 'heal',
    });
  }
  if (result.gains.shield > 0) {
    popups.push({
      id: `pop_sup_shd_${uidSuffix}`,
      unitId: actor.id,
      text: `+${result.gains.shield} SHD`,
      tone: 'shield',
    });
  }
  if (result.gains.sp > 0) {
    popups.push({
      id: `pop_sup_sp_${uidSuffix}`,
      unitId: actor.id,
      text: `+${result.gains.sp} SP`,
      tone: 'buff',
    });
  }
  if (resetSkillIds.length > 0) {
    popups.push({
      id: `pop_sup_cd_${uidSuffix}`,
      unitId: actor.id,
      text: `CD -${resetSkillIds.length}`,
      tone: 'buff',
    });
  }
  if (cleansedCount > 0) {
    popups.push({
      id: `pop_sup_cln_${uidSuffix}`,
      unitId: actor.id,
      text: `CLEANSE x${cleansedCount}`,
      tone: 'heal',
    });
  }
  if (dodgePts > 0) {
    popups.push({
      id: `pop_sup_eva_${uidSuffix}`,
      unitId: actor.id,
      text: `+${dodgePts} EVA`,
      tone: 'buff',
    });
  }
  if (speedPct > 0) {
    popups.push({
      id: `pop_sup_spd_${uidSuffix}`,
      unitId: actor.id,
      text: `+${speedPct}% SPD`,
      tone: 'buff',
    });
  }
  if (attackPct > 0) {
    popups.push({
      id: `pop_sup_atk_${uidSuffix}`,
      unitId: actor.id,
      text: `+${attackPct}% ATK`,
      tone: 'buff',
    });
  }
  if (defensePct > 0) {
    popups.push({
      id: `pop_sup_def_${uidSuffix}`,
      unitId: actor.id,
      text: `+${defensePct}% DEF`,
      tone: 'buff',
    });
  }
  if (critPts > 0) {
    popups.push({
      id: `pop_sup_crit_${uidSuffix}`,
      unitId: actor.id,
      text: `+${critPts} CRIT`,
      tone: 'buff',
    });
  }
  for (const revId of revealedIds) {
    popups.push({
      id: `pop_sup_rev_${revId}_${uidSuffix}`,
      unitId: revId,
      text: 'REVEALED!',
      tone: 'status',
    });
  }

  const sideUnits = units.filter((u) => u.side === actor.side);
  const slotIdx = Math.max(
    0,
    sideUnits.findIndex((u) => u.id === actor.id)
  );
  const fxTone: CombatFxTone = isScan
    ? 'sp'
    : result.gains.hp > 0 || template.family === 'hp_kit' || cleansedCount > 0
    ? 'heal'
    : result.gains.shield > 0 || template.family === 'shield_kit'
    ? 'shield'
    : 'sp';
  const fxAccentHex = fxTone === 'heal' ? '#10B981' : '#38BDF8';
  const fxEvent: CombatFxEvent = {
    id: `fx_sup_${uidSuffix}`,
    kind: 'heal',
    tone: fxTone,
    fromSide: actor.side,
    fromSlotIndex: slotIdx,
    fromUnitId: actor.id,
    toSide: actor.side,
    toSlotIndices: [slotIdx],
    toUnitIds: [actor.id],
    accentHex: fxAccentHex,
  };

  const actorLogName = displayUnitName(actor, 'ally');
  const logEntry: CombatLogEntry = {
    id: `log_sup_${uidSuffix}`,
    round,
    actorName: actorLogName,
    actorSide: actor.side,
    actorIsPlayer: actor.isPlayer,
    actorIsBoss: Boolean(actor.isBoss),
    tag:
      isScan || isTacticalNonPool
        ? 'STATUS'
        : fxTone === 'shield'
        ? 'SHIELD'
        : 'HEAL',
    templateKey: isScan
      ? revealedNames.length > 0
        ? 'log.supplyScanReveal'
        : 'log.supplyScanNone'
      : 'log.useSupply',
    params: isScan
      ? {
          actor: actorLogName,
          templateId: template.id,
          revealed: revealedNames.length,
          ...(revealedNames.length > 0
            ? { revealedNames: revealedNames.join(', ') }
            : {}),
        }
      : {
          actor: actorLogName,
          templateId: template.id,
          hp: result.gains.hp,
          shield: result.gains.shield,
          sp: result.gains.sp,
          ...(resetSkillIds.length > 0
            ? { resetSkillIds: resetSkillIds.join(',') }
            : {}),
          ...(cleansedCount > 0 ? { cleansed: cleansedCount } : {}),
          ...(dodgePts > 0 ? { dodge: dodgePts, dodgeRounds } : {}),
          ...(speedPct > 0 ? { speedPct, speedRounds } : {}),
          ...(attackPct > 0 ? { attackPct, attackRounds } : {}),
          ...(defensePct > 0 ? { defensePct, defenseRounds } : {}),
          ...(critPts > 0 ? { critPts, critRounds } : {}),
        },
  };

  return {
    cue,
    popups,
    fxEvent,
    logEntry,
  };
}

export interface BattleSupplyRow {
  slotIndex: number;
  templateId: string | null;
  iconId: string | null;
  name: string;
  nameKey: string | null;
  effectSummary: string;
  effects: SupplyEffect[];
  stock: number;
  usedCount: number;
  limit: number;
  ok: boolean;
  reason: SupplyUseFailureReason | null;
  reasonKey: string | null;
  params?: Record<string, number>;
}

export interface BattleSupplyRowsSummary {
  rows: BattleSupplyRow[];
  hasLoadout: boolean;
  usedThisTurn: number;
  usesPerTurn: number;
  usableCount: number;
  isPlayerTurn: boolean;
}

function formatRawEffects(effects: readonly SupplyEffect[]): string {
  return effects
    .map((eff) => {
      if (eff.kind === 'heal_hp_pct') return `HP +${eff.value}%`;
      if (eff.kind === 'heal_hp') return `HP +${eff.value}`;
      if (eff.kind === 'restore_shield_pct') return `SHD +${eff.value}%`;
      if (eff.kind === 'restore_shield') return `SHD +${eff.value}`;
      if (eff.kind === 'restore_sp_pct') return `SP +${eff.value}%`;
      if (eff.kind === 'reveal_stealth_front') return `Scan x${eff.value}`;
      if (eff.kind === 'reset_cooldowns') return `Reset CD x${eff.value}`;
      if (eff.kind === 'cleanse_debuffs') return `Cleanse x${eff.value}`;
      if (eff.kind === 'grant_dodge') {
        return `EVA +${eff.value} (${eff.durationRounds ?? 1}t)`;
      }
      if (eff.kind === 'grant_speed_pct') {
        return `SPD +${eff.value}% (${eff.durationRounds ?? 3}t)`;
      }
      if (eff.kind === 'grant_attack_pct') {
        return `ATK +${eff.value}% (${eff.durationRounds ?? 3}t)`;
      }
      if (eff.kind === 'grant_defense_pct') {
        return `DEF +${eff.value}% (${eff.durationRounds ?? 3}t)`;
      }
      if (eff.kind === 'grant_crit_pct') {
        return `CRIT +${eff.value} (${eff.durationRounds ?? 3}t)`;
      }
      return `SP +${eff.value}`;
    })
    .join(', ');
}

export function getSupplyStockCount(
  consumables: readonly ConsumableItem[] | undefined,
  templateId: string
): number {
  let total = 0;
  for (const c of consumables ?? []) {
    if (c.kind === 'battle_supply' && c.templateId === templateId && c.quantity > 0) {
      total += Math.floor(c.quantity);
    }
  }
  return total;
}

export function getBattleSupplyRows(
  battle: Pick<
    BattleState,
    | 'kind'
    | 'deployedGearId'
    | 'units'
    | 'turnOrder'
    | 'activeTurnIndex'
    | 'supplyByUnit'
    | 'summary'
    | 'isResolving'
  > | null | undefined,
  pilot: Pick<PilotAccount, 'gears' | 'consumables'> | null | undefined,
  cfg?: Pick<
    AdminConfig,
    'supplyLoadoutSlots' | 'supplyUsesPerTurn' | 'supplyEconomy'
  > | null
): BattleSupplyRowsSummary {
  const maxSlots = sanitizeSupplyLoadoutSlots(cfg?.supplyLoadoutSlots);
  const usesPerTurn = sanitizeSupplyUsesPerTurn(cfg?.supplyUsesPerTurn);
  const maxUsesPerBattle = sanitizeSupplyEconomyConfig(
    cfg?.supplyEconomy
  ).maxUsesPerBattle;
  if (!battle || !pilot) {
    return {
      rows: [],
      hasLoadout: false,
      usedThisTurn: 0,
      usesPerTurn,
      usableCount: 0,
      isPlayerTurn: false,
    };
  }

  const deployedGear = pilot.gears?.[battle.deployedGearId];
  const loadoutIds = sanitizeSupplyLoadout(deployedGear?.supplyLoadout, maxSlots);
  const hasLoadout = loadoutIds.length > 0;

  const playerUnit = battle.units.find((u) => u.isPlayer) ?? null;
  const activeUnitId = battle.turnOrder[battle.activeTurnIndex];
  const isPlayerCharging = Boolean(
    playerUnit?.statuses.some(
      (s) => s.type === 'charging' && s.turnsRemaining > 0
    )
  );
  const isPlayerTurn = Boolean(
    !battle.summary &&
      !battle.isResolving &&
      playerUnit &&
      playerUnit.alive &&
      activeUnitId === playerUnit.id &&
      !isPlayerCharging
  );

  const supplyState = playerUnit
    ? battle.supplyByUnit?.[playerUnit.id]
    : undefined;
  const usedThisTurn = Math.max(0, supplyState?.usedThisTurn ?? 0);

  let usableCount = 0;
  const rows: BattleSupplyRow[] = [];

  for (let slotIndex = 0; slotIndex < maxSlots; slotIndex++) {
    const tplId = loadoutIds[slotIndex] ?? null;
    const tpl = tplId ? getSupplyTemplateById(tplId) : undefined;
    if (!tpl) {
      rows.push({
        slotIndex,
        templateId: null,
        iconId: null,
        name: '',
        nameKey: null,
        effectSummary: '',
        effects: [],
        stock: 0,
        usedCount: 0,
        limit: 0,
        ok: false,
        reason: null,
        reasonKey: null,
      });
      continue;
    }

    const stock = getSupplyStockCount(pilot.consumables, tpl.id);
    const usedCount = Math.max(
      0,
      supplyState?.usedCountsByTemplate?.[tpl.id] ?? 0
    );
    const rawLimit = playerUnit
      ? getEffectiveSupplyBattleLimit(battle.kind, playerUnit, battle.units, cfg)
      : maxUsesPerBattle;
    const effectiveLimit = resolveTemplateBattleLimit(tpl, rawLimit);
    const check: CanUseSupplyResult = playerUnit
      ? canUseSupply({
          template: tpl,
          stock,
          unit: playerUnit,
          supplyState,
          isOwnTurn: isPlayerTurn,
          cfg,
          kind: battle.kind,
          units: battle.units,
        })
      : {
          ok: false,
          reason: 'not_your_turn',
          reasonKey: 'supply.reason.not_your_turn',
        };

    if (check.ok) {
      usableCount += 1;
    }

    rows.push({
      slotIndex,
      templateId: tpl.id,
      iconId: tpl.iconId,
      name: tpl.id,
      nameKey: `supply.${tpl.id}.name`,
      effectSummary: formatRawEffects(tpl.effects),
      effects: tpl.effects,
      stock,
      usedCount,
      limit: effectiveLimit,
      ok: check.ok,
      reason: check.reason,
      reasonKey: check.reasonKey,
      ...(check.params ? { params: check.params } : {}),
    });
  }

  return {
    rows,
    hasLoadout,
    usedThisTurn,
    usesPerTurn,
    usableCount,
    isPlayerTurn,
  };
}
