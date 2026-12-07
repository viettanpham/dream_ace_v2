import { DEFAULT_EVENT_TIMEZONE } from '../data/events';
import { getCatalogRow } from '../data/iconCatalog';
import {
  BATTLE_RELEVANT_EVENT_TARGETS,
  formatEventModifierPhrase,
  getActiveEvents,
  getEventStartGate,
  getLocalTimePartsInTimezone,
  getWorldMonthsPhase,
  isBattleRelevantModifier,
  isEventActive,
  parseWeeklyStartMinutes,
  type EventEvalContext,
} from '../engine/events';
import { sanitizeWorldTimeConfig } from '../engine/migration';
import { buildAlertEvent } from '../engine/threat';
import { getDerivedSecondsPerDay } from '../engine/worldClock';
import type {
  AdminConfig,
  BattleKind,
  EventDuration,
  EventModifier,
  EventModifierTarget,
  EventScope,
  GameEvent,
  Language,
  PilotAccount,
  PilotEventStateEntry,
  WorldTimeConfig,
} from '../types/game';
import { getShowAdditionalInfo } from './showAdditionalInfo';
import { formatWorldDuration } from './worldClockView';

const WEEK_SECONDS = 7 * 86400;

export type EventDisplayStatus = 'running' | 'upcoming' | 'expired' | 'disabled';

export interface EventCatalogIcon {
  symbol: string;
  color: string;
  label: string;
}

export function getEventCatalogIcon(iconId: string): EventCatalogIcon {
  const row = getCatalogRow(iconId) ?? getCatalogRow('EV10');
  return {
    symbol: row?.symbol ?? 'schedule',
    color: row?.color ?? '#EF9F27',
    label: row?.nameVi ?? iconId,
  };
}

export function getEventLocalizedName(ev: GameEvent, lang: Language): string {
  return lang === 'vi' ? ev.nameVi || ev.nameEn : ev.nameEn || ev.nameVi;
}

export function getEventLocalizedDesc(ev: GameEvent, lang: Language): string {
  return lang === 'vi'
    ? ev.descriptionVi || ev.descriptionEn || ''
    : ev.descriptionEn || ev.descriptionVi || '';
}

export function formatEventModifiersWords(
  modifiers: readonly EventModifier[],
  lang: Language
): string {
  return modifiers
    .map((m) => formatEventModifierPhrase(m, lang))
    .join(', ');
}

export function formatEventScopeLabel(
  scope: EventScope,
  lang: Language
): string {
  if (scope === 'global') {
    return lang === 'vi' ? 'Toàn cục' : 'Global';
  }
  if ('base' in scope) {
    return lang === 'vi' ? `Căn cứ: ${scope.base}` : `Base: ${scope.base}`;
  }
  return lang === 'vi' ? `Vùng: ${scope.region}` : `Region: ${scope.region}`;
}

export function formatDurationHuman(ms: number, lang: Language): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.max(1, Math.round(safeMs / 60000));
  if (totalMinutes >= 1440) {
    const days = Math.floor(totalMinutes / 1440);
    const remHours = Math.floor((totalMinutes % 1440) / 60);
    if (lang === 'vi') {
      return remHours > 0 ? `${days} ngày ${remHours} giờ` : `${days} ngày`;
    }
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  }
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (lang === 'vi') {
      return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
    }
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return lang === 'vi' ? `${totalMinutes} phút` : `${totalMinutes}m`;
}

export function getMsUntilWeeklyStart(
  duration: Extract<EventDuration, { kind: 'weekly' }>,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): number | null {
  if (!duration.days || duration.days.length === 0 || duration.lengthMin <= 0) {
    return null;
  }
  const local = getLocalTimePartsInTimezone(nowMs, timeZone);
  const currentWeekSec =
    local.dayOfWeek * 86400 + local.hour * 3600 + local.minute * 60 + local.second;
  const startSec = parseWeeklyStartMinutes(duration.start) * 60;
  let bestDeltaSec = Number.POSITIVE_INFINITY;
  for (const day of duration.days) {
    if (day < 0 || day > 6) continue;
    const targetWeekSec = day * 86400 + startSec;
    let deltaSec =
      (((targetWeekSec - currentWeekSec) % WEEK_SECONDS) + WEEK_SECONDS) %
      WEEK_SECONDS;
    if (deltaSec === 0) deltaSec = WEEK_SECONDS;
    if (deltaSec < bestDeltaSec) {
      bestDeltaSec = deltaSec;
    }
  }
  return Number.isFinite(bestDeltaSec) ? bestDeltaSec * 1000 : null;
}

export function getMsRemainingWeekly(
  duration: Extract<EventDuration, { kind: 'weekly' }>,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): number | null {
  if (!duration.days || duration.days.length === 0 || duration.lengthMin <= 0) {
    return null;
  }
  const local = getLocalTimePartsInTimezone(nowMs, timeZone);
  const currentWeekSec =
    local.dayOfWeek * 86400 + local.hour * 3600 + local.minute * 60 + local.second;
  const startSec = parseWeeklyStartMinutes(duration.start) * 60;
  const lengthSec = duration.lengthMin * 60;
  let maxRemSec = 0;
  for (const day of duration.days) {
    if (day < 0 || day > 6) continue;
    const startWeekSec = day * 86400 + startSec;
    const elapsedSec =
      (((currentWeekSec - startWeekSec) % WEEK_SECONDS) + WEEK_SECONDS) %
      WEEK_SECONDS;
    if (elapsedSec >= 0 && elapsedSec < lengthSec) {
      const rem = lengthSec - elapsedSec;
      if (rem > maxRemSec) maxRemSec = rem;
    }
  }
  return maxRemSec > 0 ? maxRemSec * 1000 : null;
}

export interface EventWorldTimeContext {
  pilot?: Partial<Pick<PilotAccount, 'worldClock'>> | null;
  adminConfig?: Partial<Pick<AdminConfig, 'worldTime' | 'ui'>> | null;
  worldDay?: number;
  worldTime?: Partial<WorldTimeConfig> | null;
  paused?: boolean;
  showAdditionalInfo?: boolean;
}

function resolveWorldEvalParams(ctx?: EventWorldTimeContext | null): {
  worldDay: number;
  daysPerMonth: number;
  secondsPerDay: number;
  paused: boolean;
  showAdditionalInfo: boolean;
} {
  const worldDay =
    typeof ctx?.worldDay === 'number' && Number.isFinite(ctx.worldDay)
      ? ctx.worldDay
      : (ctx?.pilot?.worldClock?.worldDay ?? 0);
  const cfg = sanitizeWorldTimeConfig(
    ctx?.worldTime ?? ctx?.adminConfig?.worldTime
  );
  const secondsPerDay = getDerivedSecondsPerDay(cfg);
  const paused =
    typeof ctx?.paused === 'boolean'
      ? ctx.paused
      : Boolean(ctx?.pilot?.worldClock?.paused);
  const showAdditionalInfo =
    typeof ctx?.showAdditionalInfo === 'boolean'
      ? ctx.showAdditionalInfo
      : ctx?.adminConfig !== undefined && ctx?.adminConfig !== null
        ? getShowAdditionalInfo(ctx.adminConfig)
        : true;
  return {
    worldDay,
    daysPerMonth: cfg.daysPerMonth,
    secondsPerDay,
    paused,
    showAdditionalInfo,
  };
}

export function formatEventWorldDays(
  days: number,
  daysPerMonth: number,
  lang: Language
): string {
  const safeDays =
    typeof days === 'number' && Number.isFinite(days) ? Math.max(0, days) : 0;
  const safeDpm =
    typeof daysPerMonth === 'number' &&
    Number.isFinite(daysPerMonth) &&
    daysPerMonth > 0
      ? daysPerMonth
      : 30;
  if (safeDays >= safeDpm) {
    const months = Math.floor(safeDays / safeDpm);
    const remDays = Math.max(0, safeDays - months * safeDpm);
    const hasRemHours = Math.floor(remDays * 24 + 1e-9) > 0;
    if (hasRemHours) {
      const remText = formatWorldDuration(remDays, lang);
      return lang === 'vi'
        ? `${months} tháng ${remText}`
        : `${months}mo ${remText}`;
    }
    return lang === 'vi' ? `${months} tháng` : `${months}mo`;
  }
  return formatWorldDuration(safeDays, lang);
}

function formatWorldCountdownText(
  kind: 'remaining' | 'startsIn',
  days: number,
  daysPerMonth: number,
  secondsPerDay: number,
  paused: boolean,
  lang: Language,
  showAdditionalInfo: boolean
): string {
  const gamePart = formatEventWorldDays(days, daysPerMonth, lang);
  const tail = paused
    ? lang === 'vi'
      ? '(đồng hồ đang dừng)'
      : '(clock paused)'
    : showAdditionalInfo
      ? (() => {
          const realMs = Math.max(0, days * secondsPerDay * 1000);
          const realPart = formatDurationHuman(realMs, lang);
          return lang === 'vi'
            ? `(≈ ${realPart} thật)`
            : `(≈ ${realPart} real)`;
        })()
      : '';
  const suffix = tail ? ` ${tail}` : '';
  if (kind === 'remaining') {
    return lang === 'vi'
      ? `còn ${gamePart}${suffix}`
      : `${gamePart} left${suffix}`;
  }
  return lang === 'vi'
    ? `Bắt đầu sau ${gamePart}${suffix}`
    : `Starts in ${gamePart}${suffix}`;
}

function isNonWorldDurationPermanentlyExpired(
  ev: GameEvent,
  entry: PilotEventStateEntry | undefined,
  nowMs: number
): boolean {
  const dur = ev.duration;
  if (dur.kind === 'window') {
    return !(dur.endAt > dur.startAt && nowMs < dur.endAt);
  }
  if (dur.kind === 'weekly') {
    return !(dur.days.length > 0 && dur.lengthMin > 0);
  }
  if (dur.kind === 'combats') {
    if (typeof dur.deadlineAt === 'number' && nowMs >= dur.deadlineAt) {
      return true;
    }
    const rem =
      entry?.remainingCombats !== undefined ? entry.remainingCombats : dur.n;
    return rem <= 0;
  }
  return false;
}

export function getEventDisplayStatus(
  ev: GameEvent,
  ctx: EventEvalContext,
  nowMs: number = ctx.nowMs ?? Date.now()
): EventDisplayStatus {
  const eventState = ctx.eventState ?? ctx.pilot?.eventState;
  const entry = eventState?.[ev.id];
  if (!ev.enabled || entry?.skipped) {
    return 'disabled';
  }
  const dur = ev.duration;
  const { worldDay, daysPerMonth } = resolveWorldEvalParams(ctx);
  if (
    dur.kind !== 'worldMonths' &&
    typeof ev.startAfterMonths === 'number' &&
    Number.isFinite(ev.startAfterMonths) &&
    ev.startAfterMonths > 0
  ) {
    if (isNonWorldDurationPermanentlyExpired(ev, entry, nowMs)) {
      return 'expired';
    }
    if (getEventStartGate(ev, worldDay, daysPerMonth).waiting) {
      return 'upcoming';
    }
  }
  if (isEventActive(ev, ctx, nowMs)) {
    return 'running';
  }
  if (dur.kind === 'worldMonths') {
    const phase = getWorldMonthsPhase(dur, worldDay, daysPerMonth);
    return phase.daysUntilStart !== null ? 'upcoming' : 'expired';
  }
  if (dur.kind === 'window') {
    return dur.endAt > dur.startAt && nowMs < dur.startAt ? 'upcoming' : 'expired';
  }
  if (dur.kind === 'weekly') {
    return dur.days.length > 0 && dur.lengthMin > 0 ? 'upcoming' : 'expired';
  }
  if (dur.kind === 'combats') {
    if (typeof dur.deadlineAt === 'number' && nowMs >= dur.deadlineAt) {
      return 'expired';
    }
    const rem = entry?.remainingCombats !== undefined ? entry.remainingCombats : dur.n;
    return rem > 0 ? 'upcoming' : 'expired';
  }
  return 'upcoming';
}

export function getMsUntilUpcomingStart(
  ev: GameEvent,
  ctx: EventEvalContext,
  nowMs: number = ctx.nowMs ?? Date.now()
): number | null {
  const status = getEventDisplayStatus(ev, ctx, nowMs);
  if (status !== 'upcoming') return null;
  const { worldDay, daysPerMonth, secondsPerDay } = resolveWorldEvalParams(ctx);
  if (ev.duration.kind === 'worldMonths') {
    const phase = getWorldMonthsPhase(ev.duration, worldDay, daysPerMonth);
    if (phase.daysUntilStart === null) return null;
    return phase.daysUntilStart * secondsPerDay * 1000;
  }
  if (
    typeof ev.startAfterMonths === 'number' &&
    Number.isFinite(ev.startAfterMonths) &&
    ev.startAfterMonths > 0
  ) {
    const gate = getEventStartGate(ev, worldDay, daysPerMonth);
    if (gate.waiting) {
      const gateMs = gate.daysUntilStart * secondsPerDay * 1000;
      if (ev.duration.kind === 'window') {
        const winMs =
          ev.duration.startAt > nowMs ? ev.duration.startAt - nowMs : 0;
        return Math.max(gateMs, winMs);
      }
      return gateMs;
    }
  }
  if (ev.duration.kind === 'window') {
    return ev.duration.startAt > nowMs ? ev.duration.startAt - nowMs : null;
  }
  if (ev.duration.kind === 'weekly') {
    const tz =
      ctx.eventTimezone ??
      ctx.adminConfig?.eventTimezone ??
      DEFAULT_EVENT_TIMEZONE;
    return getMsUntilWeeklyStart(ev.duration, nowMs, tz);
  }
  return null;
}

export function formatEventRemainingText(
  ev: GameEvent,
  eventState: Record<string, PilotEventStateEntry> | undefined,
  lang: Language,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE,
  worldCtx?: EventWorldTimeContext
): string {
  const entry = eventState?.[ev.id];
  const dur = ev.duration;
  const { worldDay, daysPerMonth, secondsPerDay, paused, showAdditionalInfo } =
    resolveWorldEvalParams(worldCtx);

  if (dur.kind === 'worldMonths') {
    const phase = getWorldMonthsPhase(dur, worldDay, daysPerMonth);
    if (phase.active) {
      if (phase.daysLeft === null) {
        return '';
      }
      return formatWorldCountdownText(
        'remaining',
        phase.daysLeft,
        daysPerMonth,
        secondsPerDay,
        paused,
        lang,
        showAdditionalInfo
      );
    }
    if (phase.daysUntilStart !== null) {
      return formatWorldCountdownText(
        'startsIn',
        phase.daysUntilStart,
        daysPerMonth,
        secondsPerDay,
        paused,
        lang,
        showAdditionalInfo
      );
    }
    return lang === 'vi' ? 'Hết hạn' : 'Expired';
  }

  if (
    typeof ev.startAfterMonths === 'number' &&
    Number.isFinite(ev.startAfterMonths) &&
    ev.startAfterMonths > 0
  ) {
    if (isNonWorldDurationPermanentlyExpired(ev, entry, nowMs)) {
      return lang === 'vi' ? 'Hết hạn' : 'Expired';
    }
    const gate = getEventStartGate(ev, worldDay, daysPerMonth);
    if (gate.waiting) {
      return formatWorldCountdownText(
        'startsIn',
        gate.daysUntilStart,
        daysPerMonth,
        secondsPerDay,
        paused,
        lang,
        showAdditionalInfo
      );
    }
  }

  if (dur.kind === 'combats') {
    const rem = entry?.remainingCombats !== undefined ? entry.remainingCombats : dur.n;
    const combatText =
      lang === 'vi' ? `còn ${rem} trận` : `${rem} battles left`;
    if (
      typeof dur.deadlineAt === 'number' &&
      Number.isFinite(dur.deadlineAt) &&
      dur.deadlineAt > nowMs
    ) {
      const remTime = formatDurationHuman(dur.deadlineAt - nowMs, lang);
      return lang === 'vi'
        ? `${combatText} (${remTime})`
        : `${combatText} (${remTime})`;
    }
    return combatText;
  }
  if (dur.kind === 'window') {
    if (nowMs < dur.startAt) {
      const until = formatDurationHuman(dur.startAt - nowMs, lang);
      return lang === 'vi' ? `Bắt đầu sau ${until}` : `Starts in ${until}`;
    }
    if (nowMs < dur.endAt) {
      const rem = formatDurationHuman(dur.endAt - nowMs, lang);
      return lang === 'vi' ? `còn ${rem}` : `${rem} left`;
    }
    return lang === 'vi' ? 'Hết hạn' : 'Expired';
  }
  if (dur.kind === 'weekly') {
    const remMs = getMsRemainingWeekly(dur, nowMs, timeZone);
    if (remMs !== null && isEventActive({ ...ev, enabled: true }, { eventTimezone: timeZone, nowMs }, nowMs)) {
      const rem = formatDurationHuman(remMs, lang);
      return lang === 'vi' ? `còn ${rem}` : `${rem} left`;
    }
    const untilMs = getMsUntilWeeklyStart(dur, nowMs, timeZone);
    if (untilMs !== null) {
      const until = formatDurationHuman(untilMs, lang);
      return lang === 'vi' ? `Bắt đầu sau ${until}` : `Starts in ${until}`;
    }
    return lang === 'vi' ? 'Hết hạn' : 'Expired';
  }
  return '';
}

export function formatEventPreviewLine(
  ev: GameEvent,
  eventState: Record<string, PilotEventStateEntry> | undefined,
  lang: Language,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE,
  worldCtx?: EventWorldTimeContext
): string {
  const mods = formatEventModifiersWords(ev.modifiers, lang) || '—';
  const scope = formatEventScopeLabel(ev.scope, lang);
  const rem = formatEventRemainingText(
    ev,
    eventState,
    lang,
    nowMs,
    timeZone,
    worldCtx
  );
  return rem ? `${mods} · ${scope} · ${rem}` : `${mods} · ${scope}`;
}

export { BATTLE_RELEVANT_EVENT_TARGETS, isBattleRelevantModifier };

export function getBattleEventModifierTone(
  mod: EventModifier,
  sidePerspective: 'player' | 'enemy' = 'player'
): 'ally' | 'enemy' {
  const isEnemyStrengthTarget =
    mod.target === 'enemyCount' || mod.target === 'enemyGear';
  const benefitsPlayer = isEnemyStrengthTarget
    ? mod.percent < 0
    : ((mod.side === 'player' || mod.side === 'both') && mod.percent >= 0) ||
      (mod.side === 'enemy' && mod.percent < 0);
  if (sidePerspective === 'enemy') {
    return benefitsPlayer ? 'enemy' : 'ally';
  }
  return benefitsPlayer ? 'ally' : 'enemy';
}

export interface BattleEventRow {
  id: string;
  icon: EventCatalogIcon;
  iconId: string;
  name: string;
  description: string;
  phrase: string;
  tone: 'ally' | 'enemy';
  remainingText: string;
  modifiers: EventModifier[];
}

export interface GetBattleRelevantEventsOptions {
  lang?: Language;
  eventState?: Record<string, PilotEventStateEntry>;
  nowMs?: number;
  timeZone?: string;
  pilot?: Partial<Pick<PilotAccount, 'worldClock'>> | null;
  adminConfig?: Partial<Pick<AdminConfig, 'worldTime' | 'ui'>> | null;
  worldDay?: number;
  showAdditionalInfo?: boolean;
}

export function getBattleRelevantEvents(
  activeEvents: readonly GameEvent[],
  sidePerspective: 'player' | 'enemy' = 'player',
  options?: GetBattleRelevantEventsOptions
): BattleEventRow[] {
  const lang: Language = options?.lang ?? 'vi';
  const nowMs = options?.nowMs ?? Date.now();
  const timeZone = options?.timeZone ?? DEFAULT_EVENT_TIMEZONE;
  const worldCtx: EventWorldTimeContext | undefined =
    options?.pilot ||
    options?.adminConfig ||
    options?.worldDay !== undefined ||
    options?.showAdditionalInfo !== undefined
      ? {
          pilot: options?.pilot,
          adminConfig: options?.adminConfig,
          worldDay: options?.worldDay,
          showAdditionalInfo: options?.showAdditionalInfo,
        }
      : undefined;
  const rows: BattleEventRow[] = [];

  for (const ev of activeEvents) {
    const battleMods = ev.modifiers.filter(isBattleRelevantModifier);
    if (battleMods.length === 0) continue;

    let allyCount = 0;
    let enemyCount = 0;
    for (const m of battleMods) {
      if (getBattleEventModifierTone(m, sidePerspective) === 'ally') {
        allyCount += 1;
      } else {
        enemyCount += 1;
      }
    }
    const tone: 'ally' | 'enemy' =
      enemyCount > 0 && allyCount === 0
        ? 'enemy'
        : allyCount > 0 && enemyCount === 0
          ? 'ally'
          : getBattleEventModifierTone(battleMods[0], sidePerspective);

    rows.push({
      id: ev.id,
      icon: getEventCatalogIcon(ev.iconId),
      iconId: ev.iconId,
      name: getEventLocalizedName(ev, lang),
      description: getEventLocalizedDesc(ev, lang),
      phrase: formatEventModifiersWords(battleMods, lang),
      tone,
      remainingText: formatEventRemainingText(
        ev,
        options?.eventState,
        lang,
        nowMs,
        timeZone,
        worldCtx
      ),
      modifiers: battleMods,
    });
  }

  return rows;
}

export function resolveBattleActiveEvents(params: {
  activeEventIds?: readonly string[];
  pilot?: Pick<PilotAccount, 'eventState' | 'baseStates' | 'worldClock'> | null;
  adminConfig?: Partial<AdminConfig> | null;
  battleKind?: BattleKind;
  sectorId?: string;
  nowMs?: number;
}): GameEvent[] {
  const { activeEventIds, pilot, adminConfig, battleKind, sectorId, nowMs } =
    params;
  if (activeEventIds !== undefined) {
    if (activeEventIds.length === 0) return [];
    const byId = new Map<string, GameEvent>();
    for (const ev of adminConfig?.events ?? []) {
      byId.set(ev.id, ev);
    }
    const alertEv = buildAlertEvent(
      adminConfig?.threat,
      pilot?.baseStates ? { baseStates: pilot.baseStates } : null
    );
    if (alertEv && !byId.has(alertEv.id)) {
      byId.set(alertEv.id, alertEv);
    }
    const resolved: GameEvent[] = [];
    for (const id of activeEventIds) {
      const matched = byId.get(id);
      if (matched) resolved.push(matched);
    }
    return resolved;
  }

  return getActiveEvents(
    {
      pilot,
      adminConfig,
      battleKind,
      sectorId,
      nowMs,
    },
    nowMs
  );
}

