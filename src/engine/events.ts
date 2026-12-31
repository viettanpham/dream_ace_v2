import { getCachedConfig, setCachedConfig } from './configCache';
import {
  cloneDefaultEventCaps,
  cloneDefaultEvents,
  cloneDefaultEventScales,
  cloneDefaultEventSystemConfig,
  DEFAULT_EVENT_CAP_MAX_PCT,
  DEFAULT_EVENT_CAP_MIN_PCT,
  DEFAULT_EVENT_TIMEZONE,
  EVENT_ICON_ID_SET,
  EVENT_MODIFIER_TARGETS,
  EVENT3_QUOC_KHANH_ID,
  SYS_EVENT_NATIONAL_SUPPORT_ID,
} from '../data/events';
import type {
  AdminConfig,
  BattleKind,
  BattleRewardBonusLine,
  BattleRewardBonusTotals,
  CombatSide,
  EventCalendarRule,
  EventCapRule,
  EventDuration,
  EventFactionScope,
  EventInstance,
  EventLayer,
  EventModifier,
  EventModifierSide,
  EventModifierTarget,
  EventScaleDef,
  EventScope,
  EventSystemConfig,
  EventTriggerKind,
  GameEvent,
  Language,
  NationPolicyEffect,
  PilotAccount,
  PilotEventStateEntry,
  WorldTimeConfig,
} from '../types/game';
import { buildStarterSupportEvent, SYS_STARTER_SUPPORT_EVENT_ID } from './starterSupport';
import { getEffectiveStarterSupportWorldLevel } from './worldLevel';
import { sanitizeWorldTimeConfig } from './migration';

const VALID_TARGETS = new Set<string>(EVENT_MODIFIER_TARGETS);
const VALID_SIDES = new Set<string>(['player', 'enemy', 'both']);
const VALID_LAYERS = new Set<string>(['world', 'nation', 'base']);
const VALID_FACTIONS = new Set<string>(['both', 'allied', 'hostile']);
const VALID_TRIGGERS = new Set<string>([
  'calendar',
  'auto',
  'random',
  'paid',
  'card',
  'council',
]);
const FORBIDDEN_NATION_BASE_MOD_TARGETS = new Set<string>([
  'damage',
  'def',
  'hp',
  'shield',
  'spRegen',
  'critRate',
]);
const FORBIDDEN_NATION_BASE_EFFECT_KEYS = new Set<string>([
  'atkPctAssault',
  'defPctOwnBases',
  'defPct',
  'shieldPctBoth',
]);
const WEEK_MINUTES = 7 * 1440;

export type EventQuerySide = 'player' | 'enemy';

export interface EventEvalContext {
  events?: readonly GameEvent[] | null;
  eventCaps?: Partial<Record<EventModifierTarget, EventCapRule>> | null;
  eventTimezone?: string | null;
  eventState?: Record<string, PilotEventStateEntry> | null;
  pilot?:
    | (Pick<PilotAccount, 'eventState'> &
        Partial<
          Pick<
            PilotAccount,
            'baseStates' | 'worldClock' | 'gears' | 'activeGearId' | 'eventInstances'
          >
        >)
    | null;
  adminConfig?:
    | (Pick<AdminConfig, 'events' | 'eventCaps' | 'eventTimezone'> &
        Partial<
          Pick<
            AdminConfig,
            'threat' | 'worldTime' | 'starterSupport' | 'eventScales' | 'eventSystem'
          >
        >)
    | null;
  battleKind?: BattleKind;
  sectorId?: string | null;
  regionId?: string | null;
  faction?: 'allied' | 'hostile';
  nowMs?: number;
  worldDay?: number;
  won?: boolean;
}

export interface EventModifierContribution {
  eventId: string;
  nameVi: string;
  nameEn: string;
  iconId: string;
  percent: number;
}

export interface ActiveModifierResult {
  target: EventModifierTarget;
  side: EventQuerySide;
  rawPct: number;
  percent: number;
  multiplier: number;
  capped: boolean;
  capMinPct: number;
  capMaxPct: number;
  contributions: EventModifierContribution[];
}

export interface BattleUnitEventModifiers {
  damagePct: number;
  defPct: number;
  hpPct: number;
  shieldPct: number;
  spRegenPct: number;
  critRatePct: number;
  evaPct?: number;
  speedPct?: number;
  shieldRegenPct?: number;
  spStartPct?: number;
  healPct?: number;
  damageVsPiratePct?: number;
  critAddPct?: number;
  accDeltaPct?: number;
  dmgVsStealthFastPct?: number;
  startHpPct?: number;
  stealthEvaPct?: number;
}

export const ZERO_BATTLE_UNIT_EVENT_MODIFIERS: BattleUnitEventModifiers = {
  damagePct: 0,
  defPct: 0,
  hpPct: 0,
  shieldPct: 0,
  spRegenPct: 0,
  critRatePct: 0,
};

export function toEventQuerySide(side: CombatSide | EventQuerySide): EventQuerySide {
  return side === 'enemy' ? 'enemy' : 'player';
}

export function sanitizeEventTimezone(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return DEFAULT_EVENT_TIMEZONE;
  }
  const tz = raw.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(0);
    return tz;
  } catch {
    return DEFAULT_EVENT_TIMEZONE;
  }
}

export function sanitizeEventCaps(
  raw: unknown
): Record<EventModifierTarget, EventCapRule> {
  const out = cloneDefaultEventCaps();
  if (!raw || typeof raw !== 'object') {
    return out;
  }
  const obj = raw as Record<string, unknown>;
  for (const target of EVENT_MODIFIER_TARGETS) {
    const entry = obj[target];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const defRule = out[target];
    const rawMax =
      typeof rec.maxPct === 'number' && Number.isFinite(rec.maxPct)
        ? Math.max(
            0,
            Math.min(DEFAULT_EVENT_CAP_MAX_PCT, rec.maxPct)
          )
        : defRule.maxPct;
    const rawMin =
      typeof rec.minPct === 'number' && Number.isFinite(rec.minPct)
        ? Math.max(DEFAULT_EVENT_CAP_MIN_PCT, Math.min(0, rec.minPct))
        : defRule.minPct;
    out[target] = {
      minPct: Math.min(rawMin, rawMax),
      maxPct: Math.max(rawMin, rawMax),
    };
  }
  return out;
}

function sanitizeEventScope(raw: unknown): EventScope {
  if (raw === 'global' || !raw || typeof raw !== 'object') {
    return 'global';
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.base === 'string' && rec.base.trim()) {
    return { base: rec.base.trim() };
  }
  if (typeof rec.region === 'string' && rec.region.trim()) {
    return { region: rec.region.trim() };
  }
  return 'global';
}

export function parseWeeklyStartMinutes(start: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(start ?? '').trim());
  if (!match) return 0;
  const h = Math.max(0, Math.min(23, Number(match[1])));
  const m = Math.max(0, Math.min(59, Number(match[2])));
  return h * 60 + m;
}

function normalizeWeeklyStartString(raw: unknown): string {
  const mins = parseWeeklyStartMinutes(typeof raw === 'string' ? raw : '00:00');
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function sanitizeEventDuration(raw: unknown): EventDuration {
  if (!raw || typeof raw !== 'object') {
    return { kind: 'untilOff' };
  }
  const rec = raw as Record<string, unknown>;
  if (rec.kind === 'combats') {
    const n =
      typeof rec.n === 'number' && Number.isFinite(rec.n)
        ? Math.max(1, Math.min(10000, Math.floor(rec.n)))
        : 1;
    const deadlineAt =
      typeof rec.deadlineAt === 'number' &&
      Number.isFinite(rec.deadlineAt) &&
      rec.deadlineAt > 0
        ? Math.floor(rec.deadlineAt)
        : undefined;
    return deadlineAt !== undefined
      ? { kind: 'combats', n, deadlineAt }
      : { kind: 'combats', n };
  }
  if (rec.kind === 'window') {
    const startAt =
      typeof rec.startAt === 'number' && Number.isFinite(rec.startAt)
        ? Math.floor(rec.startAt)
        : 0;
    const endAt =
      typeof rec.endAt === 'number' && Number.isFinite(rec.endAt)
        ? Math.floor(rec.endAt)
        : startAt;
    return { kind: 'window', startAt, endAt };
  }
  if (rec.kind === 'weekly') {
    const rawDays = Array.isArray(rec.days) ? rec.days : [];
    const days = Array.from(
      new Set(
        rawDays
          .filter((d): d is number => typeof d === 'number' && Number.isFinite(d))
          .map((d) => Math.floor(d))
          .filter((d) => d >= 0 && d <= 6)
      )
    ).sort((a, b) => a - b);
    const lengthMin =
      typeof rec.lengthMin === 'number' && Number.isFinite(rec.lengthMin)
        ? Math.max(1, Math.min(WEEK_MINUTES, Math.floor(rec.lengthMin)))
        : 60;
    return {
      kind: 'weekly',
      days,
      start: normalizeWeeklyStartString(rec.start),
      lengthMin,
    };
  }
  if (rec.kind === 'worldMonths') {
    const cleanNonNeg = (v: unknown): number => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
      const clamped = Math.max(0, Math.min(999_999_999, v));
      return Object.is(clamped, -0) ? 0 : clamped;
    };
    return {
      kind: 'worldMonths',
      activeMonths: cleanNonNeg(rec.activeMonths),
      cooldownMonths: cleanNonNeg(rec.cooldownMonths),
      offsetMonths: cleanNonNeg(rec.offsetMonths),
      repeat: typeof rec.repeat === 'boolean' ? rec.repeat : true,
    };
  }
  return { kind: 'untilOff' };
}

function sanitizeEventModifier(raw: unknown): EventModifier | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.target !== 'string' || !VALID_TARGETS.has(rec.target)) {
    return null;
  }
  if (typeof rec.percent !== 'number' || !Number.isFinite(rec.percent)) {
    return null;
  }
  const target = rec.target as EventModifierTarget;
  const isEnemyStrengthTarget =
    target === 'enemyCount' || target === 'enemyGear';
  const isMerchantTarget =
    target === 'merchantUpgradePct' || target === 'merchantExtraItems';
  const side: EventModifierSide = isEnemyStrengthTarget
    ? 'enemy'
    : isMerchantTarget
      ? 'player'
      : typeof rec.side === 'string' && VALID_SIDES.has(rec.side)
        ? (rec.side as EventModifierSide)
        : 'player';
  const rawPct =
    isEnemyStrengthTarget || target === 'merchantExtraItems'
      ? Math.round(rec.percent)
      : rec.percent;
  const finitePct = Number.isFinite(rawPct) ? rawPct : 0;
  return {
    target,
    percent: Object.is(finitePct, -0) ? 0 : finitePct,
    side,
  };
}

export function getEventLayer(ev: Pick<GameEvent, 'id' | 'layer'>): EventLayer {
  if (ev.layer && VALID_LAYERS.has(ev.layer)) return ev.layer;
  if (
    ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID ||
    ev.id === SYS_STARTER_SUPPORT_EVENT_ID
  ) {
    return 'nation';
  }
  return 'world';
}

export function getEventFaction(
  ev: Pick<GameEvent, 'faction'>
): EventFactionScope {
  if (ev.faction && VALID_FACTIONS.has(ev.faction)) return ev.faction;
  return 'both';
}

export function getEventTrigger(
  ev: Pick<GameEvent, 'trigger'>
): EventTriggerKind {
  if (ev.trigger && VALID_TRIGGERS.has(ev.trigger)) return ev.trigger;
  return 'calendar';
}

export function sanitizeEventScales(raw: unknown): EventScaleDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneDefaultEventScales();
  }
  const seen = new Set<string>();
  const out: EventScaleDef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const nameVi =
      typeof rec.nameVi === 'string' && rec.nameVi.trim()
        ? rec.nameVi.trim()
        : id;
    const nameEn =
      typeof rec.nameEn === 'string' && rec.nameEn.trim()
        ? rec.nameEn.trim()
        : nameVi;
    const effectMult =
      typeof rec.effectMult === 'number' && Number.isFinite(rec.effectMult)
        ? Math.max(0, rec.effectMult)
        : 1;
    const feeMult =
      typeof rec.feeMult === 'number' && Number.isFinite(rec.feeMult)
        ? Math.max(0, rec.feeMult)
        : 1;
    out.push({ id, nameVi, nameEn, effectMult, feeMult });
  }
  return out.length > 0 ? out : cloneDefaultEventScales();
}

const eventSystemConfigCache = new WeakMap<object, EventSystemConfig>();

export function sanitizeEventSystemConfig(raw: unknown): EventSystemConfig {
  const cached = getCachedConfig(eventSystemConfigCache, raw);
  if (cached) return cached;
  const def = cloneDefaultEventSystemConfig();
  if (!raw || typeof raw !== 'object') return def;
  const rec = raw as Record<string, unknown>;
  const num = (v: unknown, fb: number, min = 0): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fb;
    return Math.max(min, v);
  };
  const int = (v: unknown, fb: number, min = 0): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fb;
    return Math.max(min, Math.floor(v));
  };
  return setCachedConfig(eventSystemConfigCache, raw, {
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : def.enabled,
    councilIntervalMonths: int(rec.councilIntervalMonths, def.councilIntervalMonths, 1),
    councilScandalEndFundPct: num(rec.councilScandalEndFundPct, def.councilScandalEndFundPct, 0),
    aiMaxScaleFundPct: num(rec.aiMaxScaleFundPct, def.aiMaxScaleFundPct, 0),
    frontlineLossThreshold: int(rec.frontlineLossThreshold, def.frontlineLossThreshold, 1),
    baseEventChancePct: num(rec.baseEventChancePct, def.baseEventChancePct, 0),
    baseEventCardDeadlineDays: int(rec.baseEventCardDeadlineDays, def.baseEventCardDeadlineDays, 1),
    baseAutoFundMonthsUpkeep: num(rec.baseAutoFundMonthsUpkeep, def.baseAutoFundMonthsUpkeep, 0),
    festivalPeoplePerCr: num(rec.festivalPeoplePerCr, def.festivalPeoplePerCr, 1),
    medicinePeoplePerCr: num(rec.medicinePeoplePerCr, def.medicinePeoplePerCr, 1),
    spyExchangeCr: int(rec.spyExchangeCr, def.spyExchangeCr, 0),
    spyInterrogateIntelLevel: int(rec.spyInterrogateIntelLevel, def.spyInterrogateIntelLevel, 1),
    spyInterrogateDays: int(rec.spyInterrogateDays, def.spyInterrogateDays, 1),
    securityMonthBaseFee: int(rec.securityMonthBaseFee, def.securityMonthBaseFee, 0),
    securityMonthStationedFee: int(rec.securityMonthStationedFee, def.securityMonthStationedFee, 0),
    securityMonthEliteFee: int(rec.securityMonthEliteFee, def.securityMonthEliteFee, 0),
    securityMonthExtendDays: int(rec.securityMonthExtendDays, def.securityMonthExtendDays, 0),
    shoppingMonthFundMinNormal: int(rec.shoppingMonthFundMinNormal, def.shoppingMonthFundMinNormal, 0),
    shoppingMonthFundMinBig: int(rec.shoppingMonthFundMinBig, def.shoppingMonthFundMinBig, 0),
    shoppingMonthFundMinHuge: int(rec.shoppingMonthFundMinHuge, def.shoppingMonthFundMinHuge, 0),
    quocKhanhMonth: Math.max(1, Math.min(12, int(rec.quocKhanhMonth, def.quocKhanhMonth, 1))),
  });
}

export function resolveEventScale(
  scaleId: string | undefined,
  scales?: readonly EventScaleDef[] | null
): EventScaleDef {
  const list =
    Array.isArray(scales) && scales.length > 0
      ? scales
      : cloneDefaultEventScales();
  if (scaleId) {
    const found = list.find((s) => s.id === scaleId);
    if (found) return found;
  }
  return list.find((s) => s.id === 'normal') ?? list[0];
}

/**
 * AI picks the largest scale whose fee <= maxPct% of the paying fund, else normal.
 */
export function pickAiEventScale(
  baseFeeCr: number,
  payingFundCr: number,
  scales?: readonly EventScaleDef[] | null,
  maxPct = 10
): EventScaleDef {
  const list =
    Array.isArray(scales) && scales.length > 0
      ? scales
      : cloneDefaultEventScales();
  const safeBase = Math.max(0, Number.isFinite(baseFeeCr) ? baseFeeCr : 0);
  const safeFund = Math.max(0, Number.isFinite(payingFundCr) ? payingFundCr : 0);
  const budget = (safeFund * Math.max(0, maxPct)) / 100;
  const sortedDesc = [...list].sort((a, b) => b.feeMult - a.feeMult);
  for (const sc of sortedDesc) {
    if (safeBase * sc.feeMult <= budget) {
      return sc;
    }
  }
  return list.find((s) => s.id === 'normal') ?? list[0];
}

/**
 * Scales baseEffects by scale.effectMult.
 * Duration and stationedExtendDays (+30) never scale; patrolFreqMult scales 1 + (v - 1) * mult (x2 -> x3 -> x4).
 */
export function scaleEventEffects(
  baseEffects: readonly NationPolicyEffect[] | undefined,
  scale?: EventScaleDef | null
): NationPolicyEffect[] {
  if (!Array.isArray(baseEffects) || baseEffects.length === 0) return [];
  const mult = scale && Number.isFinite(scale.effectMult) ? scale.effectMult : 1;
  return baseEffects.map((eff) => {
    if (eff.key === 'stationedExtendDays') {
      return { key: eff.key, value: eff.value };
    }
    if (eff.key === 'patrolFreqMult') {
      const scaled = 1 + (eff.value - 1) * mult;
      return { key: eff.key, value: Math.round(scaled * 1000) / 1000 };
    }
    const scaled = eff.value * mult;
    return { key: eff.key, value: Math.round(scaled * 1000) / 1000 };
  });
}

function sanitizeBaseEffectsList(
  raw: unknown,
  layer: EventLayer
): NationPolicyEffect[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: NationPolicyEffect[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const key = typeof rec.key === 'string' ? rec.key.trim() : '';
    const value =
      typeof rec.value === 'number' && Number.isFinite(rec.value)
        ? rec.value
        : null;
    if (!key || value === null) continue;
    if (
      (layer === 'nation' || layer === 'base') &&
      FORBIDDEN_NATION_BASE_EFFECT_KEYS.has(key)
    ) {
      continue;
    }
    out.push({ key, value: Object.is(value, -0) ? 0 : value });
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeCalendarRule(raw: unknown): EventCalendarRule | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const month =
    typeof rec.month === 'number' && Number.isFinite(rec.month)
      ? Math.max(1, Math.min(12, Math.floor(rec.month)))
      : null;
  if (month === null) return undefined;
  const fromDay =
    typeof rec.fromDay === 'number' && Number.isFinite(rec.fromDay)
      ? Math.max(1, Math.floor(rec.fromDay))
      : undefined;
  const toDay =
    typeof rec.toDay === 'number' && Number.isFinite(rec.toDay)
      ? Math.max(1, Math.floor(rec.toDay))
      : undefined;
  return {
    month,
    ...(fromDay !== undefined ? { fromDay } : {}),
    ...(toDay !== undefined ? { toDay } : {}),
  };
}

export function sanitizeGameEvent(raw: unknown): GameEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  if (!id) return null;
  const nameVi =
    typeof rec.nameVi === 'string' && rec.nameVi.trim() ? rec.nameVi.trim() : id;
  const nameEn =
    typeof rec.nameEn === 'string' && rec.nameEn.trim()
      ? rec.nameEn.trim()
      : nameVi;
  const descriptionVi =
    typeof rec.descriptionVi === 'string' ? rec.descriptionVi : '';
  const descriptionEn =
    typeof rec.descriptionEn === 'string' ? rec.descriptionEn : undefined;
  const iconId =
    typeof rec.iconId === 'string' && EVENT_ICON_ID_SET.has(rec.iconId)
      ? rec.iconId
      : 'EV10';
  const layer: EventLayer =
    typeof rec.layer === 'string' && VALID_LAYERS.has(rec.layer)
      ? (rec.layer as EventLayer)
      : id === SYS_EVENT_NATIONAL_SUPPORT_ID || id === SYS_STARTER_SUPPORT_EVENT_ID
        ? 'nation'
        : 'world';
  const faction: EventFactionScope =
    typeof rec.faction === 'string' && VALID_FACTIONS.has(rec.faction)
      ? (rec.faction as EventFactionScope)
      : 'both';
  const trigger: EventTriggerKind | undefined =
    typeof rec.trigger === 'string' && VALID_TRIGGERS.has(rec.trigger)
      ? (rec.trigger as EventTriggerKind)
      : undefined;
  const rawModifiers = Array.isArray(rec.modifiers)
    ? rec.modifiers
        .map(sanitizeEventModifier)
        .filter((m): m is EventModifier => m !== null)
    : [];
  const modifiers =
    layer === 'nation' || layer === 'base'
      ? rawModifiers.filter((m) => !FORBIDDEN_NATION_BASE_MOD_TARGETS.has(m.target))
      : rawModifiers;
  const baseEffects = sanitizeBaseEffectsList(rec.baseEffects, layer);
  const calendar = sanitizeCalendarRule(rec.calendar);
  const createdBy: 'sys' | 'mods' = rec.createdBy === 'sys' ? 'sys' : 'mods';
  const priority =
    typeof rec.priority === 'number' && Number.isFinite(rec.priority)
      ? Math.floor(rec.priority)
      : 0;
  const rawStartAfter =
    typeof rec.startAfterMonths === 'number' &&
    Number.isFinite(rec.startAfterMonths)
      ? Math.max(0, Math.min(999_999_999, rec.startAfterMonths))
      : 0;
  const startAfterMonths = Object.is(rawStartAfter, -0) ? 0 : rawStartAfter;
  const optNonNegNum = (v: unknown): number | undefined => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
    const c = Math.max(0, v);
    return Object.is(c, -0) ? 0 : c;
  };
  const optNonNegInt = (v: unknown): number | undefined => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
    return Math.max(0, Math.floor(v));
  };
  const durationMonths = optNonNegNum(rec.durationMonths);
  const durationDays = optNonNegInt(rec.durationDays);
  const chancePerMonth = optNonNegNum(rec.chancePerMonth);
  const chancePerYear = optNonNegNum(rec.chancePerYear);
  const feeCr = optNonNegInt(rec.feeCr);
  const cooldownMonths = optNonNegNum(rec.cooldownMonths);
  const repeatPenaltyDays = optNonNegInt(rec.repeatPenaltyDays);
  const weight = optNonNegNum(rec.weight);
  const polarity: 'good' | 'bad' | 'neutral' | undefined =
    rec.polarity === 'good' || rec.polarity === 'bad' || rec.polarity === 'neutral'
      ? rec.polarity
      : undefined;
  const radiusHops = optNonNegInt(rec.radiusHops);
  const frontOnly = rec.frontOnly === true ? true : undefined;
  const needsBuildingId =
    typeof rec.needsBuildingId === 'string' && rec.needsBuildingId.trim()
      ? rec.needsBuildingId.trim()
      : undefined;
  const peoplePerCr = optNonNegNum(rec.peoplePerCr);

  const anchorWorldDay = optNonNegNum(rec.anchorWorldDay);

  return {
    id,
    nameVi,
    nameEn,
    descriptionVi,
    ...(descriptionEn !== undefined ? { descriptionEn } : {}),
    iconId,
    enabled:
      typeof rec.enabled === 'boolean'
        ? rec.enabled
        : createdBy === 'sys',
    modifiers,
    scope: sanitizeEventScope(rec.scope),
    duration: sanitizeEventDuration(rec.duration),
    createdBy,
    priority,
    winOnly: rec.winOnly === true,
    startAfterMonths,
    ...(anchorWorldDay !== undefined ? { anchorWorldDay } : {}),
    layer,
    faction,
    ...(trigger !== undefined ? { trigger } : {}),
    ...(baseEffects !== undefined ? { baseEffects } : {}),
    ...(calendar !== undefined ? { calendar } : {}),
    ...(durationMonths !== undefined ? { durationMonths } : {}),
    ...(durationDays !== undefined ? { durationDays } : {}),
    ...(chancePerMonth !== undefined ? { chancePerMonth } : {}),
    ...(chancePerYear !== undefined ? { chancePerYear } : {}),
    ...(feeCr !== undefined ? { feeCr } : {}),
    ...(cooldownMonths !== undefined ? { cooldownMonths } : {}),
    ...(repeatPenaltyDays !== undefined ? { repeatPenaltyDays } : {}),
    ...(weight !== undefined ? { weight } : {}),
    ...(polarity !== undefined ? { polarity } : {}),
    ...(radiusHops !== undefined ? { radiusHops } : {}),
    ...(frontOnly !== undefined ? { frontOnly } : {}),
    ...(needsBuildingId !== undefined ? { needsBuildingId } : {}),
    ...(peoplePerCr !== undefined ? { peoplePerCr } : {}),
  };
}

export function sanitizeGameEvents(raw: unknown): GameEvent[] {
  if (!Array.isArray(raw)) {
    return cloneDefaultEvents();
  }
  const seen = new Set<string>();
  const out: GameEvent[] = [];
  for (const item of raw) {
    const clean = sanitizeGameEvent(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
  }
  return out;
}

export function sanitizeEventInstances(
  raw: unknown
): EventInstance[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: EventInstance[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const rowId = typeof rec.rowId === 'string' ? rec.rowId.trim() : '';
    const layer =
      typeof rec.layer === 'string' && VALID_LAYERS.has(rec.layer)
        ? (rec.layer as EventLayer)
        : null;
    const faction =
      typeof rec.faction === 'string' && VALID_FACTIONS.has(rec.faction)
        ? (rec.faction as EventFactionScope)
        : 'both';
    if (!id || !rowId || !layer || seen.has(id)) continue;
    if (
      typeof rec.startDay !== 'number' ||
      !Number.isFinite(rec.startDay) ||
      typeof rec.endDay !== 'number' ||
      !Number.isFinite(rec.endDay)
    ) {
      continue;
    }
    seen.add(id);
    const startDay = Math.max(0, Math.floor(rec.startDay));
    const endDay = Math.max(startDay, Math.floor(rec.endDay));
    const sectorId =
      typeof rec.sectorId === 'string' && rec.sectorId.trim()
        ? rec.sectorId.trim()
        : undefined;
    const affectedSectorIds = Array.isArray(rec.affectedSectorIds)
      ? Array.from(
          new Set(
            rec.affectedSectorIds
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .map((s) => s.trim())
          )
        )
      : undefined;
    const scale =
      typeof rec.scale === 'string' && rec.scale.trim()
        ? rec.scale.trim()
        : undefined;
    const choice =
      typeof rec.choice === 'string' && rec.choice.trim()
        ? rec.choice.trim()
        : undefined;
    const targetBuildingId =
      typeof rec.targetBuildingId === 'string' && rec.targetBuildingId.trim()
        ? rec.targetBuildingId.trim()
        : undefined;
    const extendedFleetIds = Array.isArray(rec.extendedFleetIds)
      ? rec.extendedFleetIds
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim())
      : undefined;
    let meta: Record<string, number | string | boolean> | undefined;
    if (rec.meta && typeof rec.meta === 'object' && !Array.isArray(rec.meta)) {
      const m: Record<string, number | string | boolean> = {};
      for (const [k, v] of Object.entries(rec.meta as Record<string, unknown>)) {
        if (
          typeof v === 'string' ||
          typeof v === 'boolean' ||
          (typeof v === 'number' && Number.isFinite(v))
        ) {
          m[k] = v;
        }
      }
      if (Object.keys(m).length > 0) meta = m;
    }
    out.push({
      id,
      rowId,
      layer,
      faction,
      ...(sectorId !== undefined ? { sectorId } : {}),
      ...(affectedSectorIds && affectedSectorIds.length > 0
        ? { affectedSectorIds }
        : {}),
      startDay,
      endDay,
      ...(scale !== undefined ? { scale } : {}),
      ...(choice !== undefined ? { choice } : {}),
      ...(targetBuildingId !== undefined ? { targetBuildingId } : {}),
      ...(extendedFleetIds && extendedFleetIds.length > 0
        ? { extendedFleetIds }
        : {}),
      ...(meta !== undefined ? { meta } : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

export function sanitizeEventCooldowns(
  raw: unknown
): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k.trim() || typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[k.trim()] = Math.max(0, Math.floor(v));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeEventMonthlyLosses(
  raw: unknown
): { month: number; allied: number; hostile: number } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.month !== 'number' || !Number.isFinite(rec.month)) {
    return undefined;
  }
  return {
    month: Math.max(0, Math.floor(rec.month)),
    allied:
      typeof rec.allied === 'number' && Number.isFinite(rec.allied)
        ? Math.max(0, Math.floor(rec.allied))
        : 0,
    hostile:
      typeof rec.hostile === 'number' && Number.isFinite(rec.hostile)
        ? Math.max(0, Math.floor(rec.hostile))
        : 0,
  };
}

export function sanitizePilotEventState(
  raw: unknown
): Record<string, PilotEventStateEntry> {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const out: Record<string, PilotEventStateEntry> = {};
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!id.trim() || !entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const clean: PilotEventStateEntry = {};
    if (
      typeof rec.remainingCombats === 'number' &&
      Number.isFinite(rec.remainingCombats)
    ) {
      clean.remainingCombats = Math.max(0, Math.floor(rec.remainingCombats));
    }
    if (typeof rec.skipped === 'boolean') {
      clean.skipped = rec.skipped;
    }
    if (clean.remainingCombats !== undefined || clean.skipped !== undefined) {
      out[id] = clean;
    }
  }
  return out;
}

/**
 * Computes the [startDay, endDay) window for a calendar-rule event in the year containing `worldDay`.
 */
export function getCalendarEventWindowForYear(
  ev: Pick<GameEvent, 'id' | 'calendar' | 'durationMonths' | 'durationDays'>,
  yearIndex: number,
  daysPerMonth: number,
  eventSysCfg?: Partial<EventSystemConfig> | null
): { startDay: number; endDay: number } | null {
  if (!ev.calendar) return null;
  const dpm =
    typeof daysPerMonth === 'number' && Number.isFinite(daysPerMonth) && daysPerMonth > 0
      ? Math.floor(daysPerMonth)
      : 30;
  const safeYear = Math.max(0, Math.floor(yearIndex));
  const rawMonth =
    ev.id === EVENT3_QUOC_KHANH_ID &&
    typeof eventSysCfg?.quocKhanhMonth === 'number' &&
    Number.isFinite(eventSysCfg.quocKhanhMonth)
      ? eventSysCfg.quocKhanhMonth
      : ev.calendar.month;
  const month = Math.max(1, Math.min(12, Math.floor(rawMonth)));
  const fromDay = Math.max(1, Math.min(dpm, Math.floor(ev.calendar.fromDay ?? 1)));
  const yearStartDay = safeYear * 12 * dpm;
  const startDay = yearStartDay + (month - 1) * dpm + (fromDay - 1);
  let endDay: number;
  if (ev.calendar.toDay !== undefined) {
    const toDay = Math.max(fromDay, Math.min(dpm, Math.floor(ev.calendar.toDay)));
    endDay = yearStartDay + (month - 1) * dpm + toDay;
  } else if (ev.durationDays !== undefined && ev.durationDays > 0) {
    endDay = startDay + Math.floor(ev.durationDays);
  } else if (ev.durationMonths !== undefined && ev.durationMonths > 0) {
    endDay = startDay + Math.max(1, Math.round(ev.durationMonths * dpm));
  } else {
    endDay = yearStartDay + month * dpm;
  }
  return { startDay, endDay };
}

export function isCalendarEventActiveOnDay(
  ev: Pick<GameEvent, 'id' | 'calendar' | 'durationMonths' | 'durationDays'>,
  worldDay: number,
  daysPerMonth: number,
  eventSysCfg?: Partial<EventSystemConfig> | null
): boolean {
  if (!ev.calendar) return false;
  const dpm =
    typeof daysPerMonth === 'number' && Number.isFinite(daysPerMonth) && daysPerMonth > 0
      ? Math.floor(daysPerMonth)
      : 30;
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay) ? Math.max(0, Math.floor(worldDay)) : 0;
  const yearIndex = Math.floor(safeDay / (12 * dpm));
  const win = getCalendarEventWindowForYear(ev, yearIndex, dpm, eventSysCfg);
  if (!win) return false;
  return safeDay >= win.startDay && safeDay < win.endDay;
}

/**
 * Formats an event's exclusive endDay as inclusive end date like "15/01 Năm 4" (vi) / "15/01 Year 4" (en).
 */
export function formatEventEndDate(
  endDay: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  lang: Language = 'vi'
): string {
  const dpm = sanitizeWorldTimeConfig(worldTimeCfg).daysPerMonth || 30;
  const inclusiveDay = Math.max(0, Math.floor(endDay) - 1);
  const monthIdx = Math.floor(inclusiveDay / dpm);
  const dayOfMonth = (inclusiveDay % dpm) + 1;
  const monthOfYear = (monthIdx % 12) + 1;
  const campaignYear = Math.floor(monthIdx / 12) + 1;
  const dd = String(dayOfMonth).padStart(2, '0');
  const mm = String(monthOfYear).padStart(2, '0');
  return lang === 'en'
    ? `${dd}/${mm} Year ${campaignYear}`
    : `${dd}/${mm} Năm ${campaignYear}`;
}

export function formatEventDescription(
  template: string,
  params?: {
    nationName?: string;
    baseName?: string;
    endDateText?: string;
  }
): string {
  if (!template) return '';
  let out = template;
  if (params?.nationName !== undefined) {
    out = out.replace(/<quốc gia>|<nation>/g, params.nationName);
  }
  if (params?.baseName !== undefined) {
    out = out.replace(/<căn cứ>|<base>/g, params.baseName);
  }
  if (params?.endDateText !== undefined) {
    out = out.replace(/<ngày kết thúc>|<end date>/g, params.endDateText);
  }
  return out;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface LocalTimeParts {
  dayOfWeek: number; // 0 (Sun) .. 6 (Sat)
  hour: number;
  minute: number;
  second: number;
  minuteOfDay: number;
}

export function getLocalTimePartsInTimezone(
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): LocalTimeParts {
  const safeTz = sanitizeEventTimezone(timeZone);
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(new Date(nowMs));
  let weekdayStr = 'Sun';
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    if (part.type === 'weekday') weekdayStr = part.value;
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }
  const dayOfWeek = WEEKDAY_MAP[weekdayStr] ?? 0;
  return {
    dayOfWeek,
    hour,
    minute,
    second,
    minuteOfDay: hour * 60 + minute + second / 60,
  };
}

export function isWithinWeeklyWindow(
  duration: Extract<EventDuration, { kind: 'weekly' }>,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): boolean {
  if (!duration.days || duration.days.length === 0 || duration.lengthMin <= 0) {
    return false;
  }
  if (duration.lengthMin >= WEEK_MINUTES) {
    return true;
  }
  const local = getLocalTimePartsInTimezone(nowMs, timeZone);
  const currentWeekMin = local.dayOfWeek * 1440 + local.minuteOfDay;
  const startMin = parseWeeklyStartMinutes(duration.start);

  for (const day of duration.days) {
    if (day < 0 || day > 6) continue;
    const startWeekMin = day * 1440 + startMin;
    const elapsed =
      ((currentWeekMin - startWeekMin) % WEEK_MINUTES + WEEK_MINUTES) %
      WEEK_MINUTES;
    if (elapsed >= 0 && elapsed < duration.lengthMin) {
      return true;
    }
  }
  return false;
}

function matchesEventScope(scope: EventScope, ctx: EventEvalContext): boolean {
  if (scope === 'global') return true;
  // Region scope is stored on the model and treated as global until the map region task.
  if ('region' in scope) return true;
  if ('base' in scope) {
    return Boolean(ctx.sectorId && ctx.sectorId === scope.base);
  }
  return true;
}

export interface WorldMonthsPhaseResult {
  active: boolean;
  daysLeft: number | null;
  daysUntilStart: number | null;
  cycleIndex: number;
}

export function getWorldMonthsPhase(
  dur: Extract<EventDuration, { kind: 'worldMonths' }>,
  worldDay: number,
  daysPerMonth: number,
  anchorWorldDay?: number
): WorldMonthsPhaseResult {
  const safeDpm =
    typeof daysPerMonth === 'number' &&
    Number.isFinite(daysPerMonth) &&
    daysPerMonth > 0
      ? daysPerMonth
      : 30;
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay) ? worldDay : 0;
  const safeAnchor =
    typeof anchorWorldDay === 'number' &&
    Number.isFinite(anchorWorldDay) &&
    anchorWorldDay >= 0
      ? anchorWorldDay
      : 0;
  const activeMonths =
    typeof dur.activeMonths === 'number' && Number.isFinite(dur.activeMonths)
      ? Math.max(0, Math.min(999_999_999, dur.activeMonths))
      : 0;
  const cooldownMonths =
    typeof dur.cooldownMonths === 'number' &&
    Number.isFinite(dur.cooldownMonths)
      ? Math.max(0, Math.min(999_999_999, dur.cooldownMonths))
      : 0;
  const offsetMonths =
    typeof dur.offsetMonths === 'number' && Number.isFinite(dur.offsetMonths)
      ? Math.max(0, Math.min(999_999_999, dur.offsetMonths))
      : 0;
  const repeat = typeof dur.repeat === 'boolean' ? dur.repeat : true;

  if (activeMonths <= 0) {
    return {
      active: false,
      daysLeft: null,
      daysUntilStart: null,
      cycleIndex: 0,
    };
  }

  const activeDays = activeMonths * safeDpm;
  const cooldownDays = cooldownMonths * safeDpm;
  const t = safeDay - safeAnchor - offsetMonths * safeDpm;

  if (t < 0) {
    return {
      active: false,
      daysLeft: null,
      daysUntilStart: -t,
      cycleIndex: 0,
    };
  }

  if (!repeat) {
    if (t < activeDays) {
      return {
        active: true,
        daysLeft: activeDays - t,
        daysUntilStart: null,
        cycleIndex: 0,
      };
    }
    return {
      active: false,
      daysLeft: null,
      daysUntilStart: null,
      cycleIndex: 0,
    };
  }

  if (cooldownDays <= 0) {
    const cycleIndex = Math.floor(t / activeDays);
    return {
      active: true,
      daysLeft: null,
      daysUntilStart: null,
      cycleIndex,
    };
  }

  const period = activeDays + cooldownDays;
  const cycleIndex = Math.floor(t / period);
  const p = t - cycleIndex * period;
  if (p < activeDays) {
    return {
      active: true,
      daysLeft: activeDays - p,
      daysUntilStart: null,
      cycleIndex,
    };
  }
  return {
    active: false,
    daysLeft: null,
    daysUntilStart: period - p,
    cycleIndex,
  };
}

export interface EventStartGateResult {
  waiting: boolean;
  daysUntilStart: number;
}

export function getEventStartGate(
  ev: Pick<GameEvent, 'duration' | 'startAfterMonths' | 'anchorWorldDay'>,
  worldDay: number,
  daysPerMonth: number
): EventStartGateResult {
  if (ev.duration?.kind === 'worldMonths') {
    return { waiting: false, daysUntilStart: 0 };
  }
  const startAfterMonths =
    typeof ev.startAfterMonths === 'number' &&
    Number.isFinite(ev.startAfterMonths)
      ? Math.max(0, Math.min(999_999_999, ev.startAfterMonths))
      : 0;
  if (startAfterMonths <= 0) {
    return { waiting: false, daysUntilStart: 0 };
  }
  const safeDpm =
    typeof daysPerMonth === 'number' &&
    Number.isFinite(daysPerMonth) &&
    daysPerMonth > 0
      ? daysPerMonth
      : 30;
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay) ? worldDay : 0;
  const safeAnchor =
    typeof ev.anchorWorldDay === 'number' &&
    Number.isFinite(ev.anchorWorldDay) &&
    ev.anchorWorldDay >= 0
      ? ev.anchorWorldDay
      : 0;
  const startDay = safeAnchor + startAfterMonths * safeDpm;
  if (safeDay < startDay) {
    return { waiting: true, daysUntilStart: startDay - safeDay };
  }
  return { waiting: false, daysUntilStart: 0 };
}

export interface ReactivateEventResult {
  event: GameEvent;
  resetCombatState: boolean;
  newInstance: EventInstance | null;
  scheduleHintVi: string | null;
  scheduleHintEn: string | null;
}

const WEEKDAY_NAMES_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Shared helper for re-enabling an event (Admin toggles + save form false -> true).
 * - worldMonths: anchors at current worldDay so offset 0 starts at once, offset n after n months.
 * - startAfterMonths on other kinds: anchors at current worldDay.
 * - combats: marks resetCombatState = true (resets remainingCombats & skipped in pilot.eventState).
 * - trigger random / auto (world or nation layer): returns a fresh active EventInstance starting now.
 * - calendar / weekly / window: keeps fixed dates and returns a one-line next-run hint.
 */
export function reactivateEvent(
  ev: GameEvent,
  worldDay: number,
  daysPerMonth: number,
  opts?: {
    nowMs?: number;
    timeZone?: string;
    eventSystem?: EventSystemConfig;
  }
): ReactivateEventResult {
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay)
      ? Math.max(0, Math.floor(worldDay))
      : 0;
  const safeDpm =
    typeof daysPerMonth === 'number' &&
    Number.isFinite(daysPerMonth) &&
    daysPerMonth > 0
      ? daysPerMonth
      : 30;
  const nowMs = opts?.nowMs ?? Date.now();
  const tz = opts?.timeZone ?? DEFAULT_EVENT_TIMEZONE;
  const nextEvent: GameEvent = {
    ...ev,
    modifiers: ev.modifiers.map((m) => ({ ...m })),
    ...(ev.baseEffects
      ? { baseEffects: ev.baseEffects.map((b) => ({ ...b })) }
      : {}),
    ...(ev.calendar ? { calendar: { ...ev.calendar } } : {}),
    duration:
      ev.duration.kind === 'weekly'
        ? { ...ev.duration, days: [...ev.duration.days] }
        : { ...ev.duration },
    enabled: true,
  };

  let resetCombatState = false;
  let newInstance: EventInstance | null = null;
  let scheduleHintVi: string | null = null;
  let scheduleHintEn: string | null = null;

  const hasStartDelay =
    typeof nextEvent.startAfterMonths === 'number' &&
    Number.isFinite(nextEvent.startAfterMonths) &&
    nextEvent.startAfterMonths > 0;

  if (nextEvent.calendar) {
    const activeNow = isCalendarEventActiveOnDay(
      nextEvent,
      safeDay,
      safeDpm,
      opts?.eventSystem
    );
    const targetMonth =
      nextEvent.id === 'quoc_khanh' && opts?.eventSystem?.quocKhanhMonth
        ? opts.eventSystem.quocKhanhMonth
        : nextEvent.calendar.month;
    const fromDay = nextEvent.calendar.fromDay ?? 1;
    if (activeNow) {
      scheduleHintVi = `Lịch cố định (Tháng ${targetMonth} ngày ${fromDay}) — đang chạy hôm nay.`;
      scheduleHintEn = `Fixed calendar (Month ${targetMonth} day ${fromDay}) — active today.`;
    } else {
      const yearDays = safeDpm * 12;
      const dayInYear = safeDay % yearDays;
      const targetDayInYear = (targetMonth - 1) * safeDpm + (fromDay - 1);
      const waitDays =
        targetDayInYear > dayInYear
          ? targetDayInYear - dayInYear
          : yearDays - dayInYear + targetDayInYear;
      scheduleHintVi = `Lịch cố định giữ nguyên — chạy tiếp vào Tháng ${targetMonth} ngày ${fromDay} (còn ${Math.ceil(waitDays)} ngày).`;
      scheduleHintEn = `Calendar dates kept — next run on Month ${targetMonth} day ${fromDay} (in ${Math.ceil(waitDays)} days).`;
    }
    return {
      event: nextEvent,
      resetCombatState,
      newInstance,
      scheduleHintVi,
      scheduleHintEn,
    };
  }

  const trigger = getEventTrigger(nextEvent);
  const layer = getEventLayer(nextEvent);
  if (
    (trigger === 'random' || trigger === 'auto') &&
    nextEvent.id !== 'sys_enemy_reinforce' &&
    nextEvent.id !== SYS_STARTER_SUPPORT_EVENT_ID
  ) {
    if (layer === 'world' || layer === 'nation') {
      const durDays =
        typeof nextEvent.durationDays === 'number' &&
        Number.isFinite(nextEvent.durationDays) &&
        nextEvent.durationDays > 0
          ? Math.max(1, Math.floor(nextEvent.durationDays))
          : Math.max(
              1,
              Math.round((nextEvent.durationMonths ?? 1) * safeDpm)
            );
      newInstance = {
        id: `inst_${nextEvent.id}_d${safeDay}_react`,
        rowId: nextEvent.id,
        layer,
        faction: getEventFaction(nextEvent),
        startDay: safeDay,
        endDay: safeDay + durDays,
      };
    }
    if (hasStartDelay) {
      nextEvent.anchorWorldDay = safeDay;
    }
    return {
      event: nextEvent,
      resetCombatState,
      newInstance,
      scheduleHintVi,
      scheduleHintEn,
    };
  }

  const dur = nextEvent.duration;
  if (dur.kind === 'worldMonths') {
    nextEvent.anchorWorldDay = safeDay;
  } else if (dur.kind === 'combats') {
    resetCombatState = true;
    if (hasStartDelay) {
      nextEvent.anchorWorldDay = safeDay;
    }
  } else if (dur.kind === 'window') {
    if (hasStartDelay) {
      nextEvent.anchorWorldDay = safeDay;
    }
    if (dur.endAt > dur.startAt && nowMs >= dur.startAt && nowMs < dur.endAt) {
      const endStr = new Date(dur.endAt).toLocaleString('vi-VN');
      scheduleHintVi = `Giữ nguyên khung giờ cố định — đang chạy đến ${endStr}.`;
      scheduleHintEn = `Fixed window kept — active until ${new Date(dur.endAt).toISOString().slice(0, 16).replace('T', ' ')}.`;
    } else if (dur.endAt > dur.startAt && nowMs < dur.startAt) {
      const startStr = new Date(dur.startAt).toLocaleString('vi-VN');
      scheduleHintVi = `Giữ nguyên khung giờ cố định — sẽ chạy từ ${startStr}.`;
      scheduleHintEn = `Fixed window kept — next runs from ${new Date(dur.startAt).toISOString().slice(0, 16).replace('T', ' ')}.`;
    } else {
      scheduleHintVi =
        'Khung giờ cố định đã qua — hãy chỉnh lại ngày bắt đầu/kết thúc nếu muốn chạy lại.';
      scheduleHintEn =
        'Fixed window has already ended — update start/end dates to run again.';
    }
  } else if (dur.kind === 'weekly') {
    if (hasStartDelay) {
      nextEvent.anchorWorldDay = safeDay;
    }
    const daysVi = dur.days.map((d) => WEEKDAY_NAMES_VI[d] ?? String(d)).join(', ');
    const daysEn = dur.days.map((d) => WEEKDAY_NAMES_EN[d] ?? String(d)).join(', ');
    if (isWithinWeeklyWindow(dur, nowMs, tz)) {
      scheduleHintVi = `Lịch tuần giữ nguyên (${daysVi} lúc ${dur.start}) — đang chạy.`;
      scheduleHintEn = `Weekly schedule kept (${daysEn} at ${dur.start}) — active now.`;
    } else {
      scheduleHintVi = `Lịch tuần giữ nguyên — chạy tiếp vào ${daysVi || '—'} lúc ${dur.start}.`;
      scheduleHintEn = `Weekly schedule kept — next runs on ${daysEn || '—'} at ${dur.start}.`;
    }
  } else if (hasStartDelay) {
    nextEvent.anchorWorldDay = safeDay;
  }

  return {
    event: nextEvent,
    resetCombatState,
    newInstance,
    scheduleHintVi,
    scheduleHintEn,
  };
}

export function applyEventReactivationToPilot<
  T extends Pick<PilotAccount, 'eventState' | 'eventInstances'>,
>(pilot: T, result: ReactivateEventResult): T {
  let nextEventState = pilot.eventState;
  const evId = result.event.id;
  if (
    result.resetCombatState ||
    nextEventState?.[evId]?.skipped
  ) {
    const copy = { ...(nextEventState ?? {}) };
    if (result.resetCombatState) {
      delete copy[evId];
    } else if (copy[evId]) {
      copy[evId] = { ...copy[evId], skipped: false };
    }
    nextEventState = copy;
  }
  let nextInstances = pilot.eventInstances;
  if (result.newInstance) {
    const inst = result.newInstance;
    const filtered = (nextInstances ?? []).filter(
      (x) => !(x.rowId === inst.rowId && x.layer === inst.layer)
    );
    nextInstances = [...filtered, inst];
  }
  if (
    nextEventState === pilot.eventState &&
    nextInstances === pilot.eventInstances
  ) {
    return pilot;
  }
  return {
    ...pilot,
    eventState: nextEventState,
    ...(nextInstances !== undefined ? { eventInstances: nextInstances } : {}),
  };
}

/**
 * Evaluates whether a single GameEvent is currently active for the given state and timestamp.
 */
export function isEventActive(
  event: GameEvent,
  state: EventEvalContext,
  nowMs: number = state.nowMs ?? Date.now()
): boolean {
  if (!event || !event.enabled) return false;
  const eventState = state.eventState ?? state.pilot?.eventState;
  const entry = eventState?.[event.id];
  if (entry?.skipped) return false;

  if (!matchesEventScope(event.scope, state)) {
    return false;
  }

  // Faction check when caller specifies faction (e.g. 'allied' vs 'hostile').
  const evFaction = getEventFaction(event);
  if (
    state.faction &&
    evFaction !== 'both' &&
    evFaction !== state.faction
  ) {
    return false;
  }

  const worldDay =
    typeof state.worldDay === 'number' && Number.isFinite(state.worldDay)
      ? state.worldDay
      : (state.pilot?.worldClock?.worldDay ?? 0);
  const dpm = sanitizeWorldTimeConfig(
    state.adminConfig?.worldTime
  ).daysPerMonth;

  // EVENT3-ALL: calendar-rule events (e.g. chuc_mung_nam_moi, hoa_dang, truong_sinh, quoc_khanh)
  if (event.calendar) {
    if (state.adminConfig?.eventSystem?.enabled === false) return false;
    return isCalendarEventActiveOnDay(
      event,
      worldDay,
      dpm,
      state.adminConfig?.eventSystem
    );
  }

  // EVENT3-ALL: random / auto / paid / card / council events activate only via pilot.eventInstances
  const trigger = getEventTrigger(event);
  if (
    trigger === 'random' ||
    trigger === 'paid' ||
    trigger === 'card' ||
    trigger === 'council' ||
    (trigger === 'auto' && event.id !== 'sys_enemy_reinforce' && event.id !== SYS_STARTER_SUPPORT_EVENT_ID)
  ) {
    if (state.adminConfig?.eventSystem?.enabled === false) return false;
    const instances = state.pilot?.eventInstances;
    if (!Array.isArray(instances) || instances.length === 0) return false;
    const safeDay = Math.max(0, Math.floor(worldDay));
    return instances.some((inst) => {
      if (inst.rowId !== event.id) return false;
      if (safeDay < inst.startDay || safeDay >= inst.endDay) return false;
      if (state.faction && inst.faction !== 'both' && inst.faction !== state.faction) {
        return false;
      }
      if (inst.layer === 'base') {
        if (!state.sectorId) return true;
        return inst.sectorId === state.sectorId;
      }
      if (inst.affectedSectorIds && inst.affectedSectorIds.length > 0 && state.sectorId) {
        return inst.affectedSectorIds.includes(state.sectorId);
      }
      return true;
    });
  }

  const dur = event.duration;
  if (
    dur.kind !== 'worldMonths' &&
    typeof event.startAfterMonths === 'number' &&
    Number.isFinite(event.startAfterMonths) &&
    event.startAfterMonths > 0
  ) {
    if (getEventStartGate(event, worldDay, dpm).waiting) {
      return false;
    }
  }

  switch (dur.kind) {
    case 'untilOff':
      return true;
    case 'window':
      return (
        dur.endAt > dur.startAt && nowMs >= dur.startAt && nowMs < dur.endAt
      );
    case 'weekly': {
      const tz =
        state.eventTimezone ??
        state.adminConfig?.eventTimezone ??
        DEFAULT_EVENT_TIMEZONE;
      return isWithinWeeklyWindow(dur, nowMs, tz);
    }
    case 'combats': {
      if (
        typeof dur.deadlineAt === 'number' &&
        Number.isFinite(dur.deadlineAt) &&
        nowMs >= dur.deadlineAt
      ) {
        return false;
      }
      const remaining =
        entry?.remainingCombats !== undefined ? entry.remainingCombats : dur.n;
      return remaining > 0;
    }
    case 'worldMonths': {
      return getWorldMonthsPhase(dur, worldDay, dpm, event.anchorWorldDay).active;
    }
    default:
      return false;
  }
}

/**
 * Returns all currently active events sorted by priority desc, then id asc.
 */
export function getActiveEvents(
  ctx: EventEvalContext,
  nowMs: number = ctx.nowMs ?? Date.now()
): GameEvent[] {
  const list = ctx.events ?? ctx.adminConfig?.events;
  const active: GameEvent[] = [];
  if (list && list.length > 0) {
    for (const ev of list) {
      if (isEventActive(ev, ctx, nowMs)) {
        active.push(ev);
      }
    }
  }
  const activeGear =
    ctx.pilot?.activeGearId && ctx.pilot?.gears
      ? ctx.pilot.gears[ctx.pilot.activeGearId]
      : undefined;
  if (activeGear) {
    const effectiveWorldLevel = getEffectiveStarterSupportWorldLevel(
      ctx.pilot,
      ctx.adminConfig
    );
    const starterSupportEv = buildStarterSupportEvent(
      ctx.adminConfig?.starterSupport,
      activeGear.level,
      effectiveWorldLevel
    );
    if (
      starterSupportEv &&
      !active.some((e) => e.id === starterSupportEv.id)
    ) {
      active.push(starterSupportEv);
    }
  }
  if (active.length <= 1) return active;
  return active.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Computes additive stacked modifier total for (target, side) with no cap.
 * adminConfig.eventCaps is ignored (kept only for backward schema compatibility).
 */
export function getActiveModifiers(
  target: EventModifierTarget,
  side: EventQuerySide | CombatSide,
  ctx: EventEvalContext
): ActiveModifierResult {
  const querySide = toEventQuerySide(side);
  const threat = ctx.adminConfig?.threat;
  if (
    (target === 'enemyCount' && !threat?.enemyCountEnabled) ||
    (target === 'enemyGear' && !threat?.enemyGearEnabled)
  ) {
    return {
      target,
      side: querySide,
      rawPct: 0,
      percent: 0,
      multiplier: 1,
      capped: false,
      capMinPct: -Infinity,
      capMaxPct: Infinity,
      contributions: [],
    };
  }
  const queryFaction: 'allied' | 'hostile' =
    ctx.faction ?? (querySide === 'enemy' ? 'hostile' : 'allied');
  const activeEvents = getActiveEvents({ ...ctx, faction: queryFaction }, ctx.nowMs);
  const contributions: EventModifierContribution[] = [];
  let rawPct = 0;

  const battleKeyForTarget: Record<string, string | undefined> = {
    exp: 'battleExpPct',
    credits: 'battleCrPct',
    wp: 'battleWpPct',
  };
  const battleEffectKey = battleKeyForTarget[target];
  const worldDay =
    typeof ctx.worldDay === 'number' && Number.isFinite(ctx.worldDay)
      ? Math.max(0, Math.floor(ctx.worldDay))
      : Math.max(0, Math.floor(ctx.pilot?.worldClock?.worldDay ?? 0));
  const instances = ctx.pilot?.eventInstances ?? [];
  const scales = ctx.adminConfig?.eventScales;

  for (const ev of activeEvents) {
    const layer = getEventLayer(ev);
    const evFaction = getEventFaction(ev);
    if (evFaction !== 'both' && evFaction !== queryFaction) continue;
    if (
      (layer === 'nation' || layer === 'base') &&
      FORBIDDEN_NATION_BASE_MOD_TARGETS.has(target)
    ) {
      continue;
    }

    let evSum = 0;
    let matched = false;
    for (const mod of ev.modifiers) {
      if (mod.target !== target) continue;
      if (mod.side !== 'both' && mod.side !== querySide) continue;
      if (!Number.isFinite(mod.percent)) continue;
      evSum += mod.percent;
      matched = true;
    }

    // EVENT3-ALL: also read battleCrPct / battleWpPct / battleExpPct from baseEffects
    if (battleEffectKey && Array.isArray(ev.baseEffects) && ev.baseEffects.length > 0) {
      const trigger = getEventTrigger(ev);
      if (ev.calendar || trigger === 'calendar') {
        for (const eff of ev.baseEffects) {
          if (eff.key !== battleEffectKey || !Number.isFinite(eff.value)) continue;
          evSum += eff.value;
          matched = true;
        }
      } else {
        // Instance-driven (e.g. ngay_hoi_viec_lam at a base): apply matching active instances with scale
        for (const inst of instances) {
          if (inst.rowId !== ev.id) continue;
          if (worldDay < inst.startDay || worldDay >= inst.endDay) continue;
          if (inst.faction !== 'both' && inst.faction !== queryFaction) continue;
          if (inst.layer === 'base') {
            if (!ctx.sectorId || inst.sectorId !== ctx.sectorId) continue;
          }
          const sc = resolveEventScale(inst.scale, scales);
          for (const eff of scaleEventEffects(ev.baseEffects, sc)) {
            if (eff.key !== battleEffectKey || !Number.isFinite(eff.value)) continue;
            evSum += eff.value;
            matched = true;
          }
        }
      }
    }

    if (matched && evSum !== 0) {
      rawPct += evSum;
      contributions.push({
        eventId: ev.id,
        nameVi: ev.nameVi,
        nameEn: ev.nameEn,
        iconId: ev.iconId,
        percent: evSum,
      });
    }
  }

  const safeRawPct = Number.isFinite(rawPct) ? rawPct : 0;
  return {
    target,
    side: querySide,
    rawPct: safeRawPct,
    percent: safeRawPct,
    multiplier: 1 + safeRawPct / 100,
    capped: false,
    capMinPct: -Infinity,
    capMaxPct: Infinity,
    contributions,
  };
}

/**
 * Computes combat unit event modifiers for one side (applied ONCE at unit build / damage resolution).
 */
export function getBattleUnitEventModifiers(
  side: CombatSide | EventQuerySide,
  ctx: EventEvalContext
): BattleUnitEventModifiers {
  const activeEvents = getActiveEvents(ctx, ctx.nowMs);
  if (activeEvents.length === 0) {
    return ZERO_BATTLE_UNIT_EVENT_MODIFIERS;
  }
  const narrowCtx: EventEvalContext = {
    ...ctx,
    events: activeEvents,
  };
  return {
    damagePct: getActiveModifiers('damage', side, narrowCtx).percent,
    defPct: getActiveModifiers('def', side, narrowCtx).percent,
    hpPct: getActiveModifiers('hp', side, narrowCtx).percent,
    shieldPct: getActiveModifiers('shield', side, narrowCtx).percent,
    spRegenPct: getActiveModifiers('spRegen', side, narrowCtx).percent,
    critRatePct: getActiveModifiers('critRate', side, narrowCtx).percent,
  };
}

export interface EventRewardApplicationResult {
  expGained: number;
  creditsGained: number;
  warPointsGained: number;
  fullVictoryExp: number;
  dropRateMult: number;
  lines: BattleRewardBonusLine[];
  totals: BattleRewardBonusTotals;
}

function buildTargetBonusLines(
  target: 'exp' | 'credits' | 'wp',
  baseAmount: number,
  mod: ActiveModifierResult
): { finalAmount: number; totalDelta: number; lines: BattleRewardBonusLine[] } {
  if (mod.contributions.length === 0 || mod.percent === 0) {
    return { finalAmount: baseAmount, totalDelta: 0, lines: [] };
  }
  const finalAmount = Math.max(0, Math.round(baseAmount * mod.multiplier));
  const totalDelta = finalAmount - baseAmount;
  const lines: BattleRewardBonusLine[] = [];

  if (mod.contributions.length === 1) {
    const c = mod.contributions[0];
    lines.push({
      sourceId: c.eventId,
      sourceNameVi: c.nameVi,
      sourceNameEn: c.nameEn,
      target,
      percent: c.percent,
      delta: totalDelta,
    });
    return { finalAmount, totalDelta, lines };
  }

  const rawDenominator = mod.rawPct !== 0 ? mod.rawPct : 1;
  let allocated = 0;
  for (let i = 0; i < mod.contributions.length; i++) {
    const c = mod.contributions[i];
    const isLast = i === mod.contributions.length - 1;
    const delta = isLast
      ? totalDelta - allocated
      : mod.capped
        ? Math.round(totalDelta * (c.percent / rawDenominator))
        : Math.round(baseAmount * (c.percent / 100));
    allocated += delta;
    lines.push({
      sourceId: c.eventId,
      sourceNameVi: c.nameVi,
      sourceNameEn: c.nameEn,
      target,
      percent: c.percent,
      delta,
    });
  }
  return { finalAmount, totalDelta, lines };
}

/**
 * Applies active event reward & drop modifiers ONCE inside the battle finalize path.
 * With no active events, returns base values unchanged.
 */
export function applyEventModifiersToBattleRewards(
  base: {
    expGained: number;
    creditsGained: number;
    warPointsGained: number;
    fullVictoryExp: number;
  },
  ctx: EventEvalContext
): EventRewardApplicationResult {
  const activeEvents = getActiveEvents(ctx, ctx.nowMs).filter(
    (ev) => !ev.winOnly || ctx.won === true
  );
  if (activeEvents.length === 0) {
    return {
      expGained: base.expGained,
      creditsGained: base.creditsGained,
      warPointsGained: base.warPointsGained,
      fullVictoryExp: base.fullVictoryExp,
      dropRateMult: 1,
      lines: [],
      totals: { exp: 0, credits: 0, wp: 0 },
    };
  }
  const narrowCtx: EventEvalContext = {
    ...ctx,
    events: activeEvents,
  };
  const expMod = getActiveModifiers('exp', 'player', narrowCtx);
  const creditsMod = getActiveModifiers('credits', 'player', narrowCtx);
  const wpMod = getActiveModifiers('wp', 'player', narrowCtx);
  const dropMod = getActiveModifiers('dropRate', 'player', narrowCtx);

  const expRes = buildTargetBonusLines('exp', base.expGained, expMod);
  const creditsRes = buildTargetBonusLines(
    'credits',
    base.creditsGained,
    creditsMod
  );
  const wpRes = buildTargetBonusLines('wp', base.warPointsGained, wpMod);

  const fullVictoryExp =
    expMod.percent !== 0
      ? Math.max(0, Math.round(base.fullVictoryExp * expMod.multiplier))
      : base.fullVictoryExp;

  return {
    expGained: expRes.finalAmount,
    creditsGained: creditsRes.finalAmount,
    warPointsGained: wpRes.finalAmount,
    fullVictoryExp,
    dropRateMult: dropMod.percent !== 0 ? Math.max(0, dropMod.multiplier) : 1,
    lines: [...expRes.lines, ...creditsRes.lines, ...wpRes.lines],
    totals: {
      exp: expRes.totalDelta,
      credits: creditsRes.totalDelta,
      wp: wpRes.totalDelta,
    },
  };
}

/**
 * Combats-type events count down ONLY on finished battles (victory or defeat),
 * never on retreat before turn 1 (or retreat in general).
 */
export function shouldCountDownCombatEvents(outcome: {
  won: boolean;
  retreated: boolean;
  turnCounter?: number;
}): boolean {
  if (outcome.won) return true;
  if (!outcome.retreated) return true;
  return false;
}

export function decrementCombatEventsAfterBattle(
  eventState: Record<string, PilotEventStateEntry> | undefined,
  adminConfig:
    | (Pick<AdminConfig, 'events' | 'eventTimezone'> &
        Partial<Pick<AdminConfig, 'worldTime'>>)
    | undefined,
  outcome: {
    won: boolean;
    retreated: boolean;
    turnCounter?: number;
    sectorId?: string | null;
    nowMs?: number;
    worldDay?: number;
  }
): Record<string, PilotEventStateEntry> {
  const current = eventState ? { ...eventState } : {};
  const events = adminConfig?.events;
  if (!events || events.length === 0) return current;
  const nowMs = outcome.nowMs ?? Date.now();
  const countsDown = shouldCountDownCombatEvents(outcome);

  for (const ev of events) {
    if (ev.id.startsWith('sys_threat_alert')) continue;
    if (ev.duration.kind !== 'combats') continue;
    const prev = current[ev.id];
    if (prev?.skipped) continue;
    if (
      typeof ev.duration.deadlineAt === 'number' &&
      Number.isFinite(ev.duration.deadlineAt) &&
      nowMs >= ev.duration.deadlineAt
    ) {
      if (prev?.remainingCombats !== 0) {
        current[ev.id] = { ...(prev ?? {}), remainingCombats: 0 };
      }
      continue;
    }
    if (!countsDown) continue;
    if (
      !isEventActive(
        ev,
        {
          eventState: current,
          eventTimezone: adminConfig?.eventTimezone,
          adminConfig: adminConfig?.worldTime
            ? {
                events: adminConfig.events,
                eventCaps: undefined,
                eventTimezone: adminConfig.eventTimezone,
                worldTime: adminConfig.worldTime,
              }
            : undefined,
          sectorId: outcome.sectorId,
          nowMs,
          worldDay: outcome.worldDay,
        },
        nowMs
      )
    ) {
      continue;
    }
    const before =
      prev?.remainingCombats !== undefined
        ? prev.remainingCombats
        : ev.duration.n;
    const after = Math.max(0, before - 1);
    current[ev.id] = { ...(prev ?? {}), remainingCombats: after };
  }
  return current;
}

export function skipEventForPilot(
  pilot: PilotAccount,
  eventId: string
): PilotAccount {
  const id = eventId.trim();
  if (!id || id.startsWith('sys_threat_alert')) return pilot;
  const prevState = pilot.eventState ?? {};
  const prevEntry = prevState[id] ?? {};
  if (prevEntry.skipped) return pilot;
  return {
    ...pilot,
    eventState: {
      ...prevState,
      [id]: { ...prevEntry, skipped: true },
    },
  };
}

/**
 * Computes effective shop price multiplier (adminConfig.shopPriceMultiplier x active shopPrice event mod).
 * Applied ONCE in shop stock generation.
 */
export function getEffectiveShopPriceMultiplier(
  pilot?: Partial<Pick<PilotAccount, 'eventState' | 'worldClock'>> | null,
  adminConfig?: Partial<
    Pick<
      AdminConfig,
      'shopPriceMultiplier' | 'events' | 'eventCaps' | 'eventTimezone' | 'worldTime'
    >
  > | null,
  nowMs?: number
): number {
  const baseMult = adminConfig?.shopPriceMultiplier ?? 1.0;
  if (!adminConfig?.events || adminConfig.events.length === 0) {
    return baseMult;
  }
  const mod = getActiveModifiers('shopPrice', 'player', {
    pilot,
    adminConfig,
    nowMs,
  });
  if (mod.percent === 0) return baseMult;
  return Math.max(0, baseMult * mod.multiplier);
}

const TARGET_SHORT_LABELS: Record<
  Language,
  Record<EventModifierTarget, string>
> = {
  vi: {
    exp: 'EXP',
    credits: 'Credits',
    wp: 'WP',
    damage: 'Sát thương',
    def: 'Phòng thủ',
    hp: 'HP',
    shield: 'Khiên',
    spRegen: 'Hồi SP',
    critRate: 'Chí mạng',
    dropRate: 'Tỉ lệ rơi',
    shopPrice: 'Giá cửa hàng',
    enemyCount: 'Số tàu địch',
    enemyGear: 'Cấp GEAR địch',
    merchantUpgradePct: 'Nâng cấp tình báo',
    merchantExtraItems: 'Thêm hàng tình báo',
    ifPoints: 'IF-Point',
    raidBoxRate: 'Tỉ lệ hòm Raid',
  },
  en: {
    exp: 'EXP',
    credits: 'Credits',
    wp: 'WP',
    damage: 'Damage',
    def: 'DEF',
    hp: 'HP',
    shield: 'Shield',
    spRegen: 'SP Regen',
    critRate: 'Crit Rate',
    dropRate: 'Drop Rate',
    shopPrice: 'Shop Price',
    enemyCount: 'Enemy ships',
    enemyGear: 'Enemy GEAR level',
    merchantUpgradePct: 'Merchant intel upgrade',
    merchantExtraItems: 'Merchant extra items',
    ifPoints: 'IF-Point',
    raidBoxRate: 'Raid box rate',
  },
};

export function getEventModifierTargetLabel(
  target: EventModifierTarget,
  lang: Language
): string {
  return TARGET_SHORT_LABELS[lang]?.[target] ?? target.toUpperCase();
}

export function formatEventPercent(
  percent: number,
  target?: EventModifierTarget
): string {
  if (target === 'enemyGear' || target === 'merchantExtraItems') {
    const rounded = Math.round(percent);
    return `${rounded > 0 ? '+' : ''}${rounded}`;
  }
  const rounded = Math.round(percent * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

export function formatEventModifierPhrase(
  mod: {
    target: EventModifierTarget;
    percent: number;
    side?: EventModifierSide | string;
  },
  lang: Language
): string {
  if (mod.target === 'enemyGear') {
    const signed = formatEventPercent(mod.percent, 'enemyGear');
    return lang === 'vi'
      ? `${signed} cấp GEAR địch`
      : `${signed} enemy GEAR lvl`;
  }
  if (mod.target === 'enemyCount') {
    const signed = formatEventPercent(mod.percent, 'enemyCount');
    return lang === 'vi' ? `${signed} tàu địch` : `${signed} enemy ships`;
  }
  if (mod.target === 'merchantExtraItems') {
    const signed = formatEventPercent(mod.percent, 'merchantExtraItems');
    return lang === 'vi'
      ? `${signed} hàng tình báo`
      : `${signed} merchant items`;
  }
  const label = getEventModifierTargetLabel(mod.target, lang);
  const sideTag =
    mod.side === 'enemy'
      ? lang === 'vi'
        ? ' [Địch]'
        : ' [Enemy]'
      : mod.side === 'both'
        ? lang === 'vi'
          ? ' [2 phe]'
          : ' [Both]'
        : '';
  return `${label} ${formatEventPercent(mod.percent)}${sideTag}`;
}

/**
 * Formats an integer with deterministic grouping ('.' for VI, ',' for EN) and leading sign.
 * Example: formatSignedEventNumber(1240, 'vi') -> "+1.240"
 */
export function formatSignedEventNumber(value: number, lang: Language): string {
  const rounded = Math.round(value);
  const sign = rounded >= 0 ? '+' : '-';
  const sep = lang === 'vi' ? '.' : ',';
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return `${sign}${digits}`;
}

export function serializeEventModifiersForLog(
  modifiers: readonly EventModifier[]
): string {
  return modifiers
    .map((m) => `${m.target}:${m.percent}:${m.side}`)
    .join(',');
}

export function formatSerializedEventModifiers(
  serialized: string,
  lang: Language
): string {
  const tokens = serialized
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens
    .map((tok) => {
      const [rawTarget, rawPct, rawSide] = tok.split(':');
      const target = rawTarget as EventModifierTarget;
      const pct = Number(rawPct ?? 0);
      return formatEventModifierPhrase(
        { target, percent: pct, side: rawSide },
        lang
      );
    })
    .join(', ');
}

export const BATTLE_RELEVANT_EVENT_TARGETS: ReadonlySet<EventModifierTarget> =
  new Set<EventModifierTarget>([
    'damage',
    'def',
    'hp',
    'shield',
    'spRegen',
    'critRate',
    'enemyCount',
    'enemyGear',
  ]);

export function isBattleRelevantModifier(mod: EventModifier): boolean {
  return BATTLE_RELEVANT_EVENT_TARGETS.has(mod.target);
}
