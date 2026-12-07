import {
  cloneDefaultEventCaps,
  cloneDefaultEvents,
  DEFAULT_EVENT_CAP_MAX_PCT,
  DEFAULT_EVENT_CAP_MIN_PCT,
  DEFAULT_EVENT_TIMEZONE,
  EVENT_ICON_ID_SET,
  EVENT_MODIFIER_TARGETS,
} from '../data/events';
import type {
  AdminConfig,
  BattleKind,
  BattleRewardBonusLine,
  BattleRewardBonusTotals,
  CombatSide,
  EventCapRule,
  EventDuration,
  EventModifier,
  EventModifierSide,
  EventModifierTarget,
  EventScope,
  GameEvent,
  Language,
  PilotAccount,
  PilotEventStateEntry,
} from '../types/game';
import { buildAlertEvent } from './threat';
import { buildStarterSupportEvent } from './starterSupport';
import { sanitizeWorldTimeConfig } from './migration';

const VALID_TARGETS = new Set<string>(EVENT_MODIFIER_TARGETS);
const VALID_SIDES = new Set<string>(['player', 'enemy', 'both']);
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
            'baseStates' | 'worldClock' | 'gears' | 'activeGearId'
          >
        >)
    | null;
  adminConfig?:
    | (Pick<AdminConfig, 'events' | 'eventCaps' | 'eventTimezone'> &
        Partial<Pick<AdminConfig, 'threat' | 'worldTime' | 'starterSupport'>>)
    | null;
  battleKind?: BattleKind;
  sectorId?: string | null;
  regionId?: string | null;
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
  const modifiers = Array.isArray(rec.modifiers)
    ? rec.modifiers
        .map(sanitizeEventModifier)
        .filter((m): m is EventModifier => m !== null)
    : [];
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
  daysPerMonth: number
): WorldMonthsPhaseResult {
  const safeDpm =
    typeof daysPerMonth === 'number' &&
    Number.isFinite(daysPerMonth) &&
    daysPerMonth > 0
      ? daysPerMonth
      : 30;
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay) ? worldDay : 0;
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
  const t = safeDay - offsetMonths * safeDpm;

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
  ev: Pick<GameEvent, 'duration' | 'startAfterMonths'>,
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
  const startDay = startAfterMonths * safeDpm;
  if (safeDay < startDay) {
    return { waiting: true, daysUntilStart: startDay - safeDay };
  }
  return { waiting: false, daysUntilStart: 0 };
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

  const dur = event.duration;
  if (
    dur.kind !== 'worldMonths' &&
    typeof event.startAfterMonths === 'number' &&
    Number.isFinite(event.startAfterMonths) &&
    event.startAfterMonths > 0
  ) {
    const worldDay =
      typeof state.worldDay === 'number' && Number.isFinite(state.worldDay)
        ? state.worldDay
        : (state.pilot?.worldClock?.worldDay ?? 0);
    const dpm = sanitizeWorldTimeConfig(
      state.adminConfig?.worldTime
    ).daysPerMonth;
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
      const worldDay =
        typeof state.worldDay === 'number' && Number.isFinite(state.worldDay)
          ? state.worldDay
          : (state.pilot?.worldClock?.worldDay ?? 0);
      const dpm = sanitizeWorldTimeConfig(
        state.adminConfig?.worldTime
      ).daysPerMonth;
      return getWorldMonthsPhase(dur, worldDay, dpm).active;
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
  const threat = ctx.adminConfig?.threat;
  if (
    threat &&
    (ctx.battleKind === undefined || Boolean(threat.alert?.kinds?.[ctx.battleKind]))
  ) {
    const alertEv = buildAlertEvent(
      threat,
      ctx.pilot?.baseStates ? { baseStates: ctx.pilot.baseStates } : null
    );
    if (alertEv && !active.some((e) => e.id === alertEv.id)) {
      active.push(alertEv);
    }
  }
  const activeGear =
    ctx.pilot?.activeGearId && ctx.pilot?.gears
      ? ctx.pilot.gears[ctx.pilot.activeGearId]
      : undefined;
  if (activeGear) {
    const starterSupportEv = buildStarterSupportEvent(
      ctx.adminConfig?.starterSupport,
      activeGear.level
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
  const activeEvents = getActiveEvents(ctx, ctx.nowMs);
  const contributions: EventModifierContribution[] = [];
  let rawPct = 0;

  for (const ev of activeEvents) {
    let evSum = 0;
    let matched = false;
    for (const mod of ev.modifiers) {
      if (mod.target !== target) continue;
      if (mod.side !== 'both' && mod.side !== querySide) continue;
      if (!Number.isFinite(mod.percent)) continue;
      evSum += mod.percent;
      matched = true;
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
