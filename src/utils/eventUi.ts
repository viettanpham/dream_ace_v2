import { DEFAULT_EVENT_TIMEZONE } from '../data/events';
import { getCatalogRow } from '../data/iconCatalog';
import {
  formatEventPercent,
  getEventModifierTargetLabel,
  getLocalTimePartsInTimezone,
  isEventActive,
  parseWeeklyStartMinutes,
  type EventEvalContext,
} from '../engine/events';
import type {
  EventDuration,
  EventModifier,
  EventScope,
  GameEvent,
  Language,
  PilotEventStateEntry,
} from '../types/game';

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
    .map((m) => {
      const label = getEventModifierTargetLabel(m.target, lang);
      const sideTag =
        m.side === 'enemy'
          ? lang === 'vi'
            ? ' [Địch]'
            : ' [Enemy]'
          : m.side === 'both'
            ? lang === 'vi'
              ? ' [2 phe]'
              : ' [Both]'
            : '';
      return `${label} ${formatEventPercent(m.percent)}${sideTag}`;
    })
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
  if (isEventActive(ev, ctx, nowMs)) {
    return 'running';
  }
  const dur = ev.duration;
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
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): string {
  const entry = eventState?.[ev.id];
  const dur = ev.duration;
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
  return lang === 'vi' ? 'Tới khi tắt' : 'Until off';
}

export function formatEventPreviewLine(
  ev: GameEvent,
  eventState: Record<string, PilotEventStateEntry> | undefined,
  lang: Language,
  nowMs: number,
  timeZone: string = DEFAULT_EVENT_TIMEZONE
): string {
  const mods = formatEventModifiersWords(ev.modifiers, lang) || '—';
  const scope = formatEventScopeLabel(ev.scope, lang);
  const rem = formatEventRemainingText(ev, eventState, lang, nowMs, timeZone);
  return `${mods} · ${scope} · ${rem}`;
}
